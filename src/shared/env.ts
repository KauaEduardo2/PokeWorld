import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_HOST: z.string().min(1),
  DATABASE_PORT: z.coerce.number().int().positive(),
  DATABASE_NAME: z.string().min(1),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
});

function readEnv() {
  const result = schema.safeParse(process.env);
  if (result.success) return result.data;
  // Só os nomes: os valores podem ser segredos.
  const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Configuração ausente ou inválida no .env: ${names}. Veja .env.example.`);
}

export const env = readEnv();
