"use server";

import type { z } from "zod";
import { runRewardedAction } from "@/modules/badges/server/rewarded";
import { runAction } from "@/modules/identity/server/write";
import { recordNumberSchema } from "@/shared/ids";
import { cardIdsSchema, movementsQuerySchema, stockChangeSchema, type StockChange } from "../domain/stock-input";
import { changeStock, listMovements, stockOf, takenBySale } from "./stock";

/** Devolve as quantidades gravadas e a hora da gravação, no relógio do servidor. */
export async function changeStockAction(change: StockChange) {
  return runRewardedAction(async (context) => ({
    balances: await changeStock(context, stockChangeSchema.parse(change)),
    savedAt: Date.now(),
  }));
}

export async function listMovementsAction(query: z.input<typeof movementsQuerySchema>) {
  return runAction(async (context) => listMovements(context, movementsQuerySchema.parse(query)));
}

export async function stockOfAction(cardIds: readonly string[]) {
  return runAction(async (context) => stockOf(context, cardIdsSchema.parse(cardIds)));
}

export async function takenBySaleAction(saleNumber: number) {
  return runAction(async (context) => takenBySale(context, recordNumberSchema.parse(saleNumber)));
}
