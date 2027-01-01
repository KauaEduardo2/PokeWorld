import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveCatalog } from "@/modules/catalog/server/sync";
import { MAX_LIST_LENGTH } from "@/modules/decks/domain/deck";
import type { BusinessContext } from "@/modules/identity/server/context";
import type { SaleDetail } from "@/modules/sales/domain/sale";
import type { SaleContent } from "@/modules/sales/domain/sale-input";
import { setPickAction, swapPrintAction } from "@/modules/sales/server/actions";
import { listPicks, setPick } from "@/modules/sales/server/picking";
import { getSale } from "@/modules/sales/server/read-sales";
import { changeStatus, createSale, editSale, swapSalePrint } from "@/modules/sales/server/sales";
import { changeStock, stockOf } from "@/modules/stock/server/stock";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { createContext, resetTestDatabase } from "../support/database";

const session = vi.hoisted(() => ({ current: { status: "signed-out" } as unknown }));
vi.mock("@/modules/identity/server/context", async (original) => ({
  ...(await original<typeof import("@/modules/identity/server/context")>()),
  getBusinessContext: async () => session.current,
}));
const signIn = (business: BusinessContext) => void (session.current = { status: "ready", business });

const dragapult = "sv06-130";
const dragapultFull = "sv06-200";
const dreepy = "sv06-128";
// A Dreepy está em duas linhas: a lista pede 4.
const text = "2 Dragapult ex TWM 130\n3 Dreepy TWM 128\n1 Dreepy TWM 128";
const content = (list = text): SaleContent => ({
  deckName: "Dragapult ex",
  customer: null,
  dueOn: null,
  priceCents: 100,
  notes: "",
  list: { text: list, choices: {} },
});
async function assemble(context: BusinessContext, list = text) {
  return changeStatus(context, await createSale(context, randomUUID(), content(list)), "assembling");
}
const pick = (saleId: number, cardId: string, from: number, to: number) => ({ saleId, cardId, from, to });
const picked = async (context: BusinessContext) =>
  Object.fromEntries(
    (await listPicks(context)).map(({ saleId, cardId, quantity }) => [`${saleId} ${cardId}`, quantity]),
  );

