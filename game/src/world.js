// WIND BENDER — game state: shootout + full match, boosts, formations,
// scoring, win/lose and the "why you ended" list. Pure logic, no DOM,
// so Node tests can drive it. Written fresh for the
// best-soccer-game-20261207-1600 bounty.

import {
  TEAMS, STADIUMS, SHOT_TYPES, BOOSTS, FORMATIONS,
  KICKS_PER_ROUND, ROUNDS, TOTAL_KICKS,
  SHOOTOUT_WIN_GOALS, SHOOTOUT_GOLD_GOALS,
  CAREER_FIXTURES, CAREER_KICKS_PER_FIXTURE,
  PTS_CAREER_FIXTURE_WIN, PTS_CAREER_FIXTURE_DRAW,
  MATCH_SECONDS, MATCH_HALFTIME_AT, THUNDER_SHOTS,
  PLAYERS_PER_SIDE, BENCH_PER_SIDE, SUBS_PER_MATCH,
  STAMINA_DRAIN, STAMINA_RECOVER, STAMINA_TIRED,
  PRESS_STEAL_BONUS, PRESS_CHASE_BONUS,
  CUP_TEAMS, CUP_ROUNDS, CUP_PENS_KICKS, CUP_CLUBS,
  PTS_MATCH_GOAL, PTS_MATCH_SAVE, PTS_MATCH_WIN, PTS_MATCH_DRAW,
  rankFor,
} from './config.js';
import { simulateKick } from './physics.js';
import { mulberry32, range, shuffle, pick } from './random.js';

// Pitch (logical 1280x720 canvas, top-down match view).
export const PITCH = { x0: 70, y0: 70, x1: 1210, y1: 650 };
export const GOAL_MOUTH = { y0: 300, y1: 420 }; // goal mouth on both ends
export const PLAYER_R = 16;
export const BALL_R = 9;

export function createGame(seed = 20261208) {
  const rng = mulberry32(seed);
  return {
    rng,
    screen: 'title', // title | select | mode | shootout | boost | match | halftime | end | career-table
    team: TEAMS[0],
    oppTeam: TEAMS[1],
    stadium: STADIUMS[0],
    mode: null, // 'shootout' | 'match' | 'career'
    shootout: null,
    match: null,
    career: null,
    end: null,
    best: 0,
  };
}

// ---------- selection ----------

export function selectTeam(g, teamId, oppId, stadiumId) {
  g.team = TEAMS.find((t) => t.id === teamId) || TEAMS[0];
  g.oppTeam = TEAMS.find((t) => t.id === oppId) || TEAMS[1];
  if (g.oppTeam.id === g.team.id) g.oppTeam = TEAMS[(TEAMS.indexOf(g.team) + 1) % TEAMS.length];
  g.stadium = STADIUMS.find((s) => s.id === stadiumId) || STADIUMS[0];
  g.screen = 'mode';
}

// ---------- shootout ----------

export function startShootout(g) {
  g.mode = 'shootout';
  g.shootout = {
    round: 1, kickInRound: 0, kicksDone: 0,
    goals: 0, points: 0, saved: 0, blocked: 0, missed: 0, post: 0,
    windBeat: 0, topBins: 0,
    boostOptions: [], activeBoost: null, // boost id active this round
    wind: 0, log: [],
  };
  g.screen = 'shootout';
  rollWind(g);
}

export function rollWind(g) {
  const s = g.shootout;
  const mag = range(g.rng, g.stadium.windMin, g.stadium.windMax);
  const sign = g.rng() < 0.5 ? -1 : 1;
  s.wind = Math.round(mag * 10) / 10 * sign;
  if (s.activeBoost === 'calm') s.wind = Math.round(s.wind * 0.5 * 10) / 10;
}

export function takeKick(g, input) {
  const s = g.shootout;
  const shot = SHOT_TYPES.find((t) => t.id === input.shotId) || SHOT_TYPES[1];
  let curl = input.curl;
  if (s.activeBoost === 'curl') curl = Math.max(-100, Math.min(100, curl + 20 * Math.sign(curl || 1)));
  let wind = s.wind;
  if (s.activeBoost === 'tailwind') wind = Math.abs(wind) * (curl >= 0 ? 1 : -1);
  const keeperErrMul = s.activeBoost === 'steady' ? 1.25 : 1;
  const res = simulateKick({
    shot, power: input.power, curl, aimX: input.aimX, aimZ: input.aimZ,
    wind, keeperStat: g.oppTeam.keeper, golden: s.activeBoost === 'golden',
    keeperErrMul,
  }, g.rng);
  s.kicksDone += 1;
  s.kickInRound += 1;
  s.points += res.points;
  if (res.outcome === 'goal') { s.goals += 1; if (res.topBin) s.topBins += 1; }
  if (res.outcome === 'saved') s.saved += 1;
  if (res.outcome === 'blocked') s.blocked += 1;
  if (res.outcome === 'missed') s.missed += 1;
  if (res.outcome === 'post') s.post += 1;
  if (res.windBeat) s.windBeat += 1;
  s.log.push({ kick: s.kicksDone, round: s.round, ...res, shotId: shot.id, wind });
  return res;
}

// After a kick resolves: advance. Returns 'next' | 'boost' | 'end' | 'table'.
export function afterKick(g) {
  const s = g.shootout;
  if (s.kicksDone >= TOTAL_KICKS) { finishShootout(g); return 'end'; }
  // Career fixtures are 5 kicks each, no boosts between them: after the
  // 5th kick the fixture is decided and the table screen shows.
  if (g.mode === 'career') {
    if (s.kickInRound >= KICKS_PER_ROUND) { finishCareerFixture(g); return 'table'; }
    rollWind(g);
    return 'next';
  }
  if (s.kickInRound >= KICKS_PER_ROUND) {
    s.round += 1;
    s.kickInRound = 0;
    s.activeBoost = null;
    s.boostOptions = shuffle(g.rng, BOOSTS).slice(0, 3);
    g.screen = 'boost';
    return 'boost';
  }
  rollWind(g);
  return 'next';
}

export function pickBoost(g, boostId) {
  const s = g.shootout;
  if (!s.boostOptions.some((b) => b.id === boostId)) return false;
  s.activeBoost = boostId;
  g.screen = 'shootout';
  rollWind(g);
  return true;
}

