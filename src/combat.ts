import * as THREE from 'three';
import { BODY_RADIUS, Character } from './character';
import { HitMeLabel, Scarecrow } from './dummy';
import type { Obstacle } from './meadow';
import { heightAt } from './noise';
import { AREA_OF, BLAST_STAR_STAGGER, PILLAR_AREA, PILLAR_WARN, ROOT_TIME, RUNE_BOOST, STAR_REACH, STAR_STAGGER, WALL_UP, blastStarTips, isStar, starTips, type Element, type Spells, type StarCage } from './spells';
import { t } from './i18n';
import { RivalMind, TUNING, golemTuning, type Difficulty, type Fluid, type MindView, type Plan, type Tuning } from './rivalMind';
import { GOLEM_HP, MAX_ALIVE, SPAWN_GAP, WAVE_HEAL, WAVE_PAUSE, waveSize } from './horde';

// Damage per strike: square (earth pillars) 20, each of the pentagram's five columns 10, fire and water triangles 35,
// the blast (fire and water merged into an hourglass) 45 over a smaller area, each of the explosion star's ten blasts 25, each tip of a fire or water star
// (the star merged with fire or water) 20, the vine (spiral) 5: its point is rooting the target for ROOT_TIME.
export const DAMAGE: Record<Element, number> = { earth: 20, columns: 10, fire: 35, water: 35, blast: 45, fireStar: 20, waterStar: 20, blastStar: 25, vine: 5 };
// Rhombus: heals the caster; 30% more when cast from inside a rune circle.
export const HEAL = 25;
const RUNE_HEAL_BOOST = 1.3;
const HEAL_COLOR = '#a8e6a1';
const MAX_HP = 100;
// After the last fall, the match waits this long (the body hits the ground) before showing the result.
const END_DELAY = 1.3;
// A strike hits anyone whose body overlaps the eruption.
const HIT_RADIUS = PILLAR_AREA + BODY_RADIUS;
const HEAD_HEIGHT = 0.72; // world units above the feet for the health bar
const MARK_SIZE = 0.055; // half width of the small triangle on the ground under the alchemist ("this one is you")
const MARK_AHEAD = 0.22; // how far in front of the feet (towards the camera) it lies, so the body never hides it
const markDir = new THREE.Vector3();
const GHOST = 0.3; // opacity of a rival the tutorial has not introduced yet
export const MAX_RIVALS = 4;
// While the tutorial's rival stands still as a sparring partner, it cannot be knocked out: it holds on at this much health.
const SPAR_FLOOR = 10;
// In the wall lesson the rival's strike breaks on the ground this far to the alchemist's side, so the cross is not hidden under its feet.
const PROVOKE_SIDE = 0.3;
const auraGeo = new THREE.RingGeometry(0.18, 0.24, 32).rotateX(-Math.PI / 2);

/** The nearest fire or water source the fighter at `from` could draw from, or null if there is none in play. */
export type SourceFinder = (element: Fluid, from: THREE.Vector3) => THREE.Vector3 | null;

export type { Difficulty, Fluid } from './rivalMind';
export const DIFFICULTY_LABEL: Record<Difficulty, string> = t.difficulty;

// Each fighter has an ink colour: its health bar and the ink ring under its strikes, so you can tell who cast what.
export const HERO_INK = '#3d7fd6';
// Rivals wear red, green, plum and ochre coats so they read apart from the slate-blue alchemist.
const RIVAL_LOOKS = [
  { coat: '#6b3a3a', coatDark: '#4f2a2b', ink: '#d9483b' },
  { coat: '#3f5e3c', coatDark: '#2e452c', ink: '#3fae5a' },
  { coat: '#55406b', coatDark: '#3e2f50', ink: '#9b6fd8' },
  { coat: '#7a6230', coatDark: '#5a4822', ink: '#e0a23c' },
];
// The horde are stone golems, all alike (shared model, src/character.ts), with a stone-grey ink for bars and strikes.
const GOLEM_LOOK = { coat: '', coatDark: '', ink: '#9a917f', golem: true };
/** A fallen golem lies still this long, then sinks into the ground over SINK_TIME and is gone (the meadow never fills up). */
const GOLEM_LINGER = 1.6;
const SINK_TIME = 1.2;
const SINK_DEPTH = 1.9;
/** A golem rises out of the ground over this long when it is summoned, before it starts to fight. */
const RISE_TIME = 0.7;

/** Duel: 0 to 4 rivals in a free-for-all (0 is training). Horde: waves of golems against the alchemist alone. */
export type GameMode = 'duel' | 'horde';

const ELEMENT_COLOR: Record<Element, string> = {
  earth: '#e9e2cf', columns: '#e9e2cf', fire: '#ffb35c', water: '#9fd6e3', blast: '#ff8a5c', fireStar: '#ffb35c', waterStar: '#9fd6e3', blastStar: '#ff8a5c', vine: '#8cc46a',
};

const projected = new THREE.Vector3();

// The alchemist's stored symbol is traced quickly over its head, as an echo of what the player just drew.
const HERO_SKETCH = 0.35;
// A rival's wall goes up as soon as its circle is drawn, as the player's does, so a planned one only needs drawing.
// One raised against a strike already on its way is drawn in a hurry and only echoed over its head, like the player's.
const WALL_SKETCH = 0.35;
// The shapes drawn over a fighter's head when it stores a symbol, in a 40×40 box; every path starts where a hand would.
export type Sketch = 'circle' | 'square' | 'pentagram' | 'triangle' | 'triangleDown' | 'rhombus' | 'hourglass' | 'fireStar' | 'waterStar' | 'blastStar' | 'spiral';
const SKETCH_PATH: Record<Sketch, string> = {
  circle: 'M20 5 A15 15 0 1 1 19.9 5',
  square: 'M9 9 H31 V31 H9 Z',
  pentagram: 'M20 4 L29.4 32.9 L4.8 15.1 H35.2 L10.6 32.9 Z',
  triangle: 'M20 6 L34 32 H6 Z',
  triangleDown: 'M20 34 L6 8 H34 Z',
  rhombus: 'M20 4 L34 20 L20 36 L6 20 Z',
  hourglass: 'M7 5 H33 L7 35 H33 Z',
  spiral: 'M20 20 C22 18 24 21 22 23 C19 26 14 22 15 18 C16 12 25 11 28 17 C31 24 25 31 18 31 C9 31 5 23 7 15 C9 7 19 3 27 6 C33 8 36 13 36 19',
  // The star drawn inside fire's triangle, or inside water's upside-down one.
  fireStar: 'M20 2 L38 35 H2 Z M20 15 L25.3 31.3 L11.4 21.2 H28.6 L14.7 31.3 Z',
  waterStar: 'M20 38 L2 5 H38 Z M20 7 L25.3 23.3 L11.4 13.2 H28.6 L14.7 23.3 Z',
  // The star drawn over the hourglass.
  blastStar: 'M7 5 H33 L7 35 H33 Z M20 11 L25.3 27.3 L11.4 17.2 H28.6 L14.7 27.3 Z',
};
const SVG_NS = 'http://www.w3.org/2000/svg';

/** What a fighter's body has to do: a character, or the training scarecrow. */
interface Body {
  readonly root: THREE.Object3D;
  readonly isDown: boolean;
  flash(): void;
  fall(): void;
  rise(): void;
  /** Rooted to the spot for `seconds` (the vine): it cannot walk, but can still draw and cast. */
  entangle?(seconds: number): void;
}

