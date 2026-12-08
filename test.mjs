// WIND BENDER — logic tests. Run: node test.mjs
// Covers: curl bend, wind push, chip over the wall, keeper saves, posts,
// top bins, shootout flow (60 kicks, boosts, win/lose), 11v11 match flow
// (kick-off to full time, half-time, goals, stamina, subs, stats, bend,
// offside, through balls, pressing, shot tracer), ranks, determinism,
// new shot types (knuckle/dip/trivela), career season, cup bracket with
// penalty shootouts, commentary.

import { mulberry32 } from './game/src/random.js';
import { simulateKick } from './game/src/physics.js';
import {
  createGame, selectTeam,
  startShootout, takeKick, afterKick, pickBoost,
  startMatch, stepMatch, chooseFormation, makeSub, finishShootout, finishMatch,
  startCareer, careerNext, sortedTable,
  startCup, playCupTie, resolvePens, advanceCup, possPct,
  isOffside, offsideLine,
  commentaryForKick, commentaryForRound, commentaryForMatchEvent,
} from './game/src/world.js';
import {
  TEAMS, STADIUMS, SHOT_TYPES, BOOSTS, TOTAL_KICKS, KICKS_PER_ROUND, ROUNDS,
  SHOOTOUT_WIN_GOALS, SHOOTOUT_GOLD_GOALS,
  CAREER_FIXTURES, CAREER_KICKS_PER_FIXTURE,
  PLAYERS_PER_SIDE, BENCH_PER_SIDE, SUBS_PER_MATCH, FORMATIONS,
  STAMINA_DRAIN, STAMINA_RECOVER, STAMINA_TIRED,
  CUP_TEAMS, CUP_ROUNDS, CUP_PENS_KICKS, CUP_CLUBS,
  rankFor,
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
const knuckleShot = SHOT_TYPES.find((s) => s.id === 'knuckle');
const dipShot = SHOT_TYPES.find((s) => s.id === 'dip');
const trivelaShot = SHOT_TYPES.find((s) => s.id === 'trivela');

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

// ---------- physics: knuckle wobbles, dip drops, trivela flips ----------
{
  // Knuckle: same straight aim, different seeds land in different
  // places — the wobble phase is random per kick.
  const xs = [];
  for (let i = 0; i < 20; i++) {
    const r = simulateKick({ shot: knuckleShot, power: 85, curl: 0, aimX: 2.0, aimZ: 1.2, wind: 0, keeperStat: 1 }, mulberry32(50 + i));
    xs.push(r.goalX);
  }
  const spread = Math.max(...xs) - Math.min(...xs);
  check('knuckle wobbles: same aim lands in different spots', spread > 0.2, `spread=${spread.toFixed(2)}`);
  // Knuckle bonus: a straight knuckle goal pays 100 + 15 (no bend needed).
  // Aim 3.0 m out so the keeper's dive (max ~2.0 m) cannot reach it;
  // try seeds until one is a goal — the keeper still reads the aim
  // ~30% of the time even with keeperStat 1.
  let k = null;
  for (let i = 0; i < 20 && !k; i++) {
    const r = simulateKick({ shot: knuckleShot, power: 85, curl: 0, aimX: 3.0, aimZ: 1.2, wind: 0, keeperStat: 1 }, mulberry32(51 + i));
    if (r.outcome === 'goal') k = r;
  }
  check('straight knuckle goal pays 100 + 15', !!k && k.points === 115, k ? `points=${k.points}` : 'no goal in 20 seeds');
  // Dip: aimed high, it arrives ~0.9 m lower than aimed — under the bar
  // and under the keeper's high dive.
  const dHigh = simulateKick({ shot: dipShot, power: 85, curl: 0, aimX: 2.0, aimZ: 2.2, wind: 0, keeperStat: 1 }, mulberry32(52));
  const cHigh = simulateKick({ shot: curlShot, power: 85, curl: 0, aimX: 2.0, aimZ: 2.2, wind: 0, keeperStat: 1 }, mulberry32(52));
  check('dip arrives lower than the same aimed curl', dHigh.goalZ < cHigh.goalZ - 0.5, `dip=${dHigh.goalZ.toFixed(2)} curl=${cHigh.goalZ.toFixed(2)}`);
  let dh = null;
  for (let i = 0; i < 20 && !dh; i++) {
    const r = simulateKick({ shot: dipShot, power: 85, curl: 0, aimX: 3.0, aimZ: 2.2, wind: 0, keeperStat: 1 }, mulberry32(52 + i));
    if (r.outcome === 'goal') dh = r;
  }
  check('high dip goal pays 100 + 25', !!dh && dh.points === 125, dh ? `points=${dh.points}` : 'no goal in 20 seeds');
  let dl = null;
  for (let i = 0; i < 20 && !dl; i++) {
    const r = simulateKick({ shot: dipShot, power: 85, curl: 0, aimX: 3.0, aimZ: 1.2, wind: 0, keeperStat: 1 }, mulberry32(52 + i));
    if (r.outcome === 'goal') dl = r;
  }
  check('low dip goal pays no bonus (never dropped from height)', !!dl && dl.points === 100, dl ? `points=${dl.points}` : 'no goal in 20 seeds');
  // Trivela: +80 curl bends LEFT — the opposite of a normal curl.
  const t = simulateKick({ shot: trivelaShot, power: 85, curl: 80, aimX: 2.6, aimZ: 1.9, wind: 0, keeperStat: 1 }, mulberry32(53));
  const cSame = simulateKick({ shot: curlShot, power: 85, curl: 80, aimX: 2.6, aimZ: 1.9, wind: 0, keeperStat: 1 }, mulberry32(53));
  check('trivela bends left of the aim, curl bends right', t.goalX < 2.6 - 1 && cSame.goalX > 2.6 + 1, `trivela=${t.goalX.toFixed(2)} curl=${cSame.goalX.toFixed(2)}`);
  let te = null;
  for (let i = 0; i < 20 && !te; i++) {
    const r = simulateKick({ shot: trivelaShot, power: 85, curl: 80, aimX: 2.6, aimZ: 1.9, wind: 0, keeperStat: 1 }, mulberry32(53 + i));
    if (r.outcome === 'goal') te = r;
  }
  check('extreme trivela goal pays 100 + 25', !!te && te.points === 125, te ? `points=${te.points}` : 'no goal in 20 seeds');
  let tw = null;
  for (let i = 0; i < 20 && !tw; i++) {
    const r = simulateKick({ shot: trivelaShot, power: 85, curl: 30, aimX: 2.6, aimZ: 1.9, wind: 0, keeperStat: 1 }, mulberry32(53 + i));
    if (r.outcome === 'goal') tw = r;
  }
  check('weak trivela goal pays no bonus (never flipped hard)', !!tw && tw.points === 100, tw ? `points=${tw.points}` : 'no goal in 20 seeds');
}

// ---------- physics: determinism ----------
{
  const p = { shot: curlShot, power: 85, curl: 60, aimX: 2.0, aimZ: 1.5, wind: 3, keeperStat: 80 };
  const a = simulateKick(p, mulberry32(42));
  const b = simulateKick(p, mulberry32(42));
  check('same seed gives the same kick', a.outcome === b.outcome && approx(a.goalX, b.goalX) && a.points === b.points);
}

// ---------- shootout flow: 60 kicks, boosts, win/lose ----------
{
  const g = createGame(99);
  selectTeam(g, 'hurricanes', 'typhoons', 'bowl');
  check('selectTeam picks the team', g.team.id === 'hurricanes' && g.oppTeam.id === 'typhoons');
  check('selectTeam picks the stadium', g.stadium.id === 'bowl');
  startShootout(g);
  check('shootout starts on screen shootout', g.screen === 'shootout');
  check('shootout has 12 rounds of 5', ROUNDS === 12 && KICKS_PER_ROUND === 5 && TOTAL_KICKS === 60);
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
  check('11 round breaks offer boosts', boostsSeen === 11, `boostsSeen=${boostsSeen}`);
  check('60th kick ends the shootout', endsSeen === 1 && g.screen === 'end');
  const s = g.shootout;
  check('shootout counted 60 kicks', s.kicksDone === 60);
  check('goals + saved + blocked + missed + post = 60',
    s.goals + s.saved + s.blocked + s.missed + s.post === 60,
    `${s.goals}+${s.saved}+${s.blocked}+${s.missed}+${s.post}`);
  check('end screen exists with a headline', !!g.end && g.end.headline.length > 0);
  check('end screen has a rank', !!g.end.rank && !!g.end.rank.name);
  check('end screen lists reasons', g.end.reasons.length >= 3, `reasons=${g.end.reasons.length}`);
  check('win flag matches the 30-goal target', g.end.win === (s.goals >= SHOOTOUT_WIN_GOALS));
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
    && rankFor(2100, 'shootout').name === 'Semi-Pro'
    && rankFor(4100, 'shootout').name === 'World Class'
    && rankFor(6200, 'shootout').name === 'Wind Bender Legend');
  check('match ranks differ', rankFor(400, 'match').name === 'Semi-Pro');
  check('career ranks differ', rankFor(1500, 'career').name === 'Semi-Pro'
    && rankFor(4500, 'career').name === 'Wind Bender Legend');
}

