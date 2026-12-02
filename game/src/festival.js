// Petalbrook Garden — the Harvest Festival: the season-end screen.
// When a season ends, the gardener celebrates the season's harvest with a
// grade and the season's numbers. One module, one job: festival data.
// The screen is real: it opens in live play at every season end (main.js),
// and the screenshot stager reaches it by playing a real season (shots.js).

import { CROP_BY_ID } from './config.js';

/** The season's grade, from coins earned against the season goal. */
export function gradeFor(earned, goal) {
  const ratio = earned / goal;
  if (ratio >= 1.5) return { letter: 'S', label: 'A bumper season!' };
  if (ratio >= 1) return { letter: 'A', label: 'Goal met — a fine season!' };
  if (ratio >= 0.75) return { letter: 'B', label: 'Nearly there — a good season.' };
  return { letter: 'C', label: 'A gentle season.' };
}

/** The night's events, as short lines for the festival card. */
function nightLines(summary) {
  const lines = [];
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  if (summary.rained) lines.push('Rain fell overnight — every plot is soaked.');
  lines.push(`${plural(summary.grew, 'crop', 'crops')} grew${summary.matured > 0 ? `, ${plural(summary.matured, 'crop', 'crops')} ripened` : ''}.`);
  if (summary.thirsty > 0) lines.push(`${plural(summary.thirsty, 'crop', 'crops')} stayed thirsty on dry soil.`);
  if (summary.weeds > 0) lines.push(`${plural(summary.weeds, 'weed', 'weeds')} sprouted.`);
  if (summary.wilted > 0) lines.push(`${plural(summary.wilted, 'crop', 'crops')} wilted after waiting too long.`);
  return lines;
}

/**
 * Build the festival for a season that just ended: the grade, the season's
 * numbers and the year's totals so far. `earned` is the season's earnings
 * captured before the season turned over (world.seasonEarned resets to 0).
 */
export function makeFestival(world, season, earned, summary) {
  return {
    season: season.id,
    seasonName: season.name,
    earned,
    goal: world.seasonGoal,
    grade: gradeFor(earned, world.seasonGoal),
    demandName: CROP_BY_ID[world.demand].name,
    harvested: world.stats.harvested,
    planted: world.stats.planted,
    totalEarned: world.stats.earned,
    coins: world.coins,
    lines: nightLines(summary),
  };
}
