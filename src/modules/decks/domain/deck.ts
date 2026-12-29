import { isInRotation, type Card, type CardIndex } from "@/modules/catalog/domain/card";
import { matchesSearch } from "@/shared/text";
import type { Tone } from "@/shared/ui/tone";

export const DECK_SIZE = 60;
export const COPY_LIMIT = 4;

export type DeckCard = { cardId: string; quantity: number };

export type Deck = {
  slug: string;
  name: string;
  coverCardId: string;
  tone: Tone;
  priceCents: number;
  cards: DeckCard[];
  /** Linhas da lista importada que ainda não têm carta definida. */
  pendingLines: string[];
  /** Texto original da importação, intacto. */
  originalList: string | null;
};

export function resolveCards(cards: readonly DeckCard[], index: CardIndex) {
  return cards.map(({ cardId, quantity }) => {
    const card = index.get(cardId);
    if (!card) throw new Error(`Carta ausente do catálogo: ${cardId}`);
    return { card, quantity };
  });
}

/** Uma carta sem custo deixa o total incompleto; nunca vale zero. */
export function summarizeDeck(deck: Pick<Deck, "cards" | "priceCents" | "pendingLines">, index: CardIndex, marks: readonly string[]) {
  const lines = resolveCards(deck.cards, index);
  const copies = new Map<string, number>();
  for (const { card, quantity } of lines) {
    if (!card.basicEnergy) copies.set(card.nameEn, (copies.get(card.nameEn) ?? 0) + quantity);
  }
  const missingCost = lines.filter(({ card }) => card.costCents === null).map(({ card }) => card);
  const partialCostCents = lines.reduce((sum, { card, quantity }) => sum + (card.costCents ?? 0) * quantity, 0);
  const complete = missingCost.length === 0 && deck.pendingLines.length === 0;

  return {
    size: lines.reduce((sum, line) => sum + line.quantity, 0),
    partialCostCents,
    costCents: complete ? partialCostCents : null,
    marginCents: complete ? deck.priceCents - partialCostCents : null,
    missingCost,
    outOfRotation: lines.filter(({ card }) => !isInRotation(card, marks)).map(({ card }) => card),
    overLimit: [...copies].filter(([, quantity]) => quantity > COPY_LIMIT).map(([nameEn]) => lines.find(({ card }) => card.nameEn === nameEn)!.card),
  };
}
export type DeckSummary = ReturnType<typeof summarizeDeck>;

export const hasIssues = (deck: Pick<Deck, "pendingLines">, summary: DeckSummary) =>
  deck.pendingLines.length > 0 ||
  summary.size !== DECK_SIZE ||
  summary.missingCost.length > 0 ||
  summary.outOfRotation.length > 0 ||
  summary.overLimit.length > 0;

export type DeckRow = { deck: Deck; summary: DeckSummary; sold: number };
export const deckSorts = { vendidos: "Mais vendidos", margem: "Maior margem", custo: "Menor custo", nome: "Nome" } as const;

/** Decks com custo incompleto vão para o fim quando a ordem depende do custo. */
export function listDecks(rows: readonly DeckRow[], { search, situation, sort }: { search: string; situation: string; sort: string }) {
  const compare: Record<string, (a: DeckRow, b: DeckRow) => number> = {
    margem: (a, b) => (b.summary.marginCents ?? -Infinity) - (a.summary.marginCents ?? -Infinity) || 0,
    custo: (a, b) => (a.summary.costCents ?? Infinity) - (b.summary.costCents ?? Infinity) || 0,
    nome: (a, b) => a.deck.name.localeCompare(b.deck.name, "pt-BR"),
    vendidos: (a, b) => b.sold - a.sold,
  };
  return rows
    .filter(({ deck }) => matchesSearch(search, deck.name))
    .filter(({ deck, summary }) => !situation || hasIssues(deck, summary) === (situation === "com-aviso"))
    .toSorted(compare[sort] ?? compare.vendidos!);
}

export function setQuantity(cards: readonly DeckCard[], cardId: string, quantity: number): DeckCard[] {
  if (quantity <= 0) return cards.filter((line) => line.cardId !== cardId);
  const capped = Math.min(quantity, DECK_SIZE);
  return cards.some((line) => line.cardId === cardId)
    ? cards.map((line) => (line.cardId === cardId ? { cardId, quantity: capped } : line))
    : [...cards, { cardId, quantity: capped }];
}

/** Nome livre para endereço, sem repetir os existentes. */
export function uniqueSlug(name: string, taken: readonly string[]) {
  const base = name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "deck";
  // "novo" e "importar" são páginas.
  const used = new Set([...taken, "novo", "importar"]);
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix++;
  return `${base}-${suffix}`;
}

export const coverOptions = (cards: readonly DeckCard[], index: CardIndex): Card[] => {
  const all = resolveCards(cards, index).map(({ card }) => card);
  return all.filter((card) => card.pokemonId !== null);
};
