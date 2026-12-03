// Copy problems (#72): the problems as `zyxd check` prints them, on the clipboard, with a notice.
import { compile } from "@zoeynyxx/zyxd";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const notices: string[] = [];
vi.mock("obsidian", () => ({
  Notice: class {
    constructor(message: string) {
      notices.push(message);
    }
  },
}));

const { copiedMessage, copyProblems } = await import("../../src/plugin/problems");

let clipboard: string | null = null;
beforeEach(() => {
  notices.length = 0;
  clipboard = null;
  vi.stubGlobal("navigator", { clipboard: { writeText: (text: string) => Promise.resolve(void (clipboard = text)) } });
});
afterEach(() => vi.unstubAllGlobals());

/** Lets the clipboard promise settle. */
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("Copy problems", () => {
  it("copies every problem in the zyxd check format, then says how many", async () => {
    const source = "canvas(1400, 920, white)\nbox is rect(x=10, y=10, width=60, height=40)\n";
    const { diagnostics } = compile(source);
    copyProblems("login.zyxd", source, diagnostics);
    await settle();
    const lines = String(clipboard).split("\n");
    expect(lines[0]).toMatch(/^login\.zyxd:1:\d+: error ZYX112: /);
    expect(lines).toHaveLength(diagnostics.length + 1);
    expect(lines[lines.length - 1]).toBe(`${diagnostics.length} errors, 0 warnings`);
    expect(notices).toEqual([copiedMessage(diagnostics.length)]);
  });

  it("says so when there is nothing to copy", async () => {
    copyProblems("ok.zyxd", "canvas(width=100, height=100)\n", []);
    await settle();
    expect(clipboard).toBeNull();
    expect(notices).toEqual(["ZyxDraw: this drawing has no problems"]);
  });

  it("counts in plain words", () => {
    expect(copiedMessage(1)).toBe("ZyxDraw: 1 problem copied");
    expect(copiedMessage(3)).toBe("ZyxDraw: 3 problems copied");
  });
});
