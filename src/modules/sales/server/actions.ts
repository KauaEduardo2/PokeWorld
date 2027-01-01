"use server";

import { z } from "zod";
import { runRewardedAction } from "@/modules/badges/server/rewarded";
import { runAction } from "@/modules/identity/server/write";
import {
  nextStatusSchema,
  pickChangeSchema,
  printSwapSchema,
  saleContentSchema,
  saleKeySchema,
  statusOptionsSchema,
  type PickChange,
  type PrintSwap,
  type SaleContentInput,
  type SaleKey,
  type StatusOptions,
} from "../domain/sale-input";
import { setPick } from "./picking";
import { businessDay } from "@/shared/date";
import { recentSince } from "../domain/sale";
import { listOlderSales } from "./read-sales";
import { changeStatus, createSale, editSale, swapSalePrint } from "./sales";

export async function createSaleAction(creationKey: string, content: SaleContentInput) {
  return runAction(async (context) =>
    createSale(context, z.uuid().parse(creationKey), saleContentSchema.parse(content)),
  );
}

/** Tirar da lista de um deck concluído a carta que faltava completa a Oficina. */
export async function editSaleAction(key: SaleKey, content: SaleContentInput) {
  return runRewardedAction(async (context) =>
    editSale(context, saleKeySchema.parse(key), saleContentSchema.parse(content)),
  );
}

export async function changeStatusAction(
  key: SaleKey,
  to: z.input<typeof nextStatusSchema>,
  options: StatusOptions = {},
) {
  return runRewardedAction(async (context) =>
    changeStatus(context, saleKeySchema.parse(key), nextStatusSchema.parse(to), statusOptionsSchema.parse(options)),
  );
}

/** Devolve quantas cópias ficaram separadas e a hora da gravação, no relógio do servidor. */
export async function setPickAction(change: PickChange) {
  return runAction(async (context) => ({
    quantity: await setPick(context, pickChangeSchema.parse(change)),
    savedAt: Date.now(),
  }));
}

/** As vendas que o carregamento de toda página deixa de fora. Só leitura. */
export async function listOlderSalesAction() {
  return runAction((context) => listOlderSales(context, recentSince(businessDay())));
}

export async function swapPrintAction(key: SaleKey, swap: PrintSwap) {
  return runAction(async (context) => swapSalePrint(context, saleKeySchema.parse(key), printSwapSchema.parse(swap)));
}
