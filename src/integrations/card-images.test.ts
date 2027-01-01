import { afterEach, describe, expect, it, vi } from "vitest";
import { exampleCards } from "@tests/support/example/data";
import { cardImageUrl, fetchCardImage, isKnownCardImage, limitlessImage, setLogoUrls } from "./card-images";

describe("imagem da carta", () => {
  it("escolhe o tamanho na TCGdex e mantém o arquivo único da Limitless", () => {
    expect(cardImageUrl("https://assets.tcgdex.net/pt/me/me02.5/142", "high")).toBe(
      "https://assets.tcgdex.net/pt/me/me02.5/142/high.webp",
    );
    const energy = limitlessImage("MEE", "13", "PT");
    expect(energy).toBe("https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEE/MEE_013_R_PT_LG.png");
    expect(cardImageUrl(energy, "low")).toBe(energy);
  });
  it("recusa endereço fora das fontes liberadas", () => {
    for (const url of [
      "https://exemplo.com/a.png",
      "https://assets.tcgdex.net.exemplo.com/pt/x",
      "https://assets.tcgdex.net/ja/x",
      "../x",
    ]) {
      expect(isKnownCardImage(url)).toBe(false);
    }
    for (const card of exampleCards) expect(isKnownCardImage(card.image!)).toBe(true);
  });
});

describe("logo da expansão", () => {
  it("sai do endereço de uma carta dela, primeiro em português", () => {
    const urls = ["https://assets.tcgdex.net/pt/sv/sv06/logo.webp", "https://assets.tcgdex.net/en/sv/sv06/logo.webp"];
    expect(setLogoUrls("https://assets.tcgdex.net/pt/sv/sv06/128")).toEqual(urls);
    expect(setLogoUrls("https://assets.tcgdex.net/en/sv/sv06/128")).toEqual(urls);
    expect(urls.every(isKnownCardImage)).toBe(true);
  });
  it("não existe para carta de outra fonte", () => {
    expect(setLogoUrls(limitlessImage("MEE", "5", "PT"))).toEqual([]);
  });
});

describe("download da imagem", () => {
  const image = "https://assets.tcgdex.net/pt/sv/sv06/128";
  function stub(status: (url: string) => number) {
    const fetched = vi.fn(async (url: string) => new Response(null, { status: status(url) }));
    vi.stubGlobal("fetch", fetched);
    vi.stubGlobal("createImageBitmap", async () => "imagem");
    return fetched;
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("usa a pequena quando não há a grande, e devolve nulo sem nenhuma", async () => {
    const fetched = stub((url) => (url.endsWith("low.webp") ? 200 : 404));
    expect(await fetchCardImage(image)).toBe("imagem");
    expect(fetched.mock.calls.map(([url]) => url)).toEqual([`${image}/high.webp`, `${image}/low.webp`]);
    stub(() => 404);
    expect(await fetchCardImage(image)).toBeNull();
  });
  it("falha do servidor é erro, e não carta sem imagem", async () => {
    vi.useFakeTimers();
    stub(() => 503);
    const failure = expect(fetchCardImage(image)).rejects.toThrow(/503/);
    await vi.runAllTimersAsync();
    await failure;
  });
});
