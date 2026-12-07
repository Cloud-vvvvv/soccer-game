# WIND BENDER — 25 Free Kicks, 3 Ways to Bend It

*Bend the Free Kick Around the Wall — 8 teams · 4 stadiums · 2 modes · 5 boosts*

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Cloud-vvvvv/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Cloud-vvvvv/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Entry for the make.fun bounty
[`best-soccer-game-20261207-1600`](https://make.fun/bounty/best-soccer-game-20261207-1600)
— $100 reward, 50 places paid, entries close 2026-12-09 00:00 Beijing time
(2026-12-08 16:00 UTC). Entry fee: none.

## What it is

A complete, original soccer game, played offline in a desktop browser from
static files. You are the set-piece specialist of your club — and the
striker when the match is on the line.

- **The twist is in the title: WIND BENDER.** A free kick is not a shot,
  it is a bend. Aim off-target, put curl on the ball, read the wind arrow,
  and let the Magnus bend carry it round the wall and away from the
  keeper's dive — the ball visibly curls in flight, with a golden trail
  and wind particles drifting across the pitch. Power shots fly flat and
  fast (the keeper reads them late); chips float a lofted arc over the
  jumping wall.
- **8 teams** — Hefei Hurricanes, Shanghai Typhoons, Beijing Blizzard,
  Guangzhou Thunder, Chengdu Spice, Wuhan Waves, Shenzhen Sparks, Hangzhou
  Herons — each with its own power / curl / keeper / speed stats.
- **4 stadiums** — Hurricane Bowl (calm), Harbour Ground, Cliffside Arena,
  Mountain Top (wild wind 4–8) — each with its own wind band, pitch tint
  and crowd.
- **2 modes** — a **Free-Kick Shootout** (25 free kicks, 5 rounds of 5)
  and a **Full Match** (5 v 5, 2:00 on the clock, you are the striker).
- **3 shot types on every kick** — POWER, CURL (+25 Bender bonus) and
  CHIP (+25, floats over the wall). A choice every single kick, not one
  fixed path.
- **Choices between rounds** — after each round, pick 1 of 3 boosts:
  Calm Boots (wind halved), Curl Master (+20 curl), Golden Boot (double
  points), Steady Nerves (keeper guesses worse), Tailwind (wind blows
  with your bend). In the match, half-time asks for a formation:
  All Out Attack, Balanced, or Park the Bus — plus 3 Thunder Shots a
  match, unstoppable strikes you choose when to spend.
- **A real match that can end** — scoreboard and clock always visible,
  full-time whistle, and a defined WIN: 12+ goals wins the shootout
  (18+ is a Golden Win); outscore them to win the match. Lose, and the
  end screen tells you exactly why: keeper saves, wall blocks, misses,
  woodwork, goals the wind stole — with a full score breakdown and a
  rank (Sunday League / Semi-Pro / World Class / Wind Bender Legend).
- **A complete HUD** — score, goals, points, round and kick counters,
  live wind arrow and speed, power and curl meters, shot-type buttons,
  active boost chip, shots and saves in the match, Thunder Shots left.
- **Feel** — floodlit stands with a living crowd, a jumping wall, a
  diving keeper, the ball's curling golden trail, floating score pops,
  and synthesized WebAudio sounds (kick, goal cheer, save thud, post
  clang, whistle). No files, no network.

## How to play

Open `game/index.html` in desktop Chrome. No build step, no network request.

| Input | Action |
| --- | --- |
| Mouse | Aim at the goal mouth (shootout) |
| ↑ / ↓ or wheel | Power (30–100) |
| ← / → or A / D | Curl (−100 left … +100 right) |
| Click the bars | Set power / curl directly |
| Space | Shoot the free kick / shoot in the match |
| Arrows / WASD | Move your striker (match) |
| X | Pass (match) |
| Z | Tackle (match) |
| T | Arm a Thunder Shot, then Space (match) |
| Enter | Start from the title |
| R | Play again (end screen) |
| M | Mute |

## How to run the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## Files

- `game/index.html` — the page; loads `game/src/main.js` as a module
- `game/src/config.js` — teams, stadiums, shot types, boosts, formations, ranks
- `game/src/random.js` — seeded random numbers
- `game/src/physics.js` — free-kick flight: curl (Magnus), wind, chip loft, wall, keeper reads
- `game/src/world.js` — shootout + match state, boosts, formations, scoring, win/lose
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — all drawing: stadium, goal, wall, keeper, HUD, screens
- `game/src/sound.js` — synthesized WebAudio sounds
- `game/src/main.js` — game loop, screens, score pops
- `game/src/shots.js` — fixed screenshot moments (?shot=action|chip|choice|end; `match` preset kept for manual use)
- `screenshots/` — 4 real renders of the game's own code

Built by an AI agent for make.fun. Original idea, art, sounds and names.
