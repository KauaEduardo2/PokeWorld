import { expect } from "@playwright/test";
import { deckSize, inDeck, overflow, violations } from "../helpers";
import { go, test } from "../screen-test";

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
  const energy = page
    .getByRole("region", { name: "Energia" })
    .getByRole("button", { name: /^Adicionar uma cópia de Energia Psíquica/ });
  for (let copy = 0; copy < 55; copy++) await energy.click();
  await expect(page.getByText("Deck completo", { exact: true })).toBeVisible();
  await expect(deckSize(page)).toHaveText("60/60");
  // Passar de 60 é permitido, para trocar cartas, mas avisa.
  await energy.click();
  await expect(page.getByText("Passou 1 carta")).toBeVisible();
  await page.waitForTimeout(3_000);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/Deck-builder-passou-1440.png" });
  await page
    .getByRole("region", { name: "Energia" })
    .getByRole("button", { name: /^Tirar uma cópia de Energia Psíquica/ })
    .click();
  await expect(page.getByText("Deck completo", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Copiar lista" }).click();
  await expect(page.getByText("Lista copiada: 60 cartas.")).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.replaceAll("\r", "")).toBe(
    "Pokémon: 1\n4 Dreepy TWM 128\n\nTrainer: 1\n1 Unfair Stamp TWM 165\n\nEnergy: 1\n55 Psychic Energy MEE 5\n\nTotal Cards: 60",
  );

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
  await page
    .getByLabel("Lista do deck")
    .fill(
      "1 Dragapult ex TWM 200\n2 Dragapult ex TWM 130\n1 Dreepy TWM 128\n2 Carta Inexistente XXX 1\n4 Ultra Ball MEG 131",
    );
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
  await inDeck(page)
    .getByRole("button", { name: /^Tirar uma cópia de Dreepy/ })
    .press("Enter");
  await expect(inDeck(page).getByRole("listitem")).toHaveCount(1);
  await expect(inDeck(page).getByRole("button", { name: /^Tirar uma cópia de Dragapult ex/ })).toBeFocused();

  // A aba do deck leva o catálogo à mesma categoria.
  await page
    .getByRole("group", { name: "Categoria do deck" })
    .getByRole("button", { name: /Treinador/ })
    .click();
  await expect(page.getByRole("region", { name: "Treinador" }).getByRole("heading")).toBeInViewport();
  // Também quando a busca escondia essa categoria.
  await page.getByLabel(/^Buscar/).fill("dreepy");
  await page
    .getByRole("group", { name: "Categoria do deck" })
    .getByRole("button", { name: /Energia/ })
    .click();
  await expect(page.getByRole("region", { name: "Energia" }).getByRole("heading")).toBeInViewport();
  await page
    .getByRole("group", { name: "Categoria do deck" })
    .getByRole("button", { name: /Treinador/ })
    .click();

  await inDeck(page)
    .getByRole("button", { name: /^Ampliar Ultra Bola/ })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Tirar uma cópia/ })
    .click();
  await page.waitForTimeout(500);
  expect(await violations(page)).toEqual([]);
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("Ultra Bola: 3 no deck. Total: 6.");
  for (let copy = 0; copy < 3; copy++)
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^Tirar uma cópia/ })
      .click();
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
    await grip.evaluate((el) =>
      Promise.all(
        el
          .closest("[data-snap]")!
          .getAnimations()
          .map((animation) => animation.finished),
      ),
    );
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
  await cards
    .first()
    .getByRole("button", { name: /^Colocar/ })
    .click();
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
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(
      0,
    );
  }
});
