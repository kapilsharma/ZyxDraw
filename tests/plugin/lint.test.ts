// Underlines in the text area (#69): "did you mean" fixes in one click, layout hints, and help links (#76).
import { EditorState, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { compile, LIBRARY_HELP } from "@zoeynyxx/zyxd";
import { describe, expect, it } from "vitest";
import { toUnderlines } from "../../src/plugin/lint";

/** A stand-in for the editor: its state, and every change dispatched to it. */
function editor(text: string) {
  let state = EditorState.create({ doc: text });
  const view = {
    get state() {
      return state;
    },
    dispatch(spec: TransactionSpec) {
      state = state.update(spec).state;
    },
  } as unknown as EditorView;
  return { view, text: () => state.doc.toString() };
}

describe("underlines", () => {
  it("offers the suggested name as a button that fixes the text", () => {
    const src = "api is rect(x=0, y=0, width=10, height=10)\nline(from=apii, to=api)";
    const [u] = toUnderlines(compile(src).diagnostics, src, src.length);
    expect(u.message).toBe("Unknown shape `apii`. Did you mean `api`? (ZYX201)");
    expect(u.actions?.map((a) => a.name)).toEqual(["Use api"]);
    const e = editor(src);
    u.actions![0].apply(e.view, u.from, u.to);
    expect(e.text()).toBe("api is rect(x=0, y=0, width=10, height=10)\nline(from=api, to=api)");
  });

  it("does nothing when the text changed since", () => {
    const src = "api is rect(x=0, y=0, width=10, height=10)\nline(from=apii, to=api)";
    const [u] = toUnderlines(compile(src).diagnostics, src, src.length);
    const e = editor(`# a new first line\n${src}`);
    u.actions![0].apply(e.view, u.from, u.to);
    expect(e.text()).toBe(`# a new first line\n${src}`);
  });

  it("gives no button without a suggestion", () => {
    const src = "box is elephant(x=0)";
    const [u] = toUnderlines(compile(src).diagnostics, src, src.length);
    expect(u.actions).toBeUndefined();
  });

  it("keeps layout hints as hints (CodeMirror shows them faintly)", () => {
    const src = "canvas(width=200, height=100)\nlost is rect(x=500, y=10, width=20, height=20)";
    const underlines = toUnderlines(compile(src).diagnostics, src, src.length);
    expect(underlines.map((u) => u.severity)).toEqual(["hint"]);
  });
});

describe("Library not found (#76)", () => {
  const drawing = "import say from shapes.speech\ncanvas(width=200, height=100)\n";

  it("gets a button that opens the help page", () => {
    const opened: string[] = [];
    const [u] = toUnderlines(compile(drawing, { path: "Notes/d.zyxd", libraryFolder: "Lib" }).diagnostics, drawing, drawing.length, (url) => opened.push(url));
    expect(u.message).toContain("Zyxd library `shapes.speech` not found");
    expect(u.actions?.map((a) => a.name)).toEqual([LIBRARY_HELP.text]);
    u.actions![0].apply(editor(drawing).view, u.from, u.to);
    expect(opened).toEqual([LIBRARY_HELP.url]);
  });

  it("says where a library saved without its folder should go", () => {
    const misplaced = "---\nname: shapes.speech\n---\nexport say\nsay is shape():\n  r is rect(width=10, height=10)\n";
    const r = compile(drawing, { path: "Notes/d.zyxd", libraryFolder: "Lib", libraries: new Map([["Lib/speech.zyxdl", misplaced]]) });
    const [u] = toUnderlines(r.diagnostics, drawing, drawing.length);
    expect(u.message).toContain("`Lib/speech.zyxdl` says it is `shapes.speech`: move it to `Lib/shapes/`");
  });
});
