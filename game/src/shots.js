// The screenshot scenes behind ?shot=cover|planting|harvest|winter.
// Each scene plays the real rules forward from a fresh world with a seeded
// autopilot — planting, watering, harvesting and selling through the same
// functions a player uses — so every frame is what real play looks like, and
// the same seed always gives the same frame. The cover shows the whole game
// at its best: beds with crops at several stages, the watering can in hand,
// the seed and harvest inventories, and the season calendar on screen.

import { CROPS } from './config.js';
import {
  TOOL_WATER, buySeed, clearPlot, endDay, harvestPlot, newWorld, plant,
  refillCan, sellBasket, waterPlot,
} from './world.js';
import { SCREEN_PLAY } from './render.js';

/**
 * Stock the shop for staging: the scenes are about showing the game, so the
 * stager starts with seeds and coins to spend. Everything after that — every
 * plant, pour and pick — still goes through the real rules.
 */
function stockUp(world) {
  for (const crop of CROPS) world.seeds[crop.id] = 12;
  world.coins = 200;
}

/**
 * Water every plot that holds a crop, refilling the can at the well as needed.
 * Returns how many plots were watered.
 */
function waterAll(world) {
  let watered = 0;
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (!plot.crop || plot.water >= 2) continue;
    if (world.can <= 0) refillCan(world);
    if (waterPlot(world, index).ok) watered += 1;
  }
  return watered;
}

/** Shovel every weed, the way a diligent gardener starts the morning. */
function clearWeeds(world) {
  let cleared = 0;
  for (let index = 0; index < world.plots.length; index += 1) {
    if (world.plots[index].weed && clearPlot(world, index).ok) cleared += 1;
  }
  return cleared;
}

/** Pick ripe crops, oldest first, so nothing sits long enough to wilt. */
function harvestOldest(world, count) {
  const ripe = [];
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (plot.crop && plot.progress >= 1) ripe.push(index);
  }
  ripe.sort((a, b) => world.plots[b].matureDays - world.plots[a].matureDays || a - b);
  let picked = 0;
  for (const index of ripe) {
    if (picked >= count) break;
    if (harvestPlot(world, index).ok) picked += 1;
  }
  return picked;
}

/**
 * Fill every empty, weed-free plot with a crop (one crop per column, so the
 * beds read as tidy rows), buying a seed first when the packet is empty.
 */
function fillBeds(world) {
  let planted = 0;
  for (let index = 0; index < world.plots.length; index += 1) {
    const plot = world.plots[index];
    if (plot.crop || plot.weed) continue;
    const crop = CROPS[index % CROPS.length];
    if (world.seeds[crop.id] <= 0 && !buySeed(world, crop.id).ok) continue;
    world.selectedSeed = crop.id;
    if (plant(world, index).ok) planted += 1;
  }
  return planted;
}

/**
 * Play `days` mornings the way a diligent gardener would: clear weeds, pick
 * what is ripe (only while `world.day` is at most `harvestThroughDay`, so the
 * last days' ripening stays on the beds for the shot), fill empty plots, water
 * everything, sell the basket now and then to fund seeds, and sleep.
 */
function playDays(world, days, harvestThroughDay) {
  for (let d = 0; d < days; d += 1) {
    clearWeeds(world);
    if (world.day <= harvestThroughDay) harvestOldest(world, 99);
    fillBeds(world);
    waterAll(world);
    if (world.day % 5 === 0 && world.day < harvestThroughDay) sellBasket(world);
    endDay(world);
  }
}

/**
 * Top the seed packets back up (through the real shop, with the staged coins),
 * so the shot shows a shop ready to plant from rather than empty packets.
 */
function topUpSeeds(world, count) {
  for (const crop of CROPS) {
    while (world.seeds[crop.id] < count) {
      if (!buySeed(world, crop.id).ok) break;
    }
  }
}

/**
 * Stage `name` on a fresh world and hand back the app state to render:
 * the screen, the tool in hand, and where the mouse rests for the shot.
 */
export function stageShot(name, app) {
  const world = newWorld(20261201);
  app.world = world;
  app.screen = SCREEN_PLAY;
  app.helpOpen = false;
  app.summary = null;
  app.fx.particles = [];
  app.fx.floats = [];

  if (name === 'planting') {
    // Spring, day 2: fresh seeds in the soil, sprouts showing, can in hand.
    // Most plots planted, spread across all three beds, a few left empty.
    stockUp(world);
    const plantCycle = ['sunberry', 'moonpetal', 'carrot'];
    let planted = 0;
    for (let index = 0; index < world.plots.length; index += 1) {
      if (index % 4 === 3) continue; // leave a little breathing room
      const plot = world.plots[index];
      if (plot.crop || plot.weed) continue;
      world.selectedSeed = plantCycle[planted % plantCycle.length];
      if (plant(world, index).ok) planted += 1;
    }
    waterAll(world);
    endDay(world);
    waterAll(world);
    topUpSeeds(world, 3);
    refillCan(world);
    world.tool = TOOL_WATER;
    app.mouse = { x: 430, y: 300 };
    return { mouse: app.mouse };
  }

  if (name === 'harvest') {
    // Summer, day 9: a full garden with ripe crops on the beds, a full basket.
    stockUp(world);
    playDays(world, 8, 7);
    waterAll(world);
    topUpSeeds(world, 3);
    refillCan(world);
    world.tool = TOOL_WATER;
    app.mouse = { x: 640, y: 330 };
    return { mouse: app.mouse };
  }

  if (name === 'winter') {
    // Winter, day 22: hardy crops in the snow, late in the year, basket full.
    stockUp(world);
    playDays(world, 21, 20);
    waterAll(world);
    topUpSeeds(world, 3);
    refillCan(world);
    world.tool = TOOL_WATER;
    app.mouse = { x: 300, y: 300 };
    return { mouse: app.mouse };
  }

  // Cover (default): spring day 5, every stage on show at once — and the
  // season goal bar already part-filled: a basket was sold on day 4, then
  // the garden kept growing, so a fresh basket is on show too.
  stockUp(world);
  playDays(world, 3, 3);
  sellBasket(world);
  playDays(world, 1, 4);
  harvestOldest(world, 2);
  waterAll(world);
  topUpSeeds(world, 3);
  refillCan(world);
  world.tool = TOOL_WATER;
  app.mouse = { x: 540, y: 320 };
  return { mouse: app.mouse };
}

export const SHOT_NAMES = ['cover', 'planting', 'harvest', 'winter'];
