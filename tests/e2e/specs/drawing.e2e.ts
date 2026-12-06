import { browser, expect } from "@wdio/globals";
import { VIEW, command, drawnRects, freshStart, openDrawing, readVaultFile, zyxErrors } from "../helpers";

/** A .zyxd file: the text area, the drawing area, typing, modes, panels, problems and export. */
describe("Drawing view", function () {
  before(async function () {
    await freshStart();
    await openDrawing("Simple.zyxd");
  });

  it("opens a .zyxd file with the text area and the drawing area", async function () {
    await expect(browser.$(`${VIEW} .zyxdraw-text-area .cm-editor`)).toExist();
    const text = await browser.$(`${VIEW} .zyxdraw-text-area .cm-content`).getText();
    expect(text).toContain("api is rect(");
    // Two boxes. The drawing has a real size (layout happened).
    expect(await drawnRects()).toBe(2);
    const size = await browser.$(`${VIEW} .zyxdraw-svg`).getSize();
    expect(size.width).toBeGreaterThan(50);
    expect(size.height).toBeGreaterThan(20);
  });

  it("redraws and saves when text is typed", async function () {
    await browser.$(`${VIEW} .cm-content`).click();
    await browser.keys(["Control", "End"]);
    await browser.keys("Enter");
    // Typed like a user. The editor may close brackets on its own; typing ")" over one is fine.
    await browser.keys("cache is rect(x=20, y=120, width=80, height=40)".split(""));
    await browser.keys("Escape");

    await browser.waitUntil(async () => (await drawnRects()) === 3, { timeoutMsg: "the typed box was not drawn" });
    // Obsidian saves a text file view a moment after the last edit.
    await browser.waitUntil(async () => (await readVaultFile("Simple.zyxd"))?.includes("cache is rect(") ?? false, {
      timeout: 15_000,
      timeoutMsg: "the typed line was not saved to Simple.zyxd",
    });
  });

  it("switches between text only, drawing only, and both", async function () {
    const shown = () =>
      browser.execute((view) => {
        const visible = (sel: string) => {
          const el = document.querySelector<HTMLElement>(`${view} ${sel}`);
          return !!el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
        };
        return { text: visible(".zyxdraw-text-area"), drawing: visible(".zyxdraw-svg") };
      }, VIEW);
    const is = (s: { text: boolean; drawing: boolean }, text: boolean, drawing: boolean) => s.text === text && s.drawing === drawing;

    await command("mode-source");
    await browser.waitUntil(async () => is(await shown(), true, false), {
      timeoutMsg: "text only did not hide the drawing",
    });
    await command("mode-drawing");
    await browser.waitUntil(async () => is(await shown(), false, true), {
      timeoutMsg: "drawing only did not hide the text",
    });
    await command("mode-split");
    await browser.waitUntil(async () => is(await shown(), true, true), {
      timeoutMsg: "text and drawing did not show both",
    });
  });

  it("toggles the panels, the grid and wrapping without errors", async function () {
    const ids = await browser.executeObsidian(({ app }) =>
      Object.keys((app as unknown as { commands: { commands: Record<string, unknown> } }).commands.commands)
        .filter((id) => /^zyxdraw:toggle-.*-panel$/.test(id))
        .map((id) => id.slice("zyxdraw:".length)),
    );
    expect(ids.length).toBeGreaterThan(0);
    // Each twice, so the view ends as it started.
    for (const id of [...ids, "toggle-grid", "toggle-wrap"]) {
      await command(id);
      await command(id);
    }
    expect(await drawnRects()).toBe(3);
  });

  it("exports the drawing as SVG next to the file", async function () {
    await command("export-svg");
    await browser.waitUntil(async () => (await readVaultFile("Simple.svg")) !== null, { timeoutMsg: "Simple.svg was not written" });
    const svg = (await readVaultFile("Simple.svg"))!;
    expect(svg.trimStart().startsWith("<svg")).toBe(true);
    expect(svg.match(/<rect/g)?.length).toBe(3);
  });

  it("lists the problems of a broken drawing", async function () {
    await openDrawing("Broken.zyxd");
    await browser.waitUntil(
      () => browser.execute((view) => document.querySelector<HTMLElement>(`${view} .zyxdraw-problems`)?.innerText ?? "", VIEW).then((t) => t.includes("ZYX101")),
      { timeoutMsg: "the problem list did not show ZYX101" },
    );
    // The rest of the drawing still shows.
    expect(await drawnRects()).toBe(1);
  });

  it("logged no errors", async function () {
    expect(await zyxErrors()).toEqual([]);
  });
});
