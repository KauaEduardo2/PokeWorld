"use server";

import { runAction } from "@/modules/identity/server/write";
import { takeCelebration } from "./celebration";

export async function takeCelebrationAction() {
  return runAction(takeCelebration);
}
