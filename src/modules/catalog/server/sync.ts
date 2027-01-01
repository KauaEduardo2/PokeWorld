import "server-only";
import { createHash } from "node:crypto";
import { cardImageUrl, isKnownCardImage, limitlessImage } from "@/integrations/card-images";
import { mapLimited, request } from "@/integrations/http";
import { artworkIdFor } from "@/integrations/pokeapi/artwork-id";
import { fetchArtworkIndex } from "@/integrations/pokeapi/artworks";
import {
  fetchCards,
  fetchCardsByMark,
  fetchSets,
  type TcgdexBrief,
  type TcgdexCard,
  type TcgdexSet,
} from "@/integrations/tcgdex/client";
import type { Card, CardSet, PrismaClient } from "@/generated/prisma/client";
import { db } from "@/shared/db";
import { isBasicEnergyName } from "../domain/basic-energy";
import { stageFixer } from "../domain/stage";
import { currentMarks } from "./catalog";

/** Energias básicas não têm marca de regulação; vêm destas expansões. */
const ENERGY_SETS = ["mee", "sve"];
/** Uma resposta muito menor que o catálogo atual é falha da fonte, não rotação. */
const MIN_SHARE = 0.5;

export type CatalogCard = Omit<Card, "active" | "updatedAt">;
export type Catalog = { sets: CardSet[]; cards: CatalogCard[] };

const categories = { Pokemon: "pokemon", Trainer: "trainer", Energy: "energy" } as const;

/**
 * Prefere a imagem em português, de qualquer fonte, e só depois a em inglês.
 * A TCGdex anuncia algumas que não existem; por isso toda imagem é conferida, menos as já conferidas antes.
 */
async function findImage(
  code: string,
  english: TcgdexBrief,
  portuguese: TcgdexBrief | undefined,
  checked: ReadonlySet<string>,
) {
  const candidates = [
    portuguese?.image,
    limitlessImage(code, english.localId, "PT"),
    english.image,
    limitlessImage(code, english.localId, "EN"),
  ];
  for (const url of candidates) {
    if (!url) continue;
    if (!isKnownCardImage(url)) throw new Error(`Imagem de fonte não liberada na carta ${english.id}: ${url}`);
    if (checked.has(url) || (await request(cardImageUrl(url), { method: "HEAD" })).ok) return url;
  }
  return null;
}

/** Monta o catálogo inteiro na memória. Qualquer falha interrompe tudo, antes de tocar no banco. */
export async function downloadCatalog(
  marks: readonly string[],
  checkedImages: ReadonlySet<string> = new Set(),
): Promise<Catalog> {
  const [english, portuguese, artworks] = await Promise.all([
    Promise.all(marks.map((mark) => fetchCardsByMark("en", mark))).then((lists) => lists.flat()),
    Promise.all(marks.map((mark) => fetchCardsByMark("pt", mark))).then((lists) => lists.flat()),
    fetchArtworkIndex(),
  ]);
  const details = await fetchCards(english.map((card) => card.id));
  const setIds = [...new Set([...details.map((card) => card.set.id), ...ENERGY_SETS])];
  const setsEn = await fetchSets("en", setIds);
  const setsPt = new Map((await fetchSetsInPortuguese(setIds, portuguese)).map((set) => [set.id, set]));

  const sets = new Map(
    setsEn.map((set) => [
      set.id,
      {
        id: set.id,
        nameEn: set.name,
        namePt: setsPt.get(set.id)?.name ?? set.name,
        code: set.abbreviation.official,
        releaseDate: new Date(set.releaseDate),
        printedTotal: printedTotal(set),
      },
    ]),
  );
  const energies = setsEn
    .filter((set) => ENERGY_SETS.includes(set.id))
    .flatMap((set) => set.cards.map((card) => energyDetail(card, set)));
  const briefEn = new Map([...english, ...setsEn.flatMap((set) => set.cards)].map((card) => [card.id, card]));
  const briefPt = new Map(
    [...portuguese, ...[...setsPt.values()].flatMap((set) => set.cards)].map((card) => [card.id, card]),
  );
  const all = [...new Map([...details, ...energies].map((card) => [card.id, card])).values()];
  // Pelo nome: a impressão promocional de uma ACE SPEC vem com outra raridade.
  const aceSpecs = new Set(all.filter((card) => card.rarity?.startsWith("ACE SPEC")).map((card) => card.name));
  const stageOf = stageFixer(all.map((card) => ({ nameEn: card.name, stage: card.stage?.toLowerCase() ?? null })));

  const cards = await mapLimited(all, 20, async (card): Promise<CatalogCard> => {
    const translated = briefPt.get(card.id);
    const imageUrl = await findImage(sets.get(card.set.id)!.code, briefEn.get(card.id)!, translated, checkedImages);
    return {
      id: card.id,
      setId: card.set.id,
      number: card.localId,
      nameEn: card.name,
      namePt: translated?.name ?? card.name,
      category: categories[card.category],
      regulationMark: card.regulationMark ?? null,
      isBasicEnergy: isBasicEnergy(card),
      artworkId: card.category === "Pokemon" ? artworkIdFor(card.name, card.dexId?.[0], artworks) : null,
      energyType: card.types?.[0]?.toLowerCase() ?? null,
      imageUrl,
      gameplayKey: gameplayKeyOf(card),
      stage: stageOf({ nameEn: card.name, stage: card.stage?.toLowerCase() ?? null }),
      trainerType: card.trainerType?.toLowerCase() ?? null,
      isAceSpec: aceSpecs.has(card.name),
    };
  });
  return { sets: [...sets.values()], cards };
}

