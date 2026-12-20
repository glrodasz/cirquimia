import type * as THREE from 'three';
import { brushPath, type Pt } from './ammo';
import type { Point } from './gestures';
import { t } from './i18n';
import { inkWidthAt } from './ink';
import { SCRIPTS, SCRIPT_IDS, glyphOf, romajiOf, strokesAfter, type Script } from './letterShapes';
import { Popover } from './popover';
import { hand } from './help';

const NEXT_AFTER = 2.3; // s the "well done" bubble stays (the letter's animal is on screen) before the next letter
const ALL_AFTER = 2.8; // s the "all done" bubble stays after the 9, before starting over at the A
const PACE = 0.032; // s the hand takes per box unit of the letter
const HOLD = 0.8; // s the traced ink stays before it fades
const REST = 2.6; // s with only the guide on the ground before the hand writes it again
const LIFT = 0.45; // s the finished letter takes to rise from the ground to over the alchemist's head
const AGAIN = 0.7; // s the stroke's guide throbs after a try that was not it
const BOX = 200; // px of the letter's 48-unit box with a mouse
const touch = () => matchMedia('(pointer: coarse)').matches;
/** Bigger on a touch screen, like training's guides: easier to follow with a finger. */
const boxSize = () => (touch() ? Math.round(Math.max(150, Math.min(260, innerWidth * 0.6, innerHeight * 0.32))) : BOX);
/** A kanji has many small strokes: its guide is half as big again, as far as the screen allows. */
const kanjiSize = () => Math.round(Math.min(boxSize() * 1.5, innerWidth * 0.86, innerHeight * 0.42));

const SCRIPT_STORE = 'cirquimia.script';
/** What each script's button shows: its own first characters, so it needs no reading. */
const SCRIPT_MARK: Record<Script, string> = { abc: 'Ab', hiragana: 'あ', katakana: 'ア', kanji: '字' };

function savedScript(): Script {
  try {
    const s = localStorage.getItem(SCRIPT_STORE) as Script | null;
    return s && SCRIPT_IDS.includes(s) ? s : 'abc';
  } catch {
    return 'abc';
  }
}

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
  /** The letter in hand is dropped without being thrown (another letter was picked on the sheet). */
  drop(): void;
}

/**
 * The kids' practice: training's meadow and scarecrow, but what lies on the ground to trace is a letter, from A to Z
 * and then 1 to 9, one stroke at a time: the stroke to write now stands out (dashed, numbered, with an arrowhead, and
 * a hand writes it now and then) while the ones after it wait, faint. Written well, the child's ink gives way to the
 * perfect stroke, lit, and the next one stands out; written badly, the ink just goes and the guide throbs: try again.
 * The whole letter then leaves the ground for the alchemist's head: it is in hand, and a hand taps the scarecrow at
 * once to show where it goes. Thrown with a tap, the next one comes. A sheet at the bottom right shows them
 * all, ticked as they are thrown; tapping one there jumps to it. The sheet's top row switches what is practised: the
 * alphabet (A to Z and 1 to 9), hiragana or katakana (46 each, in gojūon order) or the 80 kanji of the first school year
 * (fewest strokes first), all with their official stroke order.
 */
export class Letters {
  private index = 0;
  private on = false;
  /** What is practised: the alphabet, hiragana or katakana (remembered between visits). */
  private script: Script = savedScript();
  private readonly title = document.createElement('b');
  private readonly tabs = document.createElement('div');
  /** The sheet starts folded to its title, so the meadow shows; the chevron opens it. */
  private folded = true;
  /** How many strokes of the letter are written (and lit). */
  private step = 0;
  /** Seconds left of the guide's throb after a try that was not the stroke. */
  private again = 0;
  /** Seconds since the letter was finished: it rises to the alchemist's head, and leaves the ground. */
  private lifted = 0;
  /** The finished letter waiting in hand. */
  private inHand: string | null = null;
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
  /**
   * "Tap here", without a word (a child learning letters may not read yet): the tutorial's hand tapping the scarecrow,
   * from the moment the letter is finished, so the child sees at once where it goes.
   */
  private readonly cue = document.createElement('div');

