import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

function createClient() {
  const adapter = new PrismaMariaDb({
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    database: env.DATABASE_NAME,
    user: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    connectionLimit: 5,
    // O MariaDB do XAMPP vem sem modo estrito e cortaria valores em silêncio.
    sessionVariables: {
      sql_mode: "STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION",
    },
  });
  return new PrismaClient({ adapter });
}

// Em desenvolvimento, o Next.js recarrega os módulos; sem isto, cada recarga abriria novas conexões.
const globalForDb = globalThis as unknown as { db?: PrismaClient };
export const db = globalForDb.db ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

/** Cliente normal ou de dentro de uma transação. */
export type DbClient = Pick<PrismaClient, "auditLog">;
