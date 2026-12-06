import { App, PluginSettingTab, Setting, type SettingDefinition, type SettingDefinitionItem } from "obsidian";
import type ZyxDrawPlugin from "./main";

export type ViewMode = "split" | "source" | "drawing";

export interface ZyxSettings {
  /** Unit written for new positions and sizes from the drawing view. */
  defaultUnit: "percent" | "pixel";
  /** Mode a drawing opens in. */
  defaultMode: ViewMode;
  /** PNG export scale (2 = twice the drawing size). */
  pngScale: number;
  pngBackground: "transparent" | "white";
  /** Bottom panel (Attributes) under the drawing area: last choice, used for newly opened drawings. */
  showProperties: boolean;
  /** Wrap long lines in the text editor. */
  wrapText: boolean;
  /** Eye icons in the text editor that hide and show shapes (`display=none`). */
  showLayerToggles: boolean;
  /** Width of the text area in side by side mode, as a fraction of the middle (text and drawing; drag to change). Key kept for saved settings. */
  sourceWidth: number;
  /** Layers view in the right panel (issue #11): last choice, used for newly opened drawings. */
  showLayers: boolean;
  /** Width of the right panel, as a fraction of the view (drag to change). */
  rightPanelWidth: number;
  /** The right panel's tab you were on (issue #42), used for newly opened drawings. */
  rightPanelTab: RightPanelTab;
  /** Left panel (#74), with the Shapes tab: last choice, used for newly opened drawings. Closed for new users. */
  showLeftPanel: boolean;
  /** Width of the left panel, as a fraction of the view (drag to change). */
  leftPanelWidth: number;
  /** The left panel's tab you were on. */
  leftPanelTab: LeftPanelTab;
  /** Folders and libraries open in the Shapes tab (`@basic` is Basic), shared by all drawings. */
  shapesOpen: string[];
  /** Panels that float over the drawing area instead of sitting beside it (#77). The rest are fixed. */
  floatingPanels: Panel[];
  /** Height of the bottom panel, as a fraction of the drawing area's column (drag to change). Key kept for saved settings. */
  propertiesHeight: number;
  /** Grid lines over the drawing view. */
  showGrid: boolean;
  /** Mouse position in the status bar while over the drawing view. */
  showCoordinates: boolean;
  /** Vault folder of shared libraries (`.zyxdl`), searched after the drawing's own folder. */
  libraryFolder: string;
}

/** The grid and the mouse coordinates of the drawing area (the type is the editor's, #66). */
export type { Guide } from "@zoeynyxx/zyxd/editor";

/** Tabs of the right panel, left to right (issue #42). */
export const RIGHT_PANEL_TABS = ["layers", "help"] as const;
export type RightPanelTab = (typeof RIGHT_PANEL_TABS)[number];

/** The panels around the middle (#77). Each is fixed (beside the middle) or floating (over the drawing area). */
export const PANELS = ["left", "right", "bottom"] as const;
export type Panel = (typeof PANELS)[number];
/** Names for menus, commands and the settings. */
export const PANEL_NAME: Record<Panel, string> = { left: "Left panel (Shapes)", right: "Right panel (Layers and help)", bottom: "Bottom panel (Attributes)" };

/** Tabs of the left panel, left to right (#74). More tabs come later. */
export const LEFT_PANEL_TABS = ["shapes"] as const;
export type LeftPanelTab = (typeof LEFT_PANEL_TABS)[number];

export const DEFAULT_SETTINGS: ZyxSettings = {
  defaultUnit: "percent",
  defaultMode: "split",
  showProperties: false,
  wrapText: true,
  showLayerToggles: true,
  sourceWidth: 0.5,
  propertiesHeight: 0.35,
  showLayers: true,
  rightPanelWidth: 0.2,
  rightPanelTab: "layers",
  showLeftPanel: false,
  leftPanelWidth: 0.2,
  leftPanelTab: "shapes",
  shapesOpen: ["@basic"],
  floatingPanels: [],
  showGrid: false,
  showCoordinates: true,
  pngScale: 2,
  pngBackground: "transparent",
  libraryFolder: "ZyxDrawLibrary",
};

type PanelKey = "panel-left" | "panel-right" | "panel-bottom";
type ControlKey = PanelKey | "defaultMode" | "wrapText" | "showLayerToggles" | "showGrid" | "showCoordinates" | "defaultUnit" | "pngScale" | "pngBackground" | "libraryFolder";

/**
 * The settings tab. The settings are listed once, as definitions:
 * - Obsidian 1.13 and later renders them itself and includes them in the settings search;
 * - older versions call `display()`, which draws the same list with `Setting`.
 */
