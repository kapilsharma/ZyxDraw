/**
 * The problems of a drawing as CodeMirror underlines in the left panel. Plain code with no
 * Obsidian imports, so a test can check it.
 */
import type { Diagnostic as CmDiagnostic } from "@codemirror/lint";
import type { Diagnostic } from "@zoeynyxx/zyxd";

/**
 * `source`: the text the problems were found in; `length`: the editor's text length now. Layout
 * hints (package #9) keep CodeMirror's own faint `hint` look. A problem with a "did you mean"
 * suggestion (package #7) gets a button that writes the suggested name, as one undo step (#69).
 */
export function toUnderlines(diagnostics: readonly Diagnostic[], source: string, length: number): CmDiagnostic[] {
  return diagnostics.map((d) => {
    const from = Math.min(d.range.start, length);
    let to = Math.min(d.range.end, length);
    if (to <= from && from < length) to = from + 1;
    const underline: CmDiagnostic = { from, to, severity: d.severity, message: `${d.message} (${d.code})`, source: "ZyxDraw" };
    const s = d.suggestion;
    if (s && s.range.end <= length) {
      underline.actions = [
        {
          name: `Use ${s.text}`,
          apply: (view) => {
            if (view.state.doc.toString() !== source) return; // the text moved on: the range is stale
            view.dispatch({ changes: { from: s.range.start, to: s.range.end, insert: s.text }, userEvent: "input.complete" });
          },
        },
      ];
    }
    return underline;
  });
}
