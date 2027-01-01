import { expect } from "@playwright/test";
import { dashboardTitle } from "../fixtures";
import { overflow, violations } from "../helpers";
import { test } from "../screen-test";

test("insígnias: o Painel resume e leva ao estojo, que diz o que falta", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Insígnias: 6 de 8" })).toBeVisible();
  await page.getByRole("link", { name: "Ver estojo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Insígnias" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Primeira Jornada" })).toContainText(
    "Conquistada em 15 de jun. de 2026",
  );
  await expect(page.getByRole("listitem").filter({ hasText: "Comprador" })).toContainText("0 de 10");
  await expect(page.getByRole("listitem").filter({ hasText: "Coleção" })).toContainText(/\d+ de 500/);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Painel" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.getByRole("link", { name: "Voltar ao Painel" }).click();
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
});

test.describe(() => {
  test.use({ shop: "insignias" });

  test("insígnias: comemora as de antes de uma vez, e a Oficina ao concluir com tudo separado", async ({
    page,
    context,
  }) => {
    // Fechou antes de aparecer: continua guardada para a próxima abertura.
    await page.close();
    page = await context.newPage();
    await page.goto("/");
    const party = page.getByRole("dialog");
    await expect(party.getByRole("heading", { name: /^\d insígnias novas$/ })).toBeVisible();
    await expect(party).toContainText("Primeira Jornada");
    await expect(party.getByRole("button", { name: "Continuar" })).toBeFocused();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: "test-results/Comemoracao-varias.png" });
    // Sem ninguém mexer, fecha sozinha.
    await expect(party).toHaveCount(0, { timeout: 9_000 });
    // O Painel já mostra as novas, sem recarregar.
    await expect(page.getByRole("heading", { name: /^Insígnias: [1-9] de 8$/ })).toBeVisible();

    await page.goto("/vendas/84");
    await page.waitForTimeout(1500);
    await expect(party).toHaveCount(0);
    await page.getByRole("button", { name: "Marcar como concluído" }).click();
    await expect(party.getByRole("heading", { name: "Insígnia Oficina" })).toBeVisible();
    // A ação já terminou por baixo, e fechar devolve o foco ao lugar dele.
    await page.keyboard.press("Escape");
    await expect(party).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByRole("button", { name: "Marcar como entregue" })).toBeVisible();
    await page.reload();
    await page.waitForTimeout(1500);
    await expect(party).toHaveCount(0);
    await page.goto("/insignias");
    await expect(page.getByRole("listitem").filter({ hasText: "Oficina" })).toContainText("Conquistada em");
  });
});

test.describe(() => {
  test.use({ shop: "insignias-calma" });

  test("insígnias: com menos movimento e no celular, a comemoração espera a digitação e não fecha sozinha", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/cartas");
    const search = page.getByLabel(/^Buscar/);
    await search.fill("drag");
    await page.waitForTimeout(1500);
    const party = page.getByRole("dialog");
    await expect(party).toHaveCount(0);
    // Voltou a digitar enquanto o servidor respondia: a comemoração espera de novo, em vez de abrir por cima.
    await page.route("**/cartas**", async (route) => {
      if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 800));
      await route.continue();
    });
    const asked = page.waitForRequest((request) => request.method() === "POST");
    await search.blur();
    await asked;
    await search.focus();
    await page.waitForTimeout(2000);
    await expect(party).toHaveCount(0);
    await search.blur();
    await expect(party).toBeVisible();
    expect(
      await party.evaluate((dialog) => [
        dialog.getAnimations({ subtree: true }).length,
        dialog.scrollWidth - dialog.clientWidth,
      ]),
    ).toEqual([0, 0]);
    expect(await overflow(page)).toBe(0);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Comemoracao-calma-320.png" });
    await page.waitForTimeout(7500);
    await expect(party).toBeVisible();
    await party.getByRole("link", { name: "Ver estojo" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Insígnias" })).toBeVisible();
    await expect(party).toHaveCount(0);
  });
});
