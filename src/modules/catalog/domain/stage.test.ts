import { describe, expect, it } from "vitest";
import { stageFixer } from "./stage";

const fix = (cards: [string, string | null][]) => {
  const stageOf = stageFixer(cards.map(([nameEn, stage]) => ({ nameEn, stage })));
  return cards.map(([nameEn, stage]) => stageOf({ nameEn, stage }));
};

describe("estágio informado errado pela fonte", () => {
  it("Básico vira a evolução quando outra carta do mesmo Pokémon diz que ele evolui", () => {
    expect(
      fix([
        ["Greninja ex", "basic"],
        ["Greninja ex", "stage2"],
        ["Mega Golurk ex", "basic"],
        ["Golurk", "stage1"],
        ["Zoroark ex", "basic"],
        ["N's Zoroark ex", "stage1"],
      ]),
    ).toEqual(["stage2", "stage2", "stage1", "stage1", "stage1", "stage1"]);
  });
  it("não mexe em Pokémon de outra forma, em Mega que é mesmo Básico nem em quem não é Pokémon", () => {
    expect(
      fix([
        ["Bloodmoon Ursaluna ex", "basic"],
        ["Ursaluna", "stage2"],
        ["Mega Floette ex", "basic"],
        ["Floette", "stage1"],
        ["Dreepy", "basic"],
        ["Ultra Ball", null],
      ]),
    ).toEqual(["basic", "stage2", "basic", "stage1", "basic", null]);
  });
});
