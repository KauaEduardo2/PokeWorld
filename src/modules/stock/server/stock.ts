import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { assertInCatalog } from "@/modules/catalog/server/catalog";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import { db } from "@/shared/db";
import { BusinessError } from "@/shared/errors";
import {
  MAX_STOCK,
  tooManyCopies,
  type Balance,
  type StockItem,
  type StockMovement,
  type StockReason,
} from "../domain/stock";
import type { StockChange } from "../domain/stock-input";

type Tx = Prisma.TransactionClient;

/** O que o negócio tem agora. Carta que acabou não aparece. */
export async function listStock({ businessId }: BusinessContext): Promise<StockItem[]> {
  const rows = await db.cardStock.findMany({
    where: { businessId, quantity: { gt: 0 } },
    select: { cardId: true, quantity: true, updatedAt: true },
  });
  return rows.map(({ cardId, quantity, updatedAt }) => ({ cardId, quantity, movedAt: updatedAt.getTime() }));
}

/** Quantidade de algumas cartas; a que não está no estoque fica de fora. */
export async function stockOf(
  { businessId }: BusinessContext,
  cardIds: readonly string[],
): Promise<Record<string, number>> {
  return Object.fromEntries(await readBalances(db, businessId, cardIds));
}

/** Quantidade de cada carta que já passou pelo estoque. */
export async function readBalances(
  client: Pick<Tx, "cardStock">,
  businessId: string,
  cardIds: readonly string[],
): Promise<ReadonlyMap<string, number>> {
  const rows = await client.cardStock.findMany({
    where: { businessId, cardId: { in: [...cardIds] } },
    select: { cardId: true, quantity: true },
  });
  return new Map(rows.map(({ cardId, quantity }) => [cardId, quantity]));
}

/** Entradas e saídas, da mais nova para a mais antiga. */
export async function listMovements(
  { businessId }: BusinessContext,
  { cardId, before, limit = 30 }: { cardId?: string; before?: string; limit?: number } = {},
): Promise<{ items: StockMovement[]; nextCursor: string | null }> {
  const rows = await db.stockMovement.findMany({
    where: { businessId, cardId, ...(before && { id: { lt: BigInt(before) } }) },
    orderBy: { id: "desc" },
    take: limit + 1,
    select: {
      id: true,
      cardId: true,
      delta: true,
      balanceAfter: true,
      reason: true,
      saleNumber: true,
      purchaseNumber: true,
      createdAt: true,
      stock: { select: { card: { select: { namePt: true, number: true, set: { select: { code: true } } } } } },
    },
  });
  const items = rows.slice(0, limit).map(({ id, stock: { card }, reason, createdAt, ...row }) => ({
    ...row,
    id: String(id),
    name: card.namePt,
    setCode: card.set.code,
    number: card.number,
    reason: reason as StockReason,
    createdAt: createdAt.toISOString(),
  }));
  return { items, nextCursor: rows.length > limit ? items.at(-1)!.id : null };
}

/** Soma ou tira cópias. Vale tudo ou nada, e devolve as quantidades que ficaram. */
export async function changeStock(
  context: BusinessContext,
  { key, reason, moves, expected }: StockChange,
): Promise<Balance[]> {
  const { businessId } = context;
  const cardIds = moves.map((move) => move.cardId);
  return writeInBusiness(context, async (tx) => {
    // A resposta do primeiro envio pode ter se perdido: repetir devolve o que está gravado.
    const recorded = await tx.stockMovement.findMany({
      where: { businessId, operationKey: key },
      select: { cardId: true, delta: true },
    });
    if (recorded.length > 0) {
      const deltas = new Map(recorded.map((move) => [move.cardId, move.delta]));
      if (recorded.length !== moves.length || moves.some((move) => deltas.get(move.cardId) !== move.delta)) {
        throw new BusinessError("Este envio já foi usado em outra mudança. Recarregue a página e repita.");
      }
      return [...(await readBalances(tx, businessId, cardIds))].map(([cardId, quantity]) => ({ cardId, quantity }));
    }
    await assertInCatalog(tx, cardIds);
    const balances = await recordMoves(tx, context, moves, { reason, key });
    if (expected !== undefined && balances[0]!.quantity !== expected) {
      throw new BusinessError("A quantidade mudou em outra aba ou aparelho. Confira e digite de novo.");
    }
    return balances;
  });
}

