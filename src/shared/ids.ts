import { z } from "zod";

/** Identificadores que chegam do navegador, com o limite da coluna deles no banco. */
export const cardIdSchema = z.string().min(1).max(64);
/** O Prisma só aceita inteiros com sinal, mesmo em coluna sem sinal. */
export const saleNumberSchema = z.int().positive().max(2_147_483_647);
