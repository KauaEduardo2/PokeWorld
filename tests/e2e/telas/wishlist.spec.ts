import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { checkScreen, serveLargeCards } from "../helpers";
import { go, test } from "../screen-test";

test.beforeEach(({ page }) => serveLargeCards(page));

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
  await expect(picture).toHaveAccessibleName(
    "Cartas da wishlist: 2 Dragapult ex, 1 Dragapult ex, 1 Dreepy, 1 Energia Psíquica",
    { timeout: 20_000 },
  );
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
  await expect(picture).toHaveAccessibleName("Cartas da wishlist: 3 Dragapult ex, 1 Dreepy, 1 Energia Psíquica", {
    timeout: 20_000,
  });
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
    for (const [width, height] of [
      [1440, 900],
      [1366, 650],
      [768, 1024],
      [390, 844],
      [360, 640],
    ] as const) {
      await page.setViewportSize({ width, height });
      // Ao mudar o tamanho, as cartas são rearrumadas e a imagem é refeita: vale a que ficou pronta.
      await expect(async () => {
        const extra = await page.evaluate(
          () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
        );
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
      return {
        width: image.width,
        height: image.height,
        corner: alpha(1, 1),
        gap: alpha(615, 400),
        card: alpha(300, 400),
      };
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
  await expect(page.getByText("Sem imagem disponível, sai só com o nome: Dreepy TWM 128.")).toBeVisible({
    timeout: 20_000,
  });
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
  await context.route("https://web.whatsapp.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" }),
  );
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
  await expect(page.getByRole("link", { name: "Abrir o WhatsApp" })).toHaveAttribute(
    "href",
    "https://web.whatsapp.com/",
  );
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
