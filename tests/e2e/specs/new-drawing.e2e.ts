import { browser, expect } from "@wdio/globals";
import { VIEW, command, drawnRects, freshStart, readVaultFile, zyxErrors } from "../helpers";

/** "New drawing": name it, and it opens with the sample drawing. */
describe("New drawing", function () {
  before(async function () {
    await freshStart();
  });

  it("asks for a name and creates the file", async function () {
    await command("new-drawing");
    const input = browser.$(".modal-container .zyxdraw-new-drawing input[type='text']");
    await input.waitForDisplayed();
    await input.setValue("My drawing");
    await browser.keys("Enter");
    await browser.$(".modal-container").waitForExist({ reverse: true });

    await browser.waitUntil(async () => (await readVaultFile("My drawing.zyxd")) !== null, {
      timeoutMsg: "My drawing.zyxd was not created",
    });
    expect(await readVaultFile("My drawing.zyxd")).toContain("canvas(");
  });

  it("opens the new drawing", async function () {
    await browser.$(`${VIEW} .zyxdraw-svg`).waitForExist();
    const file = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path ?? null);
    expect(file).toBe("My drawing.zyxd");
    expect(await drawnRects()).toBe(2);
  });

  it("refuses a name that is already taken", async function () {
    await command("new-drawing");
    const input = browser.$(".modal-container .zyxdraw-new-drawing input[type='text']");
    await input.waitForDisplayed();
    await input.setValue("Simple");
    await browser.keys("Enter");
    await browser.waitUntil(
      () => browser.execute(() => document.querySelector<HTMLElement>(".zyxdraw-new-drawing-problem")?.innerText ?? "").then((t) => t.includes("already exists")),
      { timeoutMsg: "no 'already exists' message" },
    );
    await browser.keys("Escape");
    await browser.$(".modal-container").waitForExist({ reverse: true });
  });

  it("logged no errors", async function () {
    expect(await zyxErrors()).toEqual([]);
  });
});