export class ZyxSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: ZyxDrawPlugin,
  ) {
    super(app, plugin);
  }

  private definitions(): SettingDefinition<ControlKey>[] {
    return [
      {
        name: "Default view",
        desc: "How a drawing opens. You can switch at any time with the button in the view header.",
        control: {
          type: "dropdown",
          key: "defaultMode",
          options: { split: "Text and drawing side by side", source: "Text only", drawing: "Drawing only" },
        },
      },
      {
        name: "Wrap long lines",
        desc: 'In the text editor. Also the command "Toggle text wrapping".',
        control: { type: "toggle", key: "wrapText" },
      },
      {
        name: "Show layer toggles in the text editor",
        desc: "An eye next to the line number of each shape. Click it to hide the shape (writes `display=none`) or show it again.",
        aliases: ["hide", "layers", "eye"],
        control: { type: "toggle", key: "showLayerToggles" },
      },
      {
        name: "Show grid",
        desc: 'Grid lines over the drawing, spaced to suit the zoom. Also the grid button in the drawing toolbar, or the command "Toggle grid".',
        control: { type: "toggle", key: "showGrid" },
      },
      {
        name: "Show mouse coordinates",
        desc: 'The mouse position over the drawing, in the status bar. Also the crosshair button in the drawing toolbar, or the command "Toggle mouse coordinates".',
        control: { type: "toggle", key: "showCoordinates" },
      },
      {
        name: "Unit for new positions and sizes",
        desc: "Used when an edit in the drawing area writes a value that has no unit yet. Existing values keep their unit.",
        control: {
          type: "dropdown",
          key: "defaultUnit",
          options: { percent: "Percent (adapts to the canvas size)", pixel: "Pixels" },
        },
      },
      {
        name: "PNG export scale",
        desc: "Higher is sharper and larger.",
        aliases: ["export"],
        control: { type: "dropdown", key: "pngScale", options: { "1": "1x", "2": "2x", "3": "3x", "4": "4x" } },
      },
      {
        name: "PNG background",
        desc: "Drawings with their own `canvas(background=...)` always use that.",
        aliases: ["export"],
        control: { type: "dropdown", key: "pngBackground", options: { transparent: "Transparent", white: "White" } },
      },
      ...PANELS.map((panel): SettingDefinition<ControlKey> => ({
        name: PANEL_NAME[panel],
        desc: `Beside the drawing takes its own room; over the drawing floats over the drawing area, at its side. Also: right-click the panel's button in the view header.`,
        aliases: ["panel", "float", "floating", "fixed"],
        control: { type: "dropdown", key: `panel-${panel}`, options: { fixed: "Beside the drawing", floating: "Over the drawing" } },
      })),
      {
        name: "Library folder",
        desc: "Folder for libraries (.zyxdl files) that many drawings share. An import looks next to the drawing first, then here. The Shapes tab lists the libraries in this folder. Leave empty to look only next to the drawing.",
        aliases: ["import", "zyxdl", "shapes"],
        control: { type: "folder", key: "libraryFolder", placeholder: DEFAULT_SETTINGS.libraryFolder },
      },
    ];
  }

  /** Obsidian 1.13 and later: rendered by Obsidian and searchable. */
  override getSettingDefinitions(): SettingDefinitionItem[] {
    return this.definitions();
  }

  override getControlValue(key: string): unknown {
    if (key.startsWith("panel-")) return this.plugin.settings.floatingPanels.includes(key.slice(6) as Panel) ? "floating" : "fixed";
    const value = this.plugin.settings[key as Exclude<ControlKey, PanelKey>];
    // Dropdowns hold strings; the PNG scale is stored as a number.
    return key === "pngScale" ? String(value) : value;
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.plugin.settings;
    if (key.startsWith("panel-")) {
      this.plugin.setPanelFloating(key.slice(6) as Panel, value === "floating"); // saves and updates the views
      return;
    }
    switch (key as ControlKey) {
      case "defaultMode":
        s.defaultMode = value as ViewMode;
        break;
      case "defaultUnit":
        s.defaultUnit = value as ZyxSettings["defaultUnit"];
        break;
      case "pngBackground":
        s.pngBackground = value as ZyxSettings["pngBackground"];
        break;
      case "pngScale":
        s.pngScale = Number(value);
        break;
      case "libraryFolder":
        s.libraryFolder = typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
        break;
      case "wrapText":
        s.wrapText = value === true;
        break;
      case "showLayerToggles":
        s.showLayerToggles = value === true;
        break;
      case "showGrid":
        this.plugin.setGuide("grid", value === true); // saves and refreshes the views
        return;
      case "showCoordinates":
        this.plugin.setGuide("coordinates", value === true);
        return;
    }
    await this.plugin.saveSettings();
    if (key === "wrapText") this.plugin.applyWrap();
    if (key === "showLayerToggles") this.plugin.applyLayerToggles();
    if (key === "libraryFolder") {
      this.plugin.refreshDrawings();
      void this.plugin.refreshShapeLibraries();
    }
  }

  /** Obsidian before 1.13: draws the same definitions. Not called when `getSettingDefinitions()` is used. */
  override display(): void {
    const { containerEl } = this;
    containerEl.empty();
    for (const def of this.definitions()) {
      if (!def.control) continue;
      const { control } = def;
      const setting = new Setting(containerEl).setName(def.name);
      if (def.desc) setting.setDesc(def.desc);
      const save = (v: unknown) => void this.setControlValue(control.key, v);
      if (control.type === "toggle") {
        setting.addToggle((t) => t.setValue(this.getControlValue(control.key) === true).onChange(save));
      } else if (control.type === "dropdown") {
        setting.addDropdown((d) => d.addOptions(control.options).setValue(String(this.getControlValue(control.key))).onChange(save));
      } else if (control.type === "folder" || control.type === "text") {
        setting.addText((t) =>
          t
            .setPlaceholder(control.placeholder ?? "")
            .setValue(String(this.getControlValue(control.key)))
            .onChange(save),
        );
      }
    }
  }
}