// ---------- career season: 7 fixtures, a real table, a champion ----------
// Skilled play that reads the wind (aim into it) — the same discipline
// the screenshots' career preset uses.
{
  const g = createGame(2026);
  selectTeam(g, 'hurricanes', 'typhoons', 'bowl');
  startCareer(g);
  check('career starts in fixture 1 at the first stadium', g.career.fixture === 0 && g.stadium.id === STADIUMS[0].id);
  check('career table has all 8 teams', g.career.table.length === 8);
  let tablesSeen = 0;
  for (let f = 0; f < CAREER_FIXTURES; f++) {
    check(`fixture ${f + 1} is at a stadium (rotates through 8)`, g.stadium.id === STADIUMS[f % STADIUMS.length].id);
    for (let k = 0; k < CAREER_KICKS_PER_FIXTURE; k++) {
      const w = g.shootout.wind;
      takeKick(g, { shotId: 'curl', power: 85, curl: 70, aimX: 2.2 - w * 0.25, aimZ: 1.9 });
      const next = afterKick(g);
      if (next === 'table') { tablesSeen++; break; }
      check(`fixture ${f + 1} kick ${k + 1} continues the fixture`, next === 'next');
    }
    check(`fixture ${f + 1} ends on the table screen`, g.screen === 'career-table');
    if (f < CAREER_FIXTURES - 1) {
      const r = careerNext(g);
      check(`table advances to fixture ${f + 2}`, r === 'fixture' && g.screen === 'shootout');
    }
  }
  check('7 fixtures all hit the table', tablesSeen === 7, `tablesSeen=${tablesSeen}`);
  check('career recorded 7 fixtures', g.career.fixtures.length === 7);
  const table = sortedTable(g);
  check('every team played 7', table.every((r) => r.p === 7), table.map((r) => `${r.team.short}:${r.p}`).join(' '));
  const draws = table.reduce((a, r) => a + r.d, 0) / 2;
  const ptsSum = table.reduce((a, r) => a + r.pts, 0);
  check('table points sum to 84 minus one per draw', ptsSum === CAREER_FIXTURES * 4 * 3 - draws, `sum=${ptsSum} draws=${draws}`);
  check('table is sorted by points', table.every((r, i) => i === 0 || table[i - 1].pts >= r.pts));
  check('my season points are the fixture points added up',
    g.career.myPoints === g.career.fixtures.reduce((a, x) => a + x.points, 0));
  const end = careerNext(g);
  check('after fixture 7 the season ends', end === 'end' && g.screen === 'end');
  check('career end screen names the mode', g.end.mode === 'career');
  check('career end screen gives a final position', g.end.stats[0][0] === 'Final position' && /\/ 8$/.test(g.end.stats[0][1]));
  check('career end screen lists every fixture', g.end.reasons.filter((r) => r.startsWith('Fixture')).length === 7);
  check('career end screen names the champion', g.end.reasons.some((r) => r.includes('Champion')));
  console.log(`  career sim: ${g.career.myGoals} goals, ${g.career.myPoints} pts, table top ${table[0].team.short} ${table[0].pts}pts, we finished ${g.end.headline}`);
}

