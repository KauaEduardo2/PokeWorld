import { describe, expect, it } from "vitest";
import type { Card } from "@/modules/catalog/domain/card";
import { exampleCards } from "@tests/support/example/data";
import { DECK_SIZE } from "./deck";
import {
  dealFrom,
  HAND_SIZE,
  noBasicChance,
  openingOf,
  PRIZE_COUNT,
  readHand,
  roughOdds,
  shuffle,
} from "./opening-hand";

const named = (nameEn: string) => exampleCards.find((card) => card.nameEn === nameEn)!;
const dreepy = named("Dreepy");
const energy = exampleCards.find((card) => card.basicEnergy)!;
const trainer = exampleCards.find((card) => card.category === "trainer")!;
const like = (card: Card, changes: Partial<Card>): Card => ({ ...card, ...changes });
const cinderace = like(dreepy, { id: "me01-028", name: "Cinderace", nameEn: "Cinderace", stage: "stage2" });
const fossil = like(trainer, {
  id: "sv07-130",
  name: "Fóssil Raiz Arcaico",
  nameEn: "Antique Root Fossil",
  trainerType: "item",
});
const unknown = like(dreepy, { id: "x-1", name: "Mistério", nameEn: "Mystery", stage: null });

/** Sorteio repetível (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

describe("embaralhar", () => {
  const items = Array.from({ length: DECK_SIZE }, (_, place) => place);
  it("não perde nem repete carta, nem mexe na lista recebida", () => {
    for (let seed = 0; seed < 50; seed++) expect(shuffle(items, seeded(seed)).toSorted((a, b) => a - b)).toEqual(items);
    expect(items[0]).toBe(0);
  });
  it("aceita os extremos do sorteio", () => {
    for (const random of [() => 0, () => 1 - Number.EPSILON])
      expect(new Set(shuffle(items, random)).size).toBe(DECK_SIZE);
  });
  it("todas as ordens têm a mesma chance", () => {
    const random = seeded(7);
    const seen = new Map<string, number>();
    for (let turn = 0; turn < 12_000; turn++) {
      const order = shuffle(["a", "b", "c"], random).join("");
      seen.set(order, (seen.get(order) ?? 0) + 1);
    }
    expect(seen.size).toBe(6);
    for (const times of seen.values()) expect(Math.abs(times - 2_000)).toBeLessThan(200);
  });
});

describe("dar as cartas", () => {
  const lines = [
    { card: dreepy, quantity: 4 },
    { card: trainer, quantity: 20 },
    { card: energy, quantity: 36 },
  ];
  it("separa 7 na mão, 6 prêmios e 47 no deck, com cada cópia uma vez", () => {
    const { hand, prizes, pile } = dealFrom(lines, seeded(1));
    expect([hand.length, prizes.length, pile.length]).toEqual([HAND_SIZE, PRIZE_COUNT, 47]);
    const all = [...hand, ...prizes, ...pile];
    for (const { card, quantity } of lines) expect(all.filter((other) => other.id === card.id)).toHaveLength(quantity);
  });
  it("cópias iguais podem vir juntas: cada uma é uma carta", () => {
    const hands = Array.from({ length: 200 }, (_, seed) => dealFrom(lines, seeded(seed)).hand);
    expect(hands.some((hand) => hand.filter((card) => card.id === dreepy.id).length > 1)).toBe(true);
  });
  it.each([0, 59, 61])("recusa um deck de %i cartas", (quantity) => {
    expect(() => dealFrom([{ card: energy, quantity }], seeded(1))).toThrow(`o deck tem ${quantity}`);
  });
  it("a proporção de mãos sem Básico acompanha a conta", () => {
    const random = seeded(3);
    let without = 0;
    for (let turn = 0; turn < 4_000; turn++) if (readHand(dealFrom(lines, random).hand).kind === "none") without++;
    expect(Math.abs(without / 4_000 - noBasicChance(4))).toBeLessThan(0.03);
  });
});

describe("chance de sair sem Básico", () => {
  it.each([
    [4, 60.05],
    [8, 34.6],
    [12, 19.1],
  ])("com %i Básicos, a conta feita à mão", (basics, percent) => {
    expect(noBasicChance(basics) * 100).toBeCloseTo(percent, 1);
  });
  it("é certa sem nenhum e impossível quando os outros não enchem a mão", () => {
    expect(noBasicChance(0)).toBe(1);
    expect(noBasicChance(53)).toBeGreaterThan(0);
    expect(noBasicChance(54)).toBe(0);
    expect(noBasicChance(60)).toBe(0);
  });
  it("vira uma frase simples", () => {
    expect(roughOdds(noBasicChance(12))).toEqual({ hands: 1, of: 5 });
    expect(roughOdds(noBasicChance(8))).toEqual({ hands: 1, of: 3 });
    expect(roughOdds(noBasicChance(4))).toEqual({ hands: 3, of: 5 });
    expect(roughOdds(noBasicChance(20))).toEqual({ hands: 1, of: 21 });
    expect(roughOdds(0)).toBeNull();
    expect(roughOdds(1)).toBeNull();
  });
  it("a frase nunca foge da conta", () => {
    for (let basics = 1; basics <= 53; basics++) {
      const chance = noBasicChance(basics);
      const { hands, of } = roughOdds(chance)!;
      expect(hands).toBeLessThan(of);
      expect(Math.abs(hands / of - chance)).toBeLessThan(0.03);
    }
  });
});

describe("o que o deck tem para começar", () => {
  it("energia básica e evolução não são Pokémon Básico", () => {
    const evolution = exampleCards.find((card) => card.stage === "stage1")!;
    expect(
      openingOf([
        { card: energy, quantity: 50 },
        { card: evolution, quantity: 4 },
        { card: dreepy, quantity: 3 },
      ]),
    ).toEqual({ basics: 3, starters: [], fossils: 0, unknown: [] });
  });
  it("fóssil não conta como Básico: na mão, é Item", () => {
    const quarry = like(trainer, { nameEn: "Fossil Quarry", trainerType: "stadium" });
    expect(
      openingOf([
        { card: fossil, quantity: 4 },
        { card: quarry, quantity: 2 },
      ]),
    ).toMatchObject({ basics: 0, fossils: 4 });
  });
  it("Cinderace pode começar, mas não é Básico; o ex não tem a habilidade", () => {
    const ex = like(cinderace, { id: "sv07-028", nameEn: "Cinderace ex" });
    expect(
      openingOf([
        { card: cinderace, quantity: 4 },
        { card: ex, quantity: 2 },
      ]),
    ).toMatchObject({ basics: 0, starters: [{ card: cinderace, quantity: 4 }] });
  });
  it("Pokémon sem estágio fica à parte, para avisar", () => {
    expect(openingOf([{ card: unknown, quantity: 2 }])).toMatchObject({ basics: 0, unknown: [unknown] });
  });
});

describe("leitura da mão", () => {
  const rest = Array<Card>(5).fill(energy);
  it("com Básico, diz quais", () => {
    expect(readHand([dreepy, cinderace, ...rest])).toEqual({ kind: "basics", cards: [dreepy] });
  });
  it("sem Básico, diz se algo ainda permite começar", () => {
    expect(readHand([fossil, trainer, ...rest])).toEqual({ kind: "none", cards: [] });
    expect(readHand([cinderace, unknown, ...rest])).toEqual({ kind: "starter", cards: [cinderace] });
    expect(readHand([unknown, trainer, ...rest])).toEqual({ kind: "unsure", cards: [unknown] });
  });
});
