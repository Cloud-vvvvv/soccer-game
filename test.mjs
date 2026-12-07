// WIND BENDER — logic tests. Run: node test.mjs
// Covers: curl bend, wind push, chip over the wall, keeper saves, posts,
// top bins, shootout flow (25 kicks, boosts, win/lose), match flow
// (kick-off to full time, half-time, goals), ranks, determinism.

import { mulberry32 } from './game/src/random.js';
import { simulateKick } from './game/src/physics.js';
import {
  createGame, selectTeam, startShootout, takeKick, afterKick, pickBoost,
  startMatch, stepMatch, chooseFormation, finishShootout, finishMatch,
} from './game/src/world.js';
import {
  TEAMS, STADIUMS, SHOT_TYPES, BOOSTS, TOTAL_KICKS, KICKS_PER_ROUND, ROUNDS,
  SHOOTOUT_WIN_GOALS, rankFor,
} from './game/src/config.js';

let pass = 0, fail = 0;
const failures = [];
function check(name, cond, extra = '') {
  if (cond) { pass++; }
  else { fail++; failures.push(`${name} ${extra}`); console.log(`FAIL: ${name} ${extra}`); }
}
function approx(a, b, tol = 1e-9) { return Math.abs(a - b) <= tol; }

const curlShot = SHOT_TYPES.find((s) => s.id === 'curl');
const powerShot = SHOT_TYPES.find((s) => s.id === 'power');
const chipShot = SHOT_TYPES.find((s) => s.id === 'chip');

// ---------- physics: curl bends the ball ----------
// Aim wide of the wall (2.6) and let the bend bring it back: the skill.
{
  const base = { shot: curlShot, power: 85, aimX: 2.6, aimZ: 1.2, wind: 0, keeperStat: 1 };
  const straight = simulateKick({ ...base, curl: 0 }, mulberry32(1));
  const bent = simulateKick({ ...base, curl: 90 }, mulberry32(1));
  check('curl 0 arrives at the aim', Math.abs(straight.goalX - 2.6) < 0.05, `goalX=${straight.goalX}`);
  check('curl 90 bends right by >1.5m', bent.goalX - straight.goalX > 1.5, `straight=${straight.goalX} bent=${bent.goalX}`);
  check('curl -90 bends left by >1.5m', straight.goalX - simulateKick({ ...base, curl: -90 }, mulberry32(1)).goalX > 1.5);
  check('curl shot reaches the goal line', bent.traj.length > 30 && bent.traj[bent.traj.length - 1].y <= 0.6);
}

// ---------- physics: wind pushes the ball ----------
{
  const base = { shot: curlShot, power: 85, curl: 0, aimX: 2.6, aimZ: 1.2, keeperStat: 1 };
  const calm = simulateKick({ ...base, wind: 0 }, mulberry32(2));
  const windy = simulateKick({ ...base, wind: 8 }, mulberry32(2));
  check('wind 8 pushes ball right >1m', windy.goalX - calm.goalX > 1, `calm=${calm.goalX} windy=${windy.goalX}`);
  check('wind -8 pushes ball left >1m', calm.goalX - simulateKick({ ...base, wind: -8 }, mulberry32(2)).goalX > 1);
}

// ---------- physics: chip clears the wall, power does not ----------
{
  // Low, central, driven at the wall: power hits the wall, chip floats over.
  const low = { power: 85, curl: 0, aimX: -0.9, aimZ: 0.6, wind: 0, keeperStat: 1 };
  const p = simulateKick({ ...low, shot: powerShot }, mulberry32(3));
  const c = simulateKick({ ...low, shot: chipShot }, mulberry32(3));
  check('power shot into the wall is blocked', p.outcome === 'blocked', `got ${p.outcome}`);
  check('chip over the same wall is not blocked', c.outcome !== 'blocked', `got ${c.outcome}`);
}

