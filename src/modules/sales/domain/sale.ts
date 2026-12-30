import type { CardIndex } from "@/modules/catalog/domain/card";
import { resolveCards, summarizeDeck, type DeckList } from "@/modules/decks/domain/deck";
import { BusinessError } from "@/shared/errors";
import { matchesSearch, normalizeText } from "@/shared/text";

export const statusLabels = {
  quote: "Orçamento",
  assembling: "Em montagem",
  done: "Concluído",
  delivered: "Entregue",
  cancelled: "Cancelada",
} as const;
export type SaleStatus = keyof typeof statusLabels;

/** Caminho normal de uma encomenda, na ordem. */
export const progress: SaleStatus[] = ["quote", "assembling", "done", "delivered"];
/** Cancelada não é etapa: aparece na lista, mas não no filtro. */
export const statusFilters = progress;

const transitions: Record<SaleStatus, SaleStatus[]> = {
  quote: ["assembling", "cancelled"],
  assembling: ["done", "cancelled"],
  done: ["delivered", "cancelled"],
  delivered: ["cancelled"],
  cancelled: [],
};

/** Cópia da carta no momento da entrega. */
export type SoldCard = { cardId: string; quantity: number; name: string; setCode: string; number: string; unitCostCents: number };

/** Uma venda nas listas e no painel. */
export type Sale = {
  /** Número da venda dentro do negócio. */
  id: number;
  /** Sobe a cada gravação; quem salva informa a que estava vendo. */
  version: number;
  customer: string | null;
  /** Escrito pela pessoa; não aponta para nenhum cadastro. */
  deckName: string;
  /** Carta que ilustra a venda; vazio quando nenhum Pokémon foi reconhecido. */
  coverCardId: string | null;
  status: SaleStatus;
  quotedOn: string;
  dueOn: string | null;
  /** O Pix é integral e conta como recebido na entrega. */
  deliveredOn: string | null;
  priceCents: number;
  /** Custo congelado na entrega. Vazio até lá: enquanto isso, o custo acompanha a lista. */
  soldCostCents: number | null;
  /** Vazia depois da entrega: só a página da venda carrega as cartas vendidas. */
  list: Pick<DeckList, "cards" | "pendingLines"> | null;
};

/** Uma venda completa, para a página dela. */
export type SaleDetail = Omit<Sale, "list"> & { notes: string; list: DeckList; soldCards: SoldCard[] | null };

/** Antes disso é erro de digitação, como o ano 0026. */
export const isPlausibleDay = (day: string) => day >= "2000-01-01" && day.length === 10;

export const isOpen = (sale: Pick<Sale, "status">) => sale.status !== "delivered" && sale.status !== "cancelled";
export const canEdit = isOpen;

function assertMove(sale: Pick<Sale, "status">, to: SaleStatus) {
  if (!transitions[sale.status].includes(to)) throw new BusinessError(`Não dá para ir de ${statusLabels[sale.status]} para ${statusLabels[to]}.`);
}

/** O que impede a entrega; vazio quando pode entregar. */
export function deliveryBlockers(list: DeckList, cards: CardIndex, marks: readonly string[]) {
  const { size } = summarizeDeck(list, cards, marks);
  const blockers: string[] = [];
  if (list.pendingLines.length > 0) blockers.push(`A lista tem ${list.pendingLines.length} linha(s) sem carta definida.`);
  if (size === 0) blockers.push("A lista está sem cartas.");
  return blockers;
}

/** Registra o recebimento e congela cartas e custos. */
export function deliverSale(sale: SaleDetail, cards: CardIndex, marks: readonly string[], day: string): SaleDetail {
  assertMove(sale, "delivered");
  const blockers = deliveryBlockers(sale.list, cards, marks);
  if (blockers.length > 0) throw new BusinessError(blockers.join(" "));
  const soldCards = resolveCards(sale.list.cards, cards).map(({ card, quantity }) => ({
    cardId: card.id, quantity, name: card.name, setCode: card.setCode, number: card.number, unitCostCents: card.costCents,
  }));
  const soldCostCents = soldCards.reduce((sum, card) => sum + card.unitCostCents * card.quantity, 0);
  return { ...sale, status: "delivered", deliveredOn: day, soldCards, soldCostCents };
}

