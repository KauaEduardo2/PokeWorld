import { readFile } from "node:fs/promises";
import { expect, test as base, type Page } from "@playwright/test";
import { dashboardTitle, sessionFile, type Shop } from "./fixtures";
import { checkScreen, loseResponses, overflow, overflowOf, violations } from "./helpers";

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
    const liga = dialog.getByRole("link", { name: /^Ver preço na Liga Pokémon ?: Mega Absol ex MEG 086 \(abre em outra aba\)$/ });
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
  await expect(page.getByLabel("Situação").locator("option")).toHaveText(["Ativas", "Orçamento", "Em montagem", "Concluído", "Entregue", "Cancelada"]);
  await expect(page.getByLabel("Deck", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Pagamento")).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Decks" })).toHaveCount(0);
  await page.getByLabel("Situação").selectOption("done");
  await expect(page.getByRole("status")).toHaveText("1 venda");
});

test("dropdown: abre para baixo quando há lugar, mesmo com mais espaço acima", async ({ page }) => {
  await go(page, "Vendas");
  for (const size of [390, 1440]) {
    await page.setViewportSize({ width: size, height: 900 });
    for (const label of ["Período", "Situação"]) {
      const field = page.getByLabel(label);
      // Deixa o campo na metade de baixo da janela, com lugar de sobra para a lista.
      await field.evaluate((select) => window.scrollBy(0, select.getBoundingClientRect().bottom - (window.innerHeight - 320)));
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

test("vendas: a rota das encomendas conta por etapa e filtra a lista", async ({ page }) => {
  await go(page, "Vendas");
  const route = page.getByRole("group", { name: "Andamento das encomendas" });
  await expect(route.getByRole("button")).toHaveCount(4);
  const quote = route.getByRole("button", { name: /^Orçamento/ });
  await expect(quote).toHaveAccessibleName("Orçamento 2 vendas");
  await quote.press("Enter");
  await expect(quote).toHaveAttribute("aria-pressed", "true");
  await expect(quote).toBeFocused();
  await expect(page).toHaveURL(/situacao=quote/);
  await expect(page.getByLabel("Situação")).toHaveValue("quote");
  await expect(page.getByRole("status")).toHaveText("2 vendas");
  // As outras paradas continuam contadas com uma etapa escolhida.
  await expect(route.getByRole("button", { name: /^Concluído/ })).toHaveAccessibleName("Concluído 1 venda");
  await page.waitForTimeout(900);
  expect(await violations(page)).toEqual([]);
  // Sair com o cursor não refaz a entrada dos Pokémon.
  const done = route.getByRole("button", { name: /^Concluído/ });
  await done.hover();
  await page.mouse.move(0, 0);
  expect(await done.locator("img").first().evaluate((img) => img.getAnimations().length && img.getAnimations().filter((animation) => animation.playState === "running").length)).toBe(0);
  // Nenhum desenho invade a parada vizinha, em nenhuma largura.
  for (const width of [360, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const spills = await route.getByRole("button").evaluateAll((stops) =>
      stops.flatMap((stop) => {
        const box = stop.getBoundingClientRect();
        return [...stop.querySelectorAll("img")].filter((img) => img.offsetParent && (img.getBoundingClientRect().left < box.left - 1 || img.getBoundingClientRect().right > box.right + 1)).map(() => stop.textContent);
      }),
    );
    expect(spills, `em ${width}`).toEqual([]);
  }
  await quote.press("Enter");
  await expect(quote).toHaveAttribute("aria-pressed", "false");
  await expect(page).not.toHaveURL(/situacao/);
});

test.describe(() => {
  test.use({ shop: "lixeira" });

  test("vendas: o lixinho cancela pela lista, e a cancelada só volta quando pedida", async ({ page }) => {
    await go(page, "Vendas");
    // A lista mostra o desenho do Pokémon no lugar do recorte da carta.
    await expect(page.getByRole("row", { name: /venda 86/ }).locator('img[src*="official-artwork"]')).toHaveCount(1);
    const link = page.getByRole("link", { name: /venda 86$/ });
    const trash = page.getByRole("button", { name: /^Cancelar venda 86,/ });
    const count = page.getByRole("status");
    const before = parseInt((await count.textContent())!);

    await trash.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Cancelar venda" });
    await expect(dialog).toContainText("Venda 86, Mega Gardevoir ex");
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
    await dialog.getByRole("button", { name: "Manter como está" }).click();
    await expect(trash).toBeFocused();
    await expect(link).toBeVisible();

    // Sem servidor: o aviso diz qual venda e recebe o foco, para não ficar fora da tela.
    await page.route("**/vendas", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await trash.click();
    await dialog.getByRole("button", { name: "Cancelar venda" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Venda 86: Sem resposta do servidor" })).toBeFocused();
    await expect(link).toBeVisible();
    await page.unroute("**/vendas");

    await trash.click();
    await dialog.getByRole("button", { name: "Cancelar venda" }).click();
    await expect(link).toHaveCount(0);
    await expect(count).toHaveText(`${before - 1} vendas`);
    await expect(page.getByRole("group", { name: "Lista de vendas" })).toBeFocused();

    // Gravada: continua fora depois de recarregar, e aparece quando pedida, sem lixinho.
    await page.reload();
    await expect(link).toHaveCount(0);
    await page.getByLabel("Situação").selectOption("cancelled");
    await expect(link).toBeVisible();
    await expect(trash).toHaveCount(0);

    await page.getByLabel("Situação").selectOption("");
    for (const width of [360, 390, 768]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await overflow(page), `em ${width}`).toBe(0);
    }
  });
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
    await expect(page.getByRole("dialog").getByText(/^Faltam? \d+ cartas? no estoque\. Sai só o que houver\.$/)).toBeVisible();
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
    await expect(page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" })).toHaveAttribute("aria-disabled", "true");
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

test("endereço de venda que não existe", async ({ page }) => {
  for (const id of ["9999", "abc", "-1", "1.5"]) {
    await page.goto(`/vendas/${id}`);
    await expect(page.getByRole("heading", { name: /não existe/ })).toBeVisible();
  }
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

test.describe(() => {
  test.use({ shop: "estoque" });

  test("estoque: da caixa vazia às cartas somadas, contadas e no histórico", async ({ page }) => {
    await go(page, "Estoque");
    await expect(page.getByRole("heading", { name: "Sua caixa está vazia" })).toBeVisible();
    await checkScreen(page, "Estoque-vazio");
    await page.getByRole("button", { name: "Adicionar cartas" }).last().click();

    const quick = page.getByLabel(/^Sigla e número da carta/);
    await expect(quick).toBeFocused();
    await quick.fill("4 TWM 128");
    await quick.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Entraram 4 Dreepy TWM 128. Agora você tem 4." })).toBeVisible();
    await expect(quick).toBeFocused();
    await expect(quick).toHaveValue("");
    await quick.fill("XYZ 9");
    await quick.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "Não achei esta carta" })).toBeVisible();
    await expect(quick).toHaveValue("XYZ 9");
    // Sem a impressão exata, a pessoa escolhe a imagem.
    await quick.fill("2 Ultra Ball");
    await quick.press("Enter");
    await page.getByRole("list", { name: "Versões desta carta" }).getByRole("button").first().click();
    await expect(page.getByRole("status").filter({ hasText: "Entraram 2 Ultra Bola" })).toBeVisible();

    // A gravação vale, mas a resposta se perde: repetir não soma de novo.
    const reconnect = await loseResponses(page, "**/estoque*");
    await quick.fill("5 TWM 129");
    await quick.press("Enter");
    await expect(quick).toHaveValue("5 TWM 129");
    await reconnect();
    await quick.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Agora você tem 5." })).toBeVisible();

    await page.getByRole("button", { name: "Colar uma lista" }).click();
    const paste = page.getByRole("dialog");
    await paste.getByLabel("Cartas para somar").fill("Pokémon: 3\n3 Dragapult ex TWM 130\n1 Nada Disso XXX 1");
    await expect(paste.getByRole("button", { name: "Somar ao estoque" })).toBeDisabled();
    await paste.getByLabel("Cartas para somar").fill("Pokémon: 3\n3 Dragapult ex TWM 130");
    await paste.getByRole("button", { name: "Somar ao estoque" }).click();
    await expect(paste).toBeHidden();

    await page.getByRole("button", { name: "Meu estoque" }).click();
    await expect(page.getByRole("status").filter({ hasText: "4 cartas diferentes" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sua caixa está vazia" })).toHaveCount(0);

    // Cliques seguidos somam todos; zerar não tira a carta do lugar.
    const count = page.getByLabel("Quantidade de Dreepy TWM 128");
    const plus = page.getByRole("button", { name: "Somar uma cópia de Dreepy TWM 128" });
    for (let click = 0; click < 5; click += 1) await plus.click();
    await expect(count).toHaveValue("9");
    await page.waitForTimeout(900); // os cliques gravam juntos, antes da contagem
    await count.fill("");
    await count.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "Digite um número" })).toBeVisible();
    await count.press("Escape");
    await expect(count).toHaveValue("9");
    await count.fill("0");
    await count.press("Enter");
    await expect(page.getByRole("button", { name: "Ver Dreepy TWM 128, 0 cópias" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tirar uma cópia de Dreepy TWM 128" })).toHaveAttribute("aria-disabled", "true");
    await plus.click();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(count).toHaveValue("1");

    await page.getByRole("button", { name: "Ver Dreepy TWM 128, 1 cópia" }).click();
    const card = page.getByRole("dialog");
    await expect(card.getByText("Contagem, ficaram 0")).toBeVisible();
    await expect(card.getByText("+5", { exact: true })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Estoque-carta.png" });
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Entradas e saídas" }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Hoje" })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Estoque-historico.png" });
    await page.keyboard.press("Escape");

    await page.getByRole("combobox", { name: "Mostrar" }).selectOption("faltam");
    await expect(page.getByText(/^Faltam? \d+ de \d+$/).first()).toBeVisible();
  });
});

/** A lista de compras aberta, com o que os testes dela mexem. */
async function openShopping(page: Page) {
  await page.goto("/estoque/compras");
  await expect(page.getByRole("heading", { level: 1, name: "Lista de compras" })).toBeVisible();
  const total = page.getByText(/^\d+ cartas? para comprar$/);
  /** A carta pedida ou a primeira ainda sem marcar. Guarda o nome: depois de comprada, a primeira passa a ser outra. */
  async function nextCard(wanted?: string) {
    const first = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Comprei / }) }).first();
    const name = wanted ?? (await first.getByRole("heading").textContent())!;
    const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name, exact: true }) }).first();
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

/** Uma carta na tela de montagem. */
const pickingCard = (page: Page, name: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) });

test.describe("montagem no celular", () => {
  test.use({ shop: "montagem", viewport: { width: 390, height: 844 } });

  test("montagem: separa, continua depois, conclui faltando e volta para completar", async ({ page }) => {
    await page.goto("/vendas/84");
    await expect(page.getByText("0 de 60 separadas")).toBeVisible();
    await page.getByRole("link", { name: "Separar cartas" }).click();
    await expect(page).toHaveURL(/\/84\/montagem$/);

    // Toques rápidos na imagem, uma cópia de volta e todas de uma vez.
    const riolu = pickingCard(page, "Riolu");
    const separate = riolu.getByRole("button", { name: /^Separar uma cópia/ });
    // Os toques a mais, com a carta já pronta, não contam.
    for (let tap = 0; tap < 6; tap++) await separate.click({ force: true });
    await expect(riolu.getByText("✓ 4 de 4", { exact: true })).toBeVisible();
    await expect(riolu.getByText("Pronta")).toBeVisible();
    await riolu.getByRole("button", { name: /^Tirar uma cópia/ }).click();
    await expect(page.getByText("3 de 60 separadas")).toBeVisible();
    const lucario = pickingCard(page, "Mega Lucario ex");
    await lucario.getByRole("button", { name: /^Todas as cópias/ }).click();
    await expect(page.getByText("6 de 60 separadas")).toBeVisible();

    // Sair logo depois do toque não perde a marcação, e a página da venda mostra o progresso.
    await page.getByRole("link", { name: "Voltar para a venda" }).click();
    await expect(page.getByRole("link", { name: "Separar cartas" })).toBeVisible();
    await expect(page.getByText("6 de 60 separadas")).toBeVisible();
    await page.reload();
    await expect(page.getByText("6 de 60 separadas")).toBeVisible();

    await page.getByRole("button", { name: "Marcar como concluído" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Falta separar 54 cartas" })).toBeInViewport();
    await expect(dialog.getByRole("button", { name: "Concluir mesmo assim" })).toBeInViewport();
    expect(await violations(page)).toEqual([]);
    await page.screenshot({ path: "test-results/Montagem-concluir-390.png" });
    await dialog.getByRole("button", { name: "Concluir mesmo assim" }).click();
    await expect(page.getByText(/Concluído com 54 cartas por separar/)).toBeVisible();
    await page.getByRole("button", { name: "Voltar para a montagem" }).click();
    await page.getByRole("link", { name: "Separar cartas" }).click();
    await expect(page.getByText("6 de 60 separadas")).toBeVisible();

    // A carta separada com o filtro ligado continua no lugar até ele mudar.
    const take = page.getByRole("button", { name: /^Separar \d+$/ });
    await take.click();
    const first = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) }).first();
    const name = await first.getByRole("heading").innerText();
    await first.getByRole("button", { name: /^Todas as cópias/ }).click();
    await expect(pickingCard(page, name).getByText("Pronta")).toBeVisible();
    await take.click();
    await expect(pickingCard(page, name)).toHaveCount(0);

    // Tudo separado: a própria tela oferece concluir, sem perguntar.
    await page.getByRole("button", { name: /^Todas \d+$/ }).click();
    for (const all of await page.getByRole("button", { name: /^Todas as cópias/ }).all()) {
      if ((await all.getAttribute("aria-disabled")) !== "true") await all.click();
    }
    await expect(page.getByRole("heading", { name: "Deck completo" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Deck completo" })).toHaveCount(1);
    expect(await violations(page)).toEqual([]);
    await page.getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: "test-results/Montagem-completa-390.png" });
    // Um toque enquanto conclui não muda o número que o servidor vai conferir.
    await page.route("**/montagem", async (route) => {
      if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 800));
      await route.continue();
    });
    await page.getByRole("button", { name: "Marcar como concluído" }).click();
    await riolu.getByRole("button", { name: /^Tirar uma cópia/ }).click();
    await expect(riolu.getByText("✓ 4 de 4", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/vendas\/84$/);
    await expect(page.getByRole("button", { name: "Marcar como entregue" })).toBeVisible();
    await expect(page.getByText(/por separar/)).toHaveCount(0);
  });

  test("montagem: usa a outra versão que há no estoque, e a sobra da lista mudada é apontada", async ({ page }) => {
    await page.goto("/vendas/87");
    await page.getByRole("button", { name: "Começar a montar" }).click();
    await page.getByRole("link", { name: "Separar cartas" }).click();
    const asked = pickingCard(page, "Dragapult ex").first();
    await expect(asked.getByText("Falta comprar 3")).toBeVisible();
    await expect(asked.getByText(/em outro deck: Dragapult ex/)).toBeVisible();
    await asked.getByRole("button", { name: /Você tem 2 cópias em outra versão/ }).click();
    expect(await violations(page)).toEqual([]);
    await page.getByRole("dialog").getByRole("button", { name: /^Usar 2/ }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(asked.getByText("0 de 1", { exact: true })).toBeVisible();
    const other = page.getByRole("listitem").filter({ hasText: "TWM 200" });
    await expect(other.getByText("No estoque: separe 2")).toBeVisible();
    await other.getByRole("button", { name: /^Todas as cópias/ }).click();

    // Uma a menos na lista: a que já estava separada precisa sair do deck.
    await page.getByRole("link", { name: "Voltar para a venda" }).click();
    await page.getByRole("link", { name: "Editar" }).click();
    const text = page.getByRole("textbox", { name: /lista/i });
    const list = await text.inputValue();
    await text.fill(list.replace("2 Dragapult ex TWM 200", "1 Dragapult ex TWM 200\n1 carta estranha"));
    await page.getByRole("button", { name: /^Salvar/ }).click();
    await page.getByRole("link", { name: "Separar cartas" }).click();
    await expect(page.getByRole("heading", { name: "1 linha sem carta definida" })).toBeVisible();
    await page.screenshot({ path: "test-results/Montagem-sobra-390.png" });
    // Tocar na carta já pronta não tira a sobra em silêncio.
    await other.getByRole("button", { name: /^Separar uma cópia/ }).click({ force: true });
    await page.waitForTimeout(600);
    await expect(page.getByRole("heading", { name: /sobraram cartas/ })).toBeVisible();
    await page.getByRole("button", { name: /^Já tirei/ }).click();
    await expect(page.getByRole("heading", { name: /sobraram cartas/ })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Andamento da montagem" })).toBeFocused();
    await expect(other.getByText("✓ 1 de 1", { exact: true })).toBeVisible();
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 740 });
      expect(await overflow(page), `largura ${width}`).toBe(0);
    }
  });
});

test.describe(() => {
  test.use({ shop: "montagem-falha", viewport: { width: 390, height: 844 } });

  test("montagem: resposta perdida não soma duas vezes, e outro aparelho não é sobrescrito", async ({ page, context }) => {
    await page.goto("/vendas/84/montagem");
    const card = pickingCard(page, "Riolu");
    const separate = card.getByRole("button", { name: /^Separar uma cópia/ });

    // Valeu no servidor, mas a tela não ficou sabendo.
    const reconnect = await loseResponses(page, "**/montagem*");
    await separate.click();
    await expect(card.getByRole("alert")).toContainText("Não salvou. Sem resposta do servidor");
    await reconnect();
    await page.reload();
    await expect(card.getByText("1 de 4", { exact: true })).toBeVisible();

    const second = await context.newPage();
    await second.goto("/vendas/84/montagem");
    await pickingCard(second, "Riolu").getByRole("button", { name: /^Todas as cópias/ }).click();
    await second.getByRole("link", { name: "Voltar para a venda" }).click();
    await expect(second.getByText("4 de 60 separadas")).toBeVisible();

    await separate.click();
    await expect(card.getByRole("alert")).toContainText("Mudou em outra aba ou aparelho: há 4 separadas.");
    await expect(card.getByText("✓ 4 de 4", { exact: true })).toBeVisible();

    // O outro aparelho separa mais: concluir com o número antigo é recusado, e o motivo fica à vista.
    await second.getByRole("link", { name: "Separar cartas" }).click();
    await pickingCard(second, "Mega Lucario ex").getByRole("button", { name: /^Todas as cópias/ }).click();
    await second.getByRole("link", { name: "Voltar para a venda" }).click();
    await expect(second.getByText("7 de 60 separadas")).toBeVisible();
    await page.getByRole("button", { name: "Marcar como concluído" }).click();
    await page.getByRole("button", { name: "Concluir mesmo assim" }).click();
    const refused = page.getByRole("alert").filter({ hasText: "Faltam 53 cartas por separar" });
    await expect(refused).toBeFocused();
    await expect(refused).toBeInViewport();

    // O estoque conta zero: o link leva a um lugar em que dá para corrigir a contagem.
    await card.getByRole("link", { name: /^Conferir/ }).click();
    await expect(page.getByLabel("Quantidade de Riolu MEG 076")).toHaveValue("0");
  });

  test("montagem: lista vazia conclui sem falar em sobra", async ({ page }) => {
    await page.goto("/vendas/86");
    await page.getByRole("button", { name: "Começar a montar" }).click();
    // Só aparece com a mudança gravada: antes dela, "Editar" abriria com a versão anterior da venda.
    await expect(page.getByRole("link", { name: "Separar cartas" })).toBeVisible();
    await page.getByRole("link", { name: "Editar" }).click();
    await page.getByRole("textbox", { name: /lista/i }).fill("");
    await page.getByRole("button", { name: /^Salvar/ }).click();
    const finish = page.getByRole("button", { name: "Marcar como concluído" });
    await expect(finish).toBeVisible();
    await expect(page.getByText(/separadas/)).toHaveCount(0);
    await finish.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Marcar como entregue" })).toBeVisible();
  });
});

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
    await expect(page.getByRole("status").filter({ hasText: `Compra 1 registrada. ${missing + 1} cartas entraram no estoque.` })).toBeFocused();
    await expect.poll(count).toBe(before - missing);
    await expect(bar).toHaveCount(0);

    // O custo novo vale na hora em Cartas, sem recarregar.
    await go(page, "Cartas");
    await page.getByLabel(/^Buscar/).fill(name);
    const costs = page.getByLabel(`Custo de ${name}, em reais`);
    await expect(costs.first()).toBeVisible();
    expect(await costs.evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value))).toContain("7,35");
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
    await expect(page.getByRole("status").filter({ hasText: "Compra 1 desfeita. O estoque e os custos voltaram ao que eram." })).toBeFocused();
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
  await page.getByRole("button", { name: /^Ver (?!compras)/ }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Quem precisa" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Liga Pokémon/ })).toHaveAttribute("href", /^https:\/\/www\.ligapokemon\.com\.br\//);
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

test.describe(() => {
  test.use({ shop: "cartas-livres" });
  const stockCard = (page: Page, name: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });

  test("estoque: a carta diz quantas dá para vender, e tirar de um deck avisa sem impedir", async ({ page }) => {
    await go(page, "Estoque");
    await expect(stockCard(page, "Makuhita").getByText("Falta 1 de 3", { exact: true })).toBeVisible();
    await expect(stockCard(page, "Solrock").getByText("Confira a contagem", { exact: true })).toBeVisible();
    await expect(stockCard(page, "Dreepy").getByText("Todas em decks", { exact: true })).toBeVisible();
    await expect(stockCard(page, "Dreepy").getByText("Orçamento pede 4", { exact: true })).toBeVisible();

    // Só 1 das 4 foi separada: as outras 3 também são do deck.
    const riolu = stockCard(page, "Riolu");
    await expect(riolu.getByText("Pode vender 2", { exact: true })).toBeVisible();
    const less = riolu.getByRole("button", { name: /^Tirar uma cópia/ });
    await less.click();
    await expect(riolu.getByText("Pode vender 1", { exact: true })).toBeVisible();
    await less.click();
    await expect(riolu.getByText("Todas em decks", { exact: true })).toBeVisible();
    const place = await less.boundingBox();
    await less.click();
    await expect(riolu.getByText("Falta 1 de 4", { exact: true })).toBeVisible();
    await expect(riolu.getByText("Falta 1 cópia para Mega Lucario ex de Marina.")).toBeVisible();
    expect(await less.boundingBox(), "o botão não sai de sob o dedo").toEqual(place);
    await checkScreen(page, "Estoque-livres");
    const more = riolu.getByRole("button", { name: /^Somar uma cópia/ });
    for (let click = 0; click < 3; click++) await more.click();
    await expect(riolu.getByText("Pode vender 2", { exact: true })).toBeVisible();
    await expect(riolu.getByText(/^Falta/)).toHaveCount(0);

    // Dreepy está toda em decks: some do filtro. Lunatone, com 4 para um deck que pede 2, fica.
    await page.getByRole("combobox", { name: "Mostrar" }).selectOption("vender");
    await expect(stockCard(page, "Lunatone")).toBeVisible();
    await expect(stockCard(page, "Dreepy")).toHaveCount(0);
    await expect(stockCard(page, "Solrock")).toHaveCount(0);
  });

});