// ---------- physics: goals, posts, saves ----------
// Top corner, bent in: aim 2.2, curl 45, hopeless keeper -> goal, top bin.
{
  const g1 = simulateKick({ shot: curlShot, power: 85, curl: 45, aimX: 2.2, aimZ: 1.9, wind: 0, keeperStat: 1 }, mulberry32(4));
  check('bent top-corner kick vs hopeless keeper is a goal', g1.outcome === 'goal', `got ${g1.outcome} x=${g1.goalX.toFixed(2)} z=${g1.goalZ.toFixed(2)}`);
  check('top-corner curl pays 100 + 50 top bin + 25 bender', g1.points === 175, `points=${g1.points}`);
  check('top corner flags topBin', g1.topBin === true);
  // Post: aim just outside the upright.
  const g3 = simulateKick({ shot: powerShot, power: 85, curl: 0, aimX: 3.8, aimZ: 1.2, wind: 0, keeperStat: 1 }, mulberry32(6));
  check('aim at 3.8m hits the post', g3.outcome === 'post', `got ${g3.outcome}`);
  // Wide: aim well outside.
  const g4 = simulateKick({ shot: powerShot, power: 85, curl: 0, aimX: 4.5, aimZ: 1.2, wind: 0, keeperStat: 1 }, mulberry32(6));
  check('aim at 4.5m is wide', g4.outcome === 'missed', `got ${g4.outcome}`);
  // Keeper saves happen: strong keeper, high central aim (over the wall),
  // many trials. Curl shot, so the ball rises steeply over the wall.
  let saves = 0, goals = 0;
  for (let i = 0; i < 60; i++) {
    const r = simulateKick({ shot: curlShot, power: 80, curl: 0, aimX: 0, aimZ: 2.2, wind: 0, keeperStat: 95 }, mulberry32(100 + i));
    if (r.outcome === 'saved') saves++;
    if (r.outcome === 'goal') goals++;
  }
  check('strong keeper saves some high central power shots', saves >= 5, `saves=${saves}/60`);
  check('strong keeper still concedes some', goals >= 5, `goals=${goals}/60`);
  // Wind can steal a goal (windBeat flag exists in the wild).
  let windBeats = 0;
  for (let i = 0; i < 200; i++) {
    const r = simulateKick({ shot: curlShot, power: 85, curl: 0, aimX: 3.2, aimZ: 1.8, wind: 8, keeperStat: 1 }, mulberry32(1000 + i));
    if (r.windBeat) windBeats++;
  }
  check('wind steals at least one near-post goal in 200 trials', windBeats >= 1, `windBeats=${windBeats}`);
}

// ---------- physics: determinism ----------
{
  const p = { shot: curlShot, power: 85, curl: 60, aimX: 2.0, aimZ: 1.5, wind: 3, keeperStat: 80 };
  const a = simulateKick(p, mulberry32(42));
  const b = simulateKick(p, mulberry32(42));
  check('same seed gives the same kick', a.outcome === b.outcome && approx(a.goalX, b.goalX) && a.points === b.points);
}

// ---------- shootout flow: 25 kicks, boosts, win/lose ----------
{
  const g = createGame(99);
  selectTeam(g, 'hurricanes', 'typhoons', 'bowl');
  check('selectTeam picks the team', g.team.id === 'hurricanes' && g.oppTeam.id === 'typhoons');
  check('selectTeam picks the stadium', g.stadium.id === 'bowl');
  startShootout(g);
  check('shootout starts on screen shootout', g.screen === 'shootout');
  check('shootout has 5 rounds of 5', ROUNDS === 5 && KICKS_PER_ROUND === 5 && TOTAL_KICKS === 25);
  let boostsSeen = 0, endsSeen = 0;
  for (let k = 0; k < TOTAL_KICKS; k++) {
    // Skilled play: aim off-target, bend it into the top corner.
    const res = takeKick(g, { shotId: 'curl', power: 86, curl: 45, aimX: 2.2, aimZ: 1.9 });
    check(`kick ${k + 1} returns a real outcome`, ['goal', 'saved', 'blocked', 'missed', 'post'].includes(res.outcome));
    const next = afterKick(g);
    if (next === 'boost') {
      boostsSeen++;
      check(`round break offers 3 boosts`, g.shootout.boostOptions.length === 3);
      const ok = pickBoost(g, g.shootout.boostOptions[0].id);
      check('picking a boost works', ok && g.shootout.activeBoost === g.shootout.boostOptions[0].id);
      check('bad boost id is refused', pickBoost(g, 'nope') === false);
    }
    if (next === 'end') endsSeen++;
  }
  check('4 round breaks offer boosts', boostsSeen === 4, `boostsSeen=${boostsSeen}`);
  check('25th kick ends the shootout', endsSeen === 1 && g.screen === 'end');
  const s = g.shootout;
  check('shootout counted 25 kicks', s.kicksDone === 25);
  check('goals + saved + blocked + missed + post = 25',
    s.goals + s.saved + s.blocked + s.missed + s.post === 25,
    `${s.goals}+${s.saved}+${s.blocked}+${s.missed}+${s.post}`);
  check('end screen exists with a headline', !!g.end && g.end.headline.length > 0);
  check('end screen has a rank', !!g.end.rank && !!g.end.rank.name);
  check('end screen lists reasons', g.end.reasons.length >= 3, `reasons=${g.end.reasons.length}`);
  check('win flag matches the 12-goal target', g.end.win === (s.goals >= SHOOTOUT_WIN_GOALS));
  check('points are non-negative', s.points >= 0 && g.end.points === s.points);
  console.log(`  shootout sim: ${s.goals} goals, ${s.points} pts, win=${g.end.win}, rank=${g.end.rank.name}`);
}

