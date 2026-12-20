import * as THREE from 'three';

/**
 * The miniature (tilt-shift) blur: sharp in a horizontal band around the alchemist, more and more blurred away from
 * it. What is out of focus cannot show fine detail, so it is not worth full-resolution work: the scene is shrunk to
 * half size, blurred there (a quarter of the pixels, and the same taps reach twice as far), and the last pass, drawn
 * to the canvas, lays that soft picture over the sharp one by how far each row is from the focus band.
 *
 *   scene -> shrink (half size) -> horizontal blur -> vertical blur -> final pass (full size, to the canvas)
 *
 * The final pass also adds the bloom, colour-grades the look (GRADE: Glade's warm shadows and vignette;
 * GRADE_DIORAMA: the faded print with film grain; GRADE_ALBA: a touch more colour and a light vignette) and applies the renderer's tone mapping and output colour space.
 */

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/**
 * Where the focus is, shared by every pass and by anything in the scene that draws less where it will be blurred
 * anyway (the ground, src/diorama.ts). `strength` 0 means no blur at all; `viewHeight` is the scene's height in pixels.
 */
export const FOCUS = {
  focus: { value: 0.5 },
  band: { value: 0.1 },
  strength: { value: 2.2 },
  ramp: { value: 0.4 },
  viewHeight: { value: 1 },
};

/** How blurred a row is, in full-resolution pixels of blur step: 0 inside the focus band. `y` runs 0..1 up the screen. */
export const BLUR_AMOUNT = /* glsl */ `
  uniform float focus;
  uniform float band;
  uniform float strength;
  uniform float ramp;
  float blurAmount(float y) {
    return smoothstep(band, band + ramp, abs(y - focus)) * strength;
  }`;
const AMOUNT = BLUR_AMOUNT;

const focusUniforms = () => ({ focus: FOCUS.focus, band: FOCUS.band, strength: FOCUS.strength, ramp: FOCUS.ramp });

/** Scene to half size. Each half-size pixel sits on the corner shared by four scene pixels, so one filtered tap averages them. */
export function shrinkShader() {
  return {
    name: 'TiltShift_shrink',
    uniforms: { tDiffuse: { value: null as THREE.Texture | null } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(tDiffuse, vUv);
      }`,
  };
}

/**
 * One direction of the separable blur, run on the half-size picture. `texel` is one FULL-resolution pixel in that
 * direction, so `strength` keeps meaning the same spread on screen as when the blur ran at full size.
 * WIDE is the Diorama's shallow focus: a much wider blur that needs seventeen taps to stay smooth; without it, nine.
 */
export function blurShader(direction: 'horizontal' | 'vertical') {
  return {
    name: `TiltShift_${direction}`,
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      texel: { value: new THREE.Vector2(direction === 'horizontal' ? 1 / 512 : 0, direction === 'vertical' ? 1 / 512 : 0) },
      ...focusUniforms(),
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 texel;
      ${AMOUNT}
      varying vec2 vUv;
      #ifndef WIDE
        const vec4 SIDE = vec4(0.1531, 0.12245, 0.0918, 0.051);
        const float MID = 0.1633;
      #endif
      void main() {
        float amount = blurAmount(vUv.y);
        if (amount == 0.0) {
          // Inside the focus band all nine taps land on the same spot: one fetch gives the same result.
          gl_FragColor = texture2D(tDiffuse, vUv);
        } else {
          #ifdef WIDE
            // Twice the taps at half the spacing: the widest blur steps under two half-size pixels, so no gaps show.
            vec2 halfStep = texel * amount * 0.5;
            vec4 wide = vec4(0.0);
            float total = 0.0;
            for (int i = -8; i <= 8; i++) {
              float w = exp(-float(i * i) / 24.0);
              wide += texture2D(tDiffuse, vUv + halfStep * float(i)) * w;
              total += w;
            }
            gl_FragColor = wide / total;
          #else
            vec2 step = texel * amount;
            vec4 sum = texture2D(tDiffuse, vUv) * MID;
            sum += (texture2D(tDiffuse, vUv - step) + texture2D(tDiffuse, vUv + step)) * SIDE.x;
            sum += (texture2D(tDiffuse, vUv - 2.0 * step) + texture2D(tDiffuse, vUv + 2.0 * step)) * SIDE.y;
            sum += (texture2D(tDiffuse, vUv - 3.0 * step) + texture2D(tDiffuse, vUv + 3.0 * step)) * SIDE.z;
            sum += (texture2D(tDiffuse, vUv - 4.0 * step) + texture2D(tDiffuse, vUv + 4.0 * step)) * SIDE.w;
            gl_FragColor = sum;
          #endif
        }
      }`,
  };
}

