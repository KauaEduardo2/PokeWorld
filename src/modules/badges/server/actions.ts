"use server";

import { runAction } from "@/modules/identity/server/write";
import { takeCelebration } from "./badges";

export async function takeCelebrationAction() {
  return runAction(takeCelebration);
}
