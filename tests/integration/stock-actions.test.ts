import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveCatalog } from "@/modules/catalog/server/sync";
import type { BusinessContext } from "@/modules/identity/server/context";
import {
  changeStockAction,
  listMovementsAction,
  stockOfAction,
  takenBySaleAction,
} from "@/modules/stock/server/actions";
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
type Change = Parameters<typeof changeStockAction>[0];
const change = (changes: object = {}) =>
  ({ key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta: 1 }], ...changes }) as Change;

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
        changeStockAction(change()),
        listMovementsAction({}),
        stockOfAction([dreepy]),
        takenBySaleAction(1),
      ]);
      expect(results.map((result) => result.ok)).toEqual([false, false, false, false]);
    }
    expect(await db.stockMovement.count()).toBe(0);
  });
  it("papel de leitura consulta, mas não grava", async () => {
    signIn({ ...shop, role: "member" });
    expect(await changeStockAction(change())).toMatchObject({
      ok: false,
      error: expect.stringMatching(/só de leitura/),
    });
    expect(await listMovementsAction({})).toMatchObject({ ok: true });
  });
  it("pedir a carta ou a venda de outro negócio devolve vazio", async () => {
    signIn(shop);
    expect(await changeStockAction(change())).toMatchObject({ ok: true });
    signIn(await createContext("Loja B"));
    expect(await listMovementsAction({ cardId: dreepy })).toMatchObject({ value: { items: [] } });
    expect(await stockOfAction([dreepy])).toEqual({ ok: true, value: {} });
  });
});

describe("o que é aceito", () => {
  it("recusa entrada inválida sem gravar nem revelar o erro interno", async () => {
    signIn(shop);
    const generic = { ok: false, error: "Não foi possível salvar. Tente de novo." };
    const many = Array.from({ length: 501 }, (_, index) => ({ cardId: `x${index}`, delta: 1 }));
    for (const wrong of [
      { moves: many },
      { moves: [change().moves[0], change().moves[0]] },
      { reason: "sale" },
      { reason: "sale_return" },
      { expected: 1 },
      { key: "1" },
      { moves: [{ cardId: "x".repeat(65), delta: 1 }] },
      { moves: [{ cardId: { contains: "" }, delta: 1 }] },
    ]) {
      expect(await changeStockAction(change(wrong)), JSON.stringify(wrong).slice(0, 80)).toEqual(generic);
    }
    for (const before of ["-1", "1 OR 1=1", "9".repeat(19)])
      expect(await listMovementsAction({ before })).toEqual(generic);
    for (const sale of [0, 1.5, 2 ** 40]) expect(await takenBySaleAction(sale)).toEqual(generic);
    expect(await db.stockMovement.count()).toBe(0);
  });
  it("a mesma chave com outro conteúdo é recusada, e não ignorada em silêncio", async () => {
    signIn(shop);
    const first = change();
    expect(await changeStockAction(first)).toMatchObject({ ok: true });
    expect(await changeStockAction(first)).toMatchObject({
      ok: true,
      value: { balances: [{ cardId: dreepy, quantity: 1 }] },
    });
    expect(await changeStockAction({ ...first, moves: [{ cardId: dreepy, delta: 5 }] })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/outra mudança/),
    });
    expect(await stockOfAction([dreepy])).toEqual({ ok: true, value: { [dreepy]: 1 } });
  });
});
