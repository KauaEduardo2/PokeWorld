import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { badges } from "@/modules/badges/domain/badge";
import { takeCelebrationAction } from "@/modules/badges/server/actions";
import { takeCelebration } from "@/modules/badges/server/celebration";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import { chooseMascotAction } from "@/modules/mascot/server/actions";
import { chooseMascot, evolveMascot, readMascot, takeEvolution } from "@/modules/mascot/server/mascot";
import { changeStatusAction } from "@/modules/sales/server/actions";
import { getSale } from "@/modules/sales/server/read-sales";
import { businessDay, dayToDate } from "@/shared/date";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";
import { readyToDeliver } from "../support/sales";

const session = vi.hoisted(() => ({ current: { status: "signed-out" } as unknown }));
vi.mock("@/modules/identity/server/context", async (original) => ({
  ...(await original<typeof import("@/modules/identity/server/context")>()),
  getBusinessContext: async () => session.current,
}));
const signIn = (business: BusinessContext) => void (session.current = { status: "ready", business });

/** Entregas gravadas direto, com números altos para não cruzar com as vendas criadas pelo sistema. */
async function delivered({ businessId }: BusinessContext, count: number) {
  const today = dayToDate(businessDay());
  const from = 1000 + (await db.sale.count({ where: { businessId } }));
  await db.sale.createMany({
    data: Array.from({ length: count }, (_, index) => ({
      businessId,
      number: from + index,
      creationKey: randomUUID(),
      deckName: "Gible",
      status: "delivered",
      quotedOn: today,
      deliveredOn: today,
      priceCents: 1000,
      listText: "",
    })),
  });
}
const stagesOf = async ({ businessId }: BusinessContext) => {
  const row = await db.mascot.findUnique({ where: { businessId } });
  return row && [row.stage, row.celebratedStage];
};

let shop: BusinessContext;
beforeEach(async () => {
  vi.restoreAllMocks();
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
  signIn(shop);
});

describe("escolha", () => {
  it("começa na forma que as entregas já dão, sem comemorar", async () => {
    expect(await readMascot(shop)).toBeNull();
    await delivered(shop, 10);
    expect(await chooseMascotAction("gible")).toMatchObject({ ok: true });
    expect(await readMascot(shop)).toEqual({ id: "gible", stage: 2 });
    expect(await takeEvolution(shop)).toBeNull();
  });
  it("trocar mantém os estágios e não repete a comemoração", async () => {
    await chooseMascot(shop, "gible");
    await delivered(shop, 10);
    expect(await takeEvolution(shop)).toEqual({ id: "gible", from: 1, to: 2 });
    await chooseMascot(shop, "charmander");
    expect(await readMascot(shop)).toEqual({ id: "charmander", stage: 2 });
    expect([await takeEvolution(shop), await stagesOf(shop)]).toEqual([null, [2, 2]]);
  });
  it.each(["pikachu", "", "toString", 7, null])("recusa %j e não grava nada", async (pokemon) => {
    expect(await chooseMascotAction(pokemon as string)).toMatchObject({ ok: false });
    expect(await db.mascot.count()).toBe(0);
  });
  it("pedidos repetidos ao mesmo tempo deixam um parceiro só", async () => {
    const results = await Promise.all(Array.from({ length: 4 }, () => chooseMascotAction("riolu")));
    expect(results.every(({ ok }) => ok)).toBe(true);
    expect(await db.mascot.count()).toBe(1);
  });
});

