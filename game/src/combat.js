// Kartu Lentera — the combat engine: turns, playing cards, enemy actions,
// rewards. One job: the rules of a fight, nothing drawn here.
import { CARDS, drawCards, newPiles, playCardFromHand } from './cards.js';
import { INTENT, makeEnemy, rollIntent, spawnFor } from './enemies.js';
import { randInt, shuffle } from './random.js';
import { PLAYER } from './config.js';

export const PHASE = { PLAYER_TURN: 'player', ENEMY_TURN: 'enemy', WON: 'won', LOST: 'lost' };

/** Start a fight against `kind` ('battle' | 'elite' | 'boss'). */
export function startCombat(run, kind, rng) {
  const enemies = spawnFor(kind, rng);
  for (const e of enemies) rollIntent(e, rng);
  const combat = {
    kind,
    enemies,
    piles: newPiles(run.deck, rng, shuffle),
    energy: PLAYER.startEnergy,
    maxEnergy: PLAYER.startEnergy,
    turn: 1,
    phase: PHASE.PLAYER_TURN,
    playerBlock: 0,
    oil: 0, // +damage on the next attack
    weaken: 0, // player's attacks deal this much less (min 1)
    lastPlayed: null,
    log: [],
    floaters: [], // {x, y, text, color, ttl}
  };
  run.combat = combat;
  drawCards(combat.piles, PLAYER.handSize, rng, shuffle);
  return combat;
}

export function aliveEnemies(combat) {
  return combat.enemies.filter((e) => e.alive);
}

function damageEnemy(combat, enemy, amount, x, y) {
  let dealt = Math.max(0, amount);
  const absorbed = Math.min(enemy.block, dealt);
  enemy.block -= absorbed;
  dealt -= absorbed;
  enemy.hp -= dealt;
  combat.floaters.push({ x, y, text: `-${dealt}`, color: '#ffd76a', ttl: 1 });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    combat.floaters.push({ x, y: y - 26, text: 'Tumbang!', color: '#ff8fb3', ttl: 1.2 });
  }
  return dealt;
}

function healPlayer(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}

function blockPlayer(combat, amount) {
  combat.playerBlock += amount;
}

/** Apply one card's effect. `target` is an enemy object or null. */
export function applyCard(run, combat, def, target, rng) {
  const events = [];
  const enemyPos = (e) => ({ x: 640 + (combat.enemies.indexOf(e) - (combat.enemies.length - 1) / 2) * 220, y: 210 });
  if (def.damage) {
    const hits = def.hits || 1;
    let total = 0;
    const up = (run.upgrades && run.upgrades[def.id]) || 0;
    const targets = def.target === 'all' ? aliveEnemies(combat) : (target ? [target] : []);
    for (const t of targets) {
      for (let h = 0; h < hits; h += 1) {
        let dmg = def.damage + up + combat.oil;
        dmg -= combat.weaken;
        if (dmg < 1) dmg = 1;
        const pos = enemyPos(t);
        total += damageEnemy(combat, t, dmg, pos.x, pos.y);
      }
    }
    if (combat.oil > 0 && total > 0) combat.oil = 0;
    events.push({ type: 'damage', amount: total });
  }
  if (def.block) {
    const up = (run.upgrades && run.upgrades[def.id]) || 0;
    blockPlayer(combat, def.block + up);
    events.push({ type: 'block', amount: def.block + up });
  }
  if (def.energy) {
    combat.energy += def.energy;
    events.push({ type: 'energy', amount: def.energy });
  }
  if (def.draw) {
    drawCards(combat.piles, def.draw, rng, shuffle);
    events.push({ type: 'draw', amount: def.draw });
  }
  if (def.oil) {
    combat.oil += def.oil;
    events.push({ type: 'oil', amount: def.oil });
  }
  if (def.weakenEnemy && target) {
    target.strength = Math.max(0, target.strength - def.weakenEnemy);
    events.push({ type: 'weaken', amount: def.weakenEnemy });
  }
  if (def.heal) {
    const healed = healPlayer(run, def.heal);
    events.push({ type: 'heal', amount: healed });
  }
  if (def.echo && combat.lastPlayed && combat.lastPlayed !== 'gema') {
    const echoDef = CARDS[combat.lastPlayed];
    if (echoDef) {
      const echoTarget = echoDef.target === 'enemy' ? (target || aliveEnemies(combat)[0]) : null;
      applyCard(run, combat, echoDef, echoTarget, rng);
      events.push({ type: 'echo', amount: 0 });
    }
  }
  return events;
}

/** Play the card at hand index `hi` on `target` (enemy or null). Returns false when illegal. */
export function playCard(run, combat, hi, target, rng) {
  if (combat.phase !== PHASE.PLAYER_TURN) return false;
  const id = combat.piles.hand[hi];
  if (!id) return false;
  const def = CARDS[id];
  if (def.cost > combat.energy) return false;
  if (def.target === 'enemy' && (!target || !target.alive)) return false;
  if (def.echo && !combat.lastPlayed) return false;
  combat.energy -= def.cost;
  playCardFromHand(combat.piles, hi);
  applyCard(run, combat, def, target, rng);
  combat.lastPlayed = id;
  combat.log.push(def.name);
  if (aliveEnemies(combat).length === 0) {
    combat.phase = PHASE.WON;
  }
  return true;
}

/** End the player's turn: discard the hand, enemies act, new player turn. */
export function endTurn(run, combat, rng) {
  if (combat.phase !== PHASE.PLAYER_TURN) return;
  combat.phase = PHASE.ENEMY_TURN;
  // Discard the hand. Block stays up through the enemies' attacks and only
  // clears when the next player turn begins.
  combat.piles.discard.push(...combat.piles.hand);
  combat.piles.hand = [];
  // Each living enemy acts on its intent.
  for (const e of aliveEnemies(combat)) {
    const intent = e.intent;
    if (!intent) continue;
    if (intent.type === INTENT.ATTACK) {
      let total = 0;
      for (let h = 0; h < (intent.hits || 1); h += 1) {
        total += Math.max(0, intent.value + e.strength);
      }
      const absorbed = Math.min(combat.playerBlock, total);
      combat.playerBlock -= absorbed;
      total -= absorbed;
      run.hp -= total;
      combat.floaters.push({ x: 300, y: 300, text: `-${total}`, color: '#ff5d5d', ttl: 1 });
    } else if (intent.type === INTENT.BLOCK) {
      e.block += intent.value;
    } else if (intent.type === INTENT.BUFF) {
      e.strength += intent.value;
    } else if (intent.type === INTENT.WEAKEN) {
      combat.weaken += intent.value;
    } else if (intent.type === INTENT.SUMMON) {
      const wisp = makeEnemy('kunangKecil');
      rollIntent(wisp, rng);
      combat.enemies.push(wisp);
    }
  }
  if (run.hp <= 0) {
    run.hp = 0;
    combat.phase = PHASE.LOST;
    return;
  }
  // New intents, new player turn. Block from last turn expires now.
  for (const e of aliveEnemies(combat)) rollIntent(e, rng);
  combat.turn += 1;
  combat.energy = combat.maxEnergy;
  combat.playerBlock = 0;
  combat.phase = PHASE.PLAYER_TURN;
  drawCards(combat.piles, PLAYER.handSize, rng, shuffle);
}

/** Gold + card reward after a won fight. */
export function fightReward(run, kind, rng) {
  const gold = kind === 'boss' ? 0 : kind === 'elite' ? randInt(rng, 25, 35) : randInt(rng, 12, 20);
  run.gold += gold;
  return { gold };
}
