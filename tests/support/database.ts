import { randomUUID } from "node:crypto";
import type { BusinessContext } from "@/modules/identity/server/context";
import { db } from "@/shared/db";

/** Esvazia o banco de testes. Recusa qualquer banco que não seja de testes. */
export async function resetTestDatabase() {
  const [row] = await db.$queryRaw<{ name: string }[]>`SELECT DATABASE() AS name`;
  if (!row?.name.endsWith("_test")) throw new Error(`Recusado: "${row?.name}" não é banco de testes.`);

  await db.$transaction([
    db.mascot.deleteMany(),
    db.badgeAward.deleteMany(),
    db.stockMovement.deleteMany(),
    db.purchaseCard.deleteMany(),
    db.purchase.deleteMany(),
    db.cardStock.deleteMany(),
    db.salePick.deleteMany(),
    db.saleCard.deleteMany(),
    db.sale.deleteMany(),
    db.cardCost.deleteMany(),
    db.card.deleteMany(),
    db.cardSet.deleteMany(),
    db.rateLimit.deleteMany(),
    db.auditLog.deleteMany(),
    db.invitation.deleteMany(),
    db.member.deleteMany(),
    db.session.deleteMany(),
    db.account.deleteMany(),
    db.verification.deleteMany(),
    db.user.deleteMany(),
    db.organization.deleteMany(),
  ]);
}

/** Cria um segundo negócio, com dono próprio, para os testes de isolamento. */
export async function createBusinessWithOwner(name: string) {
  const suffix = randomUUID();
  const user = await db.user.create({ data: { id: `user-${suffix}`, name, email: `${suffix}@teste.local` } });
  const business = await db.organization.create({
    data: {
      id: `business-${suffix}`,
      name,
      slug: suffix,
      members: { create: { id: `member-${suffix}`, userId: user.id, role: "owner" } },
    },
  });
  return { user, business };
}

/** Contexto sem passar por login; só os testes podem criar um assim. */
export async function createContext(name: string, role = "owner") {
  const { user, business } = await createBusinessWithOwner(name);
  return {
    businessId: business.id,
    businessName: name,
    userId: user.id,
    userName: user.name,
    role,
  } as unknown as BusinessContext;
}
