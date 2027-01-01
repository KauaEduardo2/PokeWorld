import { expect } from "@playwright/test";
import { violations } from "../helpers";
import { go, test } from "../screen-test";

test.describe(() => {
  test.use({ shop: "cartas" });

  test("cartas: busca, custo pelo teclado e carta ampliada", async ({ page }) => {
    await go(page, "Cartas");
    await page.getByLabel("Situação").selectOption("padrao-em-aberto");
    await expect(page.getByRole("status")).toHaveText("1 carta");
    await page.getByRole("button", { name: "Limpar filtros" }).click();
    // O aviso do topo liga e desliga o mesmo filtro.
    const pending = page.getByRole("button", { name: "1 carta em aberto no custo padrão" });
    await pending.click();
    await expect(pending).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText("1 carta");
    await pending.click();
    await expect(page.getByLabel("Situação")).toHaveValue("");

    await page.getByLabel(/^Buscar/).fill("mega absol");
    await expect(page).toHaveURL(/busca=mega\+absol/);
    const cost = page.getByLabel("Custo de Mega Absol ex, em reais");
    await expect(cost).toHaveValue("5,00");
    await expect(page.getByRole("paragraph").filter({ hasText: /^Custo padrão$/ })).toBeVisible();
    await cost.fill("10.50");
    await cost.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "12,50" })).toBeVisible();
    await expect(cost).toHaveValue("10.50");
    await cost.fill("35,5");
    await cost.press("Enter");
    await expect(cost).toHaveValue("35,50");
    await expect(cost).toBeFocused();
    await page.reload();
    await expect(cost).toHaveValue("35,50");
    await expect(page.getByRole("paragraph").filter({ hasText: /^Custo padrão$/ })).toHaveCount(0);
    // Apagar volta ao padrão.
    await cost.fill("");
    await cost.press("Enter");
    await expect(cost).toHaveValue("5,00");

    await page.waitForTimeout(300);
    await go(page, "Cartas");
    await expect(page.getByLabel(/^Buscar/)).toHaveValue("");
    await page.getByLabel(/^Buscar/).pressSequentially("mega absol", { delay: 15 });
    await expect(page.getByRole("status")).toHaveText("1 carta");
    await expect(page.getByLabel(/^Buscar/)).toHaveValue("mega absol");

    const enlarge = page.getByRole("button", { name: /^Ampliar Mega Absol/ });
    await enlarge.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("link", { name: /em Mega Gardevoir ex/ })).toBeVisible();
    const liga = dialog.getByRole("link", {
      name: /^Ver preço na Liga Pokémon ?: Mega Absol ex MEG 086 \(abre em outra aba\)$/,
    });
    await expect(liga).toHaveAttribute(
      "href",
      /view=cards\/card&card=Mega%20Absol%20ex%20\(086%2F132\)&ed=MEG&num=086$/,
    );
    await expect(liga).toHaveAttribute("target", "_blank");
    await page.waitForTimeout(500);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Carta-ampliada.png" });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(enlarge).toBeFocused();
  });
});

test("busca: digitar logo após clicar no menu não perde letras", async ({ page }) => {
  await page.goto("/cartas?busca=mega+absol");
  const field = page.getByLabel(/^Buscar/);
  // A falha dependia do momento em que a navegação terminava; uma tentativa só não a mostraria.
  for (let attempt = 0; attempt < 10; attempt++) {
    await go(page, "Cartas");
    await expect(field).toHaveValue("");
    await field.pressSequentially("mega absol", { delay: 15 });
    await page.waitForTimeout(600);
    await expect(field).toHaveValue("mega absol");
    await expect(page.getByRole("status")).toHaveText("1 carta");
  }
});
