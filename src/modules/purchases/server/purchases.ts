import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { OwnCost } from "@/modules/catalog/domain/card";
import { assertInCatalog } from "@/modules/catalog/server/catalog";
import { readCosts, replaceCosts } from "@/modules/catalog/server/costs";
import { recordAudit } from "@/modules/identity/server/audit";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import type { Balance } from "@/modules/stock/domain/stock";
import { readBalances, recordMoves } from "@/modules/stock/server/stock";
import { db } from "@/shared/db";
import { BusinessError } from "@/shared/errors";
import type { PurchasePage } from "../domain/purchase";
import type { PurchaseInput } from "../domain/purchase-input";

type Tx = Prisma.TransactionClient;
/** O que ficou gravado nas cartas da compra: quantidades no estoque e custos próprios. */
type Outcome = { number: number; balances: Balance[]; costs: OwnCost[] };

const cardFields = { cardId: true, quantity: true, unitCostCents: true, previousCostCents: true } as const;

/** Soma as cartas ao estoque, troca o custo delas pelo valor pago e guarda a compra. Vale tudo ou nada. */
export async function registerPurchase(
  context: BusinessContext,
  { key, cards, shippingCents }: PurchaseInput,
): Promise<Outcome> {
  const { businessId, userId } = context;
  const cardIds = cards.map((card) => card.cardId);
  return writeInBusiness(context, async (tx) => {
    // A resposta do primeiro envio pode ter se perdido: repetir devolve o que está gravado.
    const recorded = await tx.purchase.findUnique({
      where: { businessId_creationKey: { businessId, creationKey: key } },
      select: { number: true, shippingCents: true, undoneAt: true, cards: { select: cardFields } },
    });
    if (recorded) {
      const paid = new Map(recorded.cards.map((card) => [card.cardId, card]));
      const same =
        recorded.undoneAt === null &&
        recorded.shippingCents === shippingCents &&
        recorded.cards.length === cards.length &&
        cards.every(
          ({ cardId, quantity, unitCostCents }) =>
            paid.get(cardId)?.quantity === quantity && paid.get(cardId)?.unitCostCents === unitCostCents,
        );
      if (!same)
        throw new BusinessError(
          `Esta compra já foi registrada, com o número ${recorded.number}. Confira em “Compras feitas”, use “Desmarcar tudo” e marque só o que falta.`,
        );
      return readOutcome(tx, businessId, recorded.number, cardIds);
    }

    await assertInCatalog(tx, cardIds);
    const last = await tx.purchase.aggregate({ where: { businessId }, _max: { number: true } });
    const number = (last._max.number ?? 0) + 1;
    const previous = await replaceCosts(
      tx,
      businessId,
      cards.map(({ cardId, unitCostCents }) => ({ cardId, costCents: unitCostCents })),
    );
    await tx.purchase.create({ data: { businessId, number, creationKey: key, shippingCents, userId } });
    await tx.purchaseCard.createMany({
      data: cards.map(({ cardId, quantity, unitCostCents }) => ({
        businessId,
        purchaseNumber: number,
        cardId,
        quantity,
        unitCostCents,
        previousCostCents: previous.get(cardId) ?? null,
      })),
    });
    await recordMoves(
      tx,
      context,
      cards.map(({ cardId, quantity }) => ({ cardId, delta: quantity })),
      { reason: "purchase", key, purchaseNumber: number },
    );
    await recordAudit(tx, context, {
      entity: "purchase",
      entityId: String(number),
      action: "registrou",
      after: { shippingCents, cards },
    });
    return readOutcome(tx, businessId, number, cardIds);
  });
}

/**
 * Tira do estoque as cartas da compra e devolve o custo anterior, menos o de carta cujo custo mudou depois.
 * Só vale para a mais recente: em outra ordem, voltaria um custo de uma compra já desfeita. Venda entregue não muda.
 */