/** Health bar floating over a character's head, and the damage numbers that pop out of it. */
class Fighter<B extends Body = Body> {
  hp = MAX_HP;
  /** Full health: 100 for alchemists, more for the horde's golems. */
  maxHp = MAX_HP;
  /** World units above the feet where the health bar floats. */
  protected head = HEAD_HEIGHT;
  private readonly bar = document.createElement('div');
  private readonly fill = document.createElement('div');
  /** The figurama: the seal it just stored, traced over its head in its ink so others can tell what it holds. */
  private readonly sketch = document.createElementNS(SVG_NS, 'svg');
  private readonly sketchPath = document.createElementNS(SVG_NS, 'path');
  /** The same trace, wider and pale, under the ink: the symbol reads over grass, water or a coat of its own colour. */
  private readonly sketchHalo = document.createElementNS(SVG_NS, 'path');
  /** The soft halo behind the alchemist that says "this one is you" while it stands still (the hero only). */
  private mark: THREE.Mesh | null = null;
  /** How faint the body is drawn (1 = solid), and where it is easing to. */
  private ghostLevel = 1;
  private ghostTo = 1;
  /** Position on the previous frame, to tell where it is heading. */
  readonly prev = new THREE.Vector3();
  /** Its bar and symbol stay hidden (a golem still rising out of the ground). */
  veiled = false;
  /** No health bar at all (the letter practice: nobody is hurt there). */
  barless = false;

  /** Ring at the feet in the fighter's ink, shown while standing in a rune circle (strikes are boosted). */
  private readonly aura: THREE.Mesh;
  private readonly auraMaterial: THREE.MeshBasicMaterial;
  private auraLevel = 0;
  private auraTime = 0;

  constructor(readonly body: B, readonly ink: string) {
    this.auraMaterial = new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: 0, depthWrite: false });
    this.aura = new THREE.Mesh(auraGeo, this.auraMaterial);
    this.aura.position.y = 0.03;
    this.aura.renderOrder = 1;
    this.aura.visible = false;
    body.root.add(this.aura);
    this.bar.className = 'hp';
    this.fill.className = 'hp-fill';
    this.fill.style.background = ink;
    this.bar.append(this.fill);
    document.body.append(this.bar);
    this.sketch.setAttribute('class', 'sketch');
    this.sketch.setAttribute('viewBox', '0 0 40 40');
    this.sketch.style.color = ink;
    this.sketchHalo.setAttribute('class', 'halo');
    for (const path of [this.sketchHalo, this.sketchPath]) path.setAttribute('pathLength', '1');
    this.sketch.append(this.sketchHalo, this.sketchPath);
    this.sketch.style.display = 'none';
    document.body.append(this.sketch);
  }

  /** Traces `shape` over the head in `seconds`; it lingers a moment once finished, then fades away. */
  /** Traces `shape` over the head; a kept sketch stays up (the symbol is still in hand) instead of fading. */
  drawSketch(shape: Sketch | { path: string }, seconds: number, keep = false) {
    if (this.down) return;
    this.sketch.classList.toggle('held', keep);
    const d = typeof shape === 'string' ? SKETCH_PATH[shape] : shape.path;
    for (const path of [this.sketchHalo, this.sketchPath]) path.setAttribute('d', d);
    this.sketch.style.setProperty('--draw', `${seconds}s`);
    this.sketch.style.display = '';
    this.sketch.classList.remove('drawing');
    void this.sketch.getBoundingClientRect(); // restart the trace
    this.sketch.classList.add('drawing');
  }

  hideSketch() {
    this.sketch.style.display = 'none';
    this.sketch.classList.remove('drawing');
  }

  get position() {
    return this.body.root.position;
  }

  /** Adds a soft halo in its ink behind this fighter, shown while it stands still: the player's own alchemist. */
  markAsYou() {
    // Drawn without depth test right before the alchemist, which then covers it: a halo around the figure, never
    // washing over the coat, and never cut by the ground.
    // A flat triangle lying on the ground just in front of the feet, its tip pointing at the alchemist.
    const shape = new THREE.Shape([new THREE.Vector2(0, MARK_SIZE * 1.1), new THREE.Vector2(-MARK_SIZE, -MARK_SIZE * 0.6), new THREE.Vector2(MARK_SIZE, -MARK_SIZE * 0.6)]);
    const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    this.mark = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: this.ink, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.mark.renderOrder = 2;
    this.body.root.parent!.add(this.mark); // in the scene, not the turning body: placed and aimed each frame
  }

  /** Fades the body (and its bar) to see-through, or back to solid. */
  /** Eases the faintness toward where it is going; runs even while the tutorial holds the match still. */
  fade(dt: number) {
    if (this.ghostLevel === this.ghostTo) return;
    const step = Math.min(0.1, dt) * 2.5; // ~0.3 s to go solid
    this.ghostLevel = this.ghostTo > this.ghostLevel ? Math.min(this.ghostTo, this.ghostLevel + step) : Math.max(this.ghostTo, this.ghostLevel - step);
    if (this.body instanceof Character) this.body.ghost(this.ghostLevel);
    this.bar.style.opacity = this.ghostLevel < 1 ? this.ghostLevel.toFixed(2) : '';
  }

  faint(on: boolean, instant = false) {
    this.ghostTo = on ? GHOST : 1;
    if (instant && this.ghostLevel !== this.ghostTo) {
      this.ghostLevel = this.ghostTo;
      if (this.body instanceof Character) this.body.ghost(this.ghostLevel);
      this.bar.style.opacity = this.ghostLevel < 1 ? String(this.ghostLevel) : '';
    }
  }

  protected disposeAura() {
    this.auraMaterial.dispose();
  }

  /** Fades the rune aura in or out. */
  empower(on: boolean, dt: number) {
    this.auraLevel = THREE.MathUtils.clamp(this.auraLevel + (on ? dt : -dt) * 5, 0, 1);
    this.auraTime += dt;
    this.aura.visible = this.auraLevel > 0;
    if (!this.aura.visible) return;
    const pulse = 1 + Math.sin(this.auraTime * 5) * 0.08;
    this.aura.scale.setScalar(pulse);
    this.auraMaterial.opacity = this.auraLevel * (0.75 + Math.sin(this.auraTime * 5) * 0.2);
  }

  /** At zero health: lying on the ground, out of the fight. */
  get down() {
    return this.body.isDown;
  }

  /** Full health and back on its feet. */
  reset() {
    this.hp = this.maxHp;
    this.body.rise();
    this.bar.classList.remove('ko');
  }

  /** The least health a strike can leave it with. */
  protected get floor() {
    return 0;
  }

  /** Takes a strike; a rune-boosted one pops its number marked with ✦. */
  hit(amount: number, element: Element, camera: THREE.Camera, boosted = false) {
    if (this.down) return;
    this.body.flash();
    this.hp = Math.max(this.floor, this.hp - amount);
    if (this.hp === 0) {
      this.hideSketch();
      this.body.fall();
      this.bar.classList.add('ko');
    }
    this.bar.classList.remove('hurt');
    void this.bar.offsetWidth; // restart the shake
    this.bar.classList.add('hurt');
    this.popNumber(boosted ? `-${amount} ✦` : `-${amount}`, ELEMENT_COLOR[element], camera);
  }

  /** Back up by `amount`, capped at full; no effect once down. */
  heal(amount: number, camera: THREE.Camera, boosted = false) {
    if (this.down) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    // A rune-boosted heal pops bigger and marked, so it reads apart from a plain one even near full health.
    this.popNumber(boosted ? `+${amount} ✦` : `+${amount}`, HEAL_COLOR, camera, boosted ? 1.4 : 1);
  }

  protected popNumber(text: string, color: string, camera: THREE.Camera, size = 1) {
    if (!this.screen(camera)) return;
    const num = document.createElement('div');
    num.className = 'dmg';
    num.textContent = text;
    num.style.color = color;
    if (size !== 1) num.style.fontSize = `${18 * size}px`;
    num.style.left = `${projected.x + THREE.MathUtils.randFloatSpread(18)}px`;
    num.style.top = `${projected.y}px`;
    num.addEventListener('animationend', () => num.remove());
    document.body.append(num);
  }

  /** Keeps the bar over the head; a fallen fighter's bar goes away once the body is on the ground. */
  update(camera: THREE.Camera) {
    this.fill.style.transform = `scaleX(${this.hp / this.maxHp})`;
    const visible = this.screen(camera) && !this.veiled;
    this.bar.hidden = !visible || this.barless;
    this.bar.classList.toggle('gone', this.down);
    if (visible) {
      this.bar.style.transform = `translate(${projected.x}px, ${projected.y}px)`;
      this.sketch.style.transform = `translate(${projected.x}px, ${projected.y}px)`;
    }
    this.sketch.classList.toggle('off', !visible);
    // With no bar under it (the writing practice), the sketch comes down to where the bar would be.
    this.sketch.classList.toggle('barless', this.barless);
  }

  /** Keeps the "you" triangle on the ground in front of the alchemist, pointing at it; hidden once it falls. */
  updateMark(camera: THREE.Camera) {
    const mark = this.mark;
    if (!mark) return;
    mark.visible = !this.down;
    if (!mark.visible) return;
    camera.getWorldDirection(markDir);
    markDir.y = 0;
    markDir.normalize(); // away from the camera, along the ground
    mark.position.set(this.position.x - markDir.x * MARK_AHEAD, 0, this.position.z - markDir.z * MARK_AHEAD);
    mark.position.y = heightAt(mark.position.x, mark.position.z) + 0.015;
    mark.rotation.y = Math.atan2(-markDir.x, -markDir.z); // the tip (local -z after lying flat) towards the alchemist
  }

  /** Projects the head to screen pixels into `projected`; false when it is behind the camera. */
  protected screen(camera: THREE.Camera, head = this.head) {
    projected.copy(this.position);
    projected.y += head;
    projected.project(camera);
    if (projected.z > 1) return false;
    projected.set(((projected.x + 1) / 2) * innerWidth, ((1 - projected.y) / 2) * innerHeight, 0);
    return true;
  }

  dispose() {
    if (this.mark) {
      this.mark.removeFromParent();
      this.mark.geometry.dispose();
      (this.mark.material as THREE.Material).dispose();
    }
    this.bar.remove();
    this.sketch.remove();
  }
}

