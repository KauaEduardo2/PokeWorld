// Cria bancos e usuários próprios do PokéWorld no MariaDB local. Não toca em nenhum outro banco.
// Uso: npm run db:setup   (MYSQL_CLI, MYSQL_ROOT_USER, MYSQL_PWD e MYSQL_USER_HOST são opcionais)
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const files = [".env", ".env.test", ".env.migrate", ".env.migrate.test"];
const existing = files.filter((file) => existsSync(file));
if (existing.length > 0) {
  console.error(`Já existe ${existing.join(", ")}. Nada foi alterado.`);
  process.exit(1);
}

/** De onde os usuários podem entrar. Só muda quando o banco roda em outro lugar, como um contêiner. */
const userHost = process.env.MYSQL_USER_HOST ?? "localhost";
if (!/^[\w.%-]+$/.test(userHost)) throw new Error("MYSQL_USER_HOST inválido.");

const secret = () => randomBytes(24).toString("hex");
const appPassword = secret();
const migratePassword = secret();

// "_" é curinga em GRANT; por isso o escape no nome do banco.
const grant = (privileges, database, user) =>
  `GRANT ${privileges} ON \`${database.replaceAll("_", "\\_")}\`.* TO '${user}'@'${userHost}';`;

const databases = ["pokeworld", "pokeworld_test", "pokeworld_shadow"];
const sql = [
  ...databases.map((name) => `CREATE DATABASE ${name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`),
  `CREATE USER 'pokeworld_app'@'${userHost}' IDENTIFIED BY '${appPassword}';`,
  `CREATE USER 'pokeworld_migrate'@'${userHost}' IDENTIFIED BY '${migratePassword}';`,
  ...["pokeworld", "pokeworld_test"].map((name) =>
    grant("SELECT, INSERT, UPDATE, DELETE", name, "pokeworld_app"),
  ),
  ...databases.map((name) => grant("ALL PRIVILEGES", name, "pokeworld_migrate")),
].join("\n");

const cli = process.env.MYSQL_CLI ?? "C:/xampp/mysql/bin/mysql.exe";
const result = spawnSync(
  cli,
  ["--no-defaults", "-h", "127.0.0.1", "-P", "3306", "-u", process.env.MYSQL_ROOT_USER ?? "root"],
  { input: sql, encoding: "utf8" },
);
if (result.status !== 0) {
  // O texto do erro do servidor pode citar o comando; as senhas são removidas antes de exibir.
  const message = (result.stderr || String(result.error))
    .replaceAll(appPassword, "***")
    .replaceAll(migratePassword, "***");
  console.error(`Não foi possível preparar o banco:\n${message}`);
  process.exit(1);
}

const env = (database, port) => `DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_NAME=${database}
DATABASE_USER=pokeworld_app
DATABASE_PASSWORD=${appPassword}
BETTER_AUTH_SECRET=${secret()}
BETTER_AUTH_URL=http://localhost:${port}
`;
// Separado do .env para que a aplicação nunca carregue a credencial que altera tabelas.
const migrateEnv = (database) => `MIGRATE_DATABASE_URL=mysql://pokeworld_migrate:${migratePassword}@127.0.0.1:3306/${database}
SHADOW_DATABASE_URL=mysql://pokeworld_migrate:${migratePassword}@127.0.0.1:3306/pokeworld_shadow
`;
writeFileSync(".env", env("pokeworld", 3000), { flag: "wx" });
writeFileSync(".env.test", env("pokeworld_test", 3100), { flag: "wx" });
writeFileSync(".env.migrate", migrateEnv("pokeworld"), { flag: "wx" });
writeFileSync(".env.migrate.test", migrateEnv("pokeworld_test"), { flag: "wx" });
console.log(`Bancos e usuários criados. Credenciais gravadas em ${files.join(", ")}.`);
