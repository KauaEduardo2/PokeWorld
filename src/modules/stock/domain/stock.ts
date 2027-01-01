import { matchesCard, otherPrints, type BasicFilter, type Card } from "@/modules/catalog/domain/card";
import type { DeckCard } from "@/modules/decks/domain/deck";

/** Cópias de uma mesma impressão. O banco também recusa mais que isso. */
export const MAX_STOCK = 9999;
export const tooManyCopies = `O limite é de ${MAX_STOCK} cópias de cada carta.`;
/** A quantidade digitada, ou `null` se não for um número até `MAX_STOCK`. */
export const readQuantity = (text: string) => (/^\d{1,4}$/.test(text.trim()) ? Number(text) : null);
/** Cartas diferentes em uma gravação só. */
export const MAX_MOVES = 500;

/** Uma impressão que o negócio tem. `movedAt` é a hora da última mudança, em milissegundos. */
export type StockItem = { cardId: string; quantity: number; movedAt: number };
export type Balance = Pick<StockItem, "cardId" | "quantity">;
export type StockIndex = ReadonlyMap<string, Omit<StockItem, "cardId">>;
export const copiesOf = (stock: StockIndex, cardId: string) => stock.get(cardId)?.quantity ?? 0;

export const reasonLabels = {
  manual: "À mão",
  count: "Contagem",
  list: "Lista colada",
  sale: "Venda",
  sale_return: "Devolução da venda",
  purchase: "Compra",
  purchase_undo: "Desfez a compra",
} as const;
export type StockReason = keyof typeof reasonLabels;

/** Uma entrada ou saída, com a carta como está no catálogo. */
export type StockMovement = {
  id: string;
  cardId: string;
  name: string;
  setCode: string;
  number: string;
  delta: number;
  balanceAfter: number;
  reason: StockReason;
  saleNumber: number | null;
  purchaseNumber: number | null;
  /** Data e hora em ISO. */
  createdAt: string;
};

export type StockTotals = { copies: number; kinds: number };
export function stockTotals(stock: StockIndex): StockTotals {
  const owned = [...stock.values()].filter(({ quantity }) => quantity > 0);
  return { copies: owned.reduce((sum, { quantity }) => sum + quantity, 0), kinds: owned.length };
}

/** Quantas cópias de cada impressão as encomendas abertas pedem. */
export function neededCopies(lists: readonly (readonly DeckCard[])[]): ReadonlyMap<string, number> {
  const needed = new Map<string, number>();
  for (const { cardId, quantity } of lists.flat()) needed.set(cardId, (needed.get(cardId) ?? 0) + quantity);
  return needed;
}

/** O que as encomendas abertas querem de uma carta. A conta vem pronta das vendas. */
export type CardDemand = {
  /** Cópias que os decks encomendados seguram, separadas ou não. */
  reserved: number;
  /** Das seguradas, as que já estão nos decks. */
  packed: number;
  /** Cópias que os orçamentos pedem: sem confirmação, não seguram nada. */
  quoted: number;
};

/** Quantas cópias dá para vender sem desfalcar um deck encomendado. `miscounted`: já saíram mais do que o estoque conta. */
export const availability = (quantity: number, { reserved, packed }: CardDemand) => ({
  free: Math.max(0, quantity - reserved),
  missing: Math.max(0, reserved - quantity),
  miscounted: packed > quantity,
});

/** O que falta para completar uma lista. `owned` traz só as cartas que há. */
export const shortfall = (cards: readonly DeckCard[], owned: Readonly<Record<string, number>>) =>
  cards.flatMap(({ cardId, quantity }) => {
    const missing = quantity - (owned[cardId] ?? 0);
    return missing > 0 ? [{ cardId, missing }] : [];
  });

/** Cópias da mesma carta em outras impressões: valem o mesmo no jogo. */
export const copiesInOtherPrints = (card: Card, cards: readonly Card[], stock: StockIndex) =>
  otherPrints(card, cards).reduce((sum, other) => sum + copiesOf(stock, other.id), 0);

export type SparePrint = { card: Card; copies: number };

/** Outras impressões da mesma carta com cópias que nenhuma encomenda aberta usa. `needed` conta todas as abertas. */
export const sparePrints = (
  card: Card,
  cards: readonly Card[],
  stock: StockIndex,
  needed: ReadonlyMap<string, number>,
): SparePrint[] =>
  otherPrints(card, cards)
    .map((other) => ({ card: other, copies: copiesOf(stock, other.id) - (needed.get(other.id) ?? 0) }))
    .filter(({ copies }) => copies > 0);

export const situations = [
  ["", "Tudo que tenho"],
  ["vender", "Pode vender"],
  ["faltam", "Faltam para encomendas"],
  ["quatro", "4 cópias ou mais"],
  ["uma", "Só 1 cópia"],
] as const;
export const orders = [
  ["", "Mexidas por último"],
  ["mais", "Mais cópias"],
  ["nome", "Nome"],
  ["expansao", "Por expansão"],
] as const;

export type StockFilter = BasicFilter & { situation: string; order: string };

/** `all`: o catálogo inteiro, para adicionar; sem ele, só o que há no estoque ou falta para as encomendas. */
export function filterStock(
  cards: readonly Card[],
  stock: StockIndex,
  needed: ReadonlyMap<string, number>,
  demands: ReadonlyMap<string, CardDemand>,
  filter: StockFilter,
  { all = false } = {},
) {
  const fits = (card: Card) => {
    if (all) return true;
    const quantity = copiesOf(stock, card.id);
    if (filter.situation === "vender") return quantity > (demands.get(card.id)?.reserved ?? 0);
    if (filter.situation === "faltam") return quantity < (needed.get(card.id) ?? 0);
    if (filter.situation === "quatro") return quantity >= 4;
    if (filter.situation === "uma") return quantity === 1;
    return quantity > 0;
  };
  const found = cards.filter((card) => fits(card) && matchesCard(card, filter));
  // O catálogo já vem por expansão e número, da mais nova para a mais antiga.
  if (filter.order === "mais") return found.toSorted((a, b) => copiesOf(stock, b.id) - copiesOf(stock, a.id));
  if (filter.order === "nome") return found.toSorted((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  if (filter.order === "" && !all)
    return found.toSorted((a, b) => (stock.get(b.id)?.movedAt ?? 0) - (stock.get(a.id)?.movedAt ?? 0));
  return found;
}

/** As cartas que aparecem na caixa: as últimas mexidas, com imagem. */
export function boxCards(cards: readonly Card[], stock: StockIndex, limit = 5) {
  return cards
    .filter((card) => card.image !== null && copiesOf(stock, card.id) > 0)
    .toSorted((a, b) => stock.get(b.id)!.movedAt - stock.get(a.id)!.movedAt)
    .slice(0, limit);
}
