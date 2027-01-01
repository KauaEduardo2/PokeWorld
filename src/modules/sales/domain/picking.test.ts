import { describe, expect, it } from "vitest";
import type { StockIndex } from "@/modules/stock/domain/stock";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { matchesFilter, pickingItems, pickingProgress, picksOfSale, swappableCards, type SalePick } from "./picking";
import type { Sale, SaleStatus } from "./sale";

const dreepy = "sv06-128";
const dragapult = "sv06-130";
const ultraBall = "me01-131";
const index = new Map(exampleCards.map((card) => [card.id, card]));
const owned = (quantities: Record<string, number>): StockIndex =>
  new Map(Object.entries(quantities).map(([id, quantity]) => [id, { quantity, movedAt: 0 }]));
const cards = [
  { cardId: dragapult, quantity: 3 },
  { cardId: ultraBall, quantity: 4 },
  { cardId: dreepy, quantity: 4 },
];
const other = (id: number, status: SaleStatus): Sale => ({
  id,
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
  list: { cards: [{ cardId: dreepy, quantity: 2 }], pendingLines: [] },
});
const pick = (saleId: number, cardId: string, quantity: number): SalePick => ({ saleId, cardId, quantity });
const situation = (picks: SalePick[], sales: Sale[], stock: StockIndex) =>
  Object.fromEntries(
    pickingItems({ id: 1, cards }, picks, sales, stock, index).map(({ card, picked, inStock, toBuy, uncounted }) => [
      card.id,
      [picked, inStock, toBuy, uncounted],
    ]),
  );

describe("situação de cada carta", () => {
  it("separa o que está pronto, o que há no estoque e o que falta comprar", () => {
    const picks = [pick(1, dragapult, 3), pick(1, ultraBall, 2), pick(1, dreepy, 3)];
    // [separadas, no estoque, comprar, além do estoque]: o exemplo do pedido.
    expect(situation(picks, [], owned({ [dragapult]: 3, [ultraBall]: 9, [dreepy]: 3 }))).toEqual({
      [dragapult]: [3, 0, 0, 0],
      [ultraBall]: [2, 2, 0, 0],
      [dreepy]: [3, 0, 1, 0],
    });
  });
  it("parte no estoque e parte por comprar aparecem juntas", () => {
    expect(situation([], [], owned({ [dreepy]: 1 }))[dreepy]).toEqual([0, 1, 3, 0]);
  });
  it("não conta como livre a carta separada para outro deck, nem a de deck concluído", () => {
    const stock = owned({ [dreepy]: 4 });
    expect(situation([pick(2, dreepy, 1)], [other(2, "assembling")], stock)[dreepy]).toEqual([0, 3, 1, 0]);
    expect(situation([], [other(2, "done")], stock)[dreepy]).toEqual([0, 2, 2, 0]);
    // Em montagem sem nada separado, e orçamento, não seguram carta nenhuma.
    expect(situation([], [other(2, "assembling"), other(3, "quote")], stock)[dreepy]).toEqual([0, 4, 0, 0]);
    expect(pickingItems({ id: 1, cards }, [], [other(2, "done")], stock, index)[2]!.held).toMatchObject([
      { sale: { id: 2 }, quantity: 2 },
    ]);
  });
  it("aponta a cópia separada que o estoque não conta", () => {
    expect(situation([pick(1, dreepy, 3)], [], owned({ [dreepy]: 1 }))[dreepy]).toEqual([3, 0, 1, 2]);
  });
  it("filtra pelo que falta fazer", () => {
    const items = pickingItems(
      { id: 1, cards },
      [pick(1, dragapult, 3)],
      [],
      owned({ [dragapult]: 3, [ultraBall]: 1 }),
      index,
    );
    const shown = (filter: "all" | "take" | "buy") =>
      items.filter((item) => matchesFilter(item, filter)).map(({ card }) => card.id);
    expect([shown("all").length, shown("take"), shown("buy")]).toEqual([3, [ultraBall], [ultraBall, dreepy]]);
  });
  it("só oferece para a troca o que há no estoque e está na rotação", () => {
    const [valid, old, missing] = exampleCards
      .slice(0, 3)
      .map((card, place) => ({ ...card, basicEnergy: false, mark: place === 1 ? "F" : exampleMarks[0]! }));
    expect(swappableCards([valid!, old!, missing!], owned({ [valid!.id]: 1, [old!.id]: 4 }), exampleMarks)).toEqual([
      valid,
    ]);
  });
  it("carta fora do catálogo é erro, e não some do deck", () => {
    expect(() =>
      pickingItems({ id: 1, cards: [{ cardId: "nao-existe", quantity: 1 }] }, [], [], owned({}), index),
    ).toThrow(/ausente/);
  });
});

describe("progresso", () => {
  const progress = (picks: SalePick[], pendingLines: string[] = []) =>
    pickingProgress({ cards, pendingLines }, picksOfSale(picks, 1));
  const everything = cards.map(({ cardId, quantity }) => pick(1, cardId, quantity));

  it("soma só as cópias desta venda", () => {
    expect(progress([pick(1, dreepy, 3), pick(2, dreepy, 4)])).toMatchObject({
      total: 11,
      picked: 3,
      missing: 8,
      complete: false,
    });
    expect(progress([pick(1, dreepy, 3), pick(1, ultraBall, 4)]).remaining).toEqual([
      { cardId: dragapult, quantity: 3 },
      { cardId: dreepy, quantity: 1 },
    ]);
    expect(progress(everything)).toMatchObject({ picked: 11, missing: 0, complete: true });
  });
  it("linha sem carta definida impede o tudo separado", () => {
    expect(progress(everything, ["2 Carta Estranha XYZ 12", "texto solto"])).toMatchObject({
      total: 14,
      picked: 11,
      missing: 3,
      complete: false,
    });
  });
  it("a sobra de uma lista que mudou é apontada e não conta no progresso", () => {
    const changed = progress([...everything.slice(0, 2), pick(1, dreepy, 5), pick(1, "sv06.5-018", 1)]);
    expect(changed).toMatchObject({
      picked: 11,
      missing: 0,
      complete: false,
      leftovers: [
        { cardId: dreepy, quantity: 1 },
        { cardId: "sv06.5-018", quantity: 1 },
      ],
    });
  });
  it("lista vazia nunca está completa", () => {
    expect(pickingProgress({ cards: [], pendingLines: [] }, new Map()).complete).toBe(false);
  });
});