let shop: BusinessContext;
let sale: SaleDetail;
beforeEach(async () => {
  await resetTestDatabase();
  await saveCatalog(testCatalog());
  shop = await createContext("Loja A");
  sale = await assemble(shop);
  session.current = { status: "signed-out" };
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("separar", () => {
  it("soma, tira e apaga, sem mexer na venda nem no estoque", async () => {
    await changeStock(shop, { key: randomUUID(), reason: "manual", moves: [{ cardId: dreepy, delta: 1 }] });
    // Além do estoque é permitido: a contagem dele pode estar errada.
    expect(await setPick(shop, pick(1, dreepy, 0, 4))).toBe(4);
    expect(await setPick(shop, pick(1, dreepy, 4, 3))).toBe(3);
    expect(await setPick(shop, pick(1, dragapult, 0, 1))).toBe(1);
    expect(await setPick(shop, pick(1, dragapult, 1, 0))).toBe(0);
    expect(await picked(shop)).toEqual({ [`1 ${dreepy}`]: 3 });
    expect([await getSale(shop, 1), await stockOf(shop, [dreepy]), await db.stockMovement.count()]).toEqual([
      sale,
      { [dreepy]: 1 },
      1,
    ]);
  });
  it("recusa mais do que a lista pede e carta que não está nela", async () => {
    await expect(setPick(shop, pick(1, dreepy, 0, 5))).rejects.toThrow(/agora pede 4/);
    await expect(setPick(shop, pick(1, "me01-131", 0, 1))).rejects.toThrow(/saiu da lista/);
    expect(await picked(shop)).toEqual({});
  });
  it("compara o código da carta letra por letra, embora o banco ignore maiúsculas", async () => {
    await expect(setPick(shop, pick(1, "SV06-128", 0, 4))).rejects.toThrow(/saiu da lista/);
    expect(await picked(shop)).toEqual({});
  });
  it("só vale em montagem", async () => {
    const quote = await createSale(shop, randomUUID(), content());
    await expect(setPick(shop, pick(quote.id, dreepy, 0, 1))).rejects.toThrow(/não está mais em montagem/);
    await changeStatus(shop, sale, "done", { missing: 6 });
    await expect(setPick(shop, pick(1, dreepy, 0, 1))).rejects.toThrow(/não está mais em montagem/);
    await expect(setPick(shop, pick(99, dreepy, 0, 1))).rejects.toThrow(/não existe/);
  });
});

describe("repetição e simultaneidade", () => {
  it("o mesmo envio repetido, até ao mesmo tempo, vale uma vez", async () => {
    expect(await Promise.all(Array.from({ length: 5 }, () => setPick(shop, pick(1, dreepy, 0, 1))))).toEqual([
      1, 1, 1, 1, 1,
    ]);
    expect(await picked(shop)).toEqual({ [`1 ${dreepy}`]: 1 });
  });
  it("outro aparelho mudou a carta: nada é gravado e volta o número atual", async () => {
    await setPick(shop, pick(1, dreepy, 0, 3));
    expect(await setPick(shop, pick(1, dreepy, 1, 2))).toBe(3);
    expect(await picked(shop)).toEqual({ [`1 ${dreepy}`]: 3 });
  });
  it("cartas diferentes ao mesmo tempo são todas gravadas", async () => {
    await Promise.all([setPick(shop, pick(1, dreepy, 0, 4)), setPick(shop, pick(1, dragapult, 0, 2))]);
    expect(await picked(shop)).toEqual({ [`1 ${dreepy}`]: 4, [`1 ${dragapult}`]: 2 });
  });
  it("separar não invalida a edição aberta em outra aba, nem o contrário", async () => {
    await setPick(shop, pick(1, dreepy, 0, 2));
    await editSale(shop, sale, { ...content(), customer: "Bia" });
    expect(await setPick(shop, pick(1, dreepy, 2, 3))).toBe(3);
  });
});

describe("a lista muda no meio", () => {
  it("mantém o que foi separado, e a sobra só pode diminuir", async () => {
    await setPick(shop, pick(1, dreepy, 0, 4));
    await setPick(shop, pick(1, dragapult, 0, 2));
    await editSale(shop, sale, content("2 Dreepy TWM 128\n4 Ultra Ball MEG 131"));
    expect(await picked(shop)).toEqual({ [`1 ${dreepy}`]: 4, [`1 ${dragapult}`]: 2 });
    await expect(setPick(shop, pick(1, dreepy, 4, 5))).rejects.toThrow(/agora pede 2/);
    expect(await setPick(shop, pick(1, dreepy, 4, 2))).toBe(2);
    expect(await setPick(shop, pick(1, dragapult, 2, 0))).toBe(0);
  });
});

describe("andamento", () => {
  it("concluir faltando carta exige dizer quantas faltam; voltar mantém o que foi separado", async () => {
    await setPick(shop, pick(1, dreepy, 0, 4));
    await expect(changeStatus(shop, sale, "done")).rejects.toThrow(/Faltam 2 cartas/);
    await expect(changeStatus(shop, sale, "done", { missing: 1 })).rejects.toThrow(/Faltam 2 cartas/);
    const done = await changeStatus(shop, sale, "done", { missing: 2 });
    const back = await changeStatus(shop, done, "assembling");
    expect(await picked(shop)).toEqual({ [`1 ${dreepy}`]: 4 });
    expect((await db.auditLog.findFirst({ orderBy: { id: "desc" } }))?.action).toBe("voltou para a montagem");
    await setPick(shop, pick(1, dragapult, 0, 2));
    await expect(changeStatus(shop, back, "done", { missing: 2 })).rejects.toThrow(/todas separadas/);
    expect(await changeStatus(shop, back, "done")).toMatchObject({ status: "done" });
  });
  it("linha sem carta definida conta como faltando", async () => {
    const pending = await assemble(shop, "1 Dreepy TWM 128\n2 Carta Estranha XYZ 12");
    await setPick(shop, pick(pending.id, dreepy, 0, 1));
    await expect(changeStatus(shop, pending, "done")).rejects.toThrow(/Faltam 2 cartas/);
  });
  it("a entrega e o cancelamento apagam só as marcações da própria venda", async () => {
    const [second, third] = [await assemble(shop), await assemble(shop)];
    for (const { id } of [sale, second, third]) await setPick(shop, pick(id, dreepy, 0, 1));
    await changeStatus(shop, await changeStatus(shop, sale, "done", { missing: 5 }), "delivered");
    await changeStatus(shop, second, "cancelled");
    expect(await picked(shop)).toEqual({ [`3 ${dreepy}`]: 1 });
  });
});

describe("troca de versão", () => {
  const swap = (quantity: number, changes: object = {}) => ({
    from: dragapult,
    to: dragapultFull,
    quantity,
    ...changes,
  });

  it("divide a linha, mantém o que foi separado e guarda o texto de acordo", async () => {
    await setPick(shop, pick(1, dragapult, 0, 1));
    const swapped = await swapSalePrint(shop, sale, swap(1));
    expect(swapped).toMatchObject({
      version: sale.version + 1,
      status: "assembling",
      list: {
        text: "1 Dragapult ex TWM 130\n1 Dragapult ex TWM 200\n3 Dreepy TWM 128\n1 Dreepy TWM 128",
        pendingLines: [],
        cards: [
          { cardId: dragapult, quantity: 1 },
          { cardId: dragapultFull, quantity: 1 },
          { cardId: dreepy, quantity: 4 },
        ],
      },
    });
    expect(await picked(shop)).toEqual({ [`1 ${dragapult}`]: 1 });
    // Salvar sem mudar a lista não pode refazê-la.
    expect((await editSale(shop, swapped, content(swapped.list.text))).list).toEqual(swapped.list);
  });
  it("a entrega baixa do estoque a versão trocada", async () => {
    await changeStock(shop, {
      key: randomUUID(),
      reason: "manual",
      moves: [
        { cardId: dragapult, delta: 2 },
        { cardId: dragapultFull, delta: 2 },
      ],
    });
    const swapped = await swapSalePrint(shop, sale, swap(1));
    await changeStatus(shop, await changeStatus(shop, swapped, "done", { missing: 6 }), "delivered", {
      moveStock: true,
    });
    expect(await stockOf(shop, [dragapult, dragapultFull])).toEqual({ [dragapult]: 1, [dragapultFull]: 1 });
  });
  it("recusa a troca que faria a lista passar do tamanho permitido", async () => {
    const long = await assemble(shop, `${text}\n${" ".repeat(MAX_LIST_LENGTH - text.length - 1)}`);
    await expect(swapSalePrint(shop, long, swap(1))).rejects.toThrow(/longa demais/);
    expect(await getSale(shop, long.id)).toEqual(long);
  });
  it("recusa outra carta, cópia já separada, versão antiga da venda e venda fora de montagem", async () => {
    await expect(swapSalePrint(shop, sale, swap(1, { to: dreepy }))).rejects.toThrow(/não serve/);
    await expect(swapSalePrint(shop, sale, swap(1, { from: dreepy }))).rejects.toThrow(/não serve/);
    await setPick(shop, pick(1, dragapult, 0, 1));
    await expect(swapSalePrint(shop, sale, swap(2))).rejects.toThrow(/tantas cópias/);
    await swapSalePrint(shop, sale, swap(1));
    await expect(swapSalePrint(shop, sale, swap(1))).rejects.toThrow(/outra aba/);
    const quote = await createSale(shop, randomUUID(), content());
    await expect(swapSalePrint(shop, quote, swap(1))).rejects.toThrow(/não está mais em montagem/);
  });
});

describe("isolamento e permissão", () => {
  it("um negócio não vê, não separa nem troca cartas na venda do outro", async () => {
    await setPick(shop, pick(1, dreepy, 0, 2));
    const other = await createContext("Loja B");
    expect(await listPicks(other)).toEqual([]);
    await expect(setPick(other, pick(1, dreepy, 2, 0))).rejects.toThrow(/não existe/);
    await expect(swapSalePrint(other, sale, { from: dragapult, to: dragapultFull, quantity: 1 })).rejects.toThrow(
      /não existe/,
    );
    // Com uma venda de mesmo número, cada um mexe só na própria.
    await assemble(other);
    await setPick(other, pick(1, dreepy, 0, 4));
    expect([await picked(shop), await picked(other)]).toEqual([{ [`1 ${dreepy}`]: 2 }, { [`1 ${dreepy}`]: 4 }]);
  });
  it("sem sessão, fora do negócio ou só com leitura, nada é gravado", async () => {
    const attempt = () =>
      Promise.all([
        setPickAction(pick(1, dreepy, 0, 1)),
        swapPrintAction({ id: 1, version: sale.version }, { from: dragapult, to: dragapultFull, quantity: 1 }),
      ]);
    for (const current of [
      { status: "signed-out" },
      { status: "no-business" },
      { status: "ready", business: { ...shop, role: "member" } },
    ]) {
      session.current = current;
      expect((await attempt()).map((result) => result.ok)).toEqual([false, false]);
    }
    expect([await picked(shop), await getSale(shop, 1)]).toEqual([{}, sale]);
    signIn(shop);
    expect((await attempt()).map((result) => result.ok)).toEqual([true, true]);
  });
  it("recusa entrada inválida sem gravar", async () => {
    signIn(shop);
    for (const wrong of [
      { to: -1 },
      { to: 1.5 },
      { to: 10_000 },
      { saleId: 0 },
      { cardId: "" },
      { cardId: { contains: "" } },
      { from: "0" },
    ]) {
      expect(
        await setPickAction({ ...pick(1, dreepy, 0, 1), ...wrong } as Parameters<typeof setPickAction>[0]),
        JSON.stringify(wrong),
      ).toMatchObject({ ok: false });
    }
    expect(await picked(shop)).toEqual({});
  });
});

describe("regras do próprio banco", () => {
  it("recusa quantidade zero, venda de outro negócio e venda apagada com marcações", async () => {
    const other = await createContext("Loja B");
    const row = { businessId: shop.businessId, saleNumber: 1, cardId: dreepy, quantity: 1 };
    for (const wrong of [
      { quantity: 0 },
      { quantity: 10_000 },
      { businessId: other.businessId },
      { cardId: "nao-existe" },
    ]) {
      await expect(db.salePick.create({ data: { ...row, ...wrong } }), JSON.stringify(wrong)).rejects.toThrow();
    }
    await db.salePick.create({ data: row });
    await db.saleCard.deleteMany();
    await expect(db.sale.deleteMany()).rejects.toThrow();
  });
});
