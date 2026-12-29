// Dados fictícios para avaliar as telas. Nunca vão ao banco.
// Remover conforme as etapas 3 a 5 do plano ligarem dados reais.
import type { Card } from "@/modules/catalog/domain/card";
import type { Deck, DeckCard } from "@/modules/decks/domain/deck";
import type { PaymentMethod, Sale, SaleStatus } from "@/modules/sales/domain/sale";
import type { Tone } from "@/shared/ui/tone";
import cards from "./cards.json";
import lists from "./deck-lists.json";

/** Dia fixo, para os exemplos não envelhecerem. */
export const exampleToday = "2026-12-28";
/** Marcas do formato Padrão. Virão da tabela format_rotations. */
export const exampleMarks: readonly string[] = ["H", "I", "J"];
export const exampleCards = cards as Card[];

export const tones: Record<string, Tone & { label: string }> = {
  nevoa: { label: "Névoa", sky: "#ddedeb", hill: "#bedad6", ground: "#9cc6c1", ink: "#17595a" },
  rosa: { label: "Rosa", sky: "#f7e4ea", hill: "#ebc6d2", ground: "#dda6b8", ink: "#8a2f50" },
  azul: { label: "Azul", sky: "#dfe9f8", hill: "#bcd0ee", ground: "#97b5e2", ink: "#234f91" },
  ouro: { label: "Ouro", sky: "#f8edc8", hill: "#ead48e", ground: "#dcbe62", ink: "#6e5200" },
};

const deck = (slug: string, name: string, coverCardId: string, tone: Tone, priceCents: number, list: DeckCard[]): Deck => ({
  slug, name, coverCardId, tone, priceCents, cards: list, pendingLines: [], originalList: null,
});

export const exampleDecks: Deck[] = [
  deck("dragapult", "Dragapult ex", "sv06-130", tones.nevoa!, 28990, lists.dragapult),
  deck("mega-gardevoir", "Mega Gardevoir ex", "me01-060", tones.rosa!, 31990, lists.gardevoir),
  deck("mega-lucario", "Mega Lucario ex", "me01-077", tones.azul!, 29900, lists.lucario),
  deck("gholdengo", "Gholdengo ex", "sv04-139", tones.ouro!, 25900, lists.gholdengo),
];

/** Primeira forma da linha evolutiva, que acompanha no menu. */
export const companions: Record<number, number> = { 887: 885, 10051: 280, 10059: 447, 1000: 999 };

const customers = ["Marina", "Caio", "Lívia", "Otávio", "Nina", "Davi", "Joana", "Heitor", "Rafael", "Bia", "Téo", "Sofia", "Igor", null];
const payments: PaymentMethod[] = ["Pix", "Pix", "Cartão", "Pix", "Dinheiro"];
const deckOrder = [0, 2, 1, 0, 3, 0, 2, 1, 0, 1, 2, 3];
const costs = new Map(exampleCards.map((card) => [card.id, card.costCents]));
const pick = <T,>(list: readonly T[], position: number) => list[position % list.length]!;

function buildSale(id: number, deckIndex: number, day: string, status: SaleStatus): Sale {
  const { slug, name, coverCardId, priceCents, cards: list } = exampleDecks[deckIndex]!;
  const payment = pick(payments, id);
  const isQuote = status === "quote";
  return {
    id, status, deckSlug: slug, deckName: name, coverCardId,
    customer: pick(customers, id),
    quotedOn: day,
    dueOn: ["quote", "confirmed", "assembling"].includes(status) ? `2027-01-${String(2 + (id % 7)).padStart(2, "0")}` : null,
    paidOn: isQuote ? null : day,
    deliveredOn: status === "delivered" || status === "returned" ? day : null,
    payment: isQuote ? null : payment,
    priceCents: priceCents - (id % 4 === 0 ? 1000 : 0),
    feesCents: payment === "Cartão" ? 1390 : 0,
    shippingCents: id % 3 === 0 ? 0 : 1850,
    notes: id % 9 === 0 ? "Entregar em mãos." : "",
    // Uma carta hoje está sem custo; quando estas vendas foram fechadas, valia R$ 9,00.
    soldCards: isQuote ? null : list.map(({ cardId, quantity }) => ({ cardId, quantity, unitCostCents: costs.get(cardId) ?? 900 })),
  };
}

const monthlySales: [month: string, count: number][] = [["2026-07", 11], ["2026-08", 13], ["2026-09", 10], ["2026-10", 15], ["2026-11", 16], ["2026-12", 18]];
export const exampleMonthKeys = monthlySales.map(([month]) => month);

export const exampleSales: Sale[] = [];
for (const [month, count] of monthlySales) {
  for (let position = 0; position < count; position++) {
    const day = String(1 + Math.floor((position * 26) / count)).padStart(2, "0");
    const id = exampleSales.length + 1;
    const status = month === "2026-10" && position === 4 ? "returned" : "delivered";
    exampleSales.push(buildSale(id, pick(deckOrder, id), `${month}-${day}`, status));
  }
}
const open: [number, string, SaleStatus][] = [[2, "2026-12-26", "assembling"], [0, "2026-12-27", "confirmed"], [1, "2026-12-27", "quote"], [0, "2026-12-28", "quote"]];
for (const [deckIndex, day, status] of open) exampleSales.push(buildSale(exampleSales.length + 1, deckIndex, day, status));
