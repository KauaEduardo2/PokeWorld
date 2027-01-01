import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { setCardCost } from "@/modules/catalog/server/costs";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import { listPurchases, registerPurchase, undoPurchase } from "@/modules/purchases/server/purchases";
import { getSale } from "@/modules/sales/server/read-sales";
import { changeStatus, createSale } from "@/modules/sales/server/sales";
import { MAX_MOVES, MAX_STOCK } from "@/modules/stock/domain/stock";
import { changeStock, listMovements, stockOf } from "@/modules/stock/server/stock";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";

const dragapult = "sv06-130";
const dreepy = "sv06-128";
type Line = [cardId: string, quantity: number, unitCostCents: number];
const purchase = (lines: Line[], changes: object = {}) => ({
  key: randomUUID(),
  shippingCents: 0,
  cards: lines.map(([cardId, quantity, unitCostCents]) => ({ cardId, quantity, unitCostCents })),
  ...changes,
});
const costs = async ({ businessId }: BusinessContext) =>
  Object.fromEntries(
    (await db.cardCost.findMany({ where: { businessId } })).map(({ cardId, unitCostCents }) => [cardId, unitCostCents]),
  );
const quantities = (context: BusinessContext) => stockOf(context, [dreepy, dragapult]);

let shop: BusinessContext;
beforeEach(async () => {
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
});

describe("registrar", () => {
  it("soma ao estoque, troca o custo e guarda a compra", async () => {
    await setCardCost(shop, dreepy, 80);
    await changeStock(shop, { key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta: 1 }] });
    const result = await registerPurchase(
      shop,
      purchase(
        [
          [dreepy, 3, 120],
          [dragapult, 2, 950],
        ],
        { shippingCents: 1_500 },
      ),
    );
    expect(result.number).toBe(1);
    expect(await quantities(shop)).toEqual({ [dreepy]: 4, [dragapult]: 2 });
    expect(await costs(shop)).toEqual({ [dreepy]: 120, [dragapult]: 950 });
    const { items, undoable } = await listPurchases(shop);
    expect(undoable).toBe(1);
    expect(items).toMatchObject([
      {
        number: 1,
        shippingCents: 1_500,
        undone: false,
        cards: [{ cardId: dragapult, quantity: 2, unitCostCents: 950, name: "Dragapult ex" }, { cardId: dreepy }],
      },
    ]);
    expect(await db.purchaseCard.findMany({ orderBy: { cardId: "asc" }, select: { previousCostCents: true } })).toEqual(
      [{ previousCostCents: 80 }, { previousCostCents: null }],
    );
    expect((await listMovements(shop, { cardId: dreepy })).items[0]).toMatchObject({
      delta: 3,
      balanceAfter: 4,
      reason: "purchase",
      purchaseNumber: 1,
      saleNumber: null,
    });
  });
  it("o mesmo envio repetido, até ao mesmo tempo, registra uma vez só", async () => {
    const input = purchase([[dreepy, 3, 120]]);
    const [first, second] = await Promise.all([registerPurchase(shop, input), registerPurchase(shop, input)]);
    expect(second).toEqual(first);
    expect([await db.purchase.count(), await quantities(shop)]).toEqual([1, { [dreepy]: 3 }]);
  });
  it("a mesma chave com outro conteúdo, ou já desfeita, é recusada com o número da compra", async () => {
    const input = purchase([[dreepy, 3, 120]]);
    await registerPurchase(shop, input);
    for (const changes of [
      purchase([[dreepy, 4, 120]]),
      purchase([[dreepy, 3, 121]]),
      purchase([[dreepy, 3, 120]], { shippingCents: 1 }),
      purchase([
        [dreepy, 3, 120],
        [dragapult, 1, 1],
      ]),
    ]) {
      await expect(registerPurchase(shop, { ...changes, key: input.key })).rejects.toThrow(
        /já foi registrada, com o número 1/,
      );
    }
    await undoPurchase(shop, 1);
    await expect(registerPurchase(shop, input)).rejects.toThrow(/já foi registrada/);
    expect(await quantities(shop)).toEqual({ [dreepy]: 0 });
  });
  it("se uma carta falha, nada fica pela metade", async () => {
    await changeStock(shop, { key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta: MAX_STOCK }] });
    await expect(
      registerPurchase(
        shop,
        purchase([
          [dragapult, 1, 900],
          [dreepy, 1, 100],
        ]),
      ),
    ).rejects.toThrow(/limite/);
    await expect(
      registerPurchase(
        shop,
        purchase([
          [dragapult, 1, 900],
          ["nao-existe", 1, 100],
        ]),
      ),
    ).rejects.toThrow(/catálogo/);
    expect([
      await db.purchase.count(),
      await db.purchaseCard.count(),
      await costs(shop),
      await quantities(shop),
    ]).toEqual([0, 0, {}, { [dreepy]: MAX_STOCK }]);
  });
  it("compras simultâneas recebem números diferentes", async () => {
    await Promise.all(Array.from({ length: 4 }, () => registerPurchase(shop, purchase([[dreepy, 1, 100]]))));
    expect((await listPurchases(shop)).items.map(({ number }) => number)).toEqual([4, 3, 2, 1]);
    expect(await quantities(shop)).toEqual({ [dreepy]: 4 });
  });
  it("a maior compra aceita é gravada dentro do tempo da transação", async () => {
    const model = await db.card.findUniqueOrThrow({ where: { id: dreepy } });
    const cards = Array.from({ length: MAX_MOVES }, (_, index): Line => [`muitas-${index}`, 1, 100]);
    await db.card.createMany({ data: cards.map(([id]) => ({ ...model, id, number: id.slice(0, 16) })) });
    const start = performance.now();
    await registerPurchase(shop, purchase(cards));
    expect(performance.now() - start).toBeLessThan(2_000);
    expect(await db.purchaseCard.count()).toBe(MAX_MOVES);
  });
  it("venda entregue não muda de custo; a que está em aberto usa o novo", async () => {
    const open = (deckName: string) =>
      createSale(shop, randomUUID(), {
        deckName,
        customer: null,
        dueOn: null,
        priceCents: 10_000,
        notes: "",
        list: { text: "2 Dragapult ex TWM 130", choices: {} },
      });
    const deliver = async (sale: Awaited<ReturnType<typeof open>>) =>
      changeStatus(
        shop,
        await changeStatus(shop, await changeStatus(shop, sale, "assembling"), "done", { missing: 2 }),
        "delivered",
      );
    const delivered = await deliver(await open("Antes"));
    const waiting = await open("Depois");
    expect(delivered.soldCostCents).toBe(1_000);
    await registerPurchase(shop, purchase([[dragapult, 2, 1_200]]));
    expect((await getSale(shop, delivered.id))!.soldCostCents).toBe(1_000);
    expect((await deliver(waiting)).soldCostCents).toBe(2_400);
    await undoPurchase(shop, 1);
    expect((await getSale(shop, waiting.id))!.soldCostCents).toBe(2_400);
  });
});

