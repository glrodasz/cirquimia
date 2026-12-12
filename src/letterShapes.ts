// The kids' letter practice: how each capital letter and digit is written, and whether a drawing reads as one.
// Pure geometry (no DOM), so it can be tested.

import type { Point } from './gestures';

export type Pt = [number, number];

/** A to Z, then 1 to 9: the order they are practised in. */
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789'];
export const isDigit = (c: string) => c >= '0' && c <= '9';

const STEP = 0.7; // units between samples of a glyph

/** A piece of a stroke: a corner to go to, or an arc of an ellipse (degrees; 0 = right, 90 = down the screen). */
type Piece = Pt | { c: Pt; rx: number; ry: number; from: number; to: number };
/** A stroke is one or more parts drawn without lifting; each part must show up in the drawing ('|' starts a new one). */
type Stroke = Array<Piece | '|'>;

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Piece => ({ c: [cx, cy], rx, ry, from, to });

/**
 * Every glyph in a 48×48 box (capitals 34 tall, from y 7 to y 41), stroke by stroke the way school teaches them:
 * top to bottom, left to right, round letters anticlockwise from the top right.
 */
const GLYPHS: Record<string, Stroke[]> = {
  A: [[[24, 7], [13, 41]], [[24, 7], [35, 41]], [[17.5, 29], [30.5, 29]]],
  B: [[[14, 7], [14, 41]], [[14, 7], [24, 7], arc(24, 15.5, 8.5, 8.5, -90, 90), [14, 24], '|', [14, 24], [25, 24], arc(25, 32.5, 9.5, 8.5, -90, 90), [14, 41]]],
  C: [[arc(25, 24, 11, 17, -40, -320)]],
  D: [[[14, 7], [14, 41]], [[14, 7], [21, 7], arc(21, 24, 14, 17, -90, 90), [14, 41]]],
  E: [[[14, 7], [14, 41]], [[14, 7], [34, 7]], [[14, 24], [31, 24]], [[14, 41], [34, 41]]],
  F: [[[14, 7], [14, 41]], [[14, 7], [34, 7]], [[14, 24], [31, 24]]],
  G: [[arc(25, 24, 11, 17, -40, -360), '|', [36, 24], [26, 24]]],
  H: [[[14, 7], [14, 41]], [[34, 7], [34, 41]], [[14, 24], [34, 24]]],
  I: [[[24, 7], [24, 41]]],
  J: [[[30, 7], [30, 31], arc(22, 31, 8, 10, 0, 180)]],
  K: [[[14, 7], [14, 41]], [[33, 7], [15, 25], '|', [15, 25], [34, 41]]],
  L: [[[14, 7], [14, 41], '|', [14, 41], [34, 41]]],
  M: [[[12, 41], [12, 7], [24, 30], [36, 7], [36, 41]]],
  N: [[[14, 41], [14, 7], [34, 41], [34, 7]]],
  O: [[arc(24, 24, 12, 17, -90, -450)]],
  P: [[[14, 7], [14, 41]], [[14, 7], [24, 7], arc(24, 16, 9, 9, -90, 90), [14, 25]]],
  Q: [[arc(24, 24, 12, 17, -90, -450)], [[26, 32], [36, 43]]],
  R: [[[14, 7], [14, 41]], [[14, 7], [24, 7], arc(24, 16, 9, 9, -90, 90), [14, 25], '|', [20, 25], [34, 41]]],
  S: [[arc(24, 15.5, 9.5, 8.5, -25, -270), arc(24, 32.5, 10, 8.5, -90, 155)]],
  T: [[[12, 7], [36, 7]], [[24, 7], [24, 41]]],
  U: [[[14, 7], [14, 30], arc(24, 30, 10, 11, 180, 0), [34, 7]]],
  V: [[[13, 7], [24, 41], [35, 7]]],
  W: [[[10, 7], [17, 41], [24, 14], [31, 41], [38, 7]]],
  X: [[[14, 7], [34, 41]], [[34, 7], [14, 41]]],
  Y: [[[13, 7], [24, 24]], [[35, 7], [24, 24], [24, 41]]],
  Z: [[[14, 7], [34, 7], '|', [34, 7], [14, 41], '|', [14, 41], [34, 41]]],
  1: [[[16, 15], [25, 7], '|', [25, 7], [25, 41]]],
  2: [[arc(24, 16, 9.5, 9, 200, 395), [14, 41], '|', [14, 41], [35, 41]]],
  3: [[arc(23, 15.5, 9.5, 8.5, -150, 90), '|', arc(23, 32.5, 10.5, 8.5, -90, 150)]],
  4: [[[30, 7], [12, 30], '|', [12, 30], [36, 30]], [[30, 7], [30, 41]]],
  5: [[[16, 7], [15, 22], arc(23, 30.5, 11, 10.5, -130, 150)], [[16, 7], [33, 7]]],
  6: [[arc(33, 31, 19, 24, -95, -180), '|', arc(24, 31, 10, 10, 180, -180)]],
  7: [[[14, 7], [35, 7], '|', [35, 7], [20, 41]]],
  8: [[arc(24, 15.5, 8.5, 8.5, 90, -270), '|', arc(24, 32.5, 10, 8.5, -90, 270)]],
  9: [[arc(23, 17, 9.5, 10, 0, -360), '|', [32.5, 17], [32, 41]]],
};

