/**
 * The libraries of the library folder, for the **Shapes** tab (#74). Only that folder is walked,
 * never the whole vault; libraries next to a drawing are not listed (they change with each
 * drawing). No Obsidian imports, so tests can check it.
 */
import { libraryNameProblem } from "@zoeynyxx/zyxd";
import type { ShapesLibrary } from "@zoeynyxx/zyxd/editor";

/** A folder or file as the vault shows it: only folders have `children`. */
export interface LibraryNode {
  name: string;
  path: string;
  children?: LibraryNode[];
}

/**
 * The library name a drawing imports a file by, from its path inside the library folder:
 * `cloud/aws.zyxdl` is `cloud.aws`. Null for a file that isn't a library, or that no import could
 * name (a space or a dot in a folder or file name).
 */
export function libraryNameOf(relativePath: string): string | null {
  const m = /^(.*)\.zyxdl$/.exec(relativePath);
  if (!m) return null;
  const parts = m[1].split("/");
  if (parts.some((p) => p === "" || p.includes("."))) return null;
  const name = parts.join(".");
  return libraryNameProblem(name) === null ? name : null;
}

/** Every library in the folder and its subfolders, by library name, sorted by path. */
export function libraryFiles(folder: LibraryNode): { name: string; path: string }[] {
  const found: { name: string; path: string }[] = [];
  const prefix = folder.path === "" || folder.path === "/" ? "" : `${folder.path}/`;
  const walk = (node: LibraryNode) => {
    for (const child of node.children ?? []) {
      if (child.children) {
        if (!child.name.startsWith(".")) walk(child);
        continue;
      }
      const name = child.path.startsWith(prefix) ? libraryNameOf(child.path.slice(prefix.length)) : null;
      if (name) found.push({ name, path: child.path });
    }
  };
  walk(folder);
  return found.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** Reads the libraries' texts. A file that can't be read is left out. */
export async function readLibraries(files: { name: string; path: string }[], read: (path: string) => Promise<string | null>): Promise<ShapesLibrary[]> {
  const texts = await Promise.all(files.map(async (f) => ({ name: f.name, text: await read(f.path).catch(() => null) })));
  return texts.filter((l): l is ShapesLibrary => l.text !== null);
}
