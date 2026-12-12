/**
 * Solid HUD icons in a 24×24 box: simplified silhouettes that read at a glance, inked in the grimoire's
 * black and red. They fill with currentColor (or a coat colour via the class) so the CSS picks the ink.
 */

const box = (inner: string, cls = '') => `<svg class="hud-icon${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;

/** One figure: round head and rounded shoulders, at (x, y) scaled by s from a 24-box figure. */
const figure = (x: number, s: number, cls: string) =>
  `<g class="${cls}" transform="translate(${x} ${24 - 24 * s}) scale(${s})"><circle cx="12" cy="7.2" r="3.9"/><path d="M4.2 21.5C4.2 16.4 7.6 12.8 12 12.8S19.8 16.4 19.8 21.5Z"/></g>`;

export function rivalsIcon(count: number) {
  if (count === 0)
    // Training: a target with a red bullseye (the old scarecrow read as a cross).
    return box(
      '<path class="ink" fill-rule="evenodd" d="M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM12 4.6A7.4 7.4 0 1 0 12 19.4A7.4 7.4 0 1 0 12 4.6Z"/>' +
        '<circle class="red" cx="12" cy="12" r="4"/>',
    );
  if (count === 1) return box(figure(0, 1, 'red'));
  if (count === 2) return box(figure(-3.6, 0.82, 'red') + figure(7.9, 0.82, 'green'));
  if (count === 3) return box(figure(-2.5, 0.6, 'red') + figure(4.8, 0.6, 'green') + figure(12.1, 0.6, 'plum'));
  return box(figure(-2.6, 0.5, 'red') + figure(2.9, 0.5, 'green') + figure(8.4, 0.5, 'plum') + figure(13.9, 0.5, 'ochre'));
}

/** Hardcore: a solid skull, hollow eyes and nose, three teeth. */
export function skullIcon() {
  return box(
    '<path class="ink" fill-rule="evenodd" d="M12 2C6.9 2 3.2 5.6 3.2 10.4C3.2 13.3 4.6 15.4 6.6 16.6V20.2C6.6 21.2 7.4 22 8.4 22H15.6C16.6 22 17.4 21.2 17.4 20.2V16.6C19.4 15.4 20.8 13.3 20.8 10.4C20.8 5.6 17.1 2 12 2Z' +
      'M8.6 9.2A2.3 2.3 0 1 0 8.6 13.8A2.3 2.3 0 1 0 8.6 9.2ZM15.4 9.2A2.3 2.3 0 1 0 15.4 13.8A2.3 2.3 0 1 0 15.4 9.2ZM12 14.2L10.6 16.8H13.4Z' +
      'M9.8 19H10.9V22H9.8ZM13.1 19H14.2V22H13.1Z"/>',
  );
}

/** The horde: a stone golem, square head sunk in broad shoulders, long arms with rock fists, glowing eyes. */
export function hordeIcon() {
  return box(
    '<path class="ink golem" fill-rule="evenodd" d="M9 2.5H15V6.4H18.6L21.4 9.2V15.6H18.2V11.6L17.4 11V14.8L16 16.4V21.5H13.2V17.4H10.8V21.5H8V16.4L6.6 14.8V11L5.8 11.6V15.6H2.6V9.2L5.4 6.4H9ZM10.2 3.9V5.1H11.4V3.9ZM12.6 3.9V5.1H13.8V3.9Z"/>' +
      '<rect class="red" x="10.2" y="3.9" width="1.2" height="1.2"/><rect class="red" x="12.6" y="3.9" width="1.2" height="1.2"/>',
  );
}

/** New game: two crossed swords, blades up. */
export function newGameIcon() {
  return box(
    '<path class="ink" d="M4.2 2.4 7.2 2.6 17 12.4 15.4 14 5.6 4.2ZM17.6 13.4 19 14.8 17.6 16.2 20.6 19.2 19.2 20.6 16.2 17.6 14.8 19 13.4 17.6Z"/>' +
      '<path class="ink" d="M19.8 2.4 16.8 2.6 11.6 7.8 13.2 9.4 18.4 4.2ZM8.8 12.3 6.4 14.8 5 13.4 3.6 14.8 6.4 17.6 3.4 20.6 4.8 22 7.8 19 10.6 21.8 12 20.4 10.6 19 13.1 16.5Z"/>',
  );
}

/** Four rising bars, solid up to the level, like a signal meter. */
export function levelIcon(filled: number) {
  return box(
    [0, 1, 2, 3]
      .map((i) => {
        const h = 6 + i * 4.3;
        return `<rect class="${i < filled ? 'ink' : 'faint'}" x="${2.6 + i * 5.1}" y="${21 - h}" width="3.6" height="${h}"/>`;
      })
      .join(''),
  );
}

/** An open book seen from above: two pages lifting from the spine. */
export function bookIcon() {
  return box(
    '<path class="ink" d="M11.1 6.3C8.6 4.8 5.6 4.4 2.4 5V18.8C5.6 18.2 8.6 18.6 11.1 20Z"/>' +
      '<path class="ink" d="M12.9 6.3C15.4 4.8 18.4 4.4 21.6 5V18.8C18.4 18.2 15.4 18.6 12.9 20Z"/>',
  );
}

export function questionIcon() {
  return box(
    '<path class="ink" fill-rule="evenodd" d="M6.6 8.6C6.6 5.4 9 3.2 12.2 3.2S17.6 5.2 17.6 8C17.6 10.1 16.4 11.2 15 12.2C13.9 13 13.6 13.5 13.6 14.6V15.4H10.3V14.3C10.3 12.4 11 11.4 12.6 10.2C13.7 9.4 14.2 8.9 14.2 8.1C14.2 7 13.4 6.3 12.1 6.3C10.8 6.3 9.9 7.2 9.9 8.6Z"/>' +
      '<rect class="ink" x="10.1" y="17.4" width="3.7" height="3.6"/>',
  );
}

/** A small solid "i" in a disc, for notes that explain a limit. */
export function infoIcon() {
  return '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M8 0.8A7.2 7.2 0 1 1 8 15.2A7.2 7.2 0 1 1 8 0.8ZM7 6.6H9V12.2H7ZM8 3.4A1.15 1.15 0 1 1 8 5.7A1.15 1.15 0 1 1 8 3.4Z"/></svg>';
}

/** The ranking cup: bowl with two handles on a stem and foot. */
export function trophyIcon() {
  return box(
    '<path class="ink" fill-rule="evenodd" d="M6.8 3H17.2V4.6H20.6V7.4C20.6 10 18.8 12 16.4 12.4C15.6 14 14.4 15 13 15.3V18H16V20H8V18H11V15.3C9.6 15 8.4 14 7.6 12.4C5.2 12 3.4 10 3.4 7.4V4.6H6.8ZM5.4 6.6V7.4C5.4 8.7 6.1 9.7 7.1 10.2C6.9 9.4 6.8 8.6 6.8 7.7V6.6ZM18.6 6.6H17.2V7.7C17.2 8.6 17.1 9.4 16.9 10.2C17.9 9.7 18.6 8.7 18.6 7.4Z"/>' +
      '<rect class="ink" x="6.5" y="20.6" width="11" height="1.6"/>',
  );
}

/** An hourglass: two bulbs between a top and a bottom bar, sand settling below. */
export function hourglassIcon() {
  return box(
    '<path class="ink" fill-rule="evenodd" d="M5 2H19V4H17.6C17.6 7.6 15.6 10.4 13.4 12C15.6 13.6 17.6 16.4 17.6 20H19V22H5V20H6.4C6.4 16.4 8.4 13.6 10.6 12C8.4 10.4 6.4 7.6 6.4 4H5ZM8.4 4C8.5 6.9 10.2 9.4 12 10.6C13.8 9.4 15.5 6.9 15.6 4Z"/>' +
      '<path class="ink" d="M12 15.2C10.2 15.9 8.8 17.6 8.5 20H15.5C15.2 17.6 13.8 15.9 12 15.2Z"/>',
  );
}

/* ---- Icons for the rest of the UI, in the same solid, simplified hand. ---- */

const solid = (d: string, cls = 'ink', view = '0 0 24 24') => `<svg viewBox="${view}" aria-hidden="true"><path class="${cls}" fill-rule="evenodd" d="${d}"/></svg>`;

/** A phone held upright: body with the screen cut out and a home dot. */
const PHONE = 'M8 2H16A1.5 1.5 0 0 1 17.5 3.5V20.5A1.5 1.5 0 0 1 16 22H8A1.5 1.5 0 0 1 6.5 20.5V3.5A1.5 1.5 0 0 1 8 2ZM8.5 4.5V17.5H15.5V4.5ZM12 18.9A.9.9 0 1 0 12 20.7A.9.9 0 1 0 12 18.9Z';
export const phoneIcon = (cls = '') => `<svg class="phone${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true"><path class="ink" fill-rule="evenodd" d="${PHONE}"/></svg>`;

/** The kind of device a score was played on, as a small glyph before its name on the ranking. */
const TABLET = 'M5.5 3H18.5A1.5 1.5 0 0 1 20 4.5V19.5A1.5 1.5 0 0 1 18.5 21H5.5A1.5 1.5 0 0 1 4 19.5V4.5A1.5 1.5 0 0 1 5.5 3ZM6 5V17.6H18V5ZM12 18.3A.85.85 0 1 0 12 20A.85.85 0 1 0 12 18.3Z';
const DESKTOP = 'M3.5 3.5H20.5A1.5 1.5 0 0 1 22 5V15.5A1.5 1.5 0 0 1 20.5 17H14.2L14.8 19.4H17V21H7V19.4H9.2L9.8 17H3.5A1.5 1.5 0 0 1 2 15.5V5A1.5 1.5 0 0 1 3.5 3.5ZM4 5.5V15H20V5.5Z';
export const deviceIcon = (category: string) =>
  `<svg class="device" viewBox="0 0 24 24" aria-hidden="true"><path class="ink" fill-rule="evenodd" d="${category === 'desktop' ? DESKTOP : category === 'tablet' ? TABLET : PHONE}"/></svg>`;

export const flameIcon = () => solid('M12 2.2C12.7 5.6 18 8 18 13.8A6 6 0 0 1 6 13.8C6 11 7.5 9.2 8.8 8C9 9.8 9.8 11 11 11.5C10.4 7.9 11.2 4.9 12 2.2ZM12 13.2C10.6 14.6 10 15.6 10 16.6A2 2 0 0 0 14 16.6C14 15.6 13.4 14.6 12 13.2Z', 'fire');
export const dropIcon = () => solid('M12 2.4C15.2 6.8 18.2 10.2 18.2 14.2A6.2 6.2 0 0 1 5.8 14.2C5.8 10.2 8.8 6.8 12 2.4ZM8.6 14.4A3.4 3.4 0 0 0 11 17.6L11.4 16.3A2.1 2.1 0 0 1 9.9 14.4Z', 'water');
export const crossIcon = () => solid('M5.6 3.5 12 9.9 18.4 3.5 20.5 5.6 14.1 12 20.5 18.4 18.4 20.5 12 14.1 5.6 20.5 3.5 18.4 9.9 12 3.5 5.6Z', 'cross');
/** A rune circle: a ring around a four-pointed spark. */
export const runeIcon = () => solid('M12 2.8A9.2 9.2 0 1 1 12 21.2A9.2 9.2 0 1 1 12 2.8ZM12 5A7 7 0 1 0 12 19A7 7 0 1 0 12 5ZM12 7.6 13.2 10.8 16.4 12 13.2 13.2 12 16.4 10.8 13.2 7.6 12 10.8 10.8Z');
/** A blunt arrow pointing down, for "here" markers on the meadow and the HUD. */
/** Two stacked chevrons pointing down (the tutorial's "this one" over the rival); they bounce in turn (CSS). */
export const downChevrons = () =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" class="chevrons"><path d="M5 3.5 12 9.5 19 3.5"/><path d="M5 11.5 12 17.5 19 11.5"/></svg>';

export const downArrow = () => solid('M9.6 2H14.4V12.6H19.6L12 22 4.4 12.6H9.6Z', 'ink');
/** The transmutation seal on the graphics-card notice: a ring around a triangle with a circle cut in it. */
export const sealIcon = () =>
  `<svg class="gpu-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill-rule="evenodd" d="M24 4.5A19.5 19.5 0 1 1 24 43.5A19.5 19.5 0 1 1 24 4.5ZM24 7.2A16.8 16.8 0 1 0 24 40.8A16.8 16.8 0 1 0 24 7.2ZM24 11 37.2 34.4H10.8ZM24 20.2A5 5 0 1 0 24 30.2A5 5 0 1 0 24 20.2Z"/></svg>`;