test.describe(() => {
  test.use({ shop: "janela-da-carta" });

  test("estoque: a janela mostra a conta, quem usa a carta e leva à venda", async ({ page }) => {
    const dialog = page.getByRole("dialog");
    const result = dialog.getByRole("status").filter({ hasText: "Pode vender" });
    await page.goto("/estoque?busca=TWM+128");
    await page.getByRole("button", { name: /^Ver Dreepy/ }).click();
    await expect(result).toContainText("Todas vão para os decks");
    await dialog.getByRole("button", { name: /^Somar uma cópia/ }).click();
    await expect(result).toContainText("4 ficam para os decks");
    await expect(result.getByText("1", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("link", { name: /Dragapult ex.*Caio.*Concluído/ })).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Orçamentos" })).toBeVisible();
    await expect(dialog.getByText(/^Entradas e saídas$/)).toBeVisible();
    for (const [width, height] of [[1440, 900], [390, 844], [320, 740]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(600);
      expect(await overflowOf(dialog), `janela em ${width}`).toBe(0);
      expect(await violations(page), `janela em ${width}`).toEqual([]);
      await page.screenshot({ path: `test-results/Estoque-carta-${width}.png` });
    }
    // Rola sem mostrar a barra, e o botão de fechar continua à mão.
    expect(await dialog.evaluate((box: HTMLElement) => box.offsetWidth - box.clientWidth)).toBe(0);
    await dialog.hover();
    await page.mouse.wheel(0, 2_000);
    await expect.poll(() => dialog.evaluate((box) => box.scrollTop)).toBeGreaterThan(100);
    await page.screenshot({ path: "test-results/Estoque-carta-fim-320.png" });
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await expect(dialog).toBeHidden();

    // O aviso do orçamento some quando as livres o cobrem, e o botão continua no lugar. Sem rolagem, que esconderia o desvio.
    await page.setViewportSize({ width: 390, height: 1600 });
    const more = page.getByRole("button", { name: /^Somar uma cópia/ });
    for (let click = 0; click < 2; click++) await more.click();
    await expect(page.getByText("Orçamento pede 4", { exact: true })).toBeVisible();
    const place = await more.boundingBox();
    await more.click();
    await expect(page.getByText("Pode vender 4", { exact: true })).toBeVisible();
    await expect(page.getByText("Orçamento pede 4", { exact: true })).toHaveCount(0);
    expect(await more.boundingBox(), "o botão não sai de sob o dedo").toEqual(place);

    // Janela baixa de computador, onde a barra aparecia.
    await page.setViewportSize({ width: 1366, height: 640 });
    await page.goto("/estoque?busca=MEG+075");
    await page.getByRole("button", { name: /^Ver Solrock/ }).click();
    await expect(dialog.getByText("Os decks já levaram 3, e o estoque conta 2")).toBeVisible();
    expect(await dialog.evaluate((box: HTMLElement) => [box.scrollHeight > box.clientHeight, box.offsetWidth - box.clientWidth])).toEqual([true, 0]);
    await page.waitForTimeout(600);
    await page.screenshot({ path: "test-results/Estoque-carta-1366.png" });
    await dialog.getByRole("link", { name: /Mega Lucario ex.*3 separadas/ }).click();
    await expect(page).toHaveURL(/\/vendas\/84$/);
  });
});

test("estoque: gravação recusada volta ao número certo e avisa na própria carta", async ({ page }) => {
  await go(page, "Estoque");
  const field = page.getByLabel(/^Quantidade de /).first();
  const before = await field.inputValue();
  await page.route("**/estoque", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.getByRole("button", { name: /^Somar uma cópia de / }).first().click();
  await expect(field).toHaveValue(String(Number(before) + 1));
  await expect(page.locator("li").filter({ has: field }).getByRole("alert")).toBeVisible();
  await expect(field).toHaveValue(before);
});

test("estoque: o dropdown de expansão mostra cinco opções e depois rola", async ({ page }) => {
  await go(page, "Estoque");
  const set = page.getByLabel("Expansão");
  await set.click();
  const boxes = await set.locator("option").evaluateAll((options) => {
    const picker = options[0]!.getBoundingClientRect().top;
    return options.map((option) => option.getBoundingClientRect().bottom - picker);
  });
  expect(boxes.length).toBeGreaterThan(6);
  await page.screenshot({ path: "test-results/Estoque-expansao.png" });
  expect(boxes.filter((bottom) => bottom <= 201)).toHaveLength(5);
});

test("wishlist: gera a imagem só quando pedida, inteira na tela, e volta à lista", async ({ page }) => {
  const picture = page.getByRole("img", { name: /^Cartas da wishlist/ });
  const save = page.getByRole("button", { name: "Baixar PNG" });
  const generate = page.getByRole("button", { name: "Gerar imagem" });
  const field = page.getByLabel("Lista de cartas");
  const large: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith("https://assets.tcgdex.net/")) large.push(request.url());
  });
  await go(page, "Wishlist");
  await expect(generate).toBeDisabled();

  await field.fill("Dreepy TWM 128\nCarta Que Não Existe");
  await expect(page.getByText("Defina a linha pendente para gerar a imagem.")).toBeVisible();
  // Só aparecem as linhas que dependem da pessoa; as que conferem não ocupam a tela.
  const rows = page.getByRole("list", { name: "Cartas da lista" }).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Carta Que Não Existe");
  await expect(generate).toBeDisabled();
  await field.fill("Dreepy TWM 128\nDragapult ex TWM 999");
  await rows.getByRole("radio", { name: /TWM 200$/ }).check({ force: true });
  await expect(generate).toBeEnabled();

  const list = "2 Dragapult ex TWM 200\nDragapult ex TWM 130\nDreepy TWM 128\nBasic Psychic Energy MEE 13";
  await field.fill(list);
  await expect(rows).toHaveCount(0);
  await expect(generate).toBeEnabled();
  await expect(page.locator("main img[src*='official-artwork']"), "Dragapult e Dreepy saem das bolas").toHaveCount(2);
  await checkScreen(page, "Wishlist-preenchida");
  expect(large, "nada é baixado antes de pedir a imagem").toEqual([]);

  await generate.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Imagem da wishlist" })).toBeFocused();
  await expect(picture).toHaveAccessibleName("Cartas da wishlist: 2 Dragapult ex, 1 Dragapult ex, 1 Dreepy, 1 Energia Psíquica", { timeout: 20_000 });
  expect(await readPng(page)).toEqual({ width: 4 * 600 + 3 * 30, height: 838, corner: 0, gap: 0, card: 255 });
  await checkScreen(page, "Wishlist-imagem");
  await fitsScreen();

  await page.goBack();
  await expect(field).toHaveValue(list);
  await expect(generate).toBeFocused();
  const common = page.getByRole("button", { name: "Usar versões comuns" });
  await common.press("Enter");
  await expect(common).toHaveAttribute("aria-pressed", "true");
  await generate.click();
  await expect(picture).toHaveAccessibleName("Cartas da wishlist: 3 Dragapult ex, 1 Dreepy, 1 Energia Psíquica", { timeout: 20_000 });
  expect(await readPng(page)).toMatchObject({ width: 3 * 600 + 2 * 30, corner: 0, card: 255 });
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await expect(field).toHaveValue(list);
  await expect(common).toHaveAttribute("aria-pressed", "true");

  // O menu também volta à lista, e o "voltar" depois dele reabre a imagem. Recarregar começa do zero.
  await generate.click();
  await expect(picture).toBeVisible({ timeout: 20_000 });
  await go(page, "Wishlist");
  await expect(field).toHaveValue(list);
  await page.goBack();
  await expect(picture).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(field).toHaveValue("");

  /** Sem rolagem em nenhum tamanho, com a imagem toda visível. */
  async function fitsScreen() {
    for (const [width, height] of [[1440, 900], [1366, 650], [768, 1024], [390, 844], [360, 640]] as const) {
      await page.setViewportSize({ width, height });
      // Ao mudar o tamanho, as cartas são rearrumadas e a imagem é refeita: vale a que ficou pronta.
      await expect(async () => {
        const extra = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
        expect(extra, `rolagem em ${width}x${height}`).toBe(0);
        const box = await picture.boundingBox();
        expect(box, `imagem em ${width}x${height}`).not.toBeNull();
        expect(box!.y + box!.height).toBeLessThanOrEqual(height);
        expect(box!.height).toBeGreaterThan(150);
      }).toPass({ timeout: 10_000 });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  async function readPng(current: Page) {
    const downloading = current.waitForEvent("download");
    await save.click();
    const file = await downloading;
    await expect(save).toBeFocused();
    expect(file.suggestedFilename()).toMatch(/^wishlist-\d{4}-\d{2}-\d{2}\.png$/);
    const bytes = await readFile(await file.path());
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    // Opacidade no canto da primeira carta, no vão entre as duas primeiras e no meio da primeira.
    return current.evaluate(async (base64) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      const alpha = (x: number, y: number) => context.getImageData(x, y, 1, 1).data[3];
      return { width: image.width, height: image.height, corner: alpha(1, 1), gap: alpha(615, 400), card: alpha(300, 400) };
    }, bytes.toString("base64"));
  }
});

test("wishlist: carta sem imagem sai com o nome, e falha da rede permite repetir", async ({ page }) => {
  const picture = page.getByRole("img", { name: /^Cartas da wishlist/ });
  const field = page.getByLabel("Lista de cartas");
  const generate = page.getByRole("button", { name: "Gerar imagem" });
  const source = /assets\.tcgdex\.net\/pt\/sv\/sv06\/128\//;
  await go(page, "Wishlist");

  await page.route(source, (route) => route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" } }));
  await field.fill("Dreepy TWM 128\nDragapult ex TWM 130");
  await generate.click();
  await expect(page.getByText("Sem imagem disponível, sai só com o nome: Dreepy TWM 128.")).toBeVisible({ timeout: 20_000 });
  await expect(picture).toBeVisible();
  await page.screenshot({ path: "test-results/Wishlist-sem-imagem.png" });

  await page.unroute(source);
  await page.route(source, (route) => route.abort());
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await field.fill("Dreepy TWM 128");
  await generate.click();
  const alert = page.getByRole("alert").filter({ hasText: "Não consegui montar a imagem" });
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Baixar PNG" })).toBeDisabled();
  await page.unroute(source);
  await alert.getByRole("button", { name: "Tentar de novo" }).press("Enter");
  await expect(picture).toBeVisible({ timeout: 20_000 });
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Imagem da wishlist" })).toBeFocused();

  // Rearrumar as cartas sem internet mantém a imagem que já estava pronta.
  await page.getByRole("button", { name: "Voltar à lista" }).click();
  await field.fill("Dreepy TWM 128\nDragapult ex TWM 130");
  await generate.click();
  await expect(picture).toBeVisible({ timeout: 20_000 });
  await page.route(source, (route) => route.abort());
  const failed = page.waitForEvent("console", (message) => message.text().includes("Falha ao consultar"));
  await page.setViewportSize({ width: 390, height: 844 });
  await failed;
  await expect(picture).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test("wishlist: copia a imagem com fundo branco e abre o WhatsApp para a pessoa enviar", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("https://web.whatsapp.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" }));
  const send = page.getByRole("button", { name: "Enviar no WhatsApp" });
  await go(page, "Wishlist");
  await page.getByLabel("Lista de cartas").fill("Dreepy TWM 128\nDragapult ex TWM 130");
  await page.getByRole("button", { name: "Gerar imagem" }).click();
  await expect(send).toBeEnabled({ timeout: 20_000 });

  const opening = context.waitForEvent("page");
  await send.click();
  const whatsapp = await opening;
  await expect(whatsapp).toHaveURL("https://web.whatsapp.com/");
  await whatsapp.close();
  await page.bringToFront();
  await expect(page.getByRole("status").filter({ hasText: "Imagem copiada." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir o WhatsApp" })).toHaveAttribute("href", "https://web.whatsapp.com/");
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const image = await createImageBitmap(await item!.getType("image/png"));
    const drawing = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    drawing.drawImage(image, 0, 0);
    return { width: image.width, height: image.height, gap: [...drawing.getImageData(615, 400, 1, 1).data] };
  });
  expect(copied).toEqual({ width: 2 * 600 + 30, height: 838, gap: [255, 255, 255, 255] });
  await checkScreen(page, "Wishlist-whatsapp");

  // Sem permissão para copiar, o WhatsApp não abre: não haveria o que colar.
  await page.evaluate(() => (navigator.clipboard.write = () => Promise.reject(new Error("negado"))));
  await send.click();
  await expect(page.getByRole("alert").filter({ hasText: "Não consegui copiar a imagem" })).toBeVisible();
  await expect(page.getByText("Imagem copiada.")).toHaveCount(0);
  expect(context.pages()).toHaveLength(1);
});

const inDeck = (page: Page) => page.locator("#deck");
const deckSize = (page: Page) => page.getByText(/^\d+\/60$/);

test("deck builder: do zero até a lista copiada, barrando o que a regra não permite", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await go(page, "Deck Builder");
  const catalog = page.getByRole("region", { name: "Pokémon" });
  const search = page.getByLabel(/^Buscar/);
  await expect(page.getByRole("heading", { name: "Nenhuma carta de Pokémon" })).toBeVisible();
  // Só a versão simples de cada carta.
  await search.fill("dragapult");
  await expect(catalog.getByRole("listitem")).toHaveCount(1);

  await search.fill("dreepy");
  const add = catalog.getByRole("button", { name: /^Adicionar uma cópia de Dreepy/ });
  await add.focus();
  for (let copy = 0; copy < 4; copy++) await page.keyboard.press("Enter");
  await expect(deckSize(page)).toHaveText("4/60");
  await expect(add).toHaveAttribute("aria-disabled", "true");
  await expect(add).toHaveAccessibleName(/Já tem 4 cópias$/);
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Dreepy: já tem 4 cópias.")).toBeVisible();
  await expect(deckSize(page)).toHaveText("4/60");

  // Uma ACE SPEC barra as outras.
  await page.getByRole("group", { name: "Categoria do catálogo" }).getByRole("button", { name: "Treinador" }).click();
  await search.fill("");
  await page.getByRole("button", { name: "ACE SPEC" }).click();
  await page.getByRole("button", { name: /^Adicionar uma cópia de Carimbo da Injustiça/ }).click();
  await expect(page.getByRole("button", { name: /^Adicionar uma cópia de .*Só cabe 1 ACE SPEC$/ })).toHaveCount(5); // quatro no catálogo e uma no deck

  await page.getByRole("group", { name: "Categoria do catálogo" }).getByRole("button", { name: "Energia" }).click();
  const energy = page.getByRole("region", { name: "Energia" }).getByRole("button", { name: /^Adicionar uma cópia de Energia Psíquica/ });
  for (let copy = 0; copy < 55; copy++) await energy.click();
  await expect(page.getByText("Deck completo", { exact: true })).toBeVisible();
  await expect(deckSize(page)).toHaveText("60/60");
  // Passar de 60 é permitido, para trocar cartas, mas avisa.
  await energy.click();
  await expect(page.getByText("Passou 1 carta")).toBeVisible();
  await page.waitForTimeout(3_000);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Deck-builder-passou-1440.png" });
  await page.getByRole("region", { name: "Energia" }).getByRole("button", { name: /^Tirar uma cópia de Energia Psíquica/ }).click();
  await expect(page.getByText("Deck completo", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Copiar lista" }).click();
  await expect(page.getByText("Lista copiada: 60 cartas.")).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.replaceAll("\r", "")).toBe("Pokémon: 1\n4 Dreepy TWM 128\n\nTrainer: 1\n1 Unfair Stamp TWM 165\n\nEnergy: 1\n55 Psychic Energy MEE 5\n\nTotal Cards: 60");

  // Recarregar não perde o deck; sair dele pede confirmação.
  await page.reload();
  await expect(deckSize(page)).toHaveText("60/60");
  await page.getByRole("button", { name: "Novo deck" }).click();
  await page.getByRole("button", { name: "Continuar editando" }).click();
  await expect(deckSize(page)).toHaveText("60/60");
  await page.getByRole("button", { name: "Novo deck" }).click();
  await page.getByRole("button", { name: "Começar do zero" }).click();
  await expect(deckSize(page)).toHaveText("0/60");
});

test("deck builder: importa, troca pela versão simples e mostra o que não achou", async ({ page }) => {
  await go(page, "Deck Builder");
  await page.getByRole("button", { name: "Importar lista" }).click();
  await page.getByLabel("Lista do deck").fill("1 Dragapult ex TWM 200\n2 Dragapult ex TWM 130\n1 Dreepy TWM 128\n2 Carta Inexistente XXX 1\n4 Ultra Ball MEG 131");
  // Vai direto ao deck, sem a conferência da venda.
  await expect(page.getByRole("dialog").getByRole("list")).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir no Deck Builder" }).click();
  await expect(page.getByText("8 cartas importadas, 1 trocada pela versão simples.")).toBeVisible();
  await expect(inDeck(page).getByRole("listitem")).toHaveCount(3); // a pendência e dois Pokémon
  await expect(page.getByText("Incompleto")).toBeVisible();
  await page.waitForTimeout(3_000); // o aviso some, para medir contraste
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Deck-builder-lista-1440.png" });

  await page.getByRole("button", { name: "Procurar 2 Carta Inexistente" }).click();
  await expect(page.getByLabel(/^Buscar/)).toHaveValue("Carta Inexistente");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByLabel(/^Buscar/)).toBeFocused();
  await page.getByRole("button", { name: "Remover 2 Carta Inexistente" }).click();
  await expect(page.getByText("Incompleto")).toHaveCount(0);

  // Tirar a última cópia leva o foco à vizinha.
  await inDeck(page).getByRole("button", { name: /^Tirar uma cópia de Dreepy/ }).press("Enter");
  await expect(inDeck(page).getByRole("listitem")).toHaveCount(1);
  await expect(inDeck(page).getByRole("button", { name: /^Tirar uma cópia de Dragapult ex/ })).toBeFocused();

  // A aba do deck leva o catálogo à mesma categoria.
  await page.getByRole("group", { name: "Categoria do deck" }).getByRole("button", { name: /Treinador/ }).click();
  await expect(page.getByRole("region", { name: "Treinador" }).getByRole("heading")).toBeInViewport();
  // Também quando a busca escondia essa categoria.
  await page.getByLabel(/^Buscar/).fill("dreepy");
  await page.getByRole("group", { name: "Categoria do deck" }).getByRole("button", { name: /Energia/ }).click();
  await expect(page.getByRole("region", { name: "Energia" }).getByRole("heading")).toBeInViewport();
  await page.getByRole("group", { name: "Categoria do deck" }).getByRole("button", { name: /Treinador/ }).click();

  await inDeck(page).getByRole("button", { name: /^Ampliar Ultra Bola/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Tirar uma cópia/ }).click();
  await page.waitForTimeout(500);
  expect(await violations(page)).toEqual([]);
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("Ultra Bola: 3 no deck. Total: 6.");
  for (let copy = 0; copy < 3; copy++) await page.getByRole("dialog").getByRole("button", { name: /^Tirar uma cópia/ }).click();
  await page.keyboard.press("Escape");
  await expect(deckSize(page)).toHaveText("3/60");
  await expect(inDeck(page)).toBeFocused(); // a carta que abriu a janela saiu do deck

  // Sem permissão para copiar, o texto fica à mão.
  await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(new Error("negado"))));
  await page.getByRole("button", { name: "Copiar lista" }).click();
  await expect(page.getByLabel("Lista do deck")).toHaveValue(/^Pokémon: 1\n3 Dragapult ex TWM 130/);
});

