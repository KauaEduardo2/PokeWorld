import { expect, test as base, type Page } from "@playwright/test";
import { dashboardTitle, sessionFile, type Shop } from "./fixtures";

/** Cada teste diz em que negócio trabalha; sem dizer, usa o de leitura e não pode gravar nada. Começa com o Painel aberto. */
export const test = base.extend<{ shop: Shop }>({
  shop: ["leitura", { option: true }],
  storageState: async ({ shop }, provide) => provide(sessionFile(shop)),
  page: async ({ page }, provide) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: dashboardTitle })).toBeVisible();
    await provide(page);
  },
});

/** Abre uma página pelo menu. */
export async function go(page: Page, name: string) {
  await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}
