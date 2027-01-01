import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import { listPurchasesAction, registerPurchaseAction, undoPurchaseAction } from "@/modules/purchases/server/actions";
import { registerPurchase } from "@/modules/purchases/server/purchases";
import { stockOf } from "@/modules/stock/server/stock";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";

/** Quem está pedindo. As ações recebem dados do navegador: aqui eles vêm como um atacante os mandaria. */
const session = vi.hoisted(() => ({ current: { status: "signed-out" } as unknown }));
vi.mock("@/modules/identity/server/context", async (original) => ({
  ...(await original<typeof import("@/modules/identity/server/context")>()),
  getBusinessContext: async () => session.current,
}));
const signIn = (business: BusinessContext) => void (session.current = { status: "ready", business });

const dreepy = "sv06-128";
const purchase = () => ({
  key: randomUUID(),
  shippingCents: 0,
  cards: [{ cardId: dreepy, quantity: 1, unitCostCents: 100 }],
});

let shop: BusinessContext;
beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
});

describe("quem pode", () => {
  it("sem sessão ou fora do negócio, nada é lido nem gravado", async () => {
    for (const status of ["signed-out", "no-business"]) {
      session.current = { status };
      const results = await Promise.all([
        registerPurchaseAction(purchase()),
        undoPurchaseAction(1),
        listPurchasesAction({}),
      ]);
      expect(results.map((result) => result.ok)).toEqual([false, false, false]);
    }
    expect(await db.purchase.count()).toBe(0);
  });
  it("papel de leitura consulta, mas não registra nem desfaz", async () => {
    await registerPurchase(shop, purchase());
    signIn({ ...shop, role: "member" });
    const denied = { ok: false, error: expect.stringMatching(/só de leitura/) };
    expect(await registerPurchaseAction(purchase())).toMatchObject(denied);
    expect(await undoPurchaseAction(1)).toMatchObject(denied);
    expect(await listPurchasesAction({})).toMatchObject({ ok: true, value: { items: [{ number: 1, undone: false }] } });
  });
});

describe("o que é aceito", () => {
  it("recusa entrada inválida sem gravar nem revelar o erro interno", async () => {
    signIn(shop);
    const generic = { ok: false, error: "Não foi possível salvar. Tente de novo." };
    const line = { cardId: dreepy, quantity: 1, unitCostCents: 100 };
    for (const wrong of [
      { key: "1" },
      { cards: [] },
      { cards: [line, line] },
      { shippingCents: -1 },
      { shippingCents: 1.5 },
      { shippingCents: undefined },
      { cards: Array.from({ length: 501 }, (_, index) => ({ ...line, cardId: `x${index}` })) },
      ...[
        { quantity: 0 },
        { quantity: -3 },
        { quantity: 1.5 },
        { quantity: 10_000 },
        { unitCostCents: -1 },
        { unitCostCents: 0.5 },
        { unitCostCents: null },
        { unitCostCents: 100_000_000 },
        { cardId: { contains: "" } },
      ].map((change) => ({ cards: [{ ...line, ...change }] })),
    ]) {
      expect(
        await registerPurchaseAction({ ...purchase(), ...wrong } as never),
        JSON.stringify(wrong).slice(0, 80),
      ).toEqual(generic);
    }
    for (const number of [0, -1, 1.5, 2 ** 40, "1"]) expect(await undoPurchaseAction(number as never)).toEqual(generic);
    expect(await listPurchasesAction({ before: 0 })).toEqual(generic);
    expect([await db.purchase.count(), await db.stockMovement.count(), await db.cardCost.count()]).toEqual([0, 0, 0]);
  });
  it("o negócio vem da sessão, e não do pedido", async () => {
    const other = await createContext("Loja B");
    signIn(shop);
    expect(await registerPurchaseAction({ ...purchase(), businessId: other.businessId } as never)).toMatchObject({
      ok: true,
    });
    expect([await stockOf(shop, [dreepy]), await stockOf(other, [dreepy])]).toEqual([{ [dreepy]: 1 }, {}]);
  });
});