const SKETCH_FOR: Record<Element | 'heal', Sketch> = {
  earth: 'square',
  columns: 'pentagram',
  fire: 'triangle',
  water: 'triangleDown',
  blast: 'hourglass',
  fireStar: 'fireStar',
  waterStar: 'waterStar',
  blastStar: 'blastStar',
  vine: 'spiral',
  heal: 'rhombus',
};
const sketchFor = (plan: Plan): Sketch =>
  plan.kind === 'wall' ? 'circle' : SKETCH_FOR[plan.kind === 'heal' ? 'heal' : plan.element];

/** An opposing alchemist: picks someone to fight, circles them, strikes with warnings and steps out of incoming ones. */
class Rival extends Fighter<Character> {
  /** What it plans and when it casts; this class carries it out in the meadow. */
  private readonly mind: RivalMind;
  private moveTimer = 0;
  private dodgeTimer = -1;
  private dodgeFrom = new THREE.Vector3();
  /** The last star it found itself inside, and whether it chose to hold still there. */
  private cageSeen: StarCage | null = null;
  private cageHold = false;
  private dodgeAhead = new THREE.Vector3();
  private foe: Fighter | null = null;
  /** Seconds its foe has not moved at all. */
  private foeStill = 0;
  private retarget = 0;
  /** Seconds until it may raise another wall, and how long the one it stands in still protects it. */
  private wallTimer = 0;
  private walled = 0;
  /** Set while the tutorial keeps it still as a sparring partner: it cannot fall then. */
  sparring = false;
  /** Seconds since it fell (horde golems sink away after a while), and seconds left rising out of the ground. */
  downFor = 0;
  rising = 0;

  constructor(
    obstacles: Obstacle[],
    look: { coat: string; coatDark: string; ink: string; golem?: boolean },
    private readonly tuning: Tuning,
    /** One of the horde: fights only the alchemist, and the other golems' strikes pass it by. */
    readonly golem = false,
  ) {
    super(new Character(obstacles, { ...look, speed: tuning.speed }), look.ink);
    this.mind = new RivalMind(tuning);
    if (golem) this.maxHp = this.hp = GOLEM_HP;
  }

  /** A wall could go up where it stands right now. */
  private canWall(combat: Combat) {
    return this.wallTimer <= 0 && this.walled <= 0 && !combat.onRunes(this.position);
  }

  /** A strike is coming down near this rival; maybe raise a wall against it, or step out of it after a short reaction. */
  threatened(at: THREE.Vector3, from: THREE.Vector3, combat: Combat) {
    // Near where it stands or where it is walking to: a strike aimed ahead along its route counts too.
    const next = this.body.ahead(PILLAR_WARN, this.dodgeAhead);
    const near = Math.min(Math.hypot(at.x - this.position.x, at.z - this.position.z), Math.hypot(at.x - next.x, at.z - next.z));
    if (near > HIT_RADIUS + 0.1) return;
    // Fallen, or already inside its own wall where nothing reaches it.
    if (this.down || this.walled > 0) return;
    const answer = this.mind.threatened(this.canWall(combat));
    // Hands free (not drawing, nothing held): a quick circle stops it where it stands.
    if (answer === 'wall') {
      this.drawSketch('circle', WALL_SKETCH);
      this.raiseWall(from, combat);
      return;
    }
    if (answer !== 'dodge') return;
    // A human-like beat before it moves, never the same twice, so it reads as seeing the ground tremble, not the click.
    this.dodgeTimer = this.tuning.reaction * THREE.MathUtils.randFloat(1, 1.5);
    this.dodgeFrom.copy(at);
  }

  /** Mostly the closest fighter, sometimes another, re-chosen every few seconds. */
  private chooseFoe(others: Fighter[]) {
    const byDistance = [...others].sort(
      (a, b) => a.position.distanceToSquared(this.position) - b.position.distanceToSquared(this.position),
    );
    this.foe = byDistance.length > 1 && Math.random() < 0.45 ? byDistance[1] : byDistance[0];
    this.retarget = THREE.MathUtils.randFloat(4, 7);
  }

