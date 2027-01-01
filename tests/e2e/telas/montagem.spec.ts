import { expect, type Page } from "@playwright/test";
import { loseResponses, overflow, violations } from "../helpers";
import { test } from "../screen-test";

/** Uma carta na tela de montagem. */
const pickingCard = (page: Page, name: string) =>
  page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) });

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
    const first = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { level: 3 }) })
      .first();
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
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^Usar 2/ })
      .click();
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

  test("montagem: resposta perdida não soma duas vezes, e outro aparelho não é sobrescrito", async ({
    page,
    context,
  }) => {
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
    await pickingCard(second, "Riolu")
      .getByRole("button", { name: /^Todas as cópias/ })
      .click();
    await second.getByRole("link", { name: "Voltar para a venda" }).click();
    await expect(second.getByText("4 de 60 separadas")).toBeVisible();

    await separate.click();
    await expect(card.getByRole("alert")).toContainText("Mudou em outra aba ou aparelho: há 4 separadas.");
    await expect(card.getByText("✓ 4 de 4", { exact: true })).toBeVisible();

    // O outro aparelho separa mais: concluir com o número antigo é recusado, e o motivo fica à vista.
    await second.getByRole("link", { name: "Separar cartas" }).click();
    await pickingCard(second, "Mega Lucario ex")
      .getByRole("button", { name: /^Todas as cópias/ })
      .click();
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
