import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/shared/db";
import { BusinessError, type ActionResult } from "@/shared/errors";
import { getBusinessContext, type BusinessContext } from "./context";

const writers = new Set(["owner", "admin"]);

/**
 * Única porta para gravar dados de um negócio. Confere o papel e trava o negócio antes de qualquer leitura:
 * gravações do mesmo negócio entram em fila, então numeração, versões e custos não mudam no meio de uma delas.
 */
export async function writeInBusiness<Value>(
  context: BusinessContext,
  change: (tx: Prisma.TransactionClient) => Promise<Value>,
) {
  if (!writers.has(context.role)) throw new BusinessError("Seu acesso a este negócio é só de leitura.");
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM businesses WHERE id = ${context.businessId} FOR UPDATE`;
    return change(tx);
  });
}

/** Executa uma ação pedida pela tela. Só recusas previstas chegam à pessoa; o resto vai para o log do servidor. */
export async function runAction<Value>(
  action: (context: BusinessContext) => Promise<Value>,
): Promise<ActionResult<Value>> {
  try {
    const current = await getBusinessContext();
    if (current.status === "signed-out")
      return { ok: false, error: "Sua sessão terminou. Entre de novo em outra aba e repita." };
    if (current.status === "no-business") return { ok: false, error: "Você não participa mais deste negócio." };
    return { ok: true, value: await action(current.business) };
  } catch (error) {
    if (error instanceof BusinessError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Não foi possível salvar. Tente de novo." };
  }
}
