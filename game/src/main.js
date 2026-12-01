// Petalbrook Garden — the game loop: screens, actions, particles, the clock.
// One fixed-step update at 60 Hz; drawing reads the same state the rules write.

import { BEST_KEY, CROPS, CROP_BY_ID, STEP, VIEW } from './config.js';
import { makeRng } from './random.js';
import { sfx, setMuted, isMuted, unlockAudio } from './audio.js';
import {
  TOOL_SEED, buySeed as worldBuySeed, clearPlot, endDay as worldEndDay, harvestPlot,
  newWorld, plant as worldPlant, plotRect, refillCan, sellBasket as worldSell,
  waterPlot,
} from './world.js';
import { createInput } from './input.js';
import { render, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE, SCREEN_YEAREND } from './render.js';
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
  helpOpen: false,
  muted: false,
  best: 0,
  now: 0,
  input: null,
  fx: { particles: [], floats: [] },
  mouse: { x: -1, y: -1 },
};

try {
  app.best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  app.best = 0;
}

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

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
  const result = worldSell(app.world);
  if (result.ok) {
    sfx.coin();
    floatText(1060, 560, `+${result.value} coins`, '#b8860b');
  } else sfx.error();
  announce(result.message);
  return result;
};
app.refill = () => {
  const result = refillCan(app.world);
  if (result.ok) sfx.water();
  else sfx.error();
  announce(result.message);
  return result;
};
app.endDay = () => {
  if (app.world.yearOver) return;
  const summary = worldEndDay(app.world);
  if (!summary) return;
  app.summary = summary;
  if (summary.rained) sfx.rain();
  else sfx.day();
  if (summary.newSeason) sfx.season();
  app.screen = summary.yearOver ? SCREEN_YEAREND : SCREEN_SUMMARY;
  if (summary.yearOver) {
    const earned = app.world.stats.earned;
    if (earned > app.best) {
      app.best = earned;
      try { window.localStorage.setItem(BEST_KEY, String(earned)); } catch { /* private mode */ }
    }
  }
  announce(summary.yearOver ? 'The year is done!' : `Day ${Math.min(app.world.day, 28)} begins.`);
};
app.continueFromSummary = () => {
  if (app.screen === SCREEN_YEAREND) {
    app.world = newWorld((Math.random() * 1e9) | 0);
    app.screen = SCREEN_TITLE;
    return;
  }
  app.screen = SCREEN_PLAY;
  app.summary = null;
  sfx.click();
};
app.startGame = () => {
  unlockAudio();
  app.screen = SCREEN_PLAY;
  sfx.day();
  announce('Day 1 of spring. Plant some seeds!');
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