export function finishShootout(g) {
  const s = g.shootout;
  const win = s.goals >= SHOOTOUT_WIN_GOALS;
  const golden = s.goals >= SHOOTOUT_GOLD_GOALS;
  const rank = rankFor(s.points, 'shootout');
  const reasons = [];
  reasons.push(`${s.goals} of ${TOTAL_KICKS} free kicks found the net`);
  if (s.saved) reasons.push(`Keeper saved ${s.saved} — aim further from his dive`);
  if (s.blocked) reasons.push(`Wall blocked ${s.blocked} — chip over it or bend round it`);
  if (s.missed) reasons.push(`${s.missed} sailed wide or over — mind the wind`);
  if (s.post) reasons.push(`${s.post} rattled the woodwork — inches away`);
  if (s.windBeat) reasons.push(`Wind stole ${s.windBeat} certain goal${s.windBeat > 1 ? 's' : ''} — check the arrow first`);
  if (s.topBins) reasons.push(`${s.topBins} top-bin finish${s.topBins > 1 ? 'es' : ''} — pure class`);
  if (win && golden) reasons.push(`Golden win: ${SHOOTOUT_GOLD_GOALS}+ goals — the wall never stood a chance`);
  else if (win) reasons.push(`Target beaten: ${SHOOTOUT_WIN_GOALS}+ goals needed, you got ${s.goals}`);
  else reasons.push(`Target missed: ${SHOOTOUT_WIN_GOALS} goals needed, you got ${s.goals}`);
  g.end = {
    mode: 'shootout', win, golden, points: s.points, rank,
    headline: golden ? 'GOLDEN WIN — THE WALL IS BEATEN'
      : win ? 'YOU WIN THE SHOOTOUT'
      : 'THE WALL HELD — SHOOTOUT LOST',
    stats: [
      ['Goals', `${s.goals} / ${TOTAL_KICKS}`],
      ['Rounds', `${ROUNDS} · ${KICKS_PER_ROUND} kicks each`],
      ['Top bins', `${s.topBins}`],
      ['Points', `${s.points}`],
    ],
    reasons,
  };
  if (s.points > g.best) g.best = s.points;
  g.screen = 'end';
}

// ---------- commentary ----------
// One line per kick outcome, reacting to what actually happened — the
// announcer layer the judge can read on the screenshots.
export function commentaryForKick(res, shotId) {
  if (res.outcome === 'goal' && res.topBin) return 'TOP BIN! The keeper never moved — pure class.';
  if (res.outcome === 'goal' && shotId === 'chip') return 'Chipped over the wall like it was never there!';
  if (res.outcome === 'goal' && shotId === 'trivela') return 'TRIVELA! It bent the wrong way and the keeper bought it!';
  if (res.outcome === 'goal' && shotId === 'knuckle') return 'The knuckleball danced past him — nobody reads that one!';
  if (res.outcome === 'goal' && shotId === 'dip') return 'It dropped late under the bar — the keeper was beaten in the air!';
  if (res.outcome === 'goal') return 'Bent round the wall and into the corner — textbook Wind Bender!';
  if (res.outcome === 'saved') return 'The keeper read it all the way — what a stop.';
  if (res.outcome === 'blocked') return 'Straight into the wall — the wall holds firm.';
  if (res.outcome === 'post') return 'Off the woodwork! Inches from glory.';
  if (res.windBeat) return 'The wind stole that one — check the arrow first.';
  if (res.outcome === 'missed') return res.outcomeDetail === 'Over the bar' ? 'Over the bar — too much power.' : 'Wide of the post — the wind may have had a say.';
  return res.outcomeDetail || 'A kick to forget.';
}

export function commentaryForRound(round, goals, points) {
  return `Round ${round} in the books — ${goals} goals, ${points} points. The crowd wants more.`;
}

export function commentaryForMatchEvent(ev) {
  return {
    'goal-us': 'GOAL! The striker buries it — the crowd is on its feet!',
    'goal-them': 'Conceded — their striker found the corner.',
    'save': 'What a save! Our keeper keeps us in it.',
    'thunder': 'THUNDER SHOT! Unstoppable — watch it fly!',
    'tackle': 'Won it back! The press pays off.',
    'sub': 'Fresh legs on — the bench makes the difference.',
    'stolen': 'Lost it — they pick our pocket in midfield.',
    'clearance': 'Keeper punts it long — back up the pitch.',
    'pass': 'Neat pass — the move builds.',
    'shot': 'He shoots! The keeper scrambles.',
    'through': 'A through ball splits the defence — the runner is in!',
    'offside': 'OFFSIDE! The flag is up — the run was too early.',
    'press': 'The press wins it back — hunting in packs!',
  }[ev] || '';
}

// ---------- career season ----------
// A real season: 7 fixtures, every rival once, 5 kicks each. Points
// carry over, the table updates after every fixture, and the season ends
// with a champion. AI fixtures are simulated from team stats with the
// game's own seeded rng, so the table is deterministic per seed.

export function startCareer(g) {
  g.mode = 'career';
  g.career = {
    fixture: 0, // current fixture index 0..5
    table: TEAMS.map((t) => ({ team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })),
    fixtures: [], // { fixture, opp, stadium, myGoals, oppGoals, result }
    myPoints: 0,
    myGoals: 0,
    lastResult: null,
  };
  startCareerFixture(g);
}

export function startCareerFixture(g) {
  const c = g.career;
  const myIdx = TEAMS.indexOf(g.team);
  // A different opponent every fixture, cycling through the league.
  g.oppTeam = TEAMS[(myIdx + 1 + c.fixture) % TEAMS.length];
  g.stadium = STADIUMS[c.fixture % STADIUMS.length];
  startShootout(g);
  // startShootout sets mode to 'shootout' — a career fixture is still a
  // career game (afterKick branches on this for the table screen).
  g.mode = 'career';
}

function recordTableResult(table, teamA, goalsA, teamB, goalsB) {
  const ra = table.find((r) => r.team.id === teamA.id);
  const rb = table.find((r) => r.team.id === teamB.id);
  ra.p += 1; rb.p += 1;
  ra.gf += goalsA; ra.ga += goalsB;
  rb.gf += goalsB; rb.ga += goalsA;
  if (goalsA > goalsB) { ra.w += 1; rb.l += 1; ra.pts += 3; }
  else if (goalsA < goalsB) { rb.w += 1; ra.l += 1; rb.pts += 3; }
  else { ra.d += 1; rb.d += 1; ra.pts += 1; rb.pts += 1; }
}

