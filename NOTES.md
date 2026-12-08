# WIND BENDER — build notes

## Concept
Original soccer game for the make.fun bounty
`best-soccer-game-20261207-1600` ($100, 50 places, free, Solana escrow,
opened 2026-12-08 00:00 Beijing, ends 2026-12-09 00:00 Beijing).
The named twist: **bend the free kick around the wall with visible wind**.
Aim off-target, put curl on the ball, read the wind arrow, and the Magnus
bend carries it round the jumping wall and away from the keeper's dive —
the ball visibly curls in flight on a golden trail while wind particles
drift across the pitch. 8 teams, 6 stadiums, 4 modes, 60 free kicks,
6 shot types, 7v7 full matches with stamina, subs and a cup. Built from
scratch in this session (opened after the
bounty opened); all code hand-written here, nothing copied from any
earlier entry except the verbatim kit file `vendor/makefun-game.ts`
(md5 2da03e097f2d64ae65e3d1c3586e652a).

## The game
- **Free-Kick Shootout** — 60 kicks, 12 rounds of 5. Mouse aims at the
  goal mouth; power (30–100) and curl (−100…+100) on bars or arrow keys;
  6 shot types every kick: POWER (flat, fast, keeper reads late),
  CURL (+25 Bender bonus), CHIP (+25, lofted arc over the jumping wall),
  KNUCKLE (+15, wobbles sideways so the keeper cannot read it),
  DIP (+25, aimed high, drops late under the bar), TRIVELA (+25,
  outside of the boot, bends the opposite way). Wind per kick from the
  stadium's band, shown as arrow + speed + drifting particles; wind
  physically pushes the ball. Keeper reads the shot's initial direction
  and dives at the aim — a bending ball beats him. Top bin +50. After
  each round, pick 1 of 3 boosts (Calm Boots, Curl Master, Golden Boot
  ×2, Steady Nerves, Tailwind). WIN: 30+ goals (45+ = Golden Win);
  end screen has score breakdown, rank (Sunday League / Semi-Pro /
  World Class / Wind Bender Legend) and a "why you ended" list (saves,
  wall blocks, misses, woodwork, goals the wind stole).
- **Full Match** — 7 v 7, 2:00 on the clock, you are the striker
  (arrows/WASD, Space shoot, X pass, Z tackle, T Thunder Shot).
  Teammates and opponents run AI (chase, pass, shoot, steal); keepers
  shuffle and lunge at fast shots. **Stamina**: chasing and carrying
  drains legs, holding shape recovers them, a tired player runs at 60%
  speed — a bar under every outfield player shows it. Half-time
  formation choice (All Out Attack / Balanced / Park the Bus) **and**
  2 subs per match from a 3-man bench (fresh legs at 100 stamina).
  **Every match shot bends** with the shooter's curl stat, gold trail
  included. Possession, passes and tackles are counted and reported at
  half-time and full time. Full-time whistle, win / draw / lose,
  breakdown + rank + reasons.
- **Wind Bender Cup** — 8-team knockout: quarter-final, semi-final,
  final. Your tie is a full 7 v 7 match; a drawn tie is decided by a
  real 5-kick penalty shootout on the free-kick engine (sudden death
  after 5 each). Bracket screen shows all ties, scores and winners;
  lifting the cup gives a CUP CHAMPIONS end screen, losing gives a
  KNOCKED OUT end screen.
- HUD everywhere: score, goals, points, round/kick counters, live wind,
  power/curl meters, shot-type buttons, active boost chip, shots/saves,
  Thunder Shots left, possession bar, stamina bars under every player.
  Synthesized WebAudio sounds, no files, no network.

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
- screenshots/ 1-action.jpg (69,994 B), 2-match.jpg (123,969 B), 3-choice.jpg (84,303 B), 4-end.jpg (103,640 B), all 1280×720, real headless-Chromium renders (?shot=match|trivela|halftime|end). Retaken in the top-50 rebuild below.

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
   --title "WIND BENDER — 7v7 Full Matches, 60 Free Kicks, 6 Ways to Bend It".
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

## Revision 2026-12-08 — after round 1: #9024/9305, score 305345

Round 1 put us 8974 places behind #50. The lesson from the losing
entries (Starlight #4958/17015, Lighthouse #5486/13802, champion The
Salt Clock: 18 scenes, 176 hotspots, 120 puzzles) is countable depth,
not polish. So this revision adds real, implemented, verified depth —
every number below is true in the code and covered by a test:

