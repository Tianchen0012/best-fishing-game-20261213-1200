# Duskwater — one evening on the lake

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Tianchen0012/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Tianchen0012/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete fishing game in the browser: one evening, 17:00 until dark, on a
dock over a lake that changes as the light dies. Cast into the reeds, open
water, or the deep hole; read the bobber's nibbles; strike on the plunge;
then work the fish in without snapping the line. Every catch is sold on the
spot and written into the catch log, and the coins buy gear that changes the
cast, the bite, and the fight. The rarest fish — the Ember Koi, the Glass
Eel, Old Lantern himself — only wake at dusk.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network, no build step, no libraries — vanilla canvas and
WebAudio-synthesised sound.

- **Hold SPACE / mouse** to charge the cast, **release** to throw. Power
  chooses the zone: reeds (pike), open water (trout, koi), deep hole
  (catfish, eels, Old Lantern).
- **Wait.** A fish slides under the bobber and nibbles — gossip. When the
  bobber plunges and the **!** pops, **press SPACE** to strike. Too early
  scares it; too late loses the bait.
- **Fight.** Hold to reel, release to rest. When the fish surges, ease off
  or the tension meter fills and the line snaps. Bigger fish surge harder
  and longer, but they tire.
- **B** opens the tackle shop (rods, bait, braided line, lantern, coffee);
  keys **1–7** or click to buy. **M** mutes, **P** pauses, **R** restarts
  after nightfall.
- Mind the clock: four minutes of evening, feeding frenzies, and dusk
  species that only feed late. The day ends with a grade and a final tally
  of what the evening was worth.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `main.js` (state machine and input), `render.js` (canvas art: sunset,
  water, dock, angler, species-true fish), `hud.js` (clock, catch log,
  meters, shop, overlays), `fish.js` (species, zones, catch values),
  `audio.js` (synthesised water, crickets, plucked melody, effects).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four renders of the game itself, staged from real game
  state with `?shot=cover|cast|shop|catch&seed=7`.

MIT licensed. Every name, fish, and note of music is original to Duskwater.

Built for the make.fun fishing-game bounty; good luck out there.
