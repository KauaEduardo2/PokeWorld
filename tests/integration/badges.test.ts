import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BadgeId } from "@/modules/badges/domain/badge";
import { takeCelebrationAction } from "@/modules/badges/server/actions";
import { awardBadges, listAwards, readProgress, takeCelebration } from "@/modules/badges/server/badges";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import { registerPurchaseAction } from "@/modules/purchases/server/actions";
import { registerPurchase, undoPurchase } from "@/modules/purchases/server/purchases";
import { changeStatusAction, editSaleAction } from "@/modules/sales/server/actions";
import { setPick } from "@/modules/sales/server/picking";
import { changeStatus, createSale, getSale } from "@/modules/sales/server/sales";
import { changeStock } from "@/modules/stock/server/stock";
import { changeStockAction } from "@/modules/stock/server/actions";
import { businessDay } from "@/shared/date";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";

const session = vi.hoisted(() => ({ current: { status: "signed-out" } as unknown }));
vi.mock("@/modules/identity/server/context", async (original) => ({
  ...(await original<typeof import("@/modules/identity/server/context")>()),
  getBusinessContext: async () => session.current,
}));
const signIn = (business: BusinessContext) => void (session.current = { status: "ready", business });

const dreepy = "sv06-128";
const owned = async (context: BusinessContext): Promise<BadgeId[]> => (await listAwards(context)).map(({ id }) => id).toSorted();
const purchase = () => ({ key: randomUUID(), shippingCents: 0, cards: [{ cardId: dreepy, quantity: 1, unitCostCents: 100 }] });

/** Uma venda em montagem que pede duas cópias, com `picked` já separadas. */
async function assembling(context: BusinessContext, picked = 0) {
  const quote = await createSale(context, randomUUID(), { deckName: "Dreepy", customer: null, dueOn: null, priceCents: 1000, notes: "", list: { text: "2 Dreepy TWM 128", choices: {} } });
  const sale = await changeStatus(context, quote, "assembling");
  if (picked > 0) await setPick(context, { saleId: sale.id, cardId: dreepy, from: 0, to: picked });
  return sale;
}
const readyToDeliver = async (context: BusinessContext) => changeStatus(context, await assembling(context), "done", { missing: 2 });

let shop: BusinessContext;
beforeEach(async () => {
  vi.restoreAllMocks();
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
  signIn(shop);
});

describe("ganhar", () => {
  it("a entrega dá a Primeira Jornada, avisa na resposta e guarda o dia", async () => {
    const result = await changeStatusAction(await readyToDeliver(shop), "delivered");
    expect(result).toMatchObject({ ok: true, earned: true, value: { status: "delivered" } });
    expect(await listAwards(shop)).toEqual([{ id: "journey", earnedOn: businessDay() }]);
    // A segunda entrega não dá nada novo.
    expect(await changeStatusAction(await readyToDeliver(shop), "delivered")).not.toHaveProperty("earned");
  });
  it("a Oficina sai na conclusão com tudo separado e continua depois da entrega, que apaga as marcações", async () => {
    await changeStatusAction(await assembling(shop, 1), "done", { missing: 1 });
    expect(await owned(shop)).toEqual([]);
    const done = await changeStatusAction(await assembling(shop, 2), "done");
    expect(done).toMatchObject({ ok: true, earned: true });
    if (done.ok) await changeStatusAction(done.value, "delivered");
    expect(await db.salePick.count({ where: { saleNumber: 2 } })).toBe(0);
    expect(await owned(shop)).toEqual(["journey", "workshop"]);
  });
  it("tirar da lista de um deck concluído a carta que faltava completa a Oficina", async () => {
    const done = await changeStatus(shop, await assembling(shop, 1), "done", { missing: 1 });
    expect(await awardBadges(shop)).toBe(false);
    const edited = await editSaleAction(done, { deckName: "Dreepy", customer: "", dueOn: null, priceCents: 1000, notes: "", list: { text: "1 Dreepy TWM 128", choices: {} } });
    expect(edited).toMatchObject({ ok: true, earned: true });
    expect(await owned(shop)).toEqual(["workshop"]);
  });
  it("compra desfeita não conta; a décima válida conta", async () => {
    for (let count = 0; count < 9; count++) await registerPurchase(shop, purchase());
    await undoPurchase(shop, 9);
    await registerPurchaseAction(purchase());
    expect([await owned(shop), (await readProgress(shop)).buyer]).toEqual([[], 9]);
    expect(await registerPurchaseAction(purchase())).toMatchObject({ ok: true, earned: true });
    expect(await owned(shop)).toEqual(["buyer"]);
  });
  it("a 500ª carta dá a Coleção, e tirar cartas depois não a toma", async () => {
    const change = (delta: number) => changeStockAction({ key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta }] });
    expect(await change(499)).not.toHaveProperty("earned");
    expect(await change(1)).toMatchObject({ earned: true });
    await change(-500);
    expect([await owned(shop), (await readProgress(shop)).collection]).toEqual([["collection"], 0]);
  });
  it("cancelar também confere: as cartas que voltam ao estoque completam a Coleção", async () => {
    await changeStock(shop, { key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta: 500 }] });
    const delivered = await changeStatus(shop, await readyToDeliver(shop), "delivered", { moveStock: true });
    await awardBadges(shop);
    expect(await owned(shop)).toEqual(["journey"]); // no estoque, 498
    expect(await changeStatusAction(delivered, "cancelled", { moveStock: true })).toMatchObject({ ok: true, earned: true });
    expect(await owned(shop)).toEqual(["collection", "journey"]);
  });
  it("cancelar a venda mantém a insígnia e só diminui o progresso das outras", async () => {
    const delivered = await changeStatusAction(await readyToDeliver(shop), "delivered");
    expect((await readProgress(shop)).champion).toBe(1);
    if (delivered.ok) await changeStatusAction(delivered.value, "cancelled");
    expect([await owned(shop), (await readProgress(shop)).champion]).toEqual([["journey"], 0]);
  });
});

