import { describe, expect, it } from "vitest";
import { exampleCards } from "@tests/support/example/data";
import { buildCoverIndex, findCover } from "./cover";

const covers = buildCoverIndex(exampleCards);
const cover = (name: string, cardIds: string[] = []) =>
  findCover(
    name,
    cardIds.map((cardId) => ({ cardId, quantity: 1 })),
    covers,
  )?.nameEn ?? null;

describe("Pokémon do deck", () => {
  it.each([
    ["Dragapult Ex", "Dragapult ex"],
    ["dragapult", "Dragapult ex"],
    ["Deck do Dragapult", "Dragapult ex"],
    ["Mega Lucario", "Mega Lucario ex"],
    ["Lucario", "Mega Lucario ex"],
    ["Lillie's Clefairy", "Lillie's Clefairy ex"],
    ["Clefairy da Lilian", "Lillie's Clefairy ex"],
    ["Dreepy", "Dreepy"],
  ])("%s mostra %s", (name, expected) => {
    expect(cover(name)).toBe(expected);
  });
  it("distingue mega, versões e donos em um catálogo grande", () => {
    const base = exampleCards.find((card) => card.id === "sv06-130")!;
    const catalog = [
      "Charizard ex",
      "Mega Charizard X ex",
      "Mega Charizard Y ex",
      "Team Rocket's Mewtwo ex",
      "Teal Mask Ogerpon ex",
    ].map((nameEn) => ({ ...base, id: nameEn, name: nameEn, nameEn }));
    const found = (name: string) => findCover(name, [], buildCoverIndex(catalog))?.id;
    expect(["Charizard", "Mega Charizard", "Mega Charizard Y ex", "Mewtwo", "Ogerpon box"].map(found)).toEqual([
      "Charizard ex",
      "Mega Charizard X ex",
      "Mega Charizard Y ex",
      "Team Rocket's Mewtwo ex",
      "Teal Mask Ogerpon ex",
    ]);
  });
  it("com dois Pokémon no nome, vale o primeiro", () => {
    expect(cover("Dragapult Dusknoir")).toBe("Dragapult ex");
    expect(cover("Dusknoir / Dragapult")).toBe("Dusknoir");
  });
  it("aparece enquanto a pessoa digita", () => {
    expect(cover("Draga")).toBe("Dragapult ex");
    expect(cover("mega gard")).toBe("Mega Gardevoir ex");
  });
  it.each(["", "Dr", "mega", "Mega ", "ex", "Deck da Marina", "???"])("não inventa Pokémon para %j", (name) => {
    expect(cover(name)).toBeNull();
  });
  it("sem nome reconhecido, usa o Pokémon principal da lista", () => {
    expect(cover("Deck da Marina", ["sv06-128", "sv06-130", "me01-131"])).toBe("Dragapult ex");
    expect(cover("Deck da Marina", ["sv06-128"])).toBe("Dreepy");
    expect(cover("Deck da Marina", ["me01-131"])).toBeNull();
  });
  it("o nome vale mais que a lista", () => {
    expect(cover("Mega Lucario ex", ["sv06-130"])).toBe("Mega Lucario ex");
  });
});
