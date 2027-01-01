import { describe, expect, it } from "vitest";
import { findCommonVersions, findSimpleVersions } from "./common-version";

const print = (id: string, setTotal: number | null, gameplayKey: string | null, active = true) => {
  const [setId = "", number = ""] = id.split("-");
  return { id, setId, number, setTotal, gameplayKey, active };
};

describe("versão simples", () => {
  const card = (id: string, gameplayKey: string | null, changes: object = {}) => ({
    ...print(id, 100, gameplayKey),
    nameEn: "Dreepy",
    isBasicEnergy: false,
    imageUrl: "x",
    ...changes,
  });
  it("reúne todas as impressões na comum mais nova, também as outras comuns", () => {
    expect([
      ...findSimpleVersions([
        card("nova-120", "a"),
        card("nova-10", "a"),
        card("velha-20", "a"),
        card("velha-30", "b"),
      ]),
    ]).toEqual([
      ["nova-120", "nova-10"],
      ["nova-10", "nova-10"],
      ["velha-20", "nova-10"],
      ["velha-30", "velha-30"],
    ]);
  });
  it("sem impressão comum, fica uma das especiais", () => {
    expect([...findSimpleVersions([card("nova-120", "a"), card("velha-130", "a")])]).toEqual([
      ["nova-120", "nova-120"],
      ["velha-130", "nova-120"],
    ]);
  });
  it("prefere a que tem imagem e ignora a que saiu de uso", () => {
    expect([
      ...findSimpleVersions([
        card("nova-10", "a", { imageUrl: null }),
        card("media-10", "a", { active: false }),
        card("velha-20", "a"),
      ]),
    ]).toEqual([
      ["nova-10", "velha-20"],
      ["media-10", "velha-20"],
      ["velha-20", "velha-20"],
    ]);
    expect(findSimpleVersions([card("nova-10", "a", { active: false })]).size).toBe(0); // só está no catálogo por uma venda antiga
  });
  it("evita a coleção com selo comemorativo, a não ser que a carta só exista nela", () => {
    expect([...findSimpleVersions([card("30th-10", "a"), card("velha-20", "a"), card("30th-11", "b")])]).toEqual([
      ["30th-10", "velha-20"],
      ["velha-20", "velha-20"],
      ["30th-11", "30th-11"],
    ]);
  });
  it("junta energia básica pelo nome, e carta sem chave fica sozinha", () => {
    const energy = (id: string, nameEn: string) => card(id, null, { nameEn, isBasicEnergy: true });
    expect([
      ...findSimpleVersions([
        energy("mee-013", "Basic Psychic Energy"),
        energy("sve-005", "Psychic Energy"),
        energy("sve-002", "Fire Energy"),
        card("a-1", null),
        card("a-2", null),
      ]),
    ]).toEqual([
      ["mee-013", "mee-013"],
      ["sve-005", "mee-013"],
      ["sve-002", "sve-002"],
      ["a-1", "a-1"],
      ["a-2", "a-2"],
    ]);
  });
});

describe("versão comum", () => {
  it("prefere a mesma expansão e, sem ela, a mais nova", () => {
    const found = findCommonVersions([
      print("nova-10", 100, "a"),
      print("velha-20", 100, "a"),
      print("velha-120", 100, "a"),
      print("outra-130", 100, "a"),
    ]);
    expect([...found]).toEqual([
      ["velha-120", "velha-20"],
      ["outra-130", "nova-10"],
    ]);
  });
  it("não troca por homônima com outros ataques, como nos Pikachu ex de ASC e PRE", () => {
    expect(findCommonVersions([print("asc-057", 217, "pikachu-1"), print("asc-276", 217, "pikachu-2")]).size).toBe(0);
  });
  it("troca promocional e numeração com letra, que não têm número comparável", () => {
    const found = findCommonVersions([print("twm-130", 167, "a"), print("svp-001", 0, "a"), print("30c-R", 128, "a")]);
    expect([...found]).toEqual([
      ["svp-001", "twm-130"],
      ["30c-R", "twm-130"],
    ]);
  });
  it("não troca por carta que saiu de uso e só aparece por estar em uma venda antiga", () => {
    expect([
      ...findCommonVersions([print("nova-10", 100, "a", false), print("velha-20", 100, "a"), print("x-101", 100, "a")]),
    ]).toEqual([["x-101", "velha-20"]]);
  });
  it("não arrisca antes da sincronização", () => {
    expect(
      findCommonVersions([
        print("a-1", 100, null),
        print("a-101", 100, null),
        print("b-1", null, "x"),
        print("c-1", 100, "x"),
      ]).size,
    ).toBe(0);
  });
});
