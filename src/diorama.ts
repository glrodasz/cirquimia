import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLUR_AMOUNT, FOCUS } from './tiltShift';

let lite = false;
/** Weak hardware: the ground keeps its colours and patches but drops the relief and the gravel. Set before the meadow is built. */
export function setDetailLite(on: boolean) {
  lite = on;
}

/**
 * Ground of the Diorama look, patched into the stock Lambert material so lighting and shadows stay three's.
 * No image files: the texture is noise worked out per pixel from the world position, so it never repeats or stretches.
 * The vertex colours give the broad zones (straw, trail, scorch, shore); on top of them go dark soil showing through
 * in patches, dry-stalk streaks, fine grain and, on bare ground (the `bare` vertex attribute), gravel. The same grain
 * tilts the normal, so the hard sun picks it out as relief.
 *
 * `trailOnly` (the Alba look): the grass keeps its flat colour untouched and only the worn ground (`bare`) gets the
 * treatment, laid over it as packed earth with a ragged edge, the same grain and the same gravel.
 */
export function groundDetail<M extends THREE.Material>(mat: M, trailOnly = false): M {
  mat.defines = { ...mat.defines, GROUND_DETAIL: '', FINE_FROM: '1.5', FINE_TO: '3.0', ...(lite ? { DETAIL_LITE: '' } : {}), ...(trailOnly ? { TRAIL_ONLY: '' } : {}) };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FOCUS);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bare;\nvarying vec3 vGroundPos;\nvarying float vBare;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvBare = bare;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vGroundPos;
        varying float vBare;
        uniform float viewHeight;
        ${BLUR_AMOUNT}
        float gHash( vec2 p ) {
          vec3 q = fract( vec3( p.xyx ) * 0.1031 );
          q += dot( q, q.yzx + 33.33 );
          return fract( ( q.x + q.y ) * q.z );
        }
        float gNoise( vec2 x ) {
          vec2 i = floor( x );
          vec2 t = fract( x );
          t = t * t * ( 3.0 - 2.0 * t );
          return mix( mix( gHash( i ), gHash( i + vec2( 1, 0 ) ), t.x ), mix( gHash( i + vec2( 0, 1 ) ), gHash( i + vec2( 1, 1 ) ), t.x ), t.y );
        }
        /** Fine relief: grain plus stalks lying in two directions. */
        float gRelief( vec2 p ) {
          float grain = gNoise( p * 31.0 ) * 0.5 + gNoise( p * 83.0 ) * 0.5;
          // The stalks bend with the lie of the grass, so they never line up into a weave.
          float turn = gNoise( p * 0.3 ) * 3.0;
          vec2 dir = vec2( cos( turn ), sin( turn ) );
          vec2 a = vec2( dot( p, dir ), dot( p, vec2( -dir.y, dir.x ) ) ) + gNoise( p * 6.0 ) * 0.5;
          float stalks = gNoise( vec2( a.x * 14.0, a.y * 58.0 ) );
          return mix( grain, stalks, 0.3 );
        }
        /** Scattered stones: 0 on the ground, up to 1 on a stone, with its shade in y. */
        vec2 gGravel( vec2 p ) {
          vec2 cell = floor( p );
          vec2 f = fract( p );
          vec2 best = vec2( 0.0 );
          for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
            vec2 o = vec2( float( i ), float( j ) );
            float h = gHash( cell + o );
            vec2 c = o + vec2( h, gHash( cell + o + 17.3 ) ) * 0.8 + 0.1;
            float r = 0.06 + h * h * 0.3;
            float d = 1.0 - smoothstep( r * 0.6, r, length( ( f - c ) * vec2( 1.0, 1.25 ) ) );
            if ( d > best.x ) best = vec2( d, gHash( cell + o + 5.1 ) );
          }
          return best;
        }
        float groundRelief;
        vec2 groundSlope;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec2 gp = vGroundPos.xz;
          float macro = gNoise( gp * 0.55 ) * 0.6 + gNoise( gp * 1.7 + 11.0 ) * 0.4;
          float mid = gNoise( gp * 5.0 ) * 0.6 + gNoise( gp * 12.0 ) * 0.4;
          groundSlope = vec2( 0.0 );
          groundRelief = 0.0;
          #ifdef TRAIL_ONLY
          // The trail's edge frays into the grass instead of following the facets.
          float trail = smoothstep( 0.3, 0.52, vBare + ( mid - 0.5 ) * 0.4 + ( macro - 0.5 ) * 0.15 );
          if ( trail > 0.0 ) {
            float h = gRelief( gp );
            groundRelief = h;
            vec3 earth = vec3( 0.275, 0.195, 0.112 ) * ( 0.8 + macro * 0.4 ) * ( 0.8 + h * 0.4 );
            // Damp, darker soil along the middle of the wear.
            earth *= 1.0 - smoothstep( 0.55, 0.75, macro * 0.6 + mid * 0.4 ) * 0.3;
            diffuseColor.rgb = mix( diffuseColor.rgb, earth, trail * 0.92 );
            #ifndef DETAIL_LITE
            float fine = ( 1.0 - smoothstep( FINE_FROM, FINE_TO, blurAmount( gl_FragCoord.y / viewHeight ) ) ) * trail;
            if ( fine > 0.0 ) {
              float e = 0.012;
              groundSlope = vec2( gRelief( gp + vec2( e, 0.0 ) ) - h, gRelief( gp + vec2( 0.0, e ) ) - h ) / e * fine;
              vec2 stone = gGravel( gp * 13.0 ) * smoothstep( 0.35, 0.7, vBare + ( mid - 0.5 ) * 0.5 );
              vec3 stoneCol = mix( vec3( 0.1, 0.1, 0.11 ), vec3( 0.36, 0.36, 0.35 ), stone.y * stone.y );
              diffuseColor.rgb = mix( diffuseColor.rgb, stoneCol, stone.x * 0.9 * fine );
            }
            #endif
          }
          #else
          // Dark soil shows through the straw in ragged patches, more of it where the ground is worn.
          float soil = smoothstep( 0.52, 0.7, macro * 0.7 + mid * 0.3 + vBare * 0.12 );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.42, 0.33, 0.24 ), soil * 0.75 );
          float h = gRelief( gp );
          groundRelief = h;
          // Straw catches the light on its tips and is dark between the stalks.
          diffuseColor.rgb *= 0.62 + h * 0.8;
          diffuseColor.rgb *= 0.9 + mid * 0.2;
          #ifndef DETAIL_LITE
          // The relief and the gravel are the dear part and the finest: where the miniature blur will smear this
          // pixel they fade out and are not worked out at all (1 = in focus, 0 = lost in the blur).
          float fine = 1.0 - smoothstep( FINE_FROM, FINE_TO, blurAmount( gl_FragCoord.y / viewHeight ) );
          if ( fine > 0.0 ) {
            float e = 0.012;
            groundSlope = vec2( gRelief( gp + vec2( e, 0.0 ) ) - h, gRelief( gp + vec2( 0.0, e ) ) - h ) / e * fine;
            vec2 stone = gGravel( gp * 13.0 ) * smoothstep( 0.25, 0.6, vBare + ( mid - 0.5 ) * 0.5 );
            vec3 stoneCol = mix( vec3( 0.07, 0.07, 0.08 ), vec3( 0.3, 0.29, 0.27 ), stone.y * stone.y );
            diffuseColor.rgb = mix( diffuseColor.rgb, stoneCol, stone.x * 0.9 * fine );
          }
          #endif
          #endif
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize( normal - ( viewMatrix * vec4( groundSlope.x, 0.0, groundSlope.y, 0.0 ) ).xyz * 0.022 );`,
      );
  };
  const key = `ground-detail-${lite}-${trailOnly}`;
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** A lumpy boulder in place of a faceted ball: a finer sphere pushed in and out, smooth-shaded. */
export function rockGeometry(radius: number): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(radius, 2);
  ball.deleteAttribute('uv');
  ball.deleteAttribute('normal');
  const geo = mergeVertices(ball);
  ball.dispose();
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const lump = (x: number, y: number, z: number) => Math.sin(x * 5.1 + y * 3.3) * Math.sin(y * 4.7 + z * 2.9) * Math.sin(z * 5.9 + x * 2.3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).divideScalar(radius);
    const k = 1 + lump(v.x, v.y, v.z) * 0.22 + lump(v.z * 2.3, v.x * 2.3, v.y * 2.3) * 0.08;
    pos.setXYZ(i, v.x * k * radius, v.y * k * radius, v.z * k * radius);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Weathered surface for stone and timber in the Diorama look: speckle, darker pits and a roughened normal, from
 * world-space noise so neighbouring pieces never show the same marks.
 */
export function surfaceDetail<M extends THREE.Material>(mat: M, scale: number, amount: number): M {
  const defines = { SURFACE_SCALE: scale.toFixed(3), SURFACE_AMOUNT: amount.toFixed(3), ...(lite ? { DETAIL_LITE: '' } : {}) };
  mat.defines = { ...mat.defines, ...defines };
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfacePos;')
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vec4 surfaceP = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          surfaceP = instanceMatrix * surfaceP;
        #endif
        vSurfacePos = ( modelMatrix * surfaceP ).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vSurfacePos;
        float sHash( vec3 p ) {
          p = fract( p * 0.1031 );
          p += dot( p, p.zyx + 31.32 );
          return fract( ( p.x + p.y ) * p.z );
        }
        float sNoise( vec3 x ) {
          vec3 i = floor( x );
          vec3 t = fract( x );
          t = t * t * ( 3.0 - 2.0 * t );
          return mix(
            mix( mix( sHash( i ), sHash( i + vec3( 1, 0, 0 ) ), t.x ), mix( sHash( i + vec3( 0, 1, 0 ) ), sHash( i + vec3( 1, 1, 0 ) ), t.x ), t.y ),
            mix( mix( sHash( i + vec3( 0, 0, 1 ) ), sHash( i + vec3( 1, 0, 1 ) ), t.x ), mix( sHash( i + vec3( 0, 1, 1 ) ), sHash( i + vec3( 1, 1, 1 ) ), t.x ), t.y ),
            t.z );
        }
        float sRough( vec3 p ) {
          return sNoise( p ) * 0.5 + sNoise( p * 2.9 ) * 0.3 + sNoise( p * 7.3 ) * 0.2;
        }
        vec3 surfaceSlope;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 sp = vSurfacePos * SURFACE_SCALE;
          float r = sRough( sp );
          surfaceSlope = vec3( 0.0 );
          #ifndef DETAIL_LITE
            float e = 0.08;
            surfaceSlope = vec3( sRough( sp + vec3( e, 0, 0 ) ) - r, sRough( sp + vec3( 0, e, 0 ) ) - r, sRough( sp + vec3( 0, 0, e ) ) - r ) / e;
          #endif
          float pits = smoothstep( 0.42, 0.3, r );
          diffuseColor.rgb *= 1.0 + ( r - 0.5 ) * 1.3 * SURFACE_AMOUNT - pits * 0.45 * SURFACE_AMOUNT;
          // Lichen-pale flecks on the lit bumps.
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.03, smoothstep( 0.62, 0.72, sNoise( sp * 4.1 + 9.0 ) ) * 0.5 * SURFACE_AMOUNT );
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize( normal - ( viewMatrix * vec4( surfaceSlope, 0.0 ) ).xyz * 0.5 * SURFACE_AMOUNT );`,
      );
  };
  const key = JSON.stringify(defines);
  mat.customProgramCacheKey = () => key;
  return mat;
}

