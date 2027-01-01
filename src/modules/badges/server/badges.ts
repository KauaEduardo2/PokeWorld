import "server-only";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import { listPicks } from "@/modules/sales/server/picking";
import { listSales } from "@/modules/sales/server/read-sales";
import { businessDay } from "@/shared/date";
import { db } from "@/shared/db";
import {
  badges,
  earnedBadges,
  isBadgeId,
  progressOf,
  type BadgeFacts,
  type BadgeId,
  type BadgeProgress,
} from "../domain/badge";

/** Uma insígnia ganha, com o dia em que isso foi notado. */
export type Award = { id: BadgeId; earnedOn: string };

export async function listAwards({ businessId }: BusinessContext): Promise<Award[]> {
  const rows = await db.badgeAward.findMany({ where: { businessId }, select: { badge: true, earnedAt: true } });
  return rows.flatMap(({ badge, earnedAt }) =>
    isBadgeId(badge) ? [{ id: badge, earnedOn: businessDay(earnedAt) }] : [],
  );
}

async function readFacts(context: BusinessContext): Promise<BadgeFacts> {
  const { businessId } = context;
  const [sales, picks, stock, purchases] = await Promise.all([
    listSales(context),
    listPicks(context),
    db.cardStock.aggregate({ where: { businessId }, _sum: { quantity: true } }),
    db.purchase.count({ where: { businessId, undoneAt: null } }),
  ]);
  return { sales, picks, stockCopies: stock._sum.quantity ?? 0, purchases, today: businessDay() };
}

export const readProgress = async (context: BusinessContext): Promise<BadgeProgress> =>
  progressOf(await readFacts(context));

/**
 * Grava as insígnias que os dados já mostram como ganhas e diz se há alguma nova. Nenhuma é tirada depois.
 * Roda fora da gravação que a causou. Duas ao mesmo tempo dão no mesmo: a chave da tabela só aceita uma de cada.
 */
export async function awardBadges(context: BusinessContext): Promise<boolean> {
  const owned = new Set((await listAwards(context)).map(({ id }) => id));
  if (owned.size === badges.length) return false;
  const earned = earnedBadges(await readFacts(context)).filter((id) => !owned.has(id));
  if (earned.length === 0) return false;
  const { count } = await writeInBusiness(context, (tx) =>
    tx.badgeAward.createMany({
      data: earned.map((badge) => ({ businessId: context.businessId, badge })),
      skipDuplicates: true,
    }),
  );
  return count > 0;
}

/** O que comemorar agora, e tudo o que já está no estojo. */
export type Prize = { fresh: BadgeId[]; owned: BadgeId[] };

/**
 * Entrega as insígnias ainda não comemoradas e as marca como vistas, com o negócio travado: só uma tela as recebe.
 * Antes confere se falta gravar alguma, caso a conferência logo após a ação tenha falhado.
 */
export async function takePrize(context: BusinessContext): Promise<Prize> {
  const { businessId } = context;
  await awardBadges(context);
  if ((await db.badgeAward.count({ where: { businessId, celebratedAt: null } })) === 0) return { fresh: [], owned: [] };
  return writeInBusiness(context, async (tx) => {
    const rows = await tx.badgeAward.findMany({ where: { businessId }, select: { badge: true, celebratedAt: true } });
    await tx.badgeAward.updateMany({ where: { businessId, celebratedAt: null }, data: { celebratedAt: new Date() } });
    const idsOf = (some: typeof rows) => some.map(({ badge }) => badge).filter(isBadgeId);
    return { fresh: idsOf(rows.filter((row) => row.celebratedAt === null)), owned: idsOf(rows) };
  });
}
