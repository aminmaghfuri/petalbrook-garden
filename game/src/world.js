// Petalbrook Garden — the garden itself: its state, its rules and its economy.
// No drawing and no input here, so the rules can be stepped by real play, by the
// screenshot stager, and by a test, all through the same functions.

import {
  CAN, CHANCE, CROPS, CROP_BY_ID, DAYS_PER_SEASON, DEMAND_BONUS, GARDEN,
  PLOT, SEASONS, SEASON_GOAL, WATER, WILT_AFTER_DAYS,
} from './config.js';
import { makeRng, pick } from './random.js';

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_SHOVEL = 'shovel';
export const TOOLS = [TOOL_SEED, TOOL_WATER, TOOL_HARVEST, TOOL_SHOVEL];
export const TOOL_NAMES = {
  [TOOL_SEED]: 'Seeds',
  [TOOL_WATER]: 'Watering can',
  [TOOL_HARVEST]: 'Harvest hands',
  [TOOL_SHOVEL]: 'Shovel',
};

export const TOTAL_PLOTS = GARDEN.beds * GARDEN.plotsPerBed;
export const YEAR_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** Which season a year-day (1..28) falls in, and which day of it. */
export function seasonOf(day) {
  const index = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return { index, season: SEASONS[index], dayInSeason: ((day - 1) % DAYS_PER_SEASON) + 1 };
}

/** The screen rectangle of one plot, in logical pixels. */
export function plotRect(bed, slot) {
  const x = GARDEN.x + 6 + slot * (PLOT.width + PLOT.gap);
  const y = GARDEN.firstBedY + bed * (GARDEN.bedHeight + GARDEN.bedGap);
  return { x, y, width: PLOT.width, height: PLOT.height };
}

/** Growth per watered day: a favourite season hurries a crop, winter slows all but the hardy. */
export function growthRate(crop, seasonId) {
  let rate = 1 / crop.days;
  if (crop.fav === seasonId) rate *= 1.5;
  if (seasonId === 'winter' && !crop.hardy) rate *= 0.5;
  return rate;
}

/** Coins one harvested crop sells for, with the day's demand and wilting applied. */
export function sellPrice(crop, demandId, wilted) {
  let price = wilted ? Math.max(1, Math.floor(crop.price / 2)) : crop.price;
  if (crop.id === demandId) price = Math.round(price * (1 + DEMAND_BONUS));
  return price;
}

/** The visible growth stage of a plot: 0 sprout, 1 growing, 2 budding, 3 mature. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  if (plot.progress >= 1) return 3;
  if (plot.progress >= 0.66) return 2;
  if (plot.progress >= 0.33) return 1;
  return 0;
}

export function emptyPlot() {
  return { crop: null, progress: 0, water: 0, weed: false, matureDays: 0, wilted: false };
}

/** A fresh garden: a few seeds to start, the can full, day 1 of spring. */
export function newWorld(seed = 20261201) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    day: 1,
    coins: 30,
    seeds: { sunberry: 3, carrot: 2, moonpetal: 2, squash: 0, dewberry: 0, pepper: 0 },
    basket: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    plots: Array.from({ length: TOTAL_PLOTS }, () => emptyPlot()),
    can: CAN.max,
    tool: TOOL_SEED,
    selectedSeed: 'sunberry',
    demand: pick(rng, CROPS).id,
    seasonEarned: 0,
    seasonGoal: SEASON_GOAL,
    stats: { earned: 0, harvested: 0, planted: 0, watered: 0, sold: 0, weeded: 0 },
    rained: false,
    yearOver: false,
    log: ['Welcome to Petalbrook Garden!'],
  };
  return world;
}

export function plotAt(world, index) {
  return world.plots[index];
}

export function basketCount(world) {
  return Object.values(world.basket).reduce((sum, n) => sum + n, 0);
}

export function basketValue(world) {
  return CROPS.reduce((sum, c) => sum + world.basket[c.id] * sellPrice(c, world.demand, false), 0);
}

function say(world, message) {
  // The notes box keeps the last four lines. A run of the same event in a
  // row (watering plot after plot, buying the same seed twice) collapses
  // into one line with a count, so the diary shows distinct recent events
  // instead of the same sentence four times. The count is real: it only
  // grows when the event actually happens again.
  const last = world.log[world.log.length - 1];
  if (last === message) {
    world.log[world.log.length - 1] = `${message} (×2)`;
    return;
  }
  const m = last ? last.match(/^(.*) \(×(\d+)\)$/) : null;
  if (m && m[1] === message) {
    world.log[world.log.length - 1] = `${message} (×${Number(m[2]) + 1})`;
    return;
  }
  world.log.push(message);
  if (world.log.length > 4) world.log.shift();
}

/** Plant the selected seed in an empty, weed-free plot. */
export function plant(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, message: 'No plot there.' };
  if (plot.weed) return { ok: false, message: 'Weeds! Clear them with the shovel first.' };
  if (plot.crop) return { ok: false, message: 'Something already grows here.' };
  const crop = CROP_BY_ID[world.selectedSeed];
  if (world.seeds[crop.id] <= 0) return { ok: false, message: `No ${crop.name} seeds left — buy more.` };
  world.seeds[crop.id] -= 1;
  plot.crop = crop.id;
  plot.progress = 0;
  plot.matureDays = 0;
  plot.wilted = false;
  world.stats.planted += 1;
  say(world, `Planted ${crop.name}.`);
  return { ok: true, message: `Planted ${crop.name}.` };
}

