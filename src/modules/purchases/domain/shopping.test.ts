import { describe, expect, it } from "vitest";
import type { SalePick } from "@/modules/sales/domain/picking";
import type { Sale, SaleStatus } from "@/modules/sales/domain/sale";
import { neededCopies, sparePrints, type StockIndex } from "@/modules/stock/domain/stock";
import { exampleCards } from "@tests/support/example/data";
import { draftCards, draftSummary, type DraftLine } from "./purchase";
import { filterShopping, salesToBuyFor, shoppingList, shoppingTotals, withChosen } from "./shopping";

const dreepy = "sv06-128";
const dragapult = "sv06-130";
const ultraBall = "me01-131";
const index = new Map(exampleCards.map((card) => [card.id, card]));
const position = new Map(exampleCards.map((card, place) => [card.id, place]));
const owned = (quantities: Record<string, number>): StockIndex =>
  new Map(Object.entries(quantities).map(([id, quantity]) => [id, { quantity, movedAt: 0 }]));

let id = 0;
const sale = (status: SaleStatus, cards: Record<string, number>): Sale => ({
  id: ++id,
  version: 1,
  customer: null,
  deckName: `Deck ${id}`,
  coverCardId: null,
  status,
  quotedOn: "2026-12-01",
  dueOn: null,
  deliveredOn: null,
  priceCents: 0,
  soldCostCents: null,
  list: { cards: Object.entries(cards).map(([cardId, quantity]) => ({ cardId, quantity })), pendingLines: [] },
});
const missing = (sales: Sale[], stock: StockIndex, withQuotes = false, picks: SalePick[] = []) =>
  Object.fromEntries(shoppingList(sales, picks, stock, index, withQuotes).map((item) => [item.card.id, item.missing]));

