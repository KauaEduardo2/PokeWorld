import { describe, expect, it } from "vitest";
import { availability } from "@/modules/stock/domain/stock";
import { cardDemands, shortDecks } from "./demand";
import type { SalePick } from "./picking";
import type { Sale, SaleStatus } from "./sale";

const ultraBall = "me01-131";
const dreepy = "sv06-128";
const sale = (id: number, status: SaleStatus, quantity: number, cardId = ultraBall): Sale => ({
  id,
  version: 1,
  customer: null,
  deckName: `Deck ${id}`,
  coverCardId: null,
  status,
  quotedOn: "2026-12-01",
  dueOn: null,
  deliveredOn: null,
  priceCents: 0,
  soldCostCents: null,
  list: { cards: quantity > 0 ? [{ cardId, quantity }] : [], pendingLines: [] },
});
const pick = (saleId: number, quantity: number): SalePick => ({ saleId, cardId: ultraBall, quantity });
const demandOf = (sales: Sale[], picks: SalePick[] = []) => cardDemands(sales, picks).get(ultraBall);
/** [pode vender, faltam, contagem suspeita] */
const situation = (quantity: number, sales: Sale[], picks: SalePick[] = []) => {
  const { free, missing, miscounted } = availability(quantity, demandOf(sales, picks)!);
  return [free, missing, miscounted];
};

describe("o que as encomendas seguram de cada carta", () => {
  it("o exemplo do pedido: 6 no total, 4 separadas para um deck, 2 para vender", () => {
    expect(situation(6, [sale(1, "assembling", 4)], [pick(1, 4)])).toEqual([2, 0, false]);
  });
  it("em montagem segura a lista inteira, mesmo com parte dela por separar", () => {
    const sales = [sale(1, "assembling", 4)];
    expect(situation(6, sales, [pick(1, 1)])).toEqual([2, 0, false]);
    expect(demandOf(sales, [pick(1, 1)])).toMatchObject({
      reserved: 4,
      packed: 1,
      decks: [{ sale: { id: 1 }, quantity: 4, picked: 1 }],
    });
  });
  it("em concluído conta a lista inteira, sem somar as marcações que ficaram", () => {
    expect(demandOf([sale(1, "done", 4)], [pick(1, 3)])).toMatchObject({
      reserved: 4,
      packed: 4,
      decks: [{ quantity: 4, picked: 4 }],
    });
  });
  it("soma todos os decks e diz quanto falta", () => {
    const sales = [sale(1, "assembling", 4), sale(2, "done", 3)];
    expect(situation(8, sales)).toEqual([1, 0, false]);
    expect(situation(7, sales)).toEqual([0, 0, false]);
    expect(situation(5, sales)).toEqual([0, 2, false]);
  });
  it("com mais separadas do que o estoque conta, nunca fica negativo e pede conferência", () => {
    expect(situation(2, [sale(1, "assembling", 4)], [pick(1, 3)])).toEqual([0, 2, true]);
    expect(situation(0, [sale(1, "done", 4)])).toEqual([0, 4, true]);
  });
  it("a sobra de uma lista que mudou continua no deck: ainda não dá para vender", () => {
    expect(situation(5, [sale(1, "assembling", 2)], [pick(1, 3)])).toEqual([2, 0, false]);
    expect(demandOf([sale(1, "assembling", 0)], [pick(1, 3)])).toMatchObject({ reserved: 3, packed: 3 });
  });
  it("orçamento aparece, mas não segura; entregue e cancelada nem aparecem", () => {
    expect(situation(6, [sale(1, "quote", 4), sale(2, "assembling", 1)])).toEqual([5, 0, false]);
    expect(demandOf([sale(1, "quote", 4)])).toMatchObject({
      reserved: 0,
      packed: 0,
      quoted: 4,
      decks: [],
      quotes: [{ sale: { id: 1 }, quantity: 4 }],
    });
    expect(demandOf([sale(1, "delivered", 4), sale(2, "cancelled", 4)], [pick(2, 4)])).toBeUndefined();
  });
  it("quando falta carta, fica sem quem ainda espera cópias; com todos completos, pode ser qualquer um", () => {
    const short = (sales: Sale[], picks: SalePick[] = []) =>
      shortDecks(demandOf(sales, picks)!).map(({ sale }) => sale.id);
    expect(short([sale(1, "assembling", 4), sale(2, "done", 3), sale(3, "assembling", 2)], [pick(3, 2)])).toEqual([1]);
    expect(short([sale(1, "assembling", 4), sale(2, "done", 3)], [pick(1, 4)])).toEqual([1, 2]);
  });
  it("não mistura cartas diferentes", () => {
    const demands = cardDemands([sale(1, "assembling", 4), sale(2, "done", 2, dreepy)], []);
    expect([demands.get(ultraBall)!.reserved, demands.get(dreepy)!.reserved]).toEqual([4, 2]);
  });
});
