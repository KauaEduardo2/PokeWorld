import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { recordAudit } from "@/modules/identity/server/audit";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import type { OwnCost } from "../domain/card";
import { assertInCatalog } from "./catalog";

/** O custo próprio de cada carta. A que está no custo padrão não aparece. */
export async function readCosts(
  tx: Prisma.TransactionClient,
  businessId: string,
  cardIds: readonly string[],
): Promise<ReadonlyMap<string, number>> {
  const rows = await tx.cardCost.findMany({
    where: { businessId, cardId: { in: [...cardIds] } },
    select: { cardId: true, unitCostCents: true },
  });
  return new Map(rows.map(({ cardId, unitCostCents }) => [cardId, unitCostCents]));
}

/** Troca o custo de várias cartas e devolve os anteriores. Só dentro de `writeInBusiness`; quem chama registra a alteração. */
export async function replaceCosts(
  tx: Prisma.TransactionClient,
  businessId: string,
  costs: readonly OwnCost[],
): Promise<ReadonlyMap<string, number>> {
  const before = await readCosts(
    tx,
    businessId,
    costs.map(({ cardId }) => cardId),
  );
  const reset = costs.filter(({ costCents }) => costCents === null).map(({ cardId }) => cardId);
  if (reset.length > 0) await tx.cardCost.deleteMany({ where: { businessId, cardId: { in: reset } } });
  const set = costs.flatMap(({ cardId, costCents }) =>
    costCents === null ? [] : [Prisma.sql`(${businessId}, ${cardId}, ${costCents}, ${new Date()})`],
  );
  // Um comando só: uma compra pode trazer centenas de cartas, e o negócio fica travado enquanto isso.
  if (set.length > 0) {
    await tx.$executeRaw`
      INSERT INTO card_costs (business_id, card_id, unit_cost_cents, updated_at)
      VALUES ${Prisma.join(set)}
      ON DUPLICATE KEY UPDATE unit_cost_cents = VALUES(unit_cost_cents), updated_at = VALUES(updated_at)`;
  }
  return before;
}

/** Grava quanto o negócio paga por uma carta. Sem valor, a carta volta ao custo padrão. */
export async function setCardCost(context: BusinessContext, cardId: string, unitCostCents: number | null) {
  const { businessId } = context;
  await writeInBusiness(context, async (tx) => {
    await assertInCatalog(tx, [cardId]);
    const before = (await replaceCosts(tx, businessId, [{ cardId, costCents: unitCostCents }])).get(cardId) ?? null;
    if (before === unitCostCents) return;
    await recordAudit(tx, context, {
      entity: "card_cost",
      entityId: cardId,
      action: "alterou",
      before: { unitCostCents: before },
      after: { unitCostCents },
    });
  });
}
