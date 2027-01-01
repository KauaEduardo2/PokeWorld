import { expect, test, type Page } from "@playwright/test";
import { dashboardTitle, sessionFile, testAdmin } from "./fixtures";
import { checkScreen, overflow, signIn, violations } from "./helpers";

test("sem login, o painel leva à entrada", async ({ page }) => {
  const response = await page.goto("/");
  await expect(page).toHaveURL("/entrar");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(await response?.text()).not.toContain("Deck Builder");
});

test("senha errada explica e mantém a pessoa na entrada", async ({ page }) => {
  await signIn(page, "senha-errada-123");
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeFocused();
  expect(await violations(page)).toEqual([]);
});

test("entra pelo teclado, continua após recarregar e sai", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").focus();
  await page.keyboard.type(testAdmin.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(testAdmin.password);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
  await expect(page.getByRole("img", { name: "PokéWorld" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/");
  await expect(page).toHaveURL("/entrar");
});

test("cabe no celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/entrar");
  expect(await overflow(page)).toBe(0);
  await page.screenshot({ path: "test-results/entrar-390.png" });
  await signIn(page);
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
  expect(await overflow(page)).toBe(0);
  await page.screenshot({ path: "test-results/painel-390.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/painel-1440.png" });
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.screenshot({ path: "test-results/entrar-1440.png" });
});

const team = (page: Page) => page.locator("[data-pokemon]");
const arrived = (page: Page) => page.locator("[data-pokemon][data-here]");
const scenery = (page: Page) => page.locator("[data-time]");
const enter = (page: Page) => page.getByRole("button", { name: "Entrar" });
const controls = (page: Page) => [page.getByLabel("E-mail"), page.getByLabel("Senha"), enter(page)];

/** Só as artes: os símbolos de energia e a página seguem normais. */
const artwork = /official-artwork/;
const shape = `<svg xmlns="http://www.w3.org/2000/svg" width="475" height="475"><circle cx="237" cy="237" r="200" fill="gray"/></svg>`;
/** As artes vêm de outro site: onde só importa que tenham chegado, um círculo no lugar delas. */
const localArtwork = (page: Page) =>
  page.route(artwork, (route) => route.fulfill({ contentType: "image/svg+xml", body: shape }));

/** Resposta sem login real. Este arquivo já faz 4 dos 5 que o sistema aceita por minuto. */
const answer = (page: Page, status: number) =>
  page.route("**/api/auth/sign-in/email", (route) => route.fulfill({ status, json: {} }));

/** O React assumiu a tela: antes disso, o que o servidor desenhou ainda não reage. */
const hydrated = (page: Page) =>
  page.waitForFunction(() =>
    Object.keys(document.querySelector("main")!).some((key) => key.startsWith("__reactProps")),
  );

/** Animações em curso, sem contar a troca de cor da hora, que é uma transição. */
const moving = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.playState === "running" && !(animation instanceof CSSTransition)).length,
  );
/** Pulos e balanços, feitos em código. */
const reacting = (page: Page) =>
  page.locator("[data-body]").evaluateAll((bodies) => bodies.filter((body) => body.getAnimations().length > 0).length);

test("sem o script, a senha não vai parar no endereço", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("ana@teste.local");
  await page.getByLabel("Senha").fill("segredo-no-formulario");
  const [sent] = await Promise.all([
    page.waitForRequest((request) => request.isNavigationRequest()),
    enter(page).click(),
  ]);
  expect(sent.method()).toBe("POST");
  expect(sent.url()).not.toContain("segredo");
  await context.close();
});

test("dá para entrar enquanto o grupo ainda chega", async ({ page }) => {
  // As artes nunca respondem: o formulário não pode esperar por elas.
  await page.route(artwork, () => {});
  await page.goto("/entrar", { waitUntil: "domcontentloaded" });
  await hydrated(page);
  await expect(team(page)).toHaveCount(6);
  await expect(arrived(page)).toHaveCount(0);
  await page.getByLabel("E-mail").fill(testAdmin.email);
  await page.getByLabel("Senha").fill(testAdmin.password);
  await enter(page).click();
  await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
});

