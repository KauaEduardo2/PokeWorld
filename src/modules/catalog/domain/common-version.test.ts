import { describe, expect, it } from "vitest";
import { findCommonVersions } from "./common-version";

const print = (id: string, setTotal: number | null, gameplayKey: string | null, active = true) => {
  const [setId = "", number = ""] = id.split("-");
  return { id, setId, number, setTotal, gameplayKey, active };
};

describe("versão comum", () => {
  it("prefere a mesma expansão e, sem ela, a mais nova", () => {
    const found = findCommonVersions([print("nova-10", 100, "a"), print("velha-20", 100, "a"), print("velha-120", 100, "a"), print("outra-130", 100, "a")]);
    expect([...found]).toEqual([["velha-120", "velha-20"], ["outra-130", "nova-10"]]);
  });
  it("não troca por homônima com outros ataques, como nos Pikachu ex de ASC e PRE", () => {
    expect(findCommonVersions([print("asc-057", 217, "pikachu-1"), print("asc-276", 217, "pikachu-2")]).size).toBe(0);
  });
  it("troca promocional e numeração com letra, que não têm número comparável", () => {
    const found = findCommonVersions([print("twm-130", 167, "a"), print("svp-001", 0, "a"), print("30c-R", 128, "a")]);
    expect([...found]).toEqual([["svp-001", "twm-130"], ["30c-R", "twm-130"]]);
  });
  it("não troca por carta que saiu de uso e só aparece por estar em uma venda antiga", () => {
    expect([...findCommonVersions([print("nova-10", 100, "a", false), print("velha-20", 100, "a"), print("x-101", 100, "a")])]).toEqual([["x-101", "velha-20"]]);
  });
  it("não arrisca antes da sincronização", () => {
    expect(findCommonVersions([print("a-1", 100, null), print("a-101", 100, null), print("b-1", null, "x"), print("c-1", 100, "x")]).size).toBe(0);
  });
});
