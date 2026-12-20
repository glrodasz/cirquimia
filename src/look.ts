import * as THREE from 'three';

/**
 * Visual style of the meadow. "Diorama" is the game's look: a photographed scale model (textured ground, hard sun, deep shadows, a narrow focus
 * band). "Bruma" is the earlier flat-shaded low-poly look; "Glade" is an experiment towards a warm,
 * painterly diorama (golden low sun, soft long shadows, lush grass tufts, wildflowers, fluffy crowns).
 * "Alba" sits between the two: Bruma's faceted low-poly meadow and cool, clean colours, seen through Diorama's lens
 * (thin focus band, wide blur), under a lower sun with deeper shadows, with Diorama's living water and fire glow.
 * Picked with ?look=diorama|alba|glade|bruma, then the last choice; switching reloads the page.
 */
export type LookName = 'bruma' | 'glade' | 'diorama' | 'alba';

const isLook = (v: string | null): v is LookName => v === 'bruma' || v === 'glade' || v === 'diorama' || v === 'alba';

// Renamed when Diorama became the default: a look saved before that (often Bruma, the old default) is forgotten,
// so everyone starts on Diorama and only a choice made since then is kept.
const STORE = 'cirquimia.look.v2';
const DEFAULT: LookName = 'diorama';

function pick(): LookName {
  const fromUrl = new URLSearchParams(location.search).get('look');
  if (isLook(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORE);
    return isLook(saved) ? saved : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export const LOOK: LookName = pick();
export const GLADE = LOOK === 'glade';
export const DIORAMA = LOOK === 'diorama';
export const ALBA = LOOK === 'alba';
/** Both experiments share the richer geometry: smooth ground, grass tufts, puffed crowns, rounded stones. */
export const RICH = GLADE || DIORAMA;

export function setLook(name: LookName) {
  try {
    localStorage.setItem(STORE, name);
  } catch {
    // Storage may be blocked; the URL below still carries the choice.
  }
  const url = new URL(location.href);
  url.searchParams.set('look', name);
  location.replace(url);
}

const color = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };
const SRGB = THREE.SRGBColorSpace;

/** Grey stone and rubble tints shift to sun-baked sandstone in Glade; anything else passes through. */
export function stoneTint(hex: THREE.ColorRepresentation): THREE.ColorRepresentation {
  if (!RICH) return hex;
  color.set(hex).getHSL(hsl, SRGB);
  if (DIORAMA) return hsl.s > 0.15 ? hex : color.setHSL(0.09, 0.1, 0.5 + (hsl.l - 0.55) * 0.9, SRGB).getHex();
  // Only greys: warm wood, embers and crystals keep their colour.
  if (hsl.s > 0.15) return hex;
  return color.setHSL(0.11, 0.3, 0.68 + (hsl.l - 0.55) * 0.8, SRGB).getHex();
}

/** Cool sage foliage turns to sunlit spring green in Glade, keeping each tint's light/dark variation. */
export function leafTint(hex: THREE.ColorRepresentation): THREE.ColorRepresentation {
  if (!RICH) return hex;
  color.set(hex).getHSL(hsl, SRGB);
  if (DIORAMA) return color.setHSL(0.26 + (hsl.h - 0.4) * 0.2, 0.42, 0.31 + (hsl.l - 0.42) * 0.6, SRGB).getHex();
  return color.setHSL(0.25 + (hsl.h - 0.4) * 0.3, 0.42, 0.42 + (hsl.l - 0.42) * 0.8, SRGB).getHex();
}
