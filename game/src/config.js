// Petalbrook Garden — every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { id: 'spring', name: 'Spring', short: 'SPR', sky: ['#bfe8ff', '#dff3d8'], grass: '#7cbf5a', bed: '#6b4a2f', leaf: '#4e9a3d' },
  { id: 'summer', name: 'Summer', short: 'SUM', sky: ['#8fd4ff', '#e8f7c8'], grass: '#5fb53f', bed: '#7a5233', leaf: '#3f8f2f' },
  { id: 'autumn', name: 'Autumn', short: 'AUT', sky: ['#ffd9a0', '#f7e3c0'], grass: '#c9a13b', bed: '#6e4526', leaf: '#c96a1e' },
  { id: 'winter', name: 'Winter', short: 'WIN', sky: ['#cfe0f2', '#eef4fa'], grass: '#e6edf3', bed: '#5d4630', leaf: '#6f9a8e' },
];

/**
 * Six original crops. days = watered days to mature; price = coins per harvest;
 * fav = the season it loves (grows half a day faster); hardy = still grows in winter.
 * value is tuned so slow crops pay best per day, and every crop beats its seed cost.
 */
export const CROPS = [
  { id: 'sunberry', name: 'Sunberry', short: 'Sunberry', days: 2, seed: 2, price: 6, fav: 'summer', hardy: false, colour: '#e8483f', leaf: '#3f8f2f', blurb: 'Quick and cheerful' },
  { id: 'carrot', name: 'Cinder Carrot', short: 'Carrot', days: 3, seed: 3, price: 9, fav: 'autumn', hardy: true, colour: '#f07818', leaf: '#4e9a3d', blurb: 'Grows through frost' },
  { id: 'moonpetal', name: 'Moonpetal', short: 'Moonpetal', days: 3, seed: 4, price: 12, fav: 'spring', hardy: false, colour: '#b9c8ff', leaf: '#5a7d4a', blurb: 'Blooms at dusk' },
  { id: 'squash', name: 'Star Squash', short: 'Squash', days: 4, seed: 5, price: 16, fav: 'summer', hardy: false, colour: '#f2c230', leaf: '#2f7d3a', blurb: 'Big and golden' },
  { id: 'dewberry', name: 'Dewberry', short: 'Dewberry', days: 4, seed: 6, price: 18, fav: 'spring', hardy: false, colour: '#8a5fd0', leaf: '#3d7a44', blurb: 'Sweet morning fruit' },
  { id: 'pepper', name: 'Lantern Pepper', short: 'Pepper', days: 5, seed: 8, price: 26, fav: 'autumn', hardy: false, colour: '#d42a2a', leaf: '#2e6b34', blurb: 'Slow, worth the wait' },
];
export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

/** Garden geometry: 3 beds, 8 plots each. */
export const GARDEN = { beds: 3, plotsPerBed: 8, x: 16, bedWidth: 880, bedHeight: 148, bedGap: 16, firstBedY: 84 };
export const PLOT = { width: 102, height: 130, gap: 6 };

/** The watering can: pours before it runs dry; the well refills it for free. */
export const CAN = { max: 8 };
/** A plot's soil moisture, 0 dry, 1 damp, 2 soaked. Crops grow only when moisture > 0. */
export const WATER = { max: 2 };
/** A mature crop left unpicked this many days wilts and sells for half. */
export const WILT_AFTER_DAYS = 2;
/** Coins the season goal asks the player to earn (by selling harvests) each season. */
export const SEASON_GOAL = 120;
/** Daily chances, rolled with the seeded RNG at day end. */
export const CHANCE = { rain: 0.22, weed: 0.07 };
/** The trader's daily demand pays this bonus on one crop. */
export const DEMAND_BONUS = 0.5;

export const PALETTE = {
  panel: '#fff8e7',
  panelEdge: '#d8c49a',
  ink: '#3a2c1c',
  muted: '#7a6a52',
  gold: '#e8a91c',
  coin: '#f2c230',
  water: '#3fa7e8',
  danger: '#c0392b',
  good: '#2e7d32',
  button: '#4e9a3d',
  buttonEdge: '#2f6b24',
  soilDry: '#8a6a44',
  soilDamp: '#6e4f2e',
  soilWet: '#4f3a22',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'petalbrook.best';
