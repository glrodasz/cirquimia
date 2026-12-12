import { describe, expect, it } from 'vitest';
import type { Point } from '../src/gestures';
import { LETTERS, glyphOf, matchesLetter } from '../src/letterShapes';
import { rng } from './strokes';

/** The glyph written by a wobbly hand: at `size` px, around (cx, cy), stretched and jittered. */
function write(char: string, r: () => number, o: { size?: number; cx?: number; cy?: number; jitter?: number; stretch?: number; skip?: number } = {}): Point[][] {
  const k = (o.size ?? 200) / 48;
  const jitter = o.jitter ?? 0;
  return glyphOf(char)
    .strokes.filter((_, i) => i !== o.skip)
    .map((s) => {
      // A slow drift on top of the jitter, like a hand that does not follow the line exactly.
      const drift = { x: (r() - 0.5) * jitter * 2, y: (r() - 0.5) * jitter * 2 };
      return s
        .filter((_, i) => i % 3 === 0)
        .map((p) => ({
          x: (o.cx ?? 300) + (p[0] - 24) * k * (o.stretch ?? 1) + drift.x + (r() - 0.5) * jitter,
          y: (o.cy ?? 400) + (p[1] - 24) * k + drift.y + (r() - 0.5) * jitter,
        }));
    });
}

describe('letter practice', () => {
  it('goes from A to Z and then from 1 to 9', () => {
    expect(LETTERS.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789');
    for (const c of LETTERS) expect(glyphOf(c).strokes.length).toBeGreaterThan(0);
  });

  it('reads every letter traced over its guide by a wobbly hand', () => {
    const r = rng(7);
    for (const c of LETTERS) {
      for (let i = 0; i < 20; i++) {
        const drawn = write(c, r, { jitter: 14 });
        expect(matchesLetter(c, drawn, { x: 300, y: 400, size: 200 }), c).toBe(true);
      }
    }
  });

  it('reads them written anywhere, small or big, narrow or wide', () => {
    const r = rng(11);
    for (const c of LETTERS) {
      for (const [size, stretch] of [[90, 1], [320, 1], [180, 0.7], [180, 1.35]]) {
        const drawn = write(c, r, { size, stretch, cx: 120 + r() * 400, cy: 150 + r() * 500, jitter: size * 0.04 });
        expect(matchesLetter(c, drawn, { x: 300, y: 400, size: 200 }), `${c} ${size} ${stretch}`).toBe(true);
      }
    }
  });

  it('strokes can come in any order and direction', () => {
    const r = rng(3);
    for (const c of ['A', 'E', 'H', 'K', 'X', '4', '5']) {
      const drawn = write(c, r, { jitter: 6 }).reverse().map((s) => s.slice().reverse());
      expect(matchesLetter(c, drawn, { x: 300, y: 400, size: 200 }), c).toBe(true);
    }
  });

  it('waits for the whole letter: one stroke missing is not it yet', () => {
    const r = rng(5);
    for (const c of LETTERS) {
      const n = glyphOf(c).strokes.length;
      if (n < 2) continue;
      for (let skip = 0; skip < n; skip++) {
        const drawn = write(c, r, { jitter: 6, skip });
        expect(matchesLetter(c, drawn, { x: 300, y: 400, size: 200 }), `${c} without stroke ${skip + 1}`).toBe(false);
      }
    }
  });

  it('tells apart the letters that only differ by a stroke', () => {
    const r = rng(9);
    const pairs: Array<[string, string]> = [['O', 'Q'], ['P', 'R'], ['F', 'E'], ['C', 'G'], ['I', 'T'], ['L', 'E'], ['P', 'B'], ['V', 'W'], ['3', '8'], ['1', '4'], ['I', 'L'], ['7', 'Z']];
    for (const [drawn, asked] of pairs) {
      expect(matchesLetter(asked, write(drawn, r, { jitter: 6 }), { x: 300, y: 400, size: 200 }), `${drawn} as ${asked}`).toBe(false);
    }
  });

  it('a scribble over the guide is not a letter', () => {
    const r = rng(13);
    const scribble: Point[] = Array.from({ length: 400 }, () => ({ x: 200 + r() * 200, y: 300 + r() * 200 }));
    for (const c of LETTERS) expect(matchesLetter(c, [scribble], { x: 300, y: 400, size: 200 }), c).toBe(false);
  });
});

describe('letter animals', () => {
  const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  it('every letter calls an animal that starts with it, in Spanish and in English', async () => {
    const { animalFor } = await import('../src/animals');
    for (const lang of ['es', 'en'] as const) {
      for (const c of LETTERS.slice(0, 26)) {
        const a = animalFor(c, lang);
        expect(plain(a.name)[0], `${lang} ${c}: ${a.name}`).toBe(c);
        expect(a.count).toBe(1);
        expect(a.emoji.length).toBeGreaterThan(0);
      }
    }
  });

  it('every number calls that many animals', async () => {
    const { animalFor } = await import('../src/animals');
    for (const lang of ['es', 'en'] as const) {
      for (let n = 1; n <= 9; n++) {
        const a = animalFor(String(n), lang);
        expect(a.count).toBe(n);
        expect(a.name.startsWith(`${n} `)).toBe(true);
      }
    }
  });
});
