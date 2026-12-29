import { expect, test, type Page } from "@playwright/test";
import { checkScreen, overflow, violations } from "./helpers";

test.setTimeout(60_000);

async function go(page: Page, name: string) {
  await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Resultado de dezembro" })).toBeVisible();
});

test("painel: o clima troca com o deck", async ({ page }) => {
  const lucario = page.getByRole("button", { name: /Mega Lucario ex/ });
  await lucario.click();
  await expect(lucario).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: "Carta Mega Lucario ex" })).toBeVisible();

  await checkScreen(page, "Painel");
});

for (const [path, name, heading] of [
  ["/vendas", "Vendas", "Vendas"],
  ["/vendas/nova", "Venda-nova", "Nova venda"],
  ["/vendas/86", "Venda", "Mega Gardevoir ex"],
  ["/decks", "Decks", "Decks"],
  ["/decks/gholdengo", "Deck", "Gholdengo ex"],
  ["/decks/mega-gardevoir/editar", "Deck-editar", "Editar deck"],
  ["/decks/importar", "Deck-importar", "Importar lista"],
  ["/cartas", "Cartas", "Cartas"],
] as const) {
  test(`tela ${name}: imagens carregam, nada estoura e é acessível`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    if (name === "Venda") await expect(page.getByText(/^Venda 86/)).toBeVisible();
    await checkScreen(page, name);
  });
}

test("cartas: busca, custo pelo teclado e carta ampliada", async ({ page }) => {
  await go(page, "Cartas");
  await page.getByLabel("Situação").selectOption("sem-custo");
  await expect(page.getByRole("status")).toHaveText("2 cartas");
  await page.getByRole("button", { name: "Limpar filtros" }).click();

  await page.getByLabel(/^Buscar/).fill("mega absol");
  await expect(page).toHaveURL(/busca=mega\+absol/);
  const cost = page.getByLabel("Custo de Mega Absol ex, em reais");
  await cost.fill("10.50");
  await cost.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "12,50" })).toBeVisible();
  await expect(cost).toHaveValue("10.50");
  await cost.fill("35,5");
  await cost.press("Enter");
  await expect(cost).toHaveValue("35,50");
  await expect(cost).toBeFocused();

  await page.waitForTimeout(300);
  await go(page, "Cartas");
  await expect(page.getByLabel(/^Buscar/)).toHaveValue("");
  await page.getByLabel(/^Buscar/).pressSequentially("mega absol", { delay: 15 });
  await expect(page.getByRole("status")).toHaveText("1 carta");
  await expect(page.getByLabel(/^Buscar/)).toHaveValue("mega absol");

  const enlarge = page.getByRole("button", { name: /^Ampliar Mega Absol/ });
  await enlarge.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link", { name: /Mega Gardevoir ex/ })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Carta-ampliada.png" });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(enlarge).toBeFocused();
});

test("venda: só confirma com custos completos, e o custo congela", async ({ page }) => {
  await go(page, "Decks");
  // Clica no canto da cena, longe do nome: o bloco inteiro abre o deck.
  await page.getByRole("listitem").filter({ hasText: "Mega Gardevoir ex" }).click({ position: { x: 300, y: 20 } });
  await expect(page).toHaveURL("/decks/mega-gardevoir");
  await page.getByRole("link", { name: "Vender" }).click();
  await page.getByLabel("Cliente").fill("Teste");
  const price = page.getByLabel("Valor da venda, em reais");
  await expect(price).toHaveValue("319,90");
  await page.getByLabel("Deck", { exact: true }).selectOption("gholdengo");
  await expect(price).toHaveValue("259,00");
  await page.getByLabel("Deck", { exact: true }).selectOption("mega-gardevoir");
  await price.fill("abc");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(price).toBeFocused();
  await price.fill("319,90");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();

  const confirm = page.getByRole("button", { name: "Receber e confirmar" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("link", { name: "Preencher custos" }).click();
  await page.getByLabel("Custo de Mega Absol ex, em reais").fill("20,00");
  await page.getByLabel("Custo de Mega Absol ex, em reais").press("Tab");
  // A lista filtrada perde a carta assim que ela ganha custo.
  await expect(page.getByLabel("Custo de Mega Absol ex, em reais")).toHaveCount(0);

  await go(page, "Vendas");
  await page.getByLabel(/^Buscar/).fill("teste");
  await page.getByRole("link", { name: /^Mega Gardevoir ex\s*, venda/ }).click();
  await confirm.click();
  await page.getByText("Dinheiro", { exact: true }).click();
  await page.getByRole("button", { name: "Confirmar venda" }).click();
  await expect(page.getByText(/^Dinheiro, 28 de dez/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByText("-R$")).toHaveCount(1); // só o custo; taxa e envio são zero
  const profit = page.locator("dl").filter({ hasText: "Valor da venda" }).locator("dd").last();
  const before = await profit.textContent();

  await go(page, "Cartas");
  await page.getByLabel(/^Buscar/).fill("mega absol");
  await page.getByLabel("Custo de Mega Absol ex, em reais").fill("99,00");
  await page.getByLabel("Custo de Mega Absol ex, em reais").press("Enter");
  await go(page, "Vendas");
  await page.getByLabel(/^Buscar/).fill("teste");
  await page.getByRole("link", { name: /^Mega Gardevoir ex\s*, venda/ }).click();
  await expect(profit).toHaveText(before!);

  await page.getByRole("button", { name: "Começar a montar" }).click();
  await page.getByRole("button", { name: "Marcar como entregue" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Entregue" })).toHaveAttribute("aria-current", "step");
});

test("importar: dúvida fica para a pessoa, e o deck guarda o que faltou", async ({ page }) => {
  await go(page, "Decks");
  await page.getByRole("link", { name: "Importar lista" }).click();
  await page.getByLabel("Lista", { exact: true }).fill("4 Dreepy TWM 128\n3 Boss's Orders PAL 172\nlinha solta");
  await page.getByRole("button", { name: "Ler lista" }).click();
  await expect(page.getByText("2 linhas precisam de você.")).toBeVisible();
  await page.getByRole("radio", { name: /MEG 114/ }).check({ force: true });
  await expect(page.getByText("1 linha precisa de você.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await overflow(page)).toBe(0);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Importada-390.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/Importada-1440.png", fullPage: true });

  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Salvar deck" }).click();
  await expect(page.getByLabel("Nome")).toBeFocused();
  await page.getByLabel("Nome").fill("Deck de teste");
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByLabel("Nome")).toHaveValue("Deck de teste");
  await page.getByLabel("Preço de venda, em reais").fill("100");
  await page.getByRole("button", { name: "Salvar deck" }).click();
  await expect(page).toHaveURL("/decks/deck-de-teste");
  await expect(page.getByText(/sem carta definida: linha solta/)).toBeVisible();
  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL("/decks/deck-de-teste-copia/editar");
});
