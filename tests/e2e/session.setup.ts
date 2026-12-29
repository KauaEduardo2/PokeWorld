import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("cria a sessão usada pelas telas", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Resultado de dezembro" })).toBeVisible();
  await page.context().storageState({ path: "test-results/session.json" });
});
