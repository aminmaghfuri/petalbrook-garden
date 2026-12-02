// Petalbrook Garden — interactive notifications: clickable toasts.
// A toast is UI-only state on the app (never in the world): it appears for
// one game event, can be clicked to go to what it is about, dismissed with
// its ×, or left to fade after its time. Everything is driven by the game's
// clock (app.now), never by wall-clock time, so a staged toast in a
// screenshot is a fixed, deterministic frame: created at app.now 0, rendered
// at app.now 1200, a little over a second old, fully visible.
import { FONT, PALETTE } from './config.js';
import {
  TOAST_HEIGHT, TOAST_MAX, TOAST_WIDTH, inside, toastCloseRect, toastRect,
} from './layout.js';

export const NOTIF_TTL = 8000;

const KIND_STYLE = {
  harvest: { colour: '#2e7d32', icon: 'harvest' },
  market: { colour: '#b8860b', icon: 'coin' },
  season: { colour: '#c96a1e', icon: 'leaf' },
  goal: { colour: '#e8a91c', icon: 'star' },
  rain: { colour: '#3fa7e8', icon: 'drop' },
  thirsty: { colour: '#c0392b', icon: 'dropEmpty' },
};

function text(ctx, str, x, y, size, colour, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Shorten a line with an ellipsis until it fits `maxWidth` at 13px bold. */
function fitText(ctx, str, maxWidth) {
  ctx.font = `700 13px ${FONT}`;
  if (ctx.measureText(str).width <= maxWidth) return str;
  let s = str;
  while (s.length > 4 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

/** A small drawn icon for one notification kind (no emoji). */
function drawIcon(ctx, icon, x, y) {
  if (icon === 'harvest') {
    ctx.fillStyle = '#e8483f';
    for (const [bx, by] of [[-5, 2], [5, -1], [0, 6]]) {
      ctx.beginPath();
      ctx.arc(x + bx, y + by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#3f8f2f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 2);
    ctx.quadraticCurveTo(x, y - 8, x + 5, y - 5);
    ctx.stroke();
  } else if (icon === 'coin') {
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#b8860b';
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('¢', x, y + 0.5);
    ctx.textBaseline = 'alphabetic';
  } else if (icon === 'leaf') {
    ctx.fillStyle = '#4e9a3d';
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, -2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'star') {
    ctx.fillStyle = '#e8a91c';
    ctx.beginPath();
    for (let p = 0; p < 10; p += 1) {
      const a = -Math.PI / 2 + (p / 10) * Math.PI * 2;
      const r = p % 2 === 0 ? 9 : 4;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    // A droplet: solid blue for rain, a pale outline for thirsty soil.
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.quadraticCurveTo(x + 6, y, x, y + 6);
    ctx.quadraticCurveTo(x - 6, y, x, y - 8);
    if (icon === 'drop') {
      ctx.fillStyle = PALETTE.water;
      ctx.fill();
    } else {
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

/**
 * Add a toast. One per kind at a time (a new one replaces the old, so the
 * morning's news never stacks up), at most TOAST_MAX on screen (the oldest
 * drops). A soft chime plays unless the caller says silent.
 */
export function pushNotification(app, toast, opts = {}) {
  const kind = toast.kind;
  app.notifs = app.notifs.filter((n) => n.kind !== kind);
  const id = (app.notifSeq += 1);
  app.notifs.push({
    id,
    kind,
    text: toast.text,
    action: toast.action || { type: 'dismiss' },
    createdAt: app.now,
    ttl: NOTIF_TTL,
  });
  while (app.notifs.length > TOAST_MAX) app.notifs.shift();
  if (!opts.silent) {
    // The sound module is reached through the app's sfx hook so this file
    // stays free of audio imports; main.js wires it up.
    if (app.notifySound) app.notifySound();
  }
  if (app.announce) app.announce(toast.text);
  return id;
}

/** Drop toasts whose time is up. Called from render, on the game's clock. */
export function expireNotifications(app) {
  if (!app.notifs.length) return;
  app.notifs = app.notifs.filter((n) => app.now - n.createdAt < n.ttl);
}

/** Which toast (if any) is under a point, and whether it is the × button. */
export function hitNotification(app, x, y) {
  for (let i = 0; i < app.notifs.length; i += 1) {
    if (inside(toastCloseRect(i), x, y)) return { toast: app.notifs[i], part: 'close' };
    if (inside(toastRect(i), x, y)) return { toast: app.notifs[i], part: 'body' };
  }
  return null;
}

/** Draw the stack, newest on top, above the beds and the panel. */
export function drawNotifications(ctx, app) {
  for (let i = 0; i < app.notifs.length; i += 1) {
    const n = app.notifs[i];
    const style = KIND_STYLE[n.kind] || KIND_STYLE.goal;
    const r = toastRect(i);
    ctx.fillStyle = 'rgba(255,248,231,0.97)';
    roundRect(ctx, r.x, r.y, r.width, r.height, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Kind stripe on the left edge.
    ctx.fillStyle = style.colour;
    roundRect(ctx, r.x, r.y, 5, r.height, 8);
    ctx.fill();
    ctx.fillRect(r.x, r.y + 5, 5, r.height - 10);
    drawIcon(ctx, style.icon, r.x + 22, r.y + 19);
    const label = fitText(ctx, n.text, TOAST_WIDTH - 22 - 14 - 26 - 8);
    text(ctx, label, r.x + 36, r.y + 24, 13, PALETTE.ink, 'left', true);
    text(ctx, '×', r.x + r.width - 16, r.y + 25, 16, PALETTE.muted, 'center', true);
  }
}