test("deck builder no celular: o catálogo sobe sobre o deck e a página não rola", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "Deck Builder");
  const grip = page.getByText("Adicionar cartas");
  const top = async () => (await grip.boundingBox())!.y;
  const drag = async (by: number) => {
    // Com o painel ainda em movimento, o clique cairia fora do cabeçalho.
    await grip.evaluate((el) => Promise.all(el.closest("[data-snap]")!.getAnimations().map((animation) => animation.finished)));
    const box = (await grip.boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 20, box.y + 10 + by, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  };
  await page.waitForTimeout(400);
  const half = await top();
  await drag(-250);
  expect(await top()).toBeLessThan(half - 150);
  await drag(250);
  expect(Math.abs((await top()) - half)).toBeLessThan(4);

  // A lista rola por dentro e só monta o que está perto.
  const cards = page.locator("li[aria-posinset]");
  expect(await cards.count()).toBeLessThan(Number(await cards.first().getAttribute("aria-setsize")) + 1);
  await cards.first().getByRole("button", { name: /^Colocar/ }).click();
  await expect(deckSize(page)).toHaveText("1/60");
  await page.screenshot({ path: "test-results/Deck-builder-meio-390.png" });
  await page.getByRole("button", { name: "Opções" }).click();
  await expect(page.getByRole("dialog").getByLabel("Expansão")).toBeVisible();
  await page.waitForTimeout(400);
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press("Escape");

  await page.getByLabel(/^Buscar/).focus();
  await expect(page.getByRole("button", { name: "Diminuir o catálogo" })).toBeVisible();
  await page.getByRole("button", { name: "Opções" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Importar lista" }).click();
  const list = page.getByLabel("Lista do deck");
  await list.fill("1 Dreepy TWM 128\n1 Carta Inexistente XXX 1");
  // Selecionar o texto e soltar o botão fora da janela não a fecha.
  const field = (await list.boundingBox())!;
  await page.mouse.move(field.x + 40, field.y + 20);
  await page.mouse.down();
  await page.mouse.move(3, 3, { steps: 4 });
  await page.mouse.up();
  await expect(list).toBeVisible();
  await page.getByRole("button", { name: "Abrir no Deck Builder" }).click();
  // O catálogo estava aberto por inteiro; a lista importada precisa aparecer.
  await expect(deckSize(page)).toBeInViewport();
  await page.getByRole("button", { name: "Procurar 1 Carta Inexistente" }).click();
  await expect(page.getByRole("heading", { name: "Nenhuma carta com esses filtros" })).toBeInViewport();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);

  await page.getByRole("button", { name: "Recolher" }).click();
  await expect(page.getByRole("button", { name: "Copiar lista" })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Deck-builder-recolhido-390.png" });
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 740 });
    expect(await overflow(page)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  }
});

