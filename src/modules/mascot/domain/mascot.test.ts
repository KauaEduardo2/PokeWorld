import { describe, expect, it } from "vitest";
import {
  evolutionTitle,
  evolvingTitle,
  formAt,
  isPartnerId,
  partnerIds,
  progressRatio,
  progressText,
  stageAt,
  stages,
} from "./mascot";

describe("estágio", () => {
  it.each([
    [0, 1],
    [9, 1],
    [10, 2],
    [29, 2],
    [30, 3],
    [500, 3],
  ])("com %i entregas, é %i", (delivered, stage) => expect(stageAt(delivered)).toBe(stage));
});

describe("formas", () => {
  it("a linha muda em cada marco", () => {
    expect(stages.map((stage) => formAt("gible", stage))).toEqual([
      { pokemonId: 443, name: "Gible" },
      { pokemonId: 444, name: "Gabite" },
      { pokemonId: 445, name: "Garchomp" },
    ]);
  });
  it("só o Riolu termina em Mega", () => {
    expect(stages.map((stage) => formAt("riolu", stage))).toEqual([
      { pokemonId: 447, name: "Riolu" },
      { pokemonId: 448, name: "Lucario" },
      { pokemonId: 10059, name: "Mega Lucario" },
    ]);
    expect(partnerIds.filter((id) => formAt(id, 3).name.startsWith("Mega "))).toEqual(["riolu"]);
  });
  it("nenhum Pokémon se repete entre as linhas, e a chave é a primeira forma", () => {
    const ids = partnerIds.flatMap((id) => [...stages.map((stage) => formAt(id, stage).pokemonId)]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(partnerIds.map((id) => formAt(id, 1).name.toLowerCase())).toEqual(partnerIds);
  });
  it("só aceita quem está na lista", () => {
    expect(["gible", "pikachu", "toString", ""].map(isPartnerId)).toEqual([true, false, false, false]);
  });
});

describe("quanto falta", () => {
  it.each([
    [0, "Faltam 10 entregas para evoluir"],
    [9, "Falta 1 entrega para evoluir"],
    [10, "Pronto para evoluir"],
  ])("no começo, com %i entregas", (delivered, text) =>
    expect(progressText({ id: "gible", stage: 1 }, delivered)).toBe(text),
  );
  it("venda cancelada não tira o estágio, só aumenta o que falta", () => {
    expect(progressText({ id: "gible", stage: 2 }, 10)).toBe("Faltam 20 entregas para evoluir");
    expect(progressText({ id: "gible", stage: 2 }, 9)).toBe("Faltam 21 entregas para evoluir");
    expect(progressText({ id: "gible", stage: 3 }, 29)).toBe("Chegou à forma final");
  });
  it("a barra vai de vazia a cheia sem passar, e some na forma final", () => {
    expect([
      progressRatio({ id: "gible", stage: 1 }, 0),
      progressRatio({ id: "gible", stage: 1 }, 12),
      progressRatio({ id: "gible", stage: 2 }, 15),
      progressRatio({ id: "gible", stage: 3 }, 2),
    ]).toEqual([0, 1, 0.5, null]);
  });
});

it("a evolução diz de onde e para onde, direto à forma mais alta", () => {
  expect(evolutionTitle({ id: "gible", from: 1, to: 2 })).toBe("Gible evoluiu para Gabite");
  expect(evolutionTitle({ id: "gible", from: 1, to: 3 })).toBe("Gible evoluiu para Garchomp");
  expect(evolutionTitle({ id: "riolu", from: 1, to: 3 })).toBe("Riolu evoluiu para Mega Lucario");
  expect(evolvingTitle({ id: "riolu", from: 2, to: 3 })).toBe("Lucario está evoluindo");
});
