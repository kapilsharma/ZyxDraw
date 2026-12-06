import { Menu, Notice, Platform, Scope, TFile, TextFileView, WorkspaceLeaf, debounce, type Modifier, type ViewStateResult } from "obsidian";
import { Compartment, EditorState, Transaction } from "@codemirror/state";
import { EditorView, drawSelection, hoverTooltip, keymap, lineNumbers, highlightActiveLine } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, toggleComment, undo } from "@codemirror/commands";
import { linter, lintGutter, type Diagnostic as CmDiagnostic } from "@codemirror/lint";
import {
  Diagnostics,
  importCandidates,
  LIBRARY_HELP,
  parse,
  type CompileResult,
  type Scene,
  type SourceRange,
  type TextMeasurer,
} from "@zoeynyxx/zyxd";
import {
  applyEdits,
  brokenReferences,
  deleteShape,
  moveShapeTo,
  findShape,
  layerOf,
  newLayer,
  editableShape,
  pointSourceRange,
  layers,
  galleryLayers,
  toggleHidden,
  stepsAt,
  nameDefinition,
  type PathStep,
  type DefinitionLink,
  type EditResult,
} from "@zoeynyxx/zyxd/edit";
import { definitionAtCursor, definitionLinks } from "./navigate";
import { layerToggles, layerTracking, setLayers } from "./layers";
import { LOGO_ICON } from "./logo";
import { ConfirmModal } from "./confirm";
import { DEFAULT_SETTINGS, LEFT_PANEL_TABS, PANELS, RIGHT_PANEL_TABS, type LeftPanelTab, type Panel, type RightPanelTab } from "./settings";
import { createSplitter } from "./splitter";
import { toUnderlines } from "./lint";
import { compileInVault } from "./host";
import { copyProblems, renderProblems } from "./problems";
import { AttributesForm, DrawingEditor, HelpView, LayersView, ShapesView, createCanvasMeasurer, zyxLanguageSupport, type ShapeRef, type ShapesLibrary } from "@zoeynyxx/zyxd/editor";
import { obsidianUi } from "./ui";
import type ZyxDrawPlugin from "./main";
import type { ViewMode } from "./settings";

export const VIEW_TYPE_ZYX = "zyxdraw-view";


/**
 * Cursor and selection colors from the Obsidian theme. Set as a CodeMirror theme because
 * CodeMirror's own defaults (black cursor) are injected after plugin CSS and would win.
 */
const caret = "var(--caret-color, var(--text-normal))";
const obsidianTheme = EditorView.theme({
  ".cm-content": { caretColor: caret },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: caret, borderLeftWidth: "2px" },
  // Same selectors as CodeMirror's base theme, so these win on specificity too.
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection":
    {
      backgroundColor: "var(--text-selection, rgba(127, 127, 255, 0.3))",
    },
});

/** Left to right in the view header. */
const MODES: ViewMode[] = ["source", "split", "drawing"];
const MODE_ICON: Record<ViewMode, string> = { split: "columns-2", drawing: "shapes", source: "file-code" };
const MODE_LABEL: Record<ViewMode, string> = { split: "Text and drawing", drawing: "Drawing only", source: "Text only" };

/**
 * View for .zyxd files: our own CodeMirror 6 editor and the live drawing.
 * Text is the only source of truth. The drawing is recompiled from it after every change, and
 * drawing edits come back as text edits (one undo step each).
 */
export class ZyxView extends TextFileView {
  private editor: EditorView | null = null;
  private drawing: DrawingEditor | null = null;
  private problemsEl: HTMLElement | null = null;
  private attributes: AttributesForm | null = null;
  /** Under the drawing area. Today it shows the Attributes. */
  private bottomPanel: HTMLElement | null = null;
  private attributesButton: HTMLElement | null = null;
  private bottomSplitter: HTMLElement | null = null;
  /** Over the drawing area, under its toolbar: the panels set to float (#77). */
  private floats: HTMLElement | null = null;
  private center: HTMLElement | null = null;
  /** Left of the text area, with tabs: Shapes (#74). */
  private leftPanel: HTMLElement | null = null;
  private leftSplitter: HTMLElement | null = null;
  private shapesView: ShapesView | null = null;
  /** The libraries the Shapes list was given: the plugin's list, read once and kept until Refresh. */
  private shapesFrom: Promise<ShapesLibrary[]> | null = null;
  private leftTab: LeftPanelTab;
  private readonly leftTabButtons = new Map<LeftPanelTab, HTMLElement>();
  private leftButton: HTMLElement | null = null;
  private leftVisible: boolean;
  /** Right of the drawing area, with tabs: Layers (issue #11) and Help (issue #42). */
  private rightPanel: HTMLElement | null = null;
  private rightSplitter: HTMLElement | null = null;
  private layersView: LayersView | null = null;
  private helpView: HelpView | null = null;
  private rightTab: RightPanelTab;
  private readonly tabButtons = new Map<RightPanelTab, HTMLElement>();
  private layersButton: HTMLElement | null = null;
  private layersVisible: boolean;
  /** New shapes go into this layer. Follows the selection; kept for this open drawing only. */
  private activeLayer: string | null = null;
  /** Line wrapping, switchable without rebuilding the editor state (keeps undo history). */
  private readonly wrap = new Compartment();
  /** Eye icons next to the line numbers (setting "Show layer toggles in the text editor"). */
  private readonly eyes = new Compartment();
  /** A definition to show once the file's text is loaded (opened by go to definition). */
  private pendingReveal: { name: string | undefined; hops: number } | null = null;
  private bottomPanelVisible: boolean;
  private readonly modeButtons = new Map<ViewMode, HTMLElement>();
  private mode: ViewMode;
  private text = "";
  /** True while we push text into the editor ourselves, so it is not saved back as a user edit. */
  private applyingFileText = false;
  private measurer: TextMeasurer | null = null;
  private pending: { source: string; promise: Promise<CompileResult> } | null = null;
  private resolved: { source: string; result: CompileResult } | null = null;
  private renderVersion = 0;
  /** Library (issue #25): custom shapes hidden in the gallery with their eye. Not saved. */
  private readonly galleryHidden = new Set<string>();
  /** Library: the width the gallery's columns were fitted to. */
  private galleryWidth = 0;
  /** A shape just added (#75), selected before its line is compiled: its line is shown once it is. */
  private followPending: string | null = null;
  /** The text cursor is selecting a shape: do not move the cursor back to it. */
  private selectingFromText = false;