// ---------- commentary: a line for every outcome ----------
{
  const goalRes = simulateKick({ shot: curlShot, power: 85, curl: 45, aimX: 2.2, aimZ: 1.9, wind: 0, keeperStat: 1 }, mulberry32(4));
  const topBinLine = commentaryForKick(goalRes, 'curl');
  const plainGoalLine = commentaryForKick({ ...goalRes, topBin: false }, 'curl');
  const savedLine = commentaryForKick({ outcome: 'saved', outcomeDetail: 'Saved', windBeat: false, topBin: false }, 'curl');
  const blockedLine = commentaryForKick({ outcome: 'blocked', outcomeDetail: 'Blocked', windBeat: false, topBin: false }, 'curl');
  const postLine = commentaryForKick({ outcome: 'post', outcomeDetail: 'Post', windBeat: false, topBin: false }, 'curl');
  const windLine = commentaryForKick({ outcome: 'missed', outcomeDetail: 'Wide', windBeat: true, topBin: false }, 'curl');
  const trivelaLine = commentaryForKick({ ...goalRes, topBin: false }, 'trivela');
  const lines = [topBinLine, plainGoalLine, savedLine, blockedLine, postLine, windLine, trivelaLine];
  check('commentary: every outcome gets a non-empty line', lines.every((l) => l && l.length > 10));
  check('commentary: lines are distinct per outcome', new Set(lines).size === lines.length, lines.join(' | '));
  check('commentary: top bin line names the top bin', /TOP BIN/i.test(topBinLine));
  check('commentary: wind steal line names the wind', /wind/i.test(windLine));
  check('commentary: trivela line names the trivela', /TRIVELA/i.test(trivelaLine));
  check('commentary: round line names round and points', /Round 3/.test(commentaryForRound(3, 14, 2300)) && /2300/.test(commentaryForRound(3, 14, 2300)));
  check('commentary: match goal line celebrates', /GOAL/.test(commentaryForMatchEvent('goal-us')));
  check('commentary: unknown match event is empty', commentaryForMatchEvent('nope') === '');
}