  constructor(private readonly host: LettersHost) {
    this.root.id = 'letters';
    this.root.hidden = true;
    this.guide.className = 'guide';
    this.card.className = 'tip';
    this.bubble.classList.add('say');
    const title = this.title;
    this.boxes.className = 'boxes';
    this.tabs.className = 'scripts';
    this.tabs.setAttribute('role', 'group');
    this.tabs.setAttribute('aria-label', t.letters.scripts);
    for (const id of SCRIPT_IDS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.script = id;
      b.textContent = SCRIPT_MARK[id];
      b.setAttribute('aria-label', t.letters.script[id]);
      b.title = t.letters.script[id];
      b.addEventListener('click', () => this.choose(id));
      for (const type of ['pointerdown', 'pointerup']) b.addEventListener(type, (e) => e.stopPropagation());
      this.tabs.append(b);
    }
    this.fill();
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
    this.card.classList.add('folded');
    this.cue.className = 'tap-cue';
    this.cue.hidden = true;
    this.cue.innerHTML = `<svg viewBox="-16 -8 40 40" aria-hidden="true">${hand(0, 0, 1, true)}</svg>`;
    const top = document.createElement('div');
    top.className = 'top';
    top.append(title, this.tabs, fold);
    this.card.append(top, this.boxes);
    this.root.append(this.guide, this.cue, this.bubble, this.card);
    document.body.append(this.root);
  }

  /** The practice is on: strokes are letters, not alchemy. */
  get active() {
    return this.on;
  }

  /** The characters of the script being practised. */
  private get list() {
    return SCRIPTS[this.script];
  }

  /** The letter to write now. */
  get letter() {
    return this.list[this.index];
  }

  /** What to say to ask for a character: a kana comes with how it is read. */
  private ask(c: string) {
    const read = romajiOf(c);
    return read ? t.letters.drawKana(c, read) : t.letters.draw(c);
  }

  /** The sheet for the script: its title, its button pressed, and a box per character. */
  private fill() {
    this.title.textContent = t.letters.script[this.script];
    this.root.dataset.script = this.script;
    for (const b of this.tabs.children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-pressed', String(b.dataset.script === this.script));
    this.boxes.replaceChildren();
    for (const c of this.list) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.setAttribute('aria-label', this.ask(c));
      b.addEventListener('click', () => this.jump(c));
      for (const type of ['pointerdown', 'pointerup']) b.addEventListener(type, (e) => e.stopPropagation());
      li.dataset.id = c;
      li.append(b);
      this.boxes.append(li);
    }
  }

  /** Another script was picked on the sheet: it starts from its first character. */
  private choose(script: Script) {
    if (script === this.script) return;
    if (this.inHand) this.host.drop();
    this.script = script;
    try {
      localStorage.setItem(SCRIPT_STORE, script);
    } catch {
      // Blocked storage: the choice lasts this visit.
    }
    this.fill();
    this.restart();
  }

  /** The finished letter in hand, waiting to be thrown. */
  get held() {
    return this.inHand;
  }

  /** Some strokes of the letter are written, waiting for the rest. */
  get writing() {
    return this.step > 0 && !this.inHand;
  }

  /**
   * A stroke was finished. 'good': it was the stroke asked for, now lit on the guide. 'done': it completed the
   * letter, which is in hand. 'bad': it was not it, and the guide throbs. 'ignored': a letter is already in hand.
   */
  stroke(points: Point[]): 'good' | 'done' | 'bad' | 'ignored' {
    if (!this.on || this.inHand || this.praise > 0 || !this.at) return 'ignored';
    const after = strokesAfter(this.letter, this.step, points, { x: this.at.x, y: this.at.y, size: this.size });
    if (after === this.step) {
      this.again = AGAIN;
      this.time = 0; // and the hand shows it again right away
      return 'bad';
    }
    this.step = after;
    this.time = 0;
    this.again = 0;
    if (this.step < glyphOf(this.letter).strokes.length) return 'good';
    this.inHand = this.letter;
    this.lifted = 0;
    return 'done';
  }

