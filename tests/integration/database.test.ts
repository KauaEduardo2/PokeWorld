import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import { createBusinessWithOwner, resetTestDatabase } from "../support/database";

beforeEach(resetTestDatabase);

describe("conexão com o banco", () => {
  it("usa modo estrito mesmo com o servidor permissivo", async () => {
    const [row] = await db.$queryRaw<{ mode: string }[]>`SELECT @@SESSION.sql_mode AS mode`;
    expect(row?.mode).toContain("STRICT_TRANS_TABLES");
  });

  it("recusa texto maior que a coluna em vez de cortar", async () => {
    const { business } = await createBusinessWithOwner("Loja A");
    await expect(
      db.auditLog.create({ data: { businessId: business.id, entity: "x".repeat(65), entityId: "1", action: "criou" } }),
    ).rejects.toThrow();
  });

  it("guarda e devolve o mesmo instante", async () => {
    const { user } = await createBusinessWithOwner("Loja A");
    const expiresAt = new Date("2026-12-31T23:30:00.123Z");
    await db.session.create({ data: { id: "s1", token: "t1", userId: user.id, expiresAt } });

    expect((await db.session.findUniqueOrThrow({ where: { id: "s1" } })).expiresAt).toEqual(expiresAt);
    const [row] = await db.$queryRaw<{ text: string }[]>`SELECT CAST(expires_at AS CHAR) AS text FROM sessions`;
    expect(row?.text).toBe("2026-12-31 23:30:00.123");
  });

  it("não deixa apagar um negócio que tem registros", async () => {
    const { business } = await createBusinessWithOwner("Loja A");
    await expect(db.organization.delete({ where: { id: business.id } })).rejects.toThrow();
  });
});
