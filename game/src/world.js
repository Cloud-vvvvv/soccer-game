// WIND BENDER — game state: shootout + full match, boosts, formations,
// scoring, win/lose and the "why you ended" list. Pure logic, no DOM,
// so Node tests can drive it. Written fresh for the
// best-soccer-game-20261207-1600 bounty.

import {
  TEAMS, STADIUMS, SHOT_TYPES, BOOSTS, FORMATIONS,
  KICKS_PER_ROUND, ROUNDS, TOTAL_KICKS,
  SHOOTOUT_WIN_GOALS, SHOOTOUT_GOLD_GOALS,
  MATCH_SECONDS, MATCH_HALFTIME_AT, THUNDER_SHOTS,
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
    screen: 'title', // title | select | mode | shootout | boost | match | halftime | end
    team: TEAMS[0],
    oppTeam: TEAMS[1],
    stadium: STADIUMS[0],
    mode: null, // 'shootout' | 'match'
    shootout: null,
    match: null,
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

// After a kick resolves: advance. Returns 'next' | 'boost' | 'end'.
export function afterKick(g) {
  const s = g.shootout;
  if (s.kicksDone >= TOTAL_KICKS) { finishShootout(g); return 'end'; }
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
  if (win && golden) reasons.push('Golden win: 18+ goals — the wall never stood a chance');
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

// ---------- match ----------

export function startMatch(g) {
  g.mode = 'match';
  const mk = (side, role, fx, fy) => ({
    side, role,
    x: side === 'us'
      ? PITCH.x0 + fx * (PITCH.x1 - PITCH.x0)
      : PITCH.x1 - fx * (PITCH.x1 - PITCH.x0),
    y: PITCH.y0 + fy * (PITCH.y1 - PITCH.y0),
    vx: 0, vy: 0, hx: fx, hy: fy, lunge: 0,
  });
  g.match = {
    clock: MATCH_SECONDS,
    half: 1,
    scoreUs: 0, scoreThem: 0,
    shots: 0, shotsOn: 0, saves: 0, concededShots: 0,
    thunderLeft: THUNDER_SHOTS,
    formation: FORMATIONS[1],
    heldT: 0, // seconds the current ball holder has held it (AI settle time)
    tackleCd: 0, // seconds until the human can tackle again
    _holder: null,
    ball: { x: 640, y: 360, vx: 0, vy: 0, holder: null, lastTouch: null, thunder: false },
    players: [
      mk('us', 'gk', 0.05, 0.5), mk('us', 'df', 0.28, 0.22), mk('us', 'df', 0.28, 0.78),
      mk('us', 'mf', 0.5, 0.5), mk('us', 'st', 0.68, 0.5),
      mk('them', 'gk', 0.05, 0.5), mk('them', 'df', 0.28, 0.22), mk('them', 'df', 0.28, 0.78),
      mk('them', 'mf', 0.5, 0.5), mk('them', 'st', 0.68, 0.5),
    ],
    events: [],
    flash: null, // { text, t } floating feedback
  };
  g.screen = 'match';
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
  if (m.tackleCd > 0) m.tackleCd -= dt;
  const push = m.formation.push; // 0..1 how far up teammates sit
  const speedOf = (p) => (p.role === 'st' ? 235 : p.role === 'gk' ? 150 : 200);

  // --- player control: we are the 'st' of 'us' ---
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const ml = Math.hypot(mx, my) || 1;
  mx /= ml; my /= ml;
  me.vx = mx * speedOf(me); me.vy = my * speedOf(me);
  me.x += me.vx * dt; me.y += me.vy * dt;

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
      // Chase the loose ball when close.
      if (dist(p.x, p.y, b.x, b.y) < 260) { tx = b.x; ty = b.y; }
    } else if (b.holder === p) {
      // Ball carrier dribbles toward the opponent goal.
      tx = p.side === 'us' ? PITCH.x1 - 60 : PITCH.x0 + 60;
      ty = 360;
    }
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
    const sp = Math.min(speedOf(p), d * 4);
    p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
    p.x += p.vx * dt; p.y += p.vy * dt;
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
  } else {
    b.x += b.vx * dt; b.y += b.vy * dt;
    const fr = Math.exp(-1.1 * dt);
    b.vx *= fr; b.vy *= fr;
    if (Math.hypot(b.vx, b.vy) < 8) { b.vx = 0; b.vy = 0; }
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
      m.lastShotFast = false;
    }
  }

  // --- player actions (only when we hold the ball) ---
  if (b.holder === me) {
    if (input.shoot) {
      shootBall(g, me, input.thunder && m.thunderLeft > 0);
      if (input.thunder && m.thunderLeft > 0) m.thunderLeft -= 1;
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
      // chance (not a wild miss) decides whether it goes in.
      shootToward(g, goalX, 600);
      m.concededShots += 1;
    } else if (m.heldT > 0.4 && g.rng() < dt * 0.5) {
      // Opponent passes to a teammate further up.
      const mates = m.players.filter((q) => q.side === 'them' && q !== p);
      const mate = pick(g.rng, mates);
      b.holder = null;
      const dx = mate.x - b.x, dy = mate.y - b.y, d = Math.hypot(dx, dy) || 1;
      b.vx = (dx / d) * 420; b.vy = (dy / d) * 420;
    }
  }

  // --- our teammates with the ball: shoot when close, else feed the striker ---
  for (const p of m.players) {
    if (p.side !== 'us' || p.role === 'st' || b.holder !== p) continue;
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
        m.events.push('stolen');
        break;
      }
    }
  }
}

