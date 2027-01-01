import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { resolveCards } from "./deck";
import { exportDeckList } from "./export-list";
import { buildImport, buildListIndex, readDeckList } from "./import-list";

const promo = { ...exampleCards.find((card) => card.id === "sv06-128")!, id: "svp-007", setCode: "SVP", number: "007" };
const energy = {
  ...exampleCards.find((card) => card.id === "mee-005")!,
  id: "mee-013",
  number: "013",
  nameEn: "Basic Psychic Energy",
};
const cards = [...exampleCards, promo, energy];
const index = new Map(cards.map((card) => [card.id, card]));

describe("exportação da lista", () => {
  it("sai no formato do Pokémon TCG Live, separada por tipo", () => {
    const list = [
      ["mee-013", 4],
      ["sv06-128", 4],
      ["me01-131", 3],
      ["svp-007", 1],
    ] as const;
    expect(
      exportDeckList(
        resolveCards(
          list.map(([cardId, quantity]) => ({ cardId, quantity })),
          index,
        ),
      ),
    ).toBe(
      "Pokémon: 2\n4 Dreepy TWM 128\n1 Dreepy PR-SV 7\n\nTrainer: 1\n3 Ultra Ball MEG 131\n\nEnergy: 1\n4 Psychic Energy MEE 13\n\nTotal Cards: 12",
    );
  });
  it("quebra quantidade que o importador não aceitaria em uma linha só", () => {
    const text = exportDeckList(resolveCards([{ cardId: "mee-005", quantity: 80 }], index));
    expect(text).toContain("60 Psychic Energy MEE 5\n20 Psychic Energy MEE 5");
    expect(
      buildImport(readDeckList(text, buildListIndex(cards), exampleMarks).lines, {}).cards.reduce(
        (sum, { quantity }) => sum + quantity,
        0,
      ),
    ).toBe(80);
  });
  it("lida de novo pelo importador, devolve as mesmas cartas", () => {
    const list = cards
      .filter((card) => card.basicEnergy || exampleMarks.includes(card.mark!))
      .map((card) => ({ cardId: card.id, quantity: 2 }));
    const text = exportDeckList(resolveCards(list, index));
    const reading = readDeckList(text, buildListIndex(cards), exampleMarks);
    const { cards: found, pendingLines } = buildImport(reading.lines, {});
    expect(pendingLines).toEqual([]);
    expect(reading.sizeMatches).toBe(true);
    const sorted = (items: typeof list) => items.map(({ cardId, quantity }) => `${quantity} ${cardId}`).sort();
    expect(sorted(found)).toEqual(sorted(list));
  });
});
