import { expect } from "@playwright/test";
import { overflow, violations } from "../helpers";
import { go, test } from "../screen-test";

test("formulário de venda: avisa antes de descartar o que foi digitado", async ({ page }) => {
  await page.goto("/vendas/nova");
  const dialog = page.getByRole("dialog", { name: "Sair sem salvar" });
  const cancel = page.locator("form").getByRole("link", { name: "Cancelar" });
  const list = page.getByLabel("Lista do deck");
  await list.fill("4 Dreepy TWM 128");

  for (const link of [
    cancel,
    page.getByRole("link", { name: "Todas as vendas" }),
    page.getByRole("navigation").getByRole("link", { name: "Cartas" }),
  ]) {
    await link.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
    await expect(list).toHaveValue("4 Dreepy TWM 128");
  }

  await cancel.click();
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await overflow(page)).toBe(0);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Sair-sem-salvar-390.png" });
  await dialog.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vendas" })).toBeVisible();

  // Encerrar a sessão também espera a confirmação. A resposta é simulada: a sessão é a mesma dos outros testes.
  let signOuts = 0;
  let nativePrompts = 0;
  await page.route("**/api/auth/sign-out", (route) => {
    signOuts++;
    return route.fulfill({ json: { success: true } });
  });
  page.on("dialog", (prompt) => {
    nativePrompts++;
    return prompt.accept();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("link", { name: "Nova venda" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Ana");
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await dialog.getByRole("button", { name: "Continuar editando" }).click();
  await expect(page.getByLabel("Cliente", { exact: true })).toHaveValue("Ana");
  expect(signOuts).toBe(0);
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await dialog.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page).not.toHaveURL(/vendas/);
  expect([signOuts, nativePrompts]).toEqual([1, 0]);
  await go(page, "Vendas");

  // Sem mudança, ou com a mudança desfeita, não há o que avisar.
  await page.getByRole("link", { name: "Nova venda" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Ana");
  await page.getByLabel("Cliente", { exact: true }).fill("");
  await cancel.click();
  await expect(page.getByRole("heading", { level: 1, name: "Vendas" })).toBeVisible();
});

test.describe(() => {
  test.use({ shop: "nova-venda" });

  test("nova venda: o nome traz o Pokémon, e a dúvida da lista fica para a pessoa", async ({ page }) => {
    await go(page, "Vendas");
    await page.getByRole("link", { name: "Nova venda" }).click();
    await expect(page.getByLabel(/Taxas|Envio/)).toHaveCount(0);
    const art = page.locator('form img[src*="official-artwork"]');
    await expect(art).toHaveCount(0);

    await page.getByRole("button", { name: "Salvar orçamento" }).click();
    const name = page.getByLabel("Nome do deck");
    await expect(name).toBeFocused();
    await name.fill("Mega Lucario");
    await expect(art).toHaveAttribute("src", /10059\.png/);
    await name.fill("Dragapult Ex");
    await expect(art).toHaveAttribute("src", /887\.png/);

    const list = page.getByLabel("Lista do deck");
    await list.fill("4 Dreepy TWM 128\n3 Boss's Orders PAL 172\nlinha solta");
    await expect(page.getByText("2 linhas precisam de você.")).toBeVisible();
    await page.getByRole("radio", { name: /MEG 114/ }).check({ force: true });
    await expect(page.getByText("1 linha precisa de você.")).toBeVisible();
    // A escolha continua valendo quando outra linha entra antes dela.
    await list.fill("1 Budew PRE 4\n4 Dreepy TWM 128\n3 Boss's Orders PAL 172\nlinha solta");
    await expect(page.getByText("Escolhida")).toBeVisible();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await overflow(page)).toBe(0);
      expect(await violations(page)).toEqual([]);
      await page.screenshot({ path: `test-results/Importada-${width}.png`, fullPage: true });
    }

    // Uma lista nova não herda a escolha da anterior.
    const pasted = await list.inputValue();
    await list.fill("");
    await page.getByRole("button", { name: "Usar um exemplo" }).click();
    await expect(list).toBeFocused();
    await expect(page.getByText("Escolhida")).toHaveCount(0);
    await list.fill(pasted);
    await page.getByRole("radio", { name: /MEG 114/ }).check({ force: true });

    const price = page.getByLabel("Valor da venda, em reais");
    await price.fill("abc");
    await page.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(price).toBeFocused();
    await price.fill("100");
    await page.getByLabel("Entregar até").fill("0026-12-01");
    await page.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(page.getByText("Confira o ano.")).toBeVisible();
    await page.getByLabel("Entregar até").fill("");
    await page.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dragapult Ex" })).toBeVisible();
    await expect(page.getByText(/sem carta definida: linha solta/)).toBeVisible();

    await page.getByRole("link", { name: "Definir cartas" }).click();
    await expect(page.getByText("Escolhida")).toBeVisible();
    await list.fill("4 Dreepy TWM 128");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dragapult Ex" })).toBeVisible();
    await expect(page.getByText(/sem carta definida/)).toHaveCount(0);

    // Gravada de verdade: continua igual depois de recarregar, na página e na lista.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Dragapult Ex" })).toBeVisible();
    await expect(page.getByText(/^Venda 88/)).toBeVisible();
    await page.getByText("Lista original").click();
    await expect(page.locator("pre")).toHaveText("4 Dreepy TWM 128");
    await go(page, "Vendas");
    await expect(page.getByRole("link", { name: /venda 88$/ })).toHaveCount(1);
  });
});

test("importação: acha a impressão pedida e mostra a imagem da energia", async ({ page }) => {
  await page.goto("/vendas/nova");
  await page
    .getByLabel("Lista do deck")
    .fill("1 Fezandipiti ex ASC 142\n3 Psychic Energy MEE 13\n3 Psychic Energy MEE 5");
  await expect(page.getByText("7 cartas lidas. Todas definidas.")).toBeVisible();
  const rows = page.getByRole("list", { name: "Cartas da lista" }).locator("li");
  for (const [position, image] of [/me02\.5%2F142/, /MEE_013/, /MEE_005/].entries()) {
    const picture = rows.nth(position).locator("img");
    await expect(picture).toHaveAttribute("src", image);
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), {
        timeout: 20_000,
      })
      .toBe(true);
  }
});