describe("lista de compras", () => {
  it("junta as encomendas em montagem e desconta o estoque uma vez só", () => {
    const sales = [sale("assembling", { [dreepy]: 4, [dragapult]: 3 }), sale("assembling", { [dreepy]: 4 })];
    expect(missing(sales, owned({ [dreepy]: 5, [dragapult]: 3 }))).toEqual({ [dreepy]: 3 });
    const [item] = shoppingList(sales, [], owned({ [dreepy]: 5 }), index, false);
    expect(item).toMatchObject({ needed: 8, free: 5, missing: 3, held: [] });
    expect(item!.uses.map(({ quantity }) => quantity)).toEqual([4, 4]);
  });
  it("orçamento só entra quando pedido; entregue e cancelada, nunca", () => {
    const sales = [
      sale("quote", { [dreepy]: 4 }),
      sale("delivered", { [dreepy]: 4 }),
      sale("cancelled", { [dreepy]: 4 }),
    ];
    expect(missing(sales, owned({}))).toEqual({});
    expect(missing(sales, owned({}), true)).toEqual({ [dreepy]: 4 });
    expect(salesToBuyFor(sales, true)).toHaveLength(1);
  });
  it("o deck concluído fica com as cartas dele, mas não compra nada", () => {
    const done = sale("done", { [dreepy]: 4, [ultraBall]: 4 });
    const sales = [done, sale("assembling", { [dreepy]: 2 })];
    expect(missing(sales, owned({ [dreepy]: 5 }))).toEqual({ [dreepy]: 1 });
    // O estoque não cobre nem o concluído: o que falta a ele não vira compra.
    expect(missing(sales, owned({ [dreepy]: 1 }))).toEqual({ [dreepy]: 2 });
    expect(shoppingList(sales, [], owned({ [dreepy]: 5 }), index, false)[0]!.held).toEqual([
      { sale: done, quantity: 4 },
    ]);
  });
  it("cópia separada que o estoque não conta não é comprada de novo", () => {
    const [first, second] = [sale("assembling", { [dreepy]: 4 }), sale("assembling", { [dreepy]: 4 })];
    const picks = (quantity: number) => [{ saleId: first!.id, cardId: dreepy, quantity }];
    // Separar o que o estoque já contava não muda a conta: as duas encomendas já entravam nela.
    expect(missing([first!, second!], owned({ [dreepy]: 5 }), false, picks(4))).toEqual({ [dreepy]: 3 });
    expect(missing([first!, second!], owned({}), false, picks(3))).toEqual({ [dreepy]: 5 });
    // Sobra de uma lista que mudou não cobre a outra encomenda.
    expect(missing([first!, second!], owned({}), false, picks(9))).toEqual({ [dreepy]: 4 });
  });
  it("carta fora do catálogo é erro, e não some da lista", () => {
    expect(() => missing([sale("assembling", { "nao-existe": 1 })], owned({}))).toThrow(/ausente/);
  });
  it("a carta marcada continua na lista quando deixa de faltar, uma vez só", () => {
    const items = shoppingList([sale("assembling", { [dreepy]: 2 })], [], owned({}), index, false);
    const listed = withChosen(items, [dreepy, dragapult, "saiu-do-catalogo"], index);
    expect(listed.map(({ card, missing: left }) => [card.id, left])).toEqual([
      [dreepy, 2],
      [dragapult, 0],
    ]);
    expect(shoppingTotals(listed)).toEqual(shoppingTotals(items));
  });
  it("aponta outra versão só com as cópias que nenhuma encomenda usa", () => {
    const cards = exampleCards.slice(0, 3).map((card, place) => ({ ...card, simpleId: place < 2 ? "x" : null }));
    const [asked, other, unrelated] = cards;
    const stock = owned({ [other!.id]: 3, [unrelated!.id]: 9 });
    expect(sparePrints(asked!, cards, stock, new Map())).toEqual([{ card: other, copies: 3 }]);
    expect(sparePrints(asked!, cards, stock, neededCopies([[{ cardId: other!.id, quantity: 1 }]]))).toEqual([
      { card: other, copies: 2 },
    ]);
    expect(sparePrints(asked!, cards, stock, new Map([[other!.id, 3]]))).toEqual([]);
    expect(sparePrints(unrelated!, cards, stock, new Map())).toEqual([]);
  });
  it("soma, filtra e ordena", () => {
    const priced = new Map(
      [...index].map(([key, card]) => [key, { ...card, costCents: key === dragapult ? 900 : 100 }]),
    );
    const items = shoppingList(
      [sale("assembling", { [dreepy]: 4, [dragapult]: 2, [ultraBall]: 3 })],
      [],
      owned({}),
      priced,
      false,
    );
    expect(shoppingTotals(items)).toEqual({ copies: 9, estimatedCents: 2_500 });
    const find = (changes: object) =>
      filterShopping(items, { search: "", set: "", category: "", order: "", ...changes }, position).map(
        ({ card }) => card.id,
      );
    expect(find({})).toEqual([dragapult, dreepy, ultraBall]);
    expect(find({ order: "mais" })).toEqual([dreepy, ultraBall, dragapult]);
    expect(find({ order: "nome" })).toEqual([dragapult, dreepy, ultraBall]);
    expect([find({ category: "trainer" }), find({ search: "twm 130" })]).toEqual([[ultraBall], [dragapult]]);
  });
});

describe("cartas marcadas", () => {
  const draft = (...list: [string, DraftLine][]) => new Map(list);
  it("sem valor é pendência, nunca zero; de graça precisa ser digitado", () => {
    const empty = draft([dreepy, { quantity: "2", price: "" }], [dragapult, { quantity: "1", price: "10,50" }]);
    expect(draftSummary(empty)).toEqual({ copies: 3, cents: 1_050, pending: 1 });
    expect(draftCards(empty)).toBeNull();
    expect(draftCards(draft([dreepy, { quantity: "2", price: "0" }]))).toEqual([
      { cardId: dreepy, quantity: 2, unitCostCents: 0 },
    ]);
  });
  it("recusa quantidade e valor ambíguos", () => {
    for (const line of [
      { quantity: "0", price: "1" },
      { quantity: "", price: "1" },
      { quantity: "1,5", price: "1" },
      { quantity: "10000", price: "1" },
      { quantity: "1", price: "10.50" },
      { quantity: "1", price: "-1" },
    ]) {
      expect(draftCards(draft([dreepy, line])), JSON.stringify(line)).toBeNull();
    }
  });
});
