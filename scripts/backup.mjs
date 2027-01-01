// Cópia do banco, conferida por restauração. Só lê o banco do sistema; a conferência usa o banco auxiliar, que é descartável.
//   npm run backup                          copia agora
//   npm run backup -- --diario              copia só se ainda não houver cópia de hoje (roda sozinho antes do `npm run dev`)
//   npm run backup:restore -- <arquivo>     mostra o que seria trocado; com --confirmar, troca o banco pela cópia
// Opcionais: BACKUP_DIR (pasta das cópias, de preferência em outro disco ou na nuvem) e MYSQL_BIN (pasta do cliente do banco).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const KEEP = 30;
const automatic = /^pokeworld(?:_test)?-auto-(\d{8})-\d{6}\.sql$/;
const folder = process.env.BACKUP_DIR ?? "backups";
const bin = process.env.MYSQL_BIN ?? (process.platform === "win32" ? "C:/xampp/mysql/bin" : "");

function connection(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name}. Rode pelos comandos do package.json.`);
  const url = new URL(value);
  const database = url.pathname.slice(1);
  // O servidor é compartilhado com outros projetos.
  if (!/^pokeworld(_test|_shadow)?$/.test(database))
    throw new Error(`Recusado: "${database}" não é banco deste projeto.`);
  return {
    database,
    host: url.hostname,
    port: url.port || "3306",
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  };
}

function run(program, { database, host, port, user, password }, args, input) {
  const result = spawnSync(
    path.join(bin, program),
    ["--no-defaults", "-h", host, "-P", port, "-u", user, "--default-character-set=utf8mb4", ...args, database],
    {
      input,
      // A senha vai pelo ambiente: na linha de comando, apareceria na lista de processos.
      env: { ...process.env, MYSQL_PWD: password },
      maxBuffer: 1024 ** 3,
    },
  );
  if (result.error) throw new Error(`Não consegui abrir ${program}: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${program} falhou: ${result.stderr.toString().trim()}`);
  return result.stdout;
}

const query = (at, sql) =>
  run("mysql", at, ["-N", "-B", "-e", sql])
    .toString()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split("\t"));

const tablesOf = (at) => query(at, "SHOW TABLES").map(([name]) => name);
/** Impressão digital de cada tabela: muda se qualquer linha mudar. */
function fingerprint(at) {
  const tables = tablesOf(at);
  if (tables.length === 0) return "";
  return query(at, `CHECKSUM TABLE ${tables.map((name) => `\`${name}\``).join(", ")}`)
    .map(([name, sum]) => `${name.split(".").pop()} ${sum}`)
    .join("\n");
}

/** Troca tudo o que há no banco pela cópia. */
function load(at, sql) {
  const tables = tablesOf(at);
  const drop =
    tables.length > 0
      ? `SET FOREIGN_KEY_CHECKS=0; DROP TABLE ${tables.map((name) => `\`${name}\``).join(", ")};\n`
      : "";
  run("mysql", at, [], Buffer.concat([Buffer.from(drop), sql]));
}

const dump = (at) => run("mysqldump", at, ["--single-transaction", "--skip-lock-tables", "--hex-blob"]);

function copyAndCheck(source, spare) {
  // Uma venda gravada no meio da conferência mudaria a comparação: nesse caso, começa de novo.
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = fingerprint(source);
    const sql = dump(source);
    if (fingerprint(source) !== before) continue;
    load(spare, sql);
    if (fingerprint(spare) !== before)
      throw new Error("A cópia restaurada ficou diferente do banco. Nada foi guardado.");
    return sql;
  }
  throw new Error("O banco mudou durante as três tentativas. Tente de novo com o sistema parado.");
}

/** Só chega ao nome final depois de conferida: um arquivo pela metade não passa por cópia boa. */
function save(name, sql) {
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, name);
  writeFileSync(`${file}.parcial`, sql);
  renameSync(`${file}.parcial`, file);
  return file;
}

const two = (value) => String(value).padStart(2, "0");
function stamp(now = new Date()) {
  const day = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}`;
  return { day, time: `${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}` };
}

/** As automáticas deste banco, da mais antiga para a mais nova. As feitas à mão nunca entram. */
const automaticCopies = (database) =>
  (existsSync(folder) ? readdirSync(folder) : [])
    .filter((name) => automatic.test(name) && name.startsWith(`${database}-auto-`))
    .toSorted();

function backup(daily) {
  const source = connection("MIGRATE_DATABASE_URL");
  const { day, time } = stamp();
  if (daily && automaticCopies(source.database).some((name) => automatic.exec(name)[1] === day)) return;
  const file = save(
    `${source.database}-auto-${day}-${time}.sql`,
    copyAndCheck(source, connection("SHADOW_DATABASE_URL")),
  );
  for (const old of automaticCopies(source.database).slice(0, -KEEP)) rmSync(path.join(folder, old));
  console.log(`Cópia feita e conferida: ${file}`);
}

function restore(file, confirmed) {
  const target = connection("MIGRATE_DATABASE_URL");
  if (!file || !existsSync(file)) throw new Error(`Diga qual cópia restaurar. Não encontrei "${file ?? ""}".`);
  const sql = readFileSync(file);
  if (!sql.subarray(-200).includes("Dump completed")) throw new Error("O arquivo não é uma cópia completa.");
  if (!confirmed) {
    console.log(
      `Isto troca TODOS os dados de "${target.database}" pelos de ${file}.\nFeche o sistema e repita com --confirmar. Antes da troca, o banco atual é copiado.`,
    );
    return;
  }
  const { day, time } = stamp();
  const previous = save(`${target.database}-antes-de-restaurar-${day}-${time}.sql`, dump(target));
  load(target, sql);
  console.log(`Banco restaurado de ${file}.\nO que havia antes está em ${previous}.`);
}

const [command, ...args] = process.argv.slice(2);
const daily = args.includes("--diario");
try {
  if (command === "restaurar")
    restore(
      args.find((value) => !value.startsWith("--")),
      args.includes("--confirmar"),
    );
  else if (command === "copiar") backup(daily);
  else throw new Error(`Comando desconhecido: ${command ?? ""}`);
} catch (error) {
  console.error(
    `\nATENÇÃO: ${command === "restaurar" ? "a restauração falhou" : "a cópia do banco falhou"}. ${error.message}\n`,
  );
  // A cópia diária não impede de abrir o sistema; quem pediu na mão precisa saber que falhou.
  process.exitCode = daily ? 0 : 1;
}