// ---------- shootout: a hopeless team still loses honestly ----------
{
  const g = createGame(7);
  selectTeam(g, 'herons', 'blizzard', 'bowl');
  startShootout(g);
  // Aim at the keeper every time, weak power: mostly saved/blocked.
  for (let k = 0; k < TOTAL_KICKS; k++) {
    takeKick(g, { shotId: 'power', power: 40, curl: 0, aimX: 0, aimZ: 1.0 });
    const next = afterKick(g);
    if (next === 'boost') pickBoost(g, g.shootout.boostOptions[0].id);
  }
  check('weak central kicks lose the shootout', g.end.win === false, `goals=${g.shootout.goals}`);
  check('losing end screen says so', /LOST|HELD/.test(g.end.headline));
}

// ---------- ranks ----------
{
  check('rank thresholds', rankFor(0, 'shootout').name === 'Sunday League'
    && rankFor(900, 'shootout').name === 'Semi-Pro'
    && rankFor(1700, 'shootout').name === 'World Class'
    && rankFor(2600, 'shootout').name === 'Wind Bender Legend');
  check('match ranks differ', rankFor(400, 'match').name === 'Semi-Pro');
}

// ---------- match flow: kick-off to full time ----------
{
  const g = createGame(1234);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  check('match starts on screen match', g.screen === 'match');
  check('match starts 0-0 with 120s', g.match.scoreUs === 0 && g.match.scoreThem === 0 && g.match.clock === 120);
  check('match has 5 players a side', g.match.players.length === 10);
  check('match starts with 3 Thunder Shots', g.match.thunderLeft === 3);
  // Bot: chase the ball; shoot when our striker holds it.
  let halftimeSeen = false;
  const dt = 1 / 30;
  for (let step = 0; step < 30 * 130 && g.screen !== 'end'; step++) {
    const m = g.match;
    if (!m) break;
    if (g.screen === 'halftime') {
      halftimeSeen = true;
      chooseFormation(g, 'attack');
      check('half-time offers the formation choice', g.match.formation.id === 'attack');
      continue;
    }
    const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
    const b = m.ball;
    const inp = { up: false, down: false, left: false, right: false, shoot: false, pass: false, tackle: false, thunder: false };
    if (b.holder === me) { inp.shoot = true; }
    else if (b.holder && b.holder.side === 'them') {
      inp.right = b.holder.x > me.x; inp.left = b.holder.x < me.x;
      inp.down = b.holder.y > me.y; inp.up = b.holder.y < me.y;
      inp.tackle = true;
    } else {
      inp.right = b.x > me.x; inp.left = b.x < me.x;
      inp.down = b.y > me.y; inp.up = b.y < me.y;
    }
    stepMatch(g, inp, dt);
  }
  check('half-time fired at 60s', halftimeSeen);
  check('match ends at full time', g.screen === 'end', `screen=${g.screen} clock=${g.match && g.match.clock}`);
  check('match end screen has a score line', g.end.stats[0][0] === 'Score');
  check('match end screen lists reasons', g.end.reasons.length >= 3);
  check('match points match the formula', g.end.points === g.match.scoreUs * 200 + g.match.saves * 25 + (g.end.win ? 300 : g.end.draw ? 100 : 0));
  check('match win flag matches the score', g.end.win === (g.match.scoreUs > g.match.scoreThem));
  console.log(`  match sim: ${g.team.short} ${g.match.scoreUs} — ${g.match.scoreThem} ${g.oppTeam.short}, shots ${g.match.shots}, saves ${g.match.saves}, pts ${g.end.points}`);
}

