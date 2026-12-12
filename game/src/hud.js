// Kartu Lentera — small canvas helpers shared by the renderer: rounded
// rectangles, wrapped text, bars, and the floating damage numbers.
// One job: drawing primitives, no game rules.
import { PALETTE } from './config.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || PALETTE.parchment;
  ctx.font = `${weight || '600'} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Wrap `str` to lines no wider than `maxWidth`, drawn at (x, y), line by line. */
export function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.fillStyle = color || PALETTE.parchment;
  ctx.font = `400 ${size}px Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * (lineHeight || size + 4)));
  return lines.length;
}

/** A horizontal bar with a fill fraction and a label on top. */
export function bar(ctx, x, y, w, h, frac, fillColor, bgColor, label) {
  ctx.fillStyle = bgColor || '#00000088';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fillColor;
    roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  if (label) text(ctx, label, x + w / 2, y + h / 2 + 1, 13, '#fff', 'center', '700');
}

/** Update + draw floating damage numbers; mutates the list in place. */
export function drawFloaters(ctx, floaters, dt) {
  for (let i = floaters.length - 1; i >= 0; i -= 1) {
    const f = floaters[i];
    f.ttl -= dt;
    if (f.ttl <= 0) {
      floaters.splice(i, 1);
      continue;
    }
    const rise = (1 - f.ttl) * 40;
    ctx.globalAlpha = Math.min(1, f.ttl * 2);
    text(ctx, f.text, f.x, f.y - rise, 26, f.color, 'center', '800');
    ctx.globalAlpha = 1;
  }
}