/* ---- Book divider tab icons: small solid marks that sit before each tab's label, inked like the label. ---- */
/** Symbols: a transmutation circle, a ring round a triangle with a circle cut in it. */
export const circleTabIcon = () =>
  solid('M12 1.5A10.5 10.5 0 1 1 12 22.5A10.5 10.5 0 1 1 12 1.5ZM12 3.4A8.6 8.6 0 1 0 12 20.6A8.6 8.6 0 1 0 12 3.4ZM12 5.2 18.4 16.6H5.6ZM12 10.6A2.5 2.5 0 1 0 12 15.6A2.5 2.5 0 1 0 12 10.6Z');
/** How to play: a quill, since every lesson ends in drawing a symbol. */
export const quillTabIcon = () =>
  solid('M21 2.6C14.4 3 8.6 7.6 7 15.4L8.6 17C16.4 15.4 21 9.6 21 2.6ZM18.6 5.2 8.9 14.9 9.3 15.3 19 5.6ZM7.3 16.2 8 16.9 3.9 21.4H2.6V20.1Z');
/** Meadow: a tiered pine on a short trunk. */
export const pineTabIcon = () => solid('M12 1.8 17.2 8.8H14.6L19 15H13.2V19.6H15.2V21.8H8.8V19.6H10.8V15H5L9.4 8.8H6.8Z');
/** Data: a written page with a folded corner. */
export const pageTabIcon = () =>
  solid('M4.8 1.8H14.6L19.2 6.4V22.2H4.8ZM14.1 3.4V6.9H17.6ZM7.8 10H16.2V11.6H7.8ZM7.8 13.6H16.2V15.2H7.8ZM7.8 17.2H13V18.8H7.8Z');