// ---------- match: goals can be scored and counted ----------
{
  // Drive the ball straight into the goal: reset our striker to the edge
  // of the box with the ball before every shot.
  const g = createGame(5);
  selectTeam(g, 'sparks', 'waves', 'bowl');
  startMatch(g);
  const m = g.match;
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  let scored = 0, taken = 0;
  for (let shot = 0; shot < 10; shot++) {
    me.x = 1100; me.y = 360;
    m.ball.holder = me;
    m.ball.x = 1120; m.ball.y = 360;
    m.ball.vx = 0; m.ball.vy = 0;
    const before = m.scoreUs;
    taken++;
    for (let i = 0; i < 90; i++) {
      stepMatch(g, { up: false, down: false, left: false, right: false, shoot: i === 0, pass: false, tackle: false, thunder: false }, 1 / 30);
      if (g.screen !== 'match') break;
      if (m.scoreUs > before) { scored++; break; }
      if (m.ball.holder) break; // saved or picked up — shot is over
      if (m.ball.x > 1216 || m.ball.x < 54) break; // out — shot is over
    }
  }
  check('a close-range shot can score', scored >= 3, `scored=${scored}/${taken}`);
}

// ---------- match balance: a human-like bot gets believable scorelines ----------
// (the old trigger-happy bot won 14-1; after the balance pass a bot that
// dribbles to the box, shoots in range and passes under pressure should
// see competitive 5-a-side scores, not blowouts either way)
{
  let totalGoals = 0, oppScored = 0, blowouts = 0, played = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const g = createGame(seed * 7919);
    selectTeam(g, 'hurricanes', 'thunder', 'bowl');
    startMatch(g);
    const dt = 1 / 30;
    let lastShot = -99, t = 0, holdSince = 0;
    for (let step = 0; step < 30 * 130 && g.screen !== 'end'; step++) {
      t = step * dt;
      const m = g.match;
      if (!m) break;
      if (g.screen === 'halftime') { chooseFormation(g, 'balanced'); continue; }
      const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
      const b = m.ball;
      const inp = { up: false, down: false, left: false, right: false, shoot: false, pass: false, tackle: false, thunder: false };
      const dGoal = Math.hypot(1210 - me.x, 360 - me.y);
      if (b.holder === me) {
        if (holdSince === 0) holdSince = t;
        let nearest = 999;
        for (const p of m.players) if (p.side === 'them') nearest = Math.min(nearest, Math.hypot(p.x - me.x, p.y - me.y));
        if (dGoal < 260 && t - lastShot > 4) { inp.shoot = true; lastShot = t; holdSince = 0; }
        else if (nearest < 55 && t - holdSince > 0.6) { inp.pass = true; holdSince = 0; }
        else { inp.right = true; inp.down = me.y < 360; inp.up = me.y > 360; }
      } else if (b.holder && b.holder.side === 'them') {
        inp.right = b.holder.x > me.x; inp.left = b.holder.x < me.x;
        inp.down = b.holder.y > me.y; inp.up = b.holder.y < me.y; inp.tackle = true;
      } else { inp.right = b.x > me.x; inp.left = b.x < me.x; inp.down = b.y > me.y; inp.up = b.y < me.y; }
      stepMatch(g, inp, dt);
    }
    check(`balance match ${seed} ends at full time`, g.screen === 'end', `screen=${g.screen}`);
    const m = g.match;
    totalGoals += m.scoreUs + m.scoreThem;
    if (m.scoreThem > 0) oppScored++;
    if (Math.abs(m.scoreUs - m.scoreThem) >= 6) blowouts++;
    played++;
  }
  const avgGoals = totalGoals / played;
  check('believable scoring rate (2-9 goals/match avg)', avgGoals >= 2 && avgGoals <= 9, `avg=${avgGoals.toFixed(1)}`);
  check('opponents score in most matches', oppScored >= played * 0.6, `oppScored=${oppScored}/${played}`);
  check('no 6-goal blowouts', blowouts === 0, `blowouts=${blowouts}`);
  console.log(`  balance sim: ${played} human-bot matches, avg ${avgGoals.toFixed(1)} goals, opp scored in ${oppScored}/${played}`);
}

