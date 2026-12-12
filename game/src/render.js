// Kartu Lentera — everything the player sees, drawn on one canvas.
// One job: drawing. It reads game state and records clickable regions in
// `game.hot` for input.js; it never changes game rules.
import { COMBAT, PALETTE, VIEW } from './config.js';
import { CARDS } from './cards.js';
import { INTENT, intentLabel } from './enemies.js';
import { NODE_LABEL, nodeById, reachableNodes } from './map.js';
import { PHASE } from './combat.js';
import { bar, drawFloaters, roundRect, text, wrapText } from './hud.js';

function enemySlotX(combat, i) {
  const n = combat.enemies.length;
  return 640 + (i - (n - 1) / 2) * 230;
}

function handRects(game) {
  const combat = game.run.combat;
  const n = combat.piles.hand.length;
  const w = COMBAT.cardWidth;
  const gap = 14;
  const total = n * w + (n - 1) * gap;
  const startX = (VIEW.width - total) / 2;
  return combat.piles.hand.map((id, i) => ({
    id, i,
    x: startX + i * (w + gap),
    y: COMBAT.handY - (game.selectedCard === i ? 34 : 0),
    w, h: COMBAT.cardHeight,
  }));
}

function drawCardFace(ctx, def, x, y, w, h, opts) {
  const o = opts || {};
  ctx.save();
  if (o.dim) ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#f2e3c0';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = o.selected ? PALETTE.gold : '#8a6f3f';
  ctx.lineWidth = o.selected ? 4 : 2;
  ctx.stroke();
  // Cost orb.
  ctx.fillStyle = '#2b4a8f';
  ctx.beginPath();
  ctx.arc(x + 24, y + 24, 17, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, String(def.cost), x + 24, y + 25, 20, '#fff', 'center', '800');
  // Glyph banner.
  ctx.fillStyle = def.color;
  roundRect(ctx, x + 10, y + 48, w - 20, 62, 8);
  ctx.fill();
  text(ctx, def.glyph, x + w / 2, y + 80, 34, '#241d12', 'center', '700');
  // Name.
  text(ctx, def.name, x + w / 2, y + 128, 15, PALETTE.ink, 'center', '800');
  // Rules text.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 140, w - 16, h - 148);
  ctx.clip();
  wrapText(ctx, def.text, x + 14, y + 144, w - 28, 13, PALETTE.ink, 17);
  ctx.restore();
  if (def.exhaust) text(ctx, 'habis pakai', x + w / 2, y + h - 12, 11, '#a33', 'center', '700');
  ctx.restore();
}

function drawEnemy(ctx, game, enemy, i) {
  const combat = game.run.combat;
  const x = enemySlotX(combat, i);
  const y = 215;
  const r = enemy.boss ? 62 : enemy.elite ? 54 : 46;
  // Intent bubble above.
  const label = intentLabel(enemy.intent);
  if (label) {
    const iw = ctx.measureText(label).width + 34;
    ctx.fillStyle = enemy.intent.type === INTENT.ATTACK ? '#5a1f1f' : '#1f2a4a';
    ctx.font = "700 15px Georgia, serif";
    const w = ctx.measureText(label).width + 36;
    roundRect(ctx, x - w / 2, y - r - 62, w, 30, 15);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const icon = enemy.intent.type === INTENT.ATTACK ? '⚔ ' : enemy.intent.type === INTENT.BLOCK ? '🛡 ' : enemy.intent.type === INTENT.BUFF ? '▲ ' : enemy.intent.type === INTENT.WEAKEN ? '▼ ' : '✦ ';
    text(ctx, icon + label, x, y - r - 46, 15, '#fff', 'center', '700');
  }
  // Body: glowing circle + glyph.
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.6);
  glow.addColorStop(0, enemy.color + '55');
  glow.addColorStop(1, enemy.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20234a';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = enemy.color;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, enemy.glyph, x, y + 2, r, '#fff', 'center', '700');
  // Name + HP bar.
  text(ctx, enemy.name + (enemy.elite ? ' ★' : ''), x, y + r + 18, 15, PALETTE.parchment, 'center', '700');
  bar(ctx, x - 55, y + r + 30, 110, 14, enemy.hp / enemy.maxHp, '#c0392b', '#00000088', `${enemy.hp}/${enemy.maxHp}`);
  if (enemy.block > 0) text(ctx, `🛡 ${enemy.block}`, x, y + r + 56, 14, PALETTE.blue, 'center', '700');
  if (enemy.strength > 0) text(ctx, `Kekuatan +${enemy.strength}`, x, y + r + 74, 13, PALETTE.ember, 'center', '700');
  game.hot.push({ x: x - r, y: y - r, w: r * 2, h: r * 2 + 90, action: 'enemy', data: i });
}

