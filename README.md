# BANNERLINE — capture 3 banners, 5 heroes, 4 classes, 12 raiders, 3 maps, +2 damage per banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/msgoone/ringfall-tactics-v4/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/msgoone/ringfall-tactics-v4/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game in plain canvas JavaScript. Three giant banners stand on every
10x7 map. Stand a hero on a banner to capture it: your whole squad gains +2 damage per
banner held, and raiders can flip banners back for their own bonus. Hold all 3 banners
or rout the raider force to clear the map.

## How to play

- Click a hero, click a blue tile to move (breadth-first move range, walls and rivers block).
- Click a red-bracketed raider to preview damage, hit %, kill or remaining HP, and every
  modifier by name (banners, hill, charge, shield wall, forest cover). Click again to strike.
- 5 heroes: Knight (shield wall), Lancer (charge +3), Archer (range 3), Mage (splash),
  Cleric (heal 7). Raiders hunt heroes and steal banners; a red ! marks raiders that can
  reach you next turn.
- Terrain changes the plan: forest cover -20% hit, hills +1 damage, walls block,
  rivers need the bridge.
- 3 campaign maps with a 1-of-3 upgrade draft between them, plus Daily and Skirmish modes,
  gold bounties, S/A/B/C rank, procedural audio, particles, and a battle log that explains
  every miss.

Keyboard: Tab next hero, Space end turn, R restart, M mute.

## Run

Serve the `game/` folder with any static server and open `game/index.html`, or hand the
entry in with `node main.ts` (writes the dossier to `/output`, or to
`MAKEFUN_OUTPUT_DIR` when set). Screenshot presets: `?shot=hero`, `?shot=preview`,
`?shot=banner`, `?shot=draft`. Fuzz harness: `?sim=100`.

## Structure

- `game/src/data.js` — classes, raider types, the 3 maps, drafts, terrain notes.
- `game/src/art.js` — chunky unit silhouettes, terrain tiles, banner flags.
- `game/src/main.js` — game state, move/combat rules, raider AI, rendering, input, staging.
- `vendor/makefun-game.ts` — the kit library, unchanged.
