import { expect } from "@playwright/test";
import { checkScreen, overflow, violations } from "../helpers";
import { go, test } from "../screen-test";

test("vendas: filtros só com o que o negócio usa", async ({ page }) => {
  await go(page, "Vendas");
  await expect(page.getByLabel("Situação").locator("option")).toHaveText([
    "Ativas",
    "Orçamento",
    "Em montagem",
    "Concluído",
    "Entregue",
    "Cancelada",
  ]);
  await expect(page.getByLabel("Deck", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Pagamento")).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Decks" })).toHaveCount(0);
  await page.getByLabel("Situação").selectOption("done");
  await expect(page.getByRole("status")).toHaveText("1 venda");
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
  expect(
    await done
      .locator("img")
      .first()
      .evaluate(
        (img) =>
          img.getAnimations().length &&
          img.getAnimations().filter((animation) => animation.playState === "running").length,
      ),
  ).toBe(0);
  // Nenhum desenho invade a parada vizinha, em nenhuma largura.
  for (const width of [360, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const spills = await route.getByRole("button").evaluateAll((stops) =>
      stops.flatMap((stop) => {
        const box = stop.getBoundingClientRect();
        return [...stop.querySelectorAll("img")]
          .filter(
            (img) =>
              img.offsetParent &&
              (img.getBoundingClientRect().left < box.left - 1 || img.getBoundingClientRect().right > box.right + 1),
          )
          .map(() => stop.textContent);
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

test.describe(() => {
  test.use({ shop: "antigas" });

  test("vendas: as antigas só são buscadas quando o filtro pede, e a falha permite repetir", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/vendas")) sent.push(request.url());
    });
    await go(page, "Vendas");
    const figures = page.locator("dl > div").filter({ hasText: "Vendas entregues" }).locator("dd").first();
    await expect(figures).toBeVisible();
    await page.getByLabel("Período").selectOption("mes-passado");
    expect(sent, "os meses recentes já vieram com a página").toEqual([]);

    // Sem resposta, a tela não mostra um total parcial como se fosse o de todo o período.
    await page.route("**/vendas*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await page.getByLabel("Período").selectOption("tudo");
    const failure = page.getByRole("alert").filter({ hasText: "As vendas antigas não carregaram" });
    await expect(failure).toBeVisible();
    await expect(figures).toHaveCount(0);
    await page.unroute("**/vendas*");
    await failure.getByRole("button", { name: "Tentar de novo" }).press("Enter");

    await page.getByLabel("Situação").selectOption("delivered");
    await expect(failure).toHaveCount(0);
    const listed = parseInt((await page.getByText(/^\d+ vendas$/).textContent())!);
    await expect(figures).toHaveText(String(listed));
    await page.getByLabel("Situação").selectOption("cancelled");
    await expect(page.getByRole("link", { name: /venda 2$/ })).toBeVisible();

    // Cancelar uma antiga acerta a lista sem recarregar a página.
    await page.getByLabel("Situação").selectOption("delivered");
    while (await page.getByRole("button", { name: "Mostrar mais" }).isVisible())
      await page.getByRole("button", { name: "Mostrar mais" }).click();
    await page.getByRole("button", { name: /^Cancelar venda 1,/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar venda" }).click();
    await expect(page.getByText(`${listed - 1} vendas`, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /venda 1$/ })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Lista de vendas" })).toBeFocused();
  });
});

test("vendas: limpar os filtros leva o foco à contagem e não perde o que for digitado em seguida", async ({ page }) => {
  await go(page, "Vendas");
  const field = page.getByLabel(/^Buscar/);
  // A falha dependia do momento em que o endereço antigo voltava; uma tentativa só não a mostraria.
  for (let attempt = 0; attempt < 8; attempt++) {
    await field.fill("ninguém com este nome");
    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(page.getByRole("status")).toBeFocused();
    await expect(field).toHaveValue("");
    await field.pressSequentially("mar", { delay: 10 });
    await page.waitForTimeout(300);
    await expect(field).toHaveValue("mar");
  }
});
