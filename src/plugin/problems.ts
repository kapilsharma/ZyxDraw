// Copy problems (#72, package ZoeyNyxx/zyxd#11): a drawing's problems as text, the same as
// `zyxd check` prints them, so a person can paste them to the AI that wrote the drawing.
import { Notice } from "obsidian";
import { formatProblems, problemsOf, type CompileResult } from "@zoeynyxx/zyxd";
import { renderDiagnostics } from "@zoeynyxx/zyxd/editor";

type Diagnostics = CompileResult["diagnostics"];

/** The notice after copying: "1 problem copied", "3 problems copied". */
export function copiedMessage(count: number): string {
  return `ZyxDraw: ${count} problem${count === 1 ? "" : "s"} copied`;
}

/** Puts the text on the clipboard and says so. */
export async function copyText(text: string, count: number): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    new Notice(copiedMessage(count));
  } catch {
    new Notice("ZyxDraw: could not copy the problems");
  }
}

/** Copies the problems of `source`, named `file` in the text. With none, says so instead. */
export function copyProblems(file: string, source: string, diagnostics: Diagnostics): void {
  if (diagnostics.length === 0) {
    new Notice("ZyxDraw: this drawing has no problems");
    return;
  }
  void copyText(formatProblems(file, problemsOf(source, diagnostics)), diagnostics.length);
}

/**
 * The problem list with its **Copy problems** button, and a problem's help link ("How to get
 * libraries", #76). In a note, a click on either must not also reach the note (which would open
 * the embed or the code block's text).
 */
export function renderProblems(
  container: HTMLElement,
  file: string,
  source: string,
  diagnostics: Diagnostics,
  onClick?: (offset: number) => void,
): void {
  renderDiagnostics(container, source, diagnostics, onClick, { file, onCopy: (text, count) => void copyText(text, count) });
  const own = container.querySelectorAll(".zyxdraw-problems-copy, .zyxdraw-problem-help");
  for (const el of Array.from(own)) for (const type of ["click", "mousedown", "pointerdown"]) el.addEventListener(type, (e) => e.stopPropagation());
}