  think(dt: number, others: Fighter[], combat: Combat, onScreen: (p: THREE.Vector3) => boolean) {
    const pos = this.position;
    this.retarget -= dt;
    // An attack under way keeps its foe until it is cast.
    if (!this.foe || !others.includes(this.foe) || (this.retarget <= 0 && !this.mind.busy)) this.chooseFoe(others);
    const foe = this.foe!;
    const target = foe.position;
    const moved = Math.hypot(target.x - foe.prev.x, target.z - foe.prev.z) > 1e-4;
    this.foeStill = moved || foe.down ? 0 : this.foeStill + dt;

    this.wallTimer -= dt;
    this.walled -= dt;

    // Caught inside someone's star: stand still in the middle until it sinks, as stepping out through it hurts.
    // Only a sharp rival reads it (as likely as it dodges a strike); the others may blunder out through the columns.
    const cage = combat.caged(this);
    if (cage && cage !== this.cageSeen) {
      this.cageSeen = cage;
      // A golem never reads it: it just ploughs on through the columns.
      this.cageHold = !this.golem && Math.random() < this.tuning.dodge;
    }
    const caged = cage !== null && this.cageHold;
    if (caged) {
      this.dodgeTimer = -1;
      if (this.body.moving) this.body.halt();
    }

    if (this.dodgeTimer >= 0 && (this.dodgeTimer -= dt) < 0 && this.walled <= 0) {
      // Step straight out of the warning, a little past its edge.
      let dx = pos.x - this.dodgeFrom.x;
      let dz = pos.z - this.dodgeFrom.z;
      const d = Math.hypot(dx, dz);
      if (d < 1e-3) {
        const a = Math.random() * Math.PI * 2;
        dx = Math.sin(a);
        dz = Math.cos(a);
      } else {
        dx /= d;
        dz /= d;
      }
      const spot = new THREE.Vector3(this.dodgeFrom.x + dx * (HIT_RADIUS + 0.3), 0, this.dodgeFrom.z + dz * (HIT_RADIUS + 0.3));
      if (onScreen(spot)) this.body.setTarget(spot);
      this.moveTimer = 1;
    }

    // Wander around its foe at mid range, re-picking a spot every few seconds. With the alchemist holding an attack,
    // a wary rival jinks instead: short sidesteps across the alchemist's line of fire, each one a fresh direction,
    // so a strike aimed ahead along its route goes stale, as a player reading the threat would move.
    this.moveTimer -= dt;
    const evading = this.tuning.evade > 0 && (combat.heroArmed || this.tuning.restless) && foe === combat.heroFighter;
    if (!caged && this.moveTimer <= 0 && (!this.body.moving || evading) && this.walled <= 0) {
      this.moveTimer = evading ? THREE.MathUtils.randFloat(0.4, 0.85) / this.tuning.evade : THREE.MathUtils.randFloat(2.5, 4);
      for (let i = 0; i < 8; i++) {
        let spot: THREE.Vector3;
        if (evading) {
          const away = Math.atan2(pos.x - target.x, pos.z - target.z);
          const side = (Math.random() < 0.5 ? -1 : 1) * Math.PI * THREE.MathUtils.randFloat(0.3, 0.55);
          const step = THREE.MathUtils.randFloat(0.6, 1.2);
          spot = new THREE.Vector3(pos.x + Math.sin(away + side) * step, 0, pos.z + Math.cos(away + side) * step);
          // Keep to mid range: too close or too far, the sidestep bends back toward it.
          const r = Math.hypot(spot.x - target.x, spot.z - target.z);
          const want = THREE.MathUtils.clamp(r, 1.3, 2.4);
          spot.set(target.x + ((spot.x - target.x) * want) / r, 0, target.z + ((spot.z - target.z) * want) / r);
        } else {
          const a = Math.random() * Math.PI * 2;
          const r = THREE.MathUtils.randFloat(1.3, 2.2);
          spot = new THREE.Vector3(target.x + Math.sin(a) * r, 0, target.z + Math.cos(a) * r);
        }
        if (onScreen(spot)) {
          this.body.setTarget(spot);
          break;
        }
      }
    }

    const view: MindView = {
      hp: this.hp,
      foeDistance: target.distanceTo(pos),
      foeStill: this.foeStill,
      canWall: this.canWall(combat),
      hasSource: (e: Fluid) => combat.findSource(e, pos) !== null,
      book: (plan: Plan, delay: number) =>
        plan.kind !== 'strike' || combat.book(foe, delay, isStar(plan.element) ? STAR_STAGGER * 4 : plan.element === 'blastStar' ? BLAST_STAR_STAGGER * 9 : 0, this.tuning.stagger),
    };
    const action = this.mind.tick(dt, view);
    if (action?.kind === 'draw') this.drawSketch(sketchFor(action.plan), action.seconds);
    else if (action?.kind === 'act') this.act(action.plan, foe, combat, dt);
  }

  /** The tutorial's sparring partner cannot fall while it stands still for the lessons. */
  protected override get floor() {
    return this.sparring ? SPAR_FLOOR : 0;
  }

  /** Raises a wall facing `toward` and stands still inside it; on harder levels it strikes out of it right away. */
  private raiseWall(toward: THREE.Vector3, combat: Combat) {
    this.body.setTarget(this.position);
    this.body.face(toward);
    this.body.cast();
    combat.wallFrom(this, toward);
    this.dodgeTimer = -1;
    this.walled = WALL_UP;
    this.moveTimer = WALL_UP;
    this.wallTimer = this.tuning.wallCooldown;
  }

  private act(plan: Plan, foe: Fighter, combat: Combat, dt: number) {
    // The mind never plans a wall or a heal with a symbol in hand, so neither ever replaces one.
    if (plan.kind === 'wall') {
      this.raiseWall(foe.position, combat);
      return;
    }
    if (plan.kind === 'heal') {
      this.body.cast();
      combat.healFrom(this);
      return;
    }
    if (plan.kind === 'charge') {
      const source = combat.findSource(plan.element, this.position);
      if (!source) return;
      this.body.face(source);
      this.body.cast();
      combat.channel(this, source, plan.element);
      if (this.mind.charged === 'blast') this.drawSketch('hourglass', HERO_SKETCH);
      return;
    }
    // Aimed now, when the shape is done, at where the foe is (and, on harder levels, a little where it is going).
    const tuning = this.tuning;
    const target = foe.position;
    const aim = target.clone();
    if (tuning.lead > 0 && dt > 0) {
      // Where the foe will be when the warning ends, if it keeps walking.
      const k = tuning.warn / dt;
      aim.x += (target.x - foe.prev.x) * k * tuning.lead;
      aim.z += (target.z - foe.prev.z) * k * tuning.lead;
    }
    const a = Math.random() * Math.PI * 2;
    const e = Math.random() * tuning.aimError;
    aim.x += Math.sin(a) * e;
    aim.z += Math.cos(a) * e;
    aim.y = heightAt(aim.x, aim.z);
    this.body.face(aim);
    this.body.cast();
    combat.strikeFrom(this, aim, plan.element, tuning.warn);
  }

  /** Drops a spell half drawn, as when the match ends or the tutorial freezes everyone. */
  cancel() {
    this.mind.cancel();
    this.hideSketch();
  }

  dispose() {
    super.dispose();
    this.body.dispose();
    this.disposeAura();
  }
}

/** The training scarecrow's ink: its health bar, in the colour of its wood. */
const DUMMY_INK = '#c9a36a';
const DUMMY_RADIUS = 0.13;
/** Seconds after a scarecrow falls before a new one springs up, and after that before the fallen one fades away. */
const DUMMY_RESPAWN = 1.4;
const DUMMY_LINGER = 2.5;
/** Head height of the scarecrow for its bar, and how far above that the "Hit me!" arrow points. */
const DUMMY_HEAD = 0.7;
const ARROW_GAP = 6;
/** Training's guided round speaks for itself, so the scarecrow's "Hit me!" waits for the free practice after it. */
let hitMeOn = true;
export function showHitMe(on: boolean) {
  hitMeOn = on;
}
/** The kids' letter practice: no health bars there, the scarecrow's or the alchemist's (nothing strikes; animals come to visit). */
let letterPracticeOn = false;
export function letterPractice(on: boolean) {
  letterPracticeOn = on;
}