async function openDeck(page: Page, list: string) {
  await go(page, "Deck Builder");
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: "Opções" }).click();
  await page.getByRole("button", { name: "Importar lista" }).click();
  await page.getByLabel("Lista do deck").fill(list);
  await page.getByRole("button", { name: "Abrir no Deck Builder" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
const testHand = (page: Page) => page.getByRole("button", { name: /^Testar mão/ });
const handOf = (page: Page) => page.getByRole("list", { name: "Mão" }).getByRole("button", { name: /^Ampliar/ });
const drawnIn = (page: Page) => page.getByRole("list", { name: "Cartas compradas" }).getByRole("listitem");

test("mão inicial: bloqueada diz o motivo; completa, embaralha, compra e fecha sem mudar o deck", async ({ page }) => {
  await openDeck(page, "4 Dreepy TWM 128\n54 Psychic Energy MEE 5\n1 Carta Inexistente XXX 1");
  await expect(testHand(page)).toHaveAccessibleName("Testar mão : Resolva 1 pendência");
  await expect(testHand(page)).toHaveAttribute("aria-disabled", "true");
  await testHand(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Remover 1 Carta Inexistente" }).click();
  await expect(testHand(page)).toHaveAccessibleName("Testar mão : Faltam 2 cartas");
  await page.waitForTimeout(3_000); // o aviso some, para medir contraste
  expect(await violations(page)).toEqual([]);
  const add = inDeck(page).getByRole("button", { name: /^Adicionar uma cópia de Energia Psíquica/ });
  await page.getByRole("group", { name: "Categoria do deck" }).getByRole("button", { name: /Energia/ }).click();
  for (let copy = 0; copy < 3; copy++) await add.click();
  await expect(testHand(page)).toHaveAccessibleName("Testar mão : Tire 1 carta");
  await inDeck(page).getByRole("button", { name: /^Tirar uma cópia de Energia Psíquica/ }).click();
  await expect(testHand(page)).toHaveAccessibleName("Testar mão");
  const draft = await page.evaluate(() => JSON.stringify(sessionStorage));

  await testHand(page).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Testar mão" });
  await expect(dialog.getByRole("button", { name: "Nova mão" })).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Carta virada" })).toHaveCount(7);
  await expect(handOf(page)).toHaveCount(7);
  await expect(dialog.getByRole("status").first()).toHaveText(/^Mão: .*Energia Psíquica.*Pokémon Básico/);
  await expect(dialog.getByText("60,1%")).toBeVisible();
  await expect(dialog.getByText("Cerca de 3 em cada 5 mãos. 4 Básicos no deck.")).toBeVisible();
  await expect(dialog.getByText("47 cartas no deck")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Mao-inicial-1440.png" });

  // Toques rápidos: vale só a última mão, sem sobra de animação.
  for (let turn = 0; turn < 8; turn++) await dialog.getByRole("button", { name: "Nova mão" }).click();
  await expect(handOf(page)).toHaveCount(7);
  await page.waitForTimeout(300);
  expect(await dialog.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
  // Comprar no meio da animação mostra a mão na hora.
  await dialog.getByRole("button", { name: "Nova mão" }).click();
  await dialog.getByRole("button", { name: "Comprar carta" }).click();
  await expect(handOf(page)).toHaveCount(7, { timeout: 500 });
  await expect(drawnIn(page)).toHaveCount(1);
  await dialog.getByRole("button", { name: "Comprar carta" }).click();
  await expect(drawnIn(page).last()).toBeInViewport({ ratio: 1 });
  // A compra apressada não cala a leitura da mão.
  await expect(dialog.getByRole("status").first()).toHaveText(/^Mão: /);
  await expect(dialog.getByRole("status").last()).toHaveText(/ comprada\. 45 cartas no deck\.$/);
  await dialog.getByRole("button", { name: "Ver prêmios" }).click();
  await expect(dialog.getByRole("list", { name: "Prêmios" }).getByRole("button", { name: /^Ampliar/ })).toHaveCount(6);
  await page.waitForTimeout(900);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Mao-inicial-compra-1440.png" });

  const first = handOf(page).first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Voltar para a mão" })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(testHand(page)).toBeFocused();
  await expect(deckSize(page)).toHaveText("60/60");
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).toBe(draft);
});

test("mão inicial com menos movimento: já revelada, sem Básico no deck, e compra até o fim", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDeck(page, "60 Psychic Energy MEE 5");
  await testHand(page).click();
  const dialog = page.getByRole("dialog", { name: "Testar mão" });
  await expect(handOf(page)).toHaveCount(7, { timeout: 500 });
  await expect(dialog.getByRole("heading", { name: "Este deck não consegue começar" })).toBeVisible();
  await expect(dialog.getByRole("status").first()).toHaveText(/^Mão: 7 Energia Psíquica\. Este deck/);
  await expect(dialog.getByText("100,0%")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Mao-inicial-sem-basico-1440.png" });
  // A arte própria, de carta sem imagem, é uma caixa flexível: o estilo da carta que vira não pode desmontá-la.
  const artDisplay = await dialog.locator("[data-hand] [data-flip]").first().evaluate((flip) => {
    const art = flip.insertBefore(Object.assign(document.createElement("span"), { className: "flex" }), flip.firstChild);
    const { display } = getComputedStyle(art);
    art.remove();
    return display;
  });
  expect(artDisplay).toBe("flex");
  for (let turn = 0; turn < 47; turn++) await dialog.getByRole("button", { name: "Comprar carta" }).click();
  await expect(dialog.getByRole("button", { name: "Acabaram as cartas" })).toHaveAttribute("aria-disabled", "true");
  await dialog.getByRole("button", { name: "Acabaram as cartas" }).click({ force: true });
  await expect(drawnIn(page)).toHaveCount(47);
  await dialog.getByRole("button", { name: "Nova mão" }).click();
  await expect(drawnIn(page)).toHaveCount(0);
  await expect(dialog.getByText("47 cartas no deck")).toBeVisible();
});

test("mão inicial no celular: ocupa a tela, com os botões sempre à vista", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDeck(page, "4 Dreepy TWM 128\n56 Psychic Energy MEE 5");
  await page.waitForTimeout(3_000);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Mao-inicial-botao-390.png" });
  await testHand(page).click();
  const dialog = page.getByRole("dialog", { name: "Testar mão" });
  await expect(handOf(page)).toHaveCount(7);
  for (const [width, height] of [[390, 844], [360, 640], [320, 568], [768, 1024]] as const) {
    await page.setViewportSize({ width, height });
    if (width < 768) expect(await dialog.boundingBox(), `em ${width}`).toEqual({ x: 0, y: 0, width, height });
    expect(await overflowOf(dialog), `em ${width}`).toBe(0);
    for (const name of ["Nova mão", "Comprar carta", "Fechar"]) await expect(dialog.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `test-results/Mao-inicial-${width}.png` });
    // Pelo teclado, a carta com foco nunca fica atrás da barra de botões.
    const barTop = (await dialog.getByRole("button", { name: "Nova mão" }).boundingBox())!.y;
    await dialog.getByRole("button", { name: "Fechar" }).focus();
    for (let card = 0; card < 7; card++) {
      await page.keyboard.press("Tab");
      const box = (await page.locator(":focus").boundingBox())!;
      expect(box.y + box.height, `carta ${card + 1} em ${width}`).toBeLessThanOrEqual(barTop);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByRole("button", { name: "Comprar carta" }).click();
  await expect(drawnIn(page).first()).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(900);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Mao-inicial-compra-390.png" });
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(deckSize(page)).toHaveText("60/60");
});

test("insígnias: o Painel resume e leva ao estojo, que diz o que falta", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Insígnias: 6 de 8" })).toBeVisible();
  await page.getByRole("link", { name: "Ver estojo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Insígnias" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Primeira Jornada" })).toContainText("Conquistada em 15 de jun. de 2026");
  await expect(page.getByRole("listitem").filter({ hasText: "Comprador" })).toContainText("0 de 10");
  await expect(page.getByRole("listitem").filter({ hasText: "Coleção" })).toContainText(/\d+ de 500/);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Painel" })).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "Voltar ao Painel" }).click();
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
});

test.describe(() => {
  test.use({ shop: "insignias" });

  test("insígnias: comemora as de antes de uma vez, e a Oficina ao concluir com tudo separado", async ({ page, context }) => {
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

  test("insígnias: com menos movimento e no celular, a comemoração espera a digitação e não fecha sozinha", async ({ page }) => {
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
    expect(await party.evaluate((dialog) => [dialog.getAnimations({ subtree: true }).length, dialog.scrollWidth - dialog.clientWidth])).toEqual([0, 0]);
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

const artwork = /official-artwork/;
const partnerIn = (page: Page) => page.getByRole("banner").getByRole("button", { name: /parceiro/ });

test("parceiro: no computador fica no menu; no celular e em janela baixa, no Painel", async ({ page }) => {
  const strip = page.getByRole("main").getByRole("button", { name: "Seu parceiro: Dragapult Chegou à forma final" });
  await expect(partnerIn(page)).toHaveAccessibleName("Seu parceiro: Dragapult. Chegou à forma final");
  await expect(strip).toBeHidden();
  for (const [width, height] of [[1280, 560], [390, 844], [320, 640]] as const) {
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
      const cut = await picker.locator("label").evaluateAll((labels) => labels.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent));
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
    await page.getByRole("dialog").getByRole("button", { name: /entreg/i }).last().click();
    const party = page.getByRole("dialog", { name: /^Gible evoluiu para Gabite/ });
    await expect(party).toBeVisible();
    await expect(party.getByRole("button", { name: "Continuar" })).toBeFocused();
    // Atrás da janela, o menu guarda a surpresa.
    await expect(page.getByRole("banner").getByRole("button", { name: /Gible/, includeHidden: true })).toHaveCount(1);
    for (const [step, wait] of [["silhueta", 1500], ["nova", 2600]] as const) {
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
    expect(await party.evaluate((dialog) => [dialog.getAnimations({ subtree: true }).length, dialog.scrollWidth - dialog.clientWidth])).toEqual([0, 0]);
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

/** O fichário aberto, com a folha já pousada, e o que os testes dele leem. */
async function openBinder(page: Page, query = "?pagina=1") {
  await page.goto(`/estoque/fichario${query}`);
  const stage = page.getByRole("group", { name: "Fichário" });
  const settled = () => expect(page.locator("[data-leaf]")).toHaveCount(0);
  const place = page.getByRole("status");
  await expect(place).toContainText(/^Páginas? \d/);
  await settled();
  const last = Number(/de (\d+)/.exec(await place.innerText())![1]);
  return { stage, settled, place, last, next: page.getByRole("button", { name: "Próxima página" }), previous: page.getByRole("button", { name: "Página anterior" }) };
}

test("fichário: entra pelo Estoque, a capa abre, vira por botão e teclado e para nas pontas", async ({ page }) => {
  await go(page, "Estoque");
  await page.getByRole("link", { name: "Ver fichário" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fichário" })).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "Estoque" })).toHaveAttribute("aria-current", "true");
  await expect(page).toHaveURL(/pagina=1$/);
  const { stage, settled, place, last, next, previous } = await openBinder(page);
  expect(last).toBeGreaterThan(6);
  await expect(previous).toHaveAttribute("aria-disabled", "true");

  // Três toques sem esperar: três viradas, nem mais nem menos.
  for (let turn = 0; turn < 3; turn += 1) await next.click();
  await expect(place).toContainText(`Páginas 6 e 7 de ${last}`);
  await settled();
  await expect(page.getByRole("list", { name: /^Página \d/ })).toHaveCount(2);

  // De dentro de uma carta, a seta vira e o foco não se perde.
  await stage.getByRole("button").first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(place).toContainText("Páginas 4 e 5");
  await expect(stage).toBeFocused();
  await expect(page).toHaveURL(/pagina=4$/);
  await page.reload();
  await expect(place).toContainText("Páginas 4 e 5");

  await openBinder(page, "?pagina=999");
  await expect(place).toContainText(`${last} de ${last}`);
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await next.click({ force: true });
  await expect(place).toContainText(`${last} de ${last}`);
});

test("fichário: organiza, mostra uma expansão só, e o índice leva à página dela", async ({ page }) => {
  const { stage, settled, place, last } = await openBinder(page);
  const entry = stage.getByRole("listitem").filter({ has: page.getByText("página") }).nth(3).getByRole("button");
  const [, name, start] = /^(.+?)\s*página\s*(\d+)$/s.exec(await entry.innerText())!;
  await entry.click();
  await expect(place).toContainText(name!);
  await expect(page).toHaveURL(new RegExp(`pagina=${start}$`));
  await settled();

  await page.getByRole("combobox", { name: "Mostrar" }).selectOption(name!);
  await expect(place).toContainText(/^Página 1 de/);
  await settled();
  await expect(place).toContainText(name!);
  await expect(stage.getByText("Índice")).toHaveCount(0);
  await expect(stage.getByText(/Lançada em janeiro de 2026/)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Fichario-expansao.png" });
  await page.getByRole("combobox", { name: "Mostrar" }).selectOption("");
  await expect(place).toContainText(`Página 1 de ${last}`);

  await settled();
  await page.getByLabel("Organizar por").selectOption("tipo");
  await page.getByRole("combobox", { name: "Mostrar" }).selectOption("Psíquico");
  await expect(place).toContainText("Psíquico");
  await settled();
  await page.screenshot({ path: "test-results/Fichario-tipo.png" });
  await page.getByLabel("Organizar por").selectOption("custo");
  await expect(page.getByRole("combobox", { name: "Mostrar" })).toHaveCount(0);
  await expect(place).toContainText("Todas as cartas");
  // Feito para mostrar a um cliente.
  await expect(page.getByRole("main")).not.toContainText("R$");
});

test("fichário: a carta sai do bolso, volta, e o foco fica nela", async ({ page }) => {
  const { stage } = await openBinder(page, "?pagina=2");
  const card = stage.getByRole("button", { name: /\d cópias$/ }).first();
  const label = await card.getAttribute("aria-label");
  await card.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/^\d+ cópias$/)).toBeVisible();
  expect(label).toContain((await dialog.getByRole("heading").innerText()).trim());
  await page.waitForTimeout(700);
  expect(await violations(page)).toEqual([]);
  await expect(dialog).not.toContainText("R$");
  await page.screenshot({ path: "test-results/Fichario-carta.png" });
  // Com a carta aberta, as setas não folheiam.
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/pagina=2$/);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(card).toBeFocused();

  // A janela mudou com a carta aberta: o bolso não é mais o mesmo, e o foco fica no fichário.
  await card.press("Enter");
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("[data-side=left]")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(stage).toBeFocused();
});

test("fichário: o mouse arrasta a folha, e soltar fora ou virar pelo teclado no meio não a prende", async ({ page }) => {
  const { stage, settled, place } = await openBinder(page, "?pagina=2");
  const box = (await stage.boundingBox())!;
  const [x, y] = [box.x + box.width * 0.75, box.y + box.height / 2];
  // Aperta, sai por cima sem virar e solta fora: passar o mouse de volta não é arrasto.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, box.y - 60);
  await page.mouse.up();
  await page.mouse.move(x, y);
  await page.mouse.move(x - 200, y, { steps: 5 });
  await expect(page.locator("[data-leaf]")).toHaveCount(0);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 500, y, { steps: 5 });
  await expect(page.locator("[data-leaf]")).toHaveCount(1);
  await page.mouse.up();
  await expect(place).toContainText("Páginas 4 e 5");
  await settled();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 500, y, { steps: 5 });
  await page.keyboard.press("ArrowLeft");
  await expect(place).toContainText("Páginas 2 e 3");
  await page.mouse.up();
  await settled();
  await expect(place).toContainText("Páginas 2 e 3");
  await expect(page).toHaveURL(/pagina=2$/);

  // Um passo só e solto: a folha volta de onde parou, sem dar a volta inteira.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 12, y);
  const leaf = page.locator("[data-leaf]");
  await expect(leaf).toHaveCount(1);
  const angle = () => leaf.evaluate((element) => element.getAnimations()[0]!.effect!.getComputedTiming().progress!);
  await expect.poll(angle).toBeLessThan(0.1);
  await page.evaluate(() => {
    const widest = { angle: 0 };
    Object.assign(window, { widest });
    const watch = () => {
      const progress = document.querySelector("[data-leaf]")?.getAnimations()[0]?.effect?.getComputedTiming().progress;
      if (progress == null) return;
      widest.angle = Math.max(widest.angle, progress);
      requestAnimationFrame(watch);
    };
    watch();
  });
  await page.mouse.up();
  await settled();
  expect(await page.evaluate(() => (window as unknown as { widest: { angle: number } }).widest.angle)).toBeLessThan(0.1);
  await expect(place).toContainText("Páginas 2 e 3");

  // O arrasto não engole o Enter que vem depois.
  await stage.getByRole("button").first().press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("fichário: a capa espera a logo da expansão antes de abrir", async ({ page }) => {
  let deliver = () => {};
  const held = new Promise<void>((done) => (deliver = done));
  await page.route(/logo\.webp/, async (route) => {
    await held;
    await route.continue();
  });
  const { place } = await openBinder(page);
  const shut = page.evaluate(async () => {
    const cover = () => document.querySelector("[data-closed=true]");
    const frame = () => new Promise(requestAnimationFrame);
    while (!cover()) await frame();
    const start = performance.now();
    while (cover()) await frame();
    return performance.now() - start;
  });
  await page.getByRole("combobox", { name: "Mostrar" }).selectOption("Equilíbrio Perfeito");
  // O tempo da capa é 650 ms; a logo presa segura até 1 s, e aí ela abre assim mesmo.
  expect(await shut).toBeGreaterThan(900);
  await expect(place).toContainText("Página 1 de 1");
  deliver();
});

test("fichário: mudar a tela com a folha no ar não a deixa voar de novo", async ({ page }) => {
  const { stage, settled, place } = await openBinder(page, "?pagina=2");
  const size = page.viewportSize()!;
  const box = (await stage.boundingBox())!;
  const [x, y] = [box.x + box.width * 0.75, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 300, y, { steps: 5 });
  await expect(page.locator("[data-leaf]")).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await settled();
  await page.setViewportSize(size);
  await expect(page.locator("[data-side=left]").first()).toBeVisible();
  await settled();
  await page.mouse.up();
  await expect(place).toContainText("Páginas 2 e 3");
  await expect(page).toHaveURL(/pagina=2$/);
});

test.describe(() => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("fichário no celular: uma página por vez, virada com o dedo, e a mesma ao girar", async ({ page }) => {
    const { stage, settled, place, last, next } = await openBinder(page);
    await expect(place).toContainText(`Página 1 de ${last}`);
    const box = (await stage.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const swipe = async (from: number, to: number, { hold = 0 } = {}) => {
      const send = (type: "touchStart" | "touchMove" | "touchEnd", x: number) =>
        touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: box.y + box.height / 2 }] });
      await send("touchStart", from);
      for (let move = 1; move <= 8; move += 1) await send("touchMove", from + ((to - from) * move) / 8);
      await page.waitForTimeout(hold);
      await send("touchEnd", to);
    };
    await swipe(320, 90);
    await expect(place).toContainText("Página 2 de");
    // Logo depois do arrasto, o primeiro toque já vale.
    await settled();
    await stage.getByRole("button").first().tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: "test-results/Fichario-carta-390.png" });
    await page.getByRole("button", { name: "Guardar" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await swipe(90, 320);
    await expect(place).toContainText("Página 1 de");
    await settled();
    // Pouco e devagar: a folha volta, sem abrir a carta debaixo do dedo.
    await swipe(300, 250, { hold: 700 });
    await settled();
    await expect(place).toContainText("Página 1 de");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    for (let turn = 0; turn < 4; turn += 1) await next.tap();
    await expect(place).toContainText("Página 5 de");
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(place).toContainText("Páginas 4 e 5 de");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(place).toContainText("Página 5 de");
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await overflow(page), `em ${width}`).toBe(0);
    }
  });
});

test("fichário com menos movimento: sem capa e sem folha no ar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/estoque/fichario");
  await expect(page.getByRole("status")).toContainText("Página 1 de");
  await page.getByRole("button", { name: "Próxima página" }).click();
  await expect(page.locator("[data-leaf]")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Páginas 2 e 3 de");
});

test.describe(() => {
  test.use({ shop: "vazia" });

  test("fichário vazio: convida a adicionar cartas", async ({ page }) => {
    await page.goto("/estoque/fichario");
    await expect(page.getByRole("heading", { name: "Seu fichário está vazio" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Próxima página" })).toHaveAttribute("aria-disabled", "true");
    await checkScreen(page, "Fichario-vazio");
    await page.getByRole("link", { name: "Adicionar cartas" }).click();
    await expect(page).toHaveURL(/modo=adicionar/);
  });
});
