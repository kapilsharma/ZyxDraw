import { browser, expect } from "@wdio/globals";
import { freshStart, zyxErrors } from "../helpers";

/** The plugin loads in a real Obsidian and offers its commands and settings. */
describe("ZyxDraw loads", function () {
  before(async function () {
    await freshStart();
  });

  it("is installed and enabled", async function () {
    const state = await browser.executeObsidian(({ app, plugins }) => ({
      enabled: (app as unknown as { plugins: { enabledPlugins: Set<string> } }).plugins.enabledPlugins.has("zyxdraw"),
      loaded: !!plugins.zyxdraw,
    }));
    expect(state).toEqual({ enabled: true, loaded: true });
  });

  it("registers its commands", async function () {
    const ids = await browser.executeObsidian(({ app }) =>
      Object.keys((app as unknown as { commands: { commands: Record<string, unknown> } }).commands.commands)
        .filter((id) => id.startsWith("zyxdraw:"))
        .map((id) => id.slice("zyxdraw:".length)),
    );
    for (const id of [
      "new-drawing",
      "new-library",
      "debug-report",
      "copy-problems",
      "go-to-definition",
      "toggle-wrap",
      "toggle-grid",
      "mode-split",
      "mode-source",
      "mode-drawing",
      "export-svg",
      "export-png",
      "export-canvas",
    ]) {
      expect(ids).toContain(id);
    }
  });

  it("draws its settings tab", async function () {
    // Drawn into the tab's own element: the sandboxed Obsidian does not show
    // the settings window to WebDriver.
    const text = await browser.executeObsidian(({ app }) => {
      type Tab = { id: string; containerEl: HTMLElement; display(): void };
      const tab = (app as unknown as { setting: { pluginTabs: Tab[] } }).setting.pluginTabs.find((t) => t.id === "zyxdraw");
      if (!tab) return null;
      tab.display();
      return tab.containerEl.innerText;
    });
    expect(text).not.toBeNull();
    expect(text).toContain("Default view");
    expect(text).toContain("Wrap long lines");
  });

  it("logged no errors", async function () {
    expect(await zyxErrors()).toEqual([]);
  });
});
