import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import playwright from "eslint-plugin-playwright";
import tseslint from "typescript-eslint";

export default defineConfig([
  // Generated output, third-party skill files and local-only folders.
  globalIgnores([
    "**/node_modules/",
    "test-results/",
    "playwright-report/",
    "docker-reports/",
    "blob-report/",
    ".claude/",
    ".playwright*/",
    ".ai-agents/workflow/reports/",
    "tests/seed.spec.ts", // empty starting point for the Playwright MCP agents
  ]),

  {
    files: ["**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // A missing await lets a test pass before its check has finished.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      // Playwright fixtures must be written as async ({}, use) => ...
      "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
    },
  },

  {
    files: ["tests/**/*.ts"],
    extends: [playwright.configs["flat/recommended"]],
    rules: {
      // Our checks live in page objects and are named expectXxx().
      "playwright/expect-expect": ["error", { assertFunctionPatterns: ["^expect", "\\.expect"] }],
      "playwright/no-networkidle": "error",
      "playwright/no-wait-for-timeout": "error",
    },
  },

  // Learning samples: one test covers both accepted and rejected logins on purpose.
  {
    files: ["tests/MultiUser*.spec.ts"],
    rules: {
      "playwright/no-conditional-in-test": "off",
      "playwright/no-conditional-expect": "off",
      "playwright/no-skipped-test": "off",
      "playwright/expect-expect": "off",
    },
  },

  // Node scripts for CI and the AI workflow.
  {
    files: ["**/*.js"],
    extends: [js.configs.recommended],
    rules: {
      // These scripts print only error.message, which already includes the original one.
      "preserve-caught-error": "off",
    },
    languageOptions: {
      sourceType: "commonjs",
      globals: Object.fromEntries(
        ["require", "module", "exports", "__dirname", "__filename", "process", "console", "Buffer", "URL", "URLSearchParams", "fetch", "AbortSignal", "AbortController", "setTimeout", "clearTimeout"].map((name) => [name, "readonly"]),
      ),
    },
  },
]);
