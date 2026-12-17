import * as THREE from 'three';

/**
 * Render benchmark, opened with ?bench. It freezes the match, draws the same frame many times and reports how long
 * a frame takes with each part of the picture left out in turn, so the cost of each part can be read off the device
 * itself (a phone included). Every frame ends with a one-pixel read, which makes the graphics chip finish the work
 * before the clock stops; without it the times would only show how fast the commands were queued.
 */
export interface BenchRig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  /** Draws one whole frame to the canvas. */
  draw: () => void;
  parts: { blur: boolean; bloom: boolean };
  /** Renders at this share of the current resolution (1 = as played). */
  scale: (factor: number) => void;
  /** Size of the picture the blur runs on: 2 = half size (as played), 1 = full size. */
  blurShrink: (by: number) => void;
  /** One line about the setup: tier, look, resolution. */
  describe: () => string;
}

interface Variant {
  name: string;
  /** Applies the change and returns how to undo it. */
  apply: (rig: BenchRig) => () => void;
}

const meshes = (scene: THREE.Scene, test: (m: THREE.Mesh) => boolean) => {
  const found: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && test(m)) found.push(m);
  });
  return found;
};

const hide = (list: THREE.Object3D[]) => {
  const shown = list.filter((o) => o.visible);
  for (const o of shown) o.visible = false;
  return () => {
    for (const o of shown) o.visible = true;
  };
};

const hasDefine = (m: THREE.Mesh, name: string) => !Array.isArray(m.material) && !!m.material.defines && name in m.material.defines;

const VARIANTS: Variant[] = [
  { name: 'full frame', apply: () => () => {} },
  {
    name: 'no miniature blur',
    apply: (rig) => {
      rig.parts.blur = false;
      return () => (rig.parts.blur = true);
    },
  },
  {
    name: 'blur at full size (how it was drawn before)',
    apply: (rig) => {
      rig.blurShrink(1);
      return () => rig.blurShrink(2);
    },
  },
  {
    name: 'no bloom',
    apply: (rig) => {
      rig.parts.bloom = false;
      return () => (rig.parts.bloom = true);
    },
  },
  {
    name: 'no shadows',
    apply: (rig) => {
      const was = rig.sun.castShadow;
      rig.sun.castShadow = rig.renderer.shadowMap.enabled = false;
      return () => (rig.sun.castShadow = rig.renderer.shadowMap.enabled = was);
    },
  },
  {
    name: 'plain ground (no per-pixel texture)',
    apply: (rig) => {
      const swaps = meshes(rig.scene, (m) => hasDefine(m, 'GROUND_DETAIL')).map((m) => {
        const detailed = m.material;
        m.material = new THREE.MeshLambertMaterial({ vertexColors: true });
        return () => {
          (m.material as THREE.Material).dispose();
          m.material = detailed;
        };
      });
      return () => swaps.forEach((undo) => undo());
    },
  },
  { name: 'no ground at all', apply: (rig) => hide(meshes(rig.scene, (m) => hasDefine(m, 'GROUND_DETAIL'))) },
  { name: 'no grass', apply: (rig) => hide(meshes(rig.scene, (m) => !!m.userData.thinnable)) },
  {
    name: 'flat colours (geometry only)',
    apply: (rig) => {
      rig.scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#808080' });
      return () => {
        rig.scene.overrideMaterial?.dispose();
        rig.scene.overrideMaterial = null;
      };
    },
  },
  {
    name: 'half resolution',
    apply: (rig) => {
      rig.scale(0.5);
      return () => rig.scale(1);
    },
  },
];

const WARMUP = 4; // frames thrown away after each change: shaders compile, targets are rebuilt
const BATCH_MS = 150; // aim of one batch of frames
const MAX_BATCH = 60; // frames
const MIN_BATCHES = 5;
const MAX_BATCHES = 12;
const BUDGET = 1500; // ms of measuring per variant

export interface BenchRow {
  name: string;
  ms: number;
  /** Fastest batch: the least disturbed by whatever else the device was doing. */
  best: number;
  calls: number;
  triangles: number;
}

