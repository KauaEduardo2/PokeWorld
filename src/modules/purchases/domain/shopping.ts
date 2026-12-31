import { matchesCard, otherPrints, type BasicFilter, type Card, type CardIndex } from "@/modules/catalog/domain/card";
import type { CardUse, Sale, SaleStatus } from "@/modules/sales/domain/sale";
import { copiesOf, type StockIndex } from "@/modules/stock/domain/stock";
import { countCopies } from "./purchase";

/** Uma carta que as encomendas pedem e o estoque não cobre. */
export type ShoppingItem = {
  card: Card;
  /** Cópias que as encomendas da lista pedem. */
  needed: number;
  /** Cópias que há no estoque para elas, sem contar as dos decks já montados. */
  free: number;
  missing: number;
  uses: CardUse[];
  /** Decks concluídos que já levaram cópias: elas só saem do estoque na entrega. */
  held: CardUse[];
};

function usesOf(sales: readonly Sale[]) {
  const uses = new Map<string, CardUse[]>();
  for (const sale of sales) {
    for (const { cardId, quantity } of sale.list?.cards ?? []) uses.set(cardId, [...(uses.get(cardId) ?? []), { sale, quantity }]);
  }
  return uses;
}

/** Em montagem sempre entra; orçamento, só quando a pessoa pede. Concluído já está montado: não compra nada. */
export function salesToBuyFor(sales: readonly Sale[], withQuotes: boolean) {
  const statuses: SaleStatus[] = withQuotes ? ["assembling", "quote"] : ["assembling"];
  return sales.filter(({ status }) => statuses.includes(status));
}

/** O que falta comprar. Os decks concluídos ficam com as cópias deles antes das outras encomendas. */
export function shoppingList(sales: readonly Sale[], stock: StockIndex, index: CardIndex, withQuotes: boolean): ShoppingItem[] {
  const held = usesOf(sales.filter(({ status }) => status === "done"));
  return [...usesOf(salesToBuyFor(sales, withQuotes))].flatMap(([cardId, uses]) => {
    const card = index.get(cardId);
    if (!card) throw new Error(`Carta ausente do catálogo: ${cardId}`);
    const reserved = held.get(cardId) ?? [];
    const needed = countCopies(uses);
    const free = Math.max(0, copiesOf(stock, cardId) - countCopies(reserved));
    return needed > free ? [{ card, needed, free, missing: needed - free, uses, held: reserved }] : [];
  });
}

/** A carta já marcada como comprada continua na lista, mesmo que tenha deixado de faltar. */
export function withChosen(items: readonly ShoppingItem[], chosen: Iterable<string>, index: CardIndex): ShoppingItem[] {
  const listed = new Set(items.map(({ card }) => card.id));
  const extra = [...chosen].flatMap((cardId) => (listed.has(cardId) ? [] : (index.get(cardId) ?? [])));
  return [...items, ...extra.map((card) => ({ card, needed: 0, free: 0, missing: 0, uses: [], held: [] }))];
}

export type SparePrint = { card: Card; copies: number };

/** Outras impressões da mesma carta com cópias que nenhuma encomenda aberta usa. `needed` conta todas as abertas. */
export const sparePrints = (card: Card, cards: readonly Card[], stock: StockIndex, needed: ReadonlyMap<string, number>): SparePrint[] =>
  otherPrints(card, cards)
    .map((other) => ({ card: other, copies: copiesOf(stock, other.id) - (needed.get(other.id) ?? 0) }))
    .filter(({ copies }) => copies > 0);

export const estimatedCents = ({ card, missing }: Pick<ShoppingItem, "card" | "missing">) => card.costCents * missing;

export function shoppingTotals(items: readonly ShoppingItem[]) {
  return { copies: items.reduce((sum, { missing }) => sum + missing, 0), estimatedCents: items.reduce((sum, item) => sum + estimatedCents(item), 0) };
}

export const shoppingOrders = [["", "Maior valor"], ["mais", "Mais cópias"], ["nome", "Nome"], ["expansao", "Por expansão"]] as const;
export type ShoppingFilter = BasicFilter & { order: string };
const byValue = (a: ShoppingItem, b: ShoppingItem) => estimatedCents(b) - estimatedCents(a);

/** `position`: lugar da carta no catálogo, que já vem por expansão e número. */
export function filterShopping(items: readonly ShoppingItem[], filter: ShoppingFilter, position: ReadonlyMap<string, number>) {
  const place = ({ card }: ShoppingItem) => position.get(card.id) ?? 0;
  const compare: Record<string, (a: ShoppingItem, b: ShoppingItem) => number> = {
    mais: (a, b) => b.missing - a.missing,
    nome: (a, b) => a.card.name.localeCompare(b.card.name, "pt-BR"),
    expansao: () => 0,
  };
  const order = compare[filter.order] ?? byValue;
  return items.filter(({ card }) => matchesCard(card, filter)).toSorted((a, b) => order(a, b) || place(a) - place(b));
}
