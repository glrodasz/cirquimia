// Every strike of an element deals the same damage over the same ground, but it does not always break out the
// same way: each cast picks one of a few forms, never the one that element showed last.

export const EARTH_FORMS = ['cluster', 'cleft', 'row', 'crown'] as const;
export const FLUID_FORMS = ['burst', 'column', 'wave', 'crown'] as const;
export type EarthForm = (typeof EARTH_FORMS)[number];
export type FluidForm = (typeof FLUID_FORMS)[number];

const last = new Map<string, string>();

/** With `?dev&strike=wave` every strike that has that form uses it, to look at one form on its own. */
function forced(): string | null {
  if (typeof location === 'undefined') return null;
  const params = new URLSearchParams(location.search);
  return params.has('dev') ? params.get('strike') : null;
}

export function pickForm<T extends string>(key: string, forms: readonly T[], random: () => number = Math.random): T {
  const wanted = forced();
  if (wanted && (forms as readonly string[]).includes(wanted)) return wanted as T;
  const fresh = forms.filter((f) => f !== last.get(key));
  const form = fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
  last.set(key, form);
  return form;
}