export class Bench {
  running = false;
  rows: BenchRow[] = [];
  private readonly panel = document.createElement('pre');

  constructor(private readonly rig: BenchRig) {
    Object.assign(this.panel.style, {
      position: 'fixed',
      inset: '8px',
      margin: '0',
      padding: '12px',
      zIndex: '1000',
      overflow: 'auto',
      font: '12px/1.45 ui-monospace, Menlo, monospace',
      color: '#f4efe1',
      background: 'rgba(20, 18, 14, 0.88)',
      borderRadius: '8px',
      whiteSpace: 'pre-wrap',
      userSelect: 'text',
      webkitUserSelect: 'text',
    });
    this.panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  /**
   * Draws `count` frames and waits for the graphics chip to finish them; the answer is the time per frame.
   * Browsers round the clock (Safari to a whole millisecond), so a single fast frame cannot be timed: a batch can.
   */
  private frames(count: number): number {
    const gl = this.rig.renderer.getContext();
    const t0 = performance.now();
    for (let i = 0; i < count; i++) this.rig.draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return (performance.now() - t0) / count;
  }

  private measure(variant: Variant): BenchRow {
    const { renderer } = this.rig;
    const undo = variant.apply(this.rig);
    this.frames(WARMUP);
    renderer.info.reset();
    const probe = this.frames(1);
    const calls = renderer.info.render.calls;
    const triangles = renderer.info.render.triangles;
    // Batches long enough for the rounded clock to read them well, short enough for a slow device to finish.
    const size = Math.max(1, Math.min(MAX_BATCH, Math.round(BATCH_MS / Math.max(probe, 0.5))));
    const times: number[] = [];
    let spent = 0;
    while (times.length < MAX_BATCHES && (times.length < MIN_BATCHES || spent < BUDGET)) {
      const ms = this.frames(size);
      times.push(ms);
      spent += ms * size;
    }
    undo();
    times.sort((x, y) => x - y);
    return { name: variant.name, ms: times[times.length >> 1], best: times[0], calls, triangles };
  }

  /** Runs every variant, one per animation frame so the page stays alive, and shows the table. */
  async run(): Promise<BenchRow[]> {
    const { renderer } = this.rig;
    this.running = true;
    this.rows = [];
    document.body.append(this.panel);
    const autoReset = renderer.info.autoReset;
    renderer.info.autoReset = false;
    for (const [i, variant] of VARIANTS.entries()) {
      this.panel.textContent = `Cirquimia benchmark\n${this.rig.describe()}\n\nMeasuring ${i + 1}/${VARIANTS.length}: ${variant.name}…`;
      await new Promise((done) => requestAnimationFrame(done));
      this.rows.push(this.measure(variant));
    }
    this.frames(WARMUP); // back to the full picture before the match goes on
    renderer.info.autoReset = autoReset;
    this.running = false;
    this.panel.textContent = this.report();
    return this.rows;
  }

  report(): string {
    const full = this.rows[0];
    const lines = this.rows.map((r) => {
      const saved = full.ms - r.ms;
      const share = r === full ? '' : `  ${saved >= 0 ? '-' : '+'}${Math.abs(saved).toFixed(2)} ms (${Math.round((saved / full.ms) * 100)}%)`;
      return `${r.ms.toFixed(2).padStart(7)} ms  ${r.name}${share}\n${''.padStart(11)}best ${r.best.toFixed(2)} ms, ${r.calls} calls, ${Math.round(r.triangles / 1000)}k triangles`;
    });
    const fps = 1000 / full.ms;
    return `Cirquimia benchmark\n${this.rig.describe()}\n\nA frame takes ${full.ms.toFixed(2)} ms of drawing (room for ${fps > 999 ? '999+' : Math.round(fps)} fps; 60 fps needs under 16.7 ms).\nEach line below leaves one part out; the saving is what that part costs.\n\n${lines.join('\n')}`;
  }
}

const pixel = new Uint8Array(4);

export const BENCH = new URLSearchParams(location.search).has('bench');
