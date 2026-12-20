// The kids' letter practice: each letter thrown calls an animal whose name starts with it, in the game's language;
// a number calls that many little animals. They are emoji, so every device already has them.

import type { Locale as Lang } from './i18n/locale';
import { KANJI_INFO } from './kanji';
import { romajiOf } from './letterShapes';

export interface Animal {
  emoji: string;
  /** Its name as the child reads it: "Abeja", or "3 cerditos" for a number. */
  name: string;
  /** How many show (1 for a letter, the number itself for a digit). */
  count: number;
  /** A kana's animal: how its name is read, in Latin letters ("Inu"), shown small under it. */
  reading?: string;
  /** How many letters at the start of the reading are the kana just written ("I" of "Inu", "Ki" of "Kitsune"). */
  syllable?: number;
  /** A kanji: what it means, in the game's language, after its reading. */
  meaning?: string;
}

type Entry = [emoji: string, name: string, reading?: string];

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

/**
 * For the kana: an animal whose Japanese name starts with it, the same whatever the game's language. Written in
 * hiragana here; katakana shows the same name in katakana. No Japanese word starts with を or ん: を takes the
 * mandarin duck's old spelling (をしどり, today おしどり), and ん just leaves a paw print. Each comes with how it is
 * read (Hepburn), shown small under the name.
 */
const BY_KANA: Record<string, Entry> = {
  あ: ['🐜', 'あり', 'Ari'], い: ['🐕', 'いぬ', 'Inu'], う: ['🐇', 'うさぎ', 'Usagi'], え: ['🦐', 'えび', 'Ebi'], お: ['🐺', 'おおかみ', 'Ōkami'],
  か: ['🐢', 'かめ', 'Kame'], き: ['🦊', 'きつね', 'Kitsune'], く: ['🐻', 'くま', 'Kuma'], け: ['🐛', 'けむし', 'Kemushi'], こ: ['🐨', 'こあら', 'Koara'],
  さ: ['🐒', 'さる', 'Saru'], し: ['🦌', 'しか', 'Shika'], す: ['🐦', 'すずめ', 'Suzume'], せ: ['🦜', 'せきせいいんこ', 'Sekisei inko'], そ: ['🐟', 'そうぎょ', 'Sōgyo'],
  た: ['🦝', 'たぬき', 'Tanuki'], ち: ['🦋', 'ちょう', 'Chō'], つ: ['🐦', 'つばめ', 'Tsubame'], て: ['🐞', 'てんとうむし', 'Tentōmushi'], と: ['🐅', 'とら', 'Tora'],
  な: ['🦥', 'なまけもの', 'Namakemono'], に: ['🐓', 'にわとり', 'Niwatori'], ぬ: ['🐃', 'ぬー', 'Nū'], ね: ['🐈', 'ねこ', 'Neko'], の: ['🐇', 'のうさぎ', 'Nousagi'],
  は: ['🐝', 'はち', 'Hachi'], ひ: ['🐑', 'ひつじ', 'Hitsuji'], ふ: ['🦉', 'ふくろう', 'Fukurō'], へ: ['🐍', 'へび', 'Hebi'], ほ: ['🐻‍❄️', 'ほっきょくぐま', 'Hokkyokuguma'],
  ま: ['🦣', 'まんもす', 'Manmosu'], み: ['🪱', 'みみず', 'Mimizu'], む: ['🐿️', 'むささび', 'Musasabi'], め: ['🐠', 'めだか', 'Medaka'], も: ['🐹', 'もるもっと', 'Morumotto'],
  や: ['🐐', 'やぎ', 'Yagi'], ゆ: ['🐆', 'ゆきひょう', 'Yukihyō'], よ: ['🐦', 'よたか', 'Yotaka'],
  ら: ['🦁', 'らいおん', 'Raion'], り: ['🐿️', 'りす', 'Risu'], る: ['🐦', 'るりびたき', 'Ruribitaki'], れ: ['🐼', 'れっさーぱんだ', 'Ressā panda'], ろ: ['🐴', 'ろば', 'Roba'],
  わ: ['🐊', 'わに', 'Wani'], を: ['🦆', 'をしどり', 'Oshidori'], ん: ['🐾', 'ん', 'N'],
};
const KATA = 0x60; // from a hiragana to its katakana
const toKatakana = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + KATA));

/** The animal (or animals) a letter, digit or kana calls; `lang` is the game's language (the kana's are always Japanese). */
export function animalFor(char: string, lang: Lang): Animal {
  // A kanji calls a picture of what it means, under the kanji itself, its reading and its meaning.
  const kanji = KANJI_INFO[char];
  if (kanji) return { emoji: kanji[0], name: char, count: 1, reading: kanji[1], syllable: kanji[1].length, meaning: kanji[lang === 'es' ? 2 : 3] };
  const hira = char >= 'ァ' && char <= 'ヶ' ? String.fromCharCode(char.charCodeAt(0) - KATA) : char;
  const kana = BY_KANA[hira];
  if (kana) {
    // The kana's own reading at the start of the name's: "shi" of "Shika". Where a sound changes it (ち in ちょう is
    // "ch" of "Chō", を is read "o"), as much as they share, and at least the first letter.
    const plain = (kana[2] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const own = romajiOf(char);
    let shared = 0;
    while (shared < own.length && plain[shared] === own[shared]) shared++;
    return { emoji: kana[0], name: hira === char ? kana[1] : toKatakana(kana[1]), count: 1, reading: kana[2], syllable: Math.max(1, shared) };
  }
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
  name.style.top = `${Math.max(64, to.y - (rows - 1) * step - size * 0.62 - 44 - (animal.meaning ? 18 : 0))}px`; // a kanji's card is a line taller
  name.animate([{ opacity: 0, transform: 'translate(-50%, 6px) scale(.8)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }], {
    duration: 260,
    delay: RUN * 0.8,
    fill: 'backwards',
    easing: 'ease-out',
  });
  if (animal.reading) {
    const reading = document.createElement('small');
    const own = document.createElement('b');
    own.textContent = animal.reading.slice(0, animal.syllable ?? 1);
    reading.append(own, animal.reading.slice(animal.syllable ?? 1));
    name.append(reading);
    // A kanji's meaning has its own line, under the reading.
    if (animal.meaning) {
      const meaning = document.createElement('small');
      meaning.className = 'meaning';
      meaning.textContent = animal.meaning;
      name.append(meaning);
    }
  }
  box.append(name);
  document.body.append(box);
  window.setTimeout(arrived, still ? 0 : RUN * 0.82);
  window.setTimeout(() => {
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).onfinish = () => box.remove();
  }, RUN + STAY + (animal.count - 1) * GAP);
}
