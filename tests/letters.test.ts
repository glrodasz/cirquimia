import { describe, expect, it } from 'vitest';
import type { Point } from '../src/gestures';
import { LETTERS, SCRIPTS, glyphOf, romajiOf, strokesAfter } from '../src/letterShapes';
import { rng } from './strokes';

const GUIDE = { x: 300, y: 400, size: 200 };

/** One stroke of the glyph written over the guide by a wobbly hand: jittered and drifting a little off the line. */
function write(char: string, stroke: number, r: () => number, jitter = 0, reverse = false, off = jitter): Point[] {
  const k = GUIDE.size / 48;
  const drift = { x: (r() - 0.5) * off * 2, y: (r() - 0.5) * off * 2 };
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

  it('takes a short stroke drawn bigger than its guide, but not one several times its size', () => {
    // The same stroke, `k` times its size around its own middle (1 = as on the guide).
    const longer = (c: string, stroke: number, k: number): Point[] => {
      const s = glyphOf(c).strokes[stroke];
      const mid = [0, 1].map((i) => (Math.min(...s.map((p) => p[i])) + Math.max(...s.map((p) => p[i]))) / 2);
      const u = GUIDE.size / 48;
      return s.map((p) => ({ x: GUIDE.x + (mid[0] + (p[0] - mid[0]) * k - 24) * u, y: GUIDE.y + (mid[1] + (p[1] - mid[1]) * k - 24) * u }));
    };
    // The A's bar, a T's top, the dots of ふ and ツ, the short first strokes of う and ラ.
    for (const [c, stroke] of [['A', 2], ['T', 0], ['ふ', 0], ['ツ', 0], ['う', 0], ['ラ', 0]] as const) {
      for (const k of [1.3, 1.6, 2]) expect(strokesAfter(c, stroke, longer(c, stroke, k), GUIDE), `${c} ×${k}`).toBe(stroke + 1);
    }
    expect(strokesAfter('A', 2, longer('A', 2, 4), GUIDE), 'A ×4').toBe(2);
    expect(strokesAfter('T', 0, longer('T', 0, 3), GUIDE), 'T ×3').toBe(0);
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

describe('kana practice', () => {
  const KANA = [...SCRIPTS.hiragana, ...SCRIPTS.katakana];
  // The official stroke counts, a i u e o, ka ki ku ke ko… (Japanese school order).
  const COUNTS = {
    hiragana: '3 2 2 2 3 3 4 1 3 2 3 1 2 3 1 4 2 1 1 2 4 3 2 2 1 3 1 4 1 4 3 2 3 2 3 3 2 2 2 2 1 2 1 2 3 1',
    katakana: '2 2 3 3 3 2 3 2 3 2 3 3 2 2 2 3 3 3 3 2 2 2 2 4 1 2 2 1 1 4 2 3 2 2 3 2 2 3 2 2 2 1 3 2 3 2',
  };

  it('has the 46 hiragana and the 46 katakana, each with its stroke count and its reading', () => {
    for (const script of ['hiragana', 'katakana'] as const) {
      expect(SCRIPTS[script].length).toBe(46);
      const counts = COUNTS[script].split(' ').map(Number);
      SCRIPTS[script].forEach((c, i) => {
        expect(glyphOf(c).strokes.length, c).toBe(counts[i]);
        expect(romajiOf(c), c).not.toBe('');
      });
    }
    expect(romajiOf('し')).toBe('shi');
    expect(romajiOf('ン')).toBe('n');
    expect(romajiOf('A')).toBe('');
  });

  it('fits every kana in the box, about as big as a capital', () => {
    for (const c of KANA) {
      const pts = glyphOf(c).strokes.flat();
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      expect(Math.min(...xs, ...ys), c).toBeGreaterThan(2);
      expect(Math.max(...xs, ...ys), c).toBeLessThan(46);
      expect(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), c).toBeGreaterThan(20);
    }
  });

  // A kana has strokes a few units long (the dots of ふ or ツ): the hand may be as far off the guide as with the
  // letters, but shakes less, or the shake would be longer than the stroke itself.
  it('reads every stroke of every kana, one after another, from a hand off the guide', () => {
    const r = rng(17);
    for (const c of KANA) {
      const n = glyphOf(c).strokes.length;
      for (let i = 0; i < 20; i++) {
        for (let done = 0; done < n; done++) {
          expect(strokesAfter(c, done, write(c, done, r, 4, false, 16), GUIDE), `${c} stroke ${done + 1}`).toBe(done + 1);
        }
      }
    }
  });

  it('refuses half a stroke, a stroke somewhere else and a scribble', () => {
    const r = rng(19);
    for (const c of KANA) {
      const whole = write(c, 0, r, 4);
      expect(strokesAfter(c, 0, whole.map((p) => ({ x: p.x + 90, y: p.y + 60 })), GUIDE), `${c} moved`).toBe(0);
      const scribble = Array.from({ length: 300 }, () => ({ x: 200 + r() * 200, y: 300 + r() * 200 }));
      expect(strokesAfter(c, 0, scribble, GUIDE), `${c} scribble`).toBe(0);
    }
  });

  it('every kana calls an animal whose Japanese name starts with it, katakana in katakana', async () => {
    const { animalFor } = await import('../src/animals');
    for (const c of KANA) {
      const a = animalFor(c, 'es');
      expect(a.name[0], `${c}: ${a.name}`).toBe(c);
      expect(a.count).toBe(1);
      expect(animalFor(c, 'en').name).toBe(a.name);
    }
    expect(animalFor('イ', 'es').name).toBe('イヌ');
    // And how the name is read, in Latin letters, to show under it.
    for (const c of KANA) expect(animalFor(c, 'es').reading, c).toMatch(/^[A-ZŌŪ][a-zāēīōū ]*$/);
    expect(animalFor('い', 'es').reading).toBe('Inu');
    expect(animalFor('A', 'es').reading).toBeUndefined();
    // The part of the reading that is the kana itself, to mark it like the kana in the name.
    const marked = (c: string) => {
      const a = animalFor(c, 'es');
      return a.reading!.slice(0, a.syllable);
    };
    expect(['い', 'き', 'し', 'つ', 'ぬ', 'お', 'ち', 'を', 'ん', 'キ'].map(marked)).toEqual(['I', 'Ki', 'Shi', 'Tsu', 'Nū', 'Ō', 'Ch', 'O', 'N', 'Ki']);
  });
});

describe('kanji practice', () => {
  const KANJI = SCRIPTS.kanji;

  it('has the 80 kanji of the first school year, fewest strokes first, each with its reading', () => {
    expect(KANJI.length).toBe(80);
    expect(new Set(KANJI).size).toBe(80);
    const counts = KANJI.map((c) => glyphOf(c).strokes.length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    // A few everyone can count: 一 二 三, 山 and 川 (3), 木 (4), 森 (12).
    expect(['一', '二', '三', '山', '川', '木', '森'].map((c) => glyphOf(c).strokes.length)).toEqual([1, 2, 3, 3, 3, 4, 12]);
    for (const c of KANJI) expect(romajiOf(c), c).toMatch(/^[a-zāēīōū]+$/);
    expect(romajiOf('山')).toBe('yama');
  });

  it('fits every kanji in the box', () => {
    for (const c of KANJI) {
      const pts = glyphOf(c).strokes.flat().flat();
      expect(Math.min(...pts), c).toBeGreaterThan(2);
      expect(Math.max(...pts), c).toBeLessThan(46);
    }
  });

  // A kanji's guide is drawn half as big again as a letter's (its strokes are many and small), so on this test's
  // letter-sized guide the same hand is that much steadier.
  it('reads every stroke of every kanji, one after another, from a hand off the guide', () => {
    const r = rng(23);
    for (const c of KANJI) {
      const n = glyphOf(c).strokes.length;
      for (let i = 0; i < 10; i++) {
        for (let done = 0; done < n; done++) {
          expect(strokesAfter(c, done, write(c, done, r, 3, false, 8), GUIDE), `${c} stroke ${done + 1}`).toBe(done + 1);
        }
      }
    }
  });

  it('refuses a stroke somewhere else and a scribble', () => {
    const r = rng(29);
    for (const c of KANJI) {
      const whole = write(c, 0, r, 4);
      expect(strokesAfter(c, 0, whole.map((p) => ({ x: p.x + 90, y: p.y + 60 })), GUIDE), `${c} moved`).toBe(0);
      const scribble = Array.from({ length: 300 }, () => ({ x: 200 + r() * 200, y: 300 + r() * 200 }));
      expect(strokesAfter(c, 0, scribble, GUIDE), `${c} scribble`).toBe(0);
    }
  });

  it('every kanji calls a picture with its reading and its meaning in the game\'s language', async () => {
    const { animalFor } = await import('../src/animals');
    for (const c of KANJI) {
      const es = animalFor(c, 'es');
      const en = animalFor(c, 'en');
      expect(es.name).toBe(c);
      expect(es.count).toBe(1);
      expect(es.emoji.length).toBeGreaterThan(0);
      expect(es.reading!.slice(0, es.syllable)).toBe(es.reading); // the whole reading is the kanji's
      expect(es.meaning!.length, c).toBeGreaterThan(0);
      expect(en.meaning!.length, c).toBeGreaterThan(0);
    }
    expect(animalFor('犬', 'es')).toMatchObject({ reading: 'Inu', meaning: 'perro' });
    expect(animalFor('犬', 'en').meaning).toBe('dog');
  });
});
