import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { loadCatalog } from "@/modules/catalog/server/catalog";
import { setCardCost } from "@/modules/catalog/server/costs";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import { isOlder, periodTotals, recentSince } from "@/modules/sales/domain/sale";
import { saleContentSchema, type SaleContent } from "@/modules/sales/domain/sale-input";
import {
  countOlderSales,
  getSale,
  listOlderSales,
  listRecentSales,
  listSales,
} from "@/modules/sales/server/read-sales";
import { changeStatus, createSale, editSale } from "@/modules/sales/server/sales";
import { businessDay, dayToDate } from "@/shared/date";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";

const dragapult = "sv06-130";
const dreepy = "sv06-128";
const content = (changes: Partial<SaleContent> = {}): SaleContent => ({
  deckName: "Dragapult ex",
  customer: "Ana",
  dueOn: "2027-01-05",
  priceCents: 10000,
  notes: "Em mãos",
  list: { text: "Pokémon: 2\n2 Dragapult ex TWM 130\n3 Dreepy TWM 128\n1 Dreepy TWM 128", choices: {} },
  ...changes,
});
const create = (context: BusinessContext, changes?: Partial<SaleContent>) =>
  createSale(context, randomUUID(), content(changes));
const costOf = async (context: BusinessContext, cardId: string) =>
  (await loadCatalog(context)).cards.find((card) => card.id === cardId)?.costCents;

/** Leva uma venda com custos completos até "concluído". */
async function readyToDeliver(context: BusinessContext) {
  await setCardCost(context, dragapult, 1850);
  await setCardCost(context, dreepy, 90);
  const quote = await create(context);
  const assembling = await changeStatus(context, quote, "assembling");
  return changeStatus(context, assembling, "done", { missing: 6 });
}

let shop: BusinessContext;
beforeEach(async () => {
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
});

describe("custo da carta", () => {
  it("grava, troca, zera e volta ao padrão", async () => {
    expect(await costOf(shop, dreepy)).toBe(50);
    for (const cost of [90, 120, 0, null, null]) {
      await setCardCost(shop, dreepy, cost);
      expect(await costOf(shop, dreepy)).toBe(cost ?? 50);
    }
    // Repetir o mesmo valor não gera registro.
    expect(await db.auditLog.count({ where: { entity: "card_cost" } })).toBe(4);
  });
  it("recusa carta que não existe", async () => {
    await expect(setCardCost(shop, "nao-existe", 100)).rejects.toThrow(/catálogo/);
  });
  it("aguenta gravações simultâneas da mesma carta", async () => {
    await Promise.all([10, 20, 30, 40].map((cost) => setCardCost(shop, dreepy, cost)));
    expect([10, 20, 30, 40]).toContain(await costOf(shop, dreepy));
    expect(await db.cardCost.count()).toBe(1);
  });
});

