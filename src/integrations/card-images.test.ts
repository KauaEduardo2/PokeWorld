import { describe, expect, it } from "vitest";
import { exampleCards } from "@tests/support/example/data";
import { cardImageUrl, isKnownCardImage, limitlessImage } from "./card-images";

describe("imagem da carta", () => {
  it("escolhe o tamanho na TCGdex e mantém o arquivo único da Limitless", () => {
    expect(cardImageUrl("https://assets.tcgdex.net/pt/me/me02.5/142", "high")).toBe("https://assets.tcgdex.net/pt/me/me02.5/142/high.webp");
    const energy = limitlessImage("MEE", "13", "PT");
    expect(energy).toBe("https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEE/MEE_013_R_PT_LG.png");
    expect(cardImageUrl(energy, "low")).toBe(energy);
  });
  it("recusa endereço fora das fontes liberadas", () => {
    for (const url of ["https://exemplo.com/a.png", "https://assets.tcgdex.net.exemplo.com/pt/x", "https://assets.tcgdex.net/ja/x", "../x"]) {
      expect(isKnownCardImage(url)).toBe(false);
    }
    for (const card of exampleCards) expect(isKnownCardImage(card.image!)).toBe(true);
  });
});
