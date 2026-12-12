import type * as THREE from 'three';
import { brushPath, type Pt } from './ammo';
import type { Point } from './gestures';
import { t } from './i18n';
import { inkWidthAt } from './ink';
import { hasKeyboard } from './keys';
import { LETTERS, glyphOf, matchesLetter } from './letterShapes';
import { Popover } from './popover';

const NEXT_AFTER = 1.1; // s the "well done" bubble stays before the next letter
const ALL_AFTER = 2.8; // s the "all done" bubble stays after the 9, before starting over at the A
const PACE = 0.032; // s the hand takes per box unit of the letter
const HOLD = 0.8; // s the traced ink stays before it fades
const REST = 2.6; // s with only the guide on the ground before the hand writes it again
const FORGET = 8; // s without a new stroke before a half-written letter is wiped
const EXTRA_STROKES = 4; // strokes over the letter's own before the try is wiped
const EXTRA_INK = 3.5; // times the letter's length in ink before the try is wiped
const BOX = 200; // px of the letter's 48-unit box with a mouse
const touch = () => matchMedia('(pointer: coarse)').matches;
/** Bigger on a touch screen, like training's guides: easier to follow with a finger. */
const boxSize = () => (touch() ? Math.round(Math.max(150, Math.min(260, innerWidth * 0.6, innerHeight * 0.32))) : BOX);

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) & 0xffff) / 0xffff;
}

/** What the letter practice needs from the game. */
export interface LettersHost {
  /** The letter practice (training, kids' version) is on. */
  active(): boolean;
  /** Something (the book, a card) is in front of the meadow. */
  covered(): boolean;
  /** Screen pixels of a world point, `lift` world units above it. */
  toScreen(p: THREE.Vector3, lift: number): { x: number; y: number };
  hero(): THREE.Vector3;
  /** Where the alchemist started (below the scarecrow), which the guide stays around. */
  home(): THREE.Vector3;
  dummy(): THREE.Vector3 | null;
  /** Shows or hides the scarecrow's "Hit me!" (the bubbles speak instead). */
  hitMe(on: boolean): void;
  /** A stroke is being drawn right now. */
  drawing(): boolean;
  /** The strokes written so far leave the screen: glowing when they made the letter, greyed when the try is wiped. */
  wipe(good: boolean): void;
  /** The letter in hand is dropped without being thrown (another letter was picked on the sheet). */
  drop(): void;
}

/**
 * The kids' practice: training's meadow and scarecrow, but what lies on the ground to trace is a letter, from A to Z
 * and then 1 to 9. Each stroke stays on screen until the letter is whole (in any order, over the guide or anywhere);
 * then it is in hand, thrown at the scarecrow with a tap, and the next one comes. A sheet at the bottom right shows
 * them all, ticked as they are thrown; tapping one there jumps to it.
 */
export class Letters {
  private index = 0;
  private on = false;
  private folded = false;
  /** The strokes of the letter being written, in screen pixels. */
  private strokes: Point[][] = [];
  /** Seconds since the last stroke ended. */
  private idle = 0;
  /** The finished letter waiting in hand. */
  private inHand: string | null = null;
  /** The letter last thrown: what pops out of the scarecrow when it lands. */
  private last = '';
  private praise = 0;
  private praiseAll = false;
  private readonly done = new Set<string>();
  private time = 0;
  private at: { x: number; y: number } | null = null;
  private size = BOX;
  private shown = '';

  private readonly root = document.createElement('div');
  private readonly guide = document.createElement('div');
  private readonly card = document.createElement('div');
  private readonly bubbleText = document.createElement('span');
  private readonly pop = new Popover(this.bubbleText);
  private readonly bubble = this.pop.el;
  private bubbleKey = '';
  private readonly boxes = document.createElement('ol');