  /** The letter in hand was thrown at the scarecrow. */
  cast() {
    if (!this.inHand) return;
    this.done.add(this.inHand);
    this.inHand = null;
    this.praiseAll = this.done.size === this.list.length;
    this.praise = this.praiseAll ? ALL_AFTER : NEXT_AFTER;
    this.paint();
  }

  /** Straight to a letter picked on the sheet. */
  private jump(c: string) {
    if (this.inHand) this.host.drop();
    this.inHand = null;
    this.step = 0;
    this.praise = 0;
    this.index = this.list.indexOf(c);
    this.time = 0;
    this.paint();
  }

  private restart() {
    this.index = 0;
    this.step = 0;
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
      this.on = active;
    }
    if (this.on) this.host.hitMe(false);
    this.root.hidden = !this.on || this.host.covered();
    if (this.root.hidden) return;
    const hero = this.host.toScreen(this.host.hero(), 1.9);
    // The scarecrow is the one who talks: a bubble by the guide pointed at nothing.
    const scarecrow = this.host.dummy();
    const speaker = scarecrow ? this.host.toScreen(scarecrow, 0.85) : hero;
    // Hidden and shown once, not every frame: showing it again would restart its fade-in.
    if (!this.inHand || this.praise > 0) this.cue.hidden = true;

