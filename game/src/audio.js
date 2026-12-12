// Kartu Lentera — tiny WebAudio bleeps, no files, no network. One job: sound.
// The context is created lazily on the first user gesture; headless runs
// (screenshots) simply stay silent.
let ctx = null;

export function ensureAudio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function beep(freq, dur, type, vol) {
  const c = ensureAudio();
  if (!c || c.state === 'suspended') return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound must never break the game.
  }
}

export const sfx = {
  play() { beep(520, 0.09, 'triangle', 0.09); beep(780, 0.07, 'sine', 0.06); },
  hit() { beep(180, 0.12, 'sawtooth', 0.07); },
  block() { beep(320, 0.08, 'square', 0.05); },
  draw() { beep(660, 0.05, 'sine', 0.05); },
  win() { beep(523, 0.12, 'sine', 0.09); setTimeout(() => beep(659, 0.12, 'sine', 0.09), 110); setTimeout(() => beep(784, 0.2, 'sine', 0.09), 220); },
  lose() { beep(220, 0.3, 'sawtooth', 0.06); },
  click() { beep(440, 0.04, 'sine', 0.05); },
};
