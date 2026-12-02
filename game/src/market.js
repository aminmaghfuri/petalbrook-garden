// Petalbrook Garden — the Market: the trader's stall as data.
// One module, one job: the price rows and totals the market screen draws.
// The screen itself is drawn in render.js; the screen is real — it opens
// from the Market card on the play screen (input.js), and the screenshot
// stager reaches it from a real played garden (shots.js).

import { CROPS, DEMAND_BONUS } from './config.js';
import { basketCount, basketValue, sellPrice } from './world.js';

/** One row per crop: seed cost, sell price, demand, basket, row value. */
export function marketRows(world) {
  return CROPS.map((crop) => {
    const price = sellPrice(crop, world.demand, false);
    return {
      crop,
      seed: crop.seed,
      price,
      base: crop.price,
      demand: crop.id === world.demand,
      bonus: DEMAND_BONUS,
      inBasket: world.basket[crop.id],
      value: world.basket[crop.id] * price,
    };
  });
}

export function marketTotals(world) {
  return { count: basketCount(world), value: basketValue(world), coins: world.coins };
}
