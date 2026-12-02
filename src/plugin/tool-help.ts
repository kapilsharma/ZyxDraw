/**
 * Help for each tool of the drawing area (issue #42): one table, read by the toolbar tooltips,
 * the Help tab in the right panel, and the hint line shown while drawing (issue #33).
 * Plain data with no Obsidian imports, so a test can check that every tool has its help.
 * Write `Ctrl` for the command key: the Help tab shows `Cmd` on Mac.
 */

/** The tools of the drawing area, in toolbar order. */
export const TOOLS = ["select", "hand", "rect", "circle", "line", "polygon", "pen", "curve"] as const;
export type Tool = (typeof TOOLS)[number];

/** One action of a tool: what to do, and what it does. */
export interface HelpStep {
  how: string;
  does: string;
}

export interface ToolHelp {
  /** Short name, shown with the key: "Pen (B)". */
  name: string;
  /** The key that picks the tool. */
  key: string;
  /** The toolbar button's tooltip. */
  tooltip: string;
  /** Drawing tools: the short line shown in the drawing area while the tool is in use (issue #33). */
  hint?: string;
  /** One or two sentences on what the tool is for. */
  about: string;
  /** Mouse actions and keys, most used first. */
  steps: HelpStep[];
  /** Where the Help tab's "More in the docs" link goes, when not `DOCS_URL`. */
  docs?: string;
}

/** Where the full help is: the editing guide, section "Editing in the drawing area". */
export const DOCS_URL = "https://github.com/kapilsharma/ZyxDraw/blob/main/docs/editing.md#editing-in-the-drawing-area";

/** The guide to drawing and editing paths, for the pen and curve tools. It lives with the language docs. */
export const PATHS_DOCS_URL = "https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md";

/** Where the full help for `tool` is. */
export function docsUrl(tool: Tool): string {
  return TOOL_HELP[tool].docs ?? DOCS_URL;
}

