// The kids' letter practice: how each capital letter and digit is written, and whether a drawing reads as one.
// Pure geometry (no DOM), so it can be tested.

import type { Point } from './gestures';
import { HIRAGANA, KANA_STROKES, KATAKANA } from './kanaShapes';
import { KANJI_INFO } from './kanji';
import { KANJI, KANJI_STROKES } from './kanjiShapes';

export type Pt = [number, number];

/** A to Z, then 1 to 9: the order they are practised in. */
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789'];
export const isDigit = (c: string) => c >= '0' && c <= '9';

/** What the practice can teach: the alphabet (with the digits), one of the two Japanese syllabaries, or the first kanji. */
export type Script = 'abc' | 'hiragana' | 'katakana' | 'kanji';
export const SCRIPT_IDS: Script[] = ['abc', 'hiragana', 'katakana', 'kanji'];
/**
 * Each script's characters, in the order they are practised: the kana in gojūon order (a i u e o, ka ki…), the kanji
 * (the 80 of the first school year) from the fewest strokes to the most.
 */
export const SCRIPTS: Record<Script, string[]> = { abc: LETTERS, hiragana: HIRAGANA, katakana: KATAKANA, kanji: KANJI };

const ROMAJI = 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ');
/** How a kana or a kanji is read, in Latin letters ("shi", "yama"); empty for a letter or a digit. */
export function romajiOf(char: string): string {
  const kanji = KANJI_INFO[char];
  if (kanji) return kanji[1].toLowerCase();
  const i = HIRAGANA.indexOf(char);
  return ROMAJI[i >= 0 ? i : KATAKANA.indexOf(char)] ?? '';
}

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
  /** For each stroke, the parts a drawing of it must show (one, or several like a B's two bowls). */
  parts: Pt[][][];
  /** Length of all the strokes, in box units. */
  length: number;
}

const cache = new Map<string, Glyph>();

export function glyphOf(char: string): Glyph {
  let g = cache.get(char);
  if (g) return g;
  const strokes: Pt[][] = [];
  const parts: Pt[][][] = [];
  // A kana's or a kanji's strokes come as plain lines (src/kanaShapes.ts, src/kanjiShapes.ts), one part each.
  for (const stroke of GLYPHS[char] ?? KANA_STROKES[char] ?? KANJI_STROKES[char]) {
    const pieces: Piece[][] = [[]];
    for (const p of stroke) {
      if (p === '|') pieces.push([]);
      else pieces[pieces.length - 1].push(p);
    }
    const sampled = pieces.map(sample);
    parts.push(sampled);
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

// How close is close enough, in box units (a capital is 34 tall). Generous: these are a child's strokes, traced
// over the guide with a finger.
const NEAR = 7; // a point of the stroke counts as drawn when ink passes this close, running the same way
const NEAR_MANY = 4; // and this close when one stroke of ink is taken for several strokes: a kanji's next bar lies nearer than NEAR
const ON = 8.5; // ink counts as part of the stroke when it lies this close to it
const COVER = 0.8; // share of the stroke that must be drawn
const PART = 0.65; // and of each of its parts, so a B needs both bowls and an R its leg
const PART_MANY = 0.9; // of each part, when one stroke of ink is taken for several strokes of the letter
const CLEAN = 0.75; // share of the ink that must lie on the stroke (the rest is scribble)
const SHORT = 0.7; // the ink is at least this share of the strokes' length
const SHORT_MANY = 0.88; // or nearly all of it, when one stroke of ink is taken for several strokes
const LONG = 1.7; // and at most this many times it
const OVER = 10; // units of ink a stroke may run past its guide whatever its size: an A's bar or a kana's dot drawn bigger is still that stroke
const SMALL = 0.25; // a stroke under this share of several taken together is too small to be taken with them
const SPAN = 2; // samples either side a line's direction is taken over
const ALONG = 0.6; // cosine of how far ink may turn away from the line and still count as following it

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

const glyphDots = new Map<Glyph, Dot[][][]>();

/** Whether ink in the glyph's box reads as these strokes' parts: all of them drawn, little else. */
function reads(parts: Dot[][], ink: Dot[], part = PART, over = 0, close = NEAR): boolean {
  if (ink.length < 2) return false;
  let total = 0;
  let covered = 0;
  for (const one of parts) {
    const hits = one.filter((p) => near(p, ink, close)).length;
    if (hits < one.length * part) return false;
    total += one.length;
    covered += hits;
  }
  if (covered < total * COVER) return false;
  const all = parts.flat();
  // What matters is that the stroke is there and runs the right way: `over` dots of ink may run past its ends.
  return ink.filter((p) => near(p, all, ON)).length >= (ink.length - over) * CLEAN;
}

/** Where the letter's guide lies on screen: the centre and side of its 48-unit box. */
export interface GuideBox {
  x: number;
  y: number;
  size: number;
}

/**
 * The letter is written stroke by stroke over its guide. Given that the first `done` strokes of `char` are written,
 * returns how many are once `drawn` (screen pixels) is added: `done` itself when the ink is not the next stroke.
 * Usually one more; a hand that does not lift (an A's two legs in one go) can make several at once. Which way the
 * stroke was drawn does not matter.
 */
export function strokesAfter(char: string, done: number, drawn: Point[], guide: GuideBox): number {
  const g = glyphOf(char);
  if (drawn.length < 2 || done >= g.strokes.length) return done;
  let parts = glyphDots.get(g);
  if (!parts) glyphDots.set(g, (parts = g.parts.map((stroke) => stroke.map((p) => dots([p])))));
  const k = 48 / guide.size;
  const ink = dots([drawn.map((p): Pt => [(p.x - guide.x) * k + 24, (p.y - guide.y) * k + 24])]);
  // About as much ink as the strokes are long: a leg of the A is not also its bar, and a scribble is no stroke.
  const length = (ink.length - 1) * 1.5;
  for (let end = g.strokes.length; end > done; end--) {
    const want = g.strokes.slice(done, end).reduce((sum, st) => sum + lengthOf(st), 0);
    if (length < want * (end - done > 1 ? SHORT_MANY : SHORT) || length > want * LONG + OVER) continue;
    // A short stroke (a Q's tail, an A's bar) is never taken along with a long one: too easy to cover by chance.
    if (end - done > 1 && g.strokes.slice(done, end).some((st) => lengthOf(st) < want * SMALL)) continue;
    // Several strokes in one go must each be plainly there.
    const many = end - done > 1;
    if (reads(parts.slice(done, end).flat(), ink, many ? PART_MANY : PART, OVER / 1.5, many ? NEAR_MANY : NEAR)) return end;
  }
  return done;
}
