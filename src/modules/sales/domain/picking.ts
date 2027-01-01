import { isInRotation, type Card, type CardIndex } from "@/modules/catalog/domain/card";
import { countCopies, type DeckCard, type DeckList } from "@/modules/decks/domain/deck";
import { lineQuantity } from "@/modules/decks/domain/import-list";
import { copiesOf, type StockIndex } from "@/modules/stock/domain/stock";
import type { CardUse, Sale } from "./sale";

/** Cópias de uma carta já separadas para uma venda. Só existe enquanto ela está em montagem ou concluída. */
export type SalePick = DeckCard & { saleId: number };
/** Cópias separadas de cada carta, em uma venda. */
export type PickIndex = ReadonlyMap<string, number>;

export const picksOfSale = (picks: readonly SalePick[], saleId: number): PickIndex =>
  new Map(picks.flatMap((pick) => (pick.saleId === saleId ? [[pick.cardId, pick.quantity] as const] : [])));

/** Quantas cópias de cada carta a lista da venda pede. */
export const listedCopies = ({ list }: Pick<Sale, "list">): PickIndex =>
  new Map((list?.cards ?? []).map(({ cardId, quantity }) => [cardId, quantity]));

/** Cópias que já estão no deck: em montagem, as separadas; em concluído, a lista inteira, sem somar as marcações que ficaram. */
export function copiesInDeck(sale: Sale, picks: readonly SalePick[]): PickIndex {
  if (sale.status === "done") return listedCopies(sale);
  return sale.status === "assembling" ? picksOfSale(picks, sale.id) : new Map();
}

/** Junta, por carta, as vendas que a levam. */
export function usesByCard(
  sales: readonly Sale[],
  copiesOfSale: (sale: Sale) => PickIndex,
): ReadonlyMap<string, CardUse[]> {
  const uses = new Map<string, CardUse[]>();
  for (const sale of sales) {
    for (const [cardId, quantity] of copiesOfSale(sale))
      uses.set(cardId, [...(uses.get(cardId) ?? []), { sale, quantity }]);
  }
  return uses;
}

/** Quanto do deck já foi separado. Linha sem carta definida conta como faltando: ninguém consegue separá-la. */
export function pickingProgress({ cards, pendingLines }: Pick<DeckList, "cards" | "pendingLines">, picks: PickIndex) {
  const needed = new Map(cards.map(({ cardId, quantity }) => [cardId, quantity]));
  const total = countCopies(cards) + pendingLines.reduce((sum, line) => sum + lineQuantity(line), 0);
  /** Cartas definidas que ainda não foram separadas. */
  const remaining = cards.flatMap(({ cardId, quantity }): DeckCard[] => {
    const left = quantity - (picks.get(cardId) ?? 0);
    return left > 0 ? [{ cardId, quantity: left }] : [];
  });
  const picked = countCopies(cards) - countCopies(remaining);
  /** Separadas que a lista não pede mais: precisam sair do deck. */
  const leftovers = [...picks].flatMap(([cardId, quantity]): DeckCard[] => {
    const extra = quantity - (needed.get(cardId) ?? 0);
    return extra > 0 ? [{ cardId, quantity: extra }] : [];
  });
  const missing = total - picked;
  return {
    total,
    picked,
    missing,
    remaining,
    leftovers,
    complete: total > 0 && missing === 0 && leftovers.length === 0,
  };
}
export type PickingProgress = ReturnType<typeof pickingProgress>;

/** Uma carta do deck que está sendo montado. */
export type PickingItem = {
  card: Card;
  needed: number;
  /** Já separadas, até o que a lista pede. */
  picked: number;
  /** Das que faltam separar, as que há no estoque sem estar em outro deck. */
  inStock: number;
  /** Das que faltam separar, as que não há. */
  toBuy: number;
  /** Separadas além do que o estoque conta: a contagem dele pode estar errada. */
  uncounted: number;
  /** Outros decks que já levaram cópias. */
  held: CardUse[];
};

/** As cartas do deck com a situação de cada uma. Cópia separada para outro deck, ou em deck concluído, não está livre. */
export function pickingItems(
  sale: { id: number; cards: readonly DeckCard[] },
  picks: readonly SalePick[],
  sales: readonly Sale[],
  stock: StockIndex,
  index: CardIndex,
): PickingItem[] {
  const own = picksOfSale(picks, sale.id);
  const others = usesByCard(
    sales.filter(({ id }) => id !== sale.id),
    (other) => copiesInDeck(other, picks),
  );
  return sale.cards.map(({ cardId, quantity: needed }) => {
    const card = index.get(cardId);
    if (!card) throw new Error(`Carta ausente do catálogo: ${cardId}`);
    const held = others.get(cardId) ?? [];
    const available = Math.max(0, copiesOf(stock, cardId) - countCopies(held));
    const picked = Math.min(needed, own.get(cardId) ?? 0);
    const left = needed - picked;
    const inStock = Math.min(left, Math.max(0, available - picked));
    return { card, needed, picked, inStock, toBuy: left - inStock, uncounted: Math.max(0, picked - available), held };
  });
}

/** As cartas do estoque que podem entrar no lugar de outra versão: fora da rotação, o servidor recusa a troca. */
export const swappableCards = (cards: readonly Card[], stock: StockIndex, marks: readonly string[]) =>
  cards.filter((card) => copiesOf(stock, card.id) > 0 && isInRotation(card, marks));

export const pickingFilters = { all: "Todas", take: "Separar", buy: "Comprar" } as const;
export type PickingFilter = keyof typeof pickingFilters;
export const matchesFilter = ({ inStock, toBuy }: PickingItem, filter: PickingFilter) =>
  filter === "all" || (filter === "take" ? inStock : toBuy) > 0;
