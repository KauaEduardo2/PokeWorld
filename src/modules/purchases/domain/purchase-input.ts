import { z } from "zod";
import { MAX_MOVES, MAX_STOCK } from "@/modules/stock/domain/stock";
import { cardIdSchema, recordNumberSchema } from "@/shared/ids";
import { MAX_CENTS } from "@/shared/money";

const cents = z.int().min(0).max(MAX_CENTS);

export const purchaseSchema = z.object({
  /** Identifica o envio: repetido, não registra outra compra. */
  key: z.uuid(),
  cards: z
    .array(z.object({ cardId: cardIdSchema, quantity: z.int().min(1).max(MAX_STOCK), unitCostCents: cents }))
    .min(1)
    .max(MAX_MOVES)
    .refine((cards) => new Set(cards.map((card) => card.cardId)).size === cards.length),
  shippingCents: cents,
});
export type PurchaseInput = z.output<typeof purchaseSchema>;

export const purchasesQuerySchema = z.object({ before: recordNumberSchema.optional() });
