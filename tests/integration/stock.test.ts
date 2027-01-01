import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { loadCatalog } from "@/modules/catalog/server/catalog";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import { changeStatus, createSale } from "@/modules/sales/server/sales";
import { MAX_STOCK } from "@/modules/stock/domain/stock";
import { changeStock, listMovements, listStock, stockOf, takenBySale } from "@/modules/stock/server/stock";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";

const dragapult = "sv06-130";
const dreepy = "sv06-128";
const change = (context: BusinessContext, cardId: string, delta: number, key = randomUUID()) =>
  changeStock(context, { key, reason: "manual", moves: [{ cardId, delta }] });
const quantities = async (context: BusinessContext) =>
  Object.fromEntries((await listStock(context)).map(({ cardId, quantity }) => [cardId, quantity]));

/** O histórico precisa explicar cada quantidade, sem sobra nem falta. */
async function expectHistoryToMatch() {
  const [stock, sums] = await Promise.all([
    db.cardStock.findMany(),
    db.stockMovement.groupBy({ by: ["businessId", "cardId"], _sum: { delta: true } }),
  ]);
  const sumOf = new Map(sums.map((row) => [`${row.businessId} ${row.cardId}`, row._sum.delta]));
  for (const row of stock) expect(sumOf.get(`${row.businessId} ${row.cardId}`)).toBe(row.quantity);
}

let shop: BusinessContext;
beforeEach(async () => {
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
});

describe("somar e tirar", () => {
  it("guarda a quantidade e cada mudança", async () => {
    expect(await change(shop, dreepy, 4)).toEqual([{ cardId: dreepy, quantity: 4 }]);
    await change(shop, dreepy, -1);
    expect(await quantities(shop)).toEqual({ [dreepy]: 3 });
    const { items } = await listMovements(shop);
    expect(items).toMatchObject([
      { delta: -1, balanceAfter: 3, reason: "manual", name: "Dreepy", setCode: "TWM" },
      { delta: 4, balanceAfter: 4 },
    ]);
    await expectHistoryToMatch();
  });
  it("carta que acaba sai da lista e guarda o histórico", async () => {
    await change(shop, dreepy, 2);
    await change(shop, dreepy, -2);
    expect(await listStock(shop)).toEqual([]);
    expect((await listMovements(shop, { cardId: dreepy })).items).toHaveLength(2);
  });
  it("várias cartas entram juntas", async () => {
    await changeStock(shop, {
      key: randomUUID(),
      reason: "list",
      moves: [
        { cardId: dreepy, delta: 4 },
        { cardId: dragapult, delta: 2 },
      ],
    });
    expect(await quantities(shop)).toEqual({ [dreepy]: 4, [dragapult]: 2 });
    await expectHistoryToMatch();
  });
  it("o mesmo envio repetido vale uma vez só", async () => {
    const key = randomUUID();
    const results = await Promise.all([change(shop, dreepy, 4, key), change(shop, dreepy, 4, key)]);
    expect(results).toEqual([[{ cardId: dreepy, quantity: 4 }], [{ cardId: dreepy, quantity: 4 }]]);
    expect(await db.stockMovement.count()).toBe(1);
  });
  it("mudanças simultâneas não se perdem", async () => {
    await Promise.all(Array.from({ length: 8 }, () => change(shop, dreepy, 1)));
    expect(await quantities(shop)).toEqual({ [dreepy]: 8 });
    await expectHistoryToMatch();
  });
  it("não tira mais do que há, nem passa do limite, e não deixa nada pela metade", async () => {
    await change(shop, dreepy, 1);
    await expect(
      changeStock(shop, {
        key: randomUUID(),
        reason: "manual",
        moves: [
          { cardId: dragapult, delta: 1 },
          { cardId: dreepy, delta: -2 },
        ],
      }),
    ).rejects.toThrow(/só há 1/);
    await expect(change(shop, dreepy, MAX_STOCK)).rejects.toThrow(/limite/);
    expect(await quantities(shop)).toEqual({ [dreepy]: 1 });
  });
  it("contagem digitada é recusada se a quantidade mudou em outra aba", async () => {
    await change(shop, dreepy, 5);
    const count = (delta: number, expected: number) =>
      changeStock(shop, { key: randomUUID(), reason: "count", moves: [{ cardId: dreepy, delta }], expected });
    expect(await count(2, 7)).toEqual([{ cardId: dreepy, quantity: 7 }]);
    await expect(count(-1, 4)).rejects.toThrow(/outra aba/);
    expect(await quantities(shop)).toEqual({ [dreepy]: 7 });
  });
  it("recusa carta que não existe", async () => {
    await expect(change(shop, "nao-existe", 1)).rejects.toThrow(/catálogo/);
    // O banco ignora maiúsculas; sem comparar aqui, a quantidade gravada seria trocada por 1.
    await change(shop, dreepy, 4);
    await expect(change(shop, dreepy.toUpperCase(), 1)).rejects.toThrow(/catálogo/);
    expect(await quantities(shop)).toEqual({ [dreepy]: 4 });
  });
});