/** A training scarecrow: never moves or strikes back, shows the damage of every hit, and tips over at zero. */
class Dummy extends Fighter<Scarecrow> {
  private readonly label = new HitMeLabel(t.practice.hitMe);
  readonly obstacle: Obstacle;
  /** Seconds since it fell; -1 while standing. */
  downFor = -1;

  constructor(at: THREE.Vector3) {
    super(new Scarecrow(), DUMMY_INK);
    this.head = DUMMY_HEAD;
    this.body.root.position.copy(at);
    this.prev.copy(at);
    this.obstacle = { x: at.x, z: at.z, r: DUMMY_RADIUS };
  }

  strike(amount: number, element: Element, camera: THREE.Camera, boosted: boolean, from: THREE.Vector3 | undefined) {
    if (this.down) return;
    this.body.flash(from);
    this.hit(amount, element, camera, boosted);
    this.label.dim();
  }

  /** Rocks on its stake as if bumped from `from`, unhurt (an animal of the letter practice ran into it). */
  nudge(from: THREE.Vector3) {
    if (!this.down) this.body.flash(from);
  }

  tick(dt: number, camera: THREE.Camera) {
    this.body.update(dt);
    if (this.down) this.downFor += dt;
    this.barless = letterPracticeOn;
    this.update(camera);
    const visible = !this.down && this.screen(camera, DUMMY_HEAD) && hitMeOn;
    this.label.place(projected.x, projected.y - ARROW_GAP, visible);
  }

  dispose() {
    super.dispose();
    this.label.dispose();
    this.body.dispose();
    this.disposeAura();
  }
}

export type Outcome = 'defeat' | 'victory';

/**
 * Sparring rivals: 0–3 opponents in a free-for-all with the alchemist. Whoever reaches zero falls and lies there;
 * the match is lost when the alchemist falls and won when every rival has. With no rivals it never ends.
 */
export class Combat {
  readonly root = new THREE.Group();
  private readonly hero: Fighter<Character>;
  private rivals: Rival[] = [];
  /** Training (no rivals): the standing scarecrow last in the list, fallen ones before it until they fade. */
  private dummies: Dummy[] = [];
  /** Where training's scarecrow stands (world x/z), set with each meadow. */
  dummyHome: [number, number] = [0, 0];
  /** The alchemist holds a symbol to cast: the rivals can read it over its head. */
  heroArmed = false;
  private count = 1;
  private level: Difficulty = 'normal';
  private gameMode: GameMode = 'duel';
  /** Horde: the wave on now (0 before the first), golems of it still to walk in, and seconds to the next one walking in. */
  private wave = 0;
  private toSpawn = 0;
  /** Horde: golems that have walked onto the meadow this match (fallen ones are removed, so they are counted here). */
  private spawned = 0;
  private spawnTimer = 0;
  /** Horde: the wave a night starts on (1; dev mode may jump ahead with ?wave=N to test big waves). */
  firstWave = 1;
  /** Horde: seconds of calm left before the next wave starts. */
  private wavePause = 0;
  /** Horde: the wave reached (every wave before it cleared) and the game time it was reached at. */
  private reached = 1;
  private reachedAt = 0;
  private outcome: Outcome | null = null;
  private endTimer = 0;
  /** Where everyone on the meadow stands: the alchemist, the rivals and the training scarecrows. */
  positions(): THREE.Vector3[] {
    return [this.hero.position, ...this.rivals.map((r) => r.position), ...this.dummies.map((d) => d.position)];
  }
  /** Called once when the match is decided, after the falling body has landed. */
  onEnd: (outcome: Outcome) => void = () => {};
  /** Called whenever a fresh match is set up (new rivals, everyone at full health). */
  onStart: () => void = () => {};
  /** Called when a training scarecrow is knocked down (a new one springs up a moment later). */
  onDummyDown: () => void = () => {};
  /** Horde: wave `n` is about to start (its banner shows during the calm before it). */
  onWave: (n: number) => void = () => {};
  /** While set, rivals stand still and do not attack (the tutorial is showing a cast play out). */
  private held = false;
  /** Set for the whole tutorial: the rivals stand still as sparring partners and cannot fall, until the duel starts. */
  private sparring = false;
  /** Rivals are drawn see-through (the tutorial has not introduced them yet). */
  private rivalsFaint = false;
  /** Seconds since the match started, and when the last rival strike booked against the alchemist starts and stops landing. */
  private clock = 0;
  /** Stars whose columns are up or about to be: crossing their ring strikes once more. */
  private cages: Array<StarCage & { inside: Map<Fighter, boolean>; born: number }> = [];
  /** Seconds of play in this match until it was decided (the game holds still while a card is open). */
  private played = 0;
  /** Health the alchemist's own strikes took off the rivals this match (what the ranking scores). */
  private dealt = 0;
  private heroStrikeFrom = -Infinity;
  private heroStrikeTo = -Infinity;

  constructor(
    heroBody: Character,
    private readonly obstacles: Obstacle[],
    private readonly spells: Spells,
    private readonly camera: THREE.Camera,
    private readonly onScreen: (p: THREE.Vector3) => boolean,
    readonly findSource: SourceFinder,
    readonly onRunes: (p: THREE.Vector3) => boolean,
  ) {
    this.hero = new Fighter(heroBody, HERO_INK);
    this.hero.markAsYou();
    spells.onStrike = (x, z, element, caster, area, struck) => this.strike(x, z, element, caster, area, struck);
  }

  /** The alchemist, as a fighter the rivals can pick. */
  get heroFighter(): Fighter {
    return this.hero;
  }

  /** Everyone still standing back to full health (the tutorial's duel starts fresh after the practice). */
  refresh() {
    for (const f of [this.hero, ...this.rivals]) if (f.hp < MAX_HP) f.heal(MAX_HP - f.hp, this.camera);
  }

  /** Where every rival still standing is. */
  get rivalPositions(): THREE.Vector3[] {
    return this.rivals.filter((r) => !r.down).map((r) => r.position);
  }

  get rivalCount() {
    return this.count;
  }

  get mode(): GameMode {
    return this.gameMode;
  }

  /** Duel with no rivals: the scarecrow to practise on. */
  get training() {
    return this.gameMode === 'duel' && this.count === 0;
  }

  /** Horde: the wave reached (every wave before it cleared) and how long it took, in game time. */
  get hordeResult() {
    return { wave: this.reached, durationMs: Math.round(this.reachedAt * 1000), kills: this.golemsDown };
  }

  /** Horde: golems the alchemist has brought down so far, the unfinished wave's included. */
  get golemsDown() {
    return this.spawned - this.rivals.filter((r) => !r.down).length;
  }

  /** Horde: the wave in play or about to start, and how many golems of it are still to fall. */
  get hordeWave() {
    const left = this.toSpawn + this.rivals.filter((r) => !r.down).length;
    return { wave: Math.max(this.wave, this.reached), left: this.wavePause > 0 ? waveSize(this.reached) : left };
  }

  get difficulty() {
    return this.level;
  }

  /** True from the moment the match is decided until the next one starts. */
  get over() {
    return this.outcome !== null;
  }

  /** Milliseconds of play from the start of the match until it was decided (or until now). */
  get elapsedMs() {
    return Math.round(this.played * 1000);
  }

