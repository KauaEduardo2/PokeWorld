import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { countCopies } from "@/modules/decks/domain/deck";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import { db } from "@/shared/db";
import { BusinessError } from "@/shared/errors";
import type { PickIndex, SalePick } from "../domain/picking";
import type { PickChange } from "../domain/sale-input";

type Tx = Prisma.TransactionClient;

/** O que já foi separado para as encomendas abertas, ou só para uma. As marcações somem na entrega e no cancelamento. */
export async function listPicks({ businessId }: BusinessContext, saleNumber?: number): Promise<SalePick[]> {
  const rows = await db.salePick.findMany({
    where: { businessId, saleNumber },
    select: { saleNumber: true, cardId: true, quantity: true },
  });
  return rows.map(({ saleNumber, ...pick }) => ({ saleId: saleNumber, ...pick }));
}

export async function readPicks(
  client: Pick<Tx, "salePick">,
  businessId: string,
  saleNumber: number,
): Promise<PickIndex> {
  const rows = await client.salePick.findMany({
    where: { businessId, saleNumber },
    select: { cardId: true, quantity: true },
  });
  return new Map(rows.map(({ cardId, quantity }) => [cardId, quantity]));
}

/** Só dentro de `writeInBusiness`, quando a venda deixa de precisar das cartas separadas. */
export const clearPicks = (tx: Tx, businessId: string, saleNumber: number) =>
  tx.salePick.deleteMany({ where: { businessId, saleNumber } });

/**
 * Muda quantas cópias de uma carta estão separadas e devolve quantas ficaram. Não altera a venda nem o estoque.
 * `from` é o que a tela mostrava: repetir o mesmo envio não soma de novo e, se outro aparelho mudou a carta,
 * nada é gravado e a resposta traz a quantidade atual.
 */
export async function setPick(context: BusinessContext, { saleId, cardId, from, to }: PickChange): Promise<number> {
  const { businessId } = context;
  return writeInBusiness(context, async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { businessId_number: { businessId, number: saleId } },
      select: { status: true },
    });
    if (!sale) throw new BusinessError("Esta venda não existe.");
    if (sale.status !== "assembling")
      throw new BusinessError("Esta venda não está mais em montagem. Recarregue a página.");

    const key = { businessId, saleNumber: saleId, cardId };
    const saved = await tx.salePick.findUnique({
      where: { businessId_saleNumber_cardId: key },
      select: { quantity: true },
    });
    const current = saved?.quantity ?? 0;
    if (current === to || current !== from) return current;

    if (to > current) {
      // A mesma carta pode estar em duas linhas da lista. Comparação exata: o banco ignora maiúsculas e acentos.
      const lines = await tx.saleCard.findMany({ where: key, select: { cardId: true, quantity: true } });
      const needed = countCopies(lines.filter((line) => line.cardId === cardId));
      if (to > needed)
        throw new BusinessError(
          needed === 0
            ? "Esta carta saiu da lista. Recarregue a página."
            : `A lista agora pede ${needed}. Recarregue a página.`,
        );
    }
    if (to === 0) await tx.salePick.delete({ where: { businessId_saleNumber_cardId: key } });
    else
      await tx.salePick.upsert({
        where: { businessId_saleNumber_cardId: key },
        create: { ...key, quantity: to },
        update: { quantity: to },
      });
    return to;
  });
}