describe("desfazer", () => {
  it("volta o estoque e o custo, inclusive ao padrão, e a compra continua no histórico", async () => {
    await setCardCost(shop, dreepy, 80);
    await registerPurchase(
      shop,
      purchase([
        [dreepy, 3, 120],
        [dragapult, 2, 950],
      ]),
    );
    const result = await undoPurchase(shop, 1);
    expect(result.keptCosts).toBe(0);
    expect(result.costs).toEqual(
      expect.arrayContaining([
        { cardId: dreepy, costCents: 80 },
        { cardId: dragapult, costCents: null },
      ]),
    );
    expect([await costs(shop), await quantities(shop)]).toEqual([{ [dreepy]: 80 }, { [dreepy]: 0, [dragapult]: 0 }]);
    expect(await listPurchases(shop)).toMatchObject({ items: [{ number: 1, undone: true }], undoable: null });
    expect((await listMovements(shop, { cardId: dreepy })).items[0]).toMatchObject({
      delta: -3,
      reason: "purchase_undo",
      purchaseNumber: 1,
    });
  });
  it("dois cliques desfazem uma vez só", async () => {
    await registerPurchase(shop, purchase([[dreepy, 3, 120]]));
    await Promise.all([undoPurchase(shop, 1), undoPurchase(shop, 1)]);
    expect(await quantities(shop)).toEqual({ [dreepy]: 0 });
    expect(await db.stockMovement.count()).toBe(2);
  });
  it("custo digitado depois da compra é mantido", async () => {
    await registerPurchase(
      shop,
      purchase([
        [dreepy, 1, 120],
        [dragapult, 1, 900],
      ]),
    );
    await setCardCost(shop, dreepy, 300);
    expect((await undoPurchase(shop, 1)).keptCosts).toBe(1);
    expect((await undoPurchase(shop, 1)).keptCosts, "repetir conta o mesmo").toBe(1);
    expect(await costs(shop)).toEqual({ [dreepy]: 300 });
  });
  it("vai da mais recente para trás, e cada custo volta ao de antes", async () => {
    await setCardCost(shop, dreepy, 80);
    // O mesmo preço nas duas: desfeitas fora de ordem, o custo certo se perderia.
    await registerPurchase(shop, purchase([[dreepy, 1, 120]]));
    await registerPurchase(shop, purchase([[dreepy, 1, 120]]));
    await expect(undoPurchase(shop, 1)).rejects.toThrow(/mais nova/);
    await undoPurchase(shop, 2);
    expect(await costs(shop)).toEqual({ [dreepy]: 120 });
    await undoPurchase(shop, 1);
    expect(await costs(shop)).toEqual({ [dreepy]: 80 });
  });
  it("cartas que já saíram do estoque impedem, sem mudar nada", async () => {
    await registerPurchase(
      shop,
      purchase([
        [dreepy, 3, 120],
        [dragapult, 1, 900],
      ]),
    );
    await changeStock(shop, { key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta: -1 }] });
    await expect(undoPurchase(shop, 1)).rejects.toThrow(/trouxe 3 de Dreepy, e o estoque só tem 2/);
    expect([await costs(shop), await quantities(shop)]).toEqual([
      { [dreepy]: 120, [dragapult]: 900 },
      { [dreepy]: 2, [dragapult]: 1 },
    ]);
  });
});