/** Tests: an alchemist's flask, half full. */
export const flaskTabIcon = () =>
  solid('M8.6 1.8H15.4V3.8H14.2V8.9L19.8 18.6C20.7 20.2 19.6 22.2 17.8 22.2H6.2C4.4 22.2 3.3 20.2 4.2 18.6L9.8 8.9V3.8H8.6ZM11.4 3.8V9.4L5.9 18.9C5.6 19.5 5.9 20.4 6.6 20.4H17.4C18.1 20.4 18.4 19.5 18.1 18.9L12.6 9.4V3.8ZM8.6 14.4H15.4L17.2 17.6C17.5 18.1 17.2 18.8 16.6 18.8H7.4C6.8 18.8 6.5 18.1 6.8 17.6Z');

/** Language: a globe, ring with a meridian and three parallels, drawn in the tab's ink. */
export const globeTabIcon = () =>
  `<svg class="globe" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.3"/><ellipse cx="12" cy="12" rx="4.1" ry="9.3"/><path d="M2.7 12H21.3M4.3 7.2H19.7M4.3 16.8H19.7"/></g></svg>`;

/** A gear: toothed wheel with a hole. */
export const gearIcon = () =>
  solid('M19.4 13A7.6 7.6 0 0 0 19.4 11L21.4 9.4 19.4 6 17 7A7.4 7.4 0 0 0 15.3 6L15 3.5H11L10.6 6A7.4 7.4 0 0 0 8.9 7L6.5 6 4.5 9.4 6.5 11A7.6 7.6 0 0 0 6.5 13L4.5 14.6 6.5 18 8.9 17A7.4 7.4 0 0 0 10.6 18L11 20.5H15L15.4 18A7.4 7.4 0 0 0 17.1 17L19.5 18 21.5 14.6ZM12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9Z');

