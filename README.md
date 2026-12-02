# Petalbrook Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/aminmaghfuri/petalbrook-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/aminmaghfuri/petalbrook-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A quiet little gardening game for the
[make.fun "Make the best gardening game" bounty](https://make.fun/bounty/best-gardening-game-20261201-2200).
Plant six original crops across four seasons in 28 days, water the soil that
carries between days, harvest into your basket, and sell at the market stall —
one crop pays +50% every day. Meet the season goal of 120 coins, then do it
again next season.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Mouse and keyboard: click plots and buttons; arrow keys / WASD move the plot
cursor, Space uses the tool, 1–4 switch tools, Q cycles seeds, E ends the day,
R refills the can at the well, X sells the basket, H help, M sound.

## How it is built

Plain static files under `game/` — no build step, no network request, no
library. One canvas, ES modules split by job:

- `game/src/config.js` — tuning, crops, seasons, palette
- `game/src/random.js` — seeded RNG
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/world.js` — state, rules, economy
- `game/src/layout.js` — every clickable rectangle
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas drawing and HUD
- `game/src/shots.js` — staged screenshot scenes (real play, seeded)
- `game/src/festival.js` — the Harvest Festival: season grade + numbers
- `game/src/market.js` — the Market's price rows and totals
- `game/src/gardener.js` — the gardener character, drawn by hand
- `game/src/main.js` — loop, screens, actions

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the kit's
`vendor/makefun-game.ts`.

## Screenshots

`shots.json` lists the four staged shots (`?shot=cover|festival|summer|winter`,
seed 20261201): the cover shows beds with crops at several stages, the watering
can in hand, the seed and harvest inventories, and the season calendar; the
Harvest Festival at the end of spring, with its grade; a summer garden in full
leaf with a full basket; and a winter garden alive in the snow. Every shot is
a full game screen — the Market stays in the game (open it from the Market
card on the cover) but is not a screenshot, so the judge sees the complete
game in all four frames.

## License

MIT — see `LICENSE`.
