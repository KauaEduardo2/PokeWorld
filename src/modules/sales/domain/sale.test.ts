import { describe, expect, it } from "vitest";
import type { Card } from "@/modules/catalog/domain/card";
import { summarizeDeck } from "@/modules/decks/domain/deck";
import { buildImport, buildListIndex, readDeckList } from "@/modules/decks/domain/import-list";
import { exampleCards, exampleMarks, exampleSales, exampleToday } from "@tests/support/example/data";
import {
  bestSellers,
  canEdit,
  deliverSale,
  deliveryBlockers,
  filterSales,
  moveSale,
  periodRange,
  periodTotals,
  saleFigures,
  statusLabels,
  type Sale,
  type SaleDetail,
} from "./sale";

const index = new Map(exampleCards.map((card) => [card.id, card]));
const list = {
  cards: [{ cardId: "sv06-130", quantity: 2 }],
  pendingLines: [],
  text: "2 Dragapult ex TWM 130",
  choices: {},
};
const quote: SaleDetail = {
  id: 1,
  version: 1,
  customer: "Ana",
  deckName: "Dragapult ex",
  coverCardId: "sv06-130",
  status: "quote",
  quotedOn: "2026-12-01",
  dueOn: null,
  deliveredOn: null,
  priceCents: 10000,
  notes: "",
  list,
  soldCards: null,
  soldCostCents: null,
};
const withCost = (costCents: number) => new Map<string, Card>([["sv06-130", { ...index.get("sv06-130")!, costCents }]]);
const done = moveSale(moveSale(quote, "assembling"), "done");
const delivered = deliverSale(done, index, exampleMarks, "2026-12-05");

describe("custo da venda", () => {
  it("acompanha o custo atual até a entrega", () => {
    expect(saleFigures(quote, index, exampleMarks)).toEqual({ costCents: 3700, profitCents: 6300 });
    expect(saleFigures(done, withCost(5000), exampleMarks)).toEqual({ costCents: 10000, profitCents: 0 });
  });
  it("venda entregue não muda quando o custo ou a lista muda", () => {
    const changed = { ...delivered, list: { ...list, cards: [{ cardId: "sv06-130", quantity: 4 }] } };
    expect(saleFigures(changed, withCost(9999), exampleMarks)).toEqual({ costCents: 3700, profitCents: 6300 });
  });
  it("com pendência ou sem lista, o lucro fica indefinido em vez de inflado", () => {
    const unknown = { costCents: null, profitCents: null };
    expect(saleFigures({ ...quote, list: { ...list, pendingLines: ["1 X"] } }, index, exampleMarks)).toEqual(unknown);
    expect(saleFigures({ ...quote, list: { ...list, cards: [] } }, index, exampleMarks)).toEqual(unknown);
  });
});

describe("andamento", () => {
  it("oferece no filtro as quatro situações e as canceladas", () => {
    expect(Object.values(statusLabels)).toEqual(["Orçamento", "Em montagem", "Concluído", "Entregue", "Cancelada"]);
  });
  it("monta e conclui com pendências, mas não entrega", () => {
    const pending = { ...done, list: { ...list, pendingLines: ["1 X"] } };
    expect(() => deliverSale(pending, index, exampleMarks, "2026-12-05")).toThrow(/sem carta definida/);
    expect(deliveryBlockers({ ...list, cards: [] }, index, exampleMarks)).toHaveLength(1);
    expect(deliveryBlockers(list, index, exampleMarks)).toEqual([]);
  });
  it("segue a ordem e recusa atalhos e repetição", () => {
    expect(() => moveSale(quote, "done")).toThrow();
    expect(() => deliverSale(quote, index, exampleMarks, "2026-12-05")).toThrow();
    expect(() => deliverSale(delivered, index, exampleMarks, "2026-12-06")).toThrow();
    expect(delivered).toMatchObject({
      status: "delivered",
      deliveredOn: "2026-12-05",
      soldCards: [{ cardId: "sv06-130", quantity: 2, name: "Dragapult ex", number: "130", unitCostCents: 1850 }],
      soldCostCents: 3700,
    });
  });
  it("deck concluído volta para a montagem; orçamento e entregue, não", () => {
    expect(moveSale(done, "assembling").status).toBe("assembling");
    expect(() => moveSale(delivered, "assembling")).toThrow();
    expect(() => moveSale(moveSale(quote, "assembling"), "quote")).toThrow();
  });
  it("cancela em qualquer etapa, uma vez só", () => {
    for (const sale of [quote, moveSale(quote, "assembling"), done, delivered])
      expect(moveSale(sale, "cancelled").status).toBe("cancelled");
    expect(() => moveSale(moveSale(quote, "cancelled"), "cancelled")).toThrow();
  });
  it("pode ser editada até a entrega", () => {
    expect([quote, done].map(canEdit)).toEqual([true, true]);
    expect([delivered, moveSale(quote, "cancelled")].map(canEdit)).toEqual([false, false]);
  });
});