export async function undoPurchase(context: BusinessContext, number: number): Promise<Outcome & { keptCosts: number }> {
  const { businessId } = context;
  return writeInBusiness(context, async (tx) => {
    const purchase = await tx.purchase.findUnique({
      where: { businessId_number: { businessId, number } },
      select: { undoneAt: true, cards: { select: cardFields } },
    });
    if (!purchase) throw new BusinessError("Esta compra não existe.");
    const cardIds = purchase.cards.map((card) => card.cardId);
    // Segundo clique, ou resposta perdida: já está desfeita.
    if (purchase.undoneAt) {
      const outcome = await readOutcome(tx, businessId, number, cardIds);
      const previous = new Map(purchase.cards.map(({ cardId, previousCostCents }) => [cardId, previousCostCents]));
      return {
        ...outcome,
        keptCosts: outcome.costs.filter(({ cardId, costCents }) => costCents !== previous.get(cardId)).length,
      };
    }
    if ((await latestValid(tx, businessId)) !== number)
      throw new BusinessError("Há uma compra mais nova. Desfaça primeiro a mais recente.");

    const balances = await readBalances(tx, businessId, cardIds);
    const short = purchase.cards.find(({ cardId, quantity }) => (balances.get(cardId) ?? 0) < quantity);
    if (short) {
      const { namePt } = await tx.card.findUniqueOrThrow({ where: { id: short.cardId }, select: { namePt: true } });
      throw new BusinessError(
        `Não dá para desfazer: a compra trouxe ${short.quantity} de ${namePt}, e o estoque só tem ${balances.get(short.cardId) ?? 0}. Se já usou as cartas, corrija o custo em Cartas.`,
      );
    }

    const current = await readCosts(tx, businessId, cardIds);
    const unchanged = purchase.cards.filter(({ cardId, unitCostCents }) => current.get(cardId) === unitCostCents);
    await replaceCosts(
      tx,
      businessId,
      unchanged.map(({ cardId, previousCostCents }) => ({ cardId, costCents: previousCostCents })),
    );
    await recordMoves(
      tx,
      context,
      purchase.cards.map(({ cardId, quantity }) => ({ cardId, delta: -quantity })),
      { reason: "purchase_undo", key: randomUUID(), purchaseNumber: number },
    );
    await tx.purchase.update({ where: { businessId_number: { businessId, number } }, data: { undoneAt: new Date() } });
    const keptCosts = purchase.cards.length - unchanged.length;
    await recordAudit(tx, context, {
      entity: "purchase",
      entityId: String(number),
      action: "desfez",
      after: { keptCosts },
    });
    return { ...(await readOutcome(tx, businessId, number, cardIds)), keptCosts };
  });
}

/** Compras do negócio, da mais nova para a mais antiga. */
export async function listPurchases(
  { businessId }: BusinessContext,
  { before, limit = 10 }: { before?: number; limit?: number } = {},
): Promise<PurchasePage> {
  const [rows, undoable] = await Promise.all([
    db.purchase.findMany({
      where: { businessId, ...(before && { number: { lt: before } }) },
      orderBy: { number: "desc" },
      take: limit + 1,
      select: {
        number: true,
        createdAt: true,
        undoneAt: true,
        shippingCents: true,
        cards: {
          orderBy: { unitCostCents: "desc" },
          select: {
            cardId: true,
            quantity: true,
            unitCostCents: true,
            card: { select: { namePt: true, number: true, set: { select: { code: true } } } },
          },
        },
      },
    }),
    latestValid(db, businessId),
  ]);
  const items = rows.slice(0, limit).map(({ createdAt, undoneAt, cards, ...row }) => ({
    ...row,
    createdAt: createdAt.toISOString(),
    undone: undoneAt !== null,
    cards: cards.map(({ card, ...line }) => ({
      ...line,
      name: card.namePt,
      setCode: card.set.code,
      number: card.number,
    })),
  }));
  return { items, nextCursor: rows.length > limit ? items.at(-1)!.number : null, undoable };
}

async function latestValid(client: Pick<Tx, "purchase">, businessId: string) {
  const latest = await client.purchase.findFirst({
    where: { businessId, undoneAt: null },
    orderBy: { number: "desc" },
    select: { number: true },
  });
  return latest?.number ?? null;
}

async function readOutcome(tx: Tx, businessId: string, number: number, cardIds: readonly string[]): Promise<Outcome> {
  const balances = await readBalances(tx, businessId, cardIds);
  const costs = await readCosts(tx, businessId, cardIds);
  return {
    number,
    balances: [...balances].map(([cardId, quantity]) => ({ cardId, quantity })),
    costs: cardIds.map((cardId) => ({ cardId, costCents: costs.get(cardId) ?? null })),
  };
}
