import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const resolve = {
  alias: { "@tests": path("./tests"), "@": path("./src"), "server-only": path("./tests/support/server-only.ts") },
};

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["src/**/*.test.ts"] } },
      {
        resolve,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          setupFiles: ["tests/support/integration-setup.ts"],
          // Os arquivos compartilham o mesmo banco de testes.
          fileParallelism: false,
        },
      },
    ],
  },
});
