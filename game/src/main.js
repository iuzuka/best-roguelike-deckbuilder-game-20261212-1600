// Kartu Lentera — the game itself: state, screens, the action dispatcher,
// and the animation loop. One job: own the run and wire the modules.
import { PALETTE, PLAYER, STORAGE_BEST_KEY, VIEW } from './config.js';
import { makeRng, randPick, shuffle } from './random.js';
import { CARDS, REWARD_POOL, starterDeck } from './cards.js';
import { endTurn, fightReward, PHASE, playCard, startCombat } from './combat.js';
import { markDone, newMap, nodeById, travelTo } from './map.js';
import { render } from './render.js';
import { installInput, sfx } from './input.js';
import { stageShot } from './shots.js';

function bestTurnsStored() {
  try {
    const v = window.localStorage.getItem(STORAGE_BEST_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

function storeBestTurns(n) {
  try {
    const prev = bestTurnsStored();
    if (!prev || n < prev) window.localStorage.setItem(STORAGE_BEST_KEY, String(n));
  } catch {
    // Storage is a nicety, never a blocker.
  }
}

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    gold: PLAYER.startGold,
    upgrades: {}, // card id -> +damage/+block from campfire sharpening
    deck: starterDeck(),
    floor: 1,
    map: newMap(),
    combat: null,
    turnsPlayed: 0,
    cardsPlayed: 0,
    rewardChoices: [],
    lastReward: { gold: 0 },
    bestTurns: bestTurnsStored(),
  };
}

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const game = {
    canvas,
    screen: 'title',
    run: null,
    selectedCard: null,
    showDeck: false,
    helpFlash: '',
    hot: [],
    dt: 0.016,
    bestTurns: bestTurnsStored(),
    shot: null,
  };

  function startRun(seed) {
    game.run = newRun(seed === undefined ? (Date.now() % 2147483647) : seed);
    game.screen = 'map';
    game.selectedCard = null;
    game.showDeck = false;
  }

  function enterNode(node) {
    const run = game.run;
    if (!travelTo(run.map, node.id)) return;
    if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
      run.floor = node.layer + 1;
      startCombat(run, node.kind, run.rng);
      game.screen = 'combat';
      sfx.draw();
    } else if (node.kind === 'rest') {
      game.screen = 'rest';
      sfx.click();
    } else if (node.kind === 'treasure') {
      run.rewardChoices = pickRewardCards(run.rng, 3);
      run.lastReward = { gold: 10 };
      run.gold += 10;
      game.screen = 'reward';
      markDone(run.map, node.id);
      sfx.win();
    }
  }

  function pickRewardCards(rng, n) {
    const pool = shuffle(rng, REWARD_POOL.slice());
    return pool.slice(0, n);
  }

  function afterFightWon() {
    const run = game.run;
    const combat = run.combat;
    run.turnsPlayed += combat.turn;
    const reward = fightReward(run, combat.kind, run.rng);
    run.lastReward = reward;
    const node = nodeById(run.map, run.map.current);
    markDone(run.map, node.id);
    if (combat.kind === 'boss') {
      storeBestTurns(run.turnsPlayed);
      run.bestTurns = bestTurnsStored();
      game.bestTurns = run.bestTurns;
      game.screen = 'victory';
      sfx.win();
      return;
    }
    run.rewardChoices = pickRewardCards(run.rng, 3);
    game.screen = 'reward';
    sfx.win();
  }

  function afterFightLost() {
    game.screen = 'defeat';
    sfx.lose();
  }

  function playSelectedOn(enemyIndex) {
    const run = game.run;
    const combat = run.combat;
    if (game.selectedCard === null || game.selectedCard === undefined) return;
    const enemy = combat.enemies[enemyIndex];
    const ok = playCard(run, combat, game.selectedCard, enemy || null, run.rng);
    if (ok) {
      run.cardsPlayed += 1;
      game.selectedCard = null;
      sfx.play();
      if (combat.phase === PHASE.WON) afterFightWon();
      else if (combat.phase === PHASE.LOST) afterFightLost();
    } else {
      game.helpFlash = 'Kartu itu tidak bisa dimainkan sekarang.';
    }
  }

  game.onAction = (action, data) => {
    const run = game.run;
    if (action === 'deck') {
      game.showDeck = !game.showDeck;
      return;
    }
    if (action === 'close-overlay') {
      game.showDeck = false;
      return;
    }
    if (game.showDeck) return;
    if (action === 'cancel') {
      game.selectedCard = null;
      game.showDeck = false;
      return;
    }
    if (game.screen === 'title') {
      if (action === 'start' || action === 'confirm') {
        sfx.click();
        startRun();
      }
      return;
    }
    if (game.screen === 'victory' || game.screen === 'defeat') {
      if (action === 'restart' || action === 'confirm') startRun();
      return;
    }
    if (game.screen === 'map') {
      if (action === 'node') {
        const node = nodeById(run.map, data);
        if (node) enterNode(node);
      }
      return;
    }
    if (game.screen === 'rest') {
      if (action === 'rest') {
        const node = nodeById(run.map, run.map.current);
        if (data === 'heal') {
          run.hp = Math.min(run.maxHp, run.hp + 18);
        } else if (data === 'upgrade') {
          const idx = Math.floor(run.rng() * run.deck.length);
          const id = run.deck[idx];
          run.upgrades[id] = (run.upgrades[id] || 0) + 2;
        }
        markDone(run.map, node.id);
        game.screen = 'map';
        sfx.win();
      }
      return;
    }
    if (game.screen === 'reward') {
      if (action === 'reward') {
        const id = run.rewardChoices[data];
        if (id) run.deck.push(id);
        game.screen = 'map';
        sfx.click();
      } else if (action === 'reward-skip') {
        game.screen = 'map';
        sfx.click();
      }
      return;
    }
    if (game.screen === 'combat') {
      const combat = run.combat;
      if (!combat) return;
      if (action === 'card') {
        const idx = data;
        const id = combat.piles.hand[idx];
        if (!id) return;
        const def = CARDS[id];
        if (def.cost > combat.energy) {
          game.helpFlash = 'Energi tidak cukup.';
          return;
        }
        if (def.target === 'self') {
          const ok = playCard(run, combat, idx, null, run.rng);
          if (ok) {
            run.cardsPlayed += 1;
            sfx.play();
            if (combat.phase === PHASE.WON) afterFightWon();
            else if (combat.phase === PHASE.LOST) afterFightLost();
          }
        } else {
          game.selectedCard = idx;
          sfx.click();
        }
        return;
      }
      if (action === 'enemy') {
        if (game.selectedCard !== null && game.selectedCard !== undefined) {
          playSelectedOn(data);
        }
        return;
      }
      if (action === 'endturn') {
        game.selectedCard = null;
        endTurn(run, combat, run.rng);
        sfx.block();
        if (combat.phase === PHASE.LOST) afterFightLost();
        return;
      }
    }
  };

  installInput(canvas, game);

  // Expose the game for debugging and automated play-tests.
  window.__game = game;

  // Deterministic screenshot poses (?shot=...&seed=1) used by shots.json.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    const seed = Number(params.get('seed') || '1');
    startRun(seed);
    game.shot = stageShot(shot, game);
    if (game.shot && game.shot.screen === 'combat') game.screen = 'combat';
    else if (game.shot && game.shot.screen === 'map') game.screen = 'map';
    else if (game.shot && game.shot.screen === 'victory') game.screen = 'victory';
    else if (game.shot && game.shot.screen === 'defeat') game.screen = 'defeat';
    else if (game.shot && game.shot.screen === 'title') game.screen = 'title';
  }

  let last = performance.now();
  let renderedOnce = false;
  function frame(now) {
    game.dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    render(ctx, game);
    if (!renderedOnce) {
      renderedOnce = true;
      // Signal the screenshot helper (and any harness) that a frame exists.
      window.__shotReady = true;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}
