import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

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
 */
export function groundDetail<M extends THREE.Material>(mat: M): M {
  mat.defines = { ...mat.defines, GROUND_DETAIL: '', ...(lite ? { DETAIL_LITE: '' } : {}) };
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bare;\nvarying vec3 vGroundPos;\nvarying float vBare;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvBare = bare;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vGroundPos;
        varying float vBare;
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
          // Dark soil shows through the straw in ragged patches, more of it where the ground is worn.
          float soil = smoothstep( 0.46, 0.64, macro * 0.7 + mid * 0.3 + vBare * 0.12 );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.34, 0.3, 0.27 ), soil * 0.85 );
          float h = gRelief( gp );
          groundSlope = vec2( 0.0 );
          #ifndef DETAIL_LITE
            float e = 0.012;
            groundSlope = vec2( gRelief( gp + vec2( e, 0.0 ) ) - h, gRelief( gp + vec2( 0.0, e ) ) - h ) / e;
          #endif
          groundRelief = h;
          // Straw catches the light on its tips and is dark between the stalks.
          diffuseColor.rgb *= 0.62 + h * 0.8;
          diffuseColor.rgb *= 0.9 + mid * 0.2;
          #ifndef DETAIL_LITE
          vec2 stone = gGravel( gp * 13.0 ) * smoothstep( 0.25, 0.6, vBare + ( mid - 0.5 ) * 0.5 );
          vec3 stoneCol = mix( vec3( 0.07, 0.07, 0.08 ), vec3( 0.3, 0.29, 0.27 ), stone.y * stone.y );
          diffuseColor.rgb = mix( diffuseColor.rgb, stoneCol, stone.x * 0.9 );
          #endif
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize( normal - ( viewMatrix * vec4( groundSlope.x, 0.0, groundSlope.y, 0.0 ) ).xyz * 0.022 );`,
      );
  };
  const key = `ground-detail-${lite}`;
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
