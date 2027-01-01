// Dados fictícios, só para os testes. Nunca vão ao banco de uso.
import { isInRotation, withCost } from "@/modules/catalog/domain/card";
import type { DeckCard, DeckList } from "@/modules/decks/domain/deck";
import type { SaleDetail, SaleStatus } from "@/modules/sales/domain/sale";
import { dayToDate, lastMonths, toDay } from "@/shared/date";
import cards from "./cards.json";
import lists from "./deck-lists.json";

/** Dia fixo dos testes de unidade. */
export const exampleToday = "2026-12-28";
export const exampleMarks: readonly string[] = ["H", "I", "J"];
const setTotals: Record<string, number> = { TWM: 167, MEG: 132, ASC: 217 };
type RawCard = Omit<Parameters<typeof withCost>[0], "setTotal" | "commonId" | "simpleId"> & {
  costCents: number | null;
};
/** Todas com custo próprio, menos Mega Absol ex, que fica no padrão. Inclui algumas fora da rotação. */
export const exampleCards = (cards as RawCard[]).map(({ costCents, ...card }) =>
  withCost(
    {
      ...card,
      commonId: null,
      simpleId: isInRotation(card, exampleMarks) ? card.id : null,
      setTotal: setTotals[card.setCode] ?? 100,
    },
    costCents,
  ),
);

type Template = { name: string; coverCardId: string; priceCents: number; cards: DeckCard[] };

const templates: Template[] = [
  { name: "Dragapult ex", coverCardId: "sv06-130", priceCents: 28990, cards: lists.dragapult },
  { name: "Mega Gardevoir ex", coverCardId: "me01-060", priceCents: 31990, cards: lists.gardevoir },
  { name: "Mega Lucario ex", coverCardId: "me01-077", priceCents: 29900, cards: lists.lucario },
  { name: "Gholdengo ex", coverCardId: "sv04-139", priceCents: 25900, cards: lists.gholdengo },
];

const customers = [
  "Marina",
  "Caio",
  "Lívia",
  "Otávio",
  "Nina",
  "Davi",
  "Joana",
  "Heitor",
  "Rafael",
  "Bia",
  "Téo",
  "Sofia",
  "Igor",
  null,
];
const deckOrder = [0, 2, 1, 0, 3, 0, 2, 1, 0, 1, 2, 3];
const cardIndex = new Map(exampleCards.map((card) => [card.id, card]));
const pick = <T>(list: readonly T[], position: number) => list[position % list.length]!;

/** Lista como se tivesse sido colada na venda. */
const pastedList = (cards: DeckCard[]): DeckList => ({
  cards,
  pendingLines: [],
  choices: {},
  text: cards
    .map(({ cardId, quantity }) => {
      const card = cardIndex.get(cardId)!;
      return `${quantity} ${card.nameEn} ${card.setCode} ${card.number}`;
    })
    .join("\n"),
});

const addDays = (day: string, days: number) => toDay(new Date(dayToDate(day).getTime() + days * 86_400_000));

function buildSale(id: number, templateIndex: number, day: string, status: SaleStatus, delivered: boolean): SaleDetail {
  const { name, coverCardId, priceCents, cards: list } = templates[templateIndex]!;
  const soldCards = list.map(({ cardId, quantity }) => {
    const card = cardIndex.get(cardId)!;
    // Uma carta hoje está no custo padrão; quando estas vendas foram entregues, valia R$ 9,00.
    return {
      cardId,
      quantity,
      name: card.name,
      setCode: card.setCode,
      number: card.number,
      unitCostCents: card.standardCost ? 900 : card.costCents,
    };
  });
  return {
    id,
    status,
    coverCardId,
    version: 1,
    deckName: name,
    customer: pick(customers, id),
    quotedOn: day,
    dueOn: delivered ? null : addDays(day, 7 + (id % 7)),
    deliveredOn: delivered ? day : null,
    priceCents: priceCents - (id % 4 === 0 ? 1000 : 0),
    notes: id % 9 === 0 ? "Entregar em mãos." : "",
    list: pastedList(list),
    soldCards: delivered ? soldCards : null,
    soldCostCents: delivered ? soldCards.reduce((sum, card) => sum + card.unitCostCents * card.quantity, 0) : null,
  };
}

/** Seis meses de vendas entregues, uma delas cancelada depois, e quatro encomendas abertas: as de número 84 a 87. */
export function buildExampleSales(today: string): SaleDetail[] {
  const sales: SaleDetail[] = [];
  const counts = [11, 13, 10, 15, 16, 18];
  lastMonths(today, counts.length).forEach((month, monthIndex) => {
    const count = counts[monthIndex]!;
    const lastDay = today.startsWith(month) ? Math.min(26, Number(today.slice(8))) : 26;
    for (let position = 0; position < count; position++) {
      const day = String(1 + Math.floor((position * lastDay) / count)).padStart(2, "0");
      const id = sales.length + 1;
      sales.push(
        buildSale(
          id,
          pick(deckOrder, id),
          `${month}-${day}`,
          monthIndex === 3 && position === 4 ? "cancelled" : "delivered",
          true,
        ),
      );
    }
  });
  const open: [number, number, SaleStatus][] = [
    [2, -2, "assembling"],
    [0, -1, "done"],
    [1, -1, "quote"],
    [0, 0, "quote"],
  ];
  for (const [templateIndex, days, status] of open)
    sales.push(buildSale(sales.length + 1, templateIndex, addDays(today, days), status, false));
  return sales;
}

export const exampleSales = buildExampleSales(exampleToday);