// ---------- config honesty ----------
{
  check('8 teams', TEAMS.length === 8);
  check('4 stadiums', STADIUMS.length === 4);
  check('3 shot types', SHOT_TYPES.length === 3);
  check('team stats in range', TEAMS.every((t) => t.power >= 60 && t.power <= 100 && t.curl >= 60 && t.curl <= 100));
  check('stadium wind bands sane', STADIUMS.every((s) => s.windMin >= 0 && s.windMax <= 8 && s.windMin < s.windMax));
  // Boost tip lines on the boost screen must be true, not decoration.
  check('5 boost types', BOOSTS.length === 5);
  check('every boost has a tip distinct from its description',
    BOOSTS.every((b) => b.note && b.note.length > 0 && b.note !== b.desc));
  const mountainTop = STADIUMS.find((s) => s.id === 'mountaintop');
  check('Calm Boots tip: Mountain Top really is wind 4-8',
    mountainTop.windMin === 4 && mountainTop.windMax === 8);
  const curlShot2 = SHOT_TYPES.find((s) => s.id === 'curl');
  check('Curl Master tip: CURL shot really pays +25 Bender', curlShot2.bonus === 25);
  const goldenKick = simulateKick({ shot: curlShot, power: 85, curl: 45, aimX: 2.2, aimZ: 1.9, wind: 0, keeperStat: 1, golden: true }, mulberry32(4));
  check('Golden Boot tip: doubles the whole goal (100+50+25)x2',
    goldenKick.outcome === 'goal' && goldenKick.points === 350, `points=${goldenKick.points}`);
  const blizzard = TEAMS.find((t) => t.id === 'blizzard');
  check('Steady Nerves tip: Blizzard keeper 92 is the strongest',
    blizzard.keeper === 92 && TEAMS.every((t) => t.keeper <= 92));
  // Tailwind: wind follows the curl sign, either way.
  const g2 = createGame(4242);
  selectTeam(g2, 'hurricanes', 'typhoons', 'bowl');
  startShootout(g2);
  g2.shootout.activeBoost = 'tailwind';
  g2.shootout.wind = -5;
  takeKick(g2, { shotId: 'curl', power: 85, curl: 45, aimX: 2.2, aimZ: 1.9 });
  const windRight = g2.shootout.log[g2.shootout.log.length - 1].wind;
  g2.shootout.wind = -5;
  takeKick(g2, { shotId: 'curl', power: 85, curl: -45, aimX: -2.2, aimZ: 1.9 });
  const windLeft = g2.shootout.log[g2.shootout.log.length - 1].wind;
  check('Tailwind tip: wind follows curl sign both ways', windRight > 0 && windLeft < 0, `right=${windRight} left=${windLeft}`);
  // Aim-bar button labels must fit their 138 px buttons (the full descs
  // overflowed and clipped).
  check('every shot type has a short label that fits its aim-bar button',
    SHOT_TYPES.every((st) => st.short && st.short.length <= 12));
  // Shot 2's mirrored chip: bends left, still a goal worth +125, clears
  // the wall, and freezes left of centre — the opposite composition
  // from shot 1's right-bending curl.
  const g3 = createGame(7);
  selectTeam(g3, 'spice', 'thunder', 'mountaintop');
  startShootout(g3);
  const s3 = g3.shootout;
  s3.activeBoost = 'tailwind';
  s3.wind = -5.2;
  const res3 = takeKick(g3, { shotId: 'chip', power: 80, curl: -40, aimX: 1.2, aimZ: 2.2 });
  const frozen3 = res3.traj[Math.min(res3.traj.length - 1, Math.floor(0.5 * res3.traj.length))];
  const overWall3 = res3.traj.some((pt) => pt.y < 9.6 && pt.y > 8.7 && pt.z > 2.15);
  check('mirrored chip: goal +125, clears the wall, frozen ball left of centre',
    res3.outcome === 'goal' && res3.points === 125 && overWall3 && frozen3.x < 0,
    `outcome=${res3.outcome} points=${res3.points} frozenX=${frozen3.x.toFixed(2)}`);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log('failures:'); failures.forEach((f) => console.log(' -', f)); }
process.exit(fail ? 1 : 0);