// ---------- match flow: kick-off to full time ----------
{
  const g = createGame(1234);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  check('match starts on screen match', g.screen === 'match');
  check('match starts 0-0 with 120s', g.match.scoreUs === 0 && g.match.scoreThem === 0 && g.match.clock === 120);
  check('match has 11 players a side', g.match.players.length === 22);
  check('match has 3 on the bench a side', g.match.bench.us.length === 3 && g.match.bench.them.length === 3);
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
  check('8 stadiums', STADIUMS.length === 8);
  check('8 stadiums have distinct wind bands', new Set(STADIUMS.map((s) => `${s.windMin}-${s.windMax}`)).size === 8);
  check('every stadium wind stays aim-compensable (max 12)', STADIUMS.every((s) => s.windMax <= 12));
  check('6 shot types', SHOT_TYPES.length === 6);
  check('11 players a side in the match', PLAYERS_PER_SIDE === 11);
  check('3 on the bench a side', BENCH_PER_SIDE === 3);
  check('at most 2 subs per match', SUBS_PER_MATCH === 2);
  check('16-team cup in 4 rounds', CUP_TEAMS === 16 && CUP_ROUNDS.length === 4);
  check('5 formations, each with push/risk/press in 0..1', FORMATIONS.length === 5
    && FORMATIONS.every((f) => [f.push, f.risk, f.press].every((v) => v >= 0 && v <= 1)));
  check('every formation has a short HUD name', FORMATIONS.every((f) => f.short && f.short.length <= 8));
  check('formations run from all-out attack to park-the-bus',
    FORMATIONS[0].id === 'attack' && FORMATIONS[FORMATIONS.length - 1].id === 'defend'
    && FORMATIONS[0].push > FORMATIONS[FORMATIONS.length - 1].push);
  check('16 cup clubs, 8 of them league teams', CUP_CLUBS.length === 16 && CUP_CLUBS.slice(0, 8).every((t, i) => t.id === TEAMS[i].id));
  check('5 kicks each in a penalty shootout', CUP_PENS_KICKS === 5);
  check('stamina drains faster than it recovers', STAMINA_DRAIN > STAMINA_RECOVER);
  check('tired below 30 stamina', STAMINA_TIRED === 30);
  check('every stadium has a distinct stand colour',
    new Set(STADIUMS.map((s) => s.stand)).size === 8);
  check('new stadiums have distinct wind bands',
    STADIUMS.find((s) => s.id === 'meadow').windMin === 0
    && STADIUMS.find((s) => s.id === 'meadow').windMax === 2
    && STADIUMS.find((s) => s.id === 'thunderdome').windMin === 6
    && STADIUMS.find((s) => s.id === 'thunderdome').windMax === 8
    && STADIUMS.find((s) => s.id === 'glacier').windMin === 3
    && STADIUMS.find((s) => s.id === 'glacier').windMax === 7
    && STADIUMS.find((s) => s.id === 'typhoon').windMin === 8
    && STADIUMS.find((s) => s.id === 'typhoon').windMax === 12);
  check('team stats in range', TEAMS.every((t) => t.power >= 60 && t.power <= 100 && t.curl >= 60 && t.curl <= 100));
  check('stadium wind bands sane', STADIUMS.every((s) => s.windMin >= 0 && s.windMax <= 12 && s.windMin < s.windMax));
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
  // Aim-bar button labels must fit their 104 px buttons (the full descs
  // overflowed and clipped).
  check('every shot type has a short label that fits its aim-bar button',
    SHOT_TYPES.every((st) => st.short && st.short.length <= 12));
  // Shot 2's trivela at the Thunderdome: aimed right, bends back left
  // round the wall, a goal worth +125 — the opposite bend from shot 1's
  // right-bending curl, in the new crimson stadium.
  const g3 = createGame(20261208);
  selectTeam(g3, 'spice', 'thunder', 'thunderdome');
  startShootout(g3);
  const s3 = g3.shootout;
  s3.wind = -6.5;
  const res3 = takeKick(g3, { shotId: 'trivela', power: 85, curl: 80, aimX: 2.6, aimZ: 1.9 });
  const frozen3 = res3.traj[Math.min(res3.traj.length - 1, Math.floor(0.5 * res3.traj.length))];
  check('trivela preset: goal +125, bends back from the aim, frozen mid-flight',
    res3.outcome === 'goal' && res3.points === 125 && res3.goalX < 2.6 - 1 && frozen3.x < 2.6 && frozen3.y > 5,
    `outcome=${res3.outcome} points=${res3.points} goalX=${res3.goalX.toFixed(2)} frozenX=${frozen3.x.toFixed(2)} frozenY=${frozen3.y.toFixed(2)}`);
}

