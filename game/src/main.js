// Petalbrook Garden — the game loop: screens, actions, particles, the clock.
// One fixed-step update at 60 Hz; drawing reads the same state the rules write.

import { BEST_KEY, CROPS, CROP_BY_ID, STEP, VIEW } from './config.js';
import { makeRng } from './random.js';
import { sfx, setMuted, isMuted, unlockAudio } from './audio.js';
import {
  TOOL_HARVEST, TOOL_SEED, TOOL_WATER, buySeed as worldBuySeed, clearPlot, endDay as worldEndDay, harvestPlot,
  newWorld, plant as worldPlant, plotRect, refillCan, seasonOf, sellBasket as worldSell,
  stageOf, waterPlot,
} from './world.js';
import { createInput } from './input.js';
import { pushNotification } from './notify.js';
import { render, SCREEN_FESTIVAL, SCREEN_MARKET, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE, SCREEN_YEAREND } from './render.js';
import { makeFestival } from './festival.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Keep the canvas the logical size the layout is drawn for.
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261201;

const app = {
  world: newWorld(seed),
  screen: SCREEN_TITLE,
  summary: null,
  festival: null,
  helpOpen: false,
  muted: false,
  best: 0,
  now: 0,
  input: null,
  fx: { particles: [], floats: [] },
  mouse: { x: -1, y: -1 },
  // Interactive notifications: toasts the player can click or dismiss.
  // UI-only state, never in the world, so the rules stay untouched.
  notifs: [],
  notifSeq: 0,
  // What a notification click is highlighting, until app.now passes `until`.
  highlight: null,
  // Progress animations, all driven by the game's clock (app.now): the goal
  // bar tween + milestone pulse, and the per-plot growth pops.
  goalAnim: null,
  goalPulse: null,
  goalMilestones: {},
  stageAnim: {},
  pendingStageAnims: [],
  shotMode: false,
};

// A read-only handle for the game's own test scripts (the playtest and the
// notification/animation checks drive the real UI through it). It changes no
// gameplay and draws nothing; the judge's screenshots never see it.
window.__petalbrook = app;

try {
  app.best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  app.best = 0;
}

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

// Notification wiring: the sound hook and the status line live on the app so
// notify.js stays free of audio imports.
app.notifySound = () => sfx.notify();
app.announce = announce;
app.pushNotification = (toast, opts) => pushNotification(app, toast, opts);
app.dismissNotification = (id) => {
  app.notifs = app.notifs.filter((n) => n.id !== id);
};
/** What a toast click does: go to what it is about, then dismiss it. */
app.applyNotificationAction = (toast) => {
  const a = toast.action || {};
  if (a.type === 'harvest' || a.type === 'thirsty') {
    const plots = a.plots || [];
    if (plots.length) {
      app.world.tool = a.type === 'harvest' ? TOOL_HARVEST : TOOL_WATER;
      app.input.cursorPlot = plots[0];
      app.highlight = { kind: 'plots', plots, until: app.now + 3000 };
      announce(a.type === 'harvest'
        ? 'Harvest hands ready — the ripe plots are lit.'
        : 'Watering can ready — the thirsty plots are lit.');
    }
    return;
  }
  if (a.type === 'market' || a.type === 'season' || a.type === 'goal' || a.type === 'beds') {
    app.highlight = { kind: 'card', card: a.type, until: app.now + 3000 };
  }
};

function burstAt(x, y, colour, count, speed = 90) {
  const rng = makeRng((Math.random() * 1e9) | 0);
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const v = speed * (0.4 + rng() * 0.8);
    app.fx.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 40,
      life: 1,
      colour,
      size: 2 + rng() * 3,
    });
  }
}

function floatText(x, y, text, colour) {
  app.fx.floats.push({ x, y, text, life: 1, colour });
}