type Origin = { reason: StockReason; key: string; saleNumber?: number; purchaseNumber?: number };

/**
 * Grava as novas quantidades e o histórico. Só dentro de `writeInBusiness`: com o negócio travado, o que foi lido
 * aqui não muda antes de ser gravado. O próprio histórico registra autor e hora; por isso não há cópia em `audit_log`.
 */
export async function recordMoves(
  tx: Tx,
  { businessId, userId }: BusinessContext,
  moves: StockChange["moves"],
  { reason, key, saleNumber, purchaseNumber }: Origin,
) {
  const current = await readBalances(
    tx,
    businessId,
    moves.map((move) => move.cardId),
  );
  const changes = moves.map(({ cardId, delta }) => {
    const before = current.get(cardId) ?? 0;
    const quantity = before + delta;
    if (quantity < 0) throw new BusinessError(`Não dá para tirar ${-delta}: só há ${before} no estoque.`);
    if (quantity > MAX_STOCK) throw new BusinessError(tooManyCopies);
    return { cardId, delta, quantity };
  });

  const now = new Date();
  // Um comando só: uma lista colada traz centenas de cartas, e o negócio fica travado enquanto isso.
  await tx.$executeRaw`
    INSERT INTO card_stock (business_id, card_id, quantity, updated_at)
    VALUES ${Prisma.join(changes.map(({ cardId, quantity }) => Prisma.sql`(${businessId}, ${cardId}, ${quantity}, ${now})`))}
    ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = VALUES(updated_at)`;
  await tx.stockMovement.createMany({
    data: changes.map(({ cardId, delta, quantity }) => ({
      businessId,
      cardId,
      delta,
      balanceAfter: quantity,
      reason,
      saleNumber,
      purchaseNumber,
      operationKey: key,
      userId,
    })),
  });
  return changes.map(({ cardId, quantity }): Balance => ({ cardId, quantity }));
}

/** Baixa as cartas de uma venda entregue, até onde houver: estoque incompleto não impede a entrega. */
export async function takeForSale(tx: Tx, context: BusinessContext, saleNumber: number, cards: readonly Balance[]) {
  const current = await readBalances(
    tx,
    context.businessId,
    cards.map((card) => card.cardId),
  );
  const moves = cards
    .map(({ cardId, quantity }) => ({ cardId, delta: -Math.min(quantity, current.get(cardId) ?? 0) }))
    .filter(({ delta }) => delta < 0);
  if (moves.length > 0) await recordMoves(tx, context, moves, { reason: "sale", key: randomUUID(), saleNumber });
}

const readTaken = (client: Pick<Tx, "stockMovement">, businessId: string, saleNumber: number) =>
  client.stockMovement.findMany({
    where: { businessId, saleNumber, reason: "sale" },
    select: { cardId: true, delta: true },
  });

/** Quantas cópias a entrega de uma venda tirou do estoque. */
export async function takenBySale({ businessId }: BusinessContext, saleNumber: number) {
  return (await readTaken(db, businessId, saleNumber)).reduce((sum, { delta }) => sum - delta, 0);
}

/** Devolve exatamente o que a venda tirou, e não a lista dela. */
export async function returnFromSale(tx: Tx, context: BusinessContext, saleNumber: number) {
  const taken = await readTaken(tx, context.businessId, saleNumber);
  if (taken.length > 0)
    await recordMoves(
      tx,
      context,
      taken.map(({ cardId, delta }) => ({ cardId, delta: -delta })),
      { reason: "sale_return", key: randomUUID(), saleNumber },
    );
}