- **60 free kicks, 12 rounds of 5** (was 25/5). WIN at 30+ goals,
  GOLDEN at 45+. Skilled-bot sim (fixed aim, seed 99): 33 goals,
  5825 pts, World Class. Rank thresholds rescaled to 2100/4100/6200.
- **6 stadiums** (was 4): Meadow Park (wind 0–2, teal stands) and
  Thunderdome (wind 6–8, crimson stands), both selectable and playable;
  select screen rebuilt as 2 rows × 3.
- **6 shot types** (was 3), each with distinct physics in physics.js:
  KNUCKLE (curlCap 0, sinusoidal wobble 0.35, keeperErr 1.5, +15 on a
  straight goal), DIP (extra drop 0.9 m late in flight, +25 when aimed
  ≥ 1.6 m), TRIVELA (curl sign flips — bends the opposite way, +25 at
  |curl| ≥ 60). Bonus gates are per-shot in physics.js, in both
  simulateKick and simulateKickNoWind. Aim bar rebuilt for 6 buttons;
  preview bend flips for trivela and drops for dip.
- **Career Season** (new third mode): 6 fixtures, one at each stadium,
  5 kicks each, points carry over (win +300 / draw +100), a live
  standings table after every fixture, season champion state. AI
  fixtures are simulated from team stats with the game's own seeded
  rng. Full-season sim (seed 2026, wind-reading bot): 30 goals, 7050
  pts, 18 table points, champions. Table points sum checks out
  (72 − draws).
- **Commentary layer**: a line for every kick outcome (top bin, chip,
  trivela flip, knuckle wobble, dip drop, save, block, post, wind
  steal) plus round and match-event lines, shown as a pill under the
  HUD in shootout and match screens and as the fixture line on the
  career table.
- Screenshots retaken (1280×720, 83–124 KiB): 1 = curl bending in
  flight at Cliffside, 2 = TRIVELA at the Thunderdome (verified goal
  +125, 11/12 seeds), 3 = career table mid-season (3 wins, 15 goals,
  top of the table), 4 = end screen, 36/60 goals, 5120 pts, World Class.
- Tests: 239/239 pass (was 110/110). New coverage: knuckle wobble
  spread + 115-point straight goal, dip drop + 125/100 bonus gates,
  trivela flip + 125/100 bonus gates, 60-kick flow with 11 boost
  breaks, full 6-fixture career season, commentary distinctness.
- Bugs found and fixed during the revision: startShootout reset
  g.mode to 'shootout', which broke the career afterKick branch
  (startCareerFixture now restores 'career'); the Tailwind boost
  flips wind to follow the curl sign, which would have undone the
  trivela preset's against-the-bend wind (preset no longer sets it).
- Live headless playthrough: shootout kick, match play, and a full
  career fixture (5 kicks → table → NEXT FIXTURE → fixture 2 at
  Harbour Ground) — zero console errors, zero exceptions.

## Top-50 rebuild 2026-12-08 — after round 1 #9024/9305 and round 2 #11800/12105, score 305345

Wei's demand: top 50, not a polish pass. The study (saved to
`~/workspace/goals/make-fun-free-bounty-participation/hidden_files/soccer-top50-study-20261208.md`)
found the decisive gap first: the bounty brief requires "a pitch, two
goals, two teams, a ball, a scoreboard and a clock, with a match that
can end" — "shown in its screenshots". Our screenshots showed a free
kick at ONE goal (×2), a league table and a shootout end screen — no
screenshot showed two goals, two teams on one pitch, or a clock. The
game already HAD a full 5v5 match with a clock; it was invisible to
the judge. The public submissions feed confirms the field's serious
entries are FULL MATCHES (11v11 broadcast, 7v7 tactical, 5v5 with
stamina/pressing/through balls/offside/live commentary) — our free-kick
shootout was the outlier, not the norm. Neighbours at our rank
(#11795–11805) are all generic-named entries clustered at ~30.5%.

What was added, all implemented and tested (not labels):
- **Screenshot 1 is now a full match, not a free kick**: 7v7 top-down
  pitch, both goals, 14 players, scoreboard "HEF 2 — 1 GUA", clock
  "1:07 · 2ND HALF", shots 6/9, saves 2, THUNDER ×2, formation,
  commentary pill, ball mid-flight with a gold trail, stamina bars
  under every player, possession bar. The bend is still the twist:
  a Thunder Shot frozen curving toward the top corner.
- **7 v 7 matches** (was 5v5): GK + 2 DF + 2 MF + 2 ST per side, human
  is the first ST.
- **Stamina**: drains 2.2/s chasing or carrying, recovers 1.6/s
  holding shape, speed scales 0.6 + 0.4·stam/100, tired (≤30) players
  run at 60%. Keepers exempt. Bars drawn under outfield players.
- **Subs**: 2 per match from a 3-man bench (DF/MF/ST), most-tired
  player of the role swapped for a fresh 100-stamina player; buttons
  on the half-time screen, bench counts shown.
- **Match stats**: possession seconds, passes attempted/completed,
  tackles won — reported at half-time and on the end screen.
- **Bend in the match**: match shots get lateral acceleration from the
  shooter's curl stat (ours (curl/100)·420 px/s² away from the keeper,
  opponents (curl/100)·300 random sign) plus a gold trail of up to 26
  ball positions while the ball is fast.
