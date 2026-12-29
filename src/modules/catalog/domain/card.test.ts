import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@/modules/example/data";
import { filterCards, isInRotation, type CardFilter } from "./card";

const none: CardFilter = { search: "", set: "", category: "", situation: "" };
const ids = (filter: Partial<CardFilter>) => filterCards(exampleCards, { ...none, ...filter }, exampleMarks).map((card) => card.id);

describe("busca de cartas", () => {
  it("encontra sem acento, em português ou inglês", () => {
    expect(ids({ search: "determinacao lilian" })).toEqual(["me01-119"]);
    expect(ids({ search: "Lillie's Determination" })).toEqual(["me01-119"]);
  });
  it("encontra por sigla e número", () => {
    expect(ids({ search: "twm 130" })).toEqual(["sv06-130"]);
  });
  it("combina filtros", () => {
    expect(ids({ category: "pokemon", situation: "sem-custo" })).toEqual(["me01-086"]);
    expect(ids({ situation: "fora-da-rotacao" })).toEqual(["sv04-139"]);
    expect(ids({ search: "não existe" })).toEqual([]);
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
