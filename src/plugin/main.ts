import { Notice, Plugin, TFile, TFolder, addIcon } from "obsidian";
import { ErrorLog, writeDebugReport } from "./debug";
import { registerEmbeds } from "./embed";
import { createCanvasMeasurer, mountSvg, zyxCodeBlockHighlighting, type ShapesLibrary } from "@zoeynyxx/zyxd/editor";
import { runExport, type ExportKind } from "./export";
import { compileInVault } from "./host";
import { libraryFiles, readLibraries } from "./library-folder";
import { renderProblems } from "./problems";
import { LOGO_ICON, logoIconContent } from "./logo";
import { libraryTemplate } from "./library-template";
import { DRAWING, LIBRARY, NewDrawingModal } from "./new-drawing";
import { DEFAULT_SETTINGS, PANELS, PANEL_NAME, ZyxSettingTab, type Guide, type Panel, type ViewMode, type ZyxSettings } from "./settings";
import { VIEW_TYPE_ZYX, ZyxView } from "./zyx-view";

const EXTENSION = "zyxd";
/** Libraries: definitions only, opened in the same view (issue #13). */
const LIBRARY_EXTENSION = "zyxdl";

const SAMPLE = `# New ZyxDraw drawing
canvas(width=400, height=200)

primary is style(fill=steelblue, stroke=white, stroke-width=2)

api is rect(x=20, y=20, width=120, height=60, style=primary)
db is rect(right-of=api 60, y=20, width=120, height=60, style=primary)
line(from=api, to=db, arrow=end, label="SQL")
`;

const EXPORTS: { kind: ExportKind; id: string; name: string; menu?: string; icon: string }[] = [
  { kind: "svg", id: "export-svg", name: "Export as SVG", menu: "Export as SVG", icon: "image-down" },
  { kind: "png", id: "export-png", name: "Export as PNG", menu: "Export as PNG", icon: "image-down" },
  { kind: "canvas", id: "export-canvas", name: "Export as JSON Canvas", menu: "Export as JSON Canvas", icon: "layout-dashboard" },
  { kind: "copy-svg", id: "copy-svg", name: "Copy as SVG", icon: "copy" },
  { kind: "copy-png", id: "copy-png", name: "Copy as PNG", icon: "copy" },
];

export default class ZyxDrawPlugin extends Plugin {
  override settings: ZyxSettings = { ...DEFAULT_SETTINGS };
  readonly errors = new ErrorLog();
  /** Mouse coordinates over a drawing (desktop only: mobile has no status bar). */
  private coordinatesEl: HTMLElement | null = null;
  /** The library folder's libraries for the Shapes tab (#74): read on first use, kept until Refresh. */
  private libraries: Promise<ShapesLibrary[]> | null = null;

  override async onload(): Promise<void> {
    await this.loadSettings();
    // The logo, drawn from its own ZyxDraw source: ribbon, tabs, commands.
    addIcon(LOGO_ICON, logoIconContent());
    this.addSettingTab(new ZyxSettingTab(this.app, this));

    this.coordinatesEl = this.addStatusBarItem();
    this.coordinatesEl.addClass("zyxdraw-coordinates");
    this.showCoordinates(null);
    const guides: [Guide, string, string][] = [
      ["grid", "toggle-grid", "Toggle grid"],
      ["coordinates", "toggle-coordinates", "Toggle mouse coordinates"],
    ];
    for (const [guide, id, name] of guides) {
      this.addCommand({ id, name, callback: () => this.setGuide(guide, !this.guideOn(guide)) });
    }

    // Collect errors for the debug report.
    this.registerDomEvent(window, "error", (e) => this.errors.add("error", e.error ?? e.message));
    this.registerDomEvent(window, "unhandledrejection", (e) => this.errors.add("unhandled promise", e.reason));
    this.addCommand({
      id: "debug-report",
      name: "Write debug report",
      callback: async () => {
        try {
          const file = await writeDebugReport(this.app, this.manifest, this.errors);
          new Notice(`ZyxDraw: wrote ${file.path}`);
        } catch (err) {
          this.errors.add("debug report", err);
          new Notice(`ZyxDraw: debug report failed: ${String(err)}`);
        }
      },
    });

    // Colors for ```zyxd blocks while editing notes.
    this.registerEditorExtension(zyxCodeBlockHighlighting());

    this.registerView(VIEW_TYPE_ZYX, (leaf) => new ZyxView(leaf, this));
    this.registerExtensions([EXTENSION, LIBRARY_EXTENSION], VIEW_TYPE_ZYX);

    // ```zyxd code blocks inside notes (read-only). Imports resolve relative to the note.
    this.registerMarkdownCodeBlockProcessor(EXTENSION, async (source, el, ctx) => {
      const result = await compileInVault(this.app, source, ctx.sourcePath, { measurer: createCanvasMeasurer(), libraryFolder: this.settings.libraryFolder });
      mountSvg(el.createDiv({ cls: "zyxdraw-block" }), result.svg);
      // Layout hints help while editing; a note shows only real problems (#69).
      // Line numbers count from the block's first line, so the name says it is a block (#72).
      const blockName = `${ctx.sourcePath.split("/").pop()?.replace(/\.md$/, "") ?? "note"} (zyxd block)`;
      renderProblems(el.createDiv({ cls: "zyxdraw-problems" }), blockName, source, result.diagnostics.filter((d) => d.severity !== "hint"));
    });

    // ![[diagram.zyxd]] embeds in notes.
    registerEmbeds(this);

    this.addRibbonIcon(LOGO_ICON, "New ZyxDraw drawing", () => this.createDrawing());
    this.addCommand({ id: "new-drawing", name: "New drawing", icon: LOGO_ICON, callback: () => this.createDrawing() });
    this.addCommand({ id: "new-library", name: "New library", icon: LOGO_ICON, callback: () => this.createLibrary() });

    // The problems of the open drawing as text, to paste to an AI (#72).
    this.addCommand({
      id: "copy-problems",
      name: "Copy problems",
      icon: "copy",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(ZyxView);
        if (!view) return false;
        if (!checking) view.copyProblems();
        return true;
      },
    });

