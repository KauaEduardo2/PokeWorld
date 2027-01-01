import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { groupLines, toDeckList, type ListLine } from "@/modules/decks/domain/import-list";
import type { BusinessContext } from "@/modules/identity/server/context";
import { dayToDate, toDay } from "@/shared/date";
import { db } from "@/shared/db";
import { soldCost, type OlderCounts, type Sale, type SaleDetail, type SaleStatus, type SoldCard } from "../domain/sale";
import { saleKeySchema } from "../domain/sale-input";

const summary = {
  number: true,
  version: true,
  customerName: true,
  deckName: true,
  coverCardId: true,
  status: true,
  quotedOn: true,
  dueOn: true,
  deliveredOn: true,
  priceCents: true,
} as const;
export const lineFields = { originalLine: true, quantity: true, cardId: true, chosen: true } as const;
type SummaryRow = Prisma.SaleGetPayload<{ select: typeof summary }>;
type LineRow = Prisma.SaleCardGetPayload<{ select: typeof lineFields }>;

export const toLine = (row: LineRow): ListLine => ({
  raw: row.originalLine,
  quantity: row.quantity,
  cardId: row.cardId,
  chosen: row.chosen,
});

const fromRow = (row: SummaryRow) => ({
  id: row.number,
  version: row.version,
  customer: row.customerName,
  deckName: row.deckName,
  coverCardId: row.coverCardId,
  status: row.status as SaleStatus,
  quotedOn: toDay(row.quotedOn),
  dueOn: row.dueOn && toDay(row.dueOn),
  deliveredOn: row.deliveredOn && toDay(row.deliveredOn),
  priceCents: row.priceCents,
});

const closed = ["delivered", "cancelled"] satisfies SaleStatus[];
/** A mesma divisão de `isOlder`, feita pelo banco: o dia da venda é o da entrega ou, sem ela, o do orçamento. */
const closedOn = (range: Prisma.DateTimeFilter): Prisma.SaleWhereInput => ({
  status: { in: closed },
  OR: [{ deliveredOn: range }, { deliveredOn: null, quotedOn: range }],
});
const olderThan = (day: string) => closedOn({ lt: dayToDate(day) });
const openOrSince = (day: string): Prisma.SaleWhereInput => ({
  OR: [{ status: { notIn: closed } }, closedOn({ gte: dayToDate(day) })],
});

/** Todas as vendas. Cresce com o negócio: só para o servidor, em contas que dependem do histórico inteiro. */
export const listSales = (context: BusinessContext) => readSales(context, {});

/** Encomendas abertas e o que foi encerrado de `since` em diante: o que toda página carrega. */
export const listRecentSales = (context: BusinessContext, since: string) => readSales(context, openOrSince(since));

/** O que `listRecentSales` deixa de fora. */
export const listOlderSales = (context: BusinessContext, since: string) => readSales(context, olderThan(since));

export async function countOlderSales({ businessId }: BusinessContext, since: string): Promise<OlderCounts> {
  const groups = await db.sale.groupBy({
    by: ["status"],
    where: { AND: [olderThan(since), { businessId }] },
    _count: true,
  });
  const delivered = groups.find(({ status }) => status === "delivered")?._count ?? 0;
  return { total: groups.reduce((sum, { _count }) => sum + _count, 0), active: delivered, delivered };
}

/** Vendas do negócio, sem o que só a página de cada uma usa. Venda já entregue vem com o custo somado. */
async function readSales({ businessId }: BusinessContext, where: Prisma.SaleWhereInput): Promise<Sale[]> {
  // Na mesma transação, para as três consultas verem o mesmo momento do banco.
  const { rows, costs, openLines } = await db.$transaction(async (tx) => {
    const rows = await tx.sale.findMany({
      where: { AND: [where, { businessId }] },
      orderBy: { number: "asc" },
      select: summary,
    });
    const sold = rows.filter((row) => row.deliveredOn !== null).map((row) => row.number);
    const unsold = rows.filter((row) => row.deliveredOn === null).map((row) => row.number);
    const costs =
      sold.length === 0
        ? []
        : await tx.$queryRaw<{ number: number; cost: unknown }[]>`
            SELECT sale_number AS number, SUM(quantity * unit_cost_cents) AS cost
            FROM sale_cards WHERE business_id = ${businessId} AND sale_number IN (${Prisma.join(sold)}) AND unit_cost_cents IS NOT NULL
            GROUP BY sale_number`;
    const openLines = await tx.saleCard.findMany({
      where: { businessId, saleNumber: { in: unsold } },
      orderBy: [{ saleNumber: "asc" }, { position: "asc" }],
      select: { saleNumber: true, ...lineFields },
    });
    return { rows, costs, openLines };
  });
  const soldCosts = new Map(costs.map((row) => [Number(row.number), Number(row.cost)]));
  const lines = Map.groupBy(openLines, (line) => line.saleNumber);
  return rows.map((row) => ({
    ...fromRow(row),
    soldCostCents: row.deliveredOn ? (soldCosts.get(row.number) ?? null) : null,
    list: row.deliveredOn ? null : groupLines((lines.get(row.number) ?? []).map(toLine)),
  }));
}

export const getSale = ({ businessId }: BusinessContext, id: number) => readSale(db, businessId, id);

/** A venda do endereço, ou `null` quando o número não existe ou nem é um número. */
export async function findSale(context: BusinessContext, address: string) {
  const id = saleKeySchema.shape.id.safeParse(Number(address));
  return id.success ? getSale(context, id.data) : null;
}

/** A venda inteira, pelo cliente normal ou de dentro de uma transação. */
export async function readSale(
  client: Pick<Prisma.TransactionClient, "sale">,
  businessId: string,
  id: number,
): Promise<SaleDetail | null> {
  const row = await client.sale.findUnique({
    where: { businessId_number: { businessId, number: id } },
    select: {
      ...summary,
      notes: true,
      listText: true,
      cards: {
        orderBy: { position: "asc" },
        select: { ...lineFields, cardName: true, setCode: true, cardNumber: true, unitCostCents: true },
      },
    },
  });
  if (!row) return null;
  const soldCards = row.deliveredOn ? toSoldCards(row.cards) : null;
  return {
    ...fromRow(row),
    notes: row.notes ?? "",
    list: toDeckList(row.listText, row.cards.map(toLine)),
    soldCards,
    soldCostCents: soldCards && soldCost(soldCards),
  };
}

type FrozenRow = LineRow & {
  cardName: string | null;
  setCode: string | null;
  cardNumber: string | null;
  unitCostCents: number | null;
};

/** A mesma carta pode estar em duas linhas da lista. */
function toSoldCards(rows: readonly FrozenRow[]) {
  const sold = new Map<string, SoldCard>();
  for (const { cardId, quantity, cardName, setCode, cardNumber, unitCostCents } of rows) {
    if (cardId === null || cardName === null || setCode === null || cardNumber === null || unitCostCents === null) {
      throw new Error("Venda entregue com carta sem custo congelado.");
    }
    const same = sold.get(cardId);
    sold.set(cardId, {
      cardId,
      quantity: quantity + (same?.quantity ?? 0),
      name: cardName,
      setCode,
      number: cardNumber,
      unitCostCents,
    });
  }
  return [...sold.values()];
}
