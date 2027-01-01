"use server";

import type { z } from "zod";
import { runRewardedAction } from "@/modules/badges/server/rewarded";
import { runAction } from "@/modules/identity/server/write";
import { recordNumberSchema } from "@/shared/ids";
import { purchaseSchema, purchasesQuerySchema, type PurchaseInput } from "../domain/purchase-input";
import { listPurchases, registerPurchase, undoPurchase } from "./purchases";

/** Devolve o que ficou gravado e a hora da gravação, no relógio do servidor. */
export async function registerPurchaseAction(purchase: PurchaseInput) {
  return runRewardedAction(async (context) => ({
    ...(await registerPurchase(context, purchaseSchema.parse(purchase))),
    savedAt: Date.now(),
  }));
}

export async function undoPurchaseAction(number: number) {
  return runAction(async (context) => ({
    ...(await undoPurchase(context, recordNumberSchema.parse(number))),
    savedAt: Date.now(),
  }));
}

export async function listPurchasesAction(query: z.input<typeof purchasesQuerySchema>) {
  return runAction(async (context) => listPurchases(context, purchasesQuerySchema.parse(query)));
}
