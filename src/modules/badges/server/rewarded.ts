import "server-only";
import type { BusinessContext } from "@/modules/identity/server/context";
import { runAction } from "@/modules/identity/server/write";
import { evolveMascot } from "@/modules/mascot/server/mascot";
import type { ActionResult } from "@/shared/errors";
import { awardBadges } from "./badges";

/** Um erro aqui vai para o log e não desfaz nem esconde o que foi salvo. */
async function check(name: string, context: BusinessContext, reward: (context: BusinessContext) => Promise<boolean>) {
  try {
    return await reward(context);
  } catch (error) {
    console.error(`${name}:`, error);
    return false;
  }
}

/**
 * `runAction` para o que pode completar uma insígnia ou fazer o parceiro evoluir. Só confere depois que a gravação terminou,
 * cada um por si. O que falhar sai na próxima conferência, se o que o completou ainda valer.
 */
export async function runRewardedAction<Value>(
  action: (context: BusinessContext) => Promise<Value>,
): Promise<ActionResult<Value>> {
  let earned = false;
  const result = await runAction(async (context) => {
    const value = await action(context);
    const awarded = await check("Insígnias não conferidas", context, awardBadges);
    const evolved = await check("Evolução não conferida", context, evolveMascot);
    earned = awarded || evolved;
    return value;
  });
  return result.ok && earned ? { ...result, earned: true } : result;
}
