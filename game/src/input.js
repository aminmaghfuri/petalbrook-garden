// Petalbrook Garden — keyboard and mouse, turned into game actions.
// The canvas is the whole interface: clicks hit the layout's rectangles first,
// then the garden plots; keys drive the plot cursor and the tools.

import { CROPS, GARDEN } from './config.js';
import { TOOLS, TOOL_SEED, TOOL_WATER, TOOL_HARVEST, TOOL_SHOVEL, TOTAL_PLOTS, plotRect } from './world.js';
import {
  END_DAY_BTN, HELP_BTN, MARKET_BACK_BTN, MARKET_CARD, MARKET_SELL_BTN,
  SELL_BTN, SOUND_BTN, STALL_CARD, WELL_CARD,
  inside, seedBuyRect, seedRowRect, toolRect,
} from './layout.js';
import { sfx, unlockAudio } from './audio.js';
import { hitNotification } from './notify.js';

export function createInput(canvas, app) {
  const state = { mouse: { x: -1, y: -1 }, hoverPlot: -1, cursorPlot: 0 };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function plotAtPoint(x, y) {
    for (let bed = 0; bed < GARDEN.beds; bed += 1) {
      for (let slot = 0; slot < GARDEN.plotsPerBed; slot += 1) {
        const rect = plotRect(bed, slot);
        if (inside(rect, x, y)) return bed * GARDEN.plotsPerBed + slot;
      }
    }
    return -1;
  }

  function applyTool(index) {
    const { world } = app;
    if (app.screen !== 'play') return;
    let result;
    if (world.tool === TOOL_SEED) result = app.doPlant(index);
    else if (world.tool === TOOL_WATER) result = app.doWater(index);
    else if (world.tool === TOOL_HARVEST) result = app.doHarvest(index);
    else result = app.doClear(index);
    if (result && result.ok) app.burst(index, world.tool);
    else if (result) sfx.error();
  }

  function click(x, y) {
    unlockAudio();
    if (app.screen === 'title') {
      app.startGame();
      return;
    }
    if (app.screen === 'summary' || app.screen === 'yearend' || app.screen === 'festival') {
      app.continueFromSummary();
      return;
    }
    if (app.screen === 'market') {
      if (inside(MARKET_SELL_BTN, x, y)) { app.sell(); return; }
      if (inside(MARKET_BACK_BTN, x, y)) { app.closeMarket(); return; }
      return;
    }
    if (app.screen !== 'play') return;
    const { world } = app;
    // Notification toasts sit on top of the garden, so they get the click
    // first — body acts on what the toast is about, × just dismisses it.
    // (Under the help overlay they are hidden, so they take no clicks.)
    if (!app.helpOpen) {
      const hit = hitNotification(app, x, y);
      if (hit) {
        if (hit.part === 'close') app.dismissNotification(hit.toast.id);
        else {
          app.applyNotificationAction(hit.toast);
          app.dismissNotification(hit.toast.id);
        }
        return;
      }
    }
    if (inside(END_DAY_BTN, x, y)) { app.endDay(); return; }
    if (inside(HELP_BTN, x, y)) { app.toggleHelp(); return; }
    if (inside(SOUND_BTN, x, y)) { app.toggleSound(); return; }
    if (inside(SELL_BTN, x, y) || inside(STALL_CARD, x, y)) { app.sell(); return; }
    if (inside(MARKET_CARD, x, y)) { app.openMarket(); return; }
    if (inside(WELL_CARD, x, y)) { app.refill(); return; }
    for (let i = 0; i < TOOLS.length; i += 1) {
      if (inside(toolRect(i), x, y)) { app.setTool(TOOLS[i]); return; }
    }
    for (let i = 0; i < CROPS.length; i += 1) {
      if (inside(seedBuyRect(i), x, y)) { app.buySeed(CROPS[i].id); return; }
      if (inside(seedRowRect(i), x, y)) { app.selectSeed(CROPS[i].id); return; }
    }
    const plot = plotAtPoint(x, y);
    if (plot >= 0) {
      state.cursorPlot = plot;
      applyTool(plot);
    }
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event);
    state.mouse = point;
    state.hoverPlot = app.screen === 'play' ? plotAtPoint(point.x, point.y) : -1;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    click(point.x, point.y);
  });
  canvas.addEventListener('pointerleave', () => {
    state.mouse = { x: -1, y: -1 };
    state.hoverPlot = -1;
  });

  window.addEventListener('keydown', (event) => {
    unlockAudio();
    if (app.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      app.startGame();
      return;
    }
    if ((app.screen === 'summary' || app.screen === 'yearend' || app.screen === 'festival') && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      app.continueFromSummary();
      return;
    }
    if (app.screen === 'market' && (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape' || event.key.toLowerCase() === 'b')) {
      event.preventDefault();
      app.closeMarket();
      return;
    }
    if (app.screen !== 'play') return;
    const cols = GARDEN.plotsPerBed;
    let cursor = state.cursorPlot;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') cursor = cursor % cols === 0 ? cursor + cols - 1 : cursor - 1;
    else if (key === 'arrowright' || key === 'd') cursor = cursor % cols === cols - 1 ? cursor - cols + 1 : cursor + 1;
    else if (key === 'arrowup' || key === 'w') cursor = (cursor - cols + TOTAL_PLOTS) % TOTAL_PLOTS;
    else if (key === 'arrowdown' || key === 's') cursor = (cursor + cols) % TOTAL_PLOTS;
    else if (key === ' ') { event.preventDefault(); applyTool(cursor); return; }
    else if (key === 'enter') { applyTool(cursor); return; }
    else if (key >= '1' && key <= '4') { app.setTool(TOOLS[Number(key) - 1]); return; }
    else if (key === 'q') { app.cycleSeed(); return; }
    else if (key === 'e') { app.endDay(); return; }
    else if (key === 'r') { app.refill(); return; }
    else if (key === 'x') { app.sell(); return; }
    else if (key === 'h') { app.toggleHelp(); return; }
    else if (key === 'm') { app.toggleSound(); return; }
    else return;
    state.cursorPlot = cursor;
    event.preventDefault();
  });

  return state;
}
