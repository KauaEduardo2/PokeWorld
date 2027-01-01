import { randomUUID } from "node:crypto";
import type { BusinessContext } from "@/modules/identity/server/context";
import { setPick } from "@/modules/sales/server/picking";
import { changeStatus, createSale } from "@/modules/sales/server/sales";

export const dreepy = "sv06-128";

/** Uma venda em montagem que pede duas cópias, com `picked` já separadas. */
export async function assembling(context: BusinessContext, picked = 0) {
  const quote = await createSale(context, randomUUID(), {
    deckName: "Dreepy",
    customer: null,
    dueOn: null,
    priceCents: 1000,
    notes: "",
    list: { text: "2 Dreepy TWM 128", choices: {} },
  });
  const sale = await changeStatus(context, quote, "assembling");
  if (picked > 0) await setPick(context, { saleId: sale.id, cardId: dreepy, from: 0, to: picked });
  return sale;
}

/** A mesma venda, concluída sem cartas separadas. */
export const readyToDeliver = async (context: BusinessContext) =>
  changeStatus(context, await assembling(context), "done", { missing: 2 });
