import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  // Build output and the Node build script are not plugin code.
  globalIgnores(["node_modules", "main.js", "esbuild.config.mjs"]),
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