  /** Damage the alchemist dealt to rivals this match; rivals hurting each other does not count. */
  get heroDamage() {
    return Math.round(this.dealt);
  }

  /** Draws every rival see-through (the tutorial before it introduces the rival), or solid again. */
  faintRivals(on: boolean, instant = false) {
    if (on === this.rivalsFaint) return;
    this.rivalsFaint = on;
    for (const r of this.rivals) r.faint(on, instant);
  }

  /** Eases faint rivals in or out (called every frame, paused or not). */
  fade(dt: number) {
    for (const r of this.rivals) r.fade(dt);
    this.hero.updateMark(this.camera); // here, not in update(): it shows while a lesson holds the match still too
  }

  setRivals(count: number) {
    this.count = THREE.MathUtils.clamp(Math.round(count), 0, MAX_RIVALS);
    this.respawn();
  }

  setDifficulty(level: Difficulty) {
    this.level = level;
    this.respawn();
  }

  /** Mode, rivals and level at once, without a respawn (the next match picks them up). */
  configure(mode: GameMode, count: number, level: Difficulty) {
    this.gameMode = mode;
    this.count = THREE.MathUtils.clamp(Math.round(count), 0, MAX_RIVALS);
    this.level = level;
  }

  /** The alchemist raises a wall; its protected zone shows in the alchemist's ink. */
  wall(toward: THREE.Vector3) {
    this.wallFrom(this.hero, toward);
  }

  /** A wall around `caster`, facing `toward`: nobody else's strikes break out inside its zone while it stands. */
  wallFrom(caster: Fighter, toward: THREE.Vector3) {
    this.spells.wall(caster.position, toward, caster.ink, caster);
  }

  /** The alchemist strikes a point. A sure strike gives rivals no chance to step out of it. */
  cast(at: THREE.Vector3, element: Element, sure = false) {
    this.strikeFrom(this.hero, at, element, undefined, sure);
  }

  /** The player finished a stroke and stored `shape`: it shows over the alchemist's head for everyone to read, and stays while held. */
  stored(shape: Sketch | { path: string }, held: boolean) {
    this.hero.drawSketch(shape, HERO_SKETCH, held);
    this.heroArmed = held;
  }

  /** The symbol in the alchemist's hand was cast or dropped. */
  dropped() {
    this.hero.hideSketch();
    this.heroArmed = false;
  }

  /** The first rival still standing, or null. */
  foe(): THREE.Vector3 | null {
    return this.rivals.find((r) => !r.down)?.position ?? null;
  }

  /** Freezes the rivals where they stand, or lets them fight again. */
  hold(on: boolean) {
    this.held = on;
    if (on) for (const r of this.rivals) r.body.setTarget(r.position);
  }

  /** The tutorial's rivals stand still where they are and cannot fall, or (off) start fighting. */
  spar(on: boolean) {
    if (on === this.sparring) return;
    this.sparring = on;
    if (on) for (const r of this.rivals) r.body.setTarget(r.position);
  }

  /** The first standing rival strikes at the alchemist right now, aiming true. */
  provoke() {
    const rival = this.rivals.find((r) => !r.down);
    if (!rival || this.hero.down) return;
    // Inside the wall but beside the alchemist, on the side away from the rival (the arc's open side), where the cross shows.
    const hero = this.hero.position;
    const side = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize();
    const toRival = rival.position.clone().sub(hero);
    if (side.dot(toRival) > 0) side.negate();
    const aim = hero.clone().addScaledVector(side, PROVOKE_SIDE);
    aim.y = heightAt(aim.x, aim.z);
    rival.body.face(aim);
    rival.body.cast();
    this.strikeFrom(rival, aim, 'earth', TUNING[this.level].warn);
  }

  /** The alchemist heals itself with a rhombus. */
  heal() {
    this.healFrom(this.hero);
  }

  /** Heals the caster, 30% more from inside a rune circle, with rising lines of light on it. */
  healFrom(caster: Fighter) {
    const boosted = this.onRunes(caster.position);
    caster.heal(Math.round(HEAL * (boosted ? RUNE_HEAL_BOOST : 1)), this.camera, boosted);
    this.spells.heal(caster.position, caster.ink, boosted);
  }

  /**
   * Books a strike at `foe` landing from `delay` s for `span` s (the star's tips land one after another);
   * false when another one lands on the alchemist within `gap` s of it.
   */
  book(foe: Fighter, delay: number, span: number, gap: number) {
    if (foe !== this.hero || gap <= 0) return true;
    const from = this.clock + delay;
    const to = from + span;
    if (from < this.heroStrikeTo + gap && to > this.heroStrikeFrom - gap) return false;
    this.heroStrikeFrom = from;
    this.heroStrikeTo = to;
    return true;
  }

  /** Shows fire or water flying from its source into a rival. */
  channel(rival: Rival, source: THREE.Vector3, element: Fluid) {
    this.spells.channel(source, rival.position, element);
  }

  /** A strike in the caster's ink; rivals near the warning may try to step out of it. */
  strikeFrom(caster: Fighter, at: THREE.Vector3, element: Element, warn?: number, sure = false) {
    // Cast from inside a rune circle, the strike is 25% bigger.
    const scale = this.onRunes(caster.position) ? RUNE_BOOST : 1;
    if (isStar(element)) {
      // The pentagram (plain, fire or water): five separate strikes at the star's tips around the target, spread wider from the runes too.
      const cage = { x: at.x, z: at.z, reach: STAR_REACH * scale, caster, element, standing: 0, tips: 0, erupted: 0, struck: new Set<unknown>() };
      for (const tip of starTips(at, STAR_REACH * scale)) {
        if (this.strikeOne(caster, tip.at, element, (warn ?? PILLAR_WARN) + tip.delay, scale, false, cage)) cage.tips++;
      }
      if (cage.tips) this.cages.push({ ...cage, inside: new Map(), born: this.clock });
      return;
    }
    if (element === 'blastStar') {
      // The explosion star: ten small blasts spread wide around the target, from the middle outward (wider from the runes).
      for (const tip of blastStarTips(at, scale)) this.strikeOne(caster, tip.at, element, (warn ?? PILLAR_WARN) + tip.delay, scale, sure);
      return;
    }
    this.strikeOne(caster, at, element, warn, scale, sure);
  }

  /** False when a standing wall stops it before it starts. */
  private strikeOne(
    caster: Fighter,
    at: THREE.Vector3,
    element: Element,
    warn: number | undefined,
    scale: number,
    sure = false,
    cage: StarCage | null = null,
  ) {
    // Aimed into someone else's standing wall zone, it never starts: only a cross where it would have broken out.
    if (this.spells.shielded(at.x, at.z, caster)) {
      this.spells.denied(at, caster.ink, scale);
      return false;
    }
    this.spells.pillars(caster.position, at, element, caster, warn, caster.ink, scale, cage);
    if (!sure) for (const r of this.rivals) if (r !== caster) r.threatened(at, caster.position, this);
    return true;
  }

  /**
   * Inside a star whose columns stand (someone else's): the place to stay, since stepping out through the ring hurts.
   * Rivals hold still there instead of wandering or dodging out.
   */
  caged(f: Fighter): StarCage | null {
    // From the warning on: walking out just as the columns break out is the worst moment to be on the ring.
    return this.cages.find((c) => (c.standing > 0 || c.erupted < c.tips) && c.caster !== f && c.inside.get(f) === true && !c.struck.has(f)) ?? null;
  }

