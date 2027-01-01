import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { BusinessContext } from "@/modules/identity/server/context";
import { businessDay, dayToDate, toDay } from "@/shared/date";
import { db } from "@/shared/db";
import { BusinessError } from "@/shared/errors";
import { isInRotation, withCost, type Card, type CardCategory } from "../domain/card";
import { findCommonVersions, findSimpleVersions } from "../domain/common-version";

/** Marcas da rotação mais recente já em vigor. */
export async function currentMarks(now = new Date()): Promise<string[]> {
  const rotation = await db.formatRotation.findFirst({
    where: { effectiveFrom: { lte: dayToDate(businessDay(now)) } },
    orderBy: { effectiveFrom: "desc" },
    select: { marks: { select: { mark: true }, orderBy: { mark: "asc" } } },
  });
  if (!rotation || rotation.marks.length === 0) throw new Error("Nenhuma rotação em vigor em format_rotations.");
  return rotation.marks.map(({ mark }) => mark);
}

const withSet = { set: { select: { namePt: true, code: true, printedTotal: true } } } as const;

const toCard = (
  row: Prisma.CardGetPayload<{ include: typeof withSet }>,
  ownCents: number | null,
  versions: Pick<Card, "commonId" | "simpleId"> = { commonId: null, simpleId: null },
): Card =>
  withCost(
    {
      id: row.id,
      name: row.namePt,
      nameEn: row.nameEn,
      set: row.set.namePt,
      setCode: row.set.code,
      number: row.number,
      setTotal: row.set.printedTotal,
      category: row.category as CardCategory,
      mark: row.regulationMark,
      basicEnergy: row.isBasicEnergy,
      pokemonId: row.artworkId,
      energyType: row.energyType,
      image: row.imageUrl,
      ...versions,
      stage: row.stage,
      trainerType: row.trainerType,
      aceSpec: row.isAceSpec,
    },
    ownCents,
  );

/**
 * Cartas em uso, das expansões mais novas para as mais antigas, com o custo deste negócio.
 * Inclui as que saíram de uso mas estão em alguma venda ou no estoque dele: sem elas, a venda antiga não abriria e a carta sumiria do estoque.
 */
export async function loadCatalog({
  businessId,
}: BusinessContext): Promise<{ cards: Card[]; marks: string[]; loadedAt: number }> {
  const loadedAt = Date.now();
  const [marks, rows, costs] = await Promise.all([
    currentMarks(),
    db.card.findMany({
      where: {
        OR: [
          { active: true },
          { saleCards: { some: { businessId } } },
          { covers: { some: { businessId } } },
          { stock: { some: { businessId, quantity: { gt: 0 } } } },
        ],
      },
      orderBy: [{ set: { releaseDate: "desc" } }, { setId: "asc" }, { number: "asc" }],
      include: withSet,
    }),
    db.cardCost.findMany({ where: { businessId }, select: { cardId: true, unitCostCents: true } }),
  ]);
  const costOf = new Map(costs.map((cost) => [cost.cardId, cost.unitCostCents]));
  const prints = rows.map((row) => ({ ...row, setTotal: row.set.printedTotal }));
  const commonOf = findCommonVersions(prints);
  // A rotação pode mudar antes da próxima sincronização: carta fora dela não serve de versão simples.
  const simpleOf = findSimpleVersions(
    prints.map((print) => ({
      ...print,
      active: print.active && isInRotation({ mark: print.regulationMark, basicEnergy: print.isBasicEnergy }, marks),
    })),
  );
  const versionsOf = (id: string) => ({ commonId: commonOf.get(id) ?? null, simpleId: simpleOf.get(id) ?? null });
  return { cards: rows.map((row) => toCard(row, costOf.get(row.id) ?? null, versionsOf(row.id))), marks, loadedAt };
}

/** Dia em que cada expansão foi lançada, pelo nome dela. */
export async function loadReleaseDays(): Promise<Record<string, string>> {
  const sets = await db.cardSet.findMany({ select: { namePt: true, releaseDate: true } });
  return Object.fromEntries(sets.map((set) => [set.namePt, toDay(set.releaseDate)]));
}

/** Algumas cartas, dentro de uma gravação: o custo é o do momento em que o negócio foi travado. */
export async function loadCards(
  tx: Prisma.TransactionClient,
  businessId: string,
  ids: readonly string[],
): Promise<Card[]> {
  const rows = await tx.card.findMany({
    where: { id: { in: [...ids] } },
    include: { ...withSet, costs: { where: { businessId }, select: { unitCostCents: true } } },
  });
  return rows.map((row) => toCard(row, row.costs[0]?.unitCostCents ?? null));
}

/** Comparação exata: o banco ignora maiúsculas e acentos, e "SV06-128" passaria por "sv06-128". */
export async function assertInCatalog(tx: Prisma.TransactionClient, cardIds: readonly string[]) {
  const known = new Set(
    (await tx.card.findMany({ where: { id: { in: [...cardIds] } }, select: { id: true } })).map((card) => card.id),
  );
  if (cardIds.every((cardId) => known.has(cardId))) return;
  throw new BusinessError(
    cardIds.length === 1 ? "Esta carta não está mais no catálogo." : "Uma das cartas não está mais no catálogo.",
  );
}