test("sem as imagens, a tela fica inteira e o formulário envia", async ({ page }) => {
  await answer(page, 401);
  await page.route(artwork, (route) => route.abort());
  await page.goto("/entrar");
  await hydrated(page);
  await page.waitForTimeout(1500); // passou da espera máxima pelas imagens
  for (const member of await team(page).all()) await expect(member).toBeHidden();
  expect(await overflow(page)).toBe(0);
  expect(await violations(page)).toEqual([]);
  await page.screenshot({ path: "test-results/entrar-sem-imagens.png" });
  const sent = page.waitForRequest("**/api/auth/sign-in/email");
  await page.getByLabel("E-mail").fill("ana@teste.local");
  await page.getByLabel("Senha").fill("qualquer-uma");
  await enter(page).click();
  expect((await sent).postDataJSON()).toEqual({ email: "ana@teste.local", password: "qualquer-uma" });
  await expect(page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." })).toBeVisible();
});

test("o grupo se vira na senha e balança a cabeça no erro, sem revelar o que foi digitado", async ({ page }) => {
  await localArtwork(page);
  await answer(page, 401);
  await page.goto("/entrar");
  await expect(arrived(page)).toHaveCount(6);
  const group = page.locator("[data-look-away]");
  const password = page.getByLabel("Senha");

  await expect(group).toHaveCount(0);
  await password.focus();
  await expect(group).toHaveCount(1);
  await page.getByLabel("E-mail").fill("ana@teste.local");
  await expect(group).toHaveCount(0);

  await password.focus();
  await page.waitForTimeout(2600); // fim da chegada e da virada
  const look = () =>
    scenery(page).evaluate((element) => [element.outerHTML, element.getAnimations({ subtree: true }).length]);
  const before = await look();
  await password.pressSequentially("senha-errada");
  expect(await look()).toEqual(before);

  await page.keyboard.press("Enter");
  await expect.poll(() => reacting(page)).toBe(6);
  await expect(page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." })).toBeVisible();
  await expect(password).toBeFocused();
});

test("quem já estava na senha antes de o script carregar também vê o grupo virado", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/entrar", { waitUntil: "commit" });
  await page.getByLabel("Senha").focus();
  await expect(page.locator("[data-look-away]")).toHaveCount(0);
  release();
  await expect(page.locator("[data-look-away]")).toHaveCount(1);
});

test("o Pokémon pula ao toque, solta energias e não tira o foco; o cenário segue o mouse", async ({ page }) => {
  await localArtwork(page);
  await page.goto("/entrar");
  await expect(arrived(page)).toHaveCount(6);
  await page.waitForTimeout(2300); // fim da chegada
  await page.getByLabel("E-mail").focus();
  await page.locator("[data-pokemon=lucario] span").click();
  expect(await reacting(page)).toBe(1);
  await expect(page.locator("[data-burst] > *")).toHaveCount(9);
  await expect(page.getByLabel("E-mail")).toBeFocused();

  const shift = () => page.locator("[data-pokemon=lucario]").evaluate((element) => element.style.translate);
  await page.mouse.move(10, 10);
  await page.waitForTimeout(600);
  const left = await shift();
  expect(left).not.toBe("");
  await page.mouse.move(1000, 10);
  await expect.poll(shift).not.toBe(left);
});

test("com menos movimento, o grupo já está no lugar, parado", async ({ page }) => {
  await localArtwork(page);
  await answer(page, 401);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/entrar");
  await expect(arrived(page)).toHaveCount(6);
  expect(await moving(page)).toBe(0);
  const place = () => page.locator("[data-pokemon=lucario]").boundingBox();
  const before = await place();
  await page.mouse.move(50, 50);
  await page.mouse.move(900, 600);
  await page.locator("[data-pokemon=lucario] span").click();
  expect(await moving(page)).toBe(0);
  expect(await place()).toEqual(before);
  await page.getByLabel("E-mail").fill("ana@teste.local");
  await page.getByLabel("Senha").fill("senha-errada");
  await page.keyboard.press("Enter");
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  expect(await moving(page)).toBe(0);
});

// 720 x 450 e 683 x 384 são computadores com zoom de 200%; 844 x 390, um celular deitado.
for (const [width, height] of [
  [320, 568],
  [375, 667],
  [768, 1024],
  [1366, 650],
  [720, 450],
  [683, 384],
  [844, 390],
] as const) {
  test(`formulário à vista e legível em ${width} x ${height}`, async ({ page }) => {
    await localArtwork(page);
    await answer(page, 429); // a mensagem mais comprida
    await page.setViewportSize({ width, height });
    await page.goto("/entrar");
    await hydrated(page);
    expect(await overflow(page)).toBe(0);
    if (height >= 450) for (const control of controls(page)) await expect(control).toBeInViewport({ ratio: 1 });

    await page.getByLabel("E-mail").fill("ana@teste.local");
    await page.getByLabel("Senha").fill("senha-errada");
    await enter(page).click();
    const error = page.getByRole("alert").filter({ hasText: "Muitas tentativas" });
    await expect(error).toBeVisible();
    expect(await overflow(page)).toBe(0);
    await page.screenshot({ path: `test-results/entrar-${width}x${height}.png`, fullPage: true });

    // Com o papel ao lado, a borda dele é curva: nenhum canto do formulário pode cair sobre o morro.
    const curve = page.locator("[data-curve]");
    if (!(await curve.isVisible())) return;
    await curve.evaluate((element) => (element.style.pointerEvents = "auto"));
    for (const item of [...controls(page), page.locator("label").first(), error]) {
      await item.scrollIntoViewIfNeeded();
      const onPaper = await item.evaluate((element) => {
        const { left, top, bottom } = element.getBoundingClientRect();
        return [top, bottom - 1].every((y) =>
          document.elementsFromPoint(left, y).some((under) => under.hasAttribute("data-curve")),
        );
      });
      expect(onPaper, await item.innerText()).toBe(true);
    }
  });
}

test("com o teclado do celular aberto, os campos e o botão continuam à vista", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/entrar");
  await hydrated(page);
  await page.getByLabel("Senha").focus();
  const view = (height: number, scale = 1) =>
    page.evaluate(
      ([height, scale]) => {
        Object.defineProperty(window.visualViewport, "height", { configurable: true, value: height });
        Object.defineProperty(window.visualViewport, "scale", { configurable: true, value: scale });
        window.visualViewport?.dispatchEvent(new Event("resize"));
      },
      [height, scale] as const,
    );
  const bottom = () => enter(page).evaluate((button) => button.getBoundingClientRect().bottom);
  const closed = await bottom();

  await view(667 - 260);
  await expect.poll(bottom).toBeLessThanOrEqual(667 - 260);
  await expect(page.getByLabel("E-mail")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "test-results/entrar-teclado.png" });

  await view(667);
  await expect.poll(bottom).toBe(closed);
  // Zoom com os dedos e barra de endereço também encolhem a área visível, mas não são teclado.
  await view(667 / 2, 2);
  await expect(page.locator("main[data-keyboard]")).toHaveCount(0);
  await view(667 - 60);
  await expect(page.locator("main[data-keyboard]")).toHaveCount(0);
});