  /**
   * Rock pillars and star tips are never solid: whoever walks onto one while it stands is struck by it, once
   * (a star strikes once in all, at a tip or for crossing its ring).
   */
  private updateStanding() {
    if (this.over) return;
    const fighters = [this.hero, ...this.rivals];
    this.spells.forEachStanding((x, z, area, element, caster, struck) => {
      const fromGolem = caster instanceof Rival && caster.golem;
      for (const f of fighters) {
        if (f === caster || f.down || struck.has(f)) continue;
        if (fromGolem && f instanceof Rival && f.golem) continue;
        if (Math.hypot(f.position.x - x, f.position.z - z) > area + BODY_RADIUS) continue;
        this.hurt(f, element, caster);
        struck.add(f);
      }
    });
  }

  /** Whoever crosses a standing star's ring, in or out, is struck once more by it (unless that star already hit them). */
  private updateCages() {
    const fighters = [this.hero, ...this.rivals];
    for (let i = this.cages.length - 1; i >= 0; i--) {
      const c = this.cages[i];
      // Over once every tip has erupted and sunk; a safety age too, e.g. when a new meadow drops every effect.
      if ((c.erupted >= c.tips && c.standing <= 0) || this.clock - c.born > 4) {
        this.cages.splice(i, 1);
        continue;
      }
      for (const f of fighters) {
        if (f === c.caster || f.down) continue;
        const inside = Math.hypot(f.position.x - c.x, f.position.z - c.z) < c.reach;
        const was = c.inside.get(f);
        c.inside.set(f, inside);
        if (c.standing <= 0 || was === undefined || was === inside || c.struck.has(f) || this.over) continue;
        if (c.caster instanceof Rival && c.caster.golem && f instanceof Rival && f.golem) continue;
        this.hurt(f, c.element, c.caster);
        c.struck.add(f);
      }
    }
  }

  /** Puts fresh rivals on screen around the alchemist, everyone at full health. */
  respawn() {
    for (const r of this.rivals) {
      this.root.remove(r.body.root);
      r.dispose();
    }
    this.rivals = [];
    this.cages = [];
    this.clearDummies();
    this.held = false;
    this.hero.reset();
    this.outcome = null;
    this.endTimer = 0;
    this.played = 0;
    this.dealt = 0;
    this.wave = 0;
    this.toSpawn = 0;
    this.spawned = 0;
    this.reached = this.firstWave;
    this.reachedAt = 0;
    if (this.gameMode === 'horde') {
      // The first wave after a short calm, with its banner.
      this.wavePause = WAVE_PAUSE * 0.6;
      this.onStart();
      this.onWave(this.firstWave);
      return;
    }
    this.wavePause = 0;
    const center = this.hero.position;
    for (let i = 0; i < this.count; i++) {
      const rival = new Rival(this.obstacles, RIVAL_LOOKS[i % RIVAL_LOOKS.length], TUNING[this.level]);
      rival.body.bounds = this.onScreen;
      rival.faint(this.rivalsFaint, true);
      // Evenly spread around the alchemist (opposite sides for two, a triangle for three), so everyone starts apart.
      const base = Math.random() * Math.PI * 2;
      for (let tries = 0; tries < 12; tries++) {
        const a = base + (i * Math.PI * 2) / this.count + THREE.MathUtils.randFloatSpread(0.8);
        const r = THREE.MathUtils.randFloat(1.5, 2.1);
        const spot = new THREE.Vector3(center.x + Math.sin(a) * r, 0, center.z + Math.cos(a) * r);
        const blocked = this.obstacles.some((o) => Math.hypot(o.x - spot.x, o.z - spot.z) < o.r + BODY_RADIUS + 0.05);
        if ((blocked || !this.onScreen(spot)) && tries < 11) continue;
        rival.body.root.position.set(spot.x, heightAt(spot.x, spot.z), spot.z);
        rival.body.setTarget(rival.body.root.position);
        break;
      }
      rival.body.face(center);
      rival.prev.copy(rival.position);
      this.rivals.push(rival);
      this.root.add(rival.body.root);
    }
    if (this.count === 0) this.spawnDummy();
    this.onStart();
  }

