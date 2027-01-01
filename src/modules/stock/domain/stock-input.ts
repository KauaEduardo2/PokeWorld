import { z } from "zod";
import { cardIdSchema } from "@/shared/ids";
import { MAX_MOVES, MAX_STOCK } from "./stock";

const delta = z
  .int()
  .min(-MAX_STOCK)
  .max(MAX_STOCK)
  .refine((value) => value !== 0);

/** O que a tela pode pedir. As saídas por venda só nascem no servidor. */
export const stockChangeSchema = z
  .object({
    /** Identifica o envio: repetido, não vale duas vezes. */
    key: z.uuid(),
    reason: z.enum(["manual", "count", "list"]),
    moves: z
      .array(z.object({ cardId: cardIdSchema, delta }))
      .min(1)
      .max(MAX_MOVES),
    /** Só na contagem: a quantidade que a pessoa digitou e espera ver no fim. */
    expected: z.int().min(0).max(MAX_STOCK).optional(),
  })
  .refine(({ moves }) => new Set(moves.map((move) => move.cardId)).size === moves.length)
  .refine(({ reason, moves, expected }) =>
    reason === "count" ? expected !== undefined && moves.length === 1 : expected === undefined,
  );
export type StockChange = z.output<typeof stockChangeSchema>;

/** Folga para a maior lista que uma venda aceita. */
export const cardIdsSchema = z.array(cardIdSchema).max(2_000);
export const movementsQuerySchema = z.object({
  cardId: cardIdSchema.optional(),
  before: z
    .string()
    .regex(/^\d{1,18}$/)
    .optional(),
});