test.describe(() => {
  test.use({ shop: "entrega" });

  test("venda: avisa do custo padrão antes da entrega, e o custo congela", async ({ page }) => {
    await go(page, "Vendas");
    await page.getByRole("link", { name: /venda 86$/ }).click();
    // Clique duplo avança uma etapa só.
    await page.getByRole("button", { name: "Começar a montar" }).dblclick();
    await expect(page.getByRole("listitem").filter({ hasText: "Em montagem" })).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    // Nada foi separado na tela de montagem: avisa, mas não impede.
    await page.getByRole("button", { name: "Marcar como concluído" }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Falta separar 60 cartas" })).toBeVisible();
    await page.getByRole("button", { name: "Concluir mesmo assim" }).click();
    const deliver = page.getByRole("button", { name: "Marcar como entregue" });
    await deliver.click();
    await expect(page.getByRole("dialog").getByText("1 carta está com o custo padrão.")).toBeVisible();
    await page.getByRole("button", { name: "Voltar", exact: true }).click();
    await page.getByRole("link", { name: "Ajustar custos" }).click();
    await page.getByLabel("Custo de Mega Absol ex, em reais").fill("20,00");
    await page.getByLabel("Custo de Mega Absol ex, em reais").press("Tab");
    // A lista filtrada perde a carta assim que ela ganha custo próprio.
    await expect(page.getByLabel("Custo de Mega Absol ex, em reais")).toHaveCount(0);

    await go(page, "Vendas");
    await page.getByRole("link", { name: /venda 86$/ }).click();
    await deliver.click();
    await expect(page.getByLabel("Tirar as cartas do estoque")).toBeChecked();
    await expect(
      page.getByRole("dialog").getByText(/^Faltam? \d+ cartas? no estoque\. Sai só o que houver\.$/),
    ).toBeVisible();
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Entrega-estoque.png" });
    await page.getByRole("button", { name: "Confirmar entrega" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Entregue" })).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("link", { name: "Editar" })).toHaveCount(0);
    const profit = page.locator("dl").filter({ hasText: "Valor da venda" }).locator("dd").last();
    const before = await profit.textContent();

    await go(page, "Cartas");
    await page.getByLabel(/^Buscar/).fill("mega absol");
    await page.getByLabel("Custo de Mega Absol ex, em reais").fill("99,00");
    await page.getByLabel("Custo de Mega Absol ex, em reais").press("Enter");
    await go(page, "Vendas");
    await page.getByRole("link", { name: /venda 86$/ }).click();
    await expect(profit).toHaveText(before!);
    await page.reload();
    await expect(profit).toHaveText(before!);

    await page.route("**/vendas/86", async (route) => {
      if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await page.getByRole("button", { name: "Cancelar venda" }).click();
    // Sem a pergunta à vista, ainda não dá para confirmar.
    await expect(page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    // As cartas só voltam ao estoque quando a pessoa diz que voltaram.
    const returned = page.getByRole("dialog").getByLabel(/^As cartas voltaram: devolver \d+ ao estoque$/);
    await expect(returned).not.toBeChecked();
    await returned.check();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
    await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancelar venda" })).toHaveCount(0);
    await go(page, "Estoque");
    await page.getByRole("button", { name: "Entradas e saídas" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Devolução da venda 86" }).first()).toBeVisible();
  });
});

test.describe(() => {
  test.use({ shop: "duas-abas" });

  test("venda aberta em duas abas: a antiga avisa em vez de apagar, e a falha não perde o que foi digitado", async ({
    page,
    context,
  }) => {
    await page.goto("/vendas/86/editar");
    const customer = page.getByLabel("Cliente", { exact: true });
    await expect(customer).toBeVisible();

    const other = await context.newPage();
    await other.goto("/vendas/86/editar");
    await other.getByLabel("Cliente", { exact: true }).fill("Aba nova");
    await other.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(other.getByText("para Aba nova")).toBeVisible();

    await customer.fill("Aba antiga");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "mudou em outra aba" })).toBeVisible();
    await expect(customer).toHaveValue("Aba antiga");
    expect(await violations(page)).toEqual([]);

    // Voltar para uma aba parada mostra o que mudou nas outras, sem recarregar à mão.
    const idle = await context.newPage();
    await idle.clock.install();
    await idle.goto("/vendas/85");
    await expect(idle.getByRole("button", { name: "Cancelar venda" })).toBeVisible();
    await other.goto("/vendas/85");
    await other.getByRole("button", { name: "Cancelar venda" }).click();
    await other.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
    await expect(other.getByRole("button", { name: "Cancelar venda" })).toHaveCount(0);
    await idle.clock.fastForward(60_000);
    await idle.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(idle.getByRole("button", { name: "Cancelar venda" })).toHaveCount(0);

    // Sem servidor: explica, mantém o texto e deixa repetir sem duplicar.
    await other.goto("/vendas/nova");
    await other.getByLabel("Nome do deck").fill("Gholdengo ex");
    await other.getByLabel("Valor da venda, em reais").fill("200");
    await other.route("**/vendas/nova", (route) =>
      route.request().method() === "POST" ? route.abort() : route.continue(),
    );
    await other.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(other.getByRole("alert").filter({ hasText: "Sem resposta do servidor" })).toBeFocused();
    await expect(other.getByLabel("Nome do deck")).toHaveValue("Gholdengo ex");
    await other.unroute("**/vendas/nova");
    await other.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(other.getByText(/^Venda 88/)).toBeVisible();
  });
});

test("endereço de venda que não existe", async ({ page }) => {
  for (const id of ["9999", "abc", "-1", "1.5"]) {
    await page.goto(`/vendas/${id}`);
    await expect(page.getByRole("heading", { name: /não existe/ })).toBeVisible();
  }
});
