import { expect, type Page } from "@playwright/test";
import { checkScreen, loseResponses, violations } from "../helpers";
import { go, test } from "../screen-test";

/** A lista de compras aberta, com o que os testes dela mexem. */
async function openShopping(page: Page) {
  await page.goto("/estoque/compras");
  await expect(page.getByRole("heading", { level: 1, name: "Lista de compras" })).toBeVisible();
  const total = page.getByText(/^\d+ cartas? para comprar$/);
  /** A carta pedida ou a primeira ainda sem marcar. Guarda o nome: depois de comprada, a primeira passa a ser outra. */
  async function nextCard(wanted?: string) {
    const first = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("button", { name: /^Comprei / }) })
      .first();
    const name = wanted ?? (await first.getByRole("heading").textContent())!;
    const card = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name, exact: true }) })
      .first();
    const missing = Number((await card.getByText(/^Faltam? \d+ de/).textContent())!.match(/\d+/)![0]);
    return { card, name, missing };
  }
  return {
    count: async () => Number((await total.textContent())!.match(/\d+/)![0]),
    nextCard,
    bar: page.getByRole("region", { name: "Cartas marcadas" }),
    list: page.getByRole("group", { name: "Cartas para comprar" }),
    dialog: page.getByRole("dialog"),
  };
}

test.describe(() => {
  test.use({ shop: "compras" });

  test("compras: marca, confere e registra; o custo muda, e desfazer volta tudo", async ({ page }) => {
    const { count, nextCard, bar, dialog } = await openShopping(page);
    const before = await count();
    const { card, name, missing } = await nextCard();

    // Marcar leva o foco ao valor; desmarcar o devolve ao botão.
    await card.getByRole("button", { name: /^Comprei / }).press("Enter");
    await expect(card.getByLabel(/^Paguei por carta/)).toBeFocused();
    await expect(card.getByLabel(/^Quantas comprei/)).toHaveValue(String(missing));
    await card.getByRole("button", { name: /^Não comprei/ }).click();
    await expect(card.getByRole("button", { name: /^Comprei / })).toBeFocused();
    await card.getByRole("button", { name: /^Comprei / }).click();
    await card.getByRole("button", { name: /^Comprei mais uma/ }).click();
    await checkScreen(page, "Compras-marcada");

    await bar.getByRole("button", { name: "Conferir compra" }).click();
    await dialog.getByRole("button", { name: "Registrar compra" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Use o formato 12,50. Se foi de graça, 0.");
    await expect(dialog.getByLabel(/^Paguei por carta/)).toBeFocused();
    await dialog.getByLabel(/^Paguei por carta/).fill("7,35");
    await dialog.getByLabel(/^Frete/).fill("12,00");
    await expect(dialog.getByText(/ para R\$\s7,35$/)).toBeVisible();
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Compras-conferir.png" });
    await dialog.getByRole("button", { name: "Registrar compra" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: `Compra 1 registrada. ${missing + 1} cartas entraram no estoque.` }),
    ).toBeFocused();
    await expect.poll(count).toBe(before - missing);
    await expect(bar).toHaveCount(0);

    // O custo novo vale na hora em Cartas, sem recarregar.
    await go(page, "Cartas");
    await page.getByLabel(/^Buscar/).fill(name);
    const costs = page.getByLabel(`Custo de ${name}, em reais`);
    await expect(costs.first()).toBeVisible();
    expect(await costs.evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value))).toContain(
      "7,35",
    );
    await go(page, "Estoque");
    await page.getByRole("button", { name: "Entradas e saídas" }).click();
    await expect(dialog.getByText(/^Compra 1, /)).toHaveCount(1);
    await page.keyboard.press("Escape");

    await page.getByRole("link", { name: "Comprar" }).click();
    await page.getByRole("button", { name: "Compras feitas" }).click();
    await dialog.getByText("Ver cartas").click();
    await expect(dialog.getByText("R$ 7,35 cada")).toBeVisible();
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Compras-feitas.png" });
    await dialog.getByRole("button", { name: "Desfazer a compra 1" }).click();
    await dialog.getByRole("button", { name: "Desfazer compra" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Compra 1 desfeita. O estoque e os custos voltaram ao que eram." }),
    ).toBeFocused();
    await expect.poll(count).toBe(before);
  });
});

