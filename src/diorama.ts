import * as THREE from 'three';

/**
 * Ground of the Diorama look, patched into the stock Lambert material so lighting and shadows stay three's.
 * No image files: the texture is noise worked out per pixel from the world position, so it never repeats or stretches.
 * The vertex colours give the broad zones (straw, trail, scorch, shore); on top of them go dark soil showing through
 * in patches, dry-stalk streaks, fine grain and, on bare ground (the `bare` vertex attribute), gravel. The same grain
 * tilts the normal, so the hard sun picks it out as relief.
 */
export function groundDetail<M extends THREE.Material>(mat: M): M {
  mat.defines = { ...mat.defines, GROUND_DETAIL: '' };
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
          float e = 0.012;
          groundSlope = vec2( gRelief( gp + vec2( e, 0.0 ) ) - h, gRelief( gp + vec2( 0.0, e ) ) - h ) / e;
          groundRelief = h;
          // Straw catches the light on its tips and is dark between the stalks.
          diffuseColor.rgb *= 0.62 + h * 0.8;
          diffuseColor.rgb *= 0.9 + mid * 0.2;
          vec2 stone = gGravel( gp * 13.0 ) * smoothstep( 0.25, 0.6, vBare + ( mid - 0.5 ) * 0.5 );
          vec3 stoneCol = mix( vec3( 0.07, 0.07, 0.08 ), vec3( 0.3, 0.29, 0.27 ), stone.y * stone.y );
          diffuseColor.rgb = mix( diffuseColor.rgb, stoneCol, stone.x * 0.9 );
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize( normal - ( viewMatrix * vec4( groundSlope.x, 0.0, groundSlope.y, 0.0 ) ).xyz * 0.022 );`,
      );
  };
  mat.customProgramCacheKey = () => 'ground-detail';
  return mat;
}