function line(a: Pt, b: Pt): Pt[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
  return Array.from({ length: n + 1 }, (_, i): Pt => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
}

/** One part of a stroke as a sampled line. */
function sample(pieces: Piece[]): Pt[] {
  const out: Pt[] = [];
  const to = (p: Pt) => {
    const last = out[out.length - 1];
    if (!last) out.push(p);
    else if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-6) out.push(...line(last, p).slice(1));
  };
  for (const piece of pieces) {
    if (Array.isArray(piece)) {
      to(piece);
      continue;
    }
    const { c, rx, ry, from, to: end } = piece;
    const sweep = ((end - from) * Math.PI) / 180;
    const n = Math.max(2, Math.ceil((Math.max(rx, ry) * Math.abs(sweep)) / STEP));
    for (let i = 0; i <= n; i++) {
      const a = (from * Math.PI) / 180 + (sweep * i) / n;
      to([c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry]);
    }
  }
  return out;
}

export interface Glyph {
  /** The strokes in writing order, each a sampled line in the 48×48 box. */
  strokes: Pt[][];
  /** The parts a drawing must show (a stroke can hold several, like a B's two bowls). */
  parts: Pt[][];
  /** Length of all the strokes, in box units. */
  length: number;
}

const cache = new Map<string, Glyph>();

export function glyphOf(char: string): Glyph {
  let g = cache.get(char);
  if (g) return g;
  const strokes: Pt[][] = [];
  const parts: Pt[][] = [];
  for (const stroke of GLYPHS[char]) {
    const pieces: Piece[][] = [[]];
    for (const p of stroke) {
      if (p === '|') pieces.push([]);
      else pieces[pieces.length - 1].push(p);
    }
    const sampled = pieces.map(sample);
    parts.push(...sampled);
    // The parts join into the one line the hand follows.
    strokes.push(sampled.reduce((all, part) => (all.length ? all.concat(line(all[all.length - 1], part[0]).slice(1), part.slice(1)) : part.slice()), [] as Pt[]));
  }
  const length = strokes.reduce((sum, s) => sum + lengthOf(s), 0);
  cache.set(char, (g = { strokes, parts, length }));
  return g;
}

function lengthOf(s: Pt[]) {
  let l = 0;
  for (let i = 1; i < s.length; i++) l += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  return l;
}

/** The glyph as one SVG path in a `box`-sized square (the sketch over the alchemist's head). */
export function glyphPath(char: string, box = 48): string {
  const k = box / 48;
  return glyphOf(char)
    .strokes.map((s) => s.filter((_, i) => i % 3 === 0 || i === s.length - 1).map((p, i) => `${i ? 'L' : 'M'}${(p[0] * k).toFixed(1)} ${(p[1] * k).toFixed(1)}`).join(''))
    .join('');
}

// How close is close enough, in box units (a capital is 34 tall). Generous: these are a child's letters.
const NEAR = 4.5; // a point of the letter counts as drawn when ink passes this close
const ON = 5.5; // ink counts as part of the letter when it lies this close to it
const COVER = 0.88; // share of the whole letter that must be drawn
const PART = 0.7; // and of each of its parts, so a Q needs its tail and an R its leg
const CLEAN = 0.8; // share of the ink that must lie on the letter (the rest is scribble)
const SPAN = 2; // samples either side a line's direction is taken over
const ALONG = 0.6; // cosine of how far ink may turn away from the letter's line and still count as following it
const THIN = 0.3; // a glyph or drawing narrower than this share of its height keeps its proportions (I, 1)
const SQUASH = 1.9; // how far a drawing may be stretched one way more than the other to fit the letter

