"use server";

import { z } from "zod";
import { runAction } from "@/modules/identity/server/write";
import { nextStatusSchema, saleContentSchema, saleKeySchema, type SaleContentInput, type SaleKey } from "../domain/sale-input";
import { changeStatus, createSale, editSale } from "./sales";

export async function createSaleAction(creationKey: string, content: SaleContentInput) {
  return runAction(async (context) => createSale(context, z.uuid().parse(creationKey), saleContentSchema.parse(content)));
}

export async function editSaleAction(key: SaleKey, content: SaleContentInput) {
  return runAction(async (context) => editSale(context, saleKeySchema.parse(key), saleContentSchema.parse(content)));
}

export async function changeStatusAction(key: SaleKey, to: z.input<typeof nextStatusSchema>, moveStock = false) {
  return runAction(async (context) => changeStatus(context, saleKeySchema.parse(key), nextStatusSchema.parse(to), { moveStock: z.boolean().parse(moveStock) }));
}
