import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/auth/[...all]/route";
import { listAudit, recordAudit } from "@/modules/identity/server/audit";
import { resolveBusinessContext } from "@/modules/identity/server/context";
import { createFirstAdministrator } from "@/modules/identity/server/first-administrator";
import { db } from "@/shared/db";
import { createBusinessWithOwner, resetTestDatabase } from "../support/database";

const origin = "http://localhost:3100";
const admin = { name: "Ana", email: "ana@teste.local", password: "senha-de-teste-123", businessName: "Loja A" };

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request(`${origin}/api/auth/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, ...headers },
      body: JSON.stringify(body),
    }),
  );
}

async function signIn() {
  const response = await post("sign-in/email", { email: admin.email, password: admin.password });
  expect(response.status).toBe(200);
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  return { response, cookie, headers: new Headers({ cookie }) };
}

async function signedInContext() {
  const { headers } = await signIn();
  const context = await resolveBusinessContext(headers);
  if (context.status !== "ok") throw new Error(`contexto: ${context.status}`);
  return context.business;
}

beforeEach(async () => {
  await resetTestDatabase();
  await createFirstAdministrator(admin);
});

describe("primeiro administrador", () => {
  it("cria usuário, negócio, vínculo de dono e registro", async () => {
    const user = await db.user.findUniqueOrThrow({
      where: { email: admin.email },
      include: { members: { include: { organization: true } }, accounts: true },
    });
    expect(user.role).toBe("admin");
    expect(user.members.map((m) => [m.role, m.organization.name])).toEqual([["owner", "Loja A"]]);
    expect(user.accounts[0]?.password).not.toContain(admin.password);
    expect(await db.auditLog.count()).toBe(1);
  });

  it("só pode ser criado uma vez", async () => {
    await expect(createFirstAdministrator({ ...admin, email: "outra@teste.local" })).rejects.toThrow(/já existe/i);
    expect(await db.user.count()).toBe(1);
  });
});

describe("primeiro administrador em paralelo", () => {
  it("duas execuções simultâneas criam um só", async () => {
    await resetTestDatabase();
    const results = await Promise.allSettled([
      createFirstAdministrator(admin),
      createFirstAdministrator({ ...admin, email: "outra@teste.local" }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await db.user.count()).toBe(1);
    expect(await db.organization.count()).toBe(1);
  });
});

describe("login", () => {
  it("entra com cookie inacessível a scripts e já no negócio", async () => {
    const { response, headers } = await signIn();
    const cookie = response.headers.getSetCookie().join("\n");
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(await resolveBusinessContext(headers)).toMatchObject({
      status: "ok",
      business: { businessName: "Loja A", role: "owner" },
    });
  });

  it("dá a mesma resposta para senha errada e e-mail inexistente", async () => {
    const wrong = await post("sign-in/email", { email: admin.email, password: "senha-errada-123" });
    const unknown = await post("sign-in/email", { email: "nao@teste.local", password: "senha-errada-123" });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it("recusa entrada inválida", async () => {
    expect((await post("sign-in/email", { email: 1 })).status).toBe(400);
  });

  it("recusa pedido vindo de outro site", async () => {
    const { cookie } = await signIn();
    const response = await post("sign-out", {}, { origin: "https://malicioso.example", cookie });
    expect(response.status).toBe(403);
  });

  it("limita tentativas seguidas", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await post("sign-in/email", { email: admin.email, password: "senha-errada-123" })).status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it("não entrega o token da sessão a scripts", async () => {
    const { response } = await signIn();
    const { token } = await db.session.findFirstOrThrow();
    expect(await response.text()).not.toContain(token);
  });

  it("outro site não consegue esgotar o limite de tentativas", async () => {
    for (let i = 0; i < 6; i++) {
      const response = await post("sign-in/email", {}, { origin: "https://malicioso.example" });
      expect(response.status).toBe(403);
    }
    await signIn();
  });

  it("sair invalida a sessão no servidor", async () => {
    const { cookie, headers } = await signIn();
    expect((await post("sign-out", {}, { cookie })).status).toBe(200);
    expect(await resolveBusinessContext(headers)).toEqual({ status: "signed-out" });
  });

  it.each(["sign-up/email", "organization/create", "admin/create-user", "admin/set-role"])(
    "não expõe %s",
    async (path) => {
      const { cookie } = await signIn();
      expect((await post(path, {}, { cookie })).status).toBe(404);
    },
  );
});

describe("contexto do negócio", () => {
  it("não existe sem sessão", async () => {
    expect(await resolveBusinessContext(new Headers())).toEqual({ status: "signed-out" });
  });

  it("nega negócio do qual o usuário não participa, mesmo gravado na sessão", async () => {
    const { headers } = await signIn();
    const other = await createBusinessWithOwner("Loja B");
    await db.session.updateMany({ data: { activeOrganizationId: other.business.id } });
    expect(await resolveBusinessContext(headers)).toEqual({ status: "no-business" });
  });

  it("perde o acesso assim que o vínculo é removido", async () => {
    const { headers } = await signIn();
    await db.member.deleteMany();
    expect(await resolveBusinessContext(headers)).toEqual({ status: "no-business" });
  });
});

describe("isolamento entre negócios", () => {
  it("um negócio não lê os registros do outro", async () => {
    const context = await signedInContext();
    const other = await createBusinessWithOwner("Loja B");
    await db.auditLog.create({
      data: { businessId: other.business.id, entity: "deck", entityId: "secreto", action: "criou" },
    });

    const { items } = await listAudit(context);
    expect(items).toHaveLength(1);
    expect(items.some((item) => item.entityId === "secreto")).toBe(false);
  });

  it("não aceita o cursor de um registro alheio como atalho", async () => {
    const context = await signedInContext();
    const other = await createBusinessWithOwner("Loja B");
    const foreign = await db.auditLog.create({
      data: { businessId: other.business.id, entity: "deck", entityId: "secreto", action: "criou" },
    });
    const { items } = await listAudit(context, { before: String(foreign.id + 1n) });
    expect(items.some((item) => item.entityId === "secreto")).toBe(false);
  });

  it("grava sempre no negócio da sessão", async () => {
    const context = await signedInContext();
    const input = { entity: "deck", entityId: "1", action: "criou", businessId: "invasor" };
    await recordAudit(db, context, input);
    const saved = await db.auditLog.findFirstOrThrow({ where: { entityId: "1" } });
    expect(saved.businessId).toBe(context.businessId);
  });

  it("pagina sem repetir nem pular", async () => {
    const context = await signedInContext();
    for (let i = 0; i < 4; i++) await recordAudit(db, context, { entity: "deck", entityId: `d${i}`, action: "criou" });
    const first = await listAudit(context, { limit: 3 });
    const second = await listAudit(context, { limit: 3, before: first.nextCursor ?? undefined });
    expect([...first.items, ...second.items].map((i) => i.entityId).slice(0, 4)).toEqual(["d3", "d2", "d1", "d0"]);
    expect(first.items).toHaveLength(3);
    expect(second.items).toHaveLength(2);
    expect(second.nextCursor).toBeNull();
  });
});
