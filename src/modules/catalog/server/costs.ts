import "server-only";
import { recordAudit } from "@/modules/identity/server/audit";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import { BusinessError } from "@/shared/errors";

/** Grava quanto o negócio paga por uma carta. Sem valor, a carta volta ao custo padrão. */
export async function setCardCost(context: BusinessContext, cardId: string, unitCostCents: number | null) {
  const { businessId } = context;
  await writeInBusiness(context, async (tx) => {
    if ((await tx.card.count({ where: { id: cardId } })) === 0) throw new BusinessError("Esta carta não está mais no catálogo.");
    const key = { businessId_cardId: { businessId, cardId } };
    const before = (await tx.cardCost.findUnique({ where: key }))?.unitCostCents ?? null;
    if (before === unitCostCents) return;

    if (unitCostCents === null) await tx.cardCost.delete({ where: key });
    else await tx.cardCost.upsert({ where: key, create: { businessId, cardId, unitCostCents }, update: { unitCostCents } });
    await recordAudit(tx, context, { entity: "card_cost", entityId: cardId, action: "alterou", before: { unitCostCents: before }, after: { unitCostCents } });
  });
}