export const TOOL_HELP: Record<Tool, ToolHelp> = {
  select: {
    name: "Select",
    key: "V",
    tooltip: "Select and move (V)",
    about: "Select shapes to move, resize, color or delete them. Every change is written back to the text.",
    steps: [
      { how: "Click", does: "Select a shape. Click again to go one level deeper; double-click for the innermost shape" },
      { how: "Shift + click", does: "Add or remove a shape from the selection" },
      { how: "Drag on empty space", does: "Select the shapes inside the box" },
      { how: "Drag a shape", does: "Move it. Arrow keys nudge it (with Shift: 10 px)" },
      { how: "Drag a handle", does: "Resize. On a path, polygon or line: move a point" },
      { how: "Drag a side of a selected path", does: "Bend it into a curve (an arc of a circle stays one). Ctrl + drag moves the whole path instead" },
      { how: "Double-click a point of a path", does: "Switch it between corner and smooth (also in its right-click menu)" },
      { how: "Delete or Backspace", does: "Delete the selected shapes" },
      { how: "Ctrl+D", does: "Duplicate" },
      { how: "Ctrl+G", does: "Group (Ctrl+Shift+G: ungroup)" },
      { how: "Right-click", does: "More: copy, layer order, show in text" },
    ],
  },
  hand: {
    name: "Hand",
    key: "H",
    tooltip: "Hand: drag to scroll (H, or hold Space)",
    about: "Move around the drawing without changing it.",
    steps: [
      { how: "Drag", does: "Scroll the drawing area" },
      { how: "Hold Space", does: "Use the hand with any tool, then go back to it" },
      { how: "Ctrl + mouse wheel", does: "Zoom in and out" },
      { how: "V", does: "Back to Select" },
    ],
  },
  rect: {
    name: "Rectangle",
    key: "R",
    tooltip: "Draw a rectangle (R): drag from corner to corner, or click both corners. Shift: square",
    hint: "Drag, or click both corners · Shift: square · Esc: stop",
    about: "Draw a rectangle.",
    steps: [
      { how: "Drag", does: "Draw a rectangle from the corner where you press to the corner where you let go" },
      { how: "Click, then click", does: "Place one corner, then the opposite corner" },
      { how: "Shift", does: "Make it a square" },
      { how: "Alt", does: "Place freely, off the grid (when the grid is shown)" },
      { how: "Esc", does: "Drop the first corner. Press again to leave the tool" },
    ],
  },
  circle: {
    name: "Ellipse and circle",
    key: "O",
    tooltip: "Draw an ellipse or circle (O): drag from corner to corner, or click both corners. Shift: circle",
    hint: "Drag, or click both corners · Shift: circle · Esc: stop",
    about: "Draw an ellipse that fills the box you drag. Hold Shift for a circle. A box that comes out square also gives a circle.",
    steps: [
      { how: "Drag", does: "Draw an ellipse in the box from where you press to where you let go" },
      { how: "Click, then click", does: "Place one corner of the box, then the opposite corner" },
      { how: "Shift", does: "Make it a circle" },
      { how: "Alt", does: "Place freely, off the grid (when the grid is shown)" },
      { how: "Esc", does: "Drop the first corner. Press again to leave the tool" },
    ],
  },
  line: {
    name: "Line",
    key: "L",
    tooltip: "Draw a line (L): drag, or click both ends. Shift: 45° steps",
    hint: "Drag, or click both ends · Shift: 45° steps · Esc: stop",
    about: "Draw a straight line.",
    steps: [
      { how: "Drag", does: "Draw a line from where you press to where you let go" },
      { how: "Click, then click", does: "Place the first end, then the second" },
      { how: "Shift", does: "Keep the line at 45° steps" },
      { how: "Alt", does: "Place freely, off the grid (when the grid is shown)" },
      { how: "Esc", does: "Drop the first end. Press again to leave the tool" },
    ],
  },
  polygon: {
    name: "Polygon",
    key: "P",
    tooltip: "Draw a polygon (P): click to place points, click the first point or press Enter to finish. Backspace removes the last point",
    hint: "Click: place a point · Click the first point or Enter: finish · Backspace: remove last point · Esc: drop points",
    about: "Draw a closed shape with straight sides, one point at a time.",
    steps: [
      { how: "Click", does: "Place a point" },
      { how: "Click the first point", does: "Finish the shape" },
      { how: "Enter or double-click", does: "Finish the shape" },
      { how: "Backspace or Ctrl+Z", does: "Remove the last point" },
      { how: "Alt", does: "Place freely, off the grid (when the grid is shown)" },
      { how: "Esc", does: "Drop all points. Press again to leave the tool" },
    ],
  },
  pen: {
    name: "Pen",
    key: "B",
    tooltip: "Draw a path (B): click for a corner, press and drag for a curve, hold Shift for an arc. Backspace removes the last point. Click the first point to close, or press Enter / double-click to leave it open",
    hint: "Click: corner · Press and drag: curve · Shift: arc · Backspace: remove last point · Enter: finish · Esc: stop",
    about: "Draw a path with corners, smooth curves and arcs. To make a curve, keep the mouse button pressed and drag.",
    steps: [
      { how: "Click", does: "Place a corner" },
      { how: "Press and drag", does: "Place a smooth point: dragging pulls out its curve" },
      { how: "Shift + click", does: "Place a point joined by a half circle. Shift + press and drag: the arc bends through the mouse" },
      { how: "Click the first point", does: "Close the shape" },
      { how: "Enter or double-click", does: "Finish, leaving the path open" },
      { how: "Click an end of the selected path", does: "Go on drawing from it (an open path or polyline). Also the + beside each end, or right-click the end: Continue path" },
      { how: "Backspace or Ctrl+Z", does: "Remove the last point" },
      { how: "Alt", does: "Place freely, off the grid (when the grid is shown)" },
      { how: "Esc", does: "Stop: with 2 or more points, the path is kept, open. With fewer, the tool is left" },
    ],
    docs: `${PATHS_DOCS_URL}#drawing-with-the-pen`,
  },
  curve: {
    name: "Curve",
    key: "C",
    tooltip: "Draw a smooth curve (C): click points and the curve passes smoothly through every one, no handles to pull. Backspace removes the last point. Click the first point to close, or press Enter / double-click to leave it open",
    hint: "Click: add point · Click first point: close · Backspace: remove last point · Enter: finish · Esc: stop",
    about: "Draw a smooth line or shape by clicking points: the curve goes through each one. No handles to pull; the text gets an ordinary path.",
    steps: [
      { how: "Click", does: "Add a point: the curve bends smoothly through it" },
      { how: "Click the first point", does: "Close the shape: the curve goes round smoothly (needs 3 points)" },
      { how: "Enter or double-click", does: "Finish, leaving the curve open" },
      { how: "Backspace or Ctrl+Z", does: "Remove the last point" },
      { how: "Alt", does: "Place freely, off the grid (when the grid is shown)" },
      { how: "Esc", does: "Stop: with 2 or more points, the curve is kept, open. With fewer, the tool is left" },
    ],
    docs: `${PATHS_DOCS_URL}#drawing-with-the-curve-tool`,
  },
};

/** Help text with the Mac command key where needed. */
export function forPlatform(text: string, mac: boolean): string {
  return mac ? text.replace(/\bCtrl\b/g, "Cmd") : text;
}
