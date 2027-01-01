import { expect, type Page } from "@playwright/test";
import { deckSize, inDeck, overflowOf, violations } from "../helpers";
import { go, test } from "../screen-test";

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
  await page
    .getByRole("group", { name: "Categoria do deck" })
    .getByRole("button", { name: /Energia/ })
    .click();
  for (let copy = 0; copy < 3; copy++) await add.click();
  await expect(testHand(page)).toHaveAccessibleName("Testar mão : Tire 1 carta");
  await inDeck(page)
    .getByRole("button", { name: /^Tirar uma cópia de Energia Psíquica/ })
    .click();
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
  const artDisplay = await dialog
    .locator("[data-hand] [data-flip]")
    .first()
    .evaluate((flip) => {
      const art = flip.insertBefore(
        Object.assign(document.createElement("span"), { className: "flex" }),
        flip.firstChild,
      );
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
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [320, 568],
    [768, 1024],
  ] as const) {
    await page.setViewportSize({ width, height });
    if (width < 768) expect(await dialog.boundingBox(), `em ${width}`).toEqual({ x: 0, y: 0, width, height });
    expect(await overflowOf(dialog), `em ${width}`).toBe(0);
    for (const name of ["Nova mão", "Comprar carta", "Fechar"])
      await expect(dialog.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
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
