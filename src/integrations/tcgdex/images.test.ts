import { describe, expect, it } from "vitest";
import { exampleCards } from "@/modules/example/data";
import { cardImageUrl } from "./images";

describe("endereço da imagem", () => {
  it.each([
    ["sv06-130", "https://assets.tcgdex.net/pt/sv/sv06/130/low.webp"],
    ["sv08.5-004", "https://assets.tcgdex.net/pt/sv/sv08.5/004/low.webp"],
    ["sv10.5b-067", "https://assets.tcgdex.net/pt/sv/sv10.5b/067/low.webp"], // coleção dividida em duas
  ])("%s", (id, url) => expect(cardImageUrl(id)).toBe(url));

  it("cobre toda carta de exemplo com imagem e recusa o que não conhece", () => {
    for (const card of exampleCards.filter((c) => c.hasImage)) expect(() => cardImageUrl(card.id)).not.toThrow();
    expect(() => cardImageUrl("../x")).toThrow();
  });
});
