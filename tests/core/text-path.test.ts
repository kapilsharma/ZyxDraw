// Text along a path (issue #51): `text("...", along=curve, start=50%)` becomes SVG `<textPath>`.
import { describe, expect, it } from "vitest";
import { applyEdits, compile, moveShape } from "../../src/core";
import { formatPath, parsePath, reversePath } from "../../src/core/geometry";

const CANVAS = "canvas(width=400, height=200)\n";
const CURVE = 'curve is path(d="M 0 80 C 60 0 140 0 200 80", fill=none, stroke=gray, x=20, y=20)\n';

const problems = (src: string) => compile(src).diagnostics.map((d) => `${d.code} ${d.message}`);

describe("text along a path", () => {
  it("writes a copy of the path in the defs and a textPath that points at it", () => {
    const r = compile(CANVAS + CURVE + 'label is text("Along", along=curve, start=50%, align=middle)');
    expect(r.diagnostics).toEqual([]);
    expect(r.svg).toContain('<path id="along-curve-1" d="M 20 100 C 80 20 160 20 220 100" />');
    expect(r.svg).toContain('<text text-anchor="middle"><textPath href="#along-curve-1" startOffset="50%">Along</textPath></text>');
    // The text sits on the path: no hanging baseline, no x / y.
    expect(r.svg).not.toMatch(/<text [^>]*dominant-baseline[^>]*><textPath/);
  });

  it("takes `start` in pixels, and `start-offset` as another name", () => {
    expect(compile(CANVAS + CURVE + 'text("A", along=curve, start=30)').svg).toContain('startOffset="30"');
    expect(compile(CANVAS + CURVE + 'text("A", along=curve, start-offset=10%)').svg).toContain('startOffset="10%"');
    expect(compile(CANVAS + CURVE + 'text("A", along=curve)').svg).toContain('<textPath href="#along-curve-1">A</textPath>');
  });

  it("gives the text its path's box", () => {
    const r = compile(CANVAS + CURVE + 'label is text("Along", along=curve)');
    const path = [...r.scene.placed.values()][0].box;
    const text = [...r.scene.placed.values()][1].box;
    expect(text).toEqual(path);
  });

  it("follows a hidden path in another group, in the text's own coordinates", () => {
    const src = CANVAS + 'g is group(x=200, y=100):\n  arc is path(d="M 0 60 A 80 60 0 0 1 160 60", display=none)\nh is group(x=50, y=10):\n  t is text("Hi", along=g.arc)';
    const r = compile(src);
    expect(r.diagnostics).toEqual([]);
    expect(r.svg).toContain('<path id="along-arc-1" d="M 150 150 A 80 60 0 0 1 310 150" />');
    expect(r.svg).toContain('<textPath href="#along-arc-1">Hi</textPath>');
  });

  it("follows a path written as steps", () => {
    const src = CANVAS + "p is path(fill=none, stroke=black):\n  start(0, 0)\n  line(100, 0)\n" + 'text("Flat", along=p)';
    const r = compile(src);
    expect(r.diagnostics).toEqual([]);
    expect(r.svg).toMatch(/<path id="along-p-1" d="M 0 0 L 100 0" \/>/);
  });

  it("turns with the path's rotate", () => {
    const r = compile(CANVAS + 'p is path(d="M 0 0 L 100 0", rotate=90)\ntext("T", along=p)');
    expect(r.svg).toMatch(/<path id="along-p-1" d="M 0 0 L 100 0" transform="rotate\(90[ ,]50[ ,]0\)" \/>/);
  });

  it("with `reverse=yes`, runs along the path the other way round", () => {
    const r = compile(CANVAS + CURVE + 'text("A", along=curve, reverse=yes)');
    expect(r.diagnostics).toEqual([]);
    expect(r.svg).toContain('<path id="along-curve-1" d="M 220 100 C 160 20 80 20 20 100" />');
    // The drawn path itself is not changed.
    expect(r.svg).toContain('<path d="M 20 100 C 80 20 160 20 220 100" fill="none" stroke="gray" />');
    expect(compile(CANVAS + CURVE + 'text("A", along=curve, reverse=no)').svg).toContain('d="M 20 100 C 80 20 160 20 220 100" />');
  });

  it("gives each text its own copy", () => {
    const r = compile(CANVAS + CURVE + 'text("A", along=curve)\ntext("B", along=curve, start=50%)');
    expect(r.svg).toContain('href="#along-curve-1"');
    expect(r.svg).toContain('href="#along-curve-2"');
  });
});

