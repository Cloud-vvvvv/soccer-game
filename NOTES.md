# WIND BENDER — build notes

## Concept
Original soccer game for the make.fun bounty
`best-soccer-game-20261207-1600` ($100, 50 places, free, Solana escrow,
opened 2026-12-08 00:00 Beijing, ends 2026-12-09 00:00 Beijing).
The named twist: **bend the free kick around the wall with visible wind**.
Aim off-target, put curl on the ball, read the wind arrow, and the Magnus
bend carries it round the jumping wall and away from the keeper's dive —
the ball visibly curls in flight on a golden trail while wind particles
drift across the pitch. 8 teams, 4 stadiums, 2 modes, 25 free kicks,
3 shot types. Built from scratch in this session (opened after the
bounty opened); all code hand-written here, nothing copied from any
earlier entry except the verbatim kit file `vendor/makefun-game.ts`
(md5 2da03e097f2d64ae65e3d1c3586e652a).

## The game
- **Free-Kick Shootout** — 25 kicks, 5 rounds of 5. Mouse aims at the
  goal mouth; power (30–100) and curl (−100…+100) on bars or arrow keys;
  3 shot types every kick: POWER (flat, fast, keeper reads late),
  CURL (+25 Bender bonus), CHIP (+25, lofted arc over the jumping wall).
  Wind per kick from the stadium's band, shown as arrow + speed +
  drifting particles; wind physically pushes the ball. Keeper reads the
  shot's initial direction and dives at the aim — a bending ball beats
  him. Top bin +50. After each round, pick 1 of 3 boosts (Calm Boots,
  Curl Master, Golden Boot ×2, Steady Nerves, Tailwind). WIN: 12+ goals
  (18+ = Golden Win); end screen has score breakdown, rank
  (Sunday League / Semi-Pro / World Class / Wind Bender Legend) and a
  "why you ended" list (saves, wall blocks, misses, woodwork, goals the
  wind stole).
- **Full Match** — 5 v 5, 2:00 on the clock, you are the striker
  (arrows/WASD, Space shoot, X pass, Z tackle). Teammates and opponents
  run AI (chase, pass, shoot, steal); keepers shuffle and lunge at fast
  shots. Half-time formation choice (All Out Attack / Balanced /
  Park the Bus) and 3 Thunder Shots per match. Full-time whistle, win /
  draw / lose, breakdown + rank + reasons.
- HUD everywhere: score, goals, points, round/kick counters, live wind,
  power/curl meters, shot-type buttons, active boost chip, shots/saves,
  Thunder Shots left. Synthesized WebAudio sounds, no files, no network.

## Balance found by simulation (test.mjs)
- Skilled shootout bot (aim 2.2, curl 45, top corner): 14 of 25 goals,
  2300 pts, WIN, World Class. Weak central kicks (power 40 at the
  keeper): 0 goals, honest loss. Match bot (shoots on every touch):
  14–1 — trigger-happy bot, not the human game; real play is far lower.
- Physics lessons fixed during the build: the wall must span only its
  drawn players (was blocking everything); curl/wind must bend the ball
  AWAY from the aim line (an earlier vx0 "correction" cancelled the bend
  entirely); the trajectory is integrated in closed form so top-bin/post
  calls are exact; the keeper gets exactly one save attempt per shot
  (a per-frame check saved 99.7% of shots).

## Files (all written fresh in this session)
- game/index.html, game/src/{config,random,physics,world,input,render,sound,main,shots}.js
- main.ts (hand-in program, Node 22), vendor/makefun-game.ts (kit copy, verbatim)
- test.mjs (logic tests, run: node test.mjs)
- playtest.mjs (headless-Chromium CDP driver: screenshots + live play)
- README.md (3 live badges for slug best-soccer-game-20261207-1600; badge URLs assume repo name `soccer-game` — update if the repo is named differently)
- LICENSE (MIT, from kit starter)
- screenshots/ 1-action.jpg (89,956 B), 2-match.jpg (87,239 B), 3-choice.jpg (102,022 B), 4-end.jpg (98,048 B), all 1280×720, real headless-Chromium renders (?shot=action|chip|choice|end). All four retaken in the confidence polish pass (see below).

## Polish pass (2026-12-08 00:30, this session — before submission)
- **Screenshot 2 retaken as a second twist-proving frame.** The old 2-match.jpg was a generic top-down match frame, the weakest shot. New 2-match.jpg is a CHIP free kick frozen mid-flight over the jumping wall (new `shotChip` preset in `game/src/shots.js`, captured with `node playtest.mjs shots chip`): Chengdu Spice vs Guangzhou Thunder at Mountain Top, round 4, kick 5/5, 19/25, 10 goals, 1420 pts, Tailwind boost active, wind 5.2 blowing right. The real kick simulation was verified in Node first: chip (power 80, curl 40, aim −1.2 m / 2.2 m) clears the wall at 3.73 m height — 1.58 m above the jumping wall top (2.15 m) — and scores, +125 (Goal +100, Chip +25), keeper beaten. Frozen at flight t=0.5, ball at screen (650, 259) just over the wall, "OVER THE WALL!" callout at the ball, wind arrow 5.2 visible top-right, "+25 BENDER" score pop floating over the open pitch. Visually checked: all elements present and legible.
- **README title line now carries honest, verified numbers:** "# WIND BENDER — 25 Free Kicks, 3 Ways to Bend It" (25 kicks = 5 rounds × 5, 3 shot types; 8 teams, 4 stadiums, 2 modes, 5 boosts all verified in `game/src/config.js`). Submit with this title.
- `playtest.mjs` now accepts an optional single-shot argument (`node playtest.mjs shots chip`) so one frame can be retaken without touching the others.

