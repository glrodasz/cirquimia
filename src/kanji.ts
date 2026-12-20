// The writing practice's kanji (the 80 of the first school year): what each one means, how it is read on its own, and
// a picture for it. No imports, so the shapes and the animals can both read it.

/** [picture, reading (Hepburn), meaning in Spanish, meaning in English]. */
export type KanjiEntry = [emoji: string, reading: string, es: string, en: string];

export const KANJI_INFO: Record<string, KanjiEntry> = {
  一: ['1️⃣', 'Ichi', 'uno', 'one'], 二: ['2️⃣', 'Ni', 'dos', 'two'], 三: ['3️⃣', 'San', 'tres', 'three'], 四: ['4️⃣', 'Yon', 'cuatro', 'four'],
  五: ['5️⃣', 'Go', 'cinco', 'five'], 六: ['6️⃣', 'Roku', 'seis', 'six'], 七: ['7️⃣', 'Nana', 'siete', 'seven'], 八: ['8️⃣', 'Hachi', 'ocho', 'eight'],
  九: ['9️⃣', 'Kyū', 'nueve', 'nine'], 十: ['🔟', 'Jū', 'diez', 'ten'], 百: ['💯', 'Hyaku', 'cien', 'hundred'], 千: ['🔢', 'Sen', 'mil', 'thousand'],
  上: ['⬆️', 'Ue', 'arriba', 'up'], 下: ['⬇️', 'Shita', 'abajo', 'down'], 左: ['👈', 'Hidari', 'izquierda', 'left'], 右: ['👉', 'Migi', 'derecha', 'right'],
  中: ['🎯', 'Naka', 'dentro', 'inside'], 大: ['🐘', 'Ōkii', 'grande', 'big'], 小: ['🐭', 'Chiisai', 'pequeño', 'small'],
  月: ['🌙', 'Tsuki', 'luna', 'moon'], 日: ['☀️', 'Hi', 'sol', 'sun'], 年: ['📅', 'Toshi', 'año', 'year'], 早: ['⏰', 'Hayai', 'temprano', 'early'],
  木: ['🌳', 'Ki', 'árbol', 'tree'], 林: ['🌳', 'Hayashi', 'arboleda', 'grove'], 森: ['🌲', 'Mori', 'bosque', 'forest'],
  山: ['⛰️', 'Yama', 'montaña', 'mountain'], 川: ['🏞️', 'Kawa', 'río', 'river'], 土: ['🟫', 'Tsuchi', 'tierra', 'soil'], 空: ['☁️', 'Sora', 'cielo', 'sky'],
  田: ['🌾', 'Ta', 'arrozal', 'rice field'], 天: ['🌌', 'Ten', 'firmamento', 'heaven'], 生: ['🌱', 'Sei', 'vida', 'life'],
  花: ['🌸', 'Hana', 'flor', 'flower'], 草: ['🌿', 'Kusa', 'hierba', 'grass'], 虫: ['🐛', 'Mushi', 'insecto', 'bug'], 犬: ['🐕', 'Inu', 'perro', 'dog'],
  人: ['🧍', 'Hito', 'persona', 'person'], 名: ['🏷️', 'Na', 'nombre', 'name'], 女: ['👩', 'Onna', 'mujer', 'woman'], 男: ['👨', 'Otoko', 'hombre', 'man'],
  子: ['👶', 'Ko', 'niño', 'child'], 目: ['👁️', 'Me', 'ojo', 'eye'], 耳: ['👂', 'Mimi', 'oreja', 'ear'], 口: ['👄', 'Kuchi', 'boca', 'mouth'],
  手: ['✋', 'Te', 'mano', 'hand'], 足: ['🦶', 'Ashi', 'pie', 'foot'], 見: ['👀', 'Miru', 'ver', 'to see'], 音: ['🔔', 'Oto', 'sonido', 'sound'],
  力: ['💪', 'Chikara', 'fuerza', 'strength'], 気: ['💨', 'Ki', 'energía', 'spirit'], 円: ['💴', 'En', 'yen', 'yen'], 入: ['📥', 'Hairu', 'entrar', 'to enter'],
  出: ['🚪', 'Deru', 'salir', 'to go out'], 立: ['🕴️', 'Tatsu', 'estar de pie', 'to stand'], 休: ['😴', 'Yasumu', 'descansar', 'to rest'],
  先: ['⏩', 'Saki', 'delante', 'ahead'], 夕: ['🌇', 'Yū', 'atardecer', 'evening'], 本: ['📖', 'Hon', 'libro', 'book'], 文: ['📜', 'Bun', 'texto', 'writing'],
  字: ['🔤', 'Ji', 'letra', 'character'], 学: ['🎓', 'Gaku', 'estudio', 'study'], 校: ['🏫', 'Kō', 'escuela', 'school'], 村: ['🏘️', 'Mura', 'pueblo', 'village'],
  町: ['🏙️', 'Machi', 'ciudad', 'town'], 王: ['👑', 'Ō', 'rey', 'king'], 玉: ['🔮', 'Tama', 'esfera', 'ball'], 石: ['🪨', 'Ishi', 'piedra', 'stone'],
  竹: ['🎋', 'Take', 'bambú', 'bamboo'], 糸: ['🧵', 'Ito', 'hilo', 'thread'], 貝: ['🐚', 'Kai', 'concha', 'shell'], 車: ['🚗', 'Kuruma', 'coche', 'car'],
  金: ['🪙', 'Kin', 'oro', 'gold'], 雨: ['🌧️', 'Ame', 'lluvia', 'rain'], 赤: ['🔴', 'Aka', 'rojo', 'red'], 青: ['🔵', 'Ao', 'azul', 'blue'],
  白: ['⚪', 'Shiro', 'blanco', 'white'], 水: ['💧', 'Mizu', 'agua', 'water'], 火: ['🔥', 'Hi', 'fuego', 'fire'], 正: ['✅', 'Tadashii', 'correcto', 'correct'],
};
