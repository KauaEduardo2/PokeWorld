import { describe, expect, it } from "vitest";
import { buildListIndex, readDeckList } from "@/modules/decks/domain/import-list";
import { exampleCards } from "@tests/support/example/data";
import { readStockList } from "./read-stock";
import {
  boxCards,
  copiesInOtherPrints,
  filterStock,
  neededCopies,
  shortfall,
  stockTotals,
  type StockFilter,
  type StockIndex,
} from "./stock";
import { stockChangeSchema } from "./stock-input";

const dreepy = "sv06-128";
const dragapult = "sv06-130";
const ultraBall = "me01-131";
const stock: StockIndex = new Map([
  [dreepy, { quantity: 4, movedAt: 1 }],
  [dragapult, { quantity: 1, movedAt: 3 }],
  [ultraBall, { quantity: 0, movedAt: 9 }],
]);
const needed = neededCopies([
  [
    { cardId: dragapult, quantity: 2 },
    { cardId: ultraBall, quantity: 1 },
  ],
  [{ cardId: dragapult, quantity: 1 }],
]);
const demands = new Map([
  [dreepy, { reserved: 3, packed: 0, quoted: 9 }],
  [dragapult, { reserved: 1, packed: 1, quoted: 0 }],
]);
const all: StockFilter = { search: "", set: "", category: "", situation: "", order: "" };
const find = (changes: Partial<StockFilter> = {}, options = {}) =>
  filterStock(exampleCards, stock, needed, demands, { ...all, ...changes }, options).map((card) => card.id);

describe("consulta do estoque", () => {
  it("soma cópias e cartas diferentes, sem contar a que acabou", () => {
    expect(stockTotals(stock)).toEqual({ copies: 5, kinds: 2 });
    expect(stockTotals(new Map())).toEqual({ copies: 0, kinds: 0 });
  });
  it("mostra só o que há, com a última mexida na frente", () => {
    expect(find()).toEqual([dragapult, dreepy]);
    expect(find({ order: "mais" })).toEqual([dreepy, dragapult]);
    expect(find({ order: "nome" })).toEqual([dragapult, dreepy]);
  });
  it("filtra por quantidade, tipo e texto", () => {
    expect([find({ situation: "quatro" }), find({ situation: "uma" })]).toEqual([[dreepy], [dragapult]]);
    expect([find({ search: "twm 128" }), find({ category: "trainer" })]).toEqual([[dreepy], []]);
  });
  it("soma o que as encomendas pedem e aponta o que falta, inclusive o que não há", () => {
    expect(needed.get(dragapult)).toBe(3);
    expect(find({ situation: "faltam" }).toSorted()).toEqual([ultraBall, dragapult].toSorted());
  });
  it("mostra só as que dá para vender: orçamento não segura carta", () => {
    expect(find({ situation: "vender" })).toEqual([dreepy]);
    // Carta que nenhuma encomenda pede está toda livre.
    expect(
      filterStock(exampleCards, stock, needed, new Map(), { ...all, situation: "vender" }).map((card) => card.id),
    ).toEqual([dragapult, dreepy]);
  });
  it("para adicionar, mostra o catálogo inteiro e ignora a situação", () => {
    expect(find({ situation: "uma" }, { all: true })).toHaveLength(exampleCards.length);
  });
  it("conta a mesma carta em outras impressões, que valem o mesmo no jogo", () => {
    const [first, second, other] = exampleCards.map((card, index) => ({ ...card, simpleId: index < 2 ? "x" : null }));
    const owned: StockIndex = new Map([
      [first!.id, { quantity: 1, movedAt: 0 }],
      [second!.id, { quantity: 6, movedAt: 0 }],
    ]);
    expect(copiesInOtherPrints(first!, [first!, second!, other!], owned)).toBe(6);
    expect(copiesInOtherPrints(other!, [first!, second!, other!], owned)).toBe(0);
  });
  it("diz quantas cópias faltam para uma lista, sem contar a sobra das outras", () => {
    const list = [
      { cardId: dragapult, quantity: 3 },
      { cardId: dreepy, quantity: 4 },
      { cardId: ultraBall, quantity: 1 },
    ];
    expect(shortfall(list, { [dragapult]: 1, [dreepy]: 9 })).toEqual([
      { cardId: dragapult, missing: 2 },
      { cardId: ultraBall, missing: 1 },
    ]);
  });
  it("a caixa mostra as últimas mexidas", () => {
    expect(boxCards(exampleCards, stock, 1).map((card) => card.id)).toEqual([dragapult]);
  });
});

