# ZyxDraw

<img src="./images/logo.svg" alt="ZyxDraw logo" width="120">

**Drawing as text for Obsidian.** Type a few readable lines, or draw with the mouse. Both stay in step, and every drawing exports to plain SVG.

**[Try it in your browser](https://zoeynyxx.github.io/zyxd/)** before you install: type on the left, or draw and drag on the right, and both stay in step. Libraries and drawings in your notes are in the plugin.

<!--
  GIF goes here (about 10 seconds): text on the left, drawing on the right.
  Type a line, the shape appears; drag a shape, its numbers change in the text. Until it is recorded, the picture below stands in.
-->
![A drawing in ZyxDraw: the text on the left and the drawing on the right](./images/005_system_design_1.png)

## Why ZyxDraw

- **Type or drag: both stay in step.** Type and the drawing updates. Drag a shape and only the numbers that changed are rewritten in the text.
- **Readable text.** `api is service(label="API", right-of=web 80)` reads almost like English. No programming needed.
- **Good with AI.** The text is short, so an AI assistant can write and change your drawings, and fix them from clear problem messages.
- **Plain SVG, always.** Export to SVG or PNG, which open anywhere. If you stop using ZyxDraw, you keep your drawings.
- **Reuse your shapes.** Make custom shapes once, keep them in libraries, and use them in any drawing.
- **Part of your notes.** Drawings are text files in your vault: you can search them, link them and embed them in any note.

ZyxDraw is a quick tool for people taking notes. It is not trying to replace any other drawing, diagram or design tool. There are many excellent ones, and ZyxDraw sits happily next to them. Read [Why ZyxDraw](https://github.com/kapilsharma/ZyxDraw/blob/main/WhyZyxDraw.md) for its goals and non-goals.

## What you can draw

<table>
  <tr>
    <td><img src="./images/005_system_design_1.png" alt="System design diagram"><br><a href="./examples/02_system_design.zyxd">System design</a></td>
    <td><img src="./images/006_app_wireframe.png" alt="App wireframe"><br><a href="./examples/07_app_wireframe.zyxd">App wireframe</a> · <a href="https://zoeynyxx.github.io/zyxd/#example=wireframe">try it</a></td>
  </tr>
  <tr>
    <td><img src="./images/008_heros_journey.png" alt="The hero's journey, a story-writing guide"><br><a href="./examples/10_heros_journey.zyxd">Hero's journey</a> · <a href="https://zoeynyxx.github.io/zyxd/#example=journey">try it</a></td>
    <td><img src="./images/007_system_design_2.png" alt="A large system design on an infinite canvas"><br><a href="./examples/08_system_design_sample.zyxd">Infinite canvas</a></td>
  </tr>
  <tr>
    <td><img src="./images/009_kingfisher.png" alt="Vector drawing of a kingfisher"><br><a href="./examples/11_kingfisher.zyxd">Kingfisher</a> · <a href="https://zoeynyxx.github.io/zyxd/#example=kingfisher">try it</a></td>
    <td><img src="./images/010_teddy.png" alt="Vector drawing of a teddy bear"><br><a href="./examples/12_teddy.zyxd">Teddy</a> · <a href="https://zoeynyxx.github.io/zyxd/#example=panda">try it</a></td>
  </tr>
</table>

Every picture is made from a short `.zyxd` text file. Click a name to read its text, or **try it** to change it in your browser.

## A 30-second example

```text
canvas(width=330, height=100)

primary is style(fill=yellow, stroke=red, stroke-width=2)
secondary is style(fill=rgb(0, 255, 0), stroke=#088, stroke-width=4)

block_a is rect(top=20%, left=5%, width=40%, height=60%, style=primary)
block_b is rect(right-of=block_a 30, top=20, width=40%, height=60, style=secondary)

line(from=block_a, to=block_b, arrow=end, label="Text")
```

![The drawing made by the text above: a yellow box joined to a green box by an arrow](./images/001_example_1.png)

[Try this example in your browser](https://zoeynyxx.github.io/zyxd/#example=first): change a color or a size and watch the drawing follow.

- `name is type(...)` gives a shape or style a name, so you can use it later.
- A **style** is a set of colors and lines you can reuse: `style=primary`.
- `right-of=block_a 30` places `block_b` 30 pixels to the right of `block_a`. Move `block_a` and `block_b` follows.
- `line(from=..., to=...)` joins two shapes, and stays joined when they move.

The [tutorial](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/tutorial.md) goes through this example line by line.

## Use it with AI

Zyxd is new, so AI assistants don't know it yet. Give yours the [Zyxd guide for AI](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/zyxd-for-ai.md) first: one page with the whole language, tested examples and common mistakes. Then ask for your drawing:

> *Read this guide: https://raw.githubusercontent.com/ZoeyNyxx/zyxd/main/docs/zyxd-for-ai.md. Then write a ZyxDraw drawing of a login flow: a user, a web app, an API and a database, joined by labelled arrows.*

If your assistant can't open web links, paste the guide's text in instead.

Paste the answer into a `.zyxd` file and the drawing appears. Then drag shapes into place, or ask for changes ("make the database green", "put the API below the web app"). If something is wrong, the problems are listed under the drawing with their line. Click **Copy problems** above the list (or run the command **ZyxDraw: Copy problems**) and paste them back to the assistant to fix. They come one per line, like `login.zyxd:3:8: error ZYX112: ...`, the same as the `zyxd check` command, which the guide teaches the assistant to read.

An AI agent that can run commands can check its own drawing before it answers: `npx @zoeynyxx/zyxd check drawing.zyxd` lists every problem with its line and column, and `render` writes the SVG. See the [Zyxd package on npm](https://www.npmjs.com/package/@zoeynyxx/zyxd).

## Features

| Feature | What it gives you |
| ------- | ----------------- |
| [Editing in the drawing area](docs/editing.md#editing-in-the-drawing-area) | Select, move, resize, edit points, group, copy and paste, draw lines, polygons and curves, snap to a grid, undo |
| [Drawing paths](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/paths.md) | Lines and shapes with curves and arcs: the pen, the curve tool (click points, get a smooth curve), changing a path by dragging, and what the numbers in `d` mean |
| [Paths written as steps](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#paths-written-as-steps) | A path written one step per line (`start`, `line`, `curve`, `arc`, `close`) instead of SVG's short `d`, so it reads like what it draws. Right-click a path to switch between the two |
| [Text editor](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#problems) | Syntax colors, autocomplete, problems underlined with the reason, `Ctrl`+click to go to a definition. A misspelled name gets a **Use `name`** button that fixes it; faint hints point at likely layout mistakes: a text spilling out of its box, a shape outside the canvas, a line through a shape |
| [Shapes tab](docs/editing.md#the-shapes-tab) | A left panel lists the basic shapes, then the libraries in your library folder, each with a small drawing of every shape. Click a shape or drag it onto the drawing: ZyxDraw writes its line, and the `import` line if needed. Libraries with problems are marked |
| [Attributes, Layers and Help](docs/editing.md#getting-started) | The **Attributes** of the selected shape in the bottom panel, and the **Layers** and **Help** tabs in the right panel. **Help** explains the tool in use. Each panel sits beside the drawing or floats over it, and hides with one click |
| [Custom shapes and libraries](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#custom-shapes-and-libraries) | Shapes with parameters, kept in `.zyxdl` library files and shared by many drawings. Get [ready-made libraries](https://github.com/ZoeyNyxx/zyxd-library) |
| [Gradients](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#gradients), [patterns](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#patterns) and [clipping](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#clipping) | Smooth color blends, hatching, grids and dots, and cut-out shapes, written as plain SVG |
| [Shadow](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#shadow) | `shadow=yes` gives any shape a soft shadow |
| [Text along a path](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#text-along-a-path) | A label that follows a curved line: `text("Along the curve", along=curve)` |
| [Infinite canvas](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md#position-and-size) | `canvas(infinite)` for drawings that keep growing |
| In your notes | A ```` ```zyxd ```` code block, or an embed `![[diagram.zyxd]]`, shows the drawing inside a note |
| [Export](docs/editing.md#export) | SVG, PNG, or an Obsidian canvas. Or copy as SVG or PNG |

## Getting started

1. In Obsidian, open **Settings → Community plugins → Browse**, search for **ZyxDraw**, then install and enable it.
2. Right-click a folder and choose **New ZyxDraw drawing**, or click the ZyxDraw icon in the ribbon.
3. Type in the text area, or draw in the drawing area with the toolbar.
4. Put `![[your drawing.zyxd]]` in any note to show it there.

To install by hand instead, download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/kapilsharma/ZyxDraw/releases) into `.obsidian/plugins/zyxdraw/` in your vault, then enable ZyxDraw.

## Getting libraries

Ready-made shapes come in libraries (`.zyxdl` files), listed on [the library page](https://github.com/ZoeyNyxx/zyxd-library#readme). ZyxDraw never downloads them itself: **Get libraries** in the **Shapes** tab, and **How to get libraries** on a "library not found" problem, open that page in your browser.

1. Download the library's file from the page.
2. Save it in your library folder (`ZyxDrawLibrary` unless you changed it in the settings), in the folder the page names: `shapes.speech` goes in `ZyxDrawLibrary/shapes/speech.zyxdl`. If it uses other libraries (its `import` lines), get those too.
3. Click **Refresh** in the **Shapes** tab.

A file saved in the wrong folder gets a problem that says where to move it. On a phone, add libraries on a computer and let your vault sync.

## Learn more

- [Online demo](https://zoeynyxx.github.io/zyxd/): write a drawing in your browser, with examples to start from. Nothing to install.
- [Tutorial](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/tutorial.md): your first drawings, step by step.
- [Zyxd guide for AI](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/zyxd-for-ai.md): the whole language on one page, for AI assistants (and quick readers).
- [Language reference](https://github.com/ZoeyNyxx/zyxd/blob/main/docs/language.md): shapes, positions, groups, layers, styles, gradients, custom shapes and libraries.
- [Using ZyxDraw in Obsidian](docs/editing.md): panels, every mouse action and shortcut, commands, export and settings.
- [Examples](examples/): the text of every drawing on this page, and more.

## Privacy

ZyxDraw works offline: it makes no network requests and sends nothing anywhere. **Get libraries** and a problem's help link open a page in your browser. It uses the clipboard only when you copy, cut or paste shapes, or choose **Copy as SVG / PNG** or **Copy problems**. It never lists the files of your vault: it opens the drawings you open, the libraries they import (by name, in their own folder or the library folder), and, when you create a file, looks only in the folder it goes into. The **Shapes** tab lists the libraries in the library folder, and only that folder.

## Contributing

Ideas and bug reports are welcome as [GitHub issues](https://github.com/kapilsharma/ZyxDraw/issues). ZyxDraw is actively developed, and a feature that keeps plain SVG output goes to the front of the queue. To build it yourself, see [CONTRIBUTING.md](CONTRIBUTING.md).

The Zyxd language itself is the npm package [`@zoeynyxx/zyxd`](https://www.npmjs.com/package/@zoeynyxx/zyxd), so you can use it outside Obsidian too: in a web page, a script or an app. This version of the plugin includes `@zoeynyxx/zyxd` 0.1.1.

## About the name

Zyx (said "Ziks") is one of the nicknames of Zoey Nyxx, a character in the fantasy novels by [Kapil Sharma](https://kapsnotes.com). See [zoeynyxx.com](https://zoeynyxx.com).

## License

MIT
