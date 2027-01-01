import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/shared/db";
import { firstAccessSchema, type FirstAccess } from "../domain/first-access";
import { recordAudit } from "./audit";
import { auth } from "./auth";

/** Cria o administrador principal e o primeiro negócio. Só funciona com o sistema vazio. */
export async function createFirstAdministrator(input: FirstAccess) {
  const data = firstAccessSchema.parse(input);
  const { password: passwords } = await auth.$context;
  const passwordHash = await passwords.hash(data.password);
  const userId = randomUUID();
  const businessId = randomUUID();

  await db.$transaction(
    async (tx) => {
      if ((await tx.user.count()) > 0) throw new Error("Já existe um usuário cadastrado. Nada foi alterado.");

      await tx.user.create({
        data: { id: userId, name: data.name, email: data.email, emailVerified: true, role: "admin" },
      });
      await tx.account.create({
        data: { id: randomUUID(), userId, accountId: userId, providerId: "credential", password: passwordHash },
      });
      await tx.organization.create({ data: { id: businessId, name: data.businessName, slug: businessId } });
      await tx.member.create({ data: { id: randomUUID(), organizationId: businessId, userId, role: "owner" } });
      await recordAudit(
        tx,
        { businessId, userId },
        {
          entity: "business",
          entityId: businessId,
          action: "criou",
          after: { name: data.businessName },
        },
      );
    },
    // Serializable impede que duas execuções simultâneas vejam o sistema vazio.
    { isolationLevel: "Serializable" },
  );
}
