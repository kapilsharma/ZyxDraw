import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  // Build output, the Node build script and the e2e tests (WebdriverIO, not plugin code) are skipped.
  globalIgnores(["node_modules", "main.js", "esbuild.config.mjs", "tests/e2e", "wdio.conf.mts", ".obsidian-cache"]),
  // The same rules as Obsidian's community plugin review (ESLint, type-checked typescript-eslint, Obsidian rules).
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["eslint.config.mjs", "vitest.config.ts"],
        },
      },
    },
  },
]);
