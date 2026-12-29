import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, organization } from "better-auth/plugins";
import { db } from "@/shared/db";
import { env } from "@/shared/env";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../domain/first-access";

/** Em uso local, "localhost" e "127.0.0.1" são o mesmo endereço para quem digita. */
function trustedOrigins(baseUrl: string) {
  const url = new URL(baseUrl);
  if (url.hostname !== "localhost") return [url.origin];
  return [url.origin, `${url.protocol}//127.0.0.1${url.port ? `:${url.port}` : ""}`];
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: trustedOrigins(env.BETTER_AUTH_URL),
  database: prismaAdapter(db, { provider: "mysql", transaction: true }),
  telemetry: { enabled: false },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: { "/sign-in/email": { window: 60, max: 5 } },
  },
  advanced: {
    // Explícito: sem isto, a biblioteca desliga a checagem de origem quando NODE_ENV ou TEST indicam teste.
    disableOriginCheck: false,
    disableCSRFCheck: false,
    // Sem proxy na frente, o IP informado pelo navegador é falsificável. O limite vale por rota.
    // Ao publicar, trocar pelo cabeçalho definido pelo proxy.
    ipAddress: { ipAddressHeaders: [] },
  },
  plugins: [organization({ allowUserToCreateOrganization: false }), admin()],
  databaseHooks: {
    session: {
      create: {
        // Cada sessão começa no negócio mais antigo do usuário.
        before: async (session) => {
          const membership = await db.member.findFirst({
            where: { userId: session.userId },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { organizationId: true },
          });
          return { data: { ...session, activeOrganizationId: membership?.organizationId ?? null } };
        },
      },
    },
  },
});