describe("text along a path: problems", () => {
  it("needs a path", () => {
    expect(problems(CANVAS + 'box is rect(width=10, height=10)\ntext("A", along=box)')).toEqual(["ZYX106 `along` needs a path: `box` is a rect"]);
    expect(problems(CANVAS + 'l is line(x1=0, y1=0, x2=10, y2=0)\ntext("A", along=l)')).toEqual(["ZYX106 `along` needs a path: `l` is a line"]);
    expect(problems(CANVAS + 'text("A", along=nope)')).toEqual(["ZYX201 Unknown shape `nope`"]);
  });

  it("reports position attributes, which have no effect", () => {
    const p = problems(CANVAS + CURVE + 'text("A", along=curve, x=10)');
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/^ZYX115 `x` has no effect: the text follows its path/);
  });

  it("reports `start` or `reverse` without `along`", () => {
    expect(problems(CANVAS + 'text("A", start=10)')[0]).toMatch(/^ZYX115 `start` is where the text starts on its path/);
    expect(problems(CANVAS + 'text("A", reverse=yes)')[0]).toMatch(/^ZYX115 `reverse` turns the text round/);
    expect(problems(CANVAS + CURVE + 'text("A", along=curve, reverse=maybe)')[0]).toMatch(/^ZYX106/);
  });

  it("is one line", () => {
    const r = compile(CANVAS + CURVE + 'text("A\\nB", along=curve)');
    expect(r.diagnostics.map((d) => d.code)).toEqual(["ZYX106"]);
    expect(r.svg).toContain(">A B</textPath>");
  });
});

describe("reversePath", () => {
  const rev = (d: string) => {
    const p = parsePath(d);
    if (!p.ok) throw new Error(p.error);
    return formatPath(reversePath(p.value), String);
  };

  it("reverses lines, curves and arcs (the arc's sweep flips)", () => {
    expect(rev("M 0 0 L 10 0 H 20 V 10")).toBe("M 20 10 L 20 0 L 10 0 L 0 0");
    expect(rev("M 0 0 C 1 2 3 4 5 6 Q 7 8 9 10")).toBe("M 9 10 Q 7 8 5 6 C 3 4 1 2 0 0");
    expect(rev("M 0 0 A 5 5 0 0 1 10 0")).toBe("M 10 0 A 5 5 0 0 0 0 0");
  });

  it("writes out the mirrored handles of S and T, and reads lower case", () => {
    expect(rev("M 0 0 C 0 10 10 10 10 0 S 20 -10 20 0")).toBe("M 20 0 C 20 -10 10 -10 10 0 C 10 10 0 10 0 0");
    expect(rev("M 0 0 Q 5 10 10 0 T 20 0")).toBe("M 20 0 Q 15 -10 10 0 Q 5 10 0 0");
    expect(rev("m 0 0 l 10 0 l 0 10")).toBe("M 10 10 L 10 0 L 0 0");
  });

  it("keeps a closed part closed, from the same start", () => {
    expect(rev("M 0 0 L 10 0 L 10 10 Z")).toBe("M 0 0 L 10 10 L 10 0 L 0 0 Z");
  });
});

describe("text along a path: editing", () => {
  it("is not dragged: it moves with its path", () => {
    const source = CANVAS + CURVE + 'label is text("A", along=curve)';
    const { scene } = compile(source);
    const result = moveShape({ source, scene }, "label", 100, 100);
    expect(result.edits).toEqual([]);
    expect(result.notices[0]).toMatch(/moves with its path/);
    expect(applyEdits(source, result.edits)).toBe(source);
  });

  it("follows the path when the path moves", () => {
    const source = CANVAS + CURVE + 'label is text("A", along=curve)';
    const { scene } = compile(source);
    const moved = applyEdits(source, moveShape({ source, scene }, "curve", 60, 40, { defaultUnit: "pixel" }).edits);
    expect(compile(moved).svg).toContain('<path id="along-curve-1" d="M 60 120 C 120 40 200 40 260 120" />');
  });
});
