import { expect, test as base, type Page } from "@playwright/test";
import { dashboardTitle, sessionFile, type Shop } from "./fixtures";
import { checkScreen, overflow, violations } from "./helpers";

/** Cada teste diz em que negócio trabalha; sem dizer, usa o de leitura e não pode gravar nada. */
const test = base.extend<{ shop: Shop }>({
  shop: ["leitura", { option: true }],
  storageState: async ({ shop }, provide) => provide(sessionFile(shop)),
});

test.setTimeout(60_000);

async function go(page: Page, name: string) {
  await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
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
  ["/vendas/86/editar", "Venda-editar", "Editar venda"],
  ["/cartas", "Cartas", "Cartas"],
] as const) {
  test(`tela ${name}: imagens carregam, nada estoura e é acessível`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    if (name === "Venda") await expect(page.getByText(/^Venda 86/)).toBeVisible();
    await checkScreen(page, name);
  });
}

test.describe(() => {
  test.use({ shop: "cartas" });

  test("cartas: busca, custo pelo teclado e carta ampliada", async ({ page }) => {
    await go(page, "Cartas");
    await page.getByLabel("Situação").selectOption("padrao-em-aberto");
    await expect(page.getByRole("status")).toHaveText("1 carta");
    await page.getByRole("button", { name: "Limpar filtros" }).click();

    await page.getByLabel(/^Buscar/).fill("mega absol");
    await expect(page).toHaveURL(/busca=mega\+absol/);
    const cost = page.getByLabel("Custo de Mega Absol ex, em reais");
    await expect(cost).toHaveValue("0,50");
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
    await expect(cost).toHaveValue("0,50");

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
    const liga = dialog.getByRole("link", { name: "Ver preço na Liga Pokémon (abre em outra aba)" });
    await expect(liga).toHaveAttribute("href", /view=cards\/card&card=Mega%20Absol%20ex%20\(086%2F132\)&ed=MEG&num=086$/);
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

test("vendas: filtros só com o que o negócio usa", async ({ page }) => {
  await go(page, "Vendas");
  await expect(page.getByLabel("Situação").locator("option")).toHaveText(["Todas", "Orçamento", "Em montagem", "Concluído", "Entregue"]);
  await expect(page.getByLabel("Deck", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Pagamento")).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Decks" })).toHaveCount(0);
  await page.getByLabel("Situação").selectOption("done");
  await expect(page.getByRole("status")).toHaveText("1 venda");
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

test("vendas: os números acompanham os filtros, e a lista vazia oferece saída", async ({ page }) => {
  await go(page, "Vendas");
  const figure = (label: string) => page.locator("dl > div").filter({ hasText: label }).locator("dd").first();
  const total = await figure("Total vendido").textContent();
  const open = Number(await figure("Encomendas abertas").textContent());

  // As encomendas abertas não dependem do período.
  await page.getByLabel("Período").selectOption("mes-passado");
  await expect(figure("Total vendido")).not.toHaveText(total!);
  await expect(figure("Encomendas abertas")).toHaveText(String(open));
  await page.getByLabel("Período").selectOption("este-mes");

  await page.getByLabel("Situação").selectOption("quote");
  await expect(figure("Vendas entregues")).toHaveText("0");
  await expect(figure("Ticket médio")).toHaveText("Sem vendas");
  await expect.poll(async () => Number(await figure("Encomendas abertas").textContent())).toBeLessThan(open);
  await page.getByLabel("Situação").selectOption("");

  await page.getByLabel(/^Buscar/).fill("Marina");
  await page.getByLabel("Período").selectOption("tudo");
  await page.getByLabel("Situação").selectOption("delivered");
  await expect(async () => {
    const listed = parseInt((await page.getByRole("status").textContent())!);
    expect(listed).toBeGreaterThan(0);
    expect(await figure("Encomendas abertas").textContent()).toBe("0");
    expect(await figure("Vendas entregues").textContent()).toBe(String(listed));
  }).toPass({ timeout: 5_000 });

  await page.getByLabel(/^Buscar/).fill("ninguém com este nome");
  await expect(page.getByRole("heading", { name: "Nenhuma venda com esses filtros" })).toBeVisible();
  await checkScreen(page, "Vendas-vazia");
  await page.getByRole("button", { name: "Ver as vendas deste mês" }).click();
  await expect(figure("Total vendido")).toHaveText(total!);
  await expect(page.getByLabel(/^Buscar/)).toHaveValue("");
  await expect(page.getByRole("group", { name: "Lista de vendas" })).toBeFocused();
});

test("formulário de venda: avisa antes de descartar o que foi digitado", async ({ page }) => {
  await page.goto("/vendas/nova");
  const dialog = page.getByRole("dialog", { name: "Sair sem salvar" });
  const cancel = page.locator("form").getByRole("link", { name: "Cancelar" });
  const list = page.getByLabel("Lista do deck");
  await list.fill("4 Dreepy TWM 128");

  for (const link of [cancel, page.getByRole("link", { name: "Todas as vendas" }), page.getByRole("navigation").getByRole("link", { name: "Cartas" })]) {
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
  await page.getByLabel("Lista do deck").fill("1 Fezandipiti ex ASC 142\n3 Psychic Energy MEE 13\n3 Psychic Energy MEE 5");
  await expect(page.getByText("7 cartas lidas. Todas definidas.")).toBeVisible();
  const rows = page.getByRole("list", { name: "Cartas da lista" }).locator("li");
  for (const [position, image] of [/me02\.5%2F142/, /MEE_013/, /MEE_005/].entries()) {
    const picture = rows.nth(position).locator("img");
    await expect(picture).toHaveAttribute("src", image);
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 20_000 }).toBe(true);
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
    await page.getByRole("button", { name: "Marcar como concluído" }).click();
    const deliver = page.getByRole("button", { name: "Marcar como entregue" });
    await deliver.click();
    await expect(page.getByRole("dialog").getByText("1 carta está com o custo padrão.")).toBeVisible();
    await page.getByRole("button", { name: "Voltar" }).click();
    await page.getByRole("link", { name: "Ajustar custos" }).click();
    await page.getByLabel("Custo de Mega Absol ex, em reais").fill("20,00");
    await page.getByLabel("Custo de Mega Absol ex, em reais").press("Tab");
    // A lista filtrada perde a carta assim que ela ganha custo próprio.
    await expect(page.getByLabel("Custo de Mega Absol ex, em reais")).toHaveCount(0);

    await go(page, "Vendas");
    await page.getByRole("link", { name: /venda 86$/ }).click();
    await deliver.click();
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

    await page.getByRole("button", { name: "Cancelar venda" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
    await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancelar venda" })).toHaveCount(0);
  });
});

test.describe(() => {
  test.use({ shop: "duas-abas" });

  test("venda aberta em duas abas: a antiga avisa em vez de apagar, e a falha não perde o que foi digitado", async ({ page, context }) => {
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
    await other.route("**/vendas/nova", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await other.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(other.getByRole("alert").filter({ hasText: "Sem resposta do servidor" })).toBeFocused();
    await expect(other.getByLabel("Nome do deck")).toHaveValue("Gholdengo ex");
    await other.unroute("**/vendas/nova");
    await other.getByRole("button", { name: "Salvar orçamento" }).click();
    await expect(other.getByText(/^Venda 88/)).toBeVisible();
  });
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
  });
});

test("endereço de venda que não existe", async ({ page }) => {
  for (const id of ["9999", "abc", "-1", "1.5"]) {
    await page.goto(`/vendas/${id}`);
    await expect(page.getByRole("heading", { name: /não existe/ })).toBeVisible();
  }
});