/** Demais mudanças de andamento. A entrega tem função própria porque congela os custos. */
export function moveSale<Kind extends Sale>(sale: Kind, to: Exclude<SaleStatus, "delivered">): Kind {
  assertMove(sale, to);
  return { ...sale, status: to };
}

/** Valores da venda: custo congelado depois da entrega, custo atual da lista antes dela. */
export function saleFigures(sale: Pick<Sale, "list" | "soldCostCents" | "priceCents">, cards: CardIndex, marks: readonly string[]) {
  const costCents = sale.soldCostCents ?? (sale.list && summarizeDeck(sale.list, cards, marks).costCents);
  return { costCents, profitCents: costCents === null ? null : sale.priceCents - costCents };
}

export type PeriodTotals = { revenueCents: number; cardCostCents: number; salesCount: number };

/** Resultado das vendas entregues entre dois dias, inclusive. */
export function periodTotals(sales: readonly Sale[], from: string, to: string): PeriodTotals {
  const totals = { revenueCents: 0, cardCostCents: 0, salesCount: 0 };
  for (const sale of sales) {
    if (sale.status !== "delivered" || !sale.deliveredOn || sale.soldCostCents === null || sale.deliveredOn < from || sale.deliveredOn > to) continue;
    totals.revenueCents += sale.priceCents;
    totals.cardCostCents += sale.soldCostCents;
    totals.salesCount += 1;
  }
  return totals;
}

export const netProfit = (totals: Pick<PeriodTotals, "revenueCents" | "cardCostCents">) => totals.revenueCents - totals.cardCostCents;

/** Sem vendas não existe ticket médio. */
export const averageTicket = (totals: Pick<PeriodTotals, "revenueCents" | "salesCount">) =>
  totals.salesCount === 0 ? null : Math.round(totals.revenueCents / totals.salesCount);

export type BestSeller = { key: string; name: string; coverCardId: string | null; sold: number };

/** Entregues desde um dia, agrupadas pelo nome escrito. Nome e capa vêm da venda mais recente do grupo. */
export function bestSellers(sales: readonly Sale[], from: string): BestSeller[] {
  const groups = new Map<string, BestSeller>();
  for (const sale of sales.filter(({ status, deliveredOn }) => status === "delivered" && (deliveredOn ?? "") >= from).toSorted(newestFirst)) {
    const key = normalizeText(sale.deckName);
    const group = groups.get(key) ?? { key, name: sale.deckName, coverCardId: sale.coverCardId, sold: 0 };
    groups.set(key, { ...group, coverCardId: group.coverCardId ?? sale.coverCardId, sold: group.sold + 1 });
  }
  return [...groups.values()].toSorted((a, b) => b.sold - a.sold);
}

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

export type SaleFilter = { search: string; period: string; status: string };

/** A venda pertence ao dia da entrega; antes dela, ao dia em que foi feita. */
export const saleDay = (sale: Sale) => sale.deliveredOn ?? sale.quotedOn;
export const newestFirst = (a: Sale, b: Sale) => saleDay(b).localeCompare(saleDay(a)) || b.id - a.id;

export function filterSales(sales: readonly Sale[], filter: SaleFilter, today: string) {
  const [from, to] = periodRange(filter.period, today);
  // Encomenda aberta é trabalho deste mês, mesmo que tenha começado em outro.
  const inPeriod = (sale: Sale) => (saleDay(sale) >= from && saleDay(sale) <= to) || (filter.period === "este-mes" && isOpen(sale));
  return sales
    .filter((sale) => matchesSearch(filter.search, sale.customer, sale.deckName) && inPeriod(sale) && (!filter.status || sale.status === filter.status))
    .toSorted(newestFirst);
}
