// Kartu Lentera — every enemy: its definition and how it picks its next
// intent. One job: enemies and their intentions. Names are original.
export const INTENT = {
  ATTACK: 'attack',
  BLOCK: 'block',
  BUFF: 'buff',
  WEAKEN: 'weaken',
  SUMMON: 'summon',
};

// id -> definition. `moves` is the weighted list of intents the enemy may pick.
export const ENEMIES = {
  kunang: {
    id: 'kunang', name: 'Kunang Raksasa', hp: 24, color: '#ffd76a', glyph: '✦',
    moves: [
      { type: INTENT.ATTACK, value: 5, weight: 3 },
      { type: INTENT.BLOCK, value: 5, weight: 1 },
      { type: INTENT.ATTACK, value: 7, weight: 2 },
    ],
  },
  bayang: {
    id: 'bayang', name: 'Bayang Kabut', hp: 30, color: '#8a8fa8', glyph: '☁',
    moves: [
      { type: INTENT.ATTACK, value: 7, weight: 2 },
      { type: INTENT.WEAKEN, value: 2, weight: 1 },
      { type: INTENT.ATTACK, value: 6, weight: 2 },
    ],
  },
  laba: {
    id: 'laba', name: 'Laba-Laba Lentera', hp: 34, color: '#ff8fb3', glyph: '🕷',
    moves: [
      { type: INTENT.ATTACK, value: 4, hits: 2, weight: 3 },
      { type: INTENT.BLOCK, value: 7, weight: 1 },
      { type: INTENT.ATTACK, value: 8, weight: 2 },
    ],
  },
  gagak: {
    id: 'gagak', name: 'Gagak Besi', hp: 40, color: '#6ec6ff', glyph: '🦅',
    moves: [
      { type: INTENT.ATTACK, value: 9, weight: 2 },
      { type: INTENT.BUFF, value: 2, weight: 1 },
      { type: INTENT.ATTACK, value: 6, weight: 2 },
    ],
  },
  penjaga: {
    id: 'penjaga', name: 'Penjaga Menara', hp: 56, color: '#c792ff', glyph: '♜',
    elite: true,
    moves: [
      { type: INTENT.ATTACK, value: 8, weight: 2 },
      { type: INTENT.BLOCK, value: 9, weight: 1 },
      { type: INTENT.BUFF, value: 3, weight: 1 },
      { type: INTENT.ATTACK, value: 11, weight: 2 },
    ],
  },
  ratu: {
    id: 'ratu', name: 'Ratu Kabut', hp: 72, color: '#ff5d5d', glyph: '👑',
    boss: true,
    moves: [
      { type: INTENT.ATTACK, value: 10, weight: 2 },
      { type: INTENT.SUMMON, value: 1, weight: 1 },
      { type: INTENT.BLOCK, value: 12, weight: 1 },
      { type: INTENT.BUFF, value: 2, weight: 1 },
      { type: INTENT.ATTACK, value: 7, hits: 2, weight: 2 },
    ],
  },
  kunangKecil: {
    id: 'kunangKecil', name: 'Kunang Kecil', hp: 10, color: '#ffd76a', glyph: '·',
    moves: [
      { type: INTENT.ATTACK, value: 3, weight: 3 },
      { type: INTENT.ATTACK, value: 4, weight: 1 },
    ],
  },
};

/** Which enemies a room spawns. `kind`: battle | elite | boss. */
export function spawnFor(kind, rng) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  if (kind === 'boss') return [makeEnemy('ratu')];
  if (kind === 'elite') return [makeEnemy('penjaga')];
  const table = [
    ['kunang'],
    ['bayang'],
    ['laba'],
    ['gagak'],
    ['kunang', 'kunang'],
    ['bayang', 'kunang'],
    ['laba', 'kunang'],
    ['gagak', 'bayang'],
  ];
  return pick(table).map((id) => makeEnemy(id));
}

export function makeEnemy(id) {
  const def = ENEMIES[id];
  return {
    id, name: def.name, color: def.color, glyph: def.glyph,
    hp: def.hp, maxHp: def.hp, block: 0, strength: 0,
    elite: !!def.elite, boss: !!def.boss, alive: true, intent: null,
  };
}

/** Roll a fresh intent for an enemy, never repeating its last one twice in a row. */
export function rollIntent(enemy, rng) {
  const def = ENEMIES[enemy.id];
  const moves = def.moves;
  let total = 0;
  for (const m of moves) total += m.weight;
  let roll = rng() * total;
  let chosen = moves[0];
  for (const m of moves) {
    roll -= m.weight;
    if (roll <= 0) { chosen = m; break; }
  }
  if (enemy.intent && chosen.type === enemy.intent.type && moves.length > 1) {
    chosen = moves[(moves.indexOf(chosen) + 1) % moves.length];
  }
  enemy.intent = { type: chosen.type, value: chosen.value, hits: chosen.hits || 1 };
}

/** Human-readable intent line, e.g. "Serang 8" / "Blok 9" / "Kuat +3". */
export function intentLabel(intent) {
  if (!intent) return '';
  if (intent.type === INTENT.ATTACK) {
    return intent.hits > 1 ? `Serang ${intent.value}×${intent.hits}` : `Serang ${intent.value}`;
  }
  if (intent.type === INTENT.BLOCK) return `Blok ${intent.value}`;
  if (intent.type === INTENT.BUFF) return `Kuat +${intent.value}`;
  if (intent.type === INTENT.WEAKEN) return `Lemahkan ${intent.value}`;
  if (intent.type === INTENT.SUMMON) return `Panggil kunang`;
  return '';
}
