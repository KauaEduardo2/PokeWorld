import { describe, expect, it } from "vitest";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { cardImageUrl } from "@/integrations/tcgdex/images";
import { formatCents } from "@/shared/money";
import { averageTicket, netProfit } from "@/modules/sales/domain/sale";
import { changePercent, describeChange, monthName } from "./results";

describe("resultado do mês", () => {
  it("confere com a conta feita à mão", () => {
    const december = { revenueCents: 482000, cardCostCents: 261000, feesCents: 62600, salesCount: 18 };
    expect(netProfit(december)).toBe(158400); // 4.820,00 - 2.610,00 - 626,00
    expect(averageTicket(december)).toBe(26778); // 4.820,00 / 18
  });
  it("aceita prejuízo", () => {
    expect(netProfit({ revenueCents: 1000, cardCostCents: 1500, feesCents: 100 })).toBe(-600);
  });
  it("não inventa ticket médio sem vendas", () => {
    expect(averageTicket({ revenueCents: 0, salesCount: 0 })).toBeNull();
  });
  it.each([
    [150, 100, "50% acima de novembro"],
    [50, 100, "50% abaixo de novembro"],
    [100, 100, "igual a novembro"],
    [100, 0, "sem comparação com novembro"],
    [100, -50, "sem comparação com novembro"],
  ])("compara %i com %i", (current, previous, text) => {
    expect(describeChange(changePercent(current, previous), "novembro")).toBe(text);
  });
  it("nomeia o mês sem errar pelo fuso", () => {
    expect([monthName("2026-12"), monthName("2026-12", "short")]).toEqual(["dezembro", "Dez"]);
  });
});

describe("formatos", () => {
  it("mostra centavos em reais e recusa fração", () => {
    expect(formatCents(158400).replace(/\s/g, " ")).toBe("R$ 1.584,00");
    expect(() => formatCents(10.5)).toThrow();
  });
  it("monta endereços das imagens e recusa identificador estranho", () => {
    expect(cardImageUrl("sv04.5-029", "high")).toBe("https://assets.tcgdex.net/pt/sv/sv04.5/029/high.webp");
    expect(() => cardImageUrl("../segredo")).toThrow();
    expect(artworkUrl(887)).toMatch(/official-artwork\/887\.png$/);
  });
});