// ---------- 11v11 structure: roles, bench, the human is the first ST ----------
{
  const g = createGame(777);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  const roles = (side) => m.players.filter((p) => p.side === side).map((p) => p.role).sort();
  check('11 a side: 1 GK, 4 DF, 4 MF, 2 ST each', JSON.stringify(roles('us')) === JSON.stringify(['df', 'df', 'df', 'df', 'gk', 'mf', 'mf', 'mf', 'mf', 'st', 'st'])
    && JSON.stringify(roles('them')) === JSON.stringify(['df', 'df', 'df', 'df', 'gk', 'mf', 'mf', 'mf', 'mf', 'st', 'st']));
  check('every player starts at full stamina', m.players.every((p) => p.stam === 100));
  check('bench has a DF, a MF and a ST per side',
    m.bench.us.map((b) => b.role).sort().join(',') === 'df,mf,st'
    && m.bench.them.map((b) => b.role).sort().join(',') === 'df,mf,st');
  check('bench players start at full stamina', m.bench.us.every((b) => b.stam === 100));
}

// ---------- stamina: chasing drains, standing still recovers ----------
{
  const g = createGame(777);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  const df = m.players.find((p) => p.side === 'us' && p.role === 'df');
  df.stam = 50;
  // Ball loose right next to him: he chases for a second, stamina drains.
  m.ball.holder = null; m.ball.x = df.x + 120; m.ball.y = df.y; m.ball.vx = 0; m.ball.vy = 0;
  for (let i = 0; i < 30; i++) stepMatch(g, {}, 1 / 30);
  check('chasing drains stamina', df.stam < 50, `stam=${df.stam.toFixed(1)}`);
  // The human stands still for 2s: stamina recovers.
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  me.stam = 60;
  for (let i = 0; i < 60; i++) stepMatch(g, {}, 1 / 30);
  check('standing still recovers stamina', me.stam > 60, `stam=${me.stam.toFixed(1)}`);
  // Tired legs are slower: same 0.5s sprint, less ground covered.
  function runDistance(seed, stam) {
    const gg = createGame(seed);
    selectTeam(gg, 'hurricanes', 'thunder', 'bowl');
    startMatch(gg);
    const human = gg.match.players.find((p) => p.side === 'us' && p.role === 'st');
    human.stam = stam;
    const x0 = human.x;
    for (let i = 0; i < 15; i++) stepMatch(gg, { up: false, down: false, left: false, right: true, shoot: false, pass: false, tackle: false, thunder: false }, 1 / 30);
    return human.x - x0;
  }
  const freshRun = runDistance(900, 100);
  const tiredRun = runDistance(900, 10);
  check('tired striker covers less ground sprinting', tiredRun < freshRun * 0.75, `fresh=${freshRun.toFixed(0)} tired=${tiredRun.toFixed(0)}`);
}

// ---------- subs: fresh legs at half-time, at most 2 per match ----------
{
  const g = createGame(901);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  const df = m.players.find((p) => p.side === 'us' && p.role === 'df');
  df.stam = 20;
  const benchBefore = m.bench.us.length;
  check('sub works', makeSub(g, 'us', 'df') === true);
  check('sub restores the tired player to 100 stamina', df.stam === 100);
  check('sub consumes a bench player', m.bench.us.length === benchBefore - 1);
  check('sub counts toward the match limit', m.subsUsed === 1);
  check('second sub works', makeSub(g, 'us', 'mf') === true && m.subsUsed === 2);
  check('third sub is refused (limit 2)', makeSub(g, 'us', 'st') === false);
  check('sub with no bench player of that role is refused', makeSub(g, 'us', 'gk') === false);
}

// ---------- match stats: possession, passes, tackles ----------
{
  const g = createGame(902);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  // Park the opponents far away so nothing interferes with the counts.
  for (const p of m.players) if (p.side === 'them') { p.x = 150; p.y = 360; }
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  m.ball.holder = me;
  for (let i = 0; i < 60; i++) stepMatch(g, {}, 1 / 30);
  check('possession accrues to the holding side', m.possUs > 1.5 && m.possThem < 0.5, `us=${m.possUs.toFixed(1)} them=${m.possThem.toFixed(1)}`);
  check('possession percentage is ours', possPct(m) > 75, `poss=${possPct(m)}%`);
  // A pass to a teammate counts as attempted and completed.
  stepMatch(g, { up: false, down: false, left: false, right: false, shoot: false, pass: true, tackle: false, thunder: false }, 1 / 30);
  check('a pass is attempted', m.passes.us.att === 1);
  for (let i = 0; i < 90 && m.passes.us.comp === 0; i++) stepMatch(g, {}, 1 / 30);
  check('a pass to a teammate completes', m.passes.us.comp === 1, `comp=${m.passes.us.comp}`);
  // A tackle in range wins the ball and counts.
  const g2 = createGame(904);
  selectTeam(g2, 'hurricanes', 'thunder', 'bowl');
  startMatch(g2);
  const m2 = g2.match;
  const carrier = m2.players.find((p) => p.side === 'them' && p.role === 'st');
  m2.ball.holder = carrier;
  const me2 = m2.players.find((p) => p.side === 'us' && p.role === 'st');
  me2.x = carrier.x + 30; me2.y = carrier.y;
  stepMatch(g2, { up: false, down: false, left: false, right: false, shoot: false, pass: false, tackle: true, thunder: false }, 1 / 30);
  check('a close tackle wins the ball', m2.ball.holder === me2);
  check('the tackle is counted', m2.tackles.us === 1);
}

