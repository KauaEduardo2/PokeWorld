import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { addBlock } from "./deck-rules";
import { summarizeDeck, type DeckCard } from "./deck";

const index = new Map(exampleCards.map((card) => [card.id, card]));
const card = (id: string) => index.get(id)!;
const summarize = (cards: DeckCard[]) => summarizeDeck({ cards, pendingLines: [] }, index, exampleMarks);
const block = (id: string, cards: DeckCard[]) =>
  addBlock(summarize(cards), card(id), cards.find((line) => line.cardId === id)?.quantity ?? 0);

describe("regras do deck", () => {
  it("barra a quinta cópia pelo nome, somando impressões", () => {
    expect(block("sv06-128", [{ cardId: "sv06-128", quantity: 3 }])).toBeNull();
    expect(block("sv06-128", [{ cardId: "sv06-128", quantity: 4 }])).toBe("copies");
    expect(block("me02.5-183", [{ cardId: "me01-114", quantity: 4 }])).toBe("copies");
  });
  it("energia básica vai até o tamanho do deck", () => {
    expect(block("mee-005", [{ cardId: "mee-005", quantity: 59 }])).toBeNull();
    expect(block("mee-005", [{ cardId: "mee-005", quantity: 60 }])).toBe("size");
  });
  it("só cabe uma ACE SPEC, mesmo que sejam diferentes", () => {
    expect(block("sv06-165", [])).toBeNull();
    expect(block("sv06-165", [{ cardId: "sv06-165", quantity: 1 }])).toBe("ace-spec");
    expect(block("sv08.5-119", [{ cardId: "sv06-165", quantity: 1 }])).toBe("ace-spec");
    expect(block("me01-131", [{ cardId: "sv06-165", quantity: 1 }])).toBeNull();
  });
});
