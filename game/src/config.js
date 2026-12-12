// Kartu Lentera — shared constants: canvas size, palette, tuning knobs.
// One job: every number the other modules agree on lives here.
export const VIEW = { width: 1280, height: 720 };

export const PALETTE = {
  night: '#0d1026',
  night2: '#171a38',
  panel: '#1d2142',
  panelEdge: '#3a3f6e',
  amber: '#ffb347',
  ember: '#ff7a2f',
  gold: '#ffd76a',
  parchment: '#f2e3c0',
  ink: '#241d12',
  green: '#7ddc8a',
  red: '#ff5d5d',
  blue: '#6ec6ff',
  purple: '#c792ff',
  grey: '#8a8fa8',
  white: '#ffffff',
};

export const PLAYER = {
  maxHp: 60,
  startEnergy: 3,
  handSize: 5,
  startGold: 0,
};

export const COMBAT = {
  enemyAreaY: 150,
  playerX: 300,
  playerY: 330,
  cardWidth: 150,
  cardHeight: 200,
  handY: 470,
};

export const MAP = {
  layers: 5,
  bossLayer: 4,
};

export const STORAGE_BEST_KEY = 'kartu-lentera-best-turns';
