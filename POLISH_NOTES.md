# WIND BENDER — polish notes (polish session, 2026-12-08 ~00:23–00:45 Beijing)

> Addendum (fix pass, 2026-12-08 ~00:30–00:35, same session folder):
> screenshot 2 was retaken as a CHIP frame (see NOTES.md "Polish pass") —
> the "2-match.jpg — 55,805 B, full match 2–1" description below is now
> stale; current 2-match.jpg is 87,422 B, a CHIP free kick over the
> jumping wall with "+25 BENDER" pop. Submit title is now
> "WIND BENDER — 25 Free Kicks, 3 Ways to Bend It" (not the old title
> quoted in "What remains" below).

Refined the builder's game to the top-10 standard. Did NOT rewrite from
scratch; `vendor/makefun-game.ts` is byte-identical
(md5 `2da03e097f2d64ae65e3d1c3586e652a`). No repo, no signing, no submission.

## Screenshot review (own eyes, full size + 320px thumbnails)
- Shot 1 was the weakest at thumbnail size: the lower 55% of the frame
  was empty grass, the curl trail was faint, and the ball came from
  nowhere. Fixed: kicker figure now stands at the spot (anchors the
  near pitch), trail dots bigger/brighter (radius 4–11, alpha 0.45–0.95),
  ball bigger with a gold glow ring, and a "BENDING!" / "OVER THE WALL!"
  / "POWER!" callout floats at the ball mid-flight so the twist is
  named on screen, not just in the title.
- Shot 2: player tokens 16→19px, ball 10→12px with a gold ring, dashed
  gold shot-intent line from the striker to the goal mouth.
- Shot 3: cards taller (260→290px), title 28→32px, added an honest
  "NEXT: ROUND n · 5 kicks · <stadium> wind a–b · HEF vs SHA" preview
  strip; the lower third is no longer empty.
- Shot 4: panels 240→280px tall, fonts up (stats 17→19, reasons 15→16),
  headline 40→44, rank 34→38 — the frame is filled.
- Fixed stray grey rectangles at the top of shots 3/4: the floodlight
  bars showed through the dark overlays. `drawSkyAndStands` now takes
  a `lights` flag; boost/end screens pass `false`.
- HUD text bumped (20→22px) for thumbnail legibility.
- All 4 thumbnails re-checked at 320px: goal/wall/keeper/trail/label,
  pitch/players/ball/aim-line, 3 boost cards + strip, end headline +
  panels + buttons all read.

## Full Match balance (the builder's bot sim ran 14–1)
Root causes found by instrumenting possession: the human could tackle
the keeper every frame and farm save → tackle → shoot; the keeper
stood on the ball forever; opponent shots were unaimed (most missed
the mouth entirely); teammates shot/passed instantly on every touch.
Fixes in `game/src/world.js` only:
- Tackle: 1.0s cooldown, range 46→42px (a mistimed tackle lets the
  carrier run on).
- Keeper distribution: a keeper holding the ball >0.8s punts it upfield
  to a teammate (no more keeper farming).
- Opponent shots now aim at the mouth (`shootToward`, shared with our
  `shootBall`), range 300→280, rate 0.7→0.45/s, only after a 0.4s
  settle touch (`heldT` tracking).
- Teammates: shoot 0.45→0.22/s within 240m, pass 0.9→0.3/s (they
  dribble upfield instead of ping-ponging); opponent steal 1.2→0.45/s.
- Results (human-like bot: dribbles to the box, shoots in range, passes
  under pressure): 30 matches avg 3.4–2.6, 6.0 goals/match, W15 D9 L6,
  one 5-0 in 30. Before: 8–15 to 0–2. The trigger-happy bot's sim in
  test.mjs is now 5–2 (was 14–1).
- New test block in `test.mjs` locks this in: 10 seeded human-bot
  matches must end at full time, average 2–9 goals, opponents score in
  ≥60%, no 6-goal blowout.

## Verification (all re-run after polishing)
- Logic tests: **101/101 pass** (88 original + 13 new balance checks).
- Live headless play (headless shell 131, CDP, 1280×720): first live
  kick a GOAL (175 pts); full live shootout end-to-end — 25 kicks,
  4 boost picks, "YOU WIN THE SHOOTOUT", 16 goals, 2800 pts,
  Wind Bender Legend, 6 reasons; match started, clock ticked 120→110
  in ~10s of live input. **Zero console errors, zero exceptions.**
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` twice → identical
  sha256 `83016014197d74ff87540f027d3e40a15fd83482e98073caa20d5c2cf8d62295`
  (out/ removed after the check).
- Title honesty verified against `config.js`: 8 teams, 4 stadiums,
  2 modes, 25 kicks (5 rounds of 5), 3 shot types, 5 boosts,
  3 formations, 4 ranks, WIN 12+ / GOLDEN 18+, 2:00 match, 3 Thunder
  Shots, scoring 100 / +50 top bin / +25 bender / 200 match goal /
  300 win / 25 save — every number in the title and README is real
  and countable. No network references in `game/`.

## Screenshots (all retaken live from the polished build, 1280×720)
- `screenshots/1-action.jpg` — 90,185 B. CURL free kick mid-flight:
  golden trail bending round the jumping wall, keeper diving,
  "BENDING!" at the ball, wind 4.6, live HUD (GOALS 7 · 945 PTS,
  ROUND 3/5 · KICK 4/5 · 13/25), CURL MASTER boost chip, kicker at
  the spot.
- `screenshots/2-match.jpg` — 55,805 B. Full match 2–1, 2nd half,
  1:07 left, striker (YOU) on the ball at the box with the dashed
  shot line to the goal, shots 6/9, saves 2, Thunder ×2.
- `screenshots/3-choice.jpg` — 101,480 B. Round-break boost pick:
  CALM BOOTS / GOLDEN BOOT / STEADY NERVES, mid-shootout numbers,
  next-round preview strip.
- `screenshots/4-end.jpg` — 98,383 B. End screen: YOU WIN THE
  SHOOTOUT, WORLD CLASS, 2140 pts, 16/25 goals, score breakdown,
  6 "why the game ended" reasons, PLAY AGAIN / CHANGE TEAM.

## What remains before submission (parent agent)
Same as the builder's NOTES.md: Wei confirms (screenshots above) →
public repo `soccer-game` under Cloud-vvvvv → new delegation for slug
`best-soccer-game-20261207-1600` (Wei signs at https://make.fun/delegate
+ step-up) → transcript bundle (builder + this polish session) → kit
check with a fresh kit for this slug (the old kit is level 127 vs the
site's 152) → submit with `--keypair
/home/hatch/.makefun/keypairs/https_make.fun.json`, title
"WIND BENDER — Bend the Free Kick Around the Wall", EARLY, before the
2026-12-09 00:00 Beijing deadline, so there is time to screenshot-review
and resubmit (up to 10/day, last counts).

## Honest caveat
$100, 50 places, 24-hour window, blind pairwise judging on screenshots
+ source outline. The twist is now visible mid-action in shot 1, the
numbers are honest, and the match plays like a real 5-a-side game —
a genuine shot at the paid places, but no guarantee.
