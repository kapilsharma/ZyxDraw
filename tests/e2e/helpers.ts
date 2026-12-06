import { browser } from "@wdio/globals";
import { obsidianPage } from "wdio-obsidian-service";

/** The drawing view of the active tab. */
export const VIEW = ".workspace-leaf.mod-active .zyxdraw-view";

/**
 * Put the vault back as it started and close every tab, so each spec starts
 * from the same place. Faster than reloading Obsidian.
 */
export async function freshStart(): Promise<void> {
  await browser.executeObsidian(({ app }) => {
    app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.getRoot() === app.workspace.rootSplit) leaf.detach();
    });
  });
  await obsidianPage.resetVault();
  await watchErrors();
}

/**
 * Start recording errors that come from ZyxDraw: console.error lines that
 * mention it, and uncaught errors or rejections whose stack runs through it.
 * Obsidian's own noise is ignored. Read them with {@link zyxErrors}.
 */
export async function watchErrors(): Promise<void> {
  await browser.execute(() => {
    const w = window as unknown as { __zyxErrors?: string[]; __zyxWatching?: boolean };
    w.__zyxErrors = [];
    if (w.__zyxWatching) return;
    w.__zyxWatching = true;
    const keep = (text: string): void => {
      if (/zyx/i.test(text)) w.__zyxErrors!.push(text);
    };
    const original = console.error;
    console.error = (...args: unknown[]) => {
      keep(args.map((a) => (a instanceof Error ? `${a.message}\n${a.stack}` : String(a))).join(" "));
      original.apply(console, args);
    };
    window.addEventListener("error", (e) => keep(String(e.error?.stack ?? e.message)));
    window.addEventListener("unhandledrejection", (e) => keep(String((e.reason as Error)?.stack ?? e.reason)));
  });
}

/** Errors from ZyxDraw since the last {@link watchErrors} / {@link freshStart}. */
export async function zyxErrors(): Promise<string[]> {
  return browser.execute(() => (window as unknown as { __zyxErrors?: string[] }).__zyxErrors ?? []);
}

/** Run a ZyxDraw command by its id (without the `zyxdraw:` prefix). */
export async function command(id: string): Promise<void> {
  await browser.executeObsidianCommand(`zyxdraw:${id}`);
}

/** Open a vault file in a new tab, as a click in the file list would. */
export async function openFile(path: string): Promise<void> {
  await browser.executeObsidian(async ({ app }, p) => {
    const file = app.vault.getFileByPath(p);
    if (!file) throw new Error(`no file ${p}`);
    await app.workspace.getLeaf("tab").openFile(file, { active: true });
  }, path);
}

/** Open a drawing and wait until its drawing area shows the SVG. */
export async function openDrawing(path: string): Promise<void> {
  await openFile(path);
  await browser.$(`${VIEW} .zyxdraw-svg`).waitForExist();
}

/** How many `<rect>` the drawing area of the active tab shows. */
export async function drawnRects(): Promise<number> {
  return browser.execute((view) => document.querySelectorAll(`${view} .zyxdraw-svg rect`).length, VIEW);
}

/** The text of a vault file, or null if it does not exist. */
export async function readVaultFile(path: string): Promise<string | null> {
  return browser.executeObsidian(async ({ app }, p) => {
    return (await app.vault.adapter.exists(p)) ? app.vault.adapter.read(p) : null;
  }, path);
}