    // Each panel: shown or hidden (#74, #77), fixed or floating (#77).
    for (const panel of PANELS) {
      this.addCommand({
        id: `toggle-${panel}-panel`,
        name: `Toggle ${PANEL_NAME[panel].charAt(0).toLowerCase()}${PANEL_NAME[panel].slice(1)}`,
        checkCallback: (checking) => {
          const view = this.app.workspace.getActiveViewOfType(ZyxView);
          if (!view) return false;
          if (!checking) view.togglePanel(panel);
          return true;
        },
      });
      this.addCommand({
        id: `float-${panel}-panel`,
        name: `Float or fix the ${PANEL_NAME[panel].charAt(0).toLowerCase()}${PANEL_NAME[panel].slice(1)}`,
        callback: () => {
          const floating = !this.settings.floatingPanels.includes(panel);
          this.setPanelFloating(panel, floating);
          new Notice(`ZyxDraw: ${PANEL_NAME[panel].toLowerCase()} ${floating ? "floats over the drawing" : "sits beside the drawing"}`);
        },
      });
    }

    this.addCommand({
      id: "go-to-definition",
      name: "Go to definition",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(ZyxView);
        if (!view) return false;
        if (!checking) view.goToDefinitionAtCursor();
        return true;
      },
    });

    this.addCommand({
      id: "toggle-wrap",
      name: "Toggle text wrapping",
      callback: () => {
        this.settings.wrapText = !this.settings.wrapText;
        void this.saveSettings();
        this.applyWrap();
        new Notice(`ZyxDraw: text wrapping ${this.settings.wrapText ? "on" : "off"}`);
      },
    });

    const modes: [ViewMode, string][] = [
      ["split", "Show text and drawing"],
      ["source", "Show text only"],
      ["drawing", "Show drawing only"],
    ];
    for (const [mode, name] of modes) {
      this.addCommand({
        id: `mode-${mode}`,
        name,
        checkCallback: (checking) => {
          const view = this.app.workspace.getActiveViewOfType(ZyxView);
          if (!view) return false;
          if (!checking) view.setMode(mode);
          return true;
        },
      });
    }

    for (const e of EXPORTS) {
      this.addCommand({
        id: e.id,
        name: e.name,
        checkCallback: (checking) => {
          const file = this.app.workspace.getActiveFile();
          if (!file || file.extension !== EXTENSION) return false;
          if (!checking) void this.export(file, e.kind);
          return true;
        },
      });
    }

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFolder) {
          menu.addItem((i) => i.setTitle("New ZyxDraw drawing").setIcon(LOGO_ICON).setSection("action-primary").onClick(() => this.createDrawing(file)));
          menu.addItem((i) => i.setTitle("New ZyxDraw library").setIcon(LOGO_ICON).setSection("action-primary").onClick(() => this.createLibrary(file)));
          return;
        }
        if (!(file instanceof TFile) || file.extension !== EXTENSION) return;
        for (const e of EXPORTS) {
          if (!e.menu) continue;
          menu.addItem((i) => i.setTitle(e.menu!).setIcon(e.icon).onClick(() => void this.export(file, e.kind)));
        }
      }),
    );

    // A library changed: open drawings may import it.
    this.registerEvent(
      this.app.vault.on("modify", (f) => {
        if (f instanceof TFile && f.extension === LIBRARY_EXTENSION) this.refreshDrawings(f);
      }),
    );
  }

  /** Re-compiles every open drawing (a library or the library folder changed), except `skip`. */
  refreshDrawings(skip?: TFile): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX)) {
      const view = leaf.view;
      if (view instanceof ZyxView && view.file !== skip) view.refresh();
    }
  }

  /**
   * The libraries in the library folder, for the Shapes tab (#74). Read the first time a Shapes tab
   * is shown, walking only the library folder, then kept: a library saved later shows after
   * **Refresh**. Drawings always read their imports fresh; only this list is kept.
   */
  shapeLibraries(): Promise<ShapesLibrary[]> {
    this.libraries ??= this.readLibraryFolder();
    return this.libraries;
  }

  /** **Refresh** in the Shapes tab, or a new library folder: reads the folder again. */
  async refreshShapeLibraries(): Promise<void> {
    this.libraries = this.readLibraryFolder();
    await this.libraries;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX)) {
      if (leaf.view instanceof ZyxView) leaf.view.shapeLibrariesChanged();
    }
  }

  private async readLibraryFolder(): Promise<ShapesLibrary[]> {
    const path = this.settings.libraryFolder;
    const folder = path ? this.app.vault.getAbstractFileByPath(path) : null;
    if (!(folder instanceof TFolder)) return [];
    return readLibraries(libraryFiles(folder), async (p) => {
      const file = this.app.vault.getAbstractFileByPath(p);
      return file instanceof TFile ? this.app.vault.cachedRead(file) : null;
    });
  }

  /** A panel floats over the drawing area, or sits beside the middle (#77), in every open drawing. */
  setPanelFloating(panel: Panel, floating: boolean): void {
    const rest = this.settings.floatingPanels.filter((p) => p !== panel);
    this.settings.floatingPanels = floating ? [...rest, panel] : rest;
    void this.saveSettings();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX)) {
      if (leaf.view instanceof ZyxView) leaf.view.applyFloating();
    }
  }

  async loadSettings(): Promise<void> {
    this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<ZyxSettings> | null) };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  /** Applies the layer toggles setting to every open drawing. */
  applyLayerToggles(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX)) {
      if (leaf.view instanceof ZyxView) leaf.view.setLayerToggles(this.settings.showLayerToggles);
    }
  }

  /** Applies the wrapping setting to every open drawing. */
  applyWrap(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX)) {
      if (leaf.view instanceof ZyxView) leaf.view.setWrap(this.settings.wrapText);
    }
  }

  guideOn(guide: Guide): boolean {
    return guide === "grid" ? this.settings.showGrid : this.settings.showCoordinates;
  }

  /** Turns the grid or the mouse coordinates on or off, in every open drawing. */
  setGuide(guide: Guide, on: boolean): void {
    if (guide === "grid") this.settings.showGrid = on;
    else this.settings.showCoordinates = on;
    void this.saveSettings();
    if (!this.settings.showCoordinates) this.showCoordinates(null);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX)) {
      if (leaf.view instanceof ZyxView) leaf.view.refreshGuides();
    }
  }

  /** Text for the status bar, or null to hide it (the mouse left the drawing). */
  showCoordinates(text: string | null): void {
    if (!this.coordinatesEl) return;
    this.coordinatesEl.setText(text ?? "");
    this.coordinatesEl.toggleClass("is-hidden", !text);
  }

  /** Exports the saved file, or the open view's text when it has unsaved changes. */
  private async export(file: TFile, kind: ExportKind): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(ZyxView);
    const source = view && view.file === file ? view.getViewData() : await this.app.vault.read(file);
    const result = await compileInVault(this.app, source, file.path, { measurer: createCanvasMeasurer(), libraryFolder: this.settings.libraryFolder });
    await runExport(this.app, file, result, kind, this.settings);
  }

  /**
   * Asks for a name, then creates and opens the drawing. Without a folder (ribbon, command) it
   * goes where Obsidian puts new files (setting "Default location for new notes").
   */
  private createDrawing(folder?: TFolder): void {
    const active = this.app.workspace.getActiveFile();
    const parent = folder ?? this.app.fileManager.getNewFileParent(active?.path ?? "");
    new NewDrawingModal(this.app, parent.path, DRAWING, (path) => this.createAndOpen(path, SAMPLE)).open();
  }

  /**
   * Asks for a library name, then creates and opens the library (issue #22). A dotted name
   * creates folders: `cloud.aws` is `cloud/aws.zyxdl`. Without a folder (command) it goes into
   * the library folder from the settings, created when needed.
   */
  private createLibrary(folder?: TFolder): void {
    const parent = folder ? folder.path : this.settings.libraryFolder;
    new NewDrawingModal(this.app, parent, LIBRARY, (path, name) => this.createAndOpen(path, libraryTemplate(name))).open();
  }

  /** Creates the file and any missing folders on its path, then opens it in a new tab. */
  private async createAndOpen(path: string, text: string): Promise<void> {
    const folders = path.split("/").slice(0, -1);
    for (let i = 1; i <= folders.length; i++) {
      const dir = folders.slice(0, i).join("/");
      const existing = this.app.vault.getAbstractFileByPath(dir);
      if (existing instanceof TFile) throw new Error(`${dir} is a file, not a folder`);
      if (!existing) await this.app.vault.createFolder(dir);
    }
    const file: TFile = await this.app.vault.create(path, text);
    await this.app.workspace.getLeaf(true).openFile(file);
  }
}
