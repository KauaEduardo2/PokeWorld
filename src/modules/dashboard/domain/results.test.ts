import { describe, expect, it } from "vitest";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { formatCents } from "@/shared/money";
import { averageTicket, netProfit } from "@/modules/sales/domain/sale";
import { changePercent, describeChange, monthName } from "./results";
import { lastMonths } from "@/shared/date";

describe("resultado do mês", () => {
  it("confere com a conta feita à mão", () => {
    const december = { revenueCents: 482000, cardCostCents: 261000, salesCount: 18 };
    expect(netProfit(december)).toBe(221000); // 4.820,00 - 2.610,00
    expect(averageTicket(december)).toBe(26778); // 4.820,00 / 18
  });
  it("aceita prejuízo", () => {
    expect(netProfit({ revenueCents: 1000, cardCostCents: 1500 })).toBe(-500);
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
  it("lista os últimos meses na virada do ano", () => {
    expect(lastMonths("2027-01-31", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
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
  it("monta o endereço da arte do Pokémon", () => {
    expect(artworkUrl(887)).toMatch(/official-artwork\/887\.png$/);
  });
});
