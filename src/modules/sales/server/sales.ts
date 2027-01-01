import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { isInRotation, otherPrints } from "@/modules/catalog/domain/card";
import { currentMarks, loadCards, loadCatalog } from "@/modules/catalog/server/catalog";
import { buildCoverIndex, findCover } from "@/modules/decks/domain/cover";
import { MAX_LIST_LENGTH, type DeckCard } from "@/modules/decks/domain/deck";
import {
  buildListIndex,
  groupLines,
  readDeckList,
  resolveLines,
  toDeckList,
  type ListLine,
} from "@/modules/decks/domain/import-list";
import { swapPrint } from "@/modules/decks/domain/swap-print";
import { recordAudit } from "@/modules/identity/server/audit";
import type { BusinessContext } from "@/modules/identity/server/context";
import { writeInBusiness } from "@/modules/identity/server/write";
import { returnFromSale, takeForSale } from "@/modules/stock/server/stock";
import { businessDay, dayToDate, toDay } from "@/shared/date";
import { db } from "@/shared/db";
import { BusinessError } from "@/shared/errors";
import { missingCards } from "@/shared/text";
import { pickingProgress } from "../domain/picking";
import {
  canEdit,
  deliverSale,
  moveSale,
  soldCost,
  type OlderCounts,
  type Sale,
  type SaleDetail,
  type SaleStatus,
  type SoldCard,
} from "../domain/sale";
import { saleKeySchema, type PrintSwap, type SaleContent, type SaleKey } from "../domain/sale-input";
import { clearPicks, readPicks } from "./picking";

type Tx = Prisma.TransactionClient;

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
const lineFields = { originalLine: true, quantity: true, cardId: true, chosen: true } as const;
type SummaryRow = Prisma.SaleGetPayload<{ select: typeof summary }>;
type LineRow = Prisma.SaleCardGetPayload<{ select: typeof lineFields }>;