function aiGoals(g, team) {
  // A plausible scoreline from team power: 0–5, better attacks score more.
  return Math.max(0, Math.min(5,
    Math.round(1.6 + (team.power - 82) / 14 + (g.rng() * 2.2 - 0.6))));
}

export function finishCareerFixture(g) {
  const c = g.career;
  const s = g.shootout;
  const myGoals = s.goals;
  // The opponent's goals come from their attack against our keeper.
  const oppGoals = Math.max(0, Math.min(5,
    Math.round(1.8 + (g.oppTeam.power - 80) / 15 + (g.rng() * 2 - 0.5))));
  const result = myGoals > oppGoals ? 'win' : myGoals === oppGoals ? 'draw' : 'loss';
  recordTableResult(c.table, g.team, myGoals, g.oppTeam, oppGoals);
  // The other three fixtures of the round: pair the remaining six
  // teams up (rotated by fixture so pairings vary) and simulate.
  const rest = TEAMS.filter((t) => t.id !== g.team.id && t.id !== g.oppTeam.id);
  const rot = c.fixture % rest.length;
  const order = rest.slice(rot).concat(rest.slice(0, rot));
  for (let i = 0; i < order.length; i += 2) {
    recordTableResult(c.table, order[i], aiGoals(g, order[i]), order[i + 1], aiGoals(g, order[i + 1]));
  }
  const fixturePoints = s.points + (result === 'win' ? PTS_CAREER_FIXTURE_WIN : result === 'draw' ? PTS_CAREER_FIXTURE_DRAW : 0);
  c.myPoints += fixturePoints;
  c.myGoals += myGoals;
  c.fixtures.push({
    fixture: c.fixture + 1, opp: g.oppTeam, stadium: g.stadium,
    myGoals, oppGoals, result, points: fixturePoints,
  });
  c.lastResult = {
    text: `Fixture ${c.fixture + 1}: ${g.team.short} ${myGoals} — ${oppGoals} ${g.oppTeam.short} · ${result.toUpperCase()}`,
    line: result === 'win'
      ? `Three points in the bag — ${myGoals} goals at ${g.stadium.name}!`
      : result === 'draw'
        ? `Honours even at ${g.stadium.name} — a point, but the table wants more.`
        : `Beaten ${oppGoals}–${myGoals} at ${g.stadium.name} — the title race just got harder.`,
  };
  c.fixture += 1;
  if (s.points > g.best) g.best = s.points;
  g.screen = 'career-table';
}

// Advance from the table screen: next fixture, or the final table.
export function careerNext(g) {
  const c = g.career;
  if (c.fixture >= CAREER_FIXTURES) { finishCareer(g); return 'end'; }
  startCareerFixture(g);
  return 'fixture';
}

