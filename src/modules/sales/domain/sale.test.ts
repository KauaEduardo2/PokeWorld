import { describe, expect, it } from "vitest";
import type { Card } from "@/modules/catalog/domain/card";
import type { Deck } from "@/modules/decks/domain/deck";
import { exampleCards, exampleDecks, exampleMarks, exampleSales, exampleToday } from "@/modules/example/data";
import { confirmationBlockers, confirmSale, filterSales, moveSale, periodRange, periodTotals, saleFigures, type Sale } from "./sale";

const index = new Map(exampleCards.map((card) => [card.id, card]));
const deck: Deck = { ...exampleDecks[0]!, cards: [{ cardId: "sv06-130", quantity: 2 }], priceCents: 10000 };
const quote: Sale = {
  id: 1, customer: "Ana", deckSlug: deck.slug, deckName: deck.name, coverCardId: deck.coverCardId, status: "quote",
  quotedOn: "2026-12-01", dueOn: null, paidOn: null, deliveredOn: null, payment: null,
  priceCents: 10000, feesCents: 300, shippingCents: 200, notes: "", soldCards: null,
};
const withCost = (costCents: number | null) => new Map<string, Card>([["sv06-130", { ...index.get("sv06-130")!, costCents }]]);
const confirmed = confirmSale(quote, deck, index, exampleMarks, "Pix", "2026-12-02");
const all = { search: "", period: "tudo", status: "", deck: "", payment: "" };

describe("custo da venda", () => {
  it("orçamento acompanha o custo atual", () => {
    expect(saleFigures(quote, deck, index, exampleMarks)).toEqual({ costCents: 3700, profitCents: 5800 }); // 100 - 37 - 3 - 2
    expect(saleFigures(quote, deck, withCost(5000), exampleMarks).costCents).toBe(10000);
  });
  it("venda confirmada não muda quando o custo ou o deck muda", () => {
    const changed = { ...deck, cards: [{ cardId: "sv06-130", quantity: 4 }] };
    expect(saleFigures(confirmed, changed, withCost(9999), exampleMarks)).toEqual({ costCents: 3700, profitCents: 5800 });
    expect(saleFigures(confirmed, undefined, new Map(), exampleMarks).costCents).toBe(3700);
  });
  it("sem custo, o lucro fica indefinido em vez de inflado", () => {
    expect(saleFigures(quote, deck, withCost(null), exampleMarks)).toEqual({ costCents: null, profitCents: null });
  });
});

describe("andamento", () => {
  it("não confirma com custo faltando ou linha pendente", () => {
    expect(() => confirmSale(quote, deck, withCost(null), exampleMarks, "Pix", "2026-12-02")).toThrow(/Dragapult ex/);
    expect(confirmationBlockers({ ...deck, pendingLines: ["1 X"] }, index, exampleMarks)).toHaveLength(1);
    expect(confirmationBlockers(deck, index, exampleMarks)).toEqual([]);
  });
  it("segue a ordem e recusa atalhos e repetição", () => {
    expect(() => moveSale(quote, "delivered", "2026-12-03")).toThrow();
    expect(() => confirmSale(confirmed, deck, index, exampleMarks, "Pix", "2026-12-03")).toThrow();
    const delivered = moveSale(moveSale(confirmed, "assembling", "2026-12-03"), "delivered", "2026-12-05");
    expect(delivered).toMatchObject({ status: "delivered", deliveredOn: "2026-12-05", paidOn: "2026-12-02" });
    expect(() => moveSale(delivered, "cancelled", "2026-12-06")).toThrow();
  });
});

describe("resultado do período", () => {
  it("conta só vendas pagas e mantém a perda das devolvidas", () => {
    const returned = { ...confirmed, id: 2, status: "returned" as const };
    expect(periodTotals([quote, confirmed, returned], "2026-12-01", "2026-12-31")).toEqual({
      revenueCents: 10000, cardCostCents: 3700, feesCents: 1000, salesCount: 1,
    });
    expect(periodTotals([confirmed], "2026-11-01", "2026-11-30").salesCount).toBe(0);
  });
  it("mês passado funciona na virada do ano", () => {
    expect(periodRange("mes-passado", "2027-01-31")).toEqual(["2026-12-01", "2026-12-31"]);
  });
});

describe("filtros", () => {
  it("combina busca, situação e pagamento", () => {
    const sales = [quote, { ...confirmed, id: 2, customer: "José" }];
    const ids = (filter: Partial<typeof all>) => filterSales(sales, { ...all, ...filter }, "2026-12-28").map((sale) => sale.id);
    expect(ids({})).toEqual([2, 1]);
    expect(ids({ search: "jose" })).toEqual([2]);
    expect(ids({ status: "abertas" })).toEqual([2, 1]);
    expect(ids({ status: "quote", payment: "Pix" })).toEqual([]);
  });
});

describe("vendas de exemplo", () => {
  it("são coerentes entre si", () => {
    expect(new Set(exampleSales.map((sale) => sale.id)).size).toBe(exampleSales.length);
    for (const sale of exampleSales) {
      expect(sale.paidOn === null).toBe(sale.soldCards === null);
      expect(sale.paidOn ?? "").not.toMatch(/-00|-3[2-9]/);
      expect((sale.paidOn ?? sale.quotedOn) <= exampleToday).toBe(true);
      const profit = saleFigures(sale, exampleDecks.find((d) => d.slug === sale.deckSlug), index, exampleMarks).profitCents;
      if (sale.soldCards) expect(profit).toBeGreaterThan(0);
    }
  });
});