/** Blur steps (full-resolution pixels) over which the sharp picture gives way to the half-size one: below this the blur is too slight for half size to carry. */
const HANDOVER = '1.25';

/** Last pass, to the canvas: sharp scene in the band, the blurred half-size picture away from it, then bloom, grade and tone mapping. */
export function finalShader() {
  return {
    name: 'TiltShift_final',
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      tBlur: { value: null as THREE.Texture | null },
      time: { value: 0 },
      ...focusUniforms(),
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tBlur;
      uniform float time;
      ${AMOUNT}
      #ifdef BLOOM
        uniform sampler2D tBloom;
      #endif
      varying vec2 vUv;
      void main() {
        float amount = blurAmount(vUv.y);
        if (amount >= ${HANDOVER}) {
          gl_FragColor = texture2D(tBlur, vUv);
        } else {
          gl_FragColor = texture2D(tDiffuse, vUv);
          if (amount > 0.0) gl_FragColor = mix(gl_FragColor, texture2D(tBlur, vUv), amount / ${HANDOVER});
        }
        #ifdef BLOOM
          gl_FragColor.rgb += texture2D(tBloom, vUv).rgb * 0.55;
        #endif
        #ifdef GRADE
          vec3 c = gl_FragColor.rgb;
          float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(luma), c, 1.06);
          // Shadows lean warm amber, highlights stay golden-neutral.
          c += vec3(0.022, 0.012, -0.004) * (1.0 - smoothstep(0.0, 0.35, luma));
          vec2 v = vUv - 0.5;
          c *= 1.0 - dot(v, v) * 0.55;
          gl_FragColor.rgb = max(c, 0.0);
        #endif
        #ifdef GRADE_DIORAMA
          vec3 d = gl_FragColor.rgb;
          float dl = dot(d, vec3(0.2126, 0.7152, 0.0722));
          // Faded print: cool shadows, warm lights, a heavy vignette and a little film grain.
          d = mix(vec3(dl), d, 0.98);
          d *= mix(vec3(0.95, 0.98, 1.03), vec3(1.04, 1.0, 0.94), smoothstep(0.02, 0.5, dl));
          vec2 dv = vUv - 0.5;
          d *= 1.0 - dot(dv, dv) * 0.6;
          float grain = fract(sin(dot(vUv * 913.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
          d *= 1.0 + grain * 0.07;
          gl_FragColor.rgb = max(d, 0.0);
        #endif
        #ifdef GRADE_ALBA
          vec3 a = gl_FragColor.rgb;
          float al = dot(a, vec3(0.2126, 0.7152, 0.0722));
          // Clean print: slightly richer colour, cool shadows against warm lights, a light vignette, no grain.
          a = mix(vec3(al), a, 1.08);
          a *= mix(vec3(0.97, 0.99, 1.03), vec3(1.02, 1.0, 0.97), smoothstep(0.02, 0.5, al));
          vec2 av = vUv - 0.5;
          a *= 1.0 - dot(av, av) * 0.38;
          gl_FragColor.rgb = max(a, 0.0);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
}