describe("evolução", () => {
  it("a décima entrega avisa na resposta; a tela só muda depois da comemoração", async () => {
    await chooseMascot(shop, "gible");
    await db.badgeAward.create({ data: { businessId: shop.businessId, badge: "journey", celebratedAt: new Date() } });
    await delivered(shop, 8);
    expect(await changeStatusAction(await readyToDeliver(shop), "delivered")).not.toHaveProperty("earned");
    expect(await changeStatusAction(await readyToDeliver(shop), "delivered")).toMatchObject({ ok: true, earned: true });
    expect([await stagesOf(shop), await readMascot(shop)]).toEqual([[2, 1], { id: "gible", stage: 1 }]);
    expect(await takeCelebrationAction()).toMatchObject({
      ok: true,
      value: { fresh: [], evolution: { id: "gible", from: 1, to: 2 } },
    });
    expect(await readMascot(shop)).toEqual({ id: "gible", stage: 2 });
  });
  it("continua com o estojo completo", async () => {
    await chooseMascot(shop, "gible");
    await db.badgeAward.createMany({
      data: badges.map(({ id }) => ({ businessId: shop.businessId, badge: id, celebratedAt: new Date() })),
    });
    await delivered(shop, 29);
    await takeEvolution(shop);
    expect(await changeStatusAction(await readyToDeliver(shop), "delivered")).toMatchObject({ ok: true, earned: true });
    expect(await takeCelebration(shop)).toMatchObject({ fresh: [], evolution: { from: 2, to: 3 } });
  });
  it("insígnia e evolução saem juntas, e dois marcos viram uma evolução", async () => {
    await chooseMascot(shop, "riolu");
    await delivered(shop, 30);
    expect(await takeCelebration(shop)).toEqual({
      fresh: ["journey"],
      owned: ["journey"],
      evolution: { id: "riolu", from: 1, to: 3 },
    });
    expect(await takeCelebration(shop)).toEqual({ fresh: [], owned: [], evolution: null });
  });
  it("cancelar uma entrega não tira o estágio nem deixa comemorar de novo", async () => {
    await chooseMascot(shop, "gible");
    await delivered(shop, 9);
    const sale = await changeStatusAction(await readyToDeliver(shop), "delivered");
    await takeCelebration(shop);
    if (!sale.ok) throw new Error(sale.error);
    await changeStatusAction(sale.value, "cancelled");
    await changeStatusAction(await readyToDeliver(shop), "delivered");
    expect([await stagesOf(shop), await takeEvolution(shop)]).toEqual([[2, 2], null]);
  });
  it("sem parceiro, nada é gravado nem comemorado", async () => {
    await delivered(shop, 10);
    expect([await evolveMascot(shop), await takeEvolution(shop), await db.mascot.count()]).toEqual([false, null, 0]);
  });
  it("ao mesmo tempo: uma conferência avisa e uma tela comemora", async () => {
    await chooseMascot(shop, "gible");
    await delivered(shop, 10);
    const checks = await Promise.all(Array.from({ length: 4 }, () => evolveMascot(shop)));
    expect(checks.filter(Boolean)).toHaveLength(1);
    const taken = await Promise.all(Array.from({ length: 4 }, () => takeCelebrationAction()));
    expect(taken.filter((result) => result.ok && result.value.evolution)).toHaveLength(1);
  });
});

describe("falha", () => {
  it("erro ao conferir a evolução não impede a entrega nem a insígnia, e ela sai na próxima abertura", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await chooseMascot(shop, "gible");
    await delivered(shop, 9);
    const sale = await readyToDeliver(shop);
    vi.spyOn(db.mascot, "findUnique").mockRejectedValueOnce(new Error("banco fora"));
    expect(await changeStatusAction(sale, "delivered")).toMatchObject({
      ok: true,
      earned: true,
      value: { status: "delivered" },
    });
    expect(log).toHaveBeenCalledOnce();
    expect([(await getSale(shop, sale.id))?.status, await stagesOf(shop)]).toEqual(["delivered", [1, 1]]);
    expect(await takeCelebration(shop)).toMatchObject({ fresh: ["journey"], evolution: { from: 1, to: 2 } });
  });
  it("erro na evolução não perde a insígnia que acabou de ser marcada como vista", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await delivered(shop, 1);
    vi.spyOn(db.mascot, "findUnique").mockRejectedValueOnce(new Error("banco fora"));
    expect(await takeCelebrationAction()).toMatchObject({ ok: true, value: { fresh: ["journey"], evolution: null } });
  });
});

describe("quem pode", () => {
  it("um negócio não escolhe, vê nem evolui pelo outro", async () => {
    const other = await createContext("Loja B");
    await chooseMascot(shop, "gible");
    await delivered(shop, 10);
    expect([await readMascot(other), await takeEvolution(other)]).toEqual([null, null]);
    await chooseMascot(other, "riolu");
    expect([await readMascot(shop), await readMascot(other)]).toEqual([
      { id: "gible", stage: 1 },
      { id: "riolu", stage: 1 },
    ]);
    expect(await takeEvolution(shop)).toMatchObject({ id: "gible", to: 2 });
  });
  it("sem sessão ou só com leitura, não escolhe nem gasta a comemoração", async () => {
    await chooseMascot(shop, "gible");
    await delivered(shop, 10);
    await evolveMascot(shop);
    for (const current of [{ status: "signed-out" }, { status: "ready", business: { ...shop, role: "member" } }]) {
      session.current = current;
      expect(await chooseMascotAction("riolu")).toMatchObject({ ok: false });
      expect(await takeCelebrationAction()).toMatchObject({ ok: false });
    }
    expect([await stagesOf(shop), await readMascot(shop)]).toEqual([[2, 1], { id: "gible", stage: 1 }]);
  });
  it("o banco recusa estágio fora de 1 a 3 e comemorado acima do alcançado", async () => {
    const { businessId } = shop;
    for (const [stage, celebratedStage] of [
      [0, 0],
      [4, 1],
      [1, 2],
    ] as const) {
      await expect(
        db.mascot.create({ data: { businessId, pokemon: "gible", stage, celebratedStage } }),
      ).rejects.toThrow();
    }
  });
});