// ---------- the bend, inside the match: curled shots arc sideways ----------
{
  function shotDeviation(seed, curl) {
    const gg = createGame(seed);
    selectTeam(gg, 'hurricanes', 'thunder', 'bowl');
    startMatch(gg);
    const mm = gg.match;
    const human = mm.players.find((p) => p.side === 'us' && p.role === 'st');
    human.x = 600; human.y = 360;
    mm.ball.holder = human; mm.ball.x = 620; mm.ball.y = 360;
    // Same team, different curl — without touching the shared config.
    gg.team = { ...gg.team, curl };
    const gk = mm.players.find((p) => p.side === 'them' && p.role === 'gk');
    gk.y = 620; // far from the shot line, so no save interferes
    stepMatch(gg, { up: false, down: false, left: false, right: false, shoot: true, pass: false, tackle: false, thunder: false }, 1 / 30);
    const y0 = mm.ball.y;
    for (let i = 0; i < 12; i++) stepMatch(gg, {}, 1 / 30);
    return { dy: mm.ball.y - y0, trail: mm.trail.length };
  }
  const bent = shotDeviation(910, 92);
  const flat = shotDeviation(910, 0);
  check('curled match shot bends sideways vs a flat one', bent.dy - flat.dy < -15, `bent dy=${bent.dy.toFixed(1)} flat dy=${flat.dy.toFixed(1)}`);
  check('match shots leave a gold trail', bent.trail > 5, `trail=${bent.trail}`);
}

// ---------- offside: the line, the ball, the half ----------
{
  const g = createGame(777);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  // Their line: keeper at 1153, deepest DF at 936 — the line is 936.
  check('offside line for us is the second-last opponent', Math.abs(offsideLine(m, 'us') - 936.4) < 1, `line=${offsideLine(m, 'us').toFixed(1)}`);
  check('beyond the line, ahead of the ball, in their half: offside', isOffside(m, 'us', 1000, 500) === true);
  check('behind the line: onside', isOffside(m, 'us', 900, 500) === false);
  check('behind the ball: onside', isOffside(m, 'us', 1000, 1100) === false);
  check('own half: onside', isOffside(m, 'us', 600, 500) === false);
  // Our line: keeper at 127, deepest DF at 344.
  check('offside line for them is the second-last opponent', Math.abs(offsideLine(m, 'them') - 343.6) < 1, `line=${offsideLine(m, 'them').toFixed(1)}`);
  check('them: beyond the line toward our goal: offside', isOffside(m, 'them', 300, 500) === true);
  check('them: behind the line: onside', isOffside(m, 'them', 400, 500) === false);
  check('them: behind the ball: onside', isOffside(m, 'them', 300, 200) === false);
}

