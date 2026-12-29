import { expect, test } from "@playwright/test";
import { testAdmin } from "./fixtures";
import { overflow, signIn, violations } from "./helpers";

test("sem login, o painel leva à entrada", async ({ page }) => {
  const response = await page.goto("/");
  await expect(page).toHaveURL("/entrar");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(await response?.text()).not.toContain(testAdmin.businessName);
});

test("senha errada explica e mantém a pessoa na entrada", async ({ page }) => {
  await signIn(page, "senha-errada-123");
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeFocused();
  expect(await violations(page)).toEqual([]);
});

test("entra pelo teclado, continua após recarregar e sai", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").focus();
  await page.keyboard.type(testAdmin.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(testAdmin.password);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Resultado de dezembro" })).toBeVisible();
  await expect(page.getByText(testAdmin.businessName)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Resultado de dezembro" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/");
  await expect(page).toHaveURL("/entrar");
});

test("cabe no celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/entrar");
  expect(await overflow(page)).toBe(0);
  await page.screenshot({ path: "test-results/entrar-390.png" });
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Resultado de dezembro" })).toBeVisible();
  expect(await overflow(page)).toBe(0);
  await page.screenshot({ path: "test-results/painel-390.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/painel-1440.png" });
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.screenshot({ path: "test-results/entrar-1440.png" });
});
