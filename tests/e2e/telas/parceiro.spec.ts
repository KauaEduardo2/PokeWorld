import { expect, type Page } from "@playwright/test";
import { overflow, overflowOf, violations } from "../helpers";
import { go, test } from "../screen-test";

const artwork = /official-artwork/;

const partnerIn = (page: Page) => page.getByRole("banner").getByRole("button", { name: /parceiro/ });

test("parceiro: no computador fica no menu; no celular e em janela baixa, no Painel", async ({ page }) => {
  const strip = page.getByRole("main").getByRole("button", { name: "Seu parceiro: Dragapult Chegou à forma final" });
  await expect(partnerIn(page)).toHaveAccessibleName("Seu parceiro: Dragapult. Chegou à forma final");
  await expect(strip).toBeHidden();
  for (const [width, height] of [
    [1280, 560],
    [390, 844],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(partnerIn(page)).toBeHidden();
    await expect(strip).toBeVisible();
    expect(await overflow(page), `em ${width}`).toBe(0);
    await strip.click();
    const dialog = page.getByRole("dialog", { name: "Seu parceiro: Dragapult" });
    expect(await overflowOf(dialog), `janela em ${width}`).toBe(0);
    await page.waitForTimeout(400);
    expect(await violations(page), `em ${width}`).toEqual([]);
    await dialog.screenshot({ path: `test-results/Parceiro-janela-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(strip).toBeFocused();
  }
  // No Deck Builder, o time do deck toma o lugar dele.
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "Deck Builder");
  await expect(partnerIn(page)).toBeHidden();
});

test.describe(() => {
  test.use({ shop: "parceiro" });

  test("parceiro: escolher e trocar pelo teclado, sem perder o progresso", async ({ page }) => {
    const corner = partnerIn(page);
    await expect(corner).toHaveText("Escolha seu parceiro");
    await corner.focus();
    await page.keyboard.press("Enter");
    const picker = page.getByRole("dialog", { name: "Escolha seu parceiro" });
    await expect(picker.getByRole("radio", { name: "Charmander" })).toBeFocused();
    await expect(picker.getByRole("listitem")).toHaveText([/10 entregas/, /30 entregas/]);
    await page.keyboard.press("ArrowLeft");
    await expect(picker.getByRole("radio", { name: "Gible" })).toBeChecked();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(500);
      expect(await overflowOf(picker), `em ${width}`).toBe(0);
      const cut = await picker
        .locator("label")
        .evaluateAll((labels) =>
          labels.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent),
        );
      expect(cut, `nomes cortados em ${width}`).toEqual([]);
      expect(await violations(page), `em ${width}`).toEqual([]);
      await page.screenshot({ path: `test-results/Parceiro-escolha-${width}.png` });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await picker.getByRole("button", { name: "Escolher Gible" }).click();
    await expect(picker).toHaveCount(0);
    await expect(corner).toHaveAccessibleName("Seu parceiro: Gible. Faltam 3 entregas para evoluir");
    await expect(corner).toBeFocused();
    await page.screenshot({ path: "test-results/Parceiro-menu.png" });

    await corner.click();
    await page.getByRole("dialog").screenshot({ path: "test-results/Parceiro-progresso.png" });
    await page.getByRole("dialog").getByRole("button", { name: "Trocar parceiro" }).click();
    const change = page.getByRole("dialog", { name: "Trocar parceiro" });
    await expect(change.getByRole("radio", { name: "Gible" })).toBeFocused();
    await change.getByText("Riolu").click();
    // Sem resposta do servidor, a escolha continua ali para repetir.
    await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await change.getByRole("button", { name: "Escolher Riolu" }).click();
    await expect(change.getByRole("alert")).toContainText("Sem resposta do servidor");
    await expect(change.getByRole("button", { name: "Escolher Riolu" })).toBeFocused();
    await page.unroute("**/*");
    // Já enviada, a troca não se cancela, nem com Esc repetido, que o navegador usa para fechar à força.
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 1200));
      await route.continue();
    });
    await change.getByRole("button", { name: "Escolher Riolu" }).click();
    await expect(change.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await expect(change.getByRole("alert")).toHaveCount(0);
    for (let press = 0; press < 4; press += 1) await page.keyboard.press("Escape");
    await expect(change).toBeVisible();
    await expect(change).toHaveCount(0);
    await page.unroute("**/*");
    await expect(corner).toHaveAccessibleName("Seu parceiro: Riolu. Faltam 3 entregas para evoluir");
    await page.reload();
    await expect(corner).toHaveAccessibleName(/Riolu/);
  });
});

test.describe(() => {
  test.use({ shop: "parceiro-evolui" });

  test("parceiro: evolui na décima entrega, uma vez só, mesmo sem as imagens", async ({ page }) => {
    await expect(partnerIn(page)).toHaveAccessibleName("Seu parceiro: Gible. Falta 1 entrega para evoluir");
    await page.goto("/vendas/85");
    await page.getByRole("button", { name: "Marcar como entregue" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /entreg/i })
      .last()
      .click();
    const party = page.getByRole("dialog", { name: /^Gible evoluiu para Gabite/ });
    await expect(party).toBeVisible();
    await expect(party.getByRole("button", { name: "Continuar" })).toBeFocused();
    // Atrás da janela, o menu guarda a surpresa.
    await expect(page.getByRole("banner").getByRole("button", { name: /Gible/, includeHidden: true })).toHaveCount(1);
    for (const [step, wait] of [
      ["silhueta", 1500],
      ["nova", 2600],
    ] as const) {
      await page.waitForTimeout(wait);
      await page.screenshot({ path: `test-results/Evolucao-${step}.png` });
    }
    // Sem ninguém mexer, fecha sozinha, e só então o menu mostra a forma nova.
    await expect(party).toHaveCount(0, { timeout: 9_000 });
    await expect(partnerIn(page)).toHaveAccessibleName("Seu parceiro: Gabite. Faltam 20 entregas para evoluir");

    await page.route(artwork, (route) => route.abort());
    await page.reload();
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Sem a imagem, a Poké Bola ocupa o lugar e o botão continua servindo.
    await expect(partnerIn(page).locator("svg")).toBeVisible();
    await partnerIn(page).click();
    await expect(page.getByRole("dialog", { name: "Seu parceiro: Gabite" })).toBeVisible();
  });
});

test.describe(() => {
  test.use({ shop: "parceiro-imagem" });

  test("parceiro: imagem que não responde não segura a evolução", async ({ page }) => {
    // O preparo de cada teste já abriu o Painel; a janela ainda não foi pedida ao servidor.
    await page.route(artwork, () => {});
    const party = page.getByRole("dialog", { name: /^Gible evoluiu para Gabite/ });
    await expect(party).toBeVisible();
    // Quatro segundos de espera, a animação e o fechamento sozinha.
    await expect(party).toHaveCount(0, { timeout: 15_000 });
    await expect(partnerIn(page)).toHaveAccessibleName(/^Seu parceiro: Gabite/);
  });
});

test.describe(() => {
  test.use({ shop: "parceiro-insignia" });

  test("parceiro: insígnia e evolução na mesma janela, em sequência e com menos movimento", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    const party = page.getByRole("dialog");
    await expect(party.getByRole("heading", { name: "Insígnia Primeira Jornada" })).toBeVisible();
    await expect(party.getByRole("link", { name: "Ver estojo" })).toHaveCount(0);
    await page.screenshot({ path: "test-results/Parceiro-insignia-390.png" });
    await page.keyboard.press("Escape");
    // Dois marcos de uma vez: direto à forma mais alta.
    await expect(party.getByRole("heading", { name: "Riolu evoluiu para Mega Lucario" })).toBeVisible();
    await expect(party).toHaveCount(1);
    await expect(party.getByRole("button", { name: "Continuar" })).toBeFocused();
    expect(
      await party.evaluate((dialog) => [
        dialog.getAnimations({ subtree: true }).length,
        dialog.scrollWidth - dialog.clientWidth,
      ]),
    ).toEqual([0, 0]);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Evolucao-calma-390.png" });
    await page.waitForTimeout(7500);
    await expect(party).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(party).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Seu parceiro: Mega Lucario Chegou à forma final" })).toBeVisible();
    await page.reload();
    await page.waitForTimeout(1500);
    await expect(party).toHaveCount(0);
  });
});