- **Wind Bender Cup** (new 4th mode): 8-team knockout bracket
  (QF/SF/F), your tie a full 7v7 match, drawn ties decided by a real
  5-kick penalty shootout on the free-kick engine (sudden death, then
  higher power wins). Bracket screen with all ties/scores/winners.
  Mode screen rebuilt as a 2×2 grid (Shootout / Match / Career / Cup).
- **Balance check**: a cautious bot (waits for the shot, never uses
  Thunder) loses most matches — W2 D1 L27 over 30, so the match is
  genuinely hard for a passive player. A competent bot (shoots on
  every touch, Thunder in range) wins the cup 17/60 (28%), QF 42/60
  — the cup is winnable, not a label. A steal-rate cut to 0.25/s was
  tried and REVERTED: it created 6-goal blowouts in the balance sim
  (3/10 matches) while the 0.45/s rate keeps scorelines believable
  (avg 5.1 goals, opponents score in 9/10).
- **Tests: 318/318 pass** (was 239/239). New coverage: 7v7 structure
  and bench, stamina drain/recover/speed scaling, subs (limit 2,
  bench consumption, unknown role refused), match stats, match bend
  (curled shot deviates >15 px vs flat, gold trail >5 points), cup
  (bracket structure, AI ties simulated, penalties always decisive
  with plausible scores and both sides winning across 20 seeds, full
  cup run via bot).
- **Screenshots retaken** (1280×720, 70–124 KiB, zero console
  errors): 1 = full 7v7 match with bending Thunder Shot (see above);
  2 = TRIVELA free kick at the Thunderdome (unchanged — still the
  strongest twist frame); 3 = half-time with stats + sub buttons;
  4 = full-match end, 3–2 win, 975 pts, World Class, stats in the
  "why you ended" list. Visually checked: shot 1's duplicate
  "THUNDER SHOT!" label (pop + render callout) removed after review.
- **Live headless playthrough** (playtest.mjs play): shootout kick,
  ~8 s of match play (clock 120 → 112, 1 shot), career fixture
  (5 kicks → table → fixture 2), cup bracket → tie → ~8 s of cup-tie
  play (clock 112, 0–0) — zero console errors, zero exceptions.
- README title now: "WIND BENDER — 7v7 Full Matches, 60 Free Kicks,
  6 Ways to Bend It". All counts verified in config.js / world.js
  (8 teams, 6 stadiums, 4 modes, 7v7, 60 kicks, 6 shot types,
  2 subs, 3 Thunder Shots, 5-kick pens).

---

## 2026-12-08 — Strengthening round (v4): 11v11, offside, through balls, pressing, shot tracer, 16-team cup, 5 formations, 8 stadiums

Context: round 2 came in #11800/12,105 (score 305345, ~30.5%). The
top-50 study found the field's serious entries are 11v11 full matches
with offside, pressing, through balls, tactics, shot tracer, live
commentary and seasons/cups. This round closes that gap, all of it
implemented and tested (not labels):

- **11 v 11 matches** (was 7v7): GK + 4 DF + 4 MF + 2 ST per side,
  human is the first ST. Screenshot 1 still shows the full match —
  both goals, 22 players, scoreboard "HEF 2 — 1 GUA", clock
  "1:07 · 2ND HALF", shots 6/9, saves 2, THUNDER ×2, formation short
  name + HIGH PRESS tag, commentary pill, ball mid-flight with a gold
  trail, stamina bars, possession bar.
- **Offside, genuinely enforced**: the line is the second-last
  opponent (own half and behind-the-ball guards included). A through
  ball to an offside runner is whistled — ball to their keeper, flag
  event + "OFFSIDE!" flash, offside counted. Normal passes always pick
  the furthest-upfield ONSIDE mate; opponent passes are whistled too.
  Offsides are counted per side and shown at half-time and full time.