describe("falha", () => {
  it("erro ao conferir insígnias não impede a entrega, e a insígnia sai na próxima abertura", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const sale = await readyToDeliver(shop);
    vi.spyOn(db.badgeAward, "findMany").mockRejectedValueOnce(new Error("banco fora"));
    const result = await changeStatusAction(sale, "delivered");
    expect(result).toMatchObject({ ok: true, value: { status: "delivered" } });
    expect(result).not.toHaveProperty("earned");
    expect(log).toHaveBeenCalledOnce();
    expect([(await getSale(shop, sale.id))?.status, await owned(shop)]).toEqual(["delivered", []]);
    expect(await takeCelebration(shop)).toEqual({ fresh: ["journey"], owned: ["journey"] });
  });
  it("ação recusada não confere nem dá nada", async () => {
    const quote = await assembling(shop);
    expect(await changeStatusAction(quote, "delivered")).toMatchObject({ ok: false });
    expect(await owned(shop)).toEqual([]);
  });
});

describe("uma vez só", () => {
  it("conferências ao mesmo tempo gravam uma, e só uma delas diz que é nova", async () => {
    await changeStatus(shop, await readyToDeliver(shop), "delivered");
    const results = await Promise.all(Array.from({ length: 4 }, () => awardBadges(shop)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await db.badgeAward.count()).toBe(1);
  });
  it("dois aparelhos pedindo juntos: só um comemora, e depois ninguém", async () => {
    await changeStatus(shop, await readyToDeliver(shop), "delivered");
    const taken = await Promise.all(Array.from({ length: 4 }, () => takeCelebrationAction()));
    expect(taken.filter((result) => result.ok && result.value.fresh.length > 0)).toHaveLength(1);
    expect(await takeCelebration(shop)).toEqual({ fresh: [], owned: [] });
  });
  it("várias de uma vez vêm em uma comemoração só, com as antigas no estojo", async () => {
    await changeStatus(shop, await readyToDeliver(shop), "delivered");
    await takeCelebration(shop);
    await changeStatus(shop, await assembling(shop, 2), "done");
    for (let count = 0; count < 10; count++) await registerPurchase(shop, purchase());
    const { fresh, owned: all } = await takeCelebration(shop);
    expect([fresh.toSorted(), all.toSorted()]).toEqual([["buyer", "workshop"], ["buyer", "journey", "workshop"]]);
  });
});

describe("quem pode", () => {
  it("um negócio não ganha, vê nem comemora pelo outro", async () => {
    const other = await createContext("Loja B");
    await changeStatus(shop, await readyToDeliver(shop), "delivered");
    await awardBadges(shop);
    expect(await takeCelebration(other)).toEqual({ fresh: [], owned: [] });
    expect([await owned(other), (await readProgress(other)).champion]).toEqual([[], 0]);
    expect((await takeCelebration(shop)).fresh).toEqual(["journey"]);
  });
  it("sem sessão nada acontece, e papel de leitura não gasta a comemoração", async () => {
    await changeStatus(shop, await readyToDeliver(shop), "delivered");
    session.current = { status: "signed-out" };
    expect(await takeCelebrationAction()).toMatchObject({ ok: false });
    expect(await owned(shop)).toEqual([]);
    await awardBadges(shop);
    signIn({ ...shop, role: "member" });
    expect(await takeCelebrationAction()).toMatchObject({ ok: false });
    expect((await takeCelebration(shop)).fresh).toEqual(["journey"]);
  });
});
