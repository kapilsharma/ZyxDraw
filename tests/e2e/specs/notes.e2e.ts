import { browser, expect } from "@wdio/globals";
import { freshStart, openFile, zyxErrors } from "../helpers";

/** Drawings inside notes: a ```zyxd block and a ![[drawing.zyxd]] embed. */
describe("Drawings in notes", function () {
  before(async function () {
    await freshStart();
    await openFile("Note.md");
    // Reading view, so blocks and embeds are drawn.
    await browser.executeObsidian(async ({ app }) => {
      const leaf = app.workspace.getMostRecentLeaf()!;
      await leaf.setViewState({ ...leaf.getViewState(), state: { ...leaf.getViewState().state, mode: "preview" } });
    });
  });

  it("draws a zyxd code block", async function () {
    const block = browser.$(".workspace-leaf.mod-active .markdown-reading-view .zyxdraw-block svg");
    await block.waitForExist();
    // The block's own box is tomato.
    const html = await browser.execute(
      () => document.querySelector(".workspace-leaf.mod-active .markdown-reading-view .zyxdraw-block svg")?.outerHTML ?? "",
    );
    expect(html).toContain("tomato");
  });

  it("draws an embedded drawing", async function () {
    const embed = browser.$(".workspace-leaf.mod-active .markdown-reading-view .zyxdraw-embed svg");
    await embed.waitForExist();
    const rects = await browser.execute(
      () => document.querySelectorAll(".workspace-leaf.mod-active .markdown-reading-view .zyxdraw-embed svg rect").length,
    );
    expect(rects).toBe(2);
  });

  it("logged no errors", async function () {
    expect(await zyxErrors()).toEqual([]);
  });
});