describe("cartas digitadas", () => {
  const index = buildListIndex(exampleCards);
  const read = (text: string) =>
    readStockList(text, index).map(({ quantity, cardId, status }) => [quantity, cardId, status]);

  it("aceita com ou sem quantidade, nome, zeros e maiúsculas", () => {
    for (const text of ["4 TWM 128", "4x twm 128", "4 Dreepy TWM 128", "4 dreepy twm 0128"])
      expect(read(text), text).toEqual([[4, dreepy, "accepted"]]);
    expect(read("TWM 130")).toEqual([[1, dragapult, "accepted"]]);
    expect(read("120 MEE 5")).toEqual([[120, "mee-005", "accepted"]]);
    expect(read("10 Basic {P} Energy MEE 5")).toEqual([[10, "mee-005", "accepted"]]);
  });
  it("sem a impressão exata, pergunta em vez de trocar", () => {
    const [line] = readStockList("3 Boss's Orders PAL 172", index);
    expect(line).toMatchObject({ quantity: 3, status: "choose", cardId: null });
    expect(line!.options).toContain("me01-114");
    expect(read("2 Ultra Ball")).toEqual([[2, null, "choose"]]);
    expect(read("Basic {P} Energy SVE 5")).toEqual([[1, null, "choose"]]);
  });
  it("nome que não bate com o número fica para a pessoa", () => {
    const [line] = readStockList("1 Dreepy TWM 130", index);
    expect(line).toMatchObject({ status: "choose", cardId: null, options: [dragapult, dreepy] });
  });
  it("não descarta linha: a que não achou volta com o motivo", () => {
    expect(read("Pokémon: 2\nXYZ 9\n0 TWM 128\n\nTotal Cards: 60")).toEqual([
      [1, null, "not-found"],
      [0, null, "unread"],
    ]);
  });
  it("toda carta do catálogo é achada só pela sigla e número", () => {
    for (const card of exampleCards)
      expect(read(`2 ${card.setCode} ${card.number}`)).toEqual([[2, card.id, "accepted"]]);
  });
});

describe("pedido da tela", () => {
  const key = "7f0c1c52-6d0f-4a6e-9f3b-0d6f6f0a1b2c";
  const valid = { key, reason: "manual", moves: [{ cardId: dreepy, delta: 1 }] };
  it("aceita só mudanças que fazem sentido", () => {
    expect(stockChangeSchema.safeParse(valid).success).toBe(true);
    expect(stockChangeSchema.safeParse({ ...valid, reason: "count", expected: 5 }).success).toBe(true);
    for (const wrong of [
      { key: "x" },
      { reason: "sale" },
      { reason: "count" },
      { expected: 1 },
      { moves: [] },
      { moves: [{ cardId: dreepy, delta: 0 }] },
      { moves: [{ cardId: dreepy, delta: 1.5 }] },
      { moves: [{ cardId: dreepy, delta: 10_000 }] },
      {
        moves: [
          { cardId: dreepy, delta: 1 },
          { cardId: dreepy, delta: 2 },
        ],
      },
    ]) {
      expect(stockChangeSchema.safeParse({ ...valid, ...wrong }).success, JSON.stringify(wrong)).toBe(false);
    }
  });
});

describe("texto hostil", () => {
  it("linha com milhares de espaços não trava os leitores", () => {
    const index = buildListIndex(exampleCards);
    const gap = " ".repeat(9_900);
    for (const line of [`1 a${gap}b`, `Total${gap}x`, `1 ${"A1 ".repeat(3_300)}!`]) {
      const start = performance.now();
      readStockList(line, index);
      readDeckList(line, index, ["H", "I", "J"]);
      expect(performance.now() - start, line.slice(0, 10)).toBeLessThan(150);
    }
  });
});
