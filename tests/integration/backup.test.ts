import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import { createBusinessWithOwner, resetTestDatabase } from "../support/database";

let folder: string;
beforeEach(async () => {
  await resetTestDatabase();
  folder = mkdtempSync(path.join(tmpdir(), "pokeworld-"));
});
afterEach(() => rmSync(folder, { recursive: true }));

function run(args: string[], env: Record<string, string> = {}) {
  const result = spawnSync(process.execPath, ["--env-file=.env.migrate.test", "scripts/backup.mjs", ...args], {
    encoding: "utf8",
    env: { ...process.env, BACKUP_DIR: folder, ...env },
  });
  return { status: result.status, output: result.stdout + result.stderr };
}
const copies = () => readdirSync(folder).toSorted();

describe("cópia do banco", () => {
  it("copia, confere e restaura o que foi apagado, com acentos", async () => {
    const { business } = await createBusinessWithOwner("Loja São João ⚡");
    expect(run(["copiar"])).toMatchObject({ status: 0, output: expect.stringContaining("feita e conferida") });
    const [file = ""] = copies();
    expect(file).toMatch(/^pokeworld_test-auto-\d{8}-\d{6}\.sql$/);

    await db.member.deleteMany();
    await db.organization.deleteMany();
    const wanted = path.join(folder, file);
    expect(run(["restaurar", wanted])).toMatchObject({ status: 0, output: expect.stringContaining("--confirmar") });
    expect(await db.organization.count(), "sem confirmar, nada muda").toBe(0);

    expect(run(["restaurar", wanted, "--confirmar"]).status).toBe(0);
    expect(await db.organization.findUnique({ where: { id: business.id } })).toMatchObject({
      name: "Loja São João ⚡",
    });
    expect(
      copies().some((name) => name.includes("antes-de-restaurar")),
      "o banco trocado também foi guardado",
    ).toBe(true);
  }, 60_000);

  it("a diária não repete no mesmo dia, e só as automáticas antigas saem", () => {
    writeFileSync(path.join(folder, "pokeworld-antes-das-compras.sql"), "feita à mão");
    for (let day = 1; day <= 30; day++)
      writeFileSync(
        path.join(folder, `pokeworld_test-auto-202001${String(day).padStart(2, "0")}-120000.sql`),
        "antiga",
      );
    expect(run(["copiar", "--diario"]).status).toBe(0);
    const after = copies();
    expect(after).toHaveLength(31);
    expect(after).toContain("pokeworld-antes-das-compras.sql");
    expect(after).not.toContain("pokeworld_test-auto-20200101-120000.sql");
    expect(run(["copiar", "--diario"])).toEqual({ status: 0, output: "" });
    expect(copies()).toEqual(after);
  }, 60_000);

  it("recusa banco de outro projeto, e a falha não deixa arquivo", () => {
    const other = run(["copiar"], { MIGRATE_DATABASE_URL: "mysql://x:segredo@127.0.0.1:3306/outro" });
    expect(other).toMatchObject({ status: 1, output: expect.stringContaining("não é banco deste projeto") });
    const wrong = { MIGRATE_DATABASE_URL: "mysql://ninguem:segredo@127.0.0.1:3306/pokeworld_test" };
    expect(run(["copiar"], wrong).status).toBe(1);
    // Ao abrir o sistema, a falha avisa sem impedir.
    expect(run(["copiar", "--diario"], wrong)).toMatchObject({ status: 0, output: expect.stringContaining("ATENÇÃO") });
    expect(run(["copiar"], wrong).output).not.toContain("segredo");
    expect(copies()).toEqual([]);
  }, 60_000);

  it("não restaura arquivo pela metade", () => {
    const file = path.join(folder, "cortada.sql");
    writeFileSync(file, "DROP TABLE IF EXISTS `users`;");
    expect(run(["restaurar", file, "--confirmar"])).toMatchObject({
      status: 1,
      output: expect.stringContaining("não é uma cópia completa"),
    });
  });
});
