// Patterns and shadow in the editor (issue #59; the language side is ZoeyNyxx/zyxd#4 and #5).
import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { scanHighlights } from "../../src/plugin/highlight";
import { complete } from "../../src/plugin/language";

/** Suggestions at the end of `doc`, as when typing there. */
function suggest(doc: string): string[] {
  const state = EditorState.create({ doc });
  const result = complete(new CompletionContext(state, doc.length, true), false);
  return (result?.options ?? []).map((o) => o.label);
}

const DOC = "hatch is pattern(color=gray)\nsky is gradient(from=white, to=blue)\n";

describe("patterns and shadow in the editor", () => {
  it("colors `pattern` as a keyword", () => {
    const doc = "hatch is pattern(color=gray)";
    const kw = scanHighlights(doc).find((t) => doc.slice(t.from, t.to) === "pattern");
    expect(kw?.cls).toBe("keyword");
  });

  it("offers `pattern` after `name is`", () => {
    expect(suggest("hatch is ")).toContain("pattern");
  });

  it("offers patterns and gradients wherever a color goes", () => {
    const fill = suggest(DOC + "box is rect(fill=");
    expect(fill).toContain("hatch");
    expect(fill).toContain("sky");
    expect(suggest(DOC + "canvas(background=")).toContain("hatch");
  });

  it("offers a pattern's own attributes and types, but no patterns inside a pattern", () => {
    expect(suggest(DOC + "p is pattern(")).toEqual(expect.arrayContaining(["type", "color", "background", "gap", "size", "angle"]));
    expect(suggest(DOC + "p is pattern(type=")).toEqual(["lines", "cross", "grid", "dots"]);
    expect(suggest(DOC + "p is pattern(color=")).not.toContain("hatch");
  });

  it("offers yes and no for `shadow`", () => {
    expect(suggest("box is rect(shadow=")).toEqual(["yes", "no"]);
    expect(suggest("box is rect(")).toContain("shadow");
  });

  it("lists patterns for `export`", () => {
    expect(suggest(DOC + "export ")).toContain("hatch");
  });
});
