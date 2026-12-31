import "server-only";
import type { BusinessContext } from "@/modules/identity/server/context";
import { runAction } from "@/modules/identity/server/write";
import type { ActionResult } from "@/shared/errors";
import { awardBadges } from "./badges";

/**
 * `runAction` para o que pode completar uma insígnia. Só confere depois que a gravação terminou: um erro aqui vai para o log
 * e não desfaz nem esconde o que foi salvo. A insígnia sai na próxima conferência, se o que a completou ainda valer.
 */
export async function runRewardedAction<Value>(action: (context: BusinessContext) => Promise<Value>): Promise<ActionResult<Value>> {
  let earned = false;
  const result = await runAction(async (context) => {
    const value = await action(context);
    try {
      earned = await awardBadges(context);
    } catch (error) {
      console.error("Insígnias não conferidas:", error);
    }
    return value;
  });
  return result.ok && earned ? { ...result, earned: true } : result;
}
