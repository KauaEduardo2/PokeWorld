import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Variáveis já definidas (ex.: --env-file=.env.migrate.test) têm prioridade sobre o arquivo.
if (existsSync(".env.migrate")) process.loadEnvFile(".env.migrate");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.MIGRATE_DATABASE_URL ?? "",
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