test.describe(() => {
  test.use({ shop: "compras-falha" });

  test("compras: resposta perdida não registra duas vezes, e desistir dela começa outra compra", async ({ page }) => {
    const { count, nextCard, bar, list, dialog } = await openShopping(page);
    const register = dialog.getByRole("button", { name: "Registrar compra" });
    async function buyNext(wanted?: string) {
      const next = await nextCard(wanted);
      await next.card.getByRole("button", { name: /^Comprei / }).click();
      await next.card.getByLabel(/^Paguei por carta/).fill("1,00");
      await bar.getByRole("button", { name: "Conferir compra" }).click();
      await register.click();
      return next;
    }
    const registered = (number: number) => page.getByRole("status").filter({ hasText: `Compra ${number} registrada.` });
    const before = await count();

    let reconnect = await loseResponses(page, "**/estoque/compras*");
    const first = await buyNext();
    await expect(dialog.getByRole("alert")).toContainText("Sem resposta do servidor");
    await reconnect();
    await register.click();
    await expect(registered(1)).toBeFocused();
    await expect.poll(count).toBe(before - first.missing);

    // Aqui a pessoa desiste e desmarca a carta, que já entrou no estoque: a próxima não é repetição.
    reconnect = await loseResponses(page, "**/estoque/compras*");
    // Riolu não está em nenhum deck concluído, que ficaria com parte das cópias.
    const { card } = await buyNext("Riolu");
    await expect(dialog.getByRole("alert")).toContainText("Sem resposta do servidor");
    await reconnect();
    await dialog.getByRole("button", { name: "Voltar" }).click();
    await expect(card.getByText("Não falta mais")).toBeVisible();
    await card.getByRole("button", { name: /^Não comprei/ }).click();
    await expect(list).toBeFocused();
    await buyNext();
    await expect(registered(3)).toBeFocused();

    // O "voltar" reabre a lista como estava antes da compra: ela precisa se atualizar.
    const after = await count();
    await go(page, "Cartas");
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: "Lista de compras" })).toBeVisible();
    await expect.poll(count).toBe(after);
  });
});

test("compras: orçamentos entram a pedido, e a lista é copiada", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await go(page, "Estoque");
  await page.getByRole("link", { name: "Comprar" }).click();
  const { count } = await openShopping(page);
  const before = await count();
  const quotes = page.getByRole("button", { name: /^✓?\s*Incluir orçamentos/ });
  await quotes.click();
  await expect(quotes).toHaveAttribute("aria-pressed", "true");
  expect(await count()).toBeGreaterThan(before);
  await quotes.click();
  await expect.poll(count).toBe(before);

  await page.getByRole("button", { name: "Copiar lista" }).click();
  await expect(page.getByRole("button", { name: "✓ Lista copiada" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`Total Cards: ${before}`);
});

test("compras: sair com carta marcada pede confirmação, na lista e na imagem", async ({ page }) => {
  const { nextCard, bar, list, dialog } = await openShopping(page);
  const { card } = await nextCard();
  await card.getByRole("button", { name: /^Comprei / }).click();
  const leave = page.getByRole("navigation").getByRole("link", { name: "Vendas" });
  await leave.click();
  await dialog.getByRole("button", { name: "Continuar editando" }).click();
  await page.getByRole("button", { name: "Gerar imagem" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Imagem da lista de compras" })).toBeVisible();
  await leave.click();
  await dialog.getByRole("button", { name: "Continuar editando" }).click();
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await bar.getByRole("button", { name: "Desmarcar tudo" }).click();
  await expect(list).toBeFocused();
});

test("compras: a carta ampliada explica a conta e a imagem usa a lista", async ({ page }) => {
  await page.goto("/estoque/compras");
  await page
    .getByRole("button", { name: /^Ver (?!compras)/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Quem precisa" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Liga Pokémon/ })).toHaveAttribute(
    "href",
    /^https:\/\/www\.ligapokemon\.com\.br\//,
  );
  await page.waitForTimeout(500);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Compras-carta.png" });
  await page.keyboard.press("Escape");
  await page.getByLabel(/^Buscar/).fill("nada disso");
  await expect(page.getByRole("heading", { name: "Nenhuma carta com esses filtros" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Gerar imagem" })).toBeDisabled();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await page.getByRole("button", { name: "Gerar imagem" }).click();
  await expect(page.getByRole("img", { name: /^Cartas para comprar: \d/ })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lista de compras" })).toBeVisible();
});
