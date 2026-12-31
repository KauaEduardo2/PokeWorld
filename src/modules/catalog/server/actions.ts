"use server";

import { z } from "zod";
import { runAction } from "@/modules/identity/server/write";
import { cardIdSchema } from "@/shared/ids";
import { MAX_CENTS } from "@/shared/money";
import { setCardCost } from "./costs";

const input = z.object({ cardId: cardIdSchema, costCents: z.int().min(0).max(MAX_CENTS).nullable() });

/** Devolve a hora da gravação, no relógio do servidor. */
export async function setCardCostAction(cardId: string, costCents: number | null) {
  return runAction(async (context) => {
    const data = input.parse({ cardId, costCents });
    await setCardCost(context, data.cardId, data.costCents);
    return Date.now();
  });
}