- **Through balls (C)**: the ball is led 150 px ahead of the furthest
  mate at a speed that decays near the target (380–620 px/s), counts
  as a pass attempt, and completes when a same-side player meets it
  (or is cut out by a defender). On-screen "THROUGH BALL!" callout
  while one is loose.
- **High press, a real system**: under attacking formations the two
  nearest AI outfielders (never the human striker — his defending is
  the manual tackle) hunt the carrier with chase radius 260 + 160·press
  px, speed ×(1 + 0.1·press), steal rate 0.3·press/s, and stamina drain
  ×(1 + 0.5·press). Verified: pressers drain strictly more than
  non-pressers, and attack formation wins the ball back by pressing in
  ≥8/12 seeds while defend formation never does (0/12).
- **Shot tracer extended**: the gold trail now records up to 40 ball
  positions (was 26) on match shots as well as free kicks — verified
  a Thunder Shot from deep records more than the old 26-point cap.
- **Wind Bender Cup — 16 teams** (was 8): round of 16, quarter-final,
  semi-final, final. The 8 league teams plus 8 more clubs (Tianjin
  Tigers, Chongqing Comets, Xi'an Warriors, Nanjing Nights, Suzhou
  Swans, Dalian Dolphins, Qingdao Quakes, Xiamen Harbour), each with
  its own stats. Bracket screen uses a compact two-column layout for
  the 8-tie round of 16 and the wide layout for later rounds.
- **Career Season — 7 fixtures** (was 6): every rival once, stadiums
  rotate through all 8. Table points sum to 84 minus one per draw.
- **5 formations** (was 3): All Out Attack, Wing Play, Counter Attack,
  Balanced, Park the Bus — each with distinct push/risk/press that
  genuinely change how the team plays. Half-time screen rebuilt as
  5 cards across. Each formation has a short HUD name (ATTACK / WING /
  BALANCED / COUNTER / PARK BUS) so the HUD never overlaps.
- **8 stadiums** (was 6): Glacier Field (wind 3–7) and Typhoon Stadium
  (wind 8–12, the fiercest of all — still aim-compensable, aim range
  is ±4.2 m). Select screen rebuilt as 2 rows of 4.
- **Balance check**: 10 human-bot matches average 3.2 goals, opponents
  score in 10/10 — the match is not a blowout machine. Shootout sim
  33 goals / 5825 pts (World Class win); career sim 34 goals /
  8050 pts, champions; match sim HEF 3–3 GUA.
- **Tests: 354/354 pass** (was 318/318). New coverage: offside line
  and guards, offside whistle + counting, onside through-ball
  completion, pass-to-onside-mate filter, pressing stamina drain and
  press wins (12 seeds), shot-tracer cap, 16-team cup structure and
  full run, 7-fixture season, 5 formations, 8 stadiums (distinct wind
  bands, stand colours, max wind 12).
- **Screenshots retaken** (1280×720, 76–124 KiB, zero console errors):
  1 = full 11v11 match with bending Thunder Shot; 2 = TRIVELA free
  kick at the Thunderdome (unchanged); 3 = half-time with 5 formation
  cards + the live systems line (Through balls 2 · Offsides 1–0 ·
  Press won it back 3x); 4 = full-match end, 3–2 win, 975 pts, World
  Class, 7 reasons including the systems line. Visually checked: a
  HUD overlap ("SAVES 2" touching "THUNDER ×2") found on review and
  fixed with formation short names + smaller HUD fonts. The 16-team
  bracket was also visually checked (compact R16 two-column layout
  and QF wide layout, both clean).
- **Live headless playthrough** (playtest.mjs play): shootout kick,
  ~8 s of match play, career fixture (5 kicks → table → fixture 2),
  cup bracket → round-of-16 tie → ~8 s of cup-tie play (clock 112,
  0–1) — zero console errors, zero exceptions. Two real bugs caught
  by the playthrough and fixed: CUP_TEAMS missing from render.js
  imports, and the playtest harness clicking the old wide-layout PLAY
  button position.
- README title now: "WIND BENDER — 11v11 Full Matches, 60 Free Kicks,
  6 Ways to Bend It, 16-Team Cup". All counts verified in config.js /
  world.js (8 teams, 8 stadiums, 4 modes, 11v11, 60 kicks, 6 shot
  types, 5 formations, 16-team cup, 7 fixtures, 2 subs, 3 Thunder
  Shots, 5-kick pens).
