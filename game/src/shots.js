// Kartu Lentera — deterministic screenshot poses behind ?shot=start|play|map|end.
// Each one plays the real rules forward from a fresh run with a fixed seed,
// steered by a simple autopilot (play every affordable card on the first
// living enemy, then end the turn), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { CARDS, REWARD_POOL } from './cards.js';
import { aliveEnemies, endTurn, PHASE, playCard, startCombat } from './combat.js';
import { markDone, nodeById, reachableNodes, travelTo } from './map.js';
import { shuffle } from './random.js';

/** Play every affordable card in hand, then end the turn. One full turn. */
function autopilotTurn(run) {
  const combat = run.combat;
  let guard = 0;
  while (combat.phase === PHASE.PLAYER_TURN && guard < 40) {
    guard += 1;
    let played = false;
    for (let i = 0; i < combat.piles.hand.length; i += 1) {
      const id = combat.piles.hand[i];
      const def = CARDS[id];
      if (!def || def.cost > combat.energy) continue;
      if (def.echo && !combat.lastPlayed) continue;
      const target = def.target === 'enemy' ? aliveEnemies(combat)[0] : null;
      if (def.target === 'enemy' && !target) continue;
      if (playCard(run, combat, i, target, run.rng)) {
        run.cardsPlayed += 1;
        played = true;
        break;
      }
    }
    if (!played) break;
  }
  if (combat.phase === PHASE.PLAYER_TURN) endTurn(run, combat, run.rng);
}

/** Fight until it is won or lost (cap 40 turns). Returns 'won' | 'lost'. */
function autopilotFight(run, maxTurns) {
  let turns = 0;
  while (run.combat.phase !== PHASE.WON && run.combat.phase !== PHASE.LOST && turns < (maxTurns || 40)) {
    autopilotTurn(run);
    turns += 1;
  }
  return run.combat.phase === PHASE.WON ? 'won' : 'lost';
}

function enterNodeForShot(run, node) {
  if (!travelTo(run.map, node.id)) return false;
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    run.floor = node.layer + 1;
    startCombat(run, node.kind, run.rng);
    return true;
  }
  if (node.kind === 'rest') {
    run.hp = Math.min(run.maxHp, run.hp + 18);
    markDone(run.map, node.id);
    return true;
  }
  if (node.kind === 'treasure') {
    run.gold += 10;
    run.deck.push(shuffle(run.rng, REWARD_POOL.slice())[0]);
    markDone(run.map, node.id);
    return true;
  }
  return false;
}

function afterWinForShot(run) {
  const combat = run.combat;
  run.turnsPlayed += combat.turn;
  run.gold += combat.kind === 'elite' ? 30 : combat.kind === 'boss' ? 0 : 15;
  markDone(run.map, nodeById(run.map, run.map.current).id);
}

/**
 * Set the game to the named scene (start, play, map or end; any other name
 * is start) and return the screen to draw.
 */
export function stageShot(name, game) {
  const run = game.run;
  if (name !== 'play' && name !== 'map' && name !== 'end') {
    game.run = null;
    return { screen: 'title' };
  }
  // Play: enter the first battle, autopilot two turns, freeze mid-turn 3.
  if (name === 'play') {
    const start = nodeById(run.map, run.map.current);
    enterNodeForShot(run, start);
    autopilotTurn(run);
    autopilotTurn(run);
    return { screen: 'combat' };
  }
  // Map: win the first fight, take the first reward card, show the map.
  if (name === 'map') {
    const start = nodeById(run.map, run.map.current);
    enterNodeForShot(run, start);
    if (autopilotFight(run, 40) === 'won') {
      afterWinForShot(run);
      const pick = shuffle(run.rng, REWARD_POOL.slice())[0];
      run.deck.push(pick);
    }
    return { screen: 'map' };
  }
  // End: play the whole run to victory or defeat.
  let guard = 0;
  while (guard < 12) {
    guard += 1;
    const next = reachableNodes(run.map)[0];
    if (!next) break;
    enterNodeForShot(run, next);
    if (run.combat && (next.kind === 'battle' || next.kind === 'elite' || next.kind === 'boss')) {
      const result = autopilotFight(run, 40);
      if (result === 'lost') return { screen: 'defeat' };
      afterWinForShot(run);
      if (next.kind === 'boss') return { screen: 'victory' };
      const pick = shuffle(run.rng, REWARD_POOL.slice())[0];
      run.deck.push(pick);
    }
  }
  return { screen: 'victory' };
}
