import { describe, expect, it } from "vitest";
import type { Sale } from "@/modules/sales/domain/sale";
import {
  badges,
  earnedBadges,
  isBadgeId,
  nearestBadge,
  progressOf,
  progressText,
  type BadgeFacts,
  type BadgeId,
} from "./badge";

const delivered = (id: number, changes: Partial<Sale> = {}): Sale => ({
  id,
  version: 1,
  customer: null,
  deckName: "Dragapult ex",
  coverCardId: null,
  status: "delivered",
  quotedOn: "2026-12-01",
  dueOn: null,
  deliveredOn: "2026-12-10",
  priceCents: 1000,
  soldCostCents: 1000,
  list: null,
  ...changes,
});
const many = (count: number, changes: (index: number) => Partial<Sale> = () => ({})) =>
  Array.from({ length: count }, (_, index) => delivered(index + 1, changes(index)));
const facts = (changes: Partial<BadgeFacts> = {}): BadgeFacts => ({
  sales: [],
  picks: [],
  stockCopies: 0,
  purchases: 0,
  today: "2026-12-31",
  ...changes,
});
const has = (id: BadgeId, changes: Partial<BadgeFacts>) => earnedBadges(facts(changes)).includes(id);
const progress = (id: BadgeId, changes: Partial<BadgeFacts>) => progressOf(facts(changes))[id];

