import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    // Telas nunca consultam o banco direto: passam pelos módulos, que exigem o contexto do negócio.
    files: ["src/app/**/*.{ts,tsx}", "src/modules/*/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/shared/db", "@/generated/*", "**/shared/db", "**/generated/**"],
              message: "Use as funções do módulo, que exigem o contexto do negócio.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/shared/ui/select.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name='select']",
          message: "Use o componente Select, de src/shared/ui/select.tsx.",
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "next-env.d.ts",
    "src/generated/**",
    "docs/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
