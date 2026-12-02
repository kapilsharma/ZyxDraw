// The Help tab links each tool to a section of the docs (issue #42). The help itself and the
// drawing area are in the package now (#66); this check stays here, next to docs/editing.md.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TOOLS, docsUrl } from "@zoeynyxx/zyxd/editor";

const read = (path: string) => readFileSync(resolve(__dirname, "../..", path), "utf8");

describe("tool help links", () => {
  it("links each tool to a section that exists in the docs: the pen and curve tools to the paths guide", () => {
    for (const tool of TOOLS) {
      const [url, anchor] = docsUrl(tool).split("#");
      const [, repo, file] = /^https:\/\/github\.com\/([\w-]+\/[\w-]+)\/blob\/main\/(docs\/[\w-]+\.md)$/.exec(url) ?? [];
      // The paths guide is with the language docs in the package repo; its npm package ships them.
      const paths = tool === "pen" || tool === "curve";
      expect(`${repo}/${file}`, tool).toBe(paths ? "ZoeyNyxx/zyxd/docs/paths.md" : "kapilsharma/ZyxDraw/docs/editing.md");
      const text = read(paths ? `node_modules/@zoeynyxx/zyxd/${file}` : file);
      const slugs = [...text.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].trim().toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-"));
      expect(slugs, tool).toContain(anchor);
    }
  });

});