it("sem nada feito, nenhuma é ganha e nenhuma está perto", () => {
  expect(earnedBadges(facts())).toEqual([]);
  expect(Object.values(progressOf(facts()))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  expect(nearestBadge(new Set(), progressOf(facts()))).toBeNull();
});

describe("entregas", () => {
  it("Primeira Jornada sai na primeira; as outras situações não contam", () => {
    const others = (["quote", "assembling", "done"] as const).map((status, id) =>
      delivered(id, { status, deliveredOn: null, soldCostCents: null }),
    );
    // Cancelada depois de entregue mantém a data da entrega.
    expect(has("journey", { sales: [...others, delivered(9, { status: "cancelled" })] })).toBe(false);
    expect(has("journey", { sales: many(1) })).toBe(true);
  });
  it("Campeão: 49 não, 50 sim, e cancelar uma volta para 49", () => {
    expect([has("champion", { sales: many(49) }), has("champion", { sales: many(50) })]).toEqual([false, true]);
    const oneCancelled = many(50, (index) => (index === 0 ? { status: "cancelled" } : {}));
    expect([has("champion", { sales: oneCancelled }), progress("champion", { sales: oneCancelled })]).toEqual([
      false,
      49,
    ]);
  });
});

describe("Oficina", () => {
  const list = { cards: [{ cardId: "a", quantity: 2 }], pendingLines: [] as string[] };
  const done = delivered(1, { status: "done", deliveredOn: null, soldCostCents: null, list });
  const picked = (quantity: number, saleId = 1) => [{ saleId, cardId: "a", quantity }];

  it("exige o deck concluído, com tudo separado e nada sobrando", () => {
    expect(has("workshop", { sales: [done], picks: picked(2) })).toBe(true);
    expect(has("workshop", { sales: [done], picks: picked(1) })).toBe(false);
    expect(has("workshop", { sales: [done], picks: picked(3) })).toBe(false);
    expect(has("workshop", { sales: [done], picks: picked(2, 7) })).toBe(false);
    expect(has("workshop", { sales: [{ ...done, status: "assembling" }], picks: picked(2) })).toBe(false);
  });
  it("linha sem carta definida e lista vazia não valem", () => {
    expect(
      has("workshop", {
        sales: [{ ...done, list: { ...list, pendingLines: ["1 Carta Estranha"] } }],
        picks: picked(2),
      }),
    ).toBe(false);
    expect(has("workshop", { sales: [{ ...done, list: { cards: [], pendingLines: [] } }] })).toBe(false);
  });
});

it("Coleção e Comprador: faltando uma não, exata sim", () => {
  expect([499, 500].map((stockCopies) => has("collection", { stockCopies }))).toEqual([false, true]);
  expect([9, 10].map((purchases) => has("buyer", { purchases }))).toEqual([false, true]);
});

describe("Pontual", () => {
  const day = (index: number) => `2026-12-${String(index + 1).padStart(2, "0")}`;
  const onTime = (index: number) => ({ dueOn: day(index), deliveredOn: day(index) });
  const late = (index: number) => ({ dueOn: "2026-11-30", deliveredOn: day(index) });

  it("quatro não, cinco sim; no próprio dia do prazo ainda vale", () => {
    expect([has("punctual", { sales: many(4, onTime) }), has("punctual", { sales: many(5, onTime) })]).toEqual([
      false,
      true,
    ]);
  });
  it("um atraso recomeça a contagem", () => {
    const sales = many(6, (index) => (index === 3 ? late(index) : onTime(index)));
    expect([has("punctual", { sales }), progress("punctual", { sales })]).toEqual([false, 2]);
  });
  it("sem prazo não conta nem quebra", () => {
    const sales = many(6, (index) => (index === 3 ? { deliveredOn: day(index) } : onTime(index)));
    expect(has("punctual", { sales })).toBe(true);
    expect(progress("punctual", { sales: sales.slice(0, 5) })).toBe(4);
  });
  it("vale a ordem da entrega, e não a do número da venda", () => {
    const sales = many(6, (index) => (index === 5 ? late(0) : onTime(index + 1)));
    expect(has("punctual", { sales })).toBe(true);
  });
  it("sequência completa que um atraso já encerrou ainda dá a insígnia", () => {
    const sales = many(6, (index) => (index === 5 ? late(index) : onTime(index)));
    expect([has("punctual", { sales }), progress("punctual", { sales })]).toEqual([true, 0]);
  });
  it("atrasada e cancelada não quebra a sequência", () => {
    const sales = many(6, (index) => (index === 3 ? { ...late(index), status: "cancelled" as const } : onTime(index)));
    expect(has("punctual", { sales })).toBe(true);
  });
});

it("Variedade conta nomes diferentes, sem diferenciar caixa nem acento", () => {
  const named = (count: number) => many(count, (index) => ({ deckName: `Deck ${index}` }));
  expect([has("variety", { sales: named(9) }), has("variety", { sales: named(10) })]).toEqual([false, true]);
  expect(progress("variety", { sales: [delivered(1, { deckName: "Dragápult EX" }), delivered(2)] })).toBe(1);
});

describe("Lucro", () => {
  const earning = (profitCents: number, deliveredOn: string, id = 1) =>
    delivered(id, { priceCents: profitCents + 700, soldCostCents: 700, deliveredOn });

  it("um centavo a menos não, exato sim", () => {
    expect(has("profit", { sales: [earning(49_999, "2026-12-31")] })).toBe(false);
    expect(has("profit", { sales: [earning(50_000, "2026-12-31")] })).toBe(true);
  });
  it("não soma meses diferentes", () => {
    const sales = [earning(30_000, "2026-11-30", 1), earning(30_000, "2026-12-01", 2)];
    expect([has("profit", { sales }), progress("profit", { sales })]).toEqual([false, 30_000]);
  });
  it("vale o mês que passou, mas o progresso é o do mês atual", () => {
    const sales = [earning(50_000, "2026-11-30")];
    expect([has("profit", { sales }), progress("profit", { sales })]).toEqual([true, 0]);
  });
  it("prejuízo desconta do mês e nunca aparece negativo", () => {
    expect(has("profit", { sales: [earning(50_000, "2026-12-01", 1), earning(-1, "2026-12-02", 2)] })).toBe(false);
    expect(progress("profit", { sales: [earning(-500, "2026-12-01")] })).toBe(0);
  });
});

describe("o que a tela mostra", () => {
  const find = (id: BadgeId) => badges.find((badge) => badge.id === id)!;
  it("progresso em números, em dinheiro e em marco único, sem passar do total", () => {
    expect(progressText(find("variety"), 7)).toBe("7 de 10");
    expect(progressText(find("profit"), 44_026).replaceAll("\u00a0", " ")).toBe("R$ 440,26 de R$ 500,00");
    expect(progressText(find("journey"), 0)).toBe("Ainda falta");
    expect(progress("collection", { stockCopies: 812 })).toBe(500);
  });
  it("a mais perto ignora as ganhas e as de marco único", () => {
    const now = progressOf(facts({ stockCopies: 450, purchases: 7, sales: many(1) }));
    expect(nearestBadge(new Set(), now)?.id).toBe("collection");
    expect(nearestBadge(new Set(["collection"]), now)?.id).toBe("buyer");
  });
  it("reconhece só as chaves que existem", () => {
    expect(["journey", "toString", ""].map(isBadgeId)).toEqual([true, false, false]);
  });
});