describe("histórico e isolamento", () => {
  it("vem em partes, da mais nova para a mais antiga", async () => {
    for (let count = 0; count < 3; count += 1) await registerPurchase(shop, purchase([[dreepy, 1, 100]]));
    const first = await listPurchases(shop, { limit: 2 });
    expect([first.items.map(({ number }) => number), first.nextCursor]).toEqual([[3, 2], 2]);
    const second = await listPurchases(shop, { limit: 2, before: first.nextCursor! });
    expect([second.items.map(({ number }) => number), second.nextCursor, second.undoable]).toEqual([[1], null, 3]);
  });
  it("um negócio não vê nem desfaz a compra do outro", async () => {
    const other = await createContext("Loja B");
    const input = purchase([[dreepy, 3, 120]]);
    await registerPurchase(shop, input);
    expect(await listPurchases(other)).toEqual({ items: [], nextCursor: null, undoable: null });
    await expect(undoPurchase(other, 1)).rejects.toThrow(/não existe/);
    // A mesma chave em outro negócio é outra compra, também com o número 1.
    expect(
      (await registerPurchase(other, { ...input, cards: [{ cardId: dreepy, quantity: 1, unitCostCents: 5 }] })).number,
    ).toBe(1);
    expect([await quantities(shop), await costs(shop)]).toEqual([{ [dreepy]: 3 }, { [dreepy]: 120 }]);
    expect([await quantities(other), await costs(other)]).toEqual([{ [dreepy]: 1 }, { [dreepy]: 5 }]);
  });
  it("o banco recusa movimento de compra sem número, no sentido errado ou misturado com venda", async () => {
    await registerPurchase(shop, purchase([[dreepy, 3, 120]]));
    const base = { businessId: shop.businessId, cardId: dreepy };
    const move = (data: object) =>
      db.stockMovement.create({
        data: {
          ...base,
          operationKey: randomUUID(),
          delta: 1,
          balanceAfter: 4,
          reason: "purchase",
          purchaseNumber: 1,
          ...data,
        },
      });
    for (const wrong of [
      { purchaseNumber: null },
      { delta: -1, balanceAfter: 2 },
      { reason: "purchase_undo" },
      { reason: "manual" },
      { purchaseNumber: 99 },
    ]) {
      await expect(move(wrong), JSON.stringify(wrong)).rejects.toThrow();
    }
    await expect(db.purchaseCard.updateMany({ data: { quantity: 0 } })).rejects.toThrow();
    await expect(db.purchaseCard.updateMany({ data: { unitCostCents: -1 } })).rejects.toThrow();
    await expect(db.purchase.updateMany({ data: { shippingCents: -1 } })).rejects.toThrow();
    await move({}); // sem nada errado, passa
  });
});