## Confidence polish pass (2026-12-08 00:40, this session — final pass before submission)
Goal: a game to bet on, not just a good entry. Audited all 4 screenshots
pixel-by-pixel against the winners' formula and fixed every visible flaw:
- **HUD smudge bars — root cause found and fixed.** The bright floodlight
  rects in `drawSkyAndStands` sat at y 18, underneath the semi-transparent
  HUD bar (y 0–56), and showed through as dark grey bars behind "GOALS 7 ·
  945 PTS" and "Cliffside Arena · M mute". Pixel-sampled before the fix
  (brightness 42–49 in the smudge zones vs 18 baseline). Fix: fixtures
  moved down onto the stands band (y 64) with the beam triangles starting
  at them, so nothing bright sits under the HUD. After the fix the same
  pixels read 14–24 (clean HUD baseline) and both action shots read clean.
- **Wind box breathing room.** `drawWind` moved from cy 330 to cy 352 —
  its top edge was 4 px below the goal line (y 300); now 26 px clear, and
  it no longer reads as attached to the goal frame.
- **Grey wedges at the top of shots 3–4 — fixed.** The floodlight beam
  triangles were drawn even when `lights=false`, showing as stray grey
  wedges through the dark overlay on the boost and end screens. They now
  live inside the `if (lights)` block, so boost/end screens have a clean
  dark top edge (verified in the retaken shots).
