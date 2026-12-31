import { describe, expect, it } from "vitest";
import { firstAccessSchema } from "./first-access";

const valid = { name: "Ana", email: "ana@teste.local", password: "uma senha longa", businessName: "Loja" };

describe("dados do primeiro acesso", () => {
  it("normaliza espaços e maiúsculas do e-mail", () => {
    expect(firstAccessSchema.parse({ ...valid, email: "  ANA@Teste.Local " }).email).toBe("ana@teste.local");
  });

  it("não altera a senha", () => {
    expect(firstAccessSchema.parse({ ...valid, password: "  Com Espaços  " }).password).toBe("  Com Espaços  ");
  });

  it.each([
    ["nome vazio", { name: "  " }],
    ["e-mail inválido", { email: "ana" }],
    ["senha curta", { password: "12345678901" }],
    ["senha longa demais", { password: "a".repeat(129) }],
    ["negócio sem nome", { businessName: "" }],
  ])("recusa %s", (_, change) => {
    expect(firstAccessSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});
