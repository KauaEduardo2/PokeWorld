import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { testAdmin } from "./fixtures";

export async function signIn(page: Page, password = testAdmin.password) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(testAdmin.email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`,
  );

/** Quanto o conteúdo passa da largura, em pixels. */
export const overflowOf = (box: Locator) => box.evaluate((element) => element.scrollWidth - element.clientWidth);
export const overflow = (page: Page) => overflowOf(page.locator("html"));

/** Confere imagens, largura e acessibilidade da tela atual em computador e celular, e guarda as fotos. */
export async function checkScreen(page: Page, name: string) {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    // Percorre a página para carregar as imagens que só aparecem ao rolar.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((done) => setTimeout(done, 40));
      }
      window.scrollTo(0, 0);
    });
    const broken = () =>
      page.evaluate(() =>
        [...document.images].filter((i) => i.offsetParent && !(i.complete && i.naturalWidth)).map((i) => i.src),
      );
    await expect.poll(broken, { timeout: 20_000 }).toEqual([]);
    expect(await overflow(page), `${name} em ${width}`).toBe(0);
    await page.waitForTimeout(900); // fim da animação de entrada, para medir contraste
    expect(await violations(page), `${name} em ${width}`).toEqual([]);
    await page.screenshot({ path: `test-results/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** Os envios valem, mas a resposta se perde no caminho. Devolve como religar a rede. */
export async function loseResponses(page: Page, path: string) {
  await page.route(path, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    await route.abort();
  });
  return () => page.unroute(path);
}

/** As cartas do deck aberto no Deck Builder e a contagem delas. */
export const inDeck = (page: Page) => page.locator("#deck");
export const deckSize = (page: Page) => page.getByText(/^\d+\/60$/);

const opaquePixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNwaDgAAAKEAYEml6crAAAAAElFTkSuQmCC",
  "base64",
);
/** As cartas grandes, que só o desenho da imagem pede, saem daqui: o site de origem lento não reprova um teste nosso. */
export const serveLargeCards = (page: Page) =>
  page.route("https://assets.tcgdex.net/**", (route) =>
    route.fulfill({ contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: opaquePixel }),
  );
