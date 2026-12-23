# Sunset Kart Racer

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/dhhw31/sunset-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/dhhw31/sunset-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A chase-view kart racer built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Eight karts, three laps, one coastal circuit at golden hour. You start 8th
on the grid and chase seven named rivals past palm trees, beach umbrellas,
billboards and two lighthouses, under the Sunset Coast arches and across
the chequered finish line. Hold a drift through the hairpin to charge a
boost, smash through item boxes for a Turbo Pepper, a Bubble Shield or a
Storm Charm that slows the pack ahead, and watch the live standings,
minimap, lap counter and speedometer as you fight for 1st.

Canvas 2D pseudo-3D with a segmented road projection, parallax sunset,
sea glitter, procedural kart and scenery art, drift sparks, boost flames,
confetti and WebAudio engine/drift/item sounds. No libraries, no network,
no image or audio files — plain static files under `game/`.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W | accelerate |
| ↓ / S | brake |
| ← → / A D | steer |
| Shift (while steering) | drift — release charged for a boost |
| Space / E (or double-click) | use item |
| Mouse (hold & move) | steer + accelerate |
| Enter / click | start / race again |
| P | pause |
| R | restart race |
| M | mute |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

`main.ts` is the make.fun entry program: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored `vendor/makefun-game.ts`.

Screenshot scenes are staged deterministically with
`?shot=cover|drift|item|finish&seed=1`.
