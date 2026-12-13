import { describe, expect, it } from 'vitest';
import type { Point } from '../src/gestures';
import { LETTERS, glyphOf, strokesAfter } from '../src/letterShapes';
import { rng } from './strokes';

const GUIDE = { x: 300, y: 400, size: 200 };

/** One stroke of the glyph written over the guide by a wobbly hand: jittered and drifting a little off the line. */
function write(char: string, stroke: number, r: () => number, jitter = 0, reverse = false): Point[] {
  const k = GUIDE.size / 48;
  const drift = { x: (r() - 0.5) * jitter * 2, y: (r() - 0.5) * jitter * 2 };
  const pts = glyphOf(char)
    .strokes[stroke].filter((_, i) => i % 3 === 0)
    .map((p) => ({
      x: GUIDE.x + (p[0] - 24) * k + drift.x + (r() - 0.5) * jitter,
      y: GUIDE.y + (p[1] - 24) * k + drift.y + (r() - 0.5) * jitter,
    }));
  return reverse ? pts.reverse() : pts;
}

describe('letter practice', () => {
  it('goes from A to Z and then from 1 to 9', () => {
    expect(LETTERS.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789');
    for (const c of LETTERS) expect(glyphOf(c).strokes.length).toBeGreaterThan(0);
  });

  it('reads every stroke of every letter, one after another, from a wobbly hand', () => {
    const r = rng(7);
    for (const c of LETTERS) {
      const n = glyphOf(c).strokes.length;
      for (let i = 0; i < 20; i++) {
        for (let done = 0; done < n; done++) {
          expect(strokesAfter(c, done, write(c, done, r, 16), GUIDE), `${c} stroke ${done + 1}`).toBe(done + 1);
        }
      }
    }
  });

  it('does not mind which way the stroke is drawn', () => {
    const r = rng(3);
    for (const c of ['A', 'E', 'O', 'S', '4']) expect(strokesAfter(c, 0, write(c, 0, r, 6, true), GUIDE), c).toBe(1);
  });

  it('asks for the strokes in order: a later stroke drawn first is not it', () => {
    const r = rng(5);
    for (const c of LETTERS) {
      const n = glyphOf(c).strokes.length;
      for (let later = 1; later < n; later++) {
        expect(strokesAfter(c, 0, write(c, later, r, 6), GUIDE), `${c}: stroke ${later + 1} first`).toBe(0);
      }
    }
  });

  it('takes two strokes written without lifting the hand', () => {
    const r = rng(9);
    const legs = [...write('A', 0, r, 4, true), ...write('A', 1, r, 4)];
    expect(strokesAfter('A', 0, legs, GUIDE)).toBe(2);
  });

  it('refuses half a stroke, a stroke somewhere else and a scribble', () => {
    const r = rng(13);
    for (const c of LETTERS) {
      const whole = write(c, 0, r, 4);
      expect(strokesAfter(c, 0, whole.slice(0, Math.floor(whole.length * 0.5)), GUIDE), `${c} half`).toBe(0);
      expect(strokesAfter(c, 0, whole.map((p) => ({ x: p.x + 90, y: p.y + 60 })), GUIDE), `${c} moved`).toBe(0);
      const scribble = Array.from({ length: 300 }, () => ({ x: 200 + r() * 200, y: 300 + r() * 200 }));
      expect(strokesAfter(c, 0, scribble, GUIDE), `${c} scribble`).toBe(0);
    }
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
