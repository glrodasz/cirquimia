// The kids' letter practice: each letter thrown calls an animal whose name starts with it, in the game's language;
// a number calls that many little animals. They are emoji, so every device already has them.

import type { Locale as Lang } from './i18n/locale';

export interface Animal {
  emoji: string;
  /** Its name as the child reads it: "Abeja", or "3 cerditos" for a number. */
  name: string;
  /** How many show (1 for a letter, the number itself for a digit). */
  count: number;
}

type Entry = [emoji: string, name: string];

const BY_LETTER: Record<Lang, Record<string, Entry>> = {
  es: {
    A: ['🐝', 'Abeja'], B: ['🐋', 'Ballena'], C: ['🐴', 'Caballo'], D: ['🐬', 'Delfín'], E: ['🐘', 'Elefante'], F: ['🦭', 'Foca'],
    G: ['🐈', 'Gato'], H: ['🐜', 'Hormiga'], I: ['🦎', 'Iguana'], J: ['🦒', 'Jirafa'], K: ['🐨', 'Koala'], L: ['🦁', 'León'],
    M: ['🐒', 'Mono'], N: ['🦦', 'Nutria'], O: ['🐻', 'Oso'], P: ['🦆', 'Pato'], Q: ['🦜', 'Quetzal'], R: ['🐸', 'Rana'],
    S: ['🐍', 'Serpiente'], T: ['🐢', 'Tortuga'], U: ['🦄', 'Unicornio'], V: ['🐄', 'Vaca'], W: ['🦌', 'Wapití'],
    X: ['🐕', 'Xoloitzcuintle'], Y: ['🐎', 'Yegua'], Z: ['🦊', 'Zorro'],
  },
  en: {
    A: ['🐜', 'Ant'], B: ['🐻', 'Bear'], C: ['🐈', 'Cat'], D: ['🐕', 'Dog'], E: ['🐘', 'Elephant'], F: ['🦊', 'Fox'],
    G: ['🦒', 'Giraffe'], H: ['🐎', 'Horse'], I: ['🦎', 'Iguana'], J: ['🐆', 'Jaguar'], K: ['🐨', 'Koala'], L: ['🦁', 'Lion'],
    M: ['🐒', 'Monkey'], N: ['🐦', 'Nightingale'], O: ['🦉', 'Owl'], P: ['🐖', 'Pig'], Q: ['🐝', 'Queen bee'], R: ['🐇', 'Rabbit'],
    S: ['🐍', 'Snake'], T: ['🐢', 'Turtle'], U: ['🦄', 'Unicorn'], V: ['🦅', 'Vulture'], W: ['🐋', 'Whale'],
    X: ['🐟', 'X-ray fish'], Y: ['🐃', 'Yak'], Z: ['🦓', 'Zebra'],
  },
};

/** For the numbers: that many of one little animal ("1 pollito", "2 peces"…). */
const BY_NUMBER: Record<Lang, Entry[]> = {
  es: [['🐥', 'pollito'], ['🐟', 'peces'], ['🐷', 'cerditos'], ['🐸', 'ranas'], ['🐝', 'abejas'], ['🐌', 'caracoles'], ['🐭', 'ratones'], ['🦋', 'mariposas'], ['🐞', 'mariquitas']],
  en: [['🐥', 'chick'], ['🐟', 'fish'], ['🐷', 'piglets'], ['🐸', 'frogs'], ['🐝', 'bees'], ['🐌', 'snails'], ['🐭', 'mice'], ['🦋', 'butterflies'], ['🐞', 'ladybugs']],
};

/** The animal (or animals) a letter or digit calls, in `lang`. */
export function animalFor(char: string, lang: Lang): Animal {
  const n = Number(char);
  if (n >= 1 && n <= 9) {
    const [emoji, name] = BY_NUMBER[lang][n - 1];
    return { emoji, name: `${n} ${name}`, count: n };
  }
  const [emoji, name] = BY_LETTER[lang][char];
  return { emoji, name, count: 1 };
}

const RUN = 650; // ms from the alchemist to the scarecrow
const STAY = 1700; // ms it stays there with its name
const GAP = 70; // ms between one animal of a number and the next

/**
 * The animal hops from the alchemist to just over the scarecrow (`from` and `to`, screen pixels), stays there under its name
 * (the letter it starts with in red) and fades. `arrived` fires when the first one gets there.
 */
export function showAnimal(animal: Animal, from: { x: number; y: number }, to: { x: number; y: number }, arrived: () => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = document.createElement('div');
  box.className = 'animal';
  const size = animal.count > 1 ? Math.max(26, 52 - animal.count * 3) : 64;
  // A number's animals line up in a row (two rows from six on), centred on the scarecrow.
  const perRow = animal.count > 5 ? Math.ceil(animal.count / 2) : animal.count;
  const step = size * 1.05;
  const rows = Math.ceil(animal.count / perRow);
  for (let i = 0; i < animal.count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? animal.count - perRow * row : perRow;
    const x = Math.min(Math.max(to.x + (i - perRow * row - (inRow - 1) / 2) * step, size / 2 + 6), innerWidth - size / 2 - 6);
    const y = to.y - (rows - 1 - row) * step;
    const one = document.createElement('span');
    one.className = 'one';
    one.textContent = animal.emoji;
    one.style.fontSize = `${size}px`;
    one.style.left = `${x}px`;
    one.style.top = `${y}px`;
    const dx = from.x - x;
    const dy = from.y - y;
    const hop = Math.max(60, Math.hypot(dx, dy) * 0.35);
    const delay = i * GAP;
    one.animate(
      still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.3)`, opacity: 0, easing: 'ease-out' },
            { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - hop}px)) scale(.9)`, opacity: 1, easing: 'ease-in' },
            { transform: 'translate(-50%, -50%) scale(1.25)', opacity: 1, offset: 0.82, easing: 'ease-out' },
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          ],
      { duration: RUN, delay, fill: 'backwards' },
    );
    if (!still) one.style.animationDelay = `${RUN + delay}ms`; // then it bobs where it stands
    box.append(one);
  }
  const name = document.createElement('div');
  name.className = 'name';
  const first = document.createElement('b');
  first.textContent = animal.name[0];
  name.append(first, animal.name.slice(1));
  name.style.left = `${Math.min(Math.max(to.x, 90), innerWidth - 90)}px`;
  // Over the animals, so the scarecrow rocking under them stays in sight.
  name.style.top = `${Math.max(64, to.y - (rows - 1) * step - size * 0.62 - 44)}px`;
  name.animate([{ opacity: 0, transform: 'translate(-50%, 6px) scale(.8)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }], {
    duration: 260,
    delay: RUN * 0.8,
    fill: 'backwards',
    easing: 'ease-out',
  });
  box.append(name);
  document.body.append(box);
  window.setTimeout(arrived, still ? 0 : RUN * 0.82);
  window.setTimeout(() => {
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).onfinish = () => box.remove();
  }, RUN + STAY + (animal.count - 1) * GAP);
}
