"use server";

import { z } from "zod";
import { runAction } from "@/modules/identity/server/write";
import { chooseMascot } from "./mascot";

export async function chooseMascotAction(pokemon: string) {
  return runAction((context) => chooseMascot(context, z.string().parse(pokemon)));
}
