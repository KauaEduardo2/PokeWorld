import "server-only";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import { db } from "@/shared/db";
import { BusinessError } from "@/shared/errors";
import { isPartnerId, stageAt, type Evolution, type Mascot, type Stage } from "../domain/mascot";

const deliveredIn = (businessId: string) => ({ where: { businessId, status: "delivered" } });

/** O parceiro escolhido, na última forma comemorada. */
export async function readMascot({ businessId }: BusinessContext): Promise<Mascot | null> {
  const row = await db.mascot.findUnique({ where: { businessId } });
  return row && isPartnerId(row.pokemon) ? { id: row.pokemon, stage: row.celebratedStage as Stage } : null;
}

/**
 * Escolhe ou troca. O primeiro começa na forma que as entregas já dão, sem comemorar o que veio antes dele.
 * A troca só muda o Pokémon: os estágios são do negócio.
 */
export async function chooseMascot(context: BusinessContext, pokemon: string): Promise<void> {
  if (!isPartnerId(pokemon)) throw new BusinessError("Este Pokémon não está na lista de parceiros.");
  const { businessId } = context;
  await writeInBusiness(context, async (tx) => {
    const stage = stageAt(await tx.sale.count(deliveredIn(businessId)));
    await tx.mascot.upsert({
      where: { businessId },
      create: { businessId, pokemon, stage, celebratedStage: stage },
      update: { pokemon },
    });
  });
}

/** Grava o estágio que as entregas já dão e diz se subiu. Roda fora da gravação que o causou; duas ao mesmo tempo dão no mesmo. */
export async function evolveMascot(context: BusinessContext): Promise<boolean> {
  const { businessId } = context;
  const row = await db.mascot.findUnique({ where: { businessId } });
  if (!row || row.stage === 3) return false;
  const stage = stageAt(await db.sale.count(deliveredIn(businessId)));
  if (stage <= row.stage) return false;
  const { count } = await writeInBusiness(context, (tx) =>
    tx.mascot.updateMany({ where: { businessId, stage: { lt: stage } }, data: { stage } }),
  );
  return count > 0;
}

/**
 * Entrega a evolução ainda não comemorada e a marca como vista, com o negócio travado: só uma tela a recebe.
 * Vários estágios de uma vez viram uma evolução só, até o mais alto.
 */
export async function takeEvolution(context: BusinessContext): Promise<Evolution | null> {
  const { businessId } = context;
  await evolveMascot(context);
  const waiting = await db.mascot.findUnique({ where: { businessId } });
  if (!waiting || waiting.celebratedStage === waiting.stage) return null;
  return writeInBusiness(context, async (tx) => {
    const row = await tx.mascot.findUniqueOrThrow({ where: { businessId } });
    if (row.celebratedStage === row.stage || !isPartnerId(row.pokemon)) return null;
    await tx.mascot.update({ where: { businessId }, data: { celebratedStage: row.stage } });
    return { id: row.pokemon, from: row.celebratedStage as Stage, to: row.stage as Stage };
  });
}