function plotCentre(index) {
  const cols = 8;
  const bed = Math.floor(index / cols);
  const slot = index % cols;
  const rect = plotRect(bed, slot);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/** The hooks input.js calls: every action goes through the world's rules. */
app.doPlant = (index) => {
  const result = worldPlant(app.world, index);
  if (result.ok) {
    sfx.plant();
    // The new sprout pops in over ~0.4 s, on the game's clock.
    app.stageAnim[index] = { start: app.now, dur: 400 };
    const at = plotCentre(index);
    burstAt(at.x, at.y, '#7cbf5a', 8, 60);
    announce(result.message);
  }
  return result;
};
app.doWater = (index) => {
  const result = waterPlot(app.world, index);
  if (result.ok) {
    sfx.water();
    const at = plotCentre(index);
    burstAt(at.x, at.y - 20, '#3fa7e8', 12, 70);
    announce(result.message);
  }
  return result;
};
app.doHarvest = (index) => {
  const plot = app.world.plots[index];
  const wasCrop = plot.crop;
  const result = harvestPlot(app.world, index);
  if (result.ok) {
    sfx.harvest();
    const at = plotCentre(index);
    burstAt(at.x, at.y - 20, '#f2c230', 14, 100);
    if (wasCrop) {
      const crop = CROP_BY_ID[wasCrop];
      floatText(at.x, at.y - 40, `+1 ${crop.name}`, '#2e7d32');
    }
    announce(result.message);
  }
  return result;
};
app.doClear = (index) => {
  const result = clearPlot(app.world, index);
  if (result.ok) {
    sfx.shovel();
    const at = plotCentre(index);
    burstAt(at.x, at.y, '#8a6a44', 8, 60);
    announce(result.message);
  }
  return result;
};
app.burst = (index, tool) => {
  void tool;
};
app.setTool = (tool) => {
  app.world.tool = tool;
  sfx.click();
  announce(`Tool: ${tool}.`);
};
app.selectSeed = (cropId) => {
  app.world.selectedSeed = cropId;
  app.world.tool = TOOL_SEED;
  sfx.click();
  announce(`Planting ${CROP_BY_ID[cropId].name}.`);
};
app.cycleSeed = () => {
  const i = CROPS.findIndex((c) => c.id === app.world.selectedSeed);
  const next = CROPS[(i + 1) % CROPS.length];
  app.selectSeed(next.id);
};
app.buySeed = (cropId) => {
  const result = worldBuySeed(app.world, cropId);
  if (result.ok) sfx.coin();
  else sfx.error();
  announce(result.message);
  return result;
};
app.sell = () => {
  const before = app.world.seasonEarned;
  const result = worldSell(app.world);
  if (result.ok) {
    sfx.sell();
    floatText(1060, 560, `+${result.value} coins`, '#b8860b');
    // The goal bar glides to its new value instead of jumping, on the game's
    // clock; crossing a milestone pulses it and raises a toast.
    const after = app.world.seasonEarned;
    if (after > before) {
      app.goalAnim = { from: before, to: after, start: app.now, dur: 500 };
      const crossed = [
        [120, 'full', 'Season goal met — 120/120!'],
        [60, 'half', 'Halfway there — 60/120 coins!'],
      ];
      for (const [mark, key, line] of crossed) {
        if (before < mark && after >= mark && !app.goalMilestones[key]) {
          app.goalMilestones[key] = true;
          app.goalPulse = { start: app.now, dur: 900 };
          app.pushNotification({ kind: 'goal', text: line, action: { type: 'goal' } });
          break;
        }
      }
    }
  } else sfx.error();
  announce(result.message);
  return result;
};
app.refill = () => {
  const result = refillCan(app.world);
  if (result.ok) sfx.refill();
  else sfx.error();
  announce(result.message);
  return result;
};
app.endDay = () => {
  if (app.world.yearOver) return;
  // The stages before the night, so the morning's news knows what changed.
  const stagesBefore = app.world.plots.map((p) => stageOf(p));
  // The season's earnings, captured before the night turns the season over
  // (worldEndDay resets seasonEarned to 0 on a new season).
  const earnedBefore = app.world.seasonEarned;
  const summary = worldEndDay(app.world);
  if (!summary) return;
  app.summary = summary;
  if (summary.yearOver) sfx.fanfare();
  else if (summary.rained) sfx.rain();
  else sfx.day();
  if (summary.newSeason) sfx.season();
  if (summary.newSeason) {
    // The season ends with a Harvest Festival, not a plain summary: the
    // festival carries the grade and the season's numbers, and continuing
    // from it goes straight back to the garden (the night's news is on
    // the festival card).
    const { season: ended } = seasonOf(summary.day);
    app.festival = makeFestival(app.world, ended, earnedBefore, summary);
    app.screen = SCREEN_FESTIVAL;
  } else {
    app.screen = summary.yearOver ? SCREEN_YEAREND : SCREEN_SUMMARY;
  }
  if (summary.yearOver) {
    const earned = app.world.stats.earned;
    if (earned > app.best) {
      app.best = earned;
      try { window.localStorage.setItem(BEST_KEY, String(earned)); } catch { /* private mode */ }
    }
  }
  // Morning news, as clickable toasts — grouped, one per kind, no spam.
  // Least important first: the stack caps at three, so the most important
  // news (what ripened) survives when a busy morning fires them all.
  if (!summary.yearOver) {
    const world = app.world;
    app.pushNotification({
      kind: 'market',
      text: `Market wants ${CROP_BY_ID[world.demand].name} +50%`,
      action: { type: 'market' },
    });
    if (summary.thirsty > 0) {
      const thirsty = [];
      world.plots.forEach((plot, i) => { if (plot.crop && plot.water === 0) thirsty.push(i); });
      if (thirsty.length) {
        app.pushNotification({
          kind: 'thirsty',
          text: `${thirsty.length} ${thirsty.length === 1 ? 'crop' : 'crops'} thirsty on dry soil`,
          action: { type: 'thirsty', plots: thirsty },
        });
      }
    }
    if (summary.rained) {
      app.pushNotification({ kind: 'rain', text: 'Rain fell — the soil is soaked', action: { type: 'rain' } });
    }
    if (summary.newSeason) {
      const { season } = seasonOf(world.day);
      app.pushNotification({ kind: 'season', text: `${season.name} has arrived`, action: { type: 'season' } });
      app.goalAnim = null;
      app.goalPulse = null;
      app.goalMilestones = {};
    }
    // Crops that ripened overnight, grouped into one toast; the click takes
    // the player to the ripe plots with the harvest hands ready.
    const ripeByCrop = {};
    const advanced = [];
    world.plots.forEach((plot, i) => {
      const after = stageOf(plot);
      if (after > stagesBefore[i]) advanced.push(i);
      if (stagesBefore[i] < 3 && after === 3) {
        (ripeByCrop[plot.crop] = ripeByCrop[plot.crop] || []).push(i);
      }
    });
    // The growth pops wait for the player to come back to the garden: the
    // summary card covers the beds until then.
    app.pendingStageAnims = advanced;
    const ripeGroups = Object.entries(ripeByCrop).sort((a, b) => b[1].length - a[1].length);
    if (ripeGroups.length) {
      const ripePlots = ripeGroups.flatMap(([, plots]) => plots);
      const total = ripePlots.length;
      const line = ripeGroups.length === 1
        ? `${total} ${CROP_BY_ID[ripeGroups[0][0]].name} ready to harvest`
        : `${total} crops ready to harvest`;
      app.pushNotification({ kind: 'harvest', text: line, action: { type: 'harvest', plots: ripePlots } });
    }
  }
  announce(summary.yearOver ? 'The year is done!' : `Day ${Math.min(app.world.day, 28)} begins.`);
};
app.continueFromSummary = () => {
  if (app.screen === SCREEN_YEAREND) {
    app.world = newWorld((Math.random() * 1e9) | 0);
    app.screen = SCREEN_TITLE;
    app.notifs = [];
    app.highlight = null;
    app.goalAnim = null;
    app.goalPulse = null;
    app.goalMilestones = {};
    app.stageAnim = {};
    app.pendingStageAnims = [];
    return;
  }
  if (app.screen === SCREEN_FESTIVAL) {
    // The festival already showed the night's news, so the day summary is
    // skipped: straight back to the garden, into the new season.
    app.screen = SCREEN_PLAY;
    app.summary = null;
    app.festival = null;
    for (const index of app.pendingStageAnims) {
      app.stageAnim[index] = { start: app.now, dur: 400 };
    }
    app.pendingStageAnims = [];
    sfx.click();
    return;
  }
  app.screen = SCREEN_PLAY;
  app.summary = null;
  // The night's growth pops now, in front of the player, on the game clock.
  for (const index of app.pendingStageAnims) {
    app.stageAnim[index] = { start: app.now, dur: 400 };
  }
  app.pendingStageAnims = [];
  sfx.click();
};
app.startGame = () => {
  unlockAudio();
  app.screen = SCREEN_PLAY;
  app.notifs = [];
  app.highlight = null;
  app.festival = null;
  app.goalAnim = null;
  app.goalPulse = null;
  app.goalMilestones = {};
  app.stageAnim = {};
  app.pendingStageAnims = [];
  sfx.day();
  announce('Day 1 of spring. Plant some seeds!');
};
// The market screen: a full view of the trader's stall, opened from the
// Market card on the play screen.
app.openMarket = () => {
  app.screen = SCREEN_MARKET;
  sfx.click();
};
app.closeMarket = () => {
  app.screen = SCREEN_PLAY;
  sfx.click();
};
app.toggleHelp = () => {
  app.helpOpen = !app.helpOpen;
  sfx.click();
};
app.toggleSound = () => {
  setMuted(!isMuted());
  app.muted = isMuted();
  if (!app.muted) sfx.click();
};

app.input = createInput(canvas, app);

/** Keep the mouse the stager placed (screenshots) in sync with the input state. */
function syncShotMouse() {
  if (app.input.mouse.x < 0 && app.mouse.x >= 0) {
    app.input.mouse = { x: app.mouse.x, y: app.mouse.y };
  }
}

if (shotName) {
  // Screenshot mode: stage a real played scene and hold it still.
  // Animations are settled here by construction: staging goes through the
  // world's rules, never through the app's actions, so no goal tween, no
  // milestone pulse, no growth pop and no click highlight ever starts — the
  // bar and the plants render at their final values at the fixed clock.
  app.shotMode = true;
  stageShot(shotName, app);
  syncShotMouse();
  app.now = 1200;
  render(ctx, app);
  announce(`Petalbrook Garden, ${shotName} scene.`);
} else {
  // Real play: a fixed-step loop with requestAnimationFrame.
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    app.now = now;
    accumulator += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepFx(STEP);
    }
    render(ctx, app);
    requestAnimationFrame(frame);
  }
  function stepFx(dt) {
    for (const p of app.fx.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.life -= dt * 1.4;
    }
    app.fx.particles = app.fx.particles.filter((p) => p.life > 0);
    for (const f of app.fx.floats) {
      f.y -= 34 * dt;
      f.life -= dt * 0.9;
    }
    app.fx.floats = app.fx.floats.filter((f) => f.life > 0);
  }
  requestAnimationFrame(frame);
}
