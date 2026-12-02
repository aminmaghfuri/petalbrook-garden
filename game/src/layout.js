// Petalbrook Garden — every clickable rectangle, in logical 1280x720 pixels.
// render.js draws these boxes; input.js hit-tests them. One source of truth.

export const TOPBAR = { x: 0, y: 0, width: 1280, height: 60 };
export const SOUND_BTN = { x: 992, y: 10, width: 44, height: 40 };
export const HELP_BTN = { x: 1044, y: 10, width: 44, height: 40 };
export const END_DAY_BTN = { x: 1096, y: 10, width: 168, height: 40 };

/** Right-hand panel: tools, seed shop, harvest basket, market. */
export const PANEL = { x: 912, y: 70, width: 352, height: 636 };
export const TOOLS_LABEL = { x: 924, y: 80, width: 328, height: 20 };
export function toolRect(i) {
  return { x: 920 + i * 86, y: 104, width: 78, height: 52 };
}
export const SEEDS_LABEL = { x: 924, y: 168, width: 328, height: 20 };
export function seedRowRect(i) {
  return { x: 920, y: 192 + i * 36, width: 336, height: 32 };
}
export function seedBuyRect(i) {
  return { x: 1196, y: 195 + i * 36, width: 56, height: 26 };
}
export const BASKET_LABEL = { x: 924, y: 420, width: 328, height: 20 };
export function basketChipRect(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x: 920 + col * 114, y: 444 + row * 40, width: 106, height: 34 };
}
export const SELL_BTN = { x: 920, y: 530, width: 336, height: 40 };
export const MARKET_CARD = { x: 920, y: 582, width: 336, height: 62 };
export const TIP_LINE = { x: 924, y: 656, width: 328, height: 40 };

/** Bottom strip under the beds: well, market stall, message log. */
export const WELL_CARD = { x: 16, y: 574, width: 280, height: 132 };
export const STALL_CARD = { x: 308, y: 574, width: 280, height: 132 };
export const LOG_CARD = { x: 600, y: 574, width: 296, height: 132 };

/** Title screen, day summary and year-end cards. */
export const TITLE_CARD = { x: 290, y: 110, width: 700, height: 460 };
export const START_BTN = { x: 540, y: 470, width: 200, height: 52 };
export const SUMMARY_CARD = { x: 340, y: 130, width: 600, height: 400 };
export const CONTINUE_BTN = { x: 540, y: 460, width: 200, height: 52 };

/** Market screen (opens from the market card on the play screen). */
export const MARKET_VIEW = { x: 300, y: 70, width: 680, height: 530 };
export const MARKET_SELL_BTN = { x: 340, y: 540, width: 220, height: 52 };
export const MARKET_BACK_BTN = { x: 700, y: 540, width: 220, height: 52 };

/**
 * Interactive notification toasts: top-right of the garden, just below the
 * top bar. They float over the top-right corner of the first bed while they
 * are up (they are transient — 8 s — and never touch the goal bar), and the
 * right panel starts at x=912, so nothing in the panel is ever covered.
 */
export const TOAST_WIDTH = 264;
export const TOAST_HEIGHT = 38;
export const TOAST_GAP = 6;
export const TOAST_X = 632;
export const TOAST_Y = 66;
export const TOAST_MAX = 3;
export function toastRect(i) {
  return { x: TOAST_X, y: TOAST_Y + i * (TOAST_HEIGHT + TOAST_GAP), width: TOAST_WIDTH, height: TOAST_HEIGHT };
}
export function toastCloseRect(i) {
  const r = toastRect(i);
  return { x: r.x + r.width - 26, y: r.y + 6, width: 20, height: 26 };
}

export function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}
