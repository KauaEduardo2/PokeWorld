import { expect, type Page } from "@playwright/test";
import { checkScreen, loseResponses, overflowOf, violations } from "../helpers";
import { go, test } from "../screen-test";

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
    await expect(
      page.getByRole("status").filter({ hasText: "Entraram 4 Dreepy TWM 128. Agora você tem 4." }),
    ).toBeVisible();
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
    await expect(page.getByRole("button", { name: "Tirar uma cópia de Dreepy TWM 128" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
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

test.describe(() => {
  test.use({ shop: "cartas-livres" });
  const stockCard = (page: Page, name: string) =>
    page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });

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
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 740],
    ] as const) {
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
    expect(
      await dialog.evaluate((box: HTMLElement) => [
        box.scrollHeight > box.clientHeight,
        box.offsetWidth - box.clientWidth,
      ]),
    ).toEqual([true, 0]);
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
  await page
    .getByRole("button", { name: /^Somar uma cópia de / })
    .first()
    .click();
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