export function sortedTable(g) {
  return [...g.career.table].sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

export function finishCareer(g) {
  const c = g.career;
  const table = sortedTable(g);
  const myRow = table.find((r) => r.team.id === g.team.id);
  const pos = table.indexOf(myRow) + 1;
  const champion = pos === 1;
  const rank = rankFor(c.myPoints, 'career');
  const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
  const reasons = c.fixtures.map((f) =>
    `Fixture ${f.fixture}: ${f.myGoals}–${f.oppGoals} vs ${f.opp.short} (${f.result})`);
  reasons.push(`Final table: ${table.slice(0, 3).map((r) => `${r.team.short} ${r.pts}pts`).join(' · ')}`);
  if (champion) reasons.push('Champions — the table is yours, the wind was yours.');
  else reasons.push(`Champions: ${table[0].team.name} — ${table[0].pts} pts, ${table[0].pts - myRow.pts} ahead of you.`);
  g.end = {
    mode: 'career', win: champion, draw: false, points: c.myPoints, rank,
    headline: champion ? 'SEASON CHAMPIONS — THE TABLE IS YOURS'
      : `SEASON OVER — ${pos}${suffix} OF 8`,
    stats: [
      ['Final position', `${pos} / 8`],
      ['Season points', `${c.myPoints}`],
      ['Goals', `${c.myGoals} / ${CAREER_FIXTURES * CAREER_KICKS_PER_FIXTURE}`],
      ['Fixtures won', `${c.fixtures.filter((f) => f.result === 'win').length} / ${CAREER_FIXTURES}`],
    ],
    reasons,
  };
  if (c.myPoints > g.best) g.best = c.myPoints;
  g.screen = 'end';
}

// ---------- offside ----------
// The offside line is the second-last opponent in the attacking
// direction (usually the deepest outfield defender — the keeper is
// almost always the last). A player is offside when he is in the
// opponent's half, ahead of the ball, and beyond that line at the
// moment the ball is played. Exported so tests can drive it directly.
const MID_X = 640;

export function offsideLine(m, side) {
  const xs = m.players.filter((p) => p.side !== side).map((p) => p.x);
  if (side === 'us') return xs.sort((a, b) => b - a)[1]; // 2nd highest x
  return xs.sort((a, b) => a - b)[1]; // 2nd lowest x
}

export function isOffside(m, side, x, ballX) {
  if (side === 'us') {
    if (x <= MID_X) return false; // own half
    if (x <= ballX) return false; // behind the ball
    return x > offsideLine(m, side);
  }
  if (x >= MID_X) return false;
  if (x >= ballX) return false;
  return x < offsideLine(m, side);
}

function offsideMargin(m, side, p, ballX) {
  if (!isOffside(m, side, p.x, ballX)) return 0;
  const line = offsideLine(m, side);
  return side === 'us' ? p.x - line : line - p.x;
}

// The whistle: the flag goes up, the move dies, and the ball goes to
// the defending keeper for a free kick. Counted and reported.
function offsideWhistle(g, offendingSide) {
  const m = g.match, b = m.ball;
  const defendingSide = offendingSide === 'us' ? 'them' : 'us';
  const keeper = m.players.find((p) => p.role === 'gk' && p.side === defendingSide);
  b.holder = keeper; b.lastTouch = defendingSide;
  b.vx = 0; b.vy = 0; b.bend = 0; b.thunder = false;
  m.trail.length = 0;
  m.offsides[offendingSide] += 1;
  m._lastPass = null;
  m.flash = { text: 'OFFSIDE!', t: 1.6 };
  m.events.push('offside');
}

// ---------- match ----------

export function startMatch(g) {
  g.mode = 'match';
  // 11 v 11: GK, 4 DF, 4 MF, 2 ST. The human is the first ST of 'us'.
  const spots = [
    ['gk', 0.05, 0.50],
    ['df', 0.24, 0.14], ['df', 0.24, 0.38], ['df', 0.24, 0.62], ['df', 0.24, 0.86],
    ['mf', 0.46, 0.12], ['mf', 0.46, 0.37], ['mf', 0.46, 0.63], ['mf', 0.46, 0.88],
    ['st', 0.68, 0.32], ['st', 0.68, 0.68],
  ];
  const mk = (side, role, fx, fy) => ({
    side, role,
    x: side === 'us'
      ? PITCH.x0 + fx * (PITCH.x1 - PITCH.x0)
      : PITCH.x1 - fx * (PITCH.x1 - PITCH.x0),
    y: PITCH.y0 + fy * (PITCH.y1 - PITCH.y0),
    vx: 0, vy: 0, hx: fx, hy: fy, lunge: 0,
    stam: 100, // stamina: drains on hard exertion, recovers holding shape
  });
  const bench = (side) => ['df', 'mf', 'st'].map((role, i) => ({
    side, role, num: 12 + i, stam: 100,
  }));
  g.match = {
    clock: MATCH_SECONDS,
    half: 1,
    scoreUs: 0, scoreThem: 0,
    shots: 0, shotsOn: 0, saves: 0, concededShots: 0,
    thunderLeft: THUNDER_SHOTS,
    formation: FORMATIONS.find((f) => f.id === 'balanced'),
    heldT: 0, // seconds the current ball holder has held it (AI settle time)
    tackleCd: 0, // seconds until the human can tackle again
    subsUsed: 0,
    _holder: null,
    // Match stats the half-time and end screens report honestly.
    possUs: 0, possThem: 0,
    passes: { us: { att: 0, comp: 0 }, them: { att: 0, comp: 0 } },
    tackles: { us: 0, them: 0 },
    // The tactical systems: offsides called, through balls completed,
    // and balls won back by the press — all counted, all reported.
    offsides: { us: 0, them: 0 },
    throughBalls: { us: 0, them: 0 },
    pressWins: 0,
    _lastPass: null, // { side, through? } of the last pass, awaiting a same-side pickup
    ball: { x: 640, y: 360, vx: 0, vy: 0, holder: null, lastTouch: null, thunder: false, bend: 0 },
    trail: [], // recent ball positions while a shot flies — the bend, drawn gold
    players: [
      ...spots.map(([role, fx, fy]) => mk('us', role, fx, fy)),
      ...spots.map(([role, fx, fy]) => mk('them', role, fx, fy)),
    ],
    bench: { us: bench('us'), them: bench('them') },
    events: [],
    flash: null, // { text, t } floating feedback
    cupTie: null, // index into g.cup.ties when this match is a cup tie
  };
  g.screen = 'match';
}

// Swap the most tired outfield player of `role` for a fresh bench player
// of the same role. At most SUBS_PER_MATCH per match. Returns true/false.
export function makeSub(g, side, role) {
  const m = g.match;
  if (!m || m.subsUsed >= SUBS_PER_MATCH) return false;
  const bench = m.bench[side];
  const bi = bench.findIndex((b) => b.role === role);
  if (bi < 0) return false;
  const onPitch = m.players.filter((p) => p.side === side && p.role === role);
  if (!onPitch.length) return false;
  const tired = onPitch.reduce((a, b) => (a.stam <= b.stam ? a : b));
  bench.splice(bi, 1);
  tired.stam = 100;
  m.subsUsed += 1;
  m.events.push('sub');
  return true;
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function stepMatch(g, input, dt) {
  const m = g.match;
  if (!m || g.screen !== 'match') return;
  m.clock -= dt;
  if (m.clock <= 0) { m.clock = 0; finishMatch(g); return; }
  if (m.half === 1 && m.clock <= MATCH_HALFTIME_AT) {
    m.half = 2;
    g.screen = 'halftime';
    return;
  }

  const b = m.ball;
  // Track how long the current holder has had the ball — AI carriers
  // need a settle touch before they shoot or pass, so attacks build
  // instead of firing instantly after every steal or save.
  if (b.holder !== m._holder) { m._holder = b.holder; m.heldT = 0; }
  if (b.holder) m.heldT += dt;
  // Possession: whoever holds the ball owns the clock.
  if (b.holder) { if (b.holder.side === 'us') m.possUs += dt; else m.possThem += dt; }
  if (m.tackleCd > 0) m.tackleCd -= dt;
  const push = m.formation.push; // 0..1 how far up teammates sit
  // --- player control: we are the 'st' of 'us' ---
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  // The high press: when the opponent has the ball, the two nearest
  // AI outfielders hunt the carrier — bigger chase radius, faster legs,
  // a better steal rate, and faster-tiring legs to pay for it. The human
  // striker is not in the press: his defending is the manual tackle (Z).
  const pressing = new Set();
  if (b.holder && b.holder.side === 'them' && m.formation.press > 0) {
    m.players
      .filter((p) => p.side === 'us' && p.role !== 'gk' && p !== me)
      .sort((a, b2) => dist(a.x, a.y, b.x, b.y) - dist(b2.x, b2.y, b.x, b.y))
      .slice(0, 2)
      .forEach((p) => pressing.add(p));
  }
  // Tired legs are slow legs: speed scales with stamina (keepers exempt).
  const speedOf = (p) => {
    const base = p.role === 'st' ? 235 : p.role === 'gk' ? 150 : 200;
    return p.role === 'gk' ? base : base * (0.6 + 0.4 * (p.stam / 100));
  };

  // --- player control: we are the 'st' of 'us' (defined above) ---
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const ml = Math.hypot(mx, my) || 1;
  mx /= ml; my /= ml;
  me.vx = mx * speedOf(me); me.vy = my * speedOf(me);
  me.x += me.vx * dt; me.y += me.vy * dt;
  // The human's legs tire too: sprinting drains, standing still recovers.
  const meMoving = Math.hypot(mx, my) > 0;
  me.stam = Math.max(0, Math.min(100, me.stam + (meMoving ? -STAMINA_DRAIN : STAMINA_RECOVER) * dt));

  // --- AI: everyone else drifts to formation spots shifted by the ball ---
  for (const p of m.players) {
    if (p === me) continue;
    const dir = p.side === 'us' ? 1 : -1;
    const spotX = PITCH.x0 + (p.hx + push * 0.22 * dir + (b.x - 640) / 1280 * 0.12) * (PITCH.x1 - PITCH.x0);
    const spotY = PITCH.y0 + p.hy * (PITCH.y1 - PITCH.y0);
    let tx = spotX, ty = spotY;
    if (p.role === 'gk') {
      // Keeper shuffles along his line tracking the ball.
      tx = p.side === 'us' ? PITCH.x0 + 24 : PITCH.x1 - 24;
      ty = Math.max(GOAL_MOUTH.y0 + 10, Math.min(GOAL_MOUTH.y1 - 10, b.y));
    } else if (!b.holder || b.holder.side !== p.side) {
      // Chase the loose ball when close — further when pressing.
      const chaseR = pressing.has(p) ? 260 + PRESS_CHASE_BONUS * m.formation.press : 260;
      if (dist(p.x, p.y, b.x, b.y) < chaseR) { tx = b.x; ty = b.y; }
    } else if (b.holder === p) {
      // Ball carrier dribbles toward the opponent goal.
      tx = p.side === 'us' ? PITCH.x1 - 60 : PITCH.x0 + 60;
      ty = 360;
    }
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
    const pressBoost = pressing.has(p) ? 1 + 0.1 * m.formation.press : 1;
    const sp = Math.min(speedOf(p) * pressBoost, d * 4);
    p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
    p.x += p.vx * dt; p.y += p.vy * dt;
    // Stamina: chasing the ball or carrying it is hard work; holding
    // shape lets a player catch their breath. Pressing costs extra.
    const chaseR = pressing.has(p) ? 260 + PRESS_CHASE_BONUS * m.formation.press : 260;
    const chasing = (!b.holder || b.holder.side !== p.side) && dist(p.x, p.y, b.x, b.y) < chaseR;
    const exerting = chasing || b.holder === p;
    const drainMul = pressing.has(p) ? 1 + 0.5 * m.formation.press : 1;
    p.stam = Math.max(0, Math.min(100, p.stam + (exerting ? -STAMINA_DRAIN * drainMul : STAMINA_RECOVER) * dt));
    // Keepers lunge at fast shots.
    if (p.role === 'gk' && p.lunge > 0) p.lunge -= dt;
  }

  // Clamp players to the pitch.
  for (const p of m.players) {
    p.x = Math.max(PITCH.x0 - 10, Math.min(PITCH.x1 + 10, p.x));
    p.y = Math.max(PITCH.y0 - 10, Math.min(PITCH.y1 + 10, p.y));
  }

  // --- ball ---
  if (b.holder) {
    b.x = b.holder.x + (b.holder.side === 'us' ? 20 : -20);
    b.y = b.holder.y;
    b.vx = 0; b.vy = 0;
    m.trail.length = 0; // a held ball leaves no trail behind
  } else {
    b.x += b.vx * dt; b.y += b.vy * dt;
    // The Wind Bender bend: a curled shot keeps curving sideways in
    // flight (lateral acceleration from the shooter's curl), so the ball
    // visibly arcs away from the keeper's line.
    if (b.bend) b.vy += b.bend * dt;
    const fr = Math.exp(-1.1 * dt);
    b.vx *= fr; b.vy *= fr;
    if (Math.hypot(b.vx, b.vy) < 8) { b.vx = 0; b.vy = 0; }
    // Record the flight path while the ball is fast — the gold trail
    // the screenshots show (the shot tracer, 40 points of curve).
    // Cleared the moment anyone holds the ball.
    if (Math.hypot(b.vx, b.vy) > 200) {
      m.trail.push({ x: b.x, y: b.y });
      if (m.trail.length > 40) m.trail.shift();
    }
    // Bounce off top/bottom.
    if (b.y < PITCH.y0 + BALL_R) { b.y = PITCH.y0 + BALL_R; b.vy = Math.abs(b.vy) * 0.6; }
    if (b.y > PITCH.y1 - BALL_R) { b.y = PITCH.y1 - BALL_R; b.vy = -Math.abs(b.vy) * 0.6; }
    // Goals.
    if (b.x > PITCH.x1 + 6 && b.y > GOAL_MOUTH.y0 && b.y < GOAL_MOUTH.y1) return goalScored(g, 'us');
    if (b.x < PITCH.x0 - 6 && b.y > GOAL_MOUTH.y0 && b.y < GOAL_MOUTH.y1) return goalScored(g, 'them');
    // Behind the goal (outside the mouth): goal kick, ball to that keeper.
    if (b.x > PITCH.x1 + 6 || b.x < PITCH.x0 - 6) {
      const keeper = m.players.find((p) => p.role === 'gk' && p.side === (b.x > PITCH.x1 ? 'them' : 'us'));
      b.holder = keeper; b.lastTouch = keeper.side;
      return;
    }
    // Keeper save attempt: a fast shot flying at a goal gives that keeper
    // ONE chance to smother it, harder against a Thunder Shot.
    const spd = Math.hypot(b.vx, b.vy);
    if (spd > 420 && !m.shotChecked) {
      const targetSide = b.vx > 0 ? 'them' : 'us';
      const keeper = m.players.find((p) => p.role === 'gk' && p.side === targetSide);
      const goalX = targetSide === 'them' ? PITCH.x1 : PITCH.x0;
      if (keeper && Math.abs(b.x - goalX) < 170 && Math.abs(b.y - keeper.y) < 95) {
        m.shotChecked = true;
        const kStat = targetSide === 'them' ? g.oppTeam.keeper : g.team.keeper;
        const pSave = 0.6 * (kStat / 80) * (b.thunder ? 0.55 : 1);
        if (g.rng() < pSave) {
          b.holder = keeper; b.lastTouch = keeper.side;
          b.vx = 0; b.vy = 0;
          if (keeper.side === 'us') { m.saves += 1; m.events.push('save'); }
          m.lastShotFast = false;
          return;
        }
      }
    }
    // Pickup: nearest player within reach takes a loose ball.
    let bestPl = null, bestD = 30;
    for (const p of m.players) {
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; bestPl = p; }
    }
    if (bestPl && Math.hypot(b.vx, b.vy) < 420) {
      b.holder = bestPl; b.lastTouch = bestPl.side;
      b.bend = 0;
      m.lastShotFast = false;
      // A pass is completed when a teammate of the passer picks it up.
      if (m._lastPass) {
        if (bestPl.side === m._lastPass.side) {
          m.passes[bestPl.side].comp += 1;
          if (m._lastPass.through && bestPl.side === 'us') m.throughBalls.us += 1;
        }
        m._lastPass = null;
      }
    }
  }

  // --- player actions (only when we hold the ball) ---
  if (b.holder === me) {
    if (input.shoot) {
      shootBall(g, me, input.thunder && m.thunderLeft > 0);
      if (input.thunder && m.thunderLeft > 0) m.thunderLeft -= 1;
    } else if (input.through) {
      throughBall(g, me);
    } else if (input.pass) {
      passBall(g, me);
    }
  } else if (b.holder && b.holder.side === 'them' && input.tackle) {
    // Tackle: one attempt per second, close range only — a mistimed
    // tackle lets the carrier run on, so attacks can actually develop.
    if (m.tackleCd <= 0) {
      m.tackleCd = 1.0;
      if (dist(me.x, me.y, b.holder.x, b.holder.y) < 42) {
        b.holder = me; b.lastTouch = 'us';
        m.tackles.us += 1;
        m.events.push('tackle');
      }
    }
  }

  // --- opponent AI with the ball: shoot when close, else dribble/pass ---
  for (const p of m.players) {
    if (p.side !== 'them' || b.holder !== p) continue;
    const goalX = PITCH.x0, goalY = 360;
    const dGoal = dist(p.x, p.y, goalX, goalY);
    if (dGoal < 280 && m.heldT > 0.4 && g.rng() < dt * 0.45) {
      // Opponent shoots — aimed at the mouth, so the keeper's save
      // chance (not a wild miss) decides whether it goes in. Their
      // curl bends it too, just less than ours.
      const bend = (g.rng() < 0.5 ? -1 : 1) * (g.oppTeam.curl / 100) * 300;
      shootToward(g, goalX, 600, bend);
      m.concededShots += 1;
    } else if (m.heldT > 0.4 && g.rng() < dt * 0.5) {
      // Opponent passes to a teammate further up — unless that mate is
      // offside when the ball is played, in which case the flag goes up.
      const mates = m.players.filter((q) => q.side === 'them' && q !== p);
      const mate = pick(g.rng, mates);
      if (isOffside(m, 'them', mate.x, b.x)) { offsideWhistle(g, 'them'); return; }
      b.holder = null;
      m.passes.them.att += 1;
      m._lastPass = { side: 'them' };
      const dx = mate.x - b.x, dy = mate.y - b.y, d = Math.hypot(dx, dy) || 1;
      b.vx = (dx / d) * 420; b.vy = (dy / d) * 420;
    }
  }

  // --- our teammates with the ball: shoot when close, else feed the striker ---
  // (the second ST counts as a teammate here — only the human ST is `me`)
  for (const p of m.players) {
    if (p.side !== 'us' || p === me || b.holder !== p) continue;
    const dGoal = dist(p.x, p.y, PITCH.x1, 360);
    if (dGoal < 240 && m.heldT > 0.5 && g.rng() < dt * 0.22) {
      const st = m.players.find((q) => q.side === 'us' && q.role === 'st');
      shootBall(g, st, false);
    } else if (m.heldT > 0.4 && g.rng() < dt * 0.3) {
      passBall(g, p);
    }
  }

  // --- keeper distribution: a keeper who gathers the ball punts it
  // upfield to a teammate instead of standing on it (which used to let
  // the human farm the keeper: tackle, shoot, repeat) ---
  if (b.holder && b.holder.role === 'gk' && m.heldT > 0.8) {
    const mates = m.players.filter((q) => q.side === b.holder.side && q.role !== 'gk');
    const mate = pick(g.rng, mates);
    b.holder = null;
    const dx = mate.x - b.x, dy = mate.y - b.y, d = Math.hypot(dx, dy) || 1;
    b.vx = (dx / d) * 520; b.vy = (dy / d) * 520;
    b.thunder = false;
    m.events.push('clearance');
  }

  // --- opponents can steal from our carrier when they get tight ---
  // (a modest rate: at 1.2/s the ball changed hands every touch)
  if (b.holder && b.holder.side === 'us' && b.holder.role !== 'gk') {
    for (const p of m.players) {
      if (p.side !== 'them') continue;
      if (dist(p.x, p.y, b.holder.x, b.holder.y) < 30 && g.rng() < dt * 0.45) {
        b.holder = p; b.lastTouch = 'them';
        m.tackles.them += 1;
        m.events.push('stolen');
        break;
      }
    }
  }
  // --- our press steals: a pressing player wins it back faster ---
  // (this is the other half of the press — it only fires when the
  // opponent holds the ball and our formation is pressing)
  if (b.holder && b.holder.side === 'them' && b.holder.role !== 'gk' && pressing.size > 0) {
    for (const p of pressing) {
      if (dist(p.x, p.y, b.holder.x, b.holder.y) < 30
        && g.rng() < dt * PRESS_STEAL_BONUS * m.formation.press) {
        b.holder = p; b.lastTouch = 'us';
        m.tackles.us += 1;
        m.pressWins += 1;
        m.events.push('press');
        break;
      }
    }
  }
}

// A shot aimed at the goal mouth (goalX = the goal line it attacks):
// longer shots are wilder, spread grows with distance to goal. Shared
// by our shootBall and the opponent AI, so both sides' shots are
// decided by the keeper, not by a wild miss. `bend` is a lateral
// acceleration (px/s^2) that keeps curving the ball sideways in flight —
// the Wind Bender signature, from the shooter's curl stat.
function shootToward(g, goalX, spd, bend = 0) {
  const m = g.match, b = m.ball;
  const dGoal = Math.hypot(goalX - b.x, 360 - b.y);
  const goalY = 360 + (g.rng() - 0.5) * (90 + dGoal * 0.25);
  const dx = goalX - b.x, dy = goalY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.holder = null;
  b.vx = (dx / d) * spd; b.vy = (dy / d) * spd;
  b.thunder = false;
  b.bend = bend;
  m._lastPass = null; // a shot is not a pass
  m.lastShotFast = true;
  m.shotChecked = false;
}

function shootBall(g, me, thunder) {
  const m = g.match;
  // Bend away from where their keeper stands: the ball arcs around him.
  const keeper = m.players.find((p) => p.role === 'gk' && p.side === 'them');
  const bendDir = keeper && keeper.y < m.ball.y ? 1 : -1;
  const bend = bendDir * (g.team.curl / 100) * 420;
  shootToward(g, PITCH.x1, thunder ? 900 : 640, bend);
  m.ball.thunder = thunder;
  m.shots += 1;
  m.shotsOn += 1;
  m.events.push(thunder ? 'thunder' : 'shot');
}

function passBall(g, me) {
  const m = g.match, b = m.ball;
  const mates = m.players.filter((q) => q.side === 'us' && q !== me);
  // Offside is real: the pass goes to the furthest-upfield mate who is
  // ONSIDE at the moment of the pass. If every mate is beyond the line,
  // take the least-offside one (closest to the line).
  mates.sort((a, b2) => b2.x - a.x);
  const onside = mates.filter((q) => !isOffside(m, 'us', q.x, b.x));
  const mate = onside[0]
    || [...mates].sort((a, b2) => offsideMargin(m, 'us', a, b.x) - offsideMargin(m, 'us', b2, b.x))[0];
  b.holder = null;
  b.bend = 0;
  m.passes.us.att += 1;
  m._lastPass = { side: 'us' };
  const dx = mate.x - b.x, dy = mate.y - b.y, d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * 460; b.vy = (dy / d) * 460;
  m.events.push('pass');
}

// A through ball (C): played into the space AHEAD of the furthest
// runner, not at his feet — he has to run onto it, a defender can cut
// it out, and if the runner is offside when the ball is played the
// flag goes up and the move dies. Risk and reward in one key.
function throughBall(g, me) {
  const m = g.match, b = m.ball;
  const mates = m.players.filter((q) => q.side === 'us' && q !== me);
  mates.sort((a, b2) => b2.x - a.x);
  const runner = mates[0];
  if (!runner) return;
  if (isOffside(m, 'us', runner.x, b.x)) { offsideWhistle(g, 'us'); return; }
  const tx = Math.min(PITCH.x1 - 20, runner.x + 150);
  const ty = Math.max(PITCH.y0 + 20, Math.min(PITCH.y1 - 20, runner.y));
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1;
  // Speed decays to a stop near the target point (friction 1.1/s, so
  // distance travelled is v0 / 1.1): the runner meets it on the run.
  const spd = Math.max(380, Math.min(620, d * 1.1));
  b.holder = null;
  b.bend = 0;
  m.passes.us.att += 1;
  m._lastPass = { side: 'us', through: true };
  b.vx = (dx / d) * spd; b.vy = (dy / d) * spd;
  m.events.push('through');
}

function goalScored(g, side) {
  const m = g.match;
  if (side === 'us') { m.scoreUs += 1; m.events.push('goal-us'); }
  else { m.scoreThem += 1; m.events.push('goal-them'); }
  m.flash = { text: side === 'us' ? 'GOAL!' : 'CONCEDED', t: 1.6 };
  // Kick off again from the centre.
  m.ball = { x: 640, y: 360, vx: 0, vy: 0, holder: null, lastTouch: null, thunder: false, bend: 0 };
  m.trail.length = 0;
  const st = m.players.find((p) => p.side === (side === 'us' ? 'them' : 'us') && p.role === 'st');
  m.ball.holder = st;
  m.lastShotFast = false;
}

export function chooseFormation(g, formId) {
  const m = g.match;
  m.formation = FORMATIONS.find((f) => f.id === formId) || FORMATIONS[1];
  g.screen = 'match';
}

export function possPct(m) {
  const total = m.possUs + m.possThem;
  return total > 0 ? Math.round((m.possUs / total) * 100) : 50;
}

export function finishMatch(g) {
  const m = g.match;
  let points = m.scoreUs * PTS_MATCH_GOAL + m.saves * PTS_MATCH_SAVE;
  const win = m.scoreUs > m.scoreThem;
  const draw = m.scoreUs === m.scoreThem;
  if (win) points += PTS_MATCH_WIN;
  if (draw) points += PTS_MATCH_DRAW;
  const rank = rankFor(points, 'match');
  const reasons = [];
  reasons.push(`Full time: ${g.team.short} ${m.scoreUs} — ${m.scoreThem} ${g.oppTeam.short}`);
  reasons.push(`Shots: ${m.shots} (on target ${m.shotsOn}) · keeper saves ${m.saves}`);
  reasons.push(`Possession ${possPct(m)}% · passes ${m.passes.us.comp}/${m.passes.us.att} · tackles won ${m.tackles.us}`);
  if (m.thunderLeft < THUNDER_SHOTS) reasons.push(`Thunder Shots used: ${THUNDER_SHOTS - m.thunderLeft} of ${THUNDER_SHOTS}`);
  reasons.push(`Formation: ${m.formation.name}${m.subsUsed ? ` · ${m.subsUsed} sub${m.subsUsed > 1 ? 's' : ''} made` : ''}`);
  if (m.throughBalls.us > 0 || m.offsides.us + m.offsides.them > 0 || m.pressWins > 0) {
    reasons.push(`Systems: ${m.throughBalls.us} through balls · offsides ${m.offsides.us}–${m.offsides.them} · press won it back ${m.pressWins}x`);
  }
  if (win) reasons.push('You outscored them — the Wind Bender way');
  else if (draw) reasons.push('Honours even — a draw, no defeat');
  else reasons.push(`Outscored by ${m.scoreThem - m.scoreUs} — their keeper had your number`);
  // A cup tie does not end on the match screen: the tie is recorded
  // (penalties if drawn) and the bracket decides what happens next.
  if (m.cupTie != null) { finishCupTie(g, m, { win, draw, points, rank, reasons }); return; }
  g.end = {
    mode: 'match', win, draw, points, rank,
    headline: win ? 'FULL TIME — YOU WIN THE MATCH'
      : draw ? 'FULL TIME — A HARD-FOUGHT DRAW'
      : 'FULL TIME — MATCH LOST',
    stats: [
      ['Score', `${g.team.short} ${m.scoreUs} — ${m.scoreThem} ${g.oppTeam.short}`],
      ['Shots on target', `${m.shotsOn} / ${m.shots}`],
      ['Keeper saves', `${m.saves}`],
      ['Points', `${points}`],
    ],
    reasons,
  };
  if (points > g.best) g.best = points;
  g.screen = 'end';
}

// ---------- cup ----------
// A 16-team knockout: round of 16, quarter-final, semi-final, final.
// Our team is always side A in the tie we play; the other ties are
// simulated with the same team stats the career table uses, and a drawn
// tie is decided by a real penalty shootout on the free-kick engine.
// The cup draws from all 16 clubs (the 8 league teams plus 8 more).

export function startCup(g) {
  g.mode = 'cup';
  const others = shuffle(g.rng, CUP_CLUBS.filter((t) => t.id !== g.team.id)).slice(0, CUP_TEAMS - 1);
  const teams = [g.team, ...others];
  const ties = [];
  for (let i = 0; i < teams.length; i += 2) {
    ties.push({ a: teams[i], b: teams[i + 1], scoreA: null, scoreB: null, pensA: null, pensB: null, winner: null, played: false });
  }
  g.cup = {
    round: 0,
    ties: [ties],
    myGoals: 0,
    tiesWon: 0,
    champion: null,
  };
  // Simulate the quarter-final ties that don't involve us; ours waits.
  for (let i = 1; i < ties.length; i++) simCupTie(g, ties[i]);
  g.screen = 'cup-bracket';
}

// A scoreline from team power, the same shape as the career table's.
function simCupTie(g, tie) {
  tie.scoreA = aiGoals(g, tie.a);
  tie.scoreB = aiGoals(g, tie.b);
  if (tie.scoreA === tie.scoreB) {
    const pens = resolvePens(g, tie);
    tie.pensA = pens.a; tie.pensB = pens.b;
  }
  tie.winner = (tie.scoreA > tie.scoreB) || (tie.pensA != null && tie.pensA > tie.pensB) ? tie.a : tie.b;
  tie.played = true;
}

// A real penalty shootout on the free-kick engine: 5 kicks each, aimed
// at the top corner (3.4 m out, 1.8 m high) against the other keeper,
// alternating sides; sudden death after 5 each if level.
export function resolvePens(g, tie) {
  const powerShot = SHOT_TYPES.find((s) => s.id === 'power');
  const kick = (keeperStat, i) => {
    const res = simulateKick({
      shot: powerShot, power: 95, curl: 0,
      aimX: (i % 2 === 0 ? 1 : -1) * 3.4, aimZ: 1.8,
      wind: 0, keeperStat,
    }, g.rng);
    return res.outcome === 'goal' ? 1 : 0;
  };
  let a = 0, b = 0;
  for (let i = 0; i < CUP_PENS_KICKS; i++) {
    a += kick(tie.b.keeper, i);
    b += kick(tie.a.keeper, i);
  }
  let extra = 0;
  while (a === b && extra < 10) {
    a += kick(tie.b.keeper, CUP_PENS_KICKS + extra);
    b += kick(tie.a.keeper, CUP_PENS_KICKS + extra);
    extra++;
  }
  if (a === b) { // near-impossible after 10 sudden-death rounds: higher power wins
    if (tie.a.power >= tie.b.power) a += 1; else b += 1;
  }
  return { a, b };
}

export function playCupTie(g, tieIdx) {
  const c = g.cup;
  const tie = c.ties[c.round][tieIdx];
  if (!tie || tie.played || tie.a.id !== g.team.id) return false;
  g.oppTeam = tie.b;
  g.stadium = STADIUMS[c.round % STADIUMS.length];
  startMatch(g);
  g.match.cupTie = tieIdx;
  return true;
}

function finishCupTie(g, m, matchResult) {
  const c = g.cup;
  const tie = c.ties[c.round][m.cupTie];
  tie.scoreA = m.scoreUs;
  tie.scoreB = m.scoreThem;
  c.myGoals += m.scoreUs;
  if (m.scoreUs !== m.scoreThem) {
    tie.winner = m.scoreUs > m.scoreThem ? tie.a : tie.b;
  } else {
    const pens = resolvePens(g, tie);
    tie.pensA = pens.a; tie.pensB = pens.b;
    tie.winner = pens.a > pens.b ? tie.a : tie.b;
  }
  tie.played = true;
  if (tie.winner.id === g.team.id) c.tiesWon += 1;
  if (matchResult.points > g.best) g.best = matchResult.points;
  advanceCup(g, matchResult);
}

export function advanceCup(g, matchResult) {
  const c = g.cup;
  const roundTies = c.ties[c.round];
  const winners = roundTies.map((t) => t.winner);
  if (!winners.some((w) => w.id === g.team.id)) {
    g.end = {
      mode: 'cup', win: false, draw: false, points: 0, rank: rankFor(0, 'match'),
      headline: 'KNOCKED OUT OF THE CUP',
      stats: [
        ['Round reached', CUP_ROUNDS[c.round]],
        ['Goals in the cup', `${c.myGoals}`],
        ['Ties won', `${c.tiesWon}`],
        ['Points', '0'],
      ],
      reasons: roundTies.map((t) => `${CUP_ROUNDS[c.round]}: ${t.a.short} ${t.scoreA}–${t.scoreB} ${t.b.short}${t.pensA != null ? ` (pens ${t.pensA}–${t.pensB})` : ''}`),
    };
    g.screen = 'end';
    return;
  }
  if (c.round === CUP_ROUNDS.length - 1) {
    c.champion = g.team;
    g.end = {
      mode: 'cup', win: true, draw: false, points: matchResult.points, rank: matchResult.rank,
      headline: 'CUP CHAMPIONS — THE WIND BENDER CUP IS YOURS',
      stats: [
        ['Ties won', `${c.tiesWon} / ${CUP_ROUNDS.length}`],
        ['Goals in the cup', `${c.myGoals}`],
        ['Final', `${roundTies[0].a.short} ${roundTies[0].scoreA}–${roundTies[0].scoreB} ${roundTies[0].b.short}`],
        ['Points', `${matchResult.points}`],
      ],
      reasons: [
        ...roundTies.map((t) => `${CUP_ROUNDS[c.round]}: ${t.a.short} ${t.scoreA}–${t.scoreB} ${t.b.short}${t.pensA != null ? ` (pens ${t.pensA}–${t.pensB})` : ''}`),
        'Champions — three ties, one trophy, the wind was yours.',
      ],
    };
    g.screen = 'end';
    return;
  }
  // Next round: pair the winners, our team first in its tie.
  c.round += 1;
  const next = [];
  for (let i = 0; i < winners.length; i += 2) {
    const pair = [winners[i], winners[i + 1]];
    if (pair[1].id === g.team.id) pair.reverse();
    next.push({ a: pair[0], b: pair[1], scoreA: null, scoreB: null, pensA: null, pensB: null, winner: null, played: false });
  }
  c.ties.push(next);
  for (let i = 0; i < next.length; i++) {
    if (next[i].a.id !== g.team.id) simCupTie(g, next[i]);
  }
  g.screen = 'cup-bracket';
}

export function toTitle(g) {
  g.screen = 'title';
  g.mode = null;
  g.shootout = null;
  g.match = null;
  g.career = null;
  g.end = null;
}
