# Contributing to ZyxDraw

Ideas and bug reports are welcome as [GitHub issues](https://github.com/kapilsharma/ZyxDraw/issues). Before suggesting a feature, read [Why ZyxDraw](WhyZyxDraw.md).

## Development

Requirements: Node.js (LTS or newer) and npm.

```sh
npm install
npm test          # unit tests, then end-to-end tests (below)
npm run test:unit # unit tests only (plain Node)
npm run test:e2e  # build, then run the plugin inside a real Obsidian
npm run lint      # includes the "core must stay pure" rule
npm run build     # type check + production bundle -> main.js
npm run dev       # watch mode
```

To try it in a vault, point the build at the vault's plugin folder:

```powershell
$env:OBSIDIAN_PLUGIN_DIR = "C:\path\to\vault\.obsidian\plugins\zyxdraw"
npm run dev
```

Or put that path on the first line of a git-ignored file named `.obsidian-plugin-dir` in the repo root. Each build copies `main.js`, `manifest.json` and `styles.css` there. A hot-reload plugin can reload ZyxDraw after each build.

**End-to-end tests** (`tests/e2e/`) use [wdio-obsidian-service](https://github.com/jesse-r-s-hines/wdio-obsidian-service). The first run downloads Obsidian into `.obsidian-cache/` (git-ignored). Each run opens a throwaway copy of `tests/e2e/vaults/basic` with the freshly built plugin and drives it: open a drawing, type in the text area, switch views, toggle panels, export, show problems, draw blocks and embeds in a note, create a drawing. Every spec also fails if ZyxDraw logged an error. Your installed Obsidian and your own vaults are never used. An Obsidian window opens while they run; leave it alone until they finish.

- Run one spec: `npx wdio run ./wdio.conf.mts --spec tests/e2e/specs/drawing.e2e.ts`
- Other Obsidian versions: set `OBSIDIAN_VERSIONS` (for example `earliest,latest`; `earliest` is `minAppVersion`).
- CI runs unit tests only.

Layout:

- The Zyxd language (parser, resolve, layout, SVG, edits, JSON Canvas) is the npm package [`@zoeynyxx/zyxd`](https://github.com/ZoeyNyxx/zyxd), pinned in `package.json` and bundled into `main.js`. Language changes and their tests go there. The plugin imports its three entry points: `@zoeynyxx/zyxd`, `@zoeynyxx/zyxd/edit`, and `@zoeynyxx/zyxd/editor` (the drawing area, the Attributes, Layers and Help, and the text editor's colors and suggestions, shared with the online demo).
- `src/plugin/`: the Obsidian view and its panels, Obsidian's notices, menus and icons for the editor (`ui.ts`), commands, export, embeds, settings.
- `styles.css` is built: `npm run build` writes it from the package's editor CSS and the plugin's own rules in `src/styles/plugin.css`. Edit `src/styles/plugin.css`, never `styles.css`, and commit both after a build.
- `tests/`: Vitest. `tests/plugin/` tests the plugin. The language docs and their tests are in the package repo, and the ready-made libraries and their checks are in [`ZoeyNyxx/zyxd-library`](https://github.com/ZoeyNyxx/zyxd-library).

### Release

Once per repository: in GitHub, **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions**.

1. Update `version` in `manifest.json` and `package.json`, and add it to `versions.json` with the minimum Obsidian version.
2. Commit, then tag with the same version (no `v` prefix) and push the tag: `git tag -a 0.1.0 -m "0.1.0"` and `git push origin 0.1.0`.
3. The release workflow runs the tests, checks the tag matches `manifest.json`, builds, attests the build (signed provenance, recommended for the community directory) and attaches `main.js`, `manifest.json` and `styles.css` to a draft GitHub release with generated notes. Review and publish it.