// ---------- through balls: split the line, or the flag goes up ----------
{
  // (a) A through ball to an offside runner is whistled: ball to their
  // keeper, offside counted, flag event fired.
  const g = createGame(101);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  const runner = m.players.filter((p) => p.side === 'us' && p.role === 'st').find((p) => p !== me);
  me.x = 700; me.y = 360;
  m.ball.holder = me; m.ball.x = 720; m.ball.y = 360;
  runner.x = 1000; runner.y = 360; // beyond their line (936): offside
  stepMatch(g, { through: true }, 1 / 30);
  check('through ball to an offside runner is whistled',
    m.ball.holder && m.ball.holder.role === 'gk' && m.ball.holder.side === 'them',
    `holder=${m.ball.holder && m.ball.holder.side}/${m.ball.holder && m.ball.holder.role}`);
  check('the offside is counted', m.offsides.us === 1, `offsides=${m.offsides.us}`);
  check('the offside fires the flag event', m.events.includes('offside'));
  check('offside flash names it', m.flash && m.flash.text === 'OFFSIDE!');

  // (b) An onside through ball completes: a teammate meets it, and it
  // counts as a completed through ball and a pass.
  const g2 = createGame(102);
  selectTeam(g2, 'hurricanes', 'thunder', 'bowl');
  startMatch(g2);
  const m2 = g2.match;
  const me2 = m2.players.find((p) => p.side === 'us' && p.role === 'st');
  const runner2 = m2.players.filter((p) => p.side === 'us' && p.role === 'st').find((p) => p !== me2);
  // Park their midfielders and strikers far from the play so nobody
  // cuts it out. The defenders stay on their line (936) — parking them
  // too would drag the offside line up to the halfway line.
  for (const p of m2.players) if (p.side === 'them' && (p.role === 'mf' || p.role === 'st')) { p.x = 150; p.y = 100; }
  me2.x = 500; me2.y = 360;
  m2.ball.holder = me2; m2.ball.x = 520; m2.ball.y = 360;
  runner2.x = 850; runner2.y = 360; // onside (line 936), ahead of the ball
  stepMatch(g2, { through: true }, 1 / 30);
  check('through ball is played into space', m2.ball.holder === null && m2.ball.vx > 0, `vx=${m2.ball.vx.toFixed(0)}`);
  check('through ball counts as a pass attempted', m2.passes.us.att === 1);
  let done = false;
  for (let i = 0; i < 90 && !done; i++) {
    stepMatch(g2, {}, 1 / 30);
    if (m2.throughBalls.us === 1) done = true;
  }
  check('an onside through ball completes', done, `throughBalls=${m2.throughBalls.us} passes=${m2.passes.us.comp}/${m2.passes.us.att}`);
  check('no offside on a clean through ball', m2.offsides.us === 0);

  // (c) A normal pass never goes to an offside mate: it picks the
  // furthest-upfield ONSIDE mate instead.
  const g3 = createGame(103);
  selectTeam(g3, 'hurricanes', 'thunder', 'bowl');
  startMatch(g3);
  const m3 = g3.match;
  const me3 = m3.players.find((p) => p.side === 'us' && p.role === 'st');
  const st3 = m3.players.filter((p) => p.side === 'us' && p.role === 'st').find((p) => p !== me3);
  const mf3 = m3.players.find((p) => p.side === 'us' && p.role === 'mf');
  me3.x = 700; me3.y = 360;
  m3.ball.holder = me3; m3.ball.x = 720; m3.ball.y = 360;
  st3.x = 1000; st3.y = 360; // offside
  mf3.x = 800; mf3.y = 300; // onside, furthest upfield onside mate
  stepMatch(g3, { pass: true }, 1 / 30);
  check('a pass goes to the onside mate, not the offside striker',
    m3.ball.vx > 0 && m3.ball.vy < 0, `vx=${m3.ball.vx.toFixed(0)} vy=${m3.ball.vy.toFixed(0)}`);
}

// ---------- pressing: the high press hunts, tires, and wins it back ----------
{
  // Frozen-carrier rig: the opponent striker holds the ball at (1150, 360)
  // and is reset there every frame, so the only thing that changes is
  // what our players do.
  function pressRig(seed, formationId) {
    const g = createGame(seed);
    selectTeam(g, 'hurricanes', 'thunder', 'bowl');
    startMatch(g);
    const m = g.match;
    chooseFormation(g, formationId);
    const carrier = m.players.find((p) => p.side === 'them' && p.role === 'st');
    const presser = m.players.filter((p) => p.side === 'us' && p.role === 'st')
      .find((p) => p !== m.players.find((q) => q.side === 'us' && q.role === 'st'));
    return { g, m, carrier, presser };
  }
  function freezeCarrier(rig) {
    const { m, carrier } = rig;
    carrier.x = 1150; carrier.y = 360;
    m.ball.holder = carrier; m.ball.x = 1130; m.ball.y = 360;
    m.heldT = 0;
  }
  // Pressing drains legs: the presser chases at 3.3/s under attack.
  // Under defend he still drifts toward the ball's side (formation
  // spots follow the ball) and chases late, so he drains some — but
  // strictly less than the presser, who hunts from the first frame.
  {
    const att = pressRig(201, 'attack');
    const def = pressRig(201, 'defend');
    for (let i = 0; i < 60; i++) {
      freezeCarrier(att); stepMatch(att.g, {}, 1 / 30);
      freezeCarrier(def); stepMatch(def.g, {}, 1 / 30);
    }
    check('pressing drains the presser\'s stamina', att.presser.stam < 95, `stam=${att.presser.stam.toFixed(1)}`);
    check('the presser drains strictly more than the non-presser', att.presser.stam < def.presser.stam - 1.5, `attack=${att.presser.stam.toFixed(1)} defend=${def.presser.stam.toFixed(1)}`);
  }
  // Press wins: over 12 seeds, attack formation wins the ball back by
  // pressing in most of them; defend formation never does.
  {
    let attackWins = 0, defendWins = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const form of ['attack', 'defend']) {
        const rig = pressRig(300 + seed, form);
        for (let i = 0; i < 180 && rig.m.pressWins === 0; i++) {
          freezeCarrier(rig);
          stepMatch(rig.g, {}, 1 / 30);
        }
        if (form === 'attack' && rig.m.pressWins >= 1) attackWins++;
        if (form === 'defend' && rig.m.pressWins >= 1) defendWins++;
      }
    }
    check('high press wins the ball back in most seeds', attackWins >= 8, `attackWins=${attackWins}/12`);
    check('no press, no press wins', defendWins === 0, `defendWins=${defendWins}/12`);
  }
}