describe("criação e edição", () => {
  it("devolve do banco exatamente o que foi salvo", async () => {
    const saved = await create(shop);
    expect(saved).toMatchObject({
      id: 1,
      version: 1,
      status: "quote",
      quotedOn: businessDay(),
      deliveredOn: null,
      coverCardId: dragapult,
      soldCostCents: null,
      ...content(),
      list: {
        ...content().list,
        cards: [
          { cardId: dragapult, quantity: 2 },
          { cardId: dreepy, quantity: 4 },
        ],
        pendingLines: [],
      },
    });
    expect(await getSale(shop, 1)).toEqual(saved);
    expect(await listSales(shop)).toMatchObject([{ id: 1, list: { cards: saved.list.cards, pendingLines: [] } }]);
  });
  it("guarda pendências, linhas não entendidas e a escolha da pessoa", async () => {
    const text = "3 Boss's Orders PAL 172\nlinha solta";
    const pending = await create(shop, { list: { text, choices: {} } });
    expect(pending.list).toEqual({
      text,
      choices: {},
      cards: [],
      pendingLines: ["3 Boss's Orders PAL 172", "linha solta"],
    });
    const choices = { "3 Boss's Orders PAL 172": "me01-114" };
    const chosen = await editSale(shop, pending, content({ list: { text, choices } }));
    expect(chosen).toMatchObject({
      version: 2,
      list: { choices, cards: [{ cardId: "me01-114", quantity: 3 }], pendingLines: ["linha solta"] },
    });
  });
  it("não aceita do navegador uma carta que a linha não permite", async () => {
    const text = "3 Boss's Orders PAL 172";
    const { list } = await create(shop, { list: { text, choices: { [text]: dragapult } } });
    expect(list).toMatchObject({ choices: {}, cards: [], pendingLines: [text] });
  });
  it("numera em sequência, mesmo com criações simultâneas", async () => {
    const sales = await Promise.all(Array.from({ length: 5 }, () => create(shop)));
    expect(sales.map((sale) => sale.id).toSorted()).toEqual([1, 2, 3, 4, 5]);
  });
  it("o mesmo envio repetido não cria outra venda", async () => {
    const key = randomUUID();
    const twice = await Promise.all([createSale(shop, key, content()), createSale(shop, key, content())]);
    expect(twice.map(({ id, version }) => [id, version])).toEqual([
      [1, 1],
      [1, 1],
    ]);
    // A resposta se perdeu e a pessoa corrigiu o valor antes de salvar de novo.
    expect(await createSale(shop, key, content({ priceCents: 12000 }))).toMatchObject({
      id: 1,
      version: 2,
      priceCents: 12000,
    });
    await expect(createSale(shop, key, content({ priceCents: 1 }))).rejects.toThrow(/já foi criada, com o número 1/);
    expect(await db.sale.count()).toBe(1);
  });
  it("uma aba antiga não passa por cima da edição mais nova", async () => {
    const seen = await create(shop);
    const results = await Promise.allSettled(
      [1000, 2000].map((priceCents) => editSale(shop, seen, content({ priceCents }))),
    );
    expect(results.map((result) => result.status).toSorted()).toEqual(["fulfilled", "rejected"]);
    expect((await getSale(shop, 1))?.version).toBe(2);
  });
  it("repetir a mesma edição, quando a resposta se perdeu, não é conflito", async () => {
    const seen = await create(shop);
    const saved = await editSale(shop, seen, content({ priceCents: 5 }));
    expect(await editSale(shop, seen, content({ priceCents: 5 }))).toEqual(saved);
    await expect(editSale(shop, seen, content({ priceCents: 6 }))).rejects.toThrow(/outra aba/);
  });
  it("depois de uma rotação, mudar só o cliente não mexe nas cartas já definidas", async () => {
    const seen = await create(shop);
    const rotation = await db.formatRotation.create({
      data: { effectiveFrom: dayToDate("2026-06-01"), sourceUrl: "teste", marks: { create: [{ mark: "J" }] } },
    });
    try {
      const edited = await editSale(shop, seen, content({ customer: "Bia" }));
      expect(edited).toMatchObject({ customer: "Bia", coverCardId: dragapult, list: seen.list });
      // A resposta se perdeu: repetir não é conflito, mesmo com a lista relida hoje saindo diferente.
      expect(await editSale(shop, seen, content({ customer: "Bia" }))).toEqual(edited);
      // Mudou a lista: aí sim vale a rotação nova.
      const relisted = await editSale(shop, edited, content({ list: { text: "2 Dragapult ex TWM 130", choices: {} } }));
      expect(relisted.list.pendingLines).toEqual(["2 Dragapult ex TWM 130"]);
    } finally {
      await db.formatRotation.delete({ where: { id: rotation.id } });
    }
  });
  it("não registra nome do cliente nem observações na auditoria", async () => {
    await create(shop, { customer: "Fulana de Tal", notes: "Rua das Flores" });
    const log = JSON.stringify(await db.auditLog.findMany({ select: { before: true, after: true } }));
    expect(log).toContain("Dragapult ex");
    expect(log).not.toMatch(/Fulana|Flores/);
  });
  it("recusa conteúdo inválido", () => {
    // Sem este controle, uma base inválida faria todos os casos passarem.
    expect(saleContentSchema.safeParse({ ...content(), customer: "" }).success).toBe(true);
    for (const wrong of [
      { priceCents: -1 },
      { priceCents: 1.5 },
      { deckName: "  " },
      { dueOn: "2026-02-30" },
      { dueOn: "0026-12-01" },
      { list: { text: "x".repeat(10_001), choices: {} } },
    ]) {
      expect(saleContentSchema.safeParse({ ...content(), customer: "", ...wrong }).success).toBe(false);
    }
  });
});

