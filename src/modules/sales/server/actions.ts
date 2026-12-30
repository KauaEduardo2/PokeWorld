"use server";

import { z } from "zod";
import { runAction } from "@/modules/identity/server/write";
import { nextStatusSchema, saleContentSchema, saleKeySchema, type SaleContentInput } from "../domain/sale-input";
import { changeStatus, createSale, editSale } from "./sales";

type Key = z.input<typeof saleKeySchema>;

export async function createSaleAction(creationKey: string, content: SaleContentInput) {
  return runAction(async (context) => createSale(context, z.uuid().parse(creationKey), saleContentSchema.parse(content)));
}

export async function editSaleAction(key: Key, content: SaleContentInput) {
  return runAction(async (context) => editSale(context, saleKeySchema.parse(key), saleContentSchema.parse(content)));
}

export async function changeStatusAction(key: Key, to: z.input<typeof nextStatusSchema>) {
  return runAction(async (context) => changeStatus(context, saleKeySchema.parse(key), nextStatusSchema.parse(to)));
}