const isBasicEnergy = ({ category, name }: TcgdexCard) => category === "Energy" && isBasicEnergyName(name);

/** Mesmo nome não basta: há Pokémon homônimos com ataques diferentes, até na mesma expansão, e dois Bronzor só diferem no tipo. */
function gameplayKeyOf(card: TcgdexCard) {
  if (isBasicEnergy(card)) return null;
  const { name, hp, types = [], attacks = [], abilities = [] } = card;
  // Tipo só de Pokémon: nas energias especiais a fonte ora informa, ora não.
  const rules = [
    name,
    hp ?? null,
    card.category === "Pokemon" ? types : [],
    attacks.map((attack) => [attack.name ?? null, attack.damage ?? null]),
    abilities.map((ability) => ability.name ?? null),
  ];
  return createHash("sha256").update(JSON.stringify(rules)).digest("hex").slice(0, 16);
}

/** As promocionais não têm total impresso, embora a fonte às vezes informe um. */
const printedTotal = ({ name, cardCount }: TcgdexSet) => (/\bpromos?\b/i.test(name) ? 0 : cardCount.official);

/** Expansão sem nenhuma carta em português nem é consultada nesse idioma. */
function fetchSetsInPortuguese(setIds: readonly string[], portuguese: readonly TcgdexBrief[]) {
  const translated = new Set(portuguese.map((card) => card.id.slice(0, card.id.lastIndexOf("-"))));
  return fetchSets(
    "pt",
    setIds.filter((id) => translated.has(id) || ENERGY_SETS.includes(id)),
  );
}

const energyDetail = (card: TcgdexBrief, set: TcgdexSet): TcgdexCard => ({
  ...card,
  category: "Energy",
  set: { id: set.id },
});

const fields = [
  "setId",
  "number",
  "nameEn",
  "namePt",
  "category",
  "regulationMark",
  "isBasicEnergy",
  "artworkId",
  "energyType",
  "imageUrl",
  "gameplayKey",
  "stage",
  "trainerType",
  "isAceSpec",
] as const;

/** Grava só o que mudou, tudo junto ou nada. Carta que não veio fica inativa. */
export async function saveCatalog({ sets, cards }: Catalog, client: PrismaClient = db) {
  const current = new Map((await client.card.findMany()).map((card) => [card.id, card]));
  const activeCount = [...current.values()].filter((card) => card.active).length;
  if (cards.length === 0 || cards.length < activeCount * MIN_SHARE) {
    throw new Error(`Vieram ${cards.length} cartas, contra ${activeCount} no catálogo. Nada foi alterado.`);
  }

  const incoming = new Set(cards.map((card) => card.id));
  const created = cards.filter((card) => !current.has(card.id));
  const updated = cards.filter((card) => {
    const saved = current.get(card.id);
    return saved && (!saved.active || fields.some((field) => saved[field] !== card[field]));
  });
  const retired = [...current.values()].filter((card) => card.active && !incoming.has(card.id)).map((card) => card.id);

  await client.$transaction(
    async (transaction) => {
      for (const { id, ...data } of sets)
        await transaction.cardSet.upsert({ where: { id }, create: { id, ...data }, update: data });
      if (created.length > 0) await transaction.card.createMany({ data: created });
      for (const { id, ...data } of updated)
        await transaction.card.update({ where: { id }, data: { ...data, active: true } });
      if (retired.length > 0)
        await transaction.card.updateMany({ where: { id: { in: retired } }, data: { active: false } });
    },
    { timeout: 120_000 },
  );
  return {
    total: cards.length,
    created: created.length,
    updated: updated.length,
    retired: retired.length,
    withoutImage: cards.filter((card) => !card.imageUrl).length,
  };
}

export async function syncCatalog() {
  const saved = await db.card.findMany({ where: { imageUrl: { not: null } }, select: { imageUrl: true } });
  return saveCatalog(await downloadCatalog(await currentMarks(), new Set(saved.map((card) => card.imageUrl!))));
}