describe("entrega", () => {
  it("congela nome e custo; mudar a carta depois não altera a venda", async () => {
    const delivered = await changeStatus(shop, await readyToDeliver(shop), "delivered");
    expect(delivered).toMatchObject({
      status: "delivered",
      deliveredOn: businessDay(),
      soldCostCents: 2 * 1850 + 4 * 90,
    });

    await setCardCost(shop, dragapult, 9999);
    await db.card.update({ where: { id: dragapult }, data: { namePt: "Outro nome", active: false } });
    expect(await getSale(shop, 1)).toEqual(delivered);
    const sales = await listSales(shop);
    expect(sales).toMatchObject([{ soldCostCents: 4060, list: null }]);
    // Conta feita à mão: 100,00 - (2 x 18,50 + 4 x 0,90) = 59,40.
    expect(periodTotals(sales, businessDay(), businessDay())).toEqual({
      revenueCents: 10000,
      cardCostCents: 4060,
      salesCount: 1,
    });
    // A carta saiu de uso, mas a venda antiga ainda precisa dela.
    expect((await loadCatalog(shop)).cards.some((card) => card.id === dragapult)).toBe(true);
    expect((await loadCatalog(await createContext("Loja B"))).cards.some((card) => card.id === dragapult)).toBe(false);
  });
  it("carta no padrão é entregue com ele, e ajustar depois não muda a venda", async () => {
    const done = await readyToDeliver(shop);
    await setCardCost(shop, dreepy, null);
    const delivered = await changeStatus(shop, done, "delivered");
    expect(delivered.soldCostCents).toBe(2 * 1850 + 4 * 50);
    await setCardCost(shop, dreepy, 700);
    expect(await getSale(shop, 1)).toEqual(delivered);
  });
  it("com linha pendente não entrega e não deixa nada pela metade", async () => {
    const quote = await create(shop, { list: { text: "2 Dragapult ex TWM 130\nlinha solta", choices: {} } });
    const done = await changeStatus(shop, await changeStatus(shop, quote, "assembling"), "done", { missing: 3 });
    await expect(changeStatus(shop, done, "delivered")).rejects.toThrow(/sem carta definida/);
    expect(await getSale(shop, 1)).toEqual(done);
    expect(await db.saleCard.count({ where: { unitCostCents: { not: null } } })).toBe(0);
  });
  it("dois cliques entregam uma vez só", async () => {
    const done = await readyToDeliver(shop);
    const results = await Promise.allSettled([
      changeStatus(shop, done, "delivered"),
      changeStatus(shop, done, "delivered"),
    ]);
    expect(results.map((result) => result.status).toSorted()).toEqual(["fulfilled", "rejected"]);
    expect(await db.auditLog.count({ where: { action: "entregou" } })).toBe(1);
  });
  it("depois de entregue não edita; cancelada, sai do faturamento e guarda os custos", async () => {
    const delivered = await changeStatus(shop, await readyToDeliver(shop), "delivered");
    await expect(editSale(shop, delivered, content())).rejects.toThrow(/não pode ser editada/);
    const cancelled = await changeStatus(shop, delivered, "cancelled");
    expect(cancelled).toMatchObject({ status: "cancelled", soldCostCents: 4060, deliveredOn: businessDay() });
    expect(periodTotals(await listSales(shop), "2000-01-01", "2999-12-31").salesCount).toBe(0);
    await expect(changeStatus(shop, cancelled, "cancelled")).rejects.toThrow();
  });
  it("recusa pular etapas", async () => {
    await expect(changeStatus(shop, await create(shop), "delivered")).rejects.toThrow(/Não dá para ir/);
  });
});

describe("isolamento e permissão", () => {
  it("um negócio não vê nem altera o do outro, e cada um tem a própria numeração", async () => {
    const mine = await readyToDeliver(shop);
    const other = await createContext("Loja B");
    expect([await listSales(other), await getSale(other, mine.id), await costOf(other, dragapult)]).toEqual([
      [],
      null,
      500,
    ]);
    await expect(editSale(other, mine, content())).rejects.toThrow(/não existe/);
    await expect(changeStatus(other, mine, "cancelled")).rejects.toThrow(/não existe/);

    expect((await create(other, { customer: "Bia" })).id).toBe(1);
    await setCardCost(other, dragapult, 1);
    await setCardCost(other, dragapult, null);
    expect(await getSale(shop, 1)).toEqual(mine);
    expect(await costOf(shop, dragapult)).toBe(1850);
  });
  it("a mesma chave de criação em outro negócio não alcança a venda alheia", async () => {
    const key = randomUUID();
    await createSale(shop, key, content({ customer: "Ana" }));
    const other = await createContext("Loja B");
    await createSale(other, key, content({ customer: "Bia" }));
    expect((await getSale(shop, 1))?.customer).toBe("Ana");
  });
  it("quem só lê não grava nada", async () => {
    const sale = await create(shop);
    const reader = { ...shop, role: "member" } as BusinessContext;
    await expect(create(reader)).rejects.toThrow(/só de leitura/);
    await expect(editSale(reader, sale, content())).rejects.toThrow(/só de leitura/);
    await expect(changeStatus(reader, sale, "cancelled")).rejects.toThrow(/só de leitura/);
    await expect(setCardCost(reader, dreepy, 1)).rejects.toThrow(/só de leitura/);
    expect(await getSale(reader, 1)).toEqual(sale);
  });
});