  constructor(private readonly host: LettersHost) {
    this.root.id = 'letters';
    this.root.hidden = true;
    this.guide.className = 'guide';
    this.card.className = 'tip';
    this.bubble.classList.add('say');
    const title = document.createElement('b');
    title.textContent = t.letters.title;
    this.boxes.className = 'boxes';
    for (const c of LETTERS) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.setAttribute('aria-label', t.letters.draw(c));
      b.addEventListener('click', () => this.jump(c));
      for (const type of ['pointerdown', 'pointerup']) b.addEventListener(type, (e) => e.stopPropagation());
      li.dataset.id = c;
      li.append(b);
      this.boxes.append(li);
    }
    const fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'fold';
    fold.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    const label = () => {
      const text = this.folded ? t.letters.unfold : t.guides.fold;
      fold.setAttribute('aria-label', text);
      fold.title = text;
      fold.setAttribute('aria-expanded', String(!this.folded));
    };
    fold.addEventListener('click', () => {
      this.folded = !this.folded;
      this.card.classList.toggle('folded', this.folded);
      label();
    });
    label();
    const top = document.createElement('div');
    top.className = 'top';
    top.append(title, fold);
    this.card.append(top, this.boxes);
    this.root.append(this.guide, this.bubble, this.card);
    document.body.append(this.root);
  }

  /** The practice is on: strokes are letters, not alchemy. */
  get active() {
    return this.on;
  }

  /** The letter to write now. */
  get letter() {
    return LETTERS[this.index];
  }

  /** The finished letter in hand, waiting to be thrown. */
  get held() {
    return this.inHand;
  }

  /** The letter thrown last (what a hit pops out of the scarecrow). */
  get thrown() {
    return this.last;
  }

  /** Part of a letter is on screen, waiting for its other strokes. */
  get writing() {
    return this.strokes.length > 0;
  }

  /**
   * A stroke was finished. 'more': kept on screen, the letter is not whole yet. 'done': the letter is in hand.
   * 'wiped': too much ink that is no letter, the try starts over. 'ignored': a letter is already in hand.
   */
  stroke(points: Point[]): 'more' | 'done' | 'wiped' | 'ignored' {
    if (!this.on || this.inHand || this.praise > 0) return 'ignored';
    this.strokes.push(points);
    this.idle = 0;
    const guide = this.at ? { x: this.at.x, y: this.at.y, size: this.size } : undefined;
    if (matchesLetter(this.letter, this.strokes, guide)) {
      this.strokes = [];
      this.inHand = this.letter;
      return 'done';
    }
    const g = glyphOf(this.letter);
    let ink = 0;
    for (const s of this.strokes) for (let i = 1; i < s.length; i++) ink += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
    if (this.strokes.length > g.strokes.length + EXTRA_STROKES || ink > g.length * (this.size / 48) * EXTRA_INK) {
      this.strokes = [];
      return 'wiped';
    }
    return 'more';
  }

  /** The letter in hand was thrown at the scarecrow. */
  cast() {
    if (!this.inHand) return;
    this.last = this.inHand;
    this.done.add(this.inHand);
    this.inHand = null;
    this.praiseAll = this.done.size === LETTERS.length;
    this.praise = this.praiseAll ? ALL_AFTER : NEXT_AFTER;
    this.paint();
  }

  /** Straight to a letter picked on the sheet. */
  private jump(c: string) {
    if (this.inHand) this.host.drop();
    if (this.strokes.length) this.host.wipe(false);
    this.inHand = null;
    this.strokes = [];
    this.praise = 0;
    this.index = LETTERS.indexOf(c);
    this.time = 0;
    this.paint();
  }

  private restart() {
    this.index = 0;
    this.strokes = [];
    this.inHand = null;
    this.praise = 0;
    this.time = 0;
    this.done.clear();
    this.paint();
  }

  private paint() {
    for (const li of this.boxes.children as HTMLCollectionOf<HTMLElement>) {
      li.classList.toggle('tick', this.done.has(li.dataset.id!));
      li.classList.toggle('now', li.dataset.id === this.letter && this.praise <= 0);
    }
  }

  update(dt: number) {
    const active = this.host.active();
    if (active !== this.on) {
      if (active) this.restart();
      else if (this.strokes.length) this.host.wipe(false);
      this.strokes = [];
      this.on = active;
    }
    if (this.on) this.host.hitMe(false);
    this.root.hidden = !this.on || this.host.covered();
    if (this.root.hidden) return;
    const hero = this.host.toScreen(this.host.hero(), 1.9);

    if (this.praise > 0) {
      this.praise -= dt;
      this.say(this.praiseAll ? t.letters.allDone : t.letters.good, hero, dt);
      this.place(null, dt);
      if (this.praise <= 0) {
        if (this.praiseAll) this.restart();
        else {
          this.index = (this.index + 1) % LETTERS.length;
          this.time = 0;
          this.paint();
        }
      }
      return;
    }
    if (this.inHand) {
      const d = this.host.dummy();
      this.say(t.letters.cast(this.inHand, hasKeyboard()), d ? this.host.toScreen(d, 1.25) : hero, dt);
      this.place(null, dt);
      return;
    }
    // A half-written letter left alone is wiped, so old strokes never stand in the way of a new try.
    if (this.strokes.length && !this.host.drawing()) {
      this.idle += dt;
      if (this.idle > FORGET) {
        this.strokes = [];
        this.host.wipe(false);
      }
    }
    this.size = boxSize();
    const at = this.centred(dt);
    this.place(at, dt);
    this.say(t.letters.draw(this.letter), { x: at.x - this.size * 0.42, y: at.y - this.size / 2 + 8 }, dt, at.y + this.size / 2 - 8);
  }

  /** Centred across the screen around where the alchemist started, clear of the HUD, the stick and the sheet. */
  private centred(dt: number) {
    const half = this.size / 2;
    const top = 96 + half;
    const bottom = innerHeight - (touch() ? 170 : 120) - half;
    const home = this.host.toScreen(this.host.home(), 0.35);
    const spot = { x: innerWidth / 2, y: Math.max(top, Math.min(bottom, home.y)) };
    const k = this.at ? 1 - Math.exp(-dt * 6) : 1;
    const at = (this.at ??= { ...spot });
    at.x += (spot.x - at.x) * k;
    at.y += (spot.y - at.y) * k;
    return at;
  }

  /** Draws the letter's guide centred at `at` (or hides it): every stroke dashed and numbered, a hand writing it now and then. */
  private place(at: { x: number; y: number } | null, dt: number) {
    if (at === null) {
      if (this.guide.innerHTML) this.guide.innerHTML = '';
      this.shown = '';
      return;
    }
    const size = this.size;
    this.guide.style.width = this.guide.style.height = `${size}px`;
    this.guide.style.transform = `translate(${(at.x - size / 2).toFixed(1)}px, ${(at.y - size / 2).toFixed(1)}px)`;
    const g = glyphOf(this.letter);
    if (this.shown !== this.letter) {
      this.shown = this.letter;
      this.time = 0;
    }
    const draw = Math.max(1.4, Math.min(4.5, g.length * PACE));
    // The hand rests while the child writes: only the guide stays.
    const busy = this.host.drawing() || this.strokes.length > 0;
    this.time = busy ? draw + HOLD : (this.time + dt) % (draw + HOLD + REST);
    const tt = Math.min(1, this.time / draw);
    const fade = this.time > draw ? Math.max(0, 1 - (this.time - draw) / HOLD) : 1;
    const f = (v: number) => v.toFixed(1);
    const many = g.strokes.length > 1;
    let svg = '';
    for (const s of g.strokes) svg += `<path class="path" d="${s.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('')}"/>`;
    g.strokes.forEach((s, n) => {
      // A little arrowhead a short way along shows which way the stroke goes.
      const i = Math.min(s.length - 1, Math.max(4, Math.round(s.length * 0.14)));
      const ahead = s[i];
      const back = s[Math.max(0, i - 3)];
      const dir = Math.atan2(ahead[1] - back[1], ahead[0] - back[0]);
      const head = [dir + 2.6, dir - 2.6].map((a) => `${f(ahead[0] + Math.cos(a) * 2.4)} ${f(ahead[1] + Math.sin(a) * 2.4)}`);
      svg += `<path class="head" d="M${head[0]}L${f(ahead[0])} ${f(ahead[1])}L${head[1]}"/>`;
      const [sx, sy] = s[0];
      // Strokes that start at the same spot (the A's two legs) keep their numbers side by side.
      const twin = g.strokes.slice(0, n).filter((o) => Math.hypot(o[0][0] - sx, o[0][1] - sy) < 4).length;
      const nx = sx + twin * 5.6;
      svg += many
        ? `<circle class="start" cx="${f(nx)}" cy="${f(sy)}" r="2.7"/><text class="num" x="${f(nx)}" y="${f(sy + 1.25)}">${n + 1}</text>`
        : `<circle class="start" cx="${f(sx)}" cy="${f(sy)}" r="2.2"/>`;
    });
    if (!busy && fade > 0) {
      // The hand writes the strokes one after another, each taking its share of the time.
      let before = 0;
      let ink = '';
      for (const s of g.strokes) {
        const share = (s.length - 1) / g.strokes.reduce((sum, o) => sum + o.length - 1, 0);
        const local = Math.min(1, Math.max(0, (tt - before) / share));
        before += share;
        if (local <= 0) break;
        const eased = local < 0.5 ? 2 * local * local : 1 - (-2 * local + 2) ** 2 / 2;
        const drawn = s.slice(0, Math.max(2, Math.round(s.length * eased))) as Pt[];
        ink += `<path class="stroke" d="${brushPath(drawn, inkWidthAt(1) / (size / 48), seeded(7), []).ink}"/>`;
        if (local < 1) {
          const [fx, fy] = drawn[drawn.length - 1];
          ink += `<circle class="finger" cx="${f(fx)}" cy="${f(fy)}" r="3.2"/>`;
        }
      }
      svg += `<g style="opacity:${fade.toFixed(2)}">${ink}</g>`;
    }
    this.guide.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${svg}</svg>`;
  }

  private say(text: string, at: { x: number; y: number }, dt: number, under = at.y) {
    this.bubble.hidden = false;
    if (this.bubbleKey !== text) {
      this.bubbleKey = text;
      this.bubbleText.textContent = text;
      this.pop.snap();
    }
    this.pop.place({ x: at.x, y: at.y, r: 0, side: 'above', below: under }, dt);
  }
}
