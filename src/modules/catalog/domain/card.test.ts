import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { filterCards, isInRotation, withCost, type CardFilter } from "./card";

const none: CardFilter = { search: "", set: "", category: "", situation: "" };
const ids = (filter: Partial<CardFilter>) => filterCards(exampleCards, { ...none, ...filter }, exampleMarks, new Set(["me01-086", "sv06-130"])).map((card) => card.id);

describe("busca de cartas", () => {
  it("encontra sem acento, em português ou inglês", () => {
    expect(ids({ search: "determinacao lilian" })).toEqual(["me01-119"]);
    expect(ids({ search: "Lillie's Determination" })).toEqual(["me01-119"]);
  });
  it("encontra por sigla e número", () => {
    expect(ids({ search: "twm 130" })).toEqual(["sv06-130"]);
  });
  it("combina filtros", () => {
    expect(ids({ category: "pokemon", situation: "custo-padrao" })).toEqual(["me01-086"]);
    expect(ids({ situation: "padrao-em-aberto" })).toEqual(["me01-086"]);
    expect(ids({ situation: "fora-da-rotacao" })).toEqual(["sv04-139"]);
    expect(ids({ search: "não existe" })).toEqual([]);
  });
});

describe("custo padrão", () => {
  const cost = (id: string, own: number | null) => {
    const { costCents, standardCost } = withCost(exampleCards.find((card) => card.id === id)!, own);
    return [costCents, standardCost];
  };
  it("vale R$ 0,50 para Pokémon e Treinador e R$ 0,01 para energia básica", () => {
    expect(cost("sv06-130", null)).toEqual([50, true]);
    expect(cost("me01-119", null)).toEqual([50, true]);
    expect(cost("mee-005", null)).toEqual([1, false]);
  });
  it("cede ao valor definido, inclusive zero ou igual ao padrão", () => {
    for (const own of [0, 50, 3500]) expect(cost("sv06-130", own)).toEqual([own, false]);
  });
});

describe("rotação", () => {
  it("aceita energia básica, que não tem marca, e recusa carta comum sem marca", () => {
    expect(isInRotation({ mark: null, basicEnergy: true }, ["H"])).toBe(true);
    expect(isInRotation({ mark: null, basicEnergy: false }, ["H"])).toBe(false);
  });
  it("muda só pela lista de marcas", () => {
    expect(isInRotation({ mark: "H", basicEnergy: false }, ["H", "I"])).toBe(true);
    expect(isInRotation({ mark: "H", basicEnergy: false }, ["I", "J"])).toBe(false);
  });
});