test("ao acertar, o Painel é pedido na hora e a Poké Bola cobre a espera", async ({ page }) => {
  await localArtwork(page);
  await answer(page, 200);
  await page.goto("/entrar");
  await expect(arrived(page)).toHaveCount(6);
  let asked = 0;
  await page.route(
    (url) => url.pathname === "/",
    async (route) => {
      asked = Date.now();
      await route.fulfill({ status: 204 }); // sem conteúdo, o navegador fica onde está: dá para ver a espera
    },
  );
  await page.getByLabel("E-mail").fill("ana@teste.local");
  await page.getByLabel("Senha").fill("qualquer-uma");
  const answered = page.waitForResponse("**/api/auth/sign-in/email").then(() => Date.now());
  await enter(page).click();
  const at = await answered;
  await expect.poll(() => asked).toBeGreaterThan(0);
  expect(asked - at).toBeLessThan(400); // a cobertura leva 580 ms
  await expect(page.locator("[data-opening] svg")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: "test-results/entrar-abrindo.png" });
});

test("quem não participa do negócio vê o mesmo campo, sem o grupo", async ({ browser }) => {
  const context = await browser.newContext({ storageState: sessionFile("sem-negocio") });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL("/sem-negocio");
  await hydrated(page);
  await expect(page.getByRole("heading", { name: "Você não participa deste negócio" })).toBeVisible();
  await expect(team(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sair" })).toBeInViewport({ ratio: 1 });
  expect(await moving(page)).toBe(0);
  await checkScreen(page, "sem-negocio");
  await context.close();
});

for (const [hour, time] of [
  [8, "morning"],
  [15, "afternoon"],
  [22, "night"],
] as const) {
  test(`o campo às ${hour} h, sem divergir do servidor`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date(2027, 0, 4, hour));
    await page.goto("/entrar");
    await hydrated(page);
    await expect(scenery(page)).toHaveAttribute("data-time", time);
    await expect(arrived(page)).toHaveCount(6, { timeout: 20_000 }); // as artes de verdade, para a foto
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `test-results/entrar-${time}.png` });
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