describe("consulta", () => {
  it("o histórico vem em partes, do mais novo para o mais antigo", async () => {
    for (let delta = 1; delta <= 5; delta += 1) await change(shop, dreepy, delta);
    const first = await listMovements(shop, { limit: 2 });
    expect(first.items.map((item) => item.delta)).toEqual([5, 4]);
    const second = await listMovements(shop, { limit: 3, before: first.nextCursor! });
    expect(second.items.map((item) => item.delta)).toEqual([3, 2, 1]);
    expect(second.nextCursor).toBeNull();
  });
  it("carta que saiu de uso continua no catálogo de quem a tem", async () => {
    await change(shop, dreepy, 1);
    await db.card.update({ where: { id: dreepy }, data: { active: false } });
    const has = async (context: BusinessContext) =>
      (await loadCatalog(context)).cards.some((card) => card.id === dreepy);
    expect([await has(shop), await has(await createContext("Loja B"))]).toEqual([true, false]);
  });
});

describe("isolamento e permissão", () => {
  it("um negócio não vê nem altera o estoque do outro", async () => {
    const other = await createContext("Loja B");
    const key = randomUUID();
    await change(shop, dreepy, 4, key);
    expect([await listStock(other), (await listMovements(other)).items, await stockOf(other, [dreepy])]).toEqual([
      [],
      [],
      {},
    ]);
    await expect(change(other, dreepy, -1)).rejects.toThrow(/só há 0/);
    // A mesma chave em outro negócio é outra operação.
    await change(other, dreepy, 1, key);
    expect([await quantities(shop), await quantities(other)]).toEqual([{ [dreepy]: 4 }, { [dreepy]: 1 }]);
  });
  it("quem só lê não altera", async () => {
    await expect(change({ ...shop, role: "member" }, dreepy, 1)).rejects.toThrow(/só de leitura/);
  });
  it("o banco recusa quantidade negativa, movimento vazio e venda sem número", async () => {
    await change(shop, dreepy, 1);
    const base = { businessId: shop.businessId, cardId: dreepy, operationKey: randomUUID() };
    await expect(db.cardStock.updateMany({ data: { quantity: MAX_STOCK + 1 } })).rejects.toThrow();
    await expect(
      db.stockMovement.create({ data: { ...base, delta: 0, balanceAfter: 1, reason: "manual" } }),
    ).rejects.toThrow();
    await expect(
      db.stockMovement.create({ data: { ...base, delta: 5, balanceAfter: 1, reason: "manual" } }),
    ).rejects.toThrow();
    await expect(
      db.stockMovement.create({ data: { ...base, delta: -1, balanceAfter: 0, reason: "sale" } }),
    ).rejects.toThrow();
  });
});

describe("venda", () => {
  async function readyToDeliver() {
    const quote = await createSale(shop, randomUUID(), {
      deckName: "Dragapult ex",
      customer: null,
      dueOn: null,
      priceCents: 10000,
      notes: "",
      list: { text: "2 Dragapult ex TWM 130\n3 Dreepy TWM 128\n1 Dreepy TWM 128", choices: {} },
    });
    return changeStatus(shop, await changeStatus(shop, quote, "assembling"), "done", { missing: 6 });
  }

  it("a entrega baixa as cartas, até onde houver", async () => {
    await change(shop, dragapult, 5);
    await change(shop, dreepy, 3);
    await changeStatus(shop, await readyToDeliver(), "delivered", { moveStock: true });
    expect(await quantities(shop)).toEqual({ [dragapult]: 3 });
    const { items } = await listMovements(shop, { cardId: dreepy });
    expect(items[0]).toMatchObject({ delta: -3, balanceAfter: 0, reason: "sale", saleNumber: 1 });
    await expectHistoryToMatch();
  });
  it("sem pedir a baixa, ou sem ter nenhuma carta, o estoque não muda", async () => {
    await changeStatus(shop, await readyToDeliver(), "delivered", { moveStock: true });
    expect(await db.stockMovement.count()).toBe(0);
    await change(shop, dragapult, 5);
    const second = await readyToDeliver();
    await changeStatus(shop, second, "delivered");
    expect(await quantities(shop)).toEqual({ [dragapult]: 5 });
  });
  it("dois cliques na entrega baixam uma vez só", async () => {
    await change(shop, dragapult, 5);
    const done = await readyToDeliver();
    const results = await Promise.allSettled(
      [1, 2].map(() => changeStatus(shop, done, "delivered", { moveStock: true })),
    );
    expect(results.map((result) => result.status).toSorted()).toEqual(["fulfilled", "rejected"]);
    expect(await quantities(shop)).toEqual({ [dragapult]: 3 });
  });
  it("cancelar depois devolve só o que saiu, e só quando pedido", async () => {
    await change(shop, dragapult, 5);
    await change(shop, dreepy, 1);
    const first = await changeStatus(shop, await readyToDeliver(), "delivered", { moveStock: true });
    expect([await takenBySale(shop, first.id), await takenBySale(await createContext("Loja B"), first.id)]).toEqual([
      3, 0,
    ]);
    await changeStatus(shop, first, "cancelled", { moveStock: true });
    expect(await quantities(shop)).toEqual({ [dragapult]: 5, [dreepy]: 1 });
    const second = await changeStatus(shop, await readyToDeliver(), "delivered", { moveStock: true });
    await changeStatus(shop, second, "cancelled");
    expect(await quantities(shop)).toEqual({ [dragapult]: 3 });
    await expectHistoryToMatch();
  });
});