  /** Horde: a golem rises out of the ground somewhere on screen, a few steps from the alchemist, and turns to it. */
  private spawnGolem() {
    const hero = this.hero.position;
    const rival = new Rival(this.obstacles, GOLEM_LOOK, golemTuning(this.wave), true);
    rival.body.bounds = this.onScreen;
    const base = Math.random() * Math.PI * 2;
    let spot = new THREE.Vector3(hero.x, 0, hero.z);
    for (let tries = 0; tries < 24; tries++) {
      const a = base + tries * 2.4;
      const r = THREE.MathUtils.randFloat(tries < 16 ? 2.2 : 1.4, tries < 16 ? 3.2 : 2.2);
      const at = new THREE.Vector3(hero.x + Math.sin(a) * r, 0, hero.z + Math.cos(a) * r);
      const blocked = this.obstacles.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < o.r + BODY_RADIUS + 0.05);
      const crowded = this.rivals.some((o) => !o.down && Math.hypot(o.position.x - at.x, o.position.z - at.z) < 0.6);
      if (blocked || crowded || !this.onScreen(at)) continue;
      spot = at;
      break;
    }
    rival.body.root.position.set(spot.x, heightAt(spot.x, spot.z) - SINK_DEPTH, spot.z);
    rival.body.setTarget(new THREE.Vector3(spot.x, heightAt(spot.x, spot.z), spot.z));
    rival.body.face(hero);
    rival.rising = RISE_TIME;
    rival.prev.copy(rival.position);
    this.rivals.push(rival);
    this.root.add(rival.body.root);
  }

  /** Horde: golems walk in a few at a time until the wave is spent; once every one of them is down, a calm, then the next. */
  private updateHorde(dt: number) {
    // Fallen golems sink away after a moment, so a long night never fills the meadow.
    for (const r of [...this.rivals]) {
      if (!r.down) continue;
      r.downFor += dt;
      const sink = (r.downFor - GOLEM_LINGER) / SINK_TIME;
      if (sink <= 0) continue;
      if (sink < 1) continue;
      this.root.remove(r.body.root);
      r.dispose();
      this.rivals.splice(this.rivals.indexOf(r), 1);
    }
    if (this.over) return;
    if (this.wavePause > 0) {
      if ((this.wavePause -= dt) > 0) return;
      this.wave = this.reached;
      this.toSpawn = waveSize(this.wave);
      this.spawnTimer = 0;
    }
    const alive = this.rivals.filter((r) => !r.down).length;
    if (this.toSpawn > 0) {
      if ((this.spawnTimer -= dt) <= 0 && alive < MAX_ALIVE) {
        this.spawnGolem();
        this.toSpawn--;
        this.spawned++;
        this.spawnTimer = SPAWN_GAP;
      }
      return;
    }
    if (alive > 0 || this.wave === 0) return;
    // Wave cleared: the next one is reached now, and the alchemist gets some health back during the calm.
    this.reached = this.wave + 1;
    this.reachedAt = this.played;
    if (this.hero.hp < MAX_HP) this.hero.heal(Math.min(WAVE_HEAL, MAX_HP - this.hero.hp), this.camera);
    this.wavePause = WAVE_PAUSE;
    this.onWave(this.reached);
  }

  /** Everyone the alchemist can strike, standing: each rival (with where it will be in `seconds`) and the scarecrow. */
  targets(): Array<{ at: THREE.Vector3; ahead(seconds: number, out: THREE.Vector3): THREE.Vector3 }> {
    const still = (p: THREE.Vector3) => (_: number, out: THREE.Vector3) => out.copy(p);
    return [
      ...this.rivals.filter((r) => !r.down).map((r) => ({ at: r.position, ahead: (s: number, out: THREE.Vector3) => r.body.ahead(s, out) })),
      ...this.dummies.filter((d) => !d.down).map((d) => ({ at: d.position, ahead: still(d.position) })),
    ];
  }

  /** The letter practice shows no health bar over the alchemist either. */
  set heroBarless(on: boolean) {
    this.hero.barless = on;
  }

  /** The letter practice: the standing scarecrow rocks, unhurt, as the animal called by a letter reaches it. */
  nudgeDummy() {
    this.dummies[this.dummies.length - 1]?.nudge(this.hero.position);
  }

  /** Training: the scarecrow standing now, if any. */
  dummy(): THREE.Vector3 | null {
    const d = this.dummies[this.dummies.length - 1];
    return d && !d.down ? d.position : null;
  }

  private clearDummies() {
    for (const d of this.dummies) this.removeDummy(d);
    this.dummies = [];
  }

  private removeDummy(d: Dummy) {
    const i = this.obstacles.indexOf(d.obstacle);
    if (i >= 0) this.obstacles.splice(i, 1);
    this.root.remove(d.body.root);
    d.dispose();
  }

  /** A new scarecrow at its spot (`dummyHome`, the middle unless training moves it), or as near as there is room. */
  private spawnDummy() {
    const hero = this.hero.position;
    const [hx, hz] = this.dummyHome;
    // Up the screen from the centre first: away from the camera, so it stands in plain view above the alchemist.
    const away = Math.atan2(-this.camera.position.x, -this.camera.position.z);
    const free = (x: number, z: number) =>
      Math.hypot(x - hero.x, z - hero.z) > 0.8 &&
      this.dummies.every((d) => Math.hypot(x - d.position.x, z - d.position.z) > 0.6) &&
      this.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + DUMMY_RADIUS + 0.15) &&
      this.onScreen(new THREE.Vector3(x, 0, z));
    let spot: [number, number] | null = free(hx, hz) ? [hx, hz] : null;
    for (const r of [1.3, 1.7, 2.1]) {
      for (let i = 0; i < 12 && !spot; i++) {
        const a = away + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
        const x = hx + Math.sin(a) * r;
        const z = hz + Math.cos(a) * r;
        if (free(x, z)) spot = [x, z];
      }
    }
    const [x, z] = spot ?? [hx + Math.sin(away) * 1.3, hz + Math.cos(away) * 1.3];
    const dummy = new Dummy(new THREE.Vector3(x, heightAt(x, z), z));
    dummy.body.face(hero);
    this.obstacles.push(dummy.obstacle);
    this.dummies.push(dummy);
    this.root.add(dummy.body.root);
  }

  private updateDummies(dt: number) {
    const last = this.dummies[this.dummies.length - 1];
    if (last?.down && last.downFor >= DUMMY_RESPAWN) this.spawnDummy();
    for (const d of [...this.dummies]) {
      d.tick(dt, this.camera);
      if (!d.down) continue;
      const i = this.obstacles.indexOf(d.obstacle);
      if (i >= 0) this.obstacles.splice(i, 1); // lying down, it no longer blocks the way
      if (d.downFor >= DUMMY_RESPAWN + DUMMY_LINGER) d.body.vanish();
      if (d.body.gone) {
        this.removeDummy(d);
        this.dummies.splice(this.dummies.indexOf(d), 1);
      }
    }
  }

  private strike(x: number, z: number, element: Element, caster: unknown, area: number, struck: Set<unknown>) {
    // Everyone against everyone: a strike hits anybody in it except whoever cast it.
    const fromGolem = caster instanceof Rival && caster.golem;
    for (const f of [this.hero, ...this.rivals]) {
      if (f === caster || f.down || this.over) continue;
      if (fromGolem && f instanceof Rival && f.golem) continue; // the horde fights as one
      if (Math.hypot(f.position.x - x, f.position.z - z) > area + BODY_RADIUS) continue;
      this.hurt(f, element, caster);
      // Hit once, it walks off the pillar freely: standing on it (or crossing a star's ring) will not strike again.
      struck.add(f);
    }
    const boosted = area > PILLAR_AREA * AREA_OF[element] * 1.01;
    for (const d of this.dummies) {
      if (d.down || Math.hypot(d.position.x - x, d.position.z - z) > area + DUMMY_RADIUS) continue;
      d.strike(DAMAGE[element], element, this.camera, boosted, (caster as Fighter | null)?.position);
      if (element === 'vine' && !d.down) this.snare(d, caster);
      if (d.down) this.onDummyDown();
    }
  }

  private hurt(f: Fighter, element: Element, caster: unknown) {
    const before = f.hp;
    f.hit(DAMAGE[element], element, this.camera);
    if (caster === this.hero) this.dealt += before - f.hp;
    if (element === 'vine') this.snare(f, caster);
  }

  /** Caught by the vine: rooted to the spot (a scarecrow never walks anyway) with coils round the legs. */
  private snare(f: Fighter, caster: unknown) {
    if (f.down) return;
    f.body.entangle?.(ROOT_TIME);
    this.spells.snare(f.position, (caster as Fighter | null)?.ink ?? null);
  }

  update(dt: number) {
    this.clock += dt;
    // Decide the match before anyone acts, so nobody picks a fallen foe this frame.
    if (!this.outcome) {
      this.played += dt;
      if (this.hero.down) this.outcome = 'defeat';
      else if (this.gameMode === 'duel' && this.rivals.length > 0 && this.rivals.every((r) => r.down)) this.outcome = 'victory';
      if (this.outcome) this.endTimer = END_DELAY;
    } else if (this.endTimer > 0 && (this.endTimer -= dt) <= 0) {
      this.onEnd(this.outcome);
    }

    if (this.gameMode === 'horde') this.updateHorde(dt);
    const all = [this.hero, ...this.rivals];
    const standing = all.filter((f) => !f.down);
    // The horde and Hardcore rivals only go for the alchemist (a Hardcore strike still hurts any rival it catches);
    // in any other duel everyone fights everyone.
    const huntHero = (r: Rival) => r.golem || this.level === 'hardcore';
    const foesOf = (r: Rival) => (huntHero(r) ? (this.hero.down ? [] : [this.hero]) : standing.filter((f) => f !== r));
    for (const r of this.rivals) {
      // Fallen rivals lie still; once the match is decided nobody attacks any more. A golem still rising waits.
      r.sparring = this.sparring;
      if (r.rising > 0) r.rising = Math.max(0, r.rising - dt);
      r.veiled = r.rising > 0;
      if (!r.down && r.rising <= 0 && !this.over && !this.held && !this.sparring) r.think(dt, foesOf(r), this, this.onScreen);
      else r.cancel();
      r.body.update(dt);
      if (r.rising > 0) r.body.root.position.y -= (r.rising / RISE_TIME) * SINK_DEPTH;
      else if (r.golem && r.down) r.body.root.position.y -= THREE.MathUtils.clamp((r.downFor - GOLEM_LINGER) / SINK_TIME, 0, 1) * SINK_DEPTH * 0.5;
      r.update(this.camera);
    }
    this.updateDummies(dt);
    this.updateStanding();
    this.updateCages();
    this.hero.update(this.camera);
    for (const f of all) {
      f.empower(!f.down && this.onRunes(f.position), dt);
      f.prev.copy(f.position);
    }

  }
}