    if (this.praise > 0) {
      this.praise -= dt;
      // The animal the letter called is the praise; only the last one adds a word.
      if (this.praiseAll) this.say(t.letters.allDone[this.script], speaker, dt);
      else this.bubble.hidden = true;
      this.place(null, dt);
      if (this.praise <= 0) {
        if (this.praiseAll) this.restart();
        else {
          this.index = (this.index + 1) % this.list.length;
          this.step = 0;
          this.time = 0;
          this.paint();
        }
      }
      return;
    }
    if (this.inHand) {
      const d = this.host.dummy();
      const body = d ? this.host.toScreen(d, 0.6) : hero;
      this.cue.hidden = false;
      this.cue.style.transform = `translate(${body.x.toFixed(1)}px, ${body.y.toFixed(1)}px)`;
      this.bubble.hidden = true; // no words here: the cue says it
      // The letter does not stay on the ground: lit, it rises to the alchemist's head (where its sketch is, in hand)
      // and is gone, so all that is left to look at is the letter in hand and the scarecrow to tap.
      this.lifted += dt;
      const k = Math.min(1, this.lifted / LIFT);
      if (this.at && k < 1) {
        this.place(this.at, dt);
        const e = k * k * (3 - 2 * k);
        const x = this.at.x + (hero.x - this.at.x) * e;
        const y = this.at.y + (hero.y - this.at.y) * e;
        const half = this.size / 2;
        this.guide.style.transform = `translate(${(x - half).toFixed(1)}px, ${(y - half).toFixed(1)}px) scale(${(1 - 0.8 * e).toFixed(3)})`;
        this.guide.style.opacity = (1 - e * e).toFixed(2);
      } else this.place(null, dt);
      return;
    }
    this.again = Math.max(0, this.again - dt);
    this.size = this.script === 'kanji' ? kanjiSize() : boxSize();
    const at = this.centred(dt);
    this.place(at, dt);
    this.say(this.ask(this.letter), speaker, dt);
  }

  /** Centred across the screen around where the alchemist started, clear of the HUD and the sheet. */
  private centred(dt: number) {
    const half = this.size / 2;
    const top = 96 + half;
    // Where the sheet runs under the middle of the screen (phones), the guide stays above it.
    const card = this.card.getBoundingClientRect();
    const under = card.width && card.left < innerWidth / 2 + half && card.right > innerWidth / 2 - half;
    const bottom = Math.min(innerHeight - 120, under ? card.top - 14 : Infinity) - half;
    const home = this.host.toScreen(this.host.home(), 0.35);
    const spot = { x: innerWidth / 2, y: Math.max(top, Math.min(bottom, home.y)) };
    const k = this.at ? 1 - Math.exp(-dt * 6) : 1;
    const at = (this.at ??= { ...spot });
    at.x += (spot.x - at.x) * k;
    at.y += (spot.y - at.y) * k;
    return at;
  }

  /**
   * Draws the letter's guide centred at `at` (or hides it): the strokes already written lit, the one to write now
   * dashed with its number and an arrowhead (a hand writes it now and then), the ones after it faint.
   */
  private place(at: { x: number; y: number } | null, dt: number) {
    if (at === null) {
      if (this.guide.innerHTML) this.guide.innerHTML = '';
      this.shown = '';
      return;
    }
    const size = this.size;
    this.guide.style.opacity = '';
    this.guide.style.width = this.guide.style.height = `${size}px`;
    this.guide.style.transform = `translate(${(at.x - size / 2).toFixed(1)}px, ${(at.y - size / 2).toFixed(1)}px)`;
    const g = glyphOf(this.letter);
    const key = `${this.letter}:${this.step}`;
    if (this.shown !== key) {
      this.shown = key;
      this.time = 0;
    }
    const f = (v: number) => v.toFixed(1);
    const line = (s: Pt[]) => s.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('');
    const width = inkWidthAt(1) / (size / 48);
    const many = g.strokes.length > 1;
    let svg = '';
    // Faint first, then the lit ones, then the one to write on top.
    g.strokes.forEach((s, n) => {
      if (n > this.step) svg += `<path class="path later" d="${line(s)}"/>`;
    });
    g.strokes.forEach((s, n) => {
      if (n < this.step) svg += `<path class="lit" d="${brushPath(s as Pt[], width, seeded(11 + n), []).ink}"/>`;
    });
    const s = g.strokes[this.step];
    if (s) {
      const draw = Math.max(1.1, Math.min(3.2, (s.length - 1) * 0.7 * PACE * 1.6));
      // The hand rests while the child writes: only the guide stays.
      const busy = this.host.drawing();
      this.time = busy ? draw + HOLD : (this.time + dt) % (draw + HOLD + REST);
      const tt = Math.min(1, this.time / draw);
      const fade = this.time > draw ? Math.max(0, 1 - (this.time - draw) / HOLD) : 1;
      // After a try that was not it the guide throbs twice, brighter and thicker: this one, again.
      const throb = this.again > 0 ? Math.abs(Math.sin((this.again / AGAIN) * Math.PI * 2)) : 0;
      svg += `<path class="path${this.again > 0 ? ' again' : ''}"${throb ? ` style="stroke-width:${(1 + throb * 1.5).toFixed(2)}"` : ''} d="${line(s)}"/>`;
      // A little arrowhead a short way along shows which way the stroke goes.
      const i = Math.min(s.length - 1, Math.max(4, Math.round(s.length * 0.14)));
      const ahead = s[i];
      const back = s[Math.max(0, i - 3)];
      const dir = Math.atan2(ahead[1] - back[1], ahead[0] - back[0]);
      const head = [dir + 2.6, dir - 2.6].map((a) => `${f(ahead[0] + Math.cos(a) * 2.4)} ${f(ahead[1] + Math.sin(a) * 2.4)}`);
      svg += `<path class="head" d="M${head[0]}L${f(ahead[0])} ${f(ahead[1])}L${head[1]}"/>`;
      const [sx, sy] = s[0];
      svg += many
        ? `<circle class="start" cx="${f(sx)}" cy="${f(sy)}" r="2.9"/><text class="num" x="${f(sx)}" y="${f(sy + 1.3)}">${this.step + 1}</text>`
        : `<circle class="start" cx="${f(sx)}" cy="${f(sy)}" r="2.2"/>`;
      if (!busy && fade > 0) {
        const eased = tt < 0.5 ? 2 * tt * tt : 1 - (-2 * tt + 2) ** 2 / 2;
        const drawn = s.slice(0, Math.max(2, Math.round(s.length * eased))) as Pt[];
        const [fx, fy] = drawn[drawn.length - 1];
        svg +=
          `<g style="opacity:${fade.toFixed(2)}"><path class="stroke" d="${brushPath(drawn, width, seeded(7), []).ink}"/>` +
          (tt < 1 ? `<circle class="finger" cx="${f(fx)}" cy="${f(fy)}" r="3.2"/>` : '') +
          '</g>';
      }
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
