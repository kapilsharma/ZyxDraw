# Using ZyxDraw in Obsidian

To try Zyxd before installing anything, use the [online demo](https://zoeynyxx.github.io/zyxd/). It has the text area, the drawing area, the Attributes and the Layers and Help; the Shapes tab, libraries, drawings in notes, export to your vault and the settings are in the plugin.

## Getting started

- **New drawing:** right-click a folder in the file explorer and choose **New ZyxDraw drawing**, or use the ribbon icon or the command **ZyxDraw: New drawing**. It asks for the name, then creates and opens the `.zyxd` file.
- **New library:** right-click a folder and choose **New ZyxDraw library**, or use the command **ZyxDraw: New library** (it creates the file in the library folder from the settings). A dot in the name makes a folder: `cloud.aws` creates `cloud/aws.zyxdl`. The new library has one example shape and says how to import it.
- **Panels:** a drawing opens with the text and the drawing in the middle, and panels around them. Drag the line between two areas to resize them; double-click it to reset.
  - **Text area:** the text.
  - **Drawing area:** the drawing and its toolbar.
  - **Left panel**, left of the text: the **Shapes** tab (see [The Shapes tab](#the-shapes-tab)). The **Shapes** button in the view header, or the command **ZyxDraw: Toggle left panel (Shapes)**, shows or hides it. It starts closed; ZyxDraw remembers whether you left it open. On phones it opens over the drawing.
  - **Bottom panel**, under the drawing area: the **Attributes** of the selected shape. The **Attributes** button in the view header shows or hides it.
  - **Right panel**: two tabs, **Layers** and **Help**. The **Layers and help** button in the view header shows or hides it, and the tab you were on is remembered.
    - **Help** shows short help for the tool in use: what it is for, and what each click, drag and key does. It follows the tool you pick, but it never opens by itself: click the **Help** tab when you want it.
  - **Fixed or floating:** each of the three panels sits beside the text and the drawing (fixed, the default), or floats over the drawing area at its own side, below the toolbar. Right-click the panel's button in the view header and choose **Beside the drawing** or **Over the drawing**, or use the command **ZyxDraw: Float or fix the ...**, or the settings. A floating panel keeps its size; to resize it, fix it, drag its edge, and float it again. Showing a floating panel in text only view brings the drawing alongside.
  - Each panel's button, or the commands **ZyxDraw: Toggle left panel (Shapes)**, **Toggle right panel (Layers and help)** and **Toggle bottom panel (Attributes)**, show or hide it. ZyxDraw remembers each panel's choices. With every panel hidden and **Drawing only**, the drawing fills the whole view, for reviewing.
- **Three views:** buttons in the view header, or the `ZyxDraw: Show ...` commands.
  - Text and drawing side by side (text area and drawing area)
  - Text only (text area)
  - Drawing only (drawing area)
- **Go to definition:** `Ctrl` + click (`Cmd` on Mac) on a name in the text: a custom shape (opens its library in a new tab), a library name in an import, an imported or exported name, a shape in `right-of=`, `from=`, ..., a style, a clip or a gradient. Hold `Ctrl` to see what is clickable. Also the command **ZyxDraw: Go to definition** (for the name at the cursor).
- **Hide shapes while you work:** click the eye next to a shape's line number in the text to hide it (it writes `display=none`); click again to show it. The lines of a hidden shape are faded. Hidden shapes keep their place, so shapes and lines attached to them do not move. See [Hiding shapes](language.md#hiding-shapes).
- **Comment lines:** `Ctrl+/` (`Cmd+/` on Mac) comments or uncomments the selected lines in the text.
- **Problems:** mistakes are underlined in the text and listed under the drawing; click one in the list to go to its line. Hover an underline to read it. When a name is misspelled, the message says which one you probably meant, and a **Use `name`** button writes it for you (one `Ctrl+Z` takes it back). **Hints** are faint, never red: likely layout mistakes that still draw, such as a text spilling out of its box, a shape outside the canvas, or a line running through a shape. Drawings shown in notes list only real problems, not hints. A library that isn't found lists where it looked, says where to move a file saved in the wrong folder, and links to **How to get libraries** (also a button when you hover the underline). See [Problems](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#problems).
- **In notes:** a fenced code block with the language `zyxd`, or an embed `![[diagram.zyxd]]`, shows the drawing.

## The Shapes tab

The **Shapes** tab in the left panel lists the shapes you can use. Click one to add it in the middle of what the drawing area shows, or drag it onto the drawing to add it there.

- **Basic** comes first: `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path` and `text`, built into Zyxd.
- Then the libraries in the library folder from the settings, as closed folders that follow their names: `cloud.aws` is **cloud** > **aws**. Libraries next to a drawing are not listed; an `import` still finds them.
- Open a library to see a small drawing of each shape it exports. A shape is drawn from its first line in the library's `preview()`, or with its default values. Hover a shape for its name and its hint; a library can group its shapes under headings. Library authors set these with `##` comments: see [Doc comments](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#doc-comments).
- A library with problems gets a red **!**: hover it to read the first problem, and open the library file to fix it. Its shapes that work are still drawn.
- The list is read once, the first time a Shapes tab is shown. A library saved later shows after **Refresh**, at the top of the tab. Drawings always use each library as it is now; only this list is kept.
- **Get libraries** opens the page of ready-made libraries in your browser, which says how to download one and where to put it. ZyxDraw never downloads anything itself.

Adding a shape is one small change to the text, so one `Ctrl+Z` takes it back:

- the shape's line, at the end of the drawing, or of the active layer (the layer of the selected shape). Its name is free: `say1`, `say2`, ...;
- for a library's shape, an `import` line after the last import, unless the drawing already imports it (by name, or with `import *`). If the name already means something else in the drawing, it is imported under another name: `import say as say_speech from shapes.speech`;
- values the shape needs (parameters without a default) come from its first line in the library's `preview()`, or else are its parameter's name, ready to change.

The new shape is selected: its line shows in the text area, and its Attributes in the bottom panel when that is open. On phones, a click closes the left panel so you see the shape.

Which folders you opened is remembered, for every drawing.

## Editing in the drawing area

| Action | How |
| ------ | --- |
| Select | Click. The first click selects the outer group, clicking again goes one level deeper. Double-click selects the innermost shape |
| Select several | `Shift`+click adds or removes a shape; drag a box on empty space to select the shapes inside it; `Ctrl+A` selects all. Hidden shapes (`display=none`) are skipped. Move, nudge, delete, color, copy and group then work on all of them |
| Move | Drag, or arrow keys (Shift for 10 px) |
| Resize | Drag a handle (rectangles, circles, ellipses, groups with a size) |
| Edit points | Select a path, polygon, polyline or line: drag its points (squares) or curve handles (circles). Only those numbers change in the text. With text and drawing side by side, clicking a point selects its numbers in the text. For paths, see [Changing a path](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md#changing-a-path) |
| Read a path in plain words | Hover over a path's `d` in the text: a numbered list explains each step. The Attributes of a selected path show the same steps under **Steps of d**, a field for each number. See [Reading d](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md#reading-d) |
| Bend a side | Select a path and drag one of its sides (the line itself, not the dot in its middle): it bends through the spot you hold; an arc stays part of a circle. `Ctrl` + drag (`Cmd` on Mac) moves the whole path instead. See [Changing a path](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md#changing-a-path) |
| Corner or smooth | Double-click a point of a selected path, or right-click it: **Make smooth** / **Make corner** |
| Write a path as steps | Right-click a path: **Write as steps** turns its `d` into one step per line (`start`, `line`, `curve`, ...), **Write as d** turns it back. The drawing does not change. See [Paths written as steps](language.md#paths-written-as-steps) |
| Delete | `Delete` or `Backspace` |
| Copy, cut, paste | `Ctrl+C`, `Ctrl+X`, `Ctrl+V` (`Cmd` on Mac), or right-click. Shapes are copied as Zyxd text, so they also paste into the text editor or another drawing. Names already used get a number (`box` → `box1`) |
| Duplicate | `Ctrl+D`, or right-click: a copy 10 px down and right, drawn on top |
| Group / ungroup | `Ctrl+G` / `Ctrl+Shift+G`, or right-click. Nothing moves on the canvas |
| Fill and stroke color | Toolbar color buttons: pick a color, none, or one of the file's gradients or patterns, for every selected shape |
| Shadow | Attributes, *Fill and stroke*: `shadow` takes `yes`, `no` or a size in pixels |
| Layer order | Right-click: bring to front, forward, backward, send to back |
| Find in text | Right-click: Show in text |
| A custom shape used many times | An edit changes only the use you edited, even when you click a part inside it: moving, colors and parameters are written on that use's line. The definition and the other uses stay as they are. To change every use, edit the definition in the left panel |
| Draw a rectangle | Toolbar rectangle button (`R`): drag from corner to corner, or click both corners. Hold `Shift` for a square |
| Draw an ellipse or circle | Toolbar circle button (`O`): drag from corner to corner, or click both corners, for an ellipse. Hold `Shift` for a circle; a box that comes out square (often with the grid) also gives a circle |
| Add text | Toolbar text button: a text in the middle of the drawing area |
| Draw a line | Toolbar line button (`L`): drag, or click both ends. Hold `Shift` for 45° steps |
| Draw a polygon | Toolbar polygon button (`P`): click to place points, click the first point or press `Enter` to finish. `Backspace` or `Ctrl+Z` removes the last point |
| Draw a path (pen) | Toolbar pen button (`B`): click for a corner; press and drag for a curve; `Shift` for an arc. Click the first point to close, `Enter` or double-click to leave it open. See [Drawing with the pen](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md#drawing-with-the-pen) |
| Draw a smooth curve | Toolbar curve button (`C`): click points and a smooth curve goes through every one, no handles. See [Drawing with the curve tool](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md#drawing-with-the-curve-tool) |
| Continue a path | Select an open path or polyline and click the **+** beside one of its ends, then draw on. See [Going on from an end](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md#going-on-from-an-end) |
| Add / delete points | On a selected polygon, polyline or path, click or drag the dot in the middle of a side to add a point; click a point and press `Delete` to remove it |
| Attributes | Attributes button in the view header: a form under the drawing for the selected shape, or the canvas when nothing is selected. Press Enter or leave the field to apply; clear a field to remove the attribute |
| Zoom | Toolbar, or `Ctrl` + mouse wheel |
| Grid | Toolbar grid button: lines spaced to suit the zoom. While it is shown, moving, resizing and point dragging snap to it; hold `Alt` to drag freely |
| Mouse coordinates | Status bar shows the mouse position over the drawing, in pixels and percent. With a group, custom shape or path selected, also in that shape's own numbers (what you type in `d` or `points`). Toolbar crosshair button turns it off |
| Help for a tool | **Help** tab in the right panel: the tool in use, its keys and mouse actions. Toolbar buttons also have a short tooltip |
| Undo / redo | `Ctrl+Z` / `Ctrl+Shift+Z` (also in the drawing) |

Every drawing edit changes only the numbers it must in the text, keeps their unit (`10%` stays a percent), and is one undo step. Comments and formatting are kept. Dragging a shape that is anchored (`right-of=api 60`) along that axis replaces the anchor with a position, and a notice says so.

While the rectangle, ellipse, line, polygon, pen or curve tool is in use, a hint line at the bottom of the drawing area shows its keys. The **Help** tab in the right panel explains each tool in more detail.

### Drawing curves

The pen (`B`) and curve (`C`) tools draw paths: lines and shapes with curves and arcs. How to draw them, change them afterwards, and read the `d` text they write is in its own guide: [Drawing and editing paths](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md).

## Commands

The plugin, in its first version, comes with a lot of useful commands, and the list keeps growing.

![ZyxDraw commands in the command palette](../images/002_commands.png)

## Export

Commands, or the file menu of a `.zyxd` file:

- **Export as SVG / PNG**: saved next to the drawing. PNG scale and background are in settings.
- **Export as JSON Canvas**: boxes, text, groups and connected lines become an Obsidian canvas. Other shapes are skipped with a notice.
- **Copy as SVG / PNG**: to the clipboard.

### Clipboard use

ZyxDraw uses the system clipboard only when you ask it to:

- It **writes** to the clipboard when you copy or cut shapes (`Ctrl+C`, `Ctrl+X`, or the right-click menu), or use **Copy as SVG / PNG**.
- It **reads** the clipboard only when you paste into the drawing (`Ctrl+V`, or **Paste** in the right-click menu).

Nothing is read in the background, and nothing leaves your device.

### Files ZyxDraw reads

ZyxDraw never lists all the files in your vault. It reads:

- the drawing or library you open, and the drawings shown in your notes;
- the libraries a drawing imports, looked up by name in the drawing's folder and in the library folder from the settings;
- for the **Shapes** tab, the libraries in the library folder and its subfolders: that folder only, the first time a Shapes tab is shown and when you click **Refresh**;
- when you create a drawing or library, only the folder it goes into, to check that the name is free.

## Settings

- Default view (split, text, drawing).
- Wrap long lines in the text editor (also the command **ZyxDraw: Toggle text wrapping**).
- Show layer toggles in the text editor: the eye icons that hide and show shapes.
- Show grid, and show mouse coordinates (also toolbar buttons and the commands **Toggle grid** / **Toggle mouse coordinates**).
- Unit for new positions and sizes written by edits in the drawing area (percent or pixels).
- PNG scale and background.
- Left, right and bottom panel: beside the drawing (fixed) or over the drawing (floating).
- Library folder: where libraries shared by many drawings are kept (default `ZyxDrawLibrary`). An import looks next to the drawing first, then here.

In Obsidian 1.13 or later, these settings also show up in the settings search.
