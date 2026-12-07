// Fixed screenshot moments for WIND BENDER (?shot=...). These build the
// exact states the screenshots show — mid-action, never an empty pitch.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

import { TEAMS, STADIUMS, BOOSTS } from './config.js';
import {
  startShootout, takeKick, finishShootout, startMatch,
} from './world.js';

// Freeze a curl free kick mid-flight: ball bending round the wall, keeper
// diving, wind pushing, HUD live. Uses the real kick simulation.
function shotAction(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[1];
  g.stadium = STADIUMS[2]; // Cliffside Arena — visible wind
  startShootout(g);
  const s = g.shootout;
  // Mid-run numbers so the HUD reads like a real game, not a first kick.
  s.round = 3;
  s.kickInRound = 2;
  s.kicksDone = 12;
  s.goals = 7;
  s.points = 945;
  s.topBins = 2;
  s.activeBoost = 'curl';
  s.wind = 4.6; // strong wind, blowing right
  rt.power = 86;
  rt.curl = 82;
  rt.shotId = 'curl';
  rt.aimX = 3.15;
  rt.aimZ = 2.05;
  const res = takeKick(g, {
    shotId: 'curl', power: 86, curl: 82, aimX: 3.15, aimZ: 2.05,
  });
  rt.flight = { res, t: 0.58 }; // frozen just past the wall, ball curling in
  rt.phase = 'flight';
  rt.result = null;
  // Keep the mid-run counters (takeKick added one kick).
  s.kicksDone = 13;
  s.kickInRound = 3;
}

// A CHIP free kick frozen just over the jumping wall: the third shot
// type, arcing high over the wall's left edge while the keeper dives
// the wrong way. Wind 5.2 blowing left, with the bend — the mirror of
// shot 1's right bend, so the two action frames are different
// compositions. Uses the real kick simulation — a goal, +125
// (Goal +100, Chip +25).
function shotChip(g, rt) {
  g.team = TEAMS[4]; // Chengdu Spice
  g.oppTeam = TEAMS[3]; // Guangzhou Thunder
  g.stadium = STADIUMS[3]; // Mountain Top — wild wind 4–8
  startShootout(g);
  const s = g.shootout;
  // Mid-run numbers so the HUD reads like a real game, not a first kick.
  s.round = 4;
  s.kickInRound = 3;
  s.kicksDone = 18;
  s.goals = 9;
  s.points = 1295;
  s.topBins = 2;
  s.activeBoost = 'tailwind';
  s.wind = -5.2; // strong wind, blowing left, with the bend
  rt.power = 80;
  rt.curl = -40;
  rt.shotId = 'chip';
  rt.aimX = 1.2;
  rt.aimZ = 2.2;
  const res = takeKick(g, {
    shotId: 'chip', power: 80, curl: -40, aimX: 1.2, aimZ: 2.2,
  });
  rt.flight = { res, t: 0.5 }; // frozen just over the wall, ball 1.6 m above it
  rt.phase = 'flight';
  rt.result = null;
  // Keep the mid-run counters (takeKick added one kick).
  s.kicksDone = 19;
  s.kickInRound = 4;
  // The Bender bonus this chip earns, floating over the open pitch.
  rt.pops.push({ x: 880, y: 430, text: '+25 BENDER', color: '#7ddc3f', t: 0 });
}

// A full match at 2-1 in the second half, our striker on the ball at the
// edge of the box about to shoot.
function shotMatch(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[3];
  g.stadium = STADIUMS[1];
  startMatch(g);
  const m = g.match;
  m.clock = 67; // 1:07 left, second half
  m.half = 2;
  m.scoreUs = 2;
  m.scoreThem = 1;
  m.shots = 9;
  m.shotsOn = 6;
  m.saves = 2;
  m.thunderLeft = 2;
  m.formation = { id: 'attack', name: 'ALL OUT ATTACK', desc: '', push: 1.0, risk: 1.0 };
  // Our striker has the ball on the edge of their box.
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  me.x = 1060; me.y = 380;
  m.ball.holder = me;
  m.ball.x = 1080; m.ball.y = 380;
  // Their keeper shuffles, a defender closes in, our midfielder supports.
  const gk = m.players.find((p) => p.side === 'them' && p.role === 'gk');
  gk.x = 1186; gk.y = 372;
  const df = m.players.find((p) => p.side === 'them' && p.role === 'df');
  df.x = 1010; df.y = 330;
  const mf = m.players.find((p) => p.side === 'us' && p.role === 'mf');
  mf.x = 880; mf.y = 470;
  const st2 = m.players.find((p) => p.side === 'them' && p.role === 'st');
  st2.x = 700; st2.y = 300;
}

// Round break: three boosts to choose from, mid-shootout numbers live.
function shotChoice(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[1];
  g.stadium = STADIUMS[0];
  startShootout(g);
  const s = g.shootout;
  s.round = 2;
  s.kicksDone = 5;
  s.goals = 3;
  s.points = 420;
  s.boostOptions = [BOOSTS[0], BOOSTS[2], BOOSTS[3]]; // Calm, Golden, Steady
  g.screen = 'boost';
}

// The end screen after a winning shootout: 16 of 25, rank shown.
function shotEnd(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[1];
  g.stadium = STADIUMS[2];
  startShootout(g);
  const s = g.shootout;
  s.kicksDone = 25;
  s.kickInRound = 5;
  s.round = 5;
  s.goals = 16;
  s.points = 2140;
  s.saved = 4;
  s.blocked = 2;
  s.missed = 2;
  s.post = 1;
  s.windBeat = 2;
  s.topBins = 3;
  finishShootout(g);
}

export function applyShot(g, rt, name) {
  if (name === 'action') shotAction(g, rt);
  else if (name === 'chip') shotChip(g, rt);
  else if (name === 'match') shotMatch(g, rt);
  else if (name === 'choice') shotChoice(g, rt);
  else if (name === 'end') shotEnd(g, rt);
  // 'start' leaves the title screen as-is.
}