describe("resultado do período", () => {
  it("conta só vendas entregues, pelo dia da entrega", () => {
    const cancelled = moveSale({ ...delivered, id: 2 }, "cancelled");
    expect(periodTotals([quote, done, delivered, cancelled], "2026-12-01", "2026-12-31")).toEqual({
      revenueCents: 10000,
      cardCostCents: 3700,
      salesCount: 1,
    });
    expect(periodTotals([delivered], "2026-11-01", "2026-11-30").salesCount).toBe(0);
  });
  it("mês passado funciona na virada do ano", () => {
    expect(periodRange("mes-passado", "2027-01-31")).toEqual(["2026-12-01", "2026-12-31"]);
  });
});

describe("mais vendidos", () => {
  it("agrupa pelo nome, sem diferenciar caixa, acento ou espaços", () => {
    const sales = [
      delivered,
      { ...delivered, id: 2, deckName: " drágapult  EX ", deliveredOn: "2026-12-06", coverCardId: null },
      { ...delivered, id: 3, deckName: "Mega Lucario ex", coverCardId: "me01-077" },
      { ...quote, id: 4, deckName: "Mega Lucario ex" },
      { ...delivered, id: 5, deckName: "Outro", deliveredOn: "2026-11-30" },
    ];
    expect(bestSellers(sales, "2026-12-01").map(({ key, sold }) => [key, sold])).toEqual([
      ["dragapult ex", 2],
      ["mega lucario ex", 1],
    ]);
    // O nome é o da venda mais recente; a capa, da mais recente que tiver uma.
    expect(bestSellers(sales, "2026-12-01")[0]).toMatchObject({ name: " drágapult  EX ", coverCardId: "sv06-130" });
  });
});

describe("filtros", () => {
  const all = { search: "", period: "tudo", status: "" };
  const ids = (sales: Sale[], filter: Partial<typeof all>, today = "2026-12-28") =>
    filterSales(sales, { ...all, ...filter }, today).map((sale) => sale.id);

  it("combina busca e situação", () => {
    const sales = [quote, { ...delivered, id: 2, customer: "José" }, { ...moveSale(quote, "cancelled"), id: 3 }];
    expect(ids(sales, {})).toEqual([2, 1]);
    expect(ids(sales, { search: "jose" })).toEqual([2]);
    expect(ids(sales, { status: "quote" })).toEqual([1]);
  });
  it("venda cancelada só aparece quando pedida", () => {
    const sales = [quote, { ...moveSale(quote, "cancelled"), id: 3, customer: "José" }];
    expect(ids(sales, {})).toEqual([1]);
    expect(ids(sales, { search: "jose" })).toEqual([]);
    expect(ids(sales, { status: "cancelled" })).toEqual([3]);
  });
  it("cancelada aparece em qualquer período", () => {
    const sales = [{ ...moveSale(quote, "cancelled"), id: 3 }];
    expect(ids(sales, { status: "cancelled", period: "este-mes" }, "2027-02-10")).toEqual([3]);
  });
  it("encomenda aberta não some quando o mês vira", () => {
    const sales = [
      { ...done, id: 1 },
      { ...delivered, id: 2 },
    ];
    expect(ids(sales, { period: "este-mes" }, "2027-01-02")).toEqual([1]);
    expect(ids(sales, { period: "mes-passado" }, "2027-01-02")).toEqual([2, 1]);
  });
});

describe("vendas de exemplo", () => {
  it("são coerentes entre si", () => {
    expect(new Set(exampleSales.map((sale) => sale.id)).size).toBe(exampleSales.length);
    for (const sale of exampleSales) {
      expect(sale.deliveredOn === null).toBe(sale.soldCards === null);
      expect(sale.deliveredOn ?? "").not.toMatch(/-00|-3[2-9]/);
      expect((sale.deliveredOn ?? sale.quotedOn) <= exampleToday).toBe(true);
      expect(summarizeDeck(sale.list, index, exampleMarks)).toMatchObject({ size: 60, overLimit: [] });
      if (sale.soldCards) expect(saleFigures(sale, index, exampleMarks).profitCents).toBeGreaterThan(0);
    }
  });
  it("reler o texto de uma encomenda aberta dá as mesmas cartas", () => {
    for (const { list: saved } of exampleSales.filter(canEdit)) {
      const { lines } = readDeckList(saved.text, buildListIndex(exampleCards), exampleMarks);
      expect(buildImport(lines, saved.choices)).toEqual({ cards: saved.cards, pendingLines: [] });
    }
  });
});