// A shot aimed at the goal mouth (goalX = the goal line it attacks):
// longer shots are wilder, spread grows with distance to goal. Shared
// by our shootBall and the opponent AI, so both sides' shots are
// decided by the keeper, not by a wild miss.
function shootToward(g, goalX, spd) {
  const m = g.match, b = m.ball;
  const dGoal = Math.hypot(goalX - b.x, 360 - b.y);
  const goalY = 360 + (g.rng() - 0.5) * (90 + dGoal * 0.25);
  const dx = goalX - b.x, dy = goalY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.holder = null;
  b.vx = (dx / d) * spd; b.vy = (dy / d) * spd;
  b.thunder = false;
  m.lastShotFast = true;
  m.shotChecked = false;
}

function shootBall(g, me, thunder) {
  const m = g.match;
  shootToward(g, PITCH.x1, thunder ? 900 : 640);
  m.ball.thunder = thunder;
  m.shots += 1;
  m.shotsOn += 1;
  m.events.push(thunder ? 'thunder' : 'shot');
}

function passBall(g, me) {
  const m = g.match, b = m.ball;
  const mates = m.players.filter((q) => q.side === 'us' && q !== me);
  // Prefer the teammate furthest upfield.
  mates.sort((a, b2) => b2.x - a.x);
  const mate = mates[0];
  b.holder = null;
  const dx = mate.x - b.x, dy = mate.y - b.y, d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * 460; b.vy = (dy / d) * 460;
  m.events.push('pass');
}

function goalScored(g, side) {
  const m = g.match;
  if (side === 'us') { m.scoreUs += 1; m.events.push('goal-us'); }
  else { m.scoreThem += 1; m.events.push('goal-them'); }
  m.flash = { text: side === 'us' ? 'GOAL!' : 'CONCEDED', t: 1.6 };
  // Kick off again from the centre.
  m.ball = { x: 640, y: 360, vx: 0, vy: 0, holder: null, lastTouch: null, thunder: false };
  const st = m.players.find((p) => p.side === (side === 'us' ? 'them' : 'us') && p.role === 'st');
  m.ball.holder = st;
  m.lastShotFast = false;
}

export function chooseFormation(g, formId) {
  const m = g.match;
  m.formation = FORMATIONS.find((f) => f.id === formId) || FORMATIONS[1];
  g.screen = 'match';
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
  if (m.thunderLeft < THUNDER_SHOTS) reasons.push(`Thunder Shots used: ${THUNDER_SHOTS - m.thunderLeft} of ${THUNDER_SHOTS}`);
  reasons.push(`Formation: ${m.formation.name}`);
  if (win) reasons.push('You outscored them — the Wind Bender way');
  else if (draw) reasons.push('Honours even — a draw, no defeat');
  else reasons.push(`Outscored by ${m.scoreThem - m.scoreUs} — their keeper had your number`);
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

export function toTitle(g) {
  g.screen = 'title';
  g.mode = null;
  g.shootout = null;
  g.match = null;
  g.end = null;
}
