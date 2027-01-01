import { expect } from "@playwright/test";
import { checkScreen, overflow, violations } from "../helpers";
import { go, test } from "../screen-test";

test("painel: o clima troca com o deck", async ({ page }) => {
  const lucario = page.getByRole("button", { name: /Mega Lucario ex/ });
  await lucario.click();
  await expect(lucario).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: "Carta Mega Lucario ex" })).toBeVisible();

  await checkScreen(page, "Painel");
});

test("cabeçalho: altura certa no celular, e Sair cabe em janela baixa", async ({ page }) => {
  const header = page.getByRole("banner");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    // As páginas que ocupam a tela descontam esta altura (`--chrome`).
    expect((await header.boundingBox())?.height, `em ${width}`).toBe(148);
    expect(await overflow(page), `em ${width}`).toBe(0);
  }

  await page.setViewportSize({ width: 1280, height: 560 });
  await expect(header.getByRole("button", { name: "Sair" })).toBeInViewport({ ratio: 1 });
});

for (const [path, name, heading] of [
  ["/vendas", "Vendas", "Vendas"],
  ["/vendas/nova", "Venda-nova", "Nova venda"],
  ["/vendas/86", "Venda", "Mega Gardevoir ex"],
  ["/vendas/86/editar", "Venda-editar", "Editar venda"],
  ["/vendas/84/montagem", "Montagem", "Mega Lucario ex"],
  ["/estoque", "Estoque", "Estoque"],
  ["/estoque?modo=adicionar", "Estoque-adicionar", "Estoque"],
  ["/estoque/compras?orcamentos=1", "Compras", "Lista de compras"],
  ["/estoque/fichario?pagina=2", "Fichario", "Fichário"],
  ["/insignias", "Insignias", "Insígnias"],
  ["/cartas", "Cartas", "Cartas"],
  ["/wishlist", "Wishlist", "Wishlist"],
  ["/deck-builder", "Deck-builder", "Deck Builder"],
] as const) {
  test(`tela ${name}: imagens carregam, nada estoura e é acessível`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    if (name === "Venda") await expect(page.getByText(/^Venda 86/)).toBeVisible();
    await checkScreen(page, name);
  });
}

test("dropdown: abre para baixo quando há lugar, mesmo com mais espaço acima", async ({ page }) => {
  await go(page, "Vendas");
  for (const size of [390, 1440]) {
    await page.setViewportSize({ width: size, height: 900 });
    for (const label of ["Período", "Situação"]) {
      const field = page.getByLabel(label);
      // Deixa o campo na metade de baixo da janela, com lugar de sobra para a lista.
      await field.evaluate((select) =>
        window.scrollBy(0, select.getBoundingClientRect().bottom - (window.innerHeight - 320)),
      );
      await field.click();
      const first = field.locator("option").first();
      await expect(first).toBeFocused();
      const closed = (await field.boundingBox())!;
      expect((await first.boundingBox())!.y, `${label} em ${size}`).toBeGreaterThanOrEqual(closed.y + closed.height);
      await page.keyboard.press("Escape");
    }
  }
});

test("dropdown: a lista aberta segue o design e funciona pelo teclado", async ({ page }) => {
  await go(page, "Vendas");
  const field = page.getByLabel("Situação");
  const width = async () => (await field.boundingBox())!.width;
  const before = await width();
  for (const size of [390, 1440]) {
    await page.setViewportSize({ width: size, height: 900 });
    await field.click();
    await expect(field.locator("option").first()).toBeFocused();
    expect(await field.evaluate((select) => getComputedStyle(select, "::picker(select)").borderRadius)).toBe("14px");
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: `test-results/Dropdown-${size}.png` });
    await page.keyboard.press("Escape");
    await expect(field).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(field.locator("option").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("quote");
  await expect(page).toHaveURL(/situacao=quote/);
  expect(await width()).toBe(before);

  await go(page, "Cartas");
  await page.getByLabel("Expansão").click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/Dropdown-longo.png" });
});

test.describe(() => {
  test.use({ shop: "vazia" });

  test("negócio sem vendas: as telas abrem e levam à primeira", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Nenhuma venda ainda" })).toBeVisible();
    await checkScreen(page, "Painel-vazio");
    await go(page, "Vendas");
    await expect(page.getByRole("heading", { name: "Nenhuma venda ainda" })).toBeVisible();
    await checkScreen(page, "Vendas-sem-nenhuma");
    await page.getByRole("link", { name: "Criar a primeira venda" }).click();
    await page.getByLabel("Nome do deck").fill("Mega Lucario");
    await page.getByLabel("Valor da venda, em reais").fill("299");
    await page.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(page.getByText(/^Venda 1,/)).toBeVisible();

    // Só com canceladas, as telas dizem isso e mostram onde elas estão.
    await go(page, "Vendas");
    await page.getByRole("button", { name: /^Cancelar venda 1,/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
    await expect(page.getByRole("heading", { name: "Nenhuma venda ativa" })).toBeVisible();
    await page.getByRole("button", { name: "Ver canceladas" }).click();
    await expect(page.getByRole("link", { name: /venda 1$/ })).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "Painel" }).click();
    await expect(page.getByRole("heading", { name: "Nenhuma venda ativa" })).toBeVisible();
  });
});

test("menu: todos os itens cabem no celular", async ({ page }) => {
  for (const width of [320, 360, 375]) {
    await page.setViewportSize({ width, height: 740 });
    const links = await page.getByRole("navigation").getByRole("link").all();
    expect(links).toHaveLength(6);
    for (const link of links) {
      const box = (await link.boundingBox())!;
      expect(box.x + box.width, `menu em ${width}`).toBeLessThanOrEqual(width);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth), `texto do menu em ${width}`).toBe(true);
    }
  }
});
