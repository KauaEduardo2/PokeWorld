import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // Só há 5 tentativas de login por minuto: as telas usam sessões abertas em tests/e2e/seed.ts.
  workers: 4,
  projects: [
    { name: "sign-in", testMatch: "sign-in.spec.ts", fullyParallel: true },
    { name: "screens", testMatch: "telas/*.spec.ts", fullyParallel: true, timeout: 60_000 },
  ],
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: "http://localhost:3100", channel: "msedge", trace: "retain-on-failure" },
  webServer: {
    command: "node --env-file=.env.test node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3100",
    url: "http://localhost:3100/entrar",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