/** The networks' own marks for their share buttons (shapes from Simple Icons, CC0), filled with currentColor. */
const brand = (d: string) => `<svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const xLogo = () =>
  brand('M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z');
export const discordLogo = () =>
  brand(
    'M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z',
  );
export const blueskyLogo = () =>
  brand('M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z');
export const threadsLogo = () =>
  brand('M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z');
export const mastodonLogo = () =>
  brand('M23.268 5.313c-.35-2.578-2.617-4.61-5.304-5.004C17.51.242 15.792 0 11.813 0h-.03c-3.98 0-4.835.242-5.288.309C3.882.692 1.496 2.518.917 5.127.64 6.412.61 7.837.661 9.143c.074 1.874.088 3.745.26 5.611.118 1.24.325 2.47.62 3.68.55 2.237 2.777 4.098 4.96 4.857 2.336.792 4.849.923 7.256.38.265-.061.527-.132.786-.213.585-.184 1.27-.39 1.774-.753a.057.057 0 0 0 .023-.043v-1.809a.052.052 0 0 0-.02-.041.053.053 0 0 0-.046-.01 20.282 20.282 0 0 1-4.709.545c-2.73 0-3.463-1.284-3.674-1.818a5.593 5.593 0 0 1-.319-1.433.053.053 0 0 1 .066-.054c1.517.363 3.072.546 4.632.546.376 0 .75 0 1.125-.01 1.57-.044 3.224-.124 4.768-.422.038-.008.077-.015.11-.024 2.435-.464 4.753-1.92 4.989-5.604.008-.145.03-1.52.03-1.67.002-.512.167-3.63-.024-5.545zm-3.748 9.195h-2.561V8.29c0-1.309-.55-1.976-1.67-1.976-1.23 0-1.846.79-1.846 2.35v3.403h-2.546V8.663c0-1.56-.617-2.35-1.848-2.35-1.112 0-1.668.668-1.67 1.977v6.218H4.822V8.102c0-1.31.337-2.35 1.011-3.12.696-.77 1.608-1.164 2.74-1.164 1.311 0 2.302.5 2.962 1.498l.638 1.06.638-1.06c.66-.999 1.65-1.498 2.96-1.498 1.13 0 2.043.395 2.74 1.164.675.77 1.012 1.81 1.012 3.12z');
export const whatsappLogo = () =>
  brand('M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z');
export const telegramLogo = () =>
  brand('M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z');
/** Save the image: an arrow down into a tray. */
/** A chain link: copy the post and its link. */
export const linkIcon = () =>
  brand('M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1ZM8 13h8v-2H8v2Zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5Z');
/** A tick: done. */
export const checkIcon = () => brand('M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4Z');
export const saveIcon = () => brand('M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3V3ZM4 18h16v2.4H4Z');

/** A speaker: with sound waves when on, with a red cross when muted. */
export function soundIcon(on: boolean) {
  const speaker = '<path class="ink" d="M3 9H7.2L12.6 4.4V19.6L7.2 15H3Z"/>';
  return box(
    speaker +
      (on
        ? '<path class="ink" d="M15.2 8.6A4.6 4.6 0 0 1 15.2 15.4L13.9 14.1A2.8 2.8 0 0 0 13.9 9.9Z"/>' +
          '<path class="ink" d="M17.6 6.2A8 8 0 0 1 17.6 17.8L16.3 16.5A6.2 6.2 0 0 0 16.3 7.5Z"/>'
        : '<path class="red" d="M15 8.4L16.3 7.1L18.6 9.4L20.9 7.1L22.2 8.4L19.9 10.7L22.2 13L20.9 14.3L18.6 12L16.3 14.3L15 13L17.3 10.7Z"/>'),
  );
}

/** The kids' letter practice: a capital A beside a small b and c, like the first page of a primer. */
export function lettersIcon() {
  return box(
    '<text class="ink" x="8.2" y="19" text-anchor="middle" font-family="Georgia, \'Times New Roman\', serif" font-weight="700" font-size="19">A</text>' +
      '<text class="red" x="18.6" y="12" text-anchor="middle" font-family="Georgia, \'Times New Roman\', serif" font-weight="700" font-size="10.5">b</text>' +
      '<text class="ink" x="18.6" y="20.6" text-anchor="middle" font-family="Georgia, \'Times New Roman\', serif" font-weight="700" font-size="10.5">c</text>',
  );
}
