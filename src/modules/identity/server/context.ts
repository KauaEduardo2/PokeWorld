import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/shared/db";
import { auth } from "./auth";

declare const verified: unique symbol;

/**
 * Negócio em que a pessoa está trabalhando, com vínculo conferido no banco.
 * Só `resolveBusinessContext` cria este valor; toda consulta de negócio o exige.
 */
export type BusinessContext = {
  readonly businessId: string;
  readonly businessName: string;
  readonly userId: string;
  readonly userName: string;
  readonly role: string;
  readonly [verified]: true;
};

type ContextResult =
  | { status: "signed-out" }
  | { status: "no-business" }
  | { status: "ok"; business: BusinessContext };

export async function resolveBusinessContext(requestHeaders: Headers): Promise<ContextResult> {
  const current = await auth.api.getSession({ headers: requestHeaders });
  if (!current) return { status: "signed-out" };

  const businessId = current.session.activeOrganizationId;
  if (!businessId) return { status: "no-business" };

  // O negócio gravado na sessão não basta: o vínculo pode ter sido removido depois do login.
  const membership = await db.member.findUnique({
    where: { organizationId_userId: { organizationId: businessId, userId: current.user.id } },
    select: { role: true, organization: { select: { name: true } } },
  });
  if (!membership) return { status: "no-business" };

  return {
    status: "ok",
    business: {
      businessId,
      businessName: membership.organization.name,
      userId: current.user.id,
      userName: current.user.name,
      role: membership.role,
    } as BusinessContext,
  };
}

/** Contexto do pedido atual, consultado uma única vez por renderização. */
export const getBusinessContext = cache(async () => resolveBusinessContext(await headers()));

/** Para páginas internas: sem sessão ou sem negócio, desvia antes de mostrar qualquer dado. */
export async function requireBusinessContext(): Promise<BusinessContext> {
  const result = await getBusinessContext();
  if (result.status === "signed-out") redirect("/entrar");
  if (result.status === "no-business") redirect("/sem-negocio");
  return result.business;
}
