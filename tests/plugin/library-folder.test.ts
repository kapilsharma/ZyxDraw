// The Shapes tab's libraries (#74): only the library folder is walked, each file named as a
// drawing imports it, and the list goes to the package's Shapes list.
import { describe, expect, it } from "vitest";
import { ShapeLibraries } from "@zoeynyxx/zyxd/editor";
import { libraryFiles, libraryNameOf, readLibraries, type LibraryNode } from "../../src/plugin/library-folder";

/** A vault folder from paths, as Obsidian shows it. */
function folder(path: string, files: string[]): LibraryNode {
  const root: LibraryNode = { name: path.split("/").pop() ?? "", path, children: [] };
  for (const file of files) {
    let node = root;
    const parts = file.split("/");
    parts.forEach((part, i) => {
      const p = `${node.path}/${part}`;
      if (i === parts.length - 1) {
        node.children!.push({ name: part, path: p });
        return;
      }
      let next = node.children!.find((c) => c.name === part && c.children);
      if (!next) {
        next = { name: part, path: p, children: [] };
        node.children!.push(next);
      }
      node = next;
    });
  }
  return root;
}

describe("libraryNameOf", () => {
  it("names a file as an import does: folders become dots", () => {
    expect(libraryNameOf("shapes/speech.zyxdl")).toBe("shapes.speech");
    expect(libraryNameOf("arrows.zyxdl")).toBe("arrows");
    expect(libraryNameOf("cloud/aws/compute.zyxdl")).toBe("cloud.aws.compute");
  });

  it("leaves out drawings, other files, and names no import could use", () => {
    expect(libraryNameOf("shapes/drawing.zyxd")).toBeNull();
    expect(libraryNameOf("notes.md")).toBeNull();
    expect(libraryNameOf("my shapes.zyxdl")).toBeNull();
    expect(libraryNameOf("v1.2/icons.zyxdl")).toBeNull();
    expect(libraryNameOf("icons.v2.zyxdl")).toBeNull();
  });
});

describe("libraryFiles", () => {
  it("walks only the given folder, sorted, skipping hidden folders", () => {
    const lib = folder("ZyxDrawLibrary", ["shapes/speech.zyxdl", "arrows.zyxdl", "README.md", "scripts/check.mjs", ".github/x.zyxdl", "cloud/aws.zyxdl", "my shapes.zyxdl"]);
    expect(libraryFiles(lib)).toEqual([
      { name: "arrows", path: "ZyxDrawLibrary/arrows.zyxdl" },
      { name: "cloud.aws", path: "ZyxDrawLibrary/cloud/aws.zyxdl" },
      { name: "shapes.speech", path: "ZyxDrawLibrary/shapes/speech.zyxdl" },
    ]);
  });

  it("works for a folder deeper in the vault", () => {
    expect(libraryFiles(folder("Work/Libraries", ["team/cards.zyxdl"]))).toEqual([{ name: "team.cards", path: "Work/Libraries/team/cards.zyxdl" }]);
  });
});

describe("readLibraries", () => {
  it("reads each library, leaving out files that can't be read", async () => {
    const texts: Record<string, string> = { "L/a.zyxdl": "export x\nx is shape():\n  r is rect()\n" };
    const libs = await readLibraries(
      [{ name: "a", path: "L/a.zyxdl" }, { name: "gone", path: "L/gone.zyxdl" }, { name: "bad", path: "L/bad.zyxdl" }],
      (p) => (p === "L/bad.zyxdl" ? Promise.reject(new Error("locked")) : Promise.resolve(texts[p] ?? null)),
    );
    expect(libs).toEqual([{ name: "a", text: texts["L/a.zyxdl"] }]);
  });

  it("gives the Shapes list what it needs: a library that imports another one from the folder", async () => {
    const texts: Record<string, string> = {
      "L/base.zyxdl": "export box\nbox is shape():\n  r is rect(width=40, height=20, fill=teal)\n",
      "L/team/cards.zyxdl": "import box from base\nexport card\n## @section Cards\ncard is shape():\n  a is box()\n",
    };
    const libs = await readLibraries(libraryFiles(folder("L", ["base.zyxdl", "team/cards.zyxdl"])), (p) => Promise.resolve(texts[p] ?? null));
    const shapes = new ShapeLibraries();
    shapes.set(libs);
    const cards = shapes.shapes("team.cards")!;
    expect(cards.problems).toEqual([]);
    expect(cards.sections[0].section).toBe("Cards");
    expect(cards.sections[0].shapes[0].svg).toContain("teal");
  });
});
