import { expect, type Page } from "@playwright/test";
import { checkScreen, overflow, violations } from "../helpers";
import { go, test } from "../screen-test";

/** O fichário aberto, com a folha já pousada, e o que os testes dele leem. */
async function openBinder(page: Page, query = "?pagina=1") {
  await page.goto(`/estoque/fichario${query}`);
  const stage = page.getByRole("group", { name: "Fichário" });
  const settled = () => expect(page.locator("[data-leaf]")).toHaveCount(0);
  const place = page.getByRole("status");
  await expect(place).toContainText(/^Páginas? \d/);
  await settled();
  const last = Number(/de (\d+)/.exec(await place.innerText())![1]);
  return {
    stage,
    settled,
    place,
    last,
    next: page.getByRole("button", { name: "Próxima página" }),
    previous: page.getByRole("button", { name: "Página anterior" }),
  };
}

test("fichário: entra pelo Estoque, a capa abre, vira por botão e teclado e para nas pontas", async ({ page }) => {
  await go(page, "Estoque");
  await page.getByRole("link", { name: "Ver fichário" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fichário" })).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "Estoque" })).toHaveAttribute(
    "aria-current",
    "true",
  );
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
  const entry = stage
    .getByRole("listitem")
    .filter({ has: page.getByText("página") })
    .nth(3)
    .getByRole("button");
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

test("fichário: o mouse arrasta a folha, e soltar fora ou virar pelo teclado no meio não a prende", async ({
  page,
}) => {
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
  expect(await page.evaluate(() => (window as unknown as { widest: { angle: number } }).widest.angle)).toBeLessThan(
    0.1,
  );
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
        touch.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: box.y + box.height / 2 }],
        });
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
