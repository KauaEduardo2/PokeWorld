import { describe, expect, it } from "vitest";
import type { Card } from "@/modules/catalog/domain/card";
import { exampleCards } from "@tests/support/example/data";
import { buildBinder, EVERY_CARD, nearestPage, sameSpread, spreadOf, turnFrom, visiblePages } from "./binder";
import type { StockIndex } from "./stock";

const base = exampleCards.find((card) => card.id === "sv06-128")!;
const make = (number: string, changes: Partial<Card> = {}): Card => ({
  ...base,
  id: `${changes.set ?? "A"}-${number}`,
  set: "A",
  number,
  ...changes,
});
const many = (count: number, changes: Partial<Card> = {}) =>
  Array.from({ length: count }, (_, index) => make(String(index + 1), changes));
const own = (cards: readonly Card[], copies = 1): StockIndex =>
  new Map(cards.map((card) => [card.id, { quantity: copies, movedAt: 0 }]));
const build = (cards: readonly Card[], order = "", only = "") => buildBinder(cards, own(cards), { order, only });
const outline = (binder: ReturnType<typeof build>) =>
  binder.pages.map(({ section, first, cards }) => [section.name, first, cards.length]);
const energy = (number: string) =>
  make(number, { set: "Energia", category: "energy", basicEnergy: true, energyType: null });

describe("páginas do fichário", () => {
  it.each([
    [0, []],
    [1, [1]],
    [9, [9]],
    [10, [9, 1]],
    [18, [9, 9]],
    [19, [9, 9, 1]],
  ])("divide %i cartas em bolsos de nove", (count, sizes) => {
    expect(build(many(count)).pages.map((page) => page.cards.length)).toEqual(sizes);
  });
  it("só mostra carta com cópia, com a quantidade", () => {
    const [one, two, gone] = many(3) as [Card, Card, Card];
    const stock: StockIndex = new Map([
      [one.id, { quantity: 1, movedAt: 0 }],
      [two.id, { quantity: 3, movedAt: 0 }],
      [gone.id, { quantity: 0, movedAt: 0 }],
    ]);
    expect(
      buildBinder([one, two, gone], stock, { order: "", only: "" }).pages[0]!.cards.map(({ card, copies }) => [
        card.number,
        copies,
      ]),
    ).toEqual([
      ["1", 1],
      ["2", 3],
    ]);
  });
  it("cada expansão começa em página nova, na ordem do catálogo", () => {
    const binder = build([...many(10, { set: "Nova" }), ...many(2, { set: "Antiga" })]);
    expect(outline(binder)).toEqual([
      ["Nova", true, 9],
      ["Nova", false, 1],
      ["Antiga", true, 2],
    ]);
    expect(binder.sections.map(({ name, page }) => [name, page])).toEqual([
      ["Nova", 1],
      ["Antiga", 3],
    ]);
  });
  it("ordena o número como número, com as letras no fim", () => {
    const binder = build(["10", "B", "9", "100", "TG02", "TG10", "1"].map((number) => make(number)));
    expect(binder.pages[0]!.cards.map(({ card }) => card.number)).toEqual(["1", "9", "10", "100", "B", "TG02", "TG10"]);
  });
  it("por tipo, começa pelos Pokémon, e tipo desconhecido não some", () => {
    const cards = [
      make("1", { category: "energy", energyType: null }),
      make("2", { category: "trainer", energyType: null, trainerType: "item" }),
      make("3", { category: "trainer", energyType: null, trainerType: null }),
      make("4", { energyType: "water" }),
      make("5", { energyType: "grass" }),
      make("6", { energyType: null }),
    ];
    expect(build(cards, "tipo").sections.map(({ name }) => name)).toEqual([
      "Grama",
      "Água",
      "Outros Pokémon",
      "Item",
      "Outros Treinadores",
      "Energias especiais",
    ]);
  });
  it("por custo, junta tudo do maior para o menor, e empate segue a ordem natural", () => {
    const binder = build(
      [make("10", { costCents: 50 }), make("2", { costCents: 50 }), make("3", { costCents: 900 })],
      "custo",
    );
    expect(binder.sections.map(({ name }) => name)).toEqual([EVERY_CARD]);
    expect(binder.pages[0]!.cards.map(({ card }) => card.number)).toEqual(["3", "2", "10"]);
  });
  it.each(["", "tipo", "custo"])("energias básicas ficam no fim (ordem %j)", (order) => {
    const binder = build([energy("2"), energy("1"), make("7", { costCents: 0 })], order);
    expect(binder.pages.at(-1)!.section.name).toBe("Energias básicas");
    expect(binder.pages.at(-1)!.cards.map(({ card }) => card.number)).toEqual(["1", "2"]);
  });
  it("mostra só a seção escolhida, sem perder a lista das outras", () => {
    const cards = [...many(10, { set: "Nova" }), ...many(2, { set: "Antiga" })];
    const binder = build(cards, "", "Antiga");
    expect(outline(binder)).toEqual([["Antiga", true, 2]]);
    expect([binder.only?.page, binder.sections.length]).toEqual([1, 2]);
    expect(build(cards, "", "Não existe").pages).toHaveLength(3);
  });
});

describe("folhear", () => {
  it("página inválida leva à mais próxima", () => {
    expect(["", "abc", "-4", "0", "2", "99"].map((text) => nearestPage(text, 5))).toEqual([1, 1, 1, 1, 2, 5]);
    expect(nearestPage("3", 0)).toBe(1);
  });
  it("aberto em duas, a página 1 fica à direita e as outras em pares", () => {
    expect([0, 1, 2, 3, 4].map((page) => spreadOf(page, true))).toEqual([
      { left: null, right: -1 },
      { left: 0, right: 1 },
      { left: 2, right: 3 },
      { left: 2, right: 3 },
      { left: 4, right: 5 },
    ]);
    expect(spreadOf(4, false)).toEqual({ left: null, right: 4 });
    expect([sameSpread(2, 3, true), sameSpread(2, 3, false)]).toEqual([true, false]);
  });
  it("conta só páginas de verdade entre as que estão à vista", () => {
    expect([
      visiblePages(1, true, 4),
      visiblePages(3, true, 4),
      visiblePages(4, true, 4),
      visiblePages(0, true, 4),
    ]).toEqual([[1], [2, 3], [4], []]);
  });
  it("vira até as pontas e para", () => {
    const walk = (two: boolean, direction: 1 | -1, last: number, start: number) => {
      const seen = [start];
      for (let next = turnFrom(start, direction, last, two); next !== null; next = turnFrom(next, direction, last, two))
        seen.push(next);
      return seen;
    };
    expect(walk(true, 1, 5, 1)).toEqual([1, 2, 4]);
    expect(walk(true, 1, 4, 0)).toEqual([0, 1, 2, 4]);
    expect(walk(true, -1, 5, 5)).toEqual([5, 2, 1]);
    expect(walk(false, 1, 3, 1)).toEqual([1, 2, 3]);
    expect(walk(false, -1, 3, 3)).toEqual([3, 2, 1]);
    expect([turnFrom(1, 1, 1, true), turnFrom(1, -1, 5, true), turnFrom(0, -1, 5, true)]).toEqual([null, null, null]);
  });
});
