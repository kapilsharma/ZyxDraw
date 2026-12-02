// styles.css is built (#66): the editor's CSS from the package, then src/styles/plugin.css.
// This fails when styles.css is older than its parts: run `npm run build` and commit it again.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n").trim();
const styles = read(resolve(__dirname, "../../styles.css"));

describe("styles.css", () => {
  it("holds the editor's CSS from the package, then the plugin's own, in that order", () => {
    const parts = [
      read(require.resolve("@zoeynyxx/zyxd/editor/drawing.css")),
      read(require.resolve("@zoeynyxx/zyxd/editor/panels.css")),
      read(resolve(__dirname, "../../src/styles/plugin.css")),
    ];
    let at = 0;
    for (const part of parts) {
      const found = styles.indexOf(part, at);
      expect(found, "styles.css is out of date: run npm run build").toBeGreaterThanOrEqual(at);
      at = found + part.length;
    }
  });

  it("says it is built", () => {
    expect(styles.startsWith("/* Built by esbuild.config.mjs: do not edit.")).toBe(true);
  });
});