// ---------- shot tracer: the gold trail records the full curve ----------
{
  const g = createGame(920);
  selectTeam(g, 'hurricanes', 'thunder', 'bowl');
  startMatch(g);
  const m = g.match;
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  // Park our other outfielders far left so nobody meets the ball early.
  for (const p of m.players) if (p.side === 'us' && p !== me) { p.x = 100; p.y = 100; }
  me.x = 200; me.y = 360;
  m.ball.holder = me; m.ball.x = 220; m.ball.y = 360;
  // Thunder Shot from deep: 900 px/s, so the trail grows for ~1.4 s.
  let maxTrail = 0;
  for (let i = 0; i < 90; i++) {
    stepMatch(g, { shoot: i === 0, thunder: i === 0 }, 1 / 30);
    maxTrail = Math.max(maxTrail, m.trail.length);
    if (g.screen !== 'match') break;
  }
  check('shot tracer records more than the old 26-point cap', maxTrail > 26 && maxTrail <= 40, `maxTrail=${maxTrail}`);
}

// ---------- cup: 16-team knockout, penalties, a full run ----------
{
  const g = createGame(2026);
  selectTeam(g, 'hurricanes', 'typhoons', 'bowl');
  startCup(g);
  check('cup starts on the bracket screen', g.screen === 'cup-bracket');
  check('cup has 16 teams in 8 round-of-16 ties', g.cup.ties[0].length === 8);
  check('our round-of-16 tie is unplayed', g.cup.ties[0][0].a.id === 'hurricanes' && !g.cup.ties[0][0].played);
  check('the other round-of-16 ties are already simulated',
    g.cup.ties[0].slice(1).every((t) => t.played && t.winner));
  // Penalties always produce a winner, with plausible scorelines.
  let aWins = 0, bWins = 0;
  for (let i = 0; i < 20; i++) {
    const gg = createGame(3000 + i);
    const pens = resolvePens(gg, { a: TEAMS[0], b: TEAMS[1] });
    check(`pens ${i} has a winner`, pens.a !== pens.b, `${pens.a}-${pens.b}`);
    check(`pens ${i} scoreline is plausible`, pens.a >= 0 && pens.a <= 15 && pens.b >= 0 && pens.b <= 15, `${pens.a}-${pens.b}`);
    if (pens.a > pens.b) aWins++; else bWins++;
  }
  check('penalties go both ways across seeds', aWins > 0 && bWins > 0, `aWins=${aWins} bWins=${bWins}`);
  // A full cup run with the match bot: ties resolve to the bracket or
  // the end screen, never a dead end.
  const g9 = createGame(4321);
  selectTeam(g9, 'hurricanes', 'thunder', 'bowl');
  startCup(g9);
  let tiesPlayed = 0;
  const dt = 1 / 30;
  for (let tie = 0; tie < 4; tie++) {
    const idx = g9.cup.ties[g9.cup.round].findIndex((t) => !t.played && t.a.id === g9.team.id);
    if (idx < 0) break;
    if (!playCupTie(g9, idx)) break;
    let lastShot = -99, t = 0, holdSince = 0;
    for (let step = 0; step < 30 * 130 && g9.screen !== 'end' && g9.screen !== 'cup-bracket'; step++) {
      t = step * dt;
      const m = g9.match;
      if (!m) break;
      if (g9.screen === 'halftime') { chooseFormation(g9, 'balanced'); continue; }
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
      stepMatch(g9, inp, dt);
    }
    tiesPlayed++;
    if (g9.screen === 'end') break;
    if (g9.screen !== 'cup-bracket') { check(`after cup tie ${tie + 1} we are back on the bracket`, false, `screen=${g9.screen}`); break; }
  }
  check('cup run played at least one tie', tiesPlayed >= 1, `tiesPlayed=${tiesPlayed}`);
  check('cup run ends on the end screen', g9.screen === 'end', `screen=${g9.screen}`);
  check('cup end screen names the cup', g9.end.mode === 'cup');
  check('cup end screen headline says champion or knocked out', /CHAMPIONS|KNOCKED OUT/.test(g9.end.headline), g9.end.headline);
  console.log(`  cup sim: played ${tiesPlayed} ties, ${g9.end.headline}, goals ${g9.cup.myGoals}`);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log('failures:'); failures.forEach((f) => console.log(' -', f)); }
process.exit(fail ? 1 : 0);
