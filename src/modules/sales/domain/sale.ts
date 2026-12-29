import type { CardIndex } from "@/modules/catalog/domain/card";
import { resolveCards, summarizeDeck, type Deck } from "@/modules/decks/domain/deck";
import { matchesSearch } from "@/shared/text";

export const statusLabels = {
  quote: "Orçamento",
  confirmed: "Confirmada",
  assembling: "Em montagem",
  delivered: "Entregue",
  cancelled: "Cancelada",
  returned: "Devolvida",
} as const;
export type SaleStatus = keyof typeof statusLabels;
export const statuses = Object.keys(statusLabels) as SaleStatus[];

/** Caminho normal de uma encomenda, na ordem. */
export const progress: SaleStatus[] = ["quote", "confirmed", "assembling", "delivered"];

const transitions: Record<SaleStatus, SaleStatus[]> = {
  quote: ["confirmed", "cancelled"],
  confirmed: ["assembling", "cancelled"],
  assembling: ["delivered", "cancelled"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};
export const canMove = (from: SaleStatus, to: SaleStatus) => transitions[from].includes(to);

export const paymentMethods = ["Pix", "Cartão", "Dinheiro"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

/** Cópia da carta no momento da confirmação. */
export type SoldCard = { cardId: string; quantity: number; unitCostCents: number };

export type Sale = {
  id: number;
  customer: string | null;
  deckSlug: string;
  deckName: string;
  coverCardId: string;
  status: SaleStatus;
  quotedOn: string;
  dueOn: string | null;
  /** O pagamento é integral e acontece na confirmação. */
  paidOn: string | null;
  deliveredOn: string | null;
  payment: PaymentMethod | null;
  priceCents: number;
  feesCents: number;
  shippingCents: number;
  notes: string;
  /** Vazio enquanto é orçamento: o custo ainda acompanha o deck. */
  soldCards: SoldCard[] | null;
};

const paidStatuses: SaleStatus[] = ["confirmed", "assembling", "delivered"];
export const isOpen = (sale: Sale) => ["quote", "confirmed", "assembling"].includes(sale.status);

/** O que impede a confirmação; vazio quando pode confirmar. */
export function confirmationBlockers(deck: Deck | undefined, cards: CardIndex, marks: readonly string[]) {
  if (!deck) return ["O deck desta venda não existe mais."];
  const summary = summarizeDeck(deck, cards, marks);
  const blockers: string[] = [];
  if (deck.pendingLines.length > 0) blockers.push(`A lista tem ${deck.pendingLines.length} linha(s) sem carta definida.`);
  if (summary.missingCost.length > 0) blockers.push(`Falta o custo de: ${summary.missingCost.map((card) => card.name).join(", ")}.`);
  if (summary.size === 0) blockers.push("O deck está sem cartas.");
  return blockers;
}

/** Recebe o pagamento e congela cartas e custos. */
export function confirmSale(sale: Sale, deck: Deck, cards: CardIndex, marks: readonly string[], payment: PaymentMethod, day: string): Sale {
  if (!canMove(sale.status, "confirmed")) throw new Error(`Venda ${statusLabels[sale.status]} não pode ser confirmada.`);
  const blockers = confirmationBlockers(deck, cards, marks);
  if (blockers.length > 0) throw new Error(blockers.join(" "));
  const soldCards = resolveCards(deck.cards, cards).map(({ card, quantity }) => ({ cardId: card.id, quantity, unitCostCents: card.costCents! }));
  return { ...sale, deckName: deck.name, coverCardId: deck.coverCardId, status: "confirmed", payment, paidOn: day, soldCards };
}

/** Demais mudanças de andamento. A confirmação tem função própria porque exige pagamento. */
export function moveSale(sale: Sale, to: Exclude<SaleStatus, "confirmed">, day: string): Sale {
  if (!canMove(sale.status, to)) throw new Error(`Não dá para ir de ${statusLabels[sale.status]} para ${statusLabels[to]}.`);
  return { ...sale, status: to, deliveredOn: to === "delivered" ? day : sale.deliveredOn };
}

/** Valores da venda. Orçamento usa o custo atual do deck; os demais, o custo congelado. */
export function saleFigures(sale: Sale, deck: Deck | undefined, cards: CardIndex, marks: readonly string[]) {
  const costCents = sale.soldCards
    ? sale.soldCards.reduce((sum, card) => sum + card.unitCostCents * card.quantity, 0)
    : deck
      ? summarizeDeck(deck, cards, marks).costCents
      : null;
  return { costCents, profitCents: costCents === null ? null : sale.priceCents - costCents - sale.feesCents - sale.shippingCents };
}

export type PeriodTotals = { revenueCents: number; cardCostCents: number; feesCents: number; salesCount: number };

/**
 * Resultado das vendas pagas entre dois dias, inclusive.
 * Venda desfeita sai do faturamento e do custo, mas taxas e fretes já pagos continuam como perda.
 */
export function periodTotals(sales: readonly Sale[], from: string, to: string): PeriodTotals {
  const totals = { revenueCents: 0, cardCostCents: 0, feesCents: 0, salesCount: 0 };
  for (const sale of sales) {
    if (!sale.paidOn || !sale.soldCards || sale.paidOn < from || sale.paidOn > to) continue;
    totals.feesCents += sale.feesCents + sale.shippingCents;
    if (!paidStatuses.includes(sale.status)) continue;
    totals.revenueCents += sale.priceCents;
    totals.cardCostCents += sale.soldCards.reduce((sum, card) => sum + card.unitCostCents * card.quantity, 0);
    totals.salesCount += 1;
  }
  return totals;
}

export const netProfit = (totals: Pick<PeriodTotals, "revenueCents" | "cardCostCents" | "feesCents">) =>
  totals.revenueCents - totals.cardCostCents - totals.feesCents;

/** Sem vendas não existe ticket médio. */
export const averageTicket = (totals: Pick<PeriodTotals, "revenueCents" | "salesCount">) =>
  totals.salesCount === 0 ? null : Math.round(totals.revenueCents / totals.salesCount);

export const soldCount = (sales: readonly Sale[], deckSlug: string, from = "0000-01-01") =>
  sales.filter((sale) => sale.deckSlug === deckSlug && paidStatuses.includes(sale.status) && (sale.paidOn ?? "") >= from).length;

export const periodLabels = { "este-mes": "Este mês", "mes-passado": "Mês passado", tudo: "Todo o período" } as const;
export type Period = keyof typeof periodLabels;

export function periodRange(period: string, today: string): [from: string, to: string] {
  if (period === "tudo") return ["0000-01-01", "9999-12-31"];
  const month = today.slice(0, 7);
  if (period !== "mes-passado") return [`${month}-01`, `${month}-31`];
  const previous = new Date(`${month}-01T00:00:00Z`);
  previous.setUTCMonth(previous.getUTCMonth() - 1);
  const text = previous.toISOString().slice(0, 7);
  return [`${text}-01`, `${text}-31`];
}

export type SaleFilter = { search: string; period: string; status: string; deck: string; payment: string };

/** A venda pertence ao dia do pagamento; o orçamento, ao dia em que foi feito. */
export const saleDay = (sale: Sale) => sale.paidOn ?? sale.quotedOn;
export const newestFirst = (a: Sale, b: Sale) => saleDay(b).localeCompare(saleDay(a)) || b.id - a.id;

export function filterSales(sales: readonly Sale[], filter: SaleFilter, today: string) {
  const [from, to] = periodRange(filter.period, today);
  return sales
    .filter(
      (sale) =>
        matchesSearch(filter.search, sale.customer, sale.deckName) &&
        saleDay(sale) >= from &&
        saleDay(sale) <= to &&
        (!filter.status || (filter.status === "abertas" ? isOpen(sale) : sale.status === filter.status)) &&
        (!filter.deck || sale.deckSlug === filter.deck) &&
        (!filter.payment || sale.payment === filter.payment),
    )
    .toSorted(newestFirst);
}