const toLine = (row: LineRow): ListLine => ({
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

async function readSale(client: Pick<Tx, "sale">, businessId: string, id: number): Promise<SaleDetail | null> {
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

const coverIn = (index: ReturnType<typeof buildCoverIndex>, deckName: string, deck: readonly DeckCard[]) =>
  findCover(deckName, deck, index)?.id ?? null;

/** Relê a lista com o catálogo do servidor: do navegador só valem o texto e as escolhas. */
async function prepare(context: BusinessContext, content: SaleContent) {
  const { cards, marks } = await loadCatalog(context);
  const lines = resolveLines(readDeckList(content.list.text, buildListIndex(cards), marks).lines, content.list.choices);
  const coverIndex = buildCoverIndex(cards);
  return {
    coverOf: (deck: readonly DeckCard[]) => coverIn(coverIndex, content.deckName, deck),
    fields: {
      customerName: content.customer,
      deckName: content.deckName,
      dueOn: content.dueOn === null ? null : dayToDate(content.dueOn),
      priceCents: content.priceCents,
      notes: content.notes || null,
      listText: content.list.text,
    },
    lines,
    choices: content.list.choices,
  };
}
type Prepared = Awaited<ReturnType<typeof prepare>>;

const writeLines = (tx: Tx, businessId: string, saleNumber: number, lines: readonly ListLine[]) =>
  tx.saleCard.createMany({
    data: lines.map((line, index) => ({
      businessId,
      saleNumber,
      position: index + 1,
      originalLine: line.raw,
      quantity: line.quantity,
      cardId: line.cardId,
      chosen: line.chosen,
    })),
  });

async function rewriteLines(tx: Tx, businessId: string, saleNumber: number, lines: readonly ListLine[]) {
  await tx.saleCard.deleteMany({ where: { businessId, saleNumber } });
  await writeLines(tx, businessId, saleNumber, lines);
}

/** O que interessa em uma conferência, sem o nome do cliente nem as observações. */
const forAudit = (sale: SaleDetail) => ({
  version: sale.version,
  status: sale.status,
  deckName: sale.deckName,
  priceCents: sale.priceCents,
  dueOn: sale.dueOn,
  deliveredOn: sale.deliveredOn,
  costCents: sale.soldCostCents,
  cards: sale.list.cards,
  pendingLines: sale.list.pendingLines.length,
});

/** Relê a venda gravada e registra a alteração. */
async function finish(tx: Tx, context: BusinessContext, id: number, action: string, before?: SaleDetail) {
  const saved = await readSale(tx, context.businessId, id);
  if (!saved) throw new Error(`Venda ${id} sumiu durante a gravação.`);
  await recordAudit(tx, context, {
    entity: "sale",
    entityId: String(id),
    action,
    before: before && forAudit(before),
    after: forAudit(saved),
  });
  return saved;
}

/** Se a venda gravada já é o que a pessoa enviou. Lista intocada não é relida, então texto e escolhas iguais bastam. */
const isSame = (sale: SaleDetail, { fields, lines, choices }: Prepared) =>
  sale.customer === fields.customerName &&
  sale.deckName === fields.deckName &&
  sale.priceCents === fields.priceCents &&
  sale.notes === (fields.notes ?? "") &&
  sale.dueOn === (fields.dueOn && toDay(fields.dueOn)) &&
  (sameList(sale, fields.listText, choices) ||
    JSON.stringify(sale.list) === JSON.stringify(toDeckList(fields.listText, lines)));

/**
 * Cria um orçamento. A mesma chave nunca cria duas vendas: se a resposta se perdeu e a pessoa salvou de novo,
 * vale a venda já criada, com o que ela corrigiu nesse meio-tempo.
 */
export async function createSale(
  context: BusinessContext,
  creationKey: string,
  content: SaleContent,
): Promise<SaleDetail> {
  const { businessId } = context;
  const prepared = await prepare(context, content);
  return writeInBusiness(context, async (tx) => {
    const created = await tx.sale.findUnique({
      where: { businessId_creationKey: { businessId, creationKey } },
      select: { number: true },
    });
    if (created) {
      const sale = (await readSale(tx, businessId, created.number))!;
      if (isSame(sale, prepared)) return sale;
      if (sale.version > 1)
        throw new BusinessError(`Esta venda já foi criada, com o número ${sale.id}. Abra-a na lista para mudar algo.`);
      return replaceContent(tx, context, sale, prepared);
    }

    const last = await tx.sale.aggregate({ where: { businessId }, _max: { number: true } });
    const number = (last._max.number ?? 0) + 1;
    await tx.sale.create({
      data: {
        businessId,
        number,
        creationKey,
        quotedOn: dayToDate(businessDay()),
        coverCardId: prepared.coverOf(groupLines(prepared.lines).cards),
        ...prepared.fields,
      },
    });
    await writeLines(tx, businessId, number, prepared.lines);
    return finish(tx, context, number, "criou");
  });
}

export async function editSale(context: BusinessContext, key: SaleKey, content: SaleContent): Promise<SaleDetail> {
  const prepared = await prepare(context, content);
  return writeInBusiness(context, async (tx) => {
    // A resposta da gravação anterior pode ter se perdido: repetir o mesmo conteúdo não é conflito.
    const sale = await readSale(tx, context.businessId, key.id);
    if (sale?.version === key.version + 1 && isSame(sale, prepared)) return sale;
    return replaceContent(tx, context, await currentSale(tx, context, key), prepared);
  });
}

/** Lista intocada guarda as cartas já definidas: reler depois de uma rotação mudaria o que a pessoa não editou. */
function sameList(sale: SaleDetail, text: string, choices: SaleContent["list"]["choices"]) {
  const sorted = (record: Readonly<Record<string, string>>) => JSON.stringify(Object.entries(record).toSorted());
  return sale.list.text === text && sorted(sale.list.choices) === sorted(choices);
}

async function replaceContent(
  tx: Tx,
  context: BusinessContext,
  sale: SaleDetail,
  { fields, lines, choices, coverOf }: Prepared,
) {
  if (!canEdit(sale)) throw new BusinessError("Esta venda já foi entregue ou cancelada e não pode ser editada.");
  const { businessId } = context;
  const untouched = sameList(sale, fields.listText, choices);
  const coverCardId = coverOf(untouched ? sale.list.cards : groupLines(lines).cards);
  await tx.sale.update({
    where: { businessId_number: { businessId, number: sale.id } },
    data: { ...fields, coverCardId, version: { increment: 1 } },
  });
  if (!untouched) await rewriteLines(tx, businessId, sale.id, lines);
  return finish(tx, context, sale.id, "editou", sale);
}

/** A venda na versão que a pessoa estava vendo. Se outra aba já mudou algo, recusa em vez de passar por cima. */
async function currentSale(tx: Tx, { businessId }: BusinessContext, { id, version }: SaleKey) {
  const sale = await readSale(tx, businessId, id);
  if (!sale) throw new BusinessError("Esta venda não existe.");
  if (sale.version !== version)
    throw new BusinessError("Esta venda mudou em outra aba ou aparelho. Recarregue a página para ver como ela está.");
  return sale;
}

/**
 * Troca, na lista de uma venda em montagem, cópias de uma carta por outra versão dela, que a pessoa já tem.
 * As outras linhas não são relidas, e as cópias já separadas continuam na versão delas.
 */
export async function swapSalePrint(
  context: BusinessContext,
  key: SaleKey,
  { from, to, quantity }: PrintSwap,
): Promise<SaleDetail> {
  const { businessId } = context;
  const { cards, marks } = await loadCatalog(context);
  const asked = cards.find((card) => card.id === from);
  const other = asked && otherPrints(asked, cards).find((card) => card.id === to);
  if (!asked || !other || !isInRotation(other, marks))
    throw new BusinessError("Esta versão não serve no lugar da carta da lista.");
  return writeInBusiness(context, async (tx) => {
    const sale = await currentSale(tx, context, key);
    if (sale.status !== "assembling") throw new BusinessError("Esta venda não está mais em montagem.");
    const needed = sale.list.cards.find((card) => card.cardId === from)?.quantity ?? 0;
    const picked = (await readPicks(tx, businessId, sale.id)).get(from) ?? 0;
    if (quantity > needed - picked)
      throw new BusinessError("Não há tantas cópias desta carta por separar. Recarregue a página.");

    const rows = await tx.saleCard.findMany({
      where: { businessId, saleNumber: sale.id },
      orderBy: { position: "asc" },
      select: lineFields,
    });
    const { text, lines } = swapPrint(sale.list.text, rows.map(toLine), asked, other, quantity);
    if (text.length > MAX_LIST_LENGTH)
      throw new BusinessError("A lista ficou longa demais para trocar a versão aqui. Use Editar.");
    await tx.sale.update({
      where: { businessId_number: { businessId, number: sale.id } },
      data: {
        listText: text,
        coverCardId: coverIn(buildCoverIndex(cards), sale.deckName, groupLines(lines).cards),
        version: { increment: 1 },
      },
    });
    await rewriteLines(tx, businessId, sale.id, lines);
    return finish(tx, context, sale.id, "trocou a versão", sale);
  });
}

const actionNames = {
  assembling: "começou a montar",
  done: "concluiu",
  delivered: "entregou",
  cancelled: "cancelou",
} as const;

/**
 * Muda o andamento. Na entrega, congela nome e custo de cada carta.
 * `moveStock`: a entrega tira as cartas do estoque, e o cancelamento devolve as que ela tirou.
 * `missing`: quantas cartas a pessoa viu que faltam separar. Concluir com outro número é recusado, para nada faltar sem aviso.
 */
export async function changeStatus(
  context: BusinessContext,
  key: SaleKey,
  to: Exclude<SaleStatus, "quote">,
  { moveStock = false, missing = 0 } = {},
): Promise<SaleDetail> {
  const { businessId } = context;
  const marks = await currentMarks();
  return writeInBusiness(context, async (tx) => {
    const sale = await currentSale(tx, context, key);
    if (sale.status === "assembling" && to === "done") {
      const left = pickingProgress(sale.list, await readPicks(tx, businessId, sale.id)).missing;
      if (left !== missing) {
        throw new BusinessError(
          left === 0
            ? "As cartas foram todas separadas em outra aba ou aparelho. Recarregue a página."
            : `${missingCards(left)} por separar. Recarregue a página para conferir.`,
        );
      }
    }
    const changed = to === "delivered" ? await deliver(tx, businessId, sale, marks) : moveSale(sale, to);
    await tx.sale.update({
      where: { businessId_number: { businessId, number: sale.id } },
      data: {
        status: changed.status,
        deliveredOn: changed.deliveredOn && dayToDate(changed.deliveredOn),
        version: { increment: 1 },
      },
    });
    if (to === "delivered" || to === "cancelled") await clearPicks(tx, businessId, sale.id);
    if (moveStock && to === "delivered") await takeForSale(tx, context, sale.id, changed.soldCards ?? []);
    if (moveStock && to === "cancelled") await returnFromSale(tx, context, sale.id);
    return finish(
      tx,
      context,
      sale.id,
      sale.status === "done" && to === "assembling" ? "voltou para a montagem" : actionNames[to],
      sale,
    );
  });
}

async function deliver(tx: Tx, businessId: string, sale: SaleDetail, marks: readonly string[]) {
  const cards = await loadCards(
    tx,
    businessId,
    sale.list.cards.map((card) => card.cardId),
  );
  const delivered = deliverSale(sale, new Map(cards.map((card) => [card.id, card])), marks, businessDay());
  for (const { cardId, name, setCode, number, unitCostCents } of delivered.soldCards ?? []) {
    await tx.saleCard.updateMany({
      where: { businessId, saleNumber: sale.id, cardId },
      data: { cardName: name, setCode, cardNumber: number, unitCostCents },
    });
  }
  return delivered;
}