/** Pour the can on a plot: its soil soaks and the crop can grow. */
export function waterPlot(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, message: 'No plot there.' };
  if (plot.weed) return { ok: false, message: 'Clear the weeds before watering.' };
  if (world.can <= 0) return { ok: false, message: 'The can is empty — refill at the well.' };
  if (plot.water >= WATER.max) return { ok: false, message: 'This soil is already soaked.' };
  world.can -= 1;
  plot.water = WATER.max;
  world.stats.watered += 1;
  // Name the crop that was watered, so the garden notes read like a diary
  // instead of the same sentence on every plot.
  say(world, plot.crop ? `Watered the ${CROP_BY_ID[plot.crop].name}.` : 'Watered the bare soil.');
  return { ok: true, message: 'Watered.' };
}

/** Pick a mature crop into the harvest basket. */
export function harvestPlot(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, message: 'No plot there.' };
  if (!plot.crop) return { ok: false, message: 'Nothing grows here yet.' };
  if (plot.progress < 1) return { ok: false, message: 'Not ripe yet — give it another day.' };
  const crop = CROP_BY_ID[plot.crop];
  world.basket[crop.id] += 1;
  world.stats.harvested += 1;
  const name = crop.name + (plot.wilted ? ' (wilted)' : '');
  world.plots[index] = emptyPlot();
  world.plots[index].water = plot.water;
  say(world, `Harvested ${name}.`);
  return { ok: true, message: `Harvested ${name}.`, crop: crop.id };
}

/** Clear weeds, or dig out a crop (wilted or not) to free the plot. */
export function clearPlot(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, message: 'No plot there.' };
  if (plot.weed) {
    plot.weed = false;
    world.stats.weeded += 1;
    say(world, 'Weeds cleared.');
    return { ok: true, message: 'Weeds cleared.' };
  }
  if (plot.crop) {
    const name = CROP_BY_ID[plot.crop].name;
    world.plots[index] = emptyPlot();
    say(world, `Dug out the ${name}.`);
    return { ok: true, message: `Dug out the ${name}.` };
  }
  return { ok: false, message: 'Nothing to clear here.' };
}

/** Buy one seed of a crop, if the player can afford it. */
export function buySeed(world, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return { ok: false, message: 'Unknown seed.' };
  if (world.coins < crop.seed) return { ok: false, message: `Need ${crop.seed} coins for ${crop.name} seeds.` };
  world.coins -= crop.seed;
  world.seeds[cropId] += 1;
  say(world, `Bought ${crop.name} seeds for ${crop.seed} coins.`);
  return { ok: true, message: `Bought ${crop.name} seeds.` };
}

/** Sell the whole basket at today's prices. */
export function sellBasket(world) {
  const count = basketCount(world);
  if (count === 0) return { ok: false, message: 'The basket is empty — harvest something first.' };
  const value = basketValue(world);
  world.coins += value;
  world.seasonEarned += value;
  world.stats.earned += value;
  world.stats.sold += count;
  world.basket = Object.fromEntries(CROPS.map((c) => [c.id, 0]));
  say(world, `Sold ${count} harvest for ${value} coins!`);
  return { ok: true, message: `Sold ${count} harvest for ${value} coins!`, value, count };
}

/** Refill the watering can at the well. Free, but it takes a click. */
export function refillCan(world) {
  if (world.can >= CAN.max) return { ok: false, message: 'The can is already full.' };
  world.can = CAN.max;
  say(world, 'Refilled the watering can at the well.');
  return { ok: true, message: 'Can refilled.' };
}

/**
 * End the day: crops drink and grow, soil dries, rain may fall, weeds may sprout,
 * the season and the trader's demand turn over. Returns a summary for the day card.
 */
export function endDay(world) {
  if (world.yearOver) return null;
  const { index: seasonIndex, season } = seasonOf(world.day);
  const summary = { day: world.day, season: season.id, grew: 0, matured: 0, wilted: 0, thirsty: 0, rained: false, weeds: 0, newSeason: false, yearOver: false };
  world.rained = false;

  for (const plot of world.plots) {
    if (!plot.crop) continue;
    if (plot.water > 0) {
      const before = plot.progress;
      plot.progress = Math.min(1, plot.progress + growthRate(CROP_BY_ID[plot.crop], season.id));
      if (plot.progress > before) summary.grew += 1;
      if (before < 1 && plot.progress >= 1) summary.matured += 1;
    } else {
      summary.thirsty += 1;
    }
    plot.water = Math.max(0, plot.water - 1);
    if (plot.progress >= 1) {
      plot.matureDays += 1;
      if (plot.matureDays > WILT_AFTER_DAYS && !plot.wilted) {
        plot.wilted = true;
        summary.wilted += 1;
      }
    }
  }

  // Rain soaks every plot; weeds sprout on empty ones.
  if (world.rng() < CHANCE.rain) {
    for (const plot of world.plots) plot.water = WATER.max;
    world.rained = true;
    summary.rained = true;
    say(world, 'Rain fell — the soil is soaked.');
  }
  for (const plot of world.plots) {
    if (!plot.crop && !plot.weed && world.rng() < CHANCE.weed) {
      plot.weed = true;
      summary.weeds += 1;
    }
  }

  // Turn the day, the season and the trader's demand.
  world.day += 1;
  if (world.day > YEAR_DAYS) {
    world.yearOver = true;
    summary.yearOver = true;
  } else {
    const next = seasonOf(world.day);
    if (next.index !== seasonIndex) {
      world.seasonEarned = 0;
      summary.newSeason = true;
    }
    let demand = pick(world.rng, CROPS).id;
    if (CROPS.length > 1) {
      while (demand === world.demand) demand = pick(world.rng, CROPS).id;
    }
    world.demand = demand;
    if (summary.newSeason) say(world, `${next.season.name} begins. Demand: ${CROP_BY_ID[world.demand].name}.`);
  }
  return summary;
}