type Box = { x: number; y: number; w: number; h: number };
const boxOf = (pts: Pt[]): Box => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** A point of a line and the way the line runs through it (a unit vector; which way round does not matter). */
type Dot = { x: number; y: number; dx: number; dy: number };

/** Points every `step` units along each line, with the line's direction there taken over a few units either side. */
function dots(lines: Pt[][], step = 1.5): Dot[] {
  const out: Dot[] = [];
  for (const s of lines) {
    if (s.length < 2) continue;
    const pts: Pt[] = [s[0]];
    let left = step;
    for (let i = 1; i < s.length; i++) {
      let a = s[i - 1];
      const b = s[i];
      let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (d >= left) {
        const f = left / d;
        a = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        pts.push(a);
        d -= left;
        left = step;
      }
      left -= d;
    }
    pts.push(s[s.length - 1]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - SPAN)];
      const b = pts[Math.min(pts.length - 1, i + SPAN)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      out.push({ x: pts[i][0], y: pts[i][1], dx: (b[0] - a[0]) / len, dy: (b[1] - a[1]) / len });
    }
  }
  return out;
}

/** Some of `among` passes within `d` of `p`, running about the same way: ink that only crosses the line does not count. */
const near = (p: Dot, among: Dot[], d: number) =>
  among.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 <= d * d && Math.abs(q.dx * p.dx + q.dy * p.dy) >= ALONG);

const glyphDots = new Map<Glyph, Dot[][]>();

/** Whether ink already in the glyph's box reads as the glyph: all of it drawn, every part there, little else. */
function reads(g: Glyph, lines: Pt[][]): boolean {
  const ink = dots(lines);
  if (ink.length < 2) return false;
  let parts = glyphDots.get(g);
  if (!parts) glyphDots.set(g, (parts = g.parts.map((p) => dots([p]))));
  let total = 0;
  let covered = 0;
  for (const part of parts) {
    const hits = part.filter((p) => near(p, ink, NEAR)).length;
    if (hits < part.length * PART) return false;
    total += part.length;
    covered += hits;
  }
  if (covered < total * COVER) return false;
  const all = parts.flat();
  return ink.filter((p) => near(p, all, ON)).length >= ink.length * CLEAN;
}

/** Where the letter's guide lies on screen: the centre and side of its 48-unit box. */
export interface GuideBox {
  x: number;
  y: number;
  size: number;
}

/**
 * True when the strokes drawn so far (screen pixels) make `char`. Order, direction and how many strokes it took do
 * not matter: only the finished letter does. It may be traced over the guide (`guide`), or written anywhere at any
 * size, where the drawing is fitted to the letter's own box first.
 */
export function matchesLetter(char: string, drawn: Point[][], guide?: GuideBox): boolean {
  const g = glyphOf(char);
  const strokes = drawn.filter((s) => s.length > 1).map((s) => s.map((p): Pt => [p.x, p.y]));
  if (!strokes.length) return false;
  if (guide) {
    const k = 48 / guide.size;
    const placed = strokes.map((s) => s.map((p): Pt => [(p[0] - guide.x) * k + 24, (p[1] - guide.y) * k + 24]));
    if (reads(g, placed)) return true;
  }
  const from = boxOf(strokes.flat());
  const to = boxOf(g.parts.flat());
  if (Math.max(from.w, from.h) < 1) return false;
  let kx = to.w / Math.max(from.w, 1e-6);
  let ky = to.h / Math.max(from.h, 1e-6);
  if (to.w < to.h * THIN || from.w < from.h * THIN) kx = ky;
  else if (to.h < to.w * THIN || from.h < from.w * THIN) ky = kx;
  else {
    // Fitted to the letter's width and height on their own, within reason: a tall thin O is still an O.
    kx = Math.min(Math.max(kx, ky / SQUASH), ky * SQUASH);
    ky = Math.min(Math.max(ky, kx / SQUASH), kx * SQUASH);
  }
  const cx = from.x + from.w / 2;
  const cy = from.y + from.h / 2;
  const fitted = strokes.map((s) => s.map((p): Pt => [(p[0] - cx) * kx + to.x + to.w / 2, (p[1] - cy) * ky + to.y + to.h / 2]));
  return reads(g, fitted);
}
