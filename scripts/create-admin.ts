// Cria o administrador principal e o primeiro negócio. A senha é digitada sem aparecer na tela.
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { firstAccessSchema } from "@/modules/identity/domain/first-access";
import { createFirstAdministrator } from "@/modules/identity/server/first-administrator";
import { db } from "@/shared/db";

if (!process.stdin.isTTY) {
  console.error("Execute em um terminal interativo: a senha não pode vir de arquivo ou argumento.");
  process.exit(1);
}

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: true });

async function askHidden(question: string) {
  process.stdout.write(question);
  hidden = true;
  try {
    return await terminal.question("");
  } finally {
    hidden = false;
    process.stdout.write("\n");
  }
}

try {
  const name = await terminal.question("Seu nome: ");
  const email = await terminal.question("E-mail: ");
  const businessName = await terminal.question("Nome do negócio: ");
  const password = await askHidden("Senha (mínimo 12 caracteres, não aparece): ");
  const confirmation = await askHidden("Repita a senha: ");

  const input = firstAccessSchema.safeParse({ name, email, businessName, password });
  if (password !== confirmation) {
    console.error("As senhas não são iguais. Nada foi criado.");
    process.exitCode = 1;
  } else if (!input.success) {
    console.error(`Nada foi criado.\n${input.error.issues.map((issue) => `- ${issue.message}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    await createFirstAdministrator(input.data);
    console.log("Pronto. Abra o sistema e entre com esse e-mail e senha.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  terminal.close();
  await db.$disconnect();
}