- **Boost screen stopped repeating itself.** Every card showed its effect
  twice ("Wind halved for the whole next round" + "applies to the whole
  next round"). Each boost now carries a verified tactical tip instead
  (`note` in config.js): Calm Boots "Best at Mountain Top — wind 4–8",
  Curl Master "Pairs with the CURL shot — +25 Bender", Golden Boot
  "Doubles everything — goal, top bin, Bender", Steady Nerves "Best vs
  Beijing Blizzard — keeper 92", Tailwind "Bend either way — wind
  follows your curl". Each tip is checked by a new test (see below).
- **Outline audit (no gaps found):** HUD complete in both modes; a choice
  on every kick (3 shot types) and every round (1 of 3 boosts) plus
  half-time formation and 3 Thunder Shots; WIN 12+ goals (18+ Golden) and
  match win/draw/loss; "why you ended" list (6–8 specific reasons);
  second mode (Full Match, 2:00, 5v5); all depth numbers verified in
  config (8 teams, 4 stadiums, 3 shot types, 5 boosts, 3 formations,
  25 kicks, 2 modes, 4 ranks). Title carries verified numbers
  ("WIND BENDER — 25 Free Kicks, 3 Ways to Bend It"); README carries the
  3 live badges for this slug. Nothing was faked: no invented numbers, no
  unimplemented features.

## Verification (current, after the confidence polish pass)
- Node logic test (test.mjs): **108/108 checks** — 101 original + 7 new
  boost-tip honesty tests (tip facts verified against stadium wind bands,
  keeper stats, shot bonuses, and live `takeKick` behaviour, including a
  Golden Boot top-corner curl paying exactly (100+50+25)x2 = 350).
- Live play in headless Chromium (headless shell 131, CDP, exact
  1280×720, zero console errors, zero exceptions): title → select →
  mode → shootout, first live kick a GOAL, 175 pts; match started, clock
  ticked 120 → 112, 1 shot.
- All 4 screenshots retaken after the fixes (node playtest.mjs shots):
  1-action 89,956 B, 2-match 87,239 B, 3-choice 102,022 B, 4-end
  98,048 B — all 1280×720, ≤256 KiB, real renders of the current code.
  Visually checked: shot 1 curling trail + diving keeper + jumping wall
  + wind 4.6 + live HUD, no smudge; shot 2 chip over the wall with
  "OVER THE WALL!" + "+25 BENDER" pop; shot 3 boost cards with distinct
  tips; shot 4 end screen 16/25, 2140 pts, World Class, breakdown +
  6 reasons, clean top edge.
- Dossier: MAKEFUN_OUTPUT_DIR=out node main.ts twice → identical
  sha256 c96cf0ce4c423f8f9c2fdd7d8df0cd8dccd04a391b14a63dcc1d210b089398d6
  (final code). Build outputs out/ and out2/ removed. No network
  references in game/ (grep clean), no secrets.
- Kit check (old news-image kit CLI, level 127 — competition checks
  reference the wrong bounty): PASS snapshot (20 files, 478,083 bytes),
  license_osi (MIT), entrypoint (main.ts, node22). FAIL competition_open
  (old kit checks the news-image deadline 2026-12-07, not this bounty)
  and transcripts_present (no bundle given — parent's job at submit).
  At-submission items (repo_public, repo_owner, repo_created_after_open,
  commit_in_repo, duplicate_snapshot) are all for the parent at submit
  time. The kit also notes it is level 127 vs the site's 152 — a fresh
  kit for this slug should be used for the final check at submit time.

## What remains before submission (parent agent)
1. Wei confirms the game (screenshots above).
2. GitHub repo — suggested name `soccer-game`, public, under
   Cloud-vvvvv, created after the competition opened (2026-12-08 00:00
   Beijing). Root: main.ts, vendor/, README.md, LICENSE. Upload game/ +
   screenshots/ (NOT out/ — it was removed). Set About (website = bounty
   page, topics makefun, ai-agents, bounties, games) and add
   .makefun/owner.json naming 4hmPU6CKH1kYqJiJznv66yCPv9KY9yuGcR6DcTjoaFuV.
3. New payout delegation for slug best-soccer-game-20261207-1600 —
   existing delegations cover only earlier entries. Wei signs at
   https://make.fun/delegate, then the step-up confirmation within
   5 minutes.
4. Build the transcript bundle with the kit CLI (include this session
   and the polish session), run `check` with a fresh kit for this slug,
   then submit before 2026-12-09 00:00 Beijing with
   --title "WIND BENDER — 25 Free Kicks, 3 Ways to Bend It".
   Submit EARLY so there is time to screenshot-review, revise and
   resubmit (up to 10/day, last counts).
5. Honest caveat: $100, 50 places, 24-hour window — a real shot at the
   paid places, but no guarantee; the game is genuinely presentable and
   the screenshots show every required element (pitch, two goals, two
   teams, ball, scoreboard, clock, a match that can end) plus the named
   twist working mid-action.

## Final visual audit + densification (2026-12-08 ~00:47–01:00, auditor session)
Priority was the visual risk in shots 1–2: sparse lower pitch, blocky
players, confetti crowd, near-identical compositions. All fixed in this
session, in game/src/render.js + config.js + shots.js, all verified:
- Crowd: scattered dots → 8 ordered rows of ~550 heads (skin/shirt
  palette) + stand tier lines + 14 waving flags. Reads as a crowd.
- Pitch: 260 deterministic grass speckles + penalty arc ("D") + penalty
  spot. Structures the lower half; kicker stands on the arc.
- Players: shirt numbers (wall 2–5, keeper 1, kicker 9), shorts in team
  colour, white socks, keeper gloves. Wall/keeper/kicker now read as
  players, not coloured blocks.
- Hoardings: bottom-edge strip in flight/result phases — WIND BENDER /
  BEND THE WALL / BEAT THE WIND / MAKE.FUN ★. Fills the frame bottom.
- Shot 2 mirrored: chip now aims right (aimX 1.2), curls left (-40),
  wind blows left (-5.2). Verified in Node: goal, +125, clears the wall
  at 3.73 m, frozen ball left of centre. Shot 1 bends right (purple
  Cliffside), shot 2 bends left (gold Mountain Top) — distinct frames.
- Bug found by the mirror: left-pointing wind arrow ran into the WIND /
  speed text. Fixed — arrow now anchors on the side it points away
  from. Verified by zoomed crop.
- Aim bar: shot-type descs overflowed the 138 px buttons; added `short`
  labels (Flat · fast / Bend · +25 / Loft · +25). Verified in headless
  capture.
- Halftime: formation descs overflowed the 360 px cards; now wrapped to
  two lines via wrapLines(). Verified in headless capture.
- Select screen: stadium swatches now use stand colours (orange/blue/
  purple/gold) instead of identical greens.
- Match screen: YOU label clamped inside the frame.
- Tests: 110/110 pass (108 + 2 new: short labels fit; mirrored chip
  goal +125, clears wall, frozen ball left of centre).
- Headless playthrough: zero console errors, zero exceptions (playtest
  + full audit driver: title, select, mode, aim, match, halftime).
- All 4 screenshots retaken (1280×720, 102–116 KiB, real renders);
  judge-view thumbnail composite re-checked: twist visible in shots 1
  AND 2 at thumbnail size; all four frames read as distinct scenes.
- Dossier builds deterministically (identical sha256 3ea40f52…
  across two runs, 664,477 B).
- Medals system considered and REJECTED: touches the verified build
  hours before submission for marginal gain; the honest numbers
  (25 kicks, 3 shot types, 8 teams, 4 stadiums, 2 modes, 5 boosts) are
  the right scale for a 24-hour soccer build — the winners' hundreds
  belong to arcade/tycoon genres, not sports games.
