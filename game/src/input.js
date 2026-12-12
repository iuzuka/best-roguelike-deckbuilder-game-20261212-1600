// Kartu Lentera — mouse + keyboard input. One job: translate clicks and keys
// into game actions. It reads the hit regions render.js recorded in
// `game.hot` (last pushed = topmost) and calls back into main.js.
import { ensureAudio, sfx } from './audio.js';

function scalePoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (canvas.width / rect.width),
    y: (clientY - rect.top) * (canvas.height / rect.height),
  };
}

export function installInput(canvas, game) {
  canvas.addEventListener('click', (ev) => {
    ensureAudio();
    const p = scalePoint(canvas, ev.clientX, ev.clientY);
    // Topmost region first (render pushes overlays last).
    for (let i = game.hot.length - 1; i >= 0; i -= 1) {
      const h = game.hot[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        game.onAction(h.action, h.data);
        return;
      }
    }
  });
  canvas.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    game.onAction('cancel', null);
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.key.toLowerCase();
    if (k >= '1' && k <= '9') {
      game.onAction('card', Number(k) - 1);
    } else if (k === 'e') {
      game.onAction('endturn', null);
    } else if (k === 'd') {
      game.onAction('deck', null);
    } else if (k === 'escape') {
      game.onAction('cancel', null);
    } else if (k === 'enter' || k === ' ') {
      game.onAction('confirm', null);
    }
  });
}

export { sfx };
