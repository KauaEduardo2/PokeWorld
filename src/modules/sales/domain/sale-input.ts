import { z } from "zod";
import { MAX_LIST_LENGTH } from "@/modules/decks/domain/deck";
import { cardIdSchema, recordNumberSchema } from "@/shared/ids";
import { MAX_CENTS } from "@/shared/money";
import { isPlausibleDay } from "./sale";

/** O que a tela envia de uma venda. Cartas, capa, custo e situação são sempre definidos no servidor. */
export const saleContentSchema = z.object({
  deckName: z.string().trim().min(1).max(100),
  customer: z.string().trim().max(100).transform((text) => text || null),
  dueOn: z.iso.date().refine(isPlausibleDay).nullable(),
  priceCents: z.int().min(0).max(MAX_CENTS),
  notes: z.string().trim().max(1000),
  list: z.object({
    text: z.string().max(MAX_LIST_LENGTH),
    choices: z.record(z.string().max(MAX_LIST_LENGTH), cardIdSchema).refine((choices) => Object.keys(choices).length <= 200),
  }),
});
export type SaleContent = z.output<typeof saleContentSchema>;
export type SaleContentInput = z.input<typeof saleContentSchema>;

export const saleKeySchema = z.object({ id: recordNumberSchema, version: z.int().positive() });
/** A venda e a versão que a pessoa estava vendo. */
export type SaleKey = z.output<typeof saleKeySchema>;
export const nextStatusSchema = z.enum(["assembling", "done", "delivered", "cancelled"]);