function drawPlayer(ctx, game) {
  const run = game.run;
  const combat = run.combat;
  const x = 250;
  const y = 330;
  // Lantern glow.
  const glow = ctx.createRadialGradient(x, y - 40, 10, x, y - 40, 150);
  glow.addColorStop(0, '#ffb34766');
  glow.addColorStop(1, '#ffb34700');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 40, 150, 0, Math.PI * 2);
  ctx.fill();
  // Hooded keeper: cloak triangle + hood circle + lantern.
  ctx.fillStyle = '#3a2f5e';
  ctx.beginPath();
  ctx.moveTo(x, y - 78);
  ctx.lineTo(x - 34, y + 42);
  ctx.lineTo(x + 34, y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241d3a';
  ctx.beginPath();
  ctx.arc(x, y - 62, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x + 40, y - 30, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6f3f';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Penjaga Lentera', x, y + 66, 15, PALETTE.parchment, 'center', '700');
  bar(ctx, x - 70, y + 80, 140, 16, run.hp / run.maxHp, '#3fae5a', '#00000088', `HP ${run.hp}/${run.maxHp}`);
  if (combat.playerBlock > 0) text(ctx, `🛡 Blok ${combat.playerBlock}`, x, y + 106, 14, PALETTE.blue, 'center', '700');
  if (combat.oil > 0) text(ctx, `🛢 Minyak +${combat.oil}`, x, y + 126, 13, PALETTE.ember, 'center', '700');
  if (combat.weaken > 0) text(ctx, `Lemah -${combat.weaken}`, x, y + 146, 13, PALETTE.red, 'center', '700');
}

function drawTopBar(ctx, game) {
  const run = game.run;
  ctx.fillStyle = '#14172e';
  ctx.fillRect(0, 0, VIEW.width, 52);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 52, VIEW.width, 2);
  text(ctx, `♥ ${run.hp}/${run.maxHp}`, 90, 27, 18, '#ff8fb3', 'left', '800');
  text(ctx, `◉ ${run.gold} emas`, 230, 27, 18, PALETTE.gold, 'left', '700');
  text(ctx, `Lantai ${run.floor}  ·  Giliran ${run.combat ? run.combat.turn : '—'}`, 640, 27, 16, PALETTE.parchment, 'center', '700');
  text(ctx, `Dek ${run.deck.length} kartu`, 1180, 27, 16, PALETTE.parchment, 'right', '700');
  game.hot.push({ x: 1060, y: 10, w: 110, h: 32, action: 'deck' });
}