/**
 * Pond water for the Diorama and Alba looks (each with its own `tint`), patched into Lambert: dark and clear in the middle, pale shallows, a thin
 * wet line at the shore, slow ripples that tilt the normal and small sun glints that drift. `uv` is the disc's own
 * (centre at 0.5), `time` is advanced by the caller.
 */
type Rgb = readonly [number, number, number];
const MURKY = { shallow: [0.22, 0.36, 0.3], deep: [0.03, 0.13, 0.19], foam: [0.6, 0.68, 0.62] } as const;

export function waterSurface<M extends THREE.Material>(mat: M, tint: { shallow: Rgb; deep: Rgb; foam: Rgb } = MURKY): { mat: M; time: { value: number } } {
  const time = { value: 0 };
  const vec3 = (c: Rgb) => `vec3( ${c.map((v) => v.toFixed(3)).join(', ')} )`;
  const tints = { WATER_SHALLOW: vec3(tint.shallow), WATER_DEEP: vec3(tint.deep), WATER_FOAM: vec3(tint.foam) };
  mat.defines = { ...mat.defines, WATER_SURFACE: '', USE_UV: '', ...tints };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWaterPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float waterTime;
        varying vec3 vWaterPos;
        float wHash( vec2 p ) {
          vec3 q = fract( vec3( p.xyx ) * 0.1031 );
          q += dot( q, q.yzx + 33.33 );
          return fract( ( q.x + q.y ) * q.z );
        }
        float wNoise( vec2 x ) {
          vec2 i = floor( x );
          vec2 t = fract( x );
          t = t * t * ( 3.0 - 2.0 * t );
          return mix( mix( wHash( i ), wHash( i + vec2( 1, 0 ) ), t.x ), mix( wHash( i + vec2( 0, 1 ) ), wHash( i + vec2( 1, 1 ) ), t.x ), t.y );
        }
        float wRipple( vec2 p ) {
          return wNoise( p * 3.2 + vec2( waterTime * 0.35, waterTime * 0.2 ) ) * 0.6 + wNoise( p * 7.5 - vec2( waterTime * 0.3, -waterTime * 0.45 ) ) * 0.4;
        }
        vec2 waterSlope;
        float waterGlint;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec2 wp = vWaterPos.xz;
          float edge = length( vUv - 0.5 ) * 2.0;
          float h = wRipple( wp );
          float e = 0.03;
          waterSlope = vec2( wRipple( wp + vec2( e, 0.0 ) ) - h, wRipple( wp + vec2( 0.0, e ) ) - h ) / e;
          // The bottom shows through near the shore and is lost in the middle.
          float depth = 1.0 - smoothstep( 0.35, 1.0, edge + ( h - 0.5 ) * 0.12 );
          vec3 shallow = WATER_SHALLOW;
          vec3 deep = WATER_DEEP;
          diffuseColor.rgb = mix( shallow, deep, depth );
          // Pebbles and weed on the bottom, only where it is shallow.
          diffuseColor.rgb *= 1.0 - ( 1.0 - depth ) * smoothstep( 0.45, 0.7, wNoise( wp * 16.0 ) ) * 0.35;
          float foam = smoothstep( 0.93, 0.99, edge + ( wNoise( wp * 9.0 + waterTime * 0.2 ) - 0.5 ) * 0.08 );
          diffuseColor.rgb = mix( diffuseColor.rgb, WATER_FOAM, foam * 0.5 );
          diffuseColor.a = mix( 0.82, 0.96, depth );
          // Sky caught on the ripple crests, and a scatter of sharp sun glints.
          diffuseColor.rgb += vec3( 0.2, 0.27, 0.32 ) * smoothstep( 0.5, 0.85, h ) * 0.22;
          waterGlint = smoothstep( 0.84, 0.88, wNoise( wp * 26.0 + vec2( waterTime * 0.8, waterTime * 0.5 ) ) * 0.5 + h * 0.5 );
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize( normal - ( viewMatrix * vec4( waterSlope.x, 0.0, waterSlope.y, 0.0 ) ).xyz * 0.07 );`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3( 1.2, 1.18, 1.1 ) * waterGlint;`,
      );
  };
  const key = `water-surface-${JSON.stringify(tints)}`;
  mat.customProgramCacheKey = () => key;
  return { mat, time };
}