  private readonly renderSoon = debounce(() => void this.renderPreview(), 150, true);

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: ZyxDrawPlugin,
  ) {
    super(leaf);
    this.mode = plugin.settings.defaultMode;
    this.bottomPanelVisible = plugin.settings.showProperties;
    this.layersVisible = plugin.settings.showLayers;
    this.rightTab = (RIGHT_PANEL_TABS as readonly string[]).includes(plugin.settings.rightPanelTab) ? plugin.settings.rightPanelTab : "layers";
    this.leftVisible = plugin.settings.showLeftPanel;
    this.leftTab = (LEFT_PANEL_TABS as readonly string[]).includes(plugin.settings.leftPanelTab) ? plugin.settings.leftPanelTab : "shapes";
  }

  getViewType(): string {
    return VIEW_TYPE_ZYX;
  }

  override getDisplayText(): string {
    return this.file?.basename ?? "ZyxDraw";
  }

  override getIcon(): string {
    return LOGO_ICON;
  }

  override async onOpen(): Promise<void> {
    this.measurer = createCanvasMeasurer();
    this.contentEl.empty();
    this.contentEl.addClass("zyxdraw-view");
    // The left panel (tabs: Shapes, #74), then the middle: the text area and a column with the
    // drawing area and the bottom panel (Attributes, issue #8) under it; then the right panel
    // (tabs: Layers, issue #11; Help, issue #42).
    this.leftPanel = this.contentEl.createDiv({ cls: "zyxdraw-left-panel" });
    this.addLeftTabs(this.leftPanel);
    this.shapesView = new ShapesView(this.leftPanel, {
      pick: (shape) => this.addShape(shape),
      openChanged: (open) => {
        this.plugin.settings.shapesOpen = open;
        void this.plugin.saveSettings();
      },
    }, obsidianUi, { open: this.plugin.settings.shapesOpen, measurer: this.measurer ?? undefined });
    this.addShapesActions(this.shapesView.actions);
    // The middle: only the text and the drawing. The text area's width is a share of it.
    const middle = this.contentEl.createDiv({ cls: "zyxdraw-middle" });
    const textArea = middle.createDiv({ cls: "zyxdraw-text-area" });
    const center = middle.createDiv({ cls: "zyxdraw-center" });
    this.drawing = new DrawingEditor(center, {
      current: () => this.current(),
      apply: (edit, source) => this.applyEdit(edit, source),
      undo: () => this.editor && undo(this.editor),
      redo: () => this.editor && redo(this.editor),
      revealInSource: (path) => this.revealInSource(path),
      defaultUnit: () => this.plugin.settings.defaultUnit,
      selectionChanged: (path) => {
        this.attributes?.show(path);
        this.followLayer(path);
        if (path && !this.selectingFromText) this.followSelection(path);
      },
      guideOn: (guide) => this.plugin.guideOn(guide),
      toggleGuide: (guide) => this.plugin.setGuide(guide, !this.plugin.guideOn(guide)),
      showCoordinates: (text) => this.plugin.showCoordinates(text),
      pointSelected: (path, index) => this.followPoint(path, index),
      activeLayer: () => this.activeLayer,
      toolChanged: (tool) => this.helpView?.setTool(tool),
      dropShape: (shape, at) => this.addShape(shape, at),
    }, obsidianUi);
    this.bottomPanel = center.createDiv({ cls: "zyxdraw-bottom-panel" });
    this.attributes = new AttributesForm(this.bottomPanel, {
      current: () => this.current(),
      apply: (edit, source) => this.applyEdit(edit, source),
      revealInSource: (path) => this.revealInSource(path),
      select: (path) => this.drawing?.select(path),
      highlightStep: (path, step) => this.drawing?.highlightStep(path, step),
    }, obsidianUi);
    this.problemsEl = center.createDiv({ cls: "zyxdraw-problems" });
    this.center = center;
    // Floating panels (#77) lie over the drawing, below the toolbar so it stays usable.
    this.floats = this.drawing.el.createDiv({ cls: "zyxdraw-floats" });
    const toolbar = this.drawing.el.querySelector<HTMLElement>(".zyxdraw-toolbar");
    if (toolbar) {
      new ResizeObserver(() => this.floats?.setCssProps({ "--zyxdraw-floats-top": `${toolbar.offsetHeight}px` })).observe(toolbar);
    }
    this.rightPanel = this.contentEl.createDiv({ cls: "zyxdraw-right-panel" });
    this.addRightTabs(this.rightPanel);
    this.layersView = new LayersView(this.rightPanel, {
      current: () => this.current(),
      activeLayer: () => this.activeLayer,
      select: (path) => {
        this.followLayer(path);
        this.drawing?.select(path);
        this.layersView?.showSelection(path);
      },
      toggleHidden: (path) => this.toggleLayer(path),
      revealInSource: (path) => this.revealInSource(path),
      newLayer: () => this.editNow((t) => newLayer(t), (edit) => (this.activeLayer = edit.select ?? null)),
      delete: (path) => this.editChecked((t) => deleteShape(t, path), "Delete", "Delete anyway"),
      move: (path, place) => this.editChecked((t) => moveShapeTo(t, path, place), "Move", "Move anyway"),
    }, obsidianUi);
    this.helpView = new HelpView(this.rightPanel, obsidianUi);
    this.addDrawingHotkeys();
    this.addSplitters(middle, textArea, center);
    const refit = debounce(() => {
      const width = this.drawing?.stageWidth() ?? 0;
      if (this.isLibrary() && width > 0 && Math.abs(width - this.galleryWidth) > 40) this.refresh();
    }, 300, true);
    new ResizeObserver(refit).observe(center);
    this.editor = new EditorView({ parent: textArea, state: this.createState(this.text) });
    this.addModeButtons();
    this.setMode(this.mode);
    this.setBottomPanelVisible(this.bottomPanelVisible);
    this.setLayersVisible(this.layersVisible);
    this.setLeftPanelVisible(this.leftVisible);
    this.applyFloating();
    this.setWrap(this.plugin.settings.wrapText);
    void this.renderPreview();
  }

  override async onClose(): Promise<void> {
    this.editor?.destroy();
    this.editor = null;
    this.plugin.showCoordinates(null);
    this.drawing = null;
    this.attributes = null;
    this.bottomPanel = null;
    this.layersView = null;
    this.helpView = null;
    this.tabButtons.clear();
    this.rightPanel = null;
    this.shapesView = null;
    this.shapesFrom = null;
    this.leftTabButtons.clear();
    this.leftPanel = null;
    this.floats = null;
    this.center = null;
    this.problemsEl = null;
  }

  // ---- text wrapping ----------------------------------------------------------------------

  /** Turns wrapping of long lines on or off (command "Toggle text wrapping"). */
  setWrap(wrap: boolean): void {
    this.contentEl.toggleClass("is-wrapping", wrap);
    this.editor?.dispatch({ effects: this.wrap.reconfigure(wrap ? EditorView.lineWrapping : []) });
  }

  /** Turns the eye icons in the text editor on or off. */
  setLayerToggles(on: boolean): void {
    this.editor?.dispatch({ effects: this.eyes.reconfigure(this.eyeExtension(on)) });
  }

  private eyeExtension(on: boolean) {
    return on ? layerToggles((path) => this.toggleLayer(path)) : [];
  }

  /** An eye was clicked: hide or show the shape, as one text edit. */
  private toggleLayer(path: string): void {
    if (path.startsWith("def:")) {
      // A library's definition (issue #25): shown or hidden in the gallery only, no text change.
      const name = path.slice(4);
      if (!this.galleryHidden.delete(name)) this.galleryHidden.add(name);
      this.refresh();
      return;
    }
    const cur = this.current();
    if (!cur) return; // a newer text is still compiling: the eyes will be redrawn for it
    const { tree, scene, diagnostics } = cur.result;
    this.applyEdit(toggleHidden({ source: cur.source, scene, tree, diagnostics }, path), cur.source);
  }

  /** The grid or mouse coordinates setting changed. */
  refreshGuides(): void {
    this.drawing?.refreshGuides();
  }

  /**
   * Drawing shortcuts that Obsidian may also use (`Ctrl/Cmd+G` opens the graph view): while the
   * drawing has the keyboard, the view's scope takes them first. Elsewhere they pass through.
   */
  private addDrawingHotkeys(): void {
    this.scope = new Scope(this.app.scope);
    const keys: [Modifier[], string][] = [
      [["Mod"], "g"],
      [["Mod", "Shift"], "g"],
      [["Mod"], "d"],
      [["Mod"], "a"],
    ];
    // Ctrl/Cmd+/ comments lines in the text editor, before Obsidian sees the key.
    this.scope.register(["Mod"], "/", () => {
      if (!this.editor?.hasFocus) return true;
      toggleComment(this.editor);
      return false;
    });
    for (const [mods, key] of keys) {
      this.scope.register(mods, key, (evt) => {
        if (!this.drawing?.hasFocus()) return true;
        // The drawing's own key handler may already have done it.
        if (!evt.defaultPrevented) this.drawing.shortcut(key, evt.shiftKey);
        return false;
      });
    }
  }

  // ---- resizable panes --------------------------------------------------------------------

  /**
   * Drag handles: left panel | text area | drawing area (side by side), drawing area / bottom
   * panel (stacked), and drawing area | right panel.
   */
  private addSplitters(middle: HTMLElement, textArea: HTMLElement, center: HTMLElement): void {
    const s = this.plugin.settings;
    const clamp = (f: number, min: number, max: number) => Math.min(max, Math.max(min, f));
    const save = () => void this.plugin.saveSettings();

    const left = this.leftPanel!;
    const applyLeft = () => {
      left.setCssProps({ "--zyxdraw-left-panel-width": `${s.leftPanelWidth * 100}%` });
    };
    this.leftSplitter = createSplitter(this.contentEl, middle, {
      axis: "x",
      label: "Drag to resize the left panel",
      container: () => this.contentEl,
      onMove: (f) => {
        s.leftPanelWidth = clamp(f, 0.1, 0.5);
        applyLeft();
      },
      onEnd: save,
      onReset: () => {
        s.leftPanelWidth = DEFAULT_SETTINGS.leftPanelWidth;
        applyLeft();
      },
    });
    this.leftSplitter.addClass("is-left");
    applyLeft();

    const applySource = () => {
      textArea.setCssProps({ "--zyxdraw-text-area-width": `${s.sourceWidth * 100}%` });
    };
    createSplitter(middle, center, {
      axis: "x",
      label: "Drag to resize text and drawing",
      container: () => middle,
      onMove: (f) => {
        s.sourceWidth = clamp(f, 0.15, 0.85);
        applySource();
      },
      onEnd: save,
      onReset: () => {
        s.sourceWidth = DEFAULT_SETTINGS.sourceWidth;
        applySource();
      },
    });
    applySource();

    const bottom = this.bottomPanel!;
    const applyProps = () => {
      bottom.setCssProps({ "--zyxdraw-bottom-panel-height": `${s.propertiesHeight * 100}%` });
    };
    this.bottomSplitter = createSplitter(center, bottom, {
      axis: "y",
      label: "Drag to resize drawing and attributes",
      container: () => center,
      onMove: (f) => {
        s.propertiesHeight = clamp(f, 0.1, 0.85);
        applyProps();
      },
      onEnd: save,
      onReset: () => {
        s.propertiesHeight = DEFAULT_SETTINGS.propertiesHeight;
        applyProps();
      },
    });
    this.bottomSplitter.addClass("is-bottom");
    applyProps();

    const right = this.rightPanel!;
    const applyRight = () => {
      right.setCssProps({ "--zyxdraw-right-panel-width": `${s.rightPanelWidth * 100}%` });
    };
    this.rightSplitter = createSplitter(this.contentEl, right, {
      axis: "x",
      label: "Drag to resize the right panel",
      container: () => this.contentEl,
      onMove: (f) => {
        s.rightPanelWidth = clamp(1 - f, 0.1, 0.5);
        applyRight();
      },
      onEnd: save,
      onReset: () => {
        s.rightPanelWidth = DEFAULT_SETTINGS.rightPanelWidth;
        applyRight();
      },
    });
    this.rightSplitter.addClass("is-right");
    applyRight();
  }

  // ---- panels: shown or hidden, fixed or floating (#77) ---------------------------------------

  private panelEl(panel: Panel): HTMLElement | null {
    return panel === "left" ? this.leftPanel : panel === "right" ? this.rightPanel : this.bottomPanel;
  }

  /**
   * Puts each panel where the settings say: beside the middle (fixed), or over the drawing area
   * (floating). A floating panel keeps its size; its drag handle is hidden.
   */
  applyFloating(): void {
    const floating = this.plugin.settings.floatingPanels;
    for (const panel of PANELS) {
      const el = this.panelEl(panel);
      if (!el || !this.floats) continue;
      const on = floating.includes(panel);
      this.contentEl.toggleClass(`is-${panel}-floating`, on);
      el.toggleClass("is-floating", on);
      if (on) this.floats.appendChild(el);
      else if (panel === "left") this.contentEl.insertBefore(el, this.leftSplitter);
      else if (panel === "right") this.contentEl.appendChild(el);
      else this.center?.insertBefore(el, this.problemsEl);
    }
  }

  private isFloating(panel: Panel): boolean {
    return this.plugin.settings.floatingPanels.includes(panel);
  }

  /** The panel's button in the view header, or its command: show or hide it. */
  togglePanel(panel: Panel): void {
    const show = panel === "left" ? !this.leftVisible : panel === "right" ? !this.layersVisible : !this.bottomPanelVisible;
    // The bottom panel, and a floating panel, sit in the drawing area: in text only view, bring the drawing alongside.
    if (show && this.mode === "source" && (panel === "bottom" || this.isFloating(panel))) this.setMode("split");
    if (panel === "left") this.setLeftPanelVisible(show);
    else if (panel === "right") this.setLayersVisible(show);
    else this.setBottomPanelVisible(show);
  }

  /** Right-click on a panel's button: fixed or floating. */
  private panelMenu(button: HTMLElement, panel: Panel): void {
    button.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const floating = this.isFloating(panel);
      const menu = new Menu();
      menu.addItem((i) => i.setTitle("Beside the drawing").setIcon("panel-left").setChecked(!floating).onClick(() => this.plugin.setPanelFloating(panel, false)));
      menu.addItem((i) => i.setTitle("Over the drawing").setIcon("layers-2").setChecked(floating).onClick(() => this.plugin.setPanelFloating(panel, true)));
      menu.showAtMouseEvent(e);
    });
  }

  // ---- bottom panel (Attributes) ----------------------------------------------------------

  setBottomPanelVisible(visible: boolean): void {
    this.bottomPanelVisible = visible;
    this.bottomPanel?.toggleClass("is-hidden", !visible);
    this.attributes?.setShown(visible);
    this.bottomSplitter?.toggleClass("is-hidden", !visible);
    this.attributesButton?.toggleClass("is-active", visible);
    this.attributesButton?.setAttribute("aria-pressed", String(visible));
    if (this.plugin.settings.showProperties !== visible) {
      this.plugin.settings.showProperties = visible;
      void this.plugin.saveSettings();
    }
    this.app.workspace.requestSaveLayout();
  }

  // ---- left panel (Shapes, #74) ------------------------------------------------------------

  /** One tab button per view of the left panel, above the views. */
  private addLeftTabs(panel: HTMLElement): void {
    const LABEL: Record<LeftPanelTab, string> = { shapes: "Shapes" };
    const bar = panel.createDiv({ cls: "zyxdraw-left-tabs", attr: { role: "tablist", "aria-label": "Left panel" } });
    for (const tab of LEFT_PANEL_TABS) {
      const b = bar.createEl("button", { cls: "zyxdraw-left-tab", text: LABEL[tab], attr: { role: "tab", type: "button" } });
      b.addEventListener("click", () => this.setLeftTab(tab));
      this.leftTabButtons.set(tab, b);
    }
  }

  /** **Refresh** and **Get libraries**, at the top of the Shapes tab. */
  private addShapesActions(actions: HTMLElement): void {
    const button = (icon: string, text: string, title: string, action: () => void) => {
      const b = actions.createEl("button", { cls: "zyxdraw-shapes-action", attr: { type: "button", title } });
      obsidianUi.icon(b.createSpan({ cls: "zyxdraw-shapes-action-icon" }), icon);
      b.createSpan({ text });
      b.addEventListener("click", action);
    };
    button("refresh-cw", "Refresh", "Read the library folder again, for libraries saved since", () => void this.plugin.refreshShapeLibraries());
    button("external-link", "Get libraries", "How to get ready-made libraries (opens the library repo in your browser)", () => window.open(LIBRARY_HELP.url));
  }

  setLeftTab(tab: LeftPanelTab): void {
    this.leftTab = tab;
    this.showLeftPanel(this.leftVisible);
    if (this.plugin.settings.leftPanelTab !== tab) {
      this.plugin.settings.leftPanelTab = tab;
      void this.plugin.saveSettings();
    }
    this.app.workspace.requestSaveLayout();
  }

  private showLeftPanel(shown: boolean): void {
    this.leftPanel?.toggleClass("is-hidden", !shown);
    this.leftSplitter?.toggleClass("is-hidden", !shown);
    for (const [tab, b] of this.leftTabButtons) {
      b.toggleClass("is-active", tab === this.leftTab);
      b.setAttribute("aria-selected", String(tab === this.leftTab));
    }
    const shapes = shown && this.leftTab === "shapes";
    this.shapesView?.el.toggleClass("is-hidden", this.leftTab !== "shapes");
    this.shapesView?.setShown(shapes);
    if (shapes) this.loadShapes();
  }

  /** Gives the Shapes list the plugin's libraries: read on first use, then kept until Refresh. */
  private loadShapes(): void {
    const from = this.plugin.shapeLibraries();
    if (from === this.shapesFrom) return;
    this.shapesFrom = from;
    void from.then((libraries) => {
      if (this.shapesFrom === from) this.shapesView?.setLibraries(libraries);
    });
  }

  /**
   * A shape clicked in the Shapes tab, or dropped on the drawing area at `at` (#75): one text edit
   * with its `import` line if needed, into the active layer; it is then selected, with its line
   * shown in the text area and its Attributes in the bottom panel.
   */
  private addShape(ref: ShapeRef, at?: { x: number; y: number }): void {
    if (this.isLibrary()) {
      new Notice("ZyxDraw: shapes are added to drawings. Open a drawing (.zyxd) to add this one.");
      return;
    }
    if (!this.current()) {
      new Notice("ZyxDraw: the drawing is still being checked. Try again in a moment.");
      return;
    }
    const shape = this.shapesView?.newShape(ref) ?? { shape: ref.shape, library: ref.library };
    this.drawing?.addShape(shape, at);
    // On phones the left panel lies over the drawing: close it to show the new shape.
    if (!at && Platform.isPhone) this.setLeftPanelVisible(false);
  }

  /** The plugin read the library folder again (Refresh, or a new library folder). */
  shapeLibrariesChanged(): void {
    if (this.leftVisible && this.leftTab === "shapes") this.loadShapes();
  }

  setLeftPanelVisible(visible: boolean): void {
    this.leftVisible = visible;
    this.showLeftPanel(visible);
    this.leftButton?.toggleClass("is-active", visible);
    this.leftButton?.setAttribute("aria-pressed", String(visible));
    if (this.plugin.settings.showLeftPanel !== visible) {
      this.plugin.settings.showLeftPanel = visible;
      void this.plugin.saveSettings();
    }
    this.app.workspace.requestSaveLayout();
  }

  // ---- right panel (Layers and Help) -------------------------------------------------------

  /** One tab button per view of the right panel, above the views. */
  private addRightTabs(panel: HTMLElement): void {
    const LABEL: Record<RightPanelTab, string> = { layers: "Layers", help: "Help" };
    const bar = panel.createDiv({ cls: "zyxdraw-right-tabs", attr: { role: "tablist", "aria-label": "Right panel" } });
    for (const tab of RIGHT_PANEL_TABS) {
      const b = bar.createEl("button", { cls: "zyxdraw-right-tab", text: LABEL[tab], attr: { role: "tab", type: "button" } });
      b.addEventListener("click", () => this.setRightTab(tab));
      this.tabButtons.set(tab, b);
    }
  }

  /** Shows a tab of the right panel. Only a click does this: the panel never switches tabs by itself. */
  setRightTab(tab: RightPanelTab): void {
    this.rightTab = tab;
    this.showRightPanel(this.layersVisible && !this.isLibrary());
    if (this.plugin.settings.rightPanelTab !== tab) {
      this.plugin.settings.rightPanelTab = tab;
      void this.plugin.saveSettings();
    }
    this.app.workspace.requestSaveLayout();
  }

  /** Shows or hides the right panel, with the current tab's view in it. */
  private showRightPanel(shown: boolean): void {
    this.rightPanel?.toggleClass("is-hidden", !shown);
    this.rightSplitter?.toggleClass("is-hidden", !shown);
    for (const [tab, b] of this.tabButtons) {
      b.toggleClass("is-active", tab === this.rightTab);
      b.setAttribute("aria-selected", String(tab === this.rightTab));
    }
    this.layersView?.el.toggleClass("is-hidden", this.rightTab !== "layers");
    this.helpView?.el.toggleClass("is-hidden", this.rightTab !== "help");
    this.layersView?.setShown(shown && this.rightTab === "layers");
    this.helpView?.setShown(shown && this.rightTab === "help");
  }

  setLayersVisible(visible: boolean): void {
    this.layersVisible = visible;
    // A library has no Layers: the panel stays hidden, and the setting is kept for drawings.
    this.showRightPanel(visible && !this.isLibrary());
    this.layersButton?.toggleClass("is-active", visible);
    this.layersButton?.setAttribute("aria-pressed", String(visible));
    if (this.plugin.settings.showLayers !== visible) {
      this.plugin.settings.showLayers = visible;
      void this.plugin.saveSettings();
    }
    this.app.workspace.requestSaveLayout();
  }

  /** The active layer follows the selection: the layer of the selected shape (or none outside layers). */
  private followLayer(path: string | null): void {
    if (path) {
      const scene = this.current()?.result.scene;
      const shape = scene ? findShape(scene, path) : undefined;
      if (shape) this.activeLayer = layerOf(shape)?.path ?? null;
    }
    this.layersView?.showSelection(path);
  }

  /** Runs an edit against the current text (from the layers view) and applies it. */
  private editNow(op: (t: { source: string; scene: Scene }) => EditResult, after?: (edit: EditResult) => void): void {
    const cur = this.current();
    if (!cur) return;
    const edit = op({ source: cur.source, scene: cur.result.scene });
    for (const n of edit.notices) new Notice(`ZyxDraw: ${n}`);
    if (edit.edits.length === 0) return;
    after?.(edit);
    this.applyEdit(edit, cur.source);
  }

  /**
   * Runs a move or delete from the layers view. When it would break references (another shape
   * refers to the old path), asks first: the user can go ahead anyway or cancel.
   */
  private editChecked(op: (t: { source: string; scene: Scene }) => EditResult, what: string, anyway: string): void {
    const cur = this.current();
    if (!cur) return;
    const edit = op({ source: cur.source, scene: cur.result.scene });
    const broken = edit.edits.length > 0 ? brokenReferences(cur.source, applyEdits(cur.source, edit.edits)) : [];
    const go = () => {
      this.applyEdit(edit, cur.source);
      if (edit.select) this.drawing?.select(edit.select);
    };
    if (broken.length === 0) {
      for (const n of edit.notices) new Notice(`ZyxDraw: ${n}`);
      if (edit.edits.length > 0) go();
      return;
    }
    const message = `${what} breaks ${broken.length === 1 ? "a reference" : `${broken.length} references`}: other shapes refer to it by its current path. They will show an error until you fix them.`;
    new ConfirmModal(this.app, `${what}?`, message, broken, anyway, go).open();
  }

  // ---- modes ------------------------------------------------------------------------------

  /** One button per mode in the view header, grouped together; the current one is highlighted. */
  private addModeButtons(): void {
    for (const m of MODES) {
      const button = this.addAction(MODE_ICON[m], MODE_LABEL[m], () => this.setMode(m));
      button.addClass("zyxdraw-mode-button");
      this.modeButtons.set(m, button);
    }
    // Wrap them in one group, in MODES order, wherever Obsidian placed them.
    const buttons = MODES.map((m) => this.modeButtons.get(m)!);
    const parent = buttons[0].parentElement;
    if (!parent) return;
    const first = buttons.reduce((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? b : a));
    const group = createDiv({ cls: "zyxdraw-mode-group", attr: { role: "group", "aria-label": "View" } });
    parent.insertBefore(group, first);
    for (const b of buttons) group.appendChild(b);

    // Attributes button (shows or hides the bottom panel), just left of the group.
    const props = this.addAction("sliders-horizontal", "Attributes", () => this.togglePanel("bottom"));
    props.addClass("zyxdraw-attributes-button");
    this.panelMenu(props, "bottom");
    group.parentElement?.insertBefore(props, group);
    this.attributesButton = props;

    // Layers and help button (shows or hides the right panel), left of the Attributes button.
    const layersButton = this.addAction("layers", "Layers and help", () => this.togglePanel("right"));
    layersButton.addClass("zyxdraw-layers-button");
    this.panelMenu(layersButton, "right");
    group.parentElement?.insertBefore(layersButton, props);
    this.layersButton = layersButton;

    // Shapes button (shows or hides the left panel, #74), left of the Layers button.
    const leftButton = this.addAction("blocks", "Shapes", () => this.togglePanel("left"));
    leftButton.addClass("zyxdraw-left-button");
    this.panelMenu(leftButton, "left");
    group.parentElement?.insertBefore(leftButton, layersButton);
    this.leftButton = leftButton;
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    for (const m of MODES) {
      this.contentEl.toggleClass(`mode-${m}`, m === mode);
      const button = this.modeButtons.get(m);
      button?.toggleClass("is-active", m === mode);
      button?.setAttribute("aria-pressed", String(m === mode));
    }
    this.app.workspace.requestSaveLayout();
  }

  override getState(): Record<string, unknown> {
    return { ...super.getState(), mode: this.mode, properties: this.bottomPanelVisible, layers: this.layersVisible, rightTab: this.rightTab, left: this.leftVisible, leftTab: this.leftTab }; // "properties": key kept so saved layouts still load
  }

  override async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = state as { mode?: unknown; properties?: unknown; layers?: unknown; rightTab?: unknown; left?: unknown; leftTab?: unknown } | null;
    const mode = s?.mode;
    if (typeof mode === "string" && (MODES as string[]).includes(mode)) this.setMode(mode as ViewMode);
    if (typeof s?.properties === "boolean" && s.properties !== this.bottomPanelVisible) this.setBottomPanelVisible(s.properties);
    if (typeof s?.layers === "boolean" && s.layers !== this.layersVisible) this.setLayersVisible(s.layers);
    const tab = s?.rightTab;
    if (typeof tab === "string" && tab !== this.rightTab && (RIGHT_PANEL_TABS as readonly string[]).includes(tab)) this.setRightTab(tab as RightPanelTab);
    if (typeof s?.left === "boolean" && s.left !== this.leftVisible) this.setLeftPanelVisible(s.left);
    const leftTab = s?.leftTab;
    if (typeof leftTab === "string" && leftTab !== this.leftTab && (LEFT_PANEL_TABS as readonly string[]).includes(leftTab)) this.setLeftTab(leftTab as LeftPanelTab);
    await super.setState(state, result);
  }

  // ---- file data --------------------------------------------------------------------------

  getViewData(): string {
    return this.text;
  }

  setViewData(data: string, clear: boolean): void {
    this.text = data;
    if (this.editor) {
      if (clear) {
        // A different file was loaded: fresh state, so undo history does not leak between files.
        this.editor.setState(this.createState(data));
        // A library shows its shapes, which can be tried but not edited in the drawing area (issue #24).
        this.galleryHidden.clear();
        this.setLibraryMode(this.isLibrary());
      } else if (this.editor.state.doc.toString() !== data) {
        // The file changed outside this view (another pane, sync): replace the text.
        this.applyingFileText = true;
        this.editor.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: data } });
        this.applyingFileText = false;
      }
      if (this.pendingReveal) {
        const { name, hops } = this.pendingReveal;
        this.pendingReveal = null;
        if (data !== "") this.revealName(name, hops);
      }
    }
    void this.renderPreview();
  }

  clear(): void {
    this.text = "";
    this.pending = null;
    this.resolved = null;
    this.editor?.setState(this.createState(""));
    this.problemsEl?.empty();
  }

  /** Re-compiles, e.g. after an imported library changed. */
  refresh(): void {
    this.pending = null;
    this.resolved = null;
    void this.renderPreview();
  }

  // ---- compile ----------------------------------------------------------------------------

  /** Compiles once per text version; shared by the drawing and the error underlines. */
  private compile(source: string): Promise<CompileResult> {
    if (this.pending?.source !== source) {
      const library = this.isLibrary();
      if (library) this.galleryWidth = this.drawing?.stageWidth() || this.galleryWidth || 0;
      const promise = compileInVault(this.app, source, this.file?.path ?? "", {
        measurer: this.measurer ?? undefined,
        metadata: true,
        libraryFolder: this.plugin.settings.libraryFolder,
        galleryWidth: library && this.galleryWidth > 0 ? this.galleryWidth : undefined,
        galleryHidden: library ? [...this.galleryHidden] : undefined,
      }).then((result) => {
        if (this.pending?.promise === promise) this.resolved = { source, result };
        return result;
      });
      this.pending = { source, promise };
    }
    return this.pending.promise;
  }

  /** The result for exactly the text in the editor, or null if a newer compile is pending. */
  current(): { source: string; result: CompileResult } | null {
    const doc = this.editor?.state.doc.toString() ?? this.text;
    return this.resolved && this.resolved.source === doc ? this.resolved : null;
  }

  private async renderPreview(): Promise<void> {
    const version = ++this.renderVersion;
    const source = this.text;
    let result: CompileResult;
    try {
      result = await this.compile(source);
    } catch (err) {
      console.error("ZyxDraw compile failed", err);
      return;
    }
    if (version !== this.renderVersion || !this.drawing || !this.problemsEl) return;
    this.drawing.show(result.svg, result.scene.frame.infinite ?? false);
    const gallery = result.scene.gallery;
    this.drawing.setMessage(
      gallery && gallery.cells.length === 0
        ? gallery.defs.length > 0
          ? "Every custom shape is hidden: click an eye next to a definition to show it."
          : "This library has no custom shapes. Its styles, gradients and clips are used by importing them."
        : null,
    );
    const eyes = gallery ? galleryLayers(result.scene) : layers(result.scene);
    if (this.editor && this.editor.state.doc.toString() === source) this.editor.dispatch({ effects: setLayers.of(eyes) });
    this.attributes?.refresh();
    // A deleted or renamed layer is no longer active.
    if (this.activeLayer && !findShape(result.scene, this.activeLayer)?.layer) this.activeLayer = null;
    this.layersView?.refresh();
    if (this.followPending && this.drawing?.selection === this.followPending) this.followSelection(this.followPending);
    renderProblems(this.problemsEl, this.file?.name ?? "drawing.zyxd", source, result.diagnostics, (offset) => this.revealOffset(offset));
  }

  /** The command **Copy problems** (#72): the problems of the text as it is now. */
  copyProblems(): void {
    const now = this.current();
    if (!now) {
      new Notice("ZyxDraw: the drawing is still being checked. Try again in a moment.");
      return;
    }
    copyProblems(this.file?.name ?? "drawing.zyxd", now.source, now.result.diagnostics);
  }

  // ---- editor -----------------------------------------------------------------------------

  private createState(doc: string): EditorState {
    return EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        // Draw our own cursor and selection (Obsidian hides the native caret in CodeMirror).
        drawSelection(),
        obsidianTheme,
        history(),
        // `Mod-/` is handled in the view scope only (see addDrawingHotkeys), so it never runs twice.
        keymap.of([...defaultKeymap.filter((k) => k.key !== "Mod-/"), ...historyKeymap, indentWithTab]),
        this.wrap.of(this.plugin.settings.wrapText ? EditorView.lineWrapping : []),
        layerTracking(),
        this.eyes.of(this.eyeExtension(this.plugin.settings.showLayerToggles)),
        ...zyxLanguageSupport({ library: this.isLibrary() }),
        definitionLinks((link) => void this.goToDefinition(link)),
        this.stepsHover(),
        lintGutter(),
        linter((view) => this.lint(view), { delay: 300 }),
        EditorView.updateListener.of((update) => {
          if (update.selectionSet && !update.docChanged && this.isLibrary()) this.selectAtCursor(update.state.selection.main.head);
          if (!update.docChanged || this.applyingFileText) return;
          this.text = update.state.doc.toString();
          this.requestSave();
          // Edits from the drawing re-render at once; typing is debounced.
          if (update.transactions.some((tr) => tr.isUserEvent("zyxdraw.canvas"))) void this.renderPreview();
          else this.renderSoon();
        }),
      ],
    });
  }

  /**
   * Hovering a path's `d` in the text area shows its steps in plain words (issue #40); hovering
   * a step highlights that part in the drawing area.
   */
  private stepsHover() {
    return hoverTooltip(
      (view, pos) => {
        const cur = this.current();
        if (!cur || cur.source !== view.state.doc.toString()) return null;
        const found = stepsAt({ source: cur.source, scene: cur.result.scene }, pos);
        if (!found) return null;
        return {
          pos,
          above: true,
          create: () => ({ dom: this.stepsList(found.path, found.steps, found.first, found.asSteps), destroy: () => this.drawing?.highlightStep(null, null) }),
        };
      },
      { hideOnChange: true },
    );
  }

  /**
   * The numbered list of a path's steps, for the hover in the text area. `first`: the number of
   * the first step shown; `asSteps`: one step of a path written as steps (issue #41).
   */
  private stepsList(path: string, steps: PathStep[], first: number, asSteps: boolean): HTMLElement {
    const MAX = 40;
    const dom = createDiv({ cls: "zyxdraw-steps-tip" });
    dom.createDiv({ cls: "zyxdraw-steps-title", text: asSteps ? `Step ${first + 1}` : "Steps of d" });
    const list = dom.createEl("ol", { cls: "zyxdraw-steps", attr: { start: String(first + 1) } });
    if (asSteps) this.drawing?.highlightStep(path, first);
    steps.slice(0, MAX).forEach((s, k) => {
      const i = first + k;
      const li = list.createEl("li", { text: s.words });
      li.addEventListener("mouseenter", () => this.drawing?.highlightStep(path, i));
      li.addEventListener("mouseleave", () => this.drawing?.highlightStep(null, null));
    });
    if (steps.length > MAX) dom.createDiv({ cls: "zyxdraw-steps-more", text: `... and ${steps.length - MAX} more: all of them are in the Attributes` });
    return dom;
  }

  private async lint(view: EditorView): Promise<CmDiagnostic[]> {
    const source = view.state.doc.toString();
    const result = await this.compile(source);
    return toUnderlines(result.diagnostics, source, view.state.doc.length, (url) => window.open(url));
  }

  /** Applies a drawing edit as one transaction (one undo step). Dropped if the text moved on. */
  private applyEdit(edit: EditResult, source: string): void {
    for (const n of edit.notices) new Notice(`ZyxDraw: ${n}`);
    if (!this.editor || edit.edits.length === 0) return;
    if (this.editor.state.doc.toString() !== source) return;
    this.editor.dispatch({
      changes: edit.edits.map((e) => ({ from: e.from, to: e.to, insert: e.insert })),
      annotations: Transaction.userEvent.of("zyxdraw.canvas"),
    });
  }

  // ---- libraries (issues #24, #25) ------------------------------------------------------

  isLibrary(): boolean {
    return this.file?.extension === "zyxdl";
  }

  /** A library: no Layers (nothing to layer), and a drawing area that selects but does not edit. */
  private setLibraryMode(on: boolean): void {
    this.contentEl.toggleClass("is-library", on);
    this.drawing?.setLibrary(on);
    this.drawing?.setMessage(null);
    this.layersButton?.toggle(!on);
    this.showRightPanel(this.layersVisible && !on);
  }

  /** Library: the text cursor is on a line of `preview()` or in a definition: select that cell. */
  private selectAtCursor(pos: number): void {
    const cells = this.current()?.result.scene.gallery?.cells;
    if (!cells) return;
    const inside = (r: SourceRange) => pos >= r.start && pos <= r.end;
    const line = cells.find((c) => !c.shape.preview?.placeholder && inside(c.shape.source.range));
    const def = line ? undefined : this.current()?.result.scene.gallery?.defs.find((d) => inside(d.blockRange));
    const cell = line ?? (def && cells.find((c) => c.shape.preview?.def === def.name));
    if (!cell || cell.shape.path === this.drawing?.selection) return;
    this.selectingFromText = true;
    try {
      this.drawing?.select(cell.shape.path);
    } finally {
      this.selectingFromText = false;
    }
  }

  private revealInSource(path: string): void {
    const cur = this.current();
    const shape = cur && editableShape(cur.result.scene, path);
    if (!shape) return;
    if (this.mode === "drawing") this.setMode("split");
    const r = shape.source.range;
    this.editor?.dispatch({ selection: { anchor: r.start, head: r.end }, scrollIntoView: true });
    this.editor?.focus();
  }

  // ---- go to definition -------------------------------------------------------------------

  /** Command "Go to definition": the name at the text cursor. */
  goToDefinitionAtCursor(): void {
    const link = this.editor && definitionAtCursor(this.editor);
    if (link) void this.goToDefinition(link);
    else new Notice("ZyxDraw: put the cursor on a shape, style, clip or import name");
  }

  /** Follows a link: in this file, or opens the imported file (new tab, or the tab already showing it). */
  async goToDefinition(link: DefinitionLink, hops = 0): Promise<void> {
    const t = link.target;
    if (hops > 10) {
      new Notice("ZyxDraw: the definition is imported in a circle");
      return;
    }
    if (t.file === null) {
      this.revealRange(t.range);
      return;
    }
    const candidates = importCandidates(this.file?.path ?? "", t.file, this.plugin.settings.libraryFolder);
    const file = candidates.map((p) => this.app.vault.getAbstractFileByPath(p)).find((f): f is TFile => f instanceof TFile);
    if (!file) {
      new Notice(`ZyxDraw: cannot find \`${t.file}\``);
      return;
    }
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_ZYX).find((l) => l.view instanceof ZyxView && l.view.file === file);
    if (leaf) {
      this.app.workspace.setActiveLeaf(leaf, { focus: true });
    } else {
      leaf = this.app.workspace.getLeaf("tab");
      await leaf.openFile(file, { active: true });
    }
    if (leaf.view instanceof ZyxView) leaf.view.revealName(t.name, hops + 1);
  }

  /** Shows the definition of a name in this file (or follows it further if imported here). */
  revealName(name: string | undefined, hops = 0): void {
    if (!this.editor || (this.editor.state.doc.length === 0 && this.text === "")) {
      this.pendingReveal = { name, hops }; // file not loaded yet
      return;
    }
    if (name === undefined) {
      this.revealRange({ start: 0, end: 0 });
      return;
    }
    const target = nameDefinition(parse(this.editor.state.doc.toString(), new Diagnostics()).statements, name);
    if (!target) new Notice(`ZyxDraw: \`${name}\` is not defined in ${this.file?.path ?? "this file"}`);
    else void this.goToDefinition({ range: { start: 0, end: 0 }, target }, hops);
  }

  /** Selects a range in the text, scrolled to the middle, with the text area visible and focused. */
  private revealRange(range: SourceRange): void {
    if (this.mode === "drawing") this.setMode("split");
    if (!this.editor) return;
    const len = this.editor.state.doc.length;
    this.editor.dispatch({
      selection: { anchor: Math.min(range.start, len), head: Math.min(range.end, len) },
      effects: EditorView.scrollIntoView(Math.min(range.start, len), { y: "center" }),
    });
    this.editor.focus();
  }

  /**
   * Whenever the text area shows (side by side, or text only after adding from the Shapes tab):
   * a shape selected moves the text cursor to its statement and scrolls it into view. Focus stays in the drawing (keyboard nudging and Delete keep working);
   * the active line highlight shows where the cursor is.
   */
  private followSelection(path: string): void {
    this.followPending = null;
    if (this.mode === "drawing" || !this.editor) return;
    const cur = this.current();
    const shape = cur && editableShape(cur.result.scene, path);
    if (!shape) {
      // Just added (#75): its line isn't compiled yet. Show it once it is.
      this.followPending = path;
      return;
    }
    const stmt = shape.source;
    const at = Math.min(stmt.nameRange?.start ?? stmt.keywordRange.start, this.editor.state.doc.length);
    this.editor.dispatch({
      selection: { anchor: at },
      effects: EditorView.scrollIntoView(at, { y: "center" }),
    });
  }

  /**
   * Side by side: a point clicked in the drawing selects its numbers in the text (`34,95`).
   * Focus stays in the drawing, like `followSelection`.
   */
  private followPoint(path: string, index: number): void {
    if (this.mode !== "split" || !this.editor) return;
    const cur = this.current();
    const range = cur && pointSourceRange({ source: cur.source, scene: cur.result.scene }, path, index);
    if (!range) return;
    const len = this.editor.state.doc.length;
    this.editor.dispatch({
      selection: { anchor: Math.min(range.start, len), head: Math.min(range.end, len) },
      effects: EditorView.scrollIntoView(Math.min(range.start, len), { y: "center", x: "center" }),
    });
  }

  private revealOffset(offset: number): void {
    if (this.mode === "drawing") this.setMode("split");
    this.editor?.dispatch({ selection: { anchor: offset }, scrollIntoView: true });
    this.editor?.focus();
  }
}
