import { categories, trainerTypeLabels, type Card, type CardCategory, type CardIndex } from "@/modules/catalog/domain/card";
import type { DeckCard, DeckList } from "@/modules/decks/domain/deck";
import type { ImportedLine } from "@/modules/decks/domain/import-list";
import { matchesSearch } from "@/shared/text";

/** Deck em montagem. Não é gravado no banco: fica só na aba do navegador. */
export type Draft = Pick<DeckList, "cards" | "pendingLines">;
export type DraftLine = { card: Card; quantity: number };

export const emptyDraft: Draft = { cards: [], pendingLines: [] };

/** Soma ou tira cópias. A que chega a zero sai da lista. */
export function changeQuantity(cards: readonly DeckCard[], cardId: string, by: number): DeckCard[] {
  const known = cards.some((card) => card.cardId === cardId);
  return (known ? cards : [...cards, { cardId, quantity: 0 }])
    .map((card) => (card.cardId === cardId ? { cardId, quantity: card.quantity + by } : card))
    .filter((card) => card.quantity > 0);
}

/** A versão simples da carta da linha. Sem a impressão pedida, só vale quando todas as opções são a mesma carta; homônimas ficam para a pessoa. */
function simpleCardOf({ cardId, options, nameMatches }: ImportedLine, index: CardIndex): string | null {
  if (cardId) return index.get(cardId)?.simpleId ?? cardId;
  const [simpleId, ...others] = new Set(options.map((id) => index.get(id)?.simpleId));
  return nameMatches && others.length === 0 ? (simpleId ?? null) : null;
}

/** Monta o deck com a lista lida, direto nas versões que o Deck Builder mostra. `swapped` conta as cópias trocadas; linha sem carta certa fica pendente. */
export function draftFrom(lines: readonly ImportedLine[], index: CardIndex): Draft & { swapped: number } {
  const quantities = new Map<string, number>();
  const pendingLines: string[] = [];
  let swapped = 0;
  for (const line of lines) {
    const id = simpleCardOf(line, index);
    if (id === null) {
      pendingLines.push(line.raw);
      continue;
    }
    if (id !== line.cardId) swapped += line.quantity;
    quantities.set(id, (quantities.get(id) ?? 0) + line.quantity);
  }
  return { cards: [...quantities].map(([cardId, quantity]) => ({ cardId, quantity })), pendingLines, swapped };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isDeckCard = (value: unknown): value is DeckCard =>
  isRecord(value) && typeof value.cardId === "string" && Number.isInteger(value.quantity) && (value.quantity as number) > 0;

/** Longe de qualquer deck real: só impede que um rascunho alterado trave a página. */
const MAX_COPIES = 999;

/** Lê o rascunho guardado no navegador, que qualquer um pode ter alterado. */
export function parseDraft(text: string | null): Draft | null {
  let value: unknown;
  try {
    value = JSON.parse(text ?? "");
  } catch {
    return null;
  }
  if (!isRecord(value) || !Array.isArray(value.cards) || !Array.isArray(value.pendingLines)) return null;
  const { cards, pendingLines } = value;
  if (!cards.every(isDeckCard) || !pendingLines.every((line) => typeof line === "string")) return null;
  if (new Set(cards.map((card) => card.cardId)).size !== cards.length) return null;
  return { cards: cards.map(({ cardId, quantity }) => ({ cardId, quantity: Math.min(quantity, MAX_COPIES) })), pendingLines };
}

const trainerTypes = Object.keys(trainerTypeLabels);
function placeOf(card: Card) {
  if (card.category !== "trainer") return card.basicEnergy ? 0 : 1;
  const place = trainerTypes.indexOf(card.trainerType ?? "");
  return place < 0 ? trainerTypes.length : place; // sem tipo, no fim
}

/**
 * Ordem das cartas do deck: por categoria e, dentro dela, como o jogador as agrupa. Depende de quando a carta entrou, e não da quantidade: clicar em "+" não a tira do lugar.
 * Linhas evolutivas quase sempre têm artes de número seguido, e assim ficam juntas.
 */
export const arrangeLines = (lines: readonly DraftLine[]): DraftLine[] =>
  categories.flatMap((category) => {
    const group = lines.filter(({ card }) => card.category === category);
    return category === "pokemon" ? byFamily(group) : group.toSorted((a, b) => placeOf(a.card) - placeOf(b.card));
  });

function byFamily(lines: readonly DraftLine[]): DraftLine[] {
  const families: DraftLine[][] = [];
  for (const line of lines.toSorted((a, b) => (a.card.pokemonId ?? 0) - (b.card.pokemonId ?? 0))) {
    const family = families.at(-1);
    if (family && (line.card.pokemonId ?? 0) - (family.at(-1)!.card.pokemonId ?? 0) <= 1) family.push(line);
    else families.push([line]);
  }
  const entry = (family: DraftLine[]) => Math.min(...family.map((line) => lines.indexOf(line)));
  return families.toSorted((a, b) => entry(a) - entry(b)).flat();
}

export const orders = [["newest", "Mais novas primeiro"], ["name", "Nome, de A a Z"]] as const;

export type LibraryFilters = {
  category: CardCategory | "";
  search: string;
  set: string;
  energyType: string;
  stage: string;
  /** Tipo de treinador ou de energia, ou "ace-spec". */
  kind: string;
  order: (typeof orders)[number][0];
};
export const noFilters: LibraryFilters = { category: "", search: "", set: "", energyType: "", stage: "", kind: "", order: "newest" };

/** Mudar de categoria tira os filtros que só valem para a anterior. */
export const inCategory = (category: LibraryFilters["category"]) => ({ category, energyType: "", stage: "", kind: "" });

/** Uma versão de cada carta da rotação. */
export const libraryOf = (cards: readonly Card[]) => cards.filter((card) => card.simpleId === card.id);

const matchesKind = (card: Card, kind: string) =>
  kind === "ace-spec" ? card.aceSpec === true : kind === "basic" ? card.basicEnergy : kind === "special" ? !card.basicEnergy : card.trainerType === kind;

/** Cartas a mostrar, por categoria. Sem busca nem filtro, são todas. */
export function filterLibrary(library: readonly Card[], filters: LibraryFilters): Card[] {
  const { category, search, set, energyType, stage, kind, order } = filters;
  const found = library.filter(
    (card) =>
      (!category || card.category === category) &&
      (!set || card.set === set) &&
      (!energyType || card.energyType === energyType) &&
      (!stage || card.stage === stage) &&
      (!kind || matchesKind(card, kind)) &&
      (!search || matchesSearch(search, card.name, card.nameEn, card.setCode, card.number)),
  );
  if (order === "name") found.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return found.sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category) || Number(b.category === "energy" && b.basicEnergy) - Number(a.category === "energy" && a.basicEnergy));
}

/** O nome que está em uma linha pendente, para procurar no catálogo. */
export const searchFor = (pendingLine: string) =>
  pendingLine.replace(/^\d+x?\s+/, "").replace(/\s+PH$/, "").replace(/\s+[A-Z0-9-]{2,8}\s+[A-Z]*\d+[a-z]?$/, "");
