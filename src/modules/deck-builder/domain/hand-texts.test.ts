import { describe, expect, it } from "vitest";
import type { Card } from "@/modules/catalog/domain/card";
import { openingOf } from "@/modules/decks/domain/opening-hand";
import { exampleCards } from "@tests/support/example/data";
import { describeChance, describeHand, namesOf } from "./hand-texts";

const dreepy = exampleCards.find((card) => card.nameEn === "Dreepy")!;
const energy = exampleCards.find((card) => card.basicEnergy)!;
const like = (changes: Partial<Card>): Card => ({ ...dreepy, ...changes });
const cinderace = like({ id: "me01-028", name: "Cinderace", nameEn: "Cinderace", stage: "stage2" });
const unknown = like({ id: "x-1", name: "Mistério", nameEn: "Mystery", stage: null });
const fossil = like({
  id: "sv07-130",
  name: "Fóssil Raiz Arcaico",
  nameEn: "Antique Root Fossil",
  category: "trainer",
  trainerType: "item",
  stage: null,
});

const opening = (...cards: [Card, number][]) => openingOf(cards.map(([card, quantity]) => ({ card, quantity })));
const handWith = (...cards: Card[]) => [...cards, ...Array<Card>(7 - cards.length).fill(energy)];

describe("título da mão", () => {
  const usual = opening([dreepy, 4], [energy, 56]);
  it("conta os Básicos e junta as cópias", () => {
    expect(describeHand(handWith(dreepy), usual)).toEqual({ title: "1 Pokémon Básico", text: "Dreepy", ready: true });
    expect(describeHand(handWith(dreepy, dreepy), usual)).toEqual({
      title: "2 Pokémon Básicos",
      text: "2 Dreepy",
      ready: true,
    });
  });
  it("sem Básico, diz o que acontece na partida", () => {
    expect(describeHand(handWith(), usual)).toEqual({
      title: "Sem Pokémon Básico",
      text: "Na partida, você mostra a mão e compra outras 7.",
      ready: false,
    });
  });
  it("avisa quando Cinderace pode começar", () => {
    expect(describeHand(handWith(cinderace), opening([cinderace, 4], [energy, 56]))).toEqual({
      title: "Sem Pokémon Básico",
      text: "Mas Cinderace pode começar o jogo.",
      ready: false,
    });
  });
  it("não afirma nada sobre carta de estágio desconhecido", () => {
    expect(describeHand(handWith(unknown), usual)).toMatchObject({ title: "Talvez sem Pokémon Básico", ready: false });
  });
  it("só diz que o deck não começa quando nada nele permite", () => {
    expect(describeHand(handWith(), opening([energy, 60])).title).toBe("Este deck não consegue começar");
    expect(describeHand(handWith(), opening([cinderace, 4], [energy, 56])).title).toBe("Sem Pokémon Básico");
    expect(describeHand(handWith(), opening([unknown, 1], [energy, 59])).title).toBe("Sem Pokémon Básico");
  });
  it("lista os nomes, com a quantidade dos repetidos", () => {
    expect(namesOf([dreepy, energy, dreepy])).toBe(`2 Dreepy e ${energy.name}`);
  });
});

describe("chance do deck", () => {
  it("em número, frase e fração", () => {
    expect(describeChance(opening([dreepy, 12], [energy, 48]))).toEqual({
      value: "19,1%",
      text: "Cerca de 1 em cada 5 mãos. 12 Básicos no deck.",
      odds: { hands: 1, of: 5 },
      notes: [],
    });
  });
  it("certa, impossível e quase impossível", () => {
    expect(describeChance(opening([energy, 60]))).toMatchObject({
      value: "100,0%",
      text: "O deck não tem Pokémon Básico.",
      odds: null,
    });
    expect(describeChance(opening([dreepy, 60]))).toMatchObject({
      value: "0,0%",
      text: "Toda mão vem com Básico. 60 Básicos no deck.",
    });
    expect(describeChance(opening([dreepy, 45], [energy, 15])).value).toBe("menos de 0,1%");
  });
  it("com Cinderace, mostra a segunda chance: 8 Básicos mais 4 valem como 12", () => {
    expect(describeChance(opening([dreepy, 8], [cinderace, 4], [energy, 48]))).toMatchObject({
      value: "34,6%",
      notes: ["Cinderace também pode começar o jogo. Com isso, a chance de não conseguir começar cai para 19,1%."],
    });
  });
  it("com fóssil, explica por que ele não entra na conta", () => {
    expect(describeChance(opening([dreepy, 8], [fossil, 4], [energy, 48]))).toMatchObject({
      value: "34,6%",
      notes: ["Fóssil não conta: na mão, ele é Item."],
    });
  });
  it("com estágio desconhecido, não arrisca número nenhum", () => {
    expect(describeChance(opening([dreepy, 8], [cinderace, 4], [unknown, 1], [energy, 47]))).toEqual({
      value: "Incerta",
      text: null,
      odds: null,
      notes: ["Falta saber se é Básico: Mistério."],
    });
  });
});