function drawCombat(ctx, game) {
  const run = game.run;
  const combat = run.combat;
  drawTopBar(ctx, game);
  // Room banner.
  const kindName = combat.kind === 'boss' ? 'BOS — Ratu Kabut' : combat.kind === 'elite' ? 'Elite — Penjaga Menara' : 'Pertarungan';
  text(ctx, kindName, 640, 84, 20, PALETTE.gold, 'center', '800');
  // Enemies + player.
  combat.enemies.forEach((e, i) => { if (e.alive) drawEnemy(ctx, game, e, i); });
  drawPlayer(ctx, game);
  // Energy orb.
  ctx.fillStyle = '#2b4a8f';
  ctx.beginPath();
  ctx.arc(96, 580, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${combat.energy}/${combat.maxEnergy}`, 96, 581, 22, '#fff', 'center', '800');
  text(ctx, 'Energi', 96, 632, 13, PALETTE.parchment, 'center', '700');
  // Deck + discard piles.
  const drawN = combat.piles.draw.length;
  const discN = combat.piles.discard.length + combat.piles.exhaust.length;
  ctx.fillStyle = '#1d2142';
  roundRect(ctx, 30, 660, 90, 44, 8);
  ctx.fill();
  text(ctx, `🂠 Dek ${drawN}`, 75, 682, 14, PALETTE.parchment, 'center', '700');
  roundRect(ctx, 1160, 660, 90, 44, 8);
  ctx.fill();
  text(ctx, `Buang ${discN}`, 1205, 682, 14, PALETTE.parchment, 'center', '700');
  game.hot.push({ x: 30, y: 660, w: 90, h: 44, action: 'deck' });
  // Hand.
  const rects = handRects(game);
  rects.forEach((r) => {
    const def = CARDS[r.id];
    const afford = def.cost <= combat.energy;
    drawCardFace(ctx, def, r.x, r.y, r.w, r.h, { selected: game.selectedCard === r.i, dim: !afford });
    game.hot.push({ x: r.x, y: r.y, w: r.w, h: r.h, action: 'card', data: r.i });
  });
  // End Turn button.
  const canEnd = combat.phase === PHASE.PLAYER_TURN;
  ctx.fillStyle = canEnd ? '#7a2f1d' : '#333';
  roundRect(ctx, 1120, 470, 130, 52, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Akhiri Giliran', 1185, 497, 15, canEnd ? '#fff' : '#888', 'center', '800');
  if (canEnd) game.hot.push({ x: 1120, y: 470, w: 130, h: 52, action: 'endturn' });
  // Selected card hint.
  if (game.selectedCard !== null && game.selectedCard !== undefined) {
    const def = CARDS[combat.piles.hand[game.selectedCard]];
    if (def && def.target === 'enemy') {
      text(ctx, `Pilih musuh untuk ${def.name} — klik kanan / Esc untuk batal`, 640, 452, 15, PALETTE.gold, 'center', '700');
    }
  }
  // Turn / phase banners.
  if (combat.phase === PHASE.ENEMY_TURN) {
    text(ctx, 'Musuh bergerak…', 640, 452, 18, PALETTE.red, 'center', '800');
  }
  drawFloaters(ctx, combat.floaters, game.dt);
}

function drawMap(ctx, game) {
  const run = game.run;
  drawTopBar(ctx, game);
  text(ctx, 'PETA MENARA KABUT', 640, 84, 24, PALETTE.gold, 'center', '800');
  text(ctx, 'Klik ruangan yang menyala untuk masuk', 640, 112, 15, PALETTE.parchment, 'center', '400');
  const panel = { x: 340, y: 130, w: 600, h: 560 };
  ctx.fillStyle = '#14172ecc';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const map = run.map;
  const px = (n) => panel.x + n.x * panel.w;
  const py = (n) => panel.y + n.y * panel.h;
  // Links.
  ctx.strokeStyle = '#3a3f6e';
  ctx.lineWidth = 3;
  for (const n of map.nodes) {
    for (const id of n.next) {
      const m = nodeById(map, id);
      ctx.beginPath();
      ctx.moveTo(px(n), py(n));
      ctx.lineTo(px(m), py(m));
      ctx.stroke();
    }
  }
  const reachable = reachableNodes(map).map((n) => n.id);
  for (const n of map.nodes) {
    const x = px(n);
    const y = py(n);
    const isCur = n.id === map.current;
    const isReach = reachable.includes(n.id);
    const r = n.kind === 'boss' ? 30 : 22;
    if (isCur) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = n.done ? '#2f6e3e' : isReach ? '#7a2f1d' : '#20234a';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isReach ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const glyph = n.kind === 'battle' ? '⚔' : n.kind === 'elite' ? '★' : n.kind === 'rest' ? '🔥' : n.kind === 'treasure' ? '◆' : '👑';
    text(ctx, glyph, x, y + 1, 20, '#fff', 'center', '700');
    text(ctx, NODE_LABEL[n.kind], x, y + r + 16, 13, PALETTE.parchment, 'center', '700');
    if (n.done) text(ctx, '✓', x, y - r - 14, 14, PALETTE.green, 'center', '800');
    if (isReach) game.hot.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, action: 'node', data: n.id });
  }
}

function drawReward(ctx, game) {
  const run = game.run;
  ctx.fillStyle = '#00000088';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'MENANG!', 640, 120, 44, PALETTE.gold, 'center', '800');
  text(ctx, `+${run.lastReward.gold} emas  ·  Pilih 1 kartu untuk dekmu`, 640, 168, 18, PALETTE.parchment, 'center', '700');
  run.rewardChoices.forEach((id, i) => {
    const x = 640 + (i - 1) * 190 - 75;
    const y = 240;
    drawCardFace(ctx, CARDS[id], x, y, 150, 200, {});
    game.hot.push({ x, y, w: 150, h: 200, action: 'reward', data: i });
  });
  ctx.fillStyle = '#1d2142';
  roundRect(ctx, 565, 480, 150, 46, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  text(ctx, 'Lewati', 640, 504, 17, PALETTE.parchment, 'center', '700');
  game.hot.push({ x: 565, y: 480, w: 150, h: 46, action: 'reward-skip' });
}

function drawRest(ctx, game) {
  ctx.fillStyle = '#00000088';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'API UNGGUN', 640, 150, 40, PALETTE.ember, 'center', '800');
  text(ctx, 'Lentera beristirahat. Pilih satu:', 640, 200, 18, PALETTE.parchment, 'center', '400');
  const opts = [
    { id: 'heal', title: 'Istirahat', body: 'Pulih 18 HP' },
    { id: 'upgrade', title: 'Asah Kartu', body: 'Satu kartu acak +2 (serang/blok)' },
  ];
  opts.forEach((o, i) => {
    const x = 640 + (i - 0.5) * 300 - 130;
    const y = 260;
    ctx.fillStyle = '#1d2142';
    roundRect(ctx, x, y, 260, 150, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, o.title, x + 130, y + 50, 24, PALETTE.gold, 'center', '800');
    text(ctx, o.body, x + 130, y + 100, 15, PALETTE.parchment, 'center', '400');
    game.hot.push({ x, y, w: 260, h: 150, action: 'rest', data: o.id });
  });
}

function drawTitle(ctx, game) {
  // Night sky + stars.
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 90; i += 1) {
    const sx = (i * 137.5) % VIEW.width;
    const sy = (i * 89.3) % 300;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + ((i * 7) % 10) / 18})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  // Tower silhouette.
  ctx.fillStyle = '#10132a';
  ctx.beginPath();
  ctx.moveTo(880, 720);
  ctx.lineTo(960, 180);
  ctx.lineTo(1040, 180);
  ctx.lineTo(1120, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(985 + (i % 2) * 20, 230 + i * 90, 12, 18);
  }
  // Lantern glow.
  const glow = ctx.createRadialGradient(300, 420, 10, 300, 420, 260);
  glow.addColorStop(0, '#ffb34744');
  glow.addColorStop(1, '#ffb34700');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(300, 420, 260, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'KARTU LENTERA', 640, 150, 64, PALETTE.gold, 'center', '800');
  text(ctx, 'Roguelike Deckbuilder — susun dekmu, taklukkan Menara Kabut', 640, 205, 20, PALETTE.parchment, 'center', '400');
  // Fanned mini deck preview (cards drawn at full size, scaled down so the
  // text is never clipped).
  const preview = ['tebasan', 'perisai', 'api', 'tarik', 'isi'];
  preview.forEach((id, i) => {
    const x = 640 + (i - 2) * 130 - 55;
    const y = 300 + Math.abs(i - 2) * 12;
    ctx.save();
    ctx.translate(x + 55, y + 80);
    ctx.rotate((i - 2) * 0.06);
    ctx.scale(0.73, 0.73);
    drawCardFace(ctx, CARDS[id], -75, -100, 150, 200, {});
    ctx.restore();
  });
  text(ctx, 'Klik untuk memulai  ·  1–5 mainkan kartu  ·  E akhiri giliran  ·  D lihat dek', 640, 540, 16, PALETTE.parchment, 'center', '400');
  if (game.bestTurns) text(ctx, `Run tercepat ke bos: ${game.bestTurns} giliran`, 640, 575, 15, PALETTE.green, 'center', '700');
  game.hot.push({ x: 0, y: 0, w: VIEW.width, h: VIEW.height, action: 'start' });
}

function drawEnd(ctx, game, won) {
  const run = game.run;
  ctx.fillStyle = '#000000aa';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (won) {
    text(ctx, 'MENARA DITAKLUKKAN!', 640, 200, 48, PALETTE.gold, 'center', '800');
    text(ctx, 'Ratu Kabut tumbang. Lentera tetap menyala.', 640, 260, 20, PALETTE.parchment, 'center', '400');
  } else {
    text(ctx, 'LENTERA PADAM…', 640, 200, 48, PALETTE.red, 'center', '800');
    text(ctx, 'Kabut menelan sang penjaga. Run berakhir.', 640, 260, 20, PALETTE.parchment, 'center', '400');
  }
  text(ctx, `Giliran dimainkan: ${run.turnsPlayed}  ·  Kartu dimainkan: ${run.cardsPlayed}  ·  Emas: ${run.gold}`, 640, 320, 18, PALETTE.parchment, 'center', '700');
  if (run.bestTurns) text(ctx, `Run tercepat: ${run.bestTurns} giliran`, 640, 356, 16, PALETTE.green, 'center', '700');
  ctx.fillStyle = '#7a2f1d';
  roundRect(ctx, 540, 420, 200, 54, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Main Lagi', 640, 448, 20, '#fff', 'center', '800');
  game.hot.push({ x: 540, y: 420, w: 200, h: 54, action: 'restart' });
}

function drawDeckOverlay(ctx, game) {
  const run = game.run;
  ctx.fillStyle = '#000000cc';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, `DEKMU — ${run.deck.length} kartu`, 640, 60, 28, PALETTE.gold, 'center', '800');
  const counts = {};
  for (const id of run.deck) counts[id] = (counts[id] || 0) + 1;
  const ids = Object.keys(counts);
  const perRow = 6;
  ids.forEach((id, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const x = 640 + (col - (Math.min(perRow, ids.length - row * perRow) - 1) / 2) * 175 - 75;
    const y = 100 + row * 220;
    drawCardFace(ctx, CARDS[id], x, y, 150, 200, {});
    if (counts[id] > 1) text(ctx, `×${counts[id]}`, x + 150, y + 14, 18, PALETTE.gold, 'center', '800');
  });
  text(ctx, 'Klik di mana saja / tekan D untuk menutup', 640, 690, 15, PALETTE.parchment, 'center', '400');
  game.hot.push({ x: 0, y: 0, w: VIEW.width, h: VIEW.height, action: 'close-overlay' });
}

/** Top-level draw: background, current screen, overlay. Rebuilds game.hot. */
export function render(ctx, game) {
  game.hot = [];
  game.dt = game.dt || 0.016;
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Subtle star field on every screen.
  for (let i = 0; i < 60; i += 1) {
    const sx = (i * 197.3) % VIEW.width;
    const sy = (i * 131.7) % 200;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(sx, sy, 2, 2);
  }
  const screen = game.screen;
  if (screen === 'title') drawTitle(ctx, game);
  else if (screen === 'map') drawMap(ctx, game);
  else if (screen === 'combat') drawCombat(ctx, game);
  else if (screen === 'reward') { drawCombat(ctx, game); drawReward(ctx, game); }
  else if (screen === 'rest') { drawMap(ctx, game); drawRest(ctx, game); }
  else if (screen === 'victory') drawEnd(ctx, game, true);
  else if (screen === 'defeat') drawEnd(ctx, game, false);
  if (game.showDeck) drawDeckOverlay(ctx, game);
  if (game.helpFlash) {
    text(ctx, game.helpFlash, 640, 700, 14, PALETTE.grey, 'center', '400');
  }
}
