import "server-only";
import type { BusinessContext } from "@/modules/identity/server/context";
import type { Evolution } from "@/modules/mascot/domain/mascot";
import { takeEvolution } from "@/modules/mascot/server/mascot";
import { BusinessError } from "@/shared/errors";
import { takePrize, type Prize } from "./badges";

/** Tudo o que uma tela tem para comemorar agora, em uma janela só. */
export type Celebration = Prize & { evolution: Evolution | null };

/** Uma falha de um lado não pode perder o que o outro já marcou como comemorado. */
async function orNothing<Value>(taking: Promise<Value>, nothing: Value): Promise<Value> {
  try {
    return await taking;
  } catch (error) {
    if (error instanceof BusinessError) throw error;
    console.error("Comemoração não entregue:", error);
    return nothing;
  }
}

export async function takeCelebration(context: BusinessContext): Promise<Celebration> {
  const prize = await orNothing(takePrize(context), { fresh: [], owned: [] });
  return { ...prize, evolution: await orNothing(takeEvolution(context), null) };
}
