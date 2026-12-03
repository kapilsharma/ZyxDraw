// Underlines in the left panel (#69): "did you mean" fixes in one click, and layout hints.
import { EditorState, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { compile } from "@zoeynyxx/zyxd";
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
