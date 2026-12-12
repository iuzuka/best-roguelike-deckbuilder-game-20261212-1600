// Kartu Lentera — every card in the game: its definition, and the deck
// operations (build a starter deck, draw, discard, exhaust). One job:
// cards and the piles they move through. Names are original.
export const CARD_KIND = { ATTACK: 'attack', SKILL: 'skill', POWER: 'power' };

// id -> definition. damage/block numbers are the base values; combat applies
// strength, minyak and weaken on top of them.
export const CARDS = {
  tebasan: {
    id: 'tebasan', name: 'Tebasan Lentera', cost: 1, kind: CARD_KIND.ATTACK,
    damage: 6, target: 'enemy',
    text: 'Serang 6.', color: '#ffb347', glyph: '⚔',
  },
  api: {
    id: 'api', name: 'Api Menari', cost: 1, kind: CARD_KIND.ATTACK,
    damage: 4, hits: 2, target: 'enemy',
    text: 'Serang 4, dua kali.', color: '#ff7a2f', glyph: '🔥',
  },
  tusuk: {
    id: 'tusuk', name: 'Tusuk Kabut', cost: 2, kind: CARD_KIND.ATTACK,
    damage: 9, target: 'enemy',
    text: 'Serang 9.', color: '#c792ff', glyph: '🗡',
  },
  bara: {
    id: 'bara', name: 'Bara Terakhir', cost: 3, kind: CARD_KIND.ATTACK,
    damage: 12, exhaust: true, target: 'enemy',
    text: 'Serang 12. Habis pakai.', color: '#ff5d5d', glyph: '💥',
  },
  percikan: {
    id: 'percikan', name: 'Percikan', cost: 1, kind: CARD_KIND.ATTACK,
    damage: 3, target: 'all',
    text: 'Serang 3 ke SEMUA musuh.', color: '#ff9d5c', glyph: '✦',
  },
  perisai: {
    id: 'perisai', name: 'Perisai Api', cost: 1, kind: CARD_KIND.SKILL,
    block: 5, target: 'self',
    text: 'Blok 5.', color: '#6ec6ff', glyph: '🛡',
  },
  dinding: {
    id: 'dinding', name: 'Dinding Asap', cost: 2, kind: CARD_KIND.SKILL,
    block: 9, target: 'self',
    text: 'Blok 9.', color: '#7db8e8', glyph: '▣',
  },
  isi: {
    id: 'isi', name: 'Isi Lentera', cost: 0, kind: CARD_KIND.SKILL,
    energy: 2, target: 'self',
    text: 'Dapat 2 energi.', color: '#ffd76a', glyph: '🏮',
  },
  tarik: {
    id: 'tarik', name: 'Tarik Napas', cost: 0, kind: CARD_KIND.SKILL,
    draw: 2, target: 'self',
    text: 'Ambil 2 kartu.', color: '#7ddc8a', glyph: '↻',
  },
  minyak: {
    id: 'minyak', name: 'Minyak Panas', cost: 1, kind: CARD_KIND.SKILL,
    oil: 4, target: 'self',
    text: 'Serangan berikut +4.', color: '#ffb347', glyph: '🛢',
  },
  jerat: {
    id: 'jerat', name: 'Jerat Akar', cost: 1, kind: CARD_KIND.SKILL,
    weakenEnemy: 3, target: 'enemy',
    text: 'Musuh -3 kekuatan.', color: '#7ddc8a', glyph: '🌿',
  },
  pulih: {
    id: 'pulih', name: 'Pulih', cost: 1, kind: CARD_KIND.SKILL,
    heal: 5, exhaust: true, target: 'self',
    text: 'Pulih 5 HP. Habis pakai.', color: '#ff8fb3', glyph: '♥',
  },
  gema: {
    id: 'gema', name: 'Gema', cost: 1, kind: CARD_KIND.SKILL,
    echo: true, target: 'self',
    text: 'Ulangi kartu terakhir yang kau mainkan.', color: '#c792ff', glyph: '♪',
  },
  badai: {
    id: 'badai', name: 'Badai Kunang', cost: 2, kind: CARD_KIND.ATTACK,
    damage: 5, hits: 2, target: 'all',
    text: 'Serang 5, dua kali, ke SEMUA musuh.', color: '#ffd76a', glyph: '☄',
  },
};

/** The starter deck: 10 cards. */
export function starterDeck() {
  return [
    'tebasan', 'tebasan', 'tebasan', 'tebasan',
    'perisai', 'perisai', 'perisai',
    'tarik', 'api', 'isi',
  ];
}

/** Cards offered as rewards after a fight (weighted pool, no duplicates of rares). */
export const REWARD_POOL = [
  'tebasan', 'tebasan', 'perisai', 'perisai', 'api', 'tusuk', 'dinding',
  'isi', 'tarik', 'minyak', 'jerat', 'percikan', 'pulih', 'gema', 'bara', 'badai',
];

export function cardById(id) {
  return CARDS[id];
}

/** A fresh pile object for a combat: { draw, hand, discard, exhaust }. */
export function newPiles(deck, rng, shuffleFn) {
  const draw = shuffleFn(rng, deck.slice());
  return { draw, hand: [], discard: [], exhaust: [] };
}

/** Draw `n` cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(piles, n, rng, shuffleFn) {
  for (let i = 0; i < n; i += 1) {
    if (piles.draw.length === 0) {
      if (piles.discard.length === 0) return;
      piles.draw = shuffleFn(rng, piles.discard);
      piles.discard = [];
    }
    piles.hand.push(piles.draw.pop());
  }
}

/** Move a card from hand to discard (or exhaust) by hand index. */
export function playCardFromHand(piles, handIndex) {
  const [id] = piles.hand.splice(handIndex, 1);
  if (CARDS[id].exhaust) piles.exhaust.push(id);
  else piles.discard.push(id);
  return id;
}
