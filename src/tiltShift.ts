import * as THREE from 'three';

/**
 * Separable 9-tap blur whose radius grows with distance from a horizontal focus band,
 * which is what sells the "miniature diorama" look. Use one pass per direction; the last one, drawn to
 * the canvas, also applies the renderer's tone mapping and output colour space.
 * With GRADE defined, that last pass also colour-grades in linear light before tone mapping:
 * a little more saturation, warm shadows, and a soft vignette (the Glade look).
 */
export function tiltShiftShader(direction: 'horizontal' | 'vertical') {
  return {
    name: `TiltShift_${direction}`,
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      texel: { value: new THREE.Vector2(direction === 'horizontal' ? 1 / 512 : 0, direction === 'vertical' ? 1 / 512 : 0) },
      focus: { value: 0.5 },
      band: { value: 0.1 },
      strength: { value: 2.2 },
      ramp: { value: 0.4 },
      time: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 texel;
      uniform float focus;
      uniform float band;
      uniform float strength;
      uniform float ramp;
      uniform float time;
      #ifdef BLOOM
        uniform sampler2D tBloom;
      #endif
      varying vec2 vUv;
      void main() {
        float amount = smoothstep(band, band + ramp, abs(vUv.y - focus)) * strength;
        if (amount == 0.0) {
          // Inside the focus band all nine taps land on the same texel: one fetch gives the same result.
          gl_FragColor = texture2D(tDiffuse, vUv);
        } else {
          #ifdef WIDE
            // Twice the taps at half the spacing: a wide blur with no gaps between samples.
            vec2 half_ = texel * amount * 0.5;
            vec4 wide = vec4(0.0);
            float total = 0.0;
            for (int i = -8; i <= 8; i++) {
              float w = exp(-float(i * i) / 24.0);
              wide += texture2D(tDiffuse, vUv + half_ * float(i)) * w;
              total += w;
            }
            gl_FragColor = wide / total;
          #else
          vec2 step = texel * amount;
          vec4 sum = texture2D(tDiffuse, vUv) * 0.1633;
          sum += (texture2D(tDiffuse, vUv - step) + texture2D(tDiffuse, vUv + step)) * 0.1531;
          sum += (texture2D(tDiffuse, vUv - 2.0 * step) + texture2D(tDiffuse, vUv + 2.0 * step)) * 0.12245;
          sum += (texture2D(tDiffuse, vUv - 3.0 * step) + texture2D(tDiffuse, vUv + 3.0 * step)) * 0.0918;
          sum += (texture2D(tDiffuse, vUv - 4.0 * step) + texture2D(tDiffuse, vUv + 4.0 * step)) * 0.051;
          gl_FragColor = sum;
          #endif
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
          // Faded print: less colour, cool shadows, warm lights, a heavy vignette and a little film grain.
          d = mix(vec3(dl), d, 0.86);
          d *= mix(vec3(0.9, 0.96, 1.06), vec3(1.05, 1.0, 0.92), smoothstep(0.02, 0.5, dl));
          vec2 dv = vUv - 0.5;
          d *= 1.0 - dot(dv, dv) * 0.6;
          float grain = fract(sin(dot(vUv * 913.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
          d *= 1.0 + grain * 0.07;
          gl_FragColor.rgb = max(d, 0.0);
        #endif
        // Only active when drawing to the canvas (the last pass): tone mapping and sRGB output.
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
}