describe("regras do próprio banco", () => {
  const sale = (changes: object = {}) => ({
    businessId: shop.businessId,
    number: 1,
    creationKey: randomUUID(),
    deckName: "X",
    quotedOn: dayToDate("2026-12-01"),
    priceCents: 1,
    listText: "",
    ...changes,
  });
  const line = (changes: object = {}) => ({
    businessId: shop.businessId,
    saleNumber: 1,
    position: 1,
    originalLine: "x",
    quantity: 1,
    ...changes,
  });

  it("recusa valor negativo, situação inventada e entrega sem data", async () => {
    await expect(
      db.cardCost.create({ data: { businessId: shop.businessId, cardId: dreepy, unitCostCents: -1 } }),
    ).rejects.toThrow();
    for (const wrong of [
      { priceCents: -1 },
      { status: "outra" },
      { status: "delivered" },
      { status: "quote", deliveredOn: dayToDate("2026-12-01") },
    ]) {
      await expect(db.sale.create({ data: sale(wrong) }), JSON.stringify(wrong)).rejects.toThrow();
    }
    await db.sale.create({ data: sale() });
  });
  it("recusa linha incoerente ou congelada pela metade", async () => {
    await db.sale.create({ data: sale() });
    for (const wrong of [
      { cardId: dreepy, quantity: 0 },
      { chosen: true },
      { cardId: dreepy, unitCostCents: 90 },
      { cardName: "X", setCode: "X", cardNumber: "1", unitCostCents: 1 },
    ]) {
      await expect(db.saleCard.create({ data: line(wrong) }), JSON.stringify(wrong)).rejects.toThrow();
    }
    await db.saleCard.create({ data: line({ quantity: 0 }) });
  });
  it("recusa linha ligada à venda de outro negócio e venda apagada com linhas", async () => {
    await create(shop);
    const other = await createContext("Loja B");
    await expect(db.saleCard.create({ data: line({ businessId: other.businessId, position: 99 }) })).rejects.toThrow();
    await expect(
      db.sale.delete({ where: { businessId_number: { businessId: shop.businessId, number: 1 } } }),
    ).rejects.toThrow();
  });
});

describe("vendas recentes e antigas", () => {
  const today = "2027-01-15";
  const since = recentSince(today);

  it("toda venda cai em uma parte só, e a aberta nunca é antiga", async () => {
    const other = await createContext("Loja B");
    const cases = [
      { status: "quote", quotedOn: "2025-01-01", deliveredOn: null },
      { status: "delivered", quotedOn: "2026-07-20", deliveredOn: "2026-08-01" },
      { status: "delivered", quotedOn: "2026-07-20", deliveredOn: "2026-07-31" },
      // Cancelada sem entrega vale pelo dia do orçamento.
      { status: "cancelled", quotedOn: "2026-08-01", deliveredOn: null },
      { status: "cancelled", quotedOn: "2026-07-31", deliveredOn: null },
      { status: "cancelled", quotedOn: "2026-07-01", deliveredOn: "2026-08-02" },
    ];
    for (const shopOf of [shop, other]) {
      for (const { status, quotedOn, deliveredOn } of cases) {
        const { id } = await create(shopOf);
        await db.sale.update({
          where: { businessId_number: { businessId: shopOf.businessId, number: id } },
          data: { status, quotedOn: dayToDate(quotedOn), deliveredOn: deliveredOn && dayToDate(deliveredOn) },
        });
      }
    }
    const [all, recent, older] = await Promise.all([
      listSales(shop),
      listRecentSales(shop, since),
      listOlderSales(shop, since),
    ]);
    expect(recent.map(({ id }) => id)).toEqual([1, 2, 4, 6]);
    expect(older.map(({ id }) => id)).toEqual([3, 5]);
    // A regra da tela e a do banco precisam separar do mesmo jeito.
    expect(all.filter((sale) => isOlder(sale, today)).map(({ id }) => id)).toEqual([3, 5]);
    expect(await countOlderSales(shop, since)).toEqual({ total: 2, active: 1, delivered: 1 });
  });
});
