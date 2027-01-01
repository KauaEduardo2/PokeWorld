import { describe, expect, it } from "vitest";
import { ligaPokemonLink } from "./liga-pokemon";

const dragapult = {
  id: "sv06-130",
  nameEn: "Dragapult ex",
  number: "130",
  setCode: "TWM",
  setTotal: 167,
  category: "pokemon",
  basicEnergy: false,
};
/** Rótulo e parâmetros do link, já decodificados. */
function read(changes: Partial<typeof dragapult> | { setTotal: null }) {
  const { url, exact } = ligaPokemonLink({ ...dragapult, ...changes });
  const { origin, searchParams } = new URL(url);
  expect(origin).toBe("https://www.ligapokemon.com.br");
  return [exact, searchParams.get("view"), searchParams.get("card"), searchParams.get("ed"), searchParams.get("num")];
}

describe("link da Liga Pokémon", () => {
  it("abre a impressão exata, com número e total de três dígitos", () => {
    expect(read({})).toEqual([true, "cards/card", "Dragapult ex (130/167)", "TWM", "130"]);
    expect(read({ id: "me02-001", nameEn: "Oddish", number: "001", setCode: "PFL", setTotal: 94 })).toEqual([
      true,
      "cards/card",
      "Oddish (001/094)",
      "PFL",
      "001",
    ]);
  });
  it("usa infinito nas promocionais, que não têm total", () => {
    expect(read({ id: "mep-001", nameEn: "Meganium", number: "001", setCode: "MEP", setTotal: 0 })[2]).toBe(
      "Meganium (001/∞)",
    );
  });
  it("escreve o nome como a Liga", () => {
    expect(read({ nameEn: "Team Rocket’s Nidoran♀" })[2]).toBe("Team Rocket's Nidoran Female (130/167)");
    expect(read({ nameEn: "Growing Grass Energy", category: "energy" })[2]).toBe("Growing G Energy (130/167)");
    expect(read({ nameEn: "Mist Energy", category: "energy" })[2]).toBe("Mist Energy (130/167)");
    expect(read({ id: "me04-086", nameEn: "Nitro Fire Energy", category: "energy" })[2]).toBe(
      "Nitro Fire Energy (130/167)",
    );
    expect(read({ id: "sv09-159", nameEn: "Spiky Energy", category: "energy" })[2]).toBe("Spike Energy (130/167)");
  });
  it("sem certeza da impressão, abre a busca pelo nome", () => {
    const search = (name: string) => [false, "cards/search", name, null, null];
    // Na Liga, a sigla MEE é de outro produto: um link exato abriria a carta errada.
    expect(
      read({
        id: "mee-001",
        nameEn: "Grass Energy",
        setCode: "MEE",
        setTotal: 16,
        category: "energy",
        basicEnergy: true,
      }),
    ).toEqual(search("Grass Energy"));
    expect(read({ id: "sv06-053", nameEn: "Froslass" })).toEqual(search("Froslass"));
    expect(read({ number: "R", nameEn: "Mew" })).toEqual(search("Mew"));
    expect(read({ setTotal: null })).toEqual(search("Dragapult ex"));
  });
});
