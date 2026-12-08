// Fixed screenshot moments for WIND BENDER (?shot=...). These build the
// exact states the screenshots show — mid-action, never an empty pitch.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

import { TEAMS, STADIUMS } from './config.js';
import {
  startShootout, takeKick, finishShootout, startMatch,
  startCareer, careerNext, afterKick, finishMatch,
  startCup, advanceCup,
  commentaryForKick,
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
  rt.commentary = commentaryForKick(res, 'curl');
  // Keep the mid-run counters (takeKick added one kick).
  s.kicksDone = 13;
  s.kickInRound = 3;
}

// A TRIVELA free kick at the Thunderdome, frozen just past the wall:
// aimed 2.6 m right, the outside-of-the-boot bend flips it back toward
// the middle — it sails round the wall's right edge while the keeper
// dives the wrong way. Wind 6.5 blowing left, against the bend.
// Verified in Node: a goal, +125 (Goal +100, Trivela +25), 11/12 seeds.
function shotTrivela(g, rt) {
  g.team = TEAMS[4]; // Chengdu Spice
  g.oppTeam = TEAMS[3]; // Guangzhou Thunder
  g.stadium = STADIUMS[5]; // Thunderdome — strong wind 6–8, crimson stands
  startShootout(g);
  const s = g.shootout;
  // Mid-run numbers so the HUD reads like a real game, not a first kick.
  s.round = 4;
  s.kickInRound = 3;
  s.kicksDone = 18;
  s.goals = 9;
  s.points = 1295;
  s.topBins = 2;
  s.wind = -6.5; // strong wind, blowing left, against the bend
  rt.power = 85;
  rt.curl = 80;
  rt.shotId = 'trivela';
  rt.aimX = 2.6;
  rt.aimZ = 1.9;
  const res = takeKick(g, {
    shotId: 'trivela', power: 85, curl: 80, aimX: 2.6, aimZ: 1.9,
  });
  rt.flight = { res, t: 0.5 }; // frozen just past the wall, ball bending in
  rt.phase = 'flight';
  rt.result = null;
  rt.commentary = commentaryForKick(res, 'trivela');
  // Keep the mid-run counters (takeKick added one kick).
  s.kicksDone = 19;
  s.kickInRound = 4;
  // The Trivela bonus this kick earns, floating over the open pitch.
  rt.pops.push({ x: 880, y: 430, text: '+25 TRIVELA', color: '#7ddc3f', t: 0 });
}

// A full 11 v 11 match at 2-1 in the second half: our striker has just
// unleashed a curled Thunder Shot — the ball is loose, fast, bending
// away from their keeper, gold trail behind it. Both goals, both teams,
// scoreboard and clock are all in the frame: the brief's checklist.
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
  m.formation = { id: 'attack', name: 'ALL OUT ATTACK', short: 'ATTACK', desc: '', push: 1.0, risk: 1.0, press: 1.0 };
  // Stamina mid-match: some legs tired, some fresh — the bars tell it.
  m.players.forEach((p, i) => { if (p.role !== 'gk') p.stam = 45 + ((i * 37) % 55); });
  // Our striker has just shot: the ball is loose and flying at their
  // goal, bending up away from the keeper, thunder-armed.
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  me.x = 980; me.y = 400;
  m.ball.holder = null;
  m.ball.x = 1060; m.ball.y = 372;
  m.ball.vx = 640; m.ball.vy = -40;
  m.ball.thunder = true;
  m.ball.bend = -420; // bending up, away from the keeper
  // The trail: the curved path the ball has already flown.
  m.trail = [];
  for (let i = 0; i <= 14; i++) {
    const f = i / 14;
    m.trail.push({ x: 900 + 160 * f, y: 420 - 66 * f + 18 * f * f });
  }
  // Their keeper shuffles, a defender closes in, our midfielder supports.
  const gk = m.players.find((p) => p.side === 'them' && p.role === 'gk');
  gk.x = 1186; gk.y = 340;
  const df = m.players.find((p) => p.side === 'them' && p.role === 'df');
  df.x = 1010; df.y = 330;
  const mf = m.players.find((p) => p.side === 'us' && p.role === 'mf');
  mf.x = 880; mf.y = 470;
  const st2 = m.players.find((p) => p.side === 'them' && p.role === 'st');
  st2.x = 700; st2.y = 300;
  rt.commentary = 'THUNDER SHOT! Unstoppable — watch it fly!';
  // (No floating pop here: the render already names the shot above the
  // ball, and a second THUNDER SHOT! label doubled the text.)
}

// The career table mid-season: three fixtures played, real results from
// the world simulation (5 skilled kicks per fixture), standings live.
function shotCareer(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[1];
  startCareer(g);
  // Skilled kicks that read the wind: aim into it (the game's core skill),
  // so the table shows a strong mid-season — 3 wins, 15 goals.
  for (let f = 0; f < 3; f++) {
    for (let k = 0; k < 5; k++) {
      const w = g.shootout.wind;
      takeKick(g, { shotId: 'curl', power: 85, curl: 70, aimX: 2.2 - w * 0.25, aimZ: 1.9 });
      const next = afterKick(g);
      if (next === 'table') break;
    }
    if (f < 2) careerNext(g);
  }
  // Screen is 'career-table' after the 3rd fixture's 5th kick.
}

// Half-time at 2-1: formation choice, match stats, and the fresh-legs
// subs — the mid-run choices, all on one screen.
function shotHalftime(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[3];
  g.stadium = STADIUMS[1];
  startMatch(g);
  const m = g.match;
  m.clock = 60;
  m.half = 2;
  m.scoreUs = 2;
  m.scoreThem = 1;
  m.shots = 9; m.shotsOn = 6; m.saves = 2;
  m.possUs = 65; m.possThem = 55;
  m.passes.us = { att: 18, comp: 14 };
  m.passes.them = { att: 15, comp: 11 };
  m.tackles.us = 5; m.tackles.them = 3;
  // The tactical systems, counted live: a through ball split the line
  // twice, one of our runs was flagged offside, the press won it back 3x.
  m.offsides = { us: 1, them: 0 };
  m.throughBalls = { us: 2, them: 0 };
  m.pressWins = 3;
  m.players.forEach((p, i) => { if (p.role !== 'gk') p.stam = 40 + ((i * 29) % 55); });
  g.screen = 'halftime';
}

// The cup bracket at the quarter-final: we won our round-of-16 tie 3–1,
// the other round-of-16 ties are real sims from startCup, and the
// quarter-final ties are built by the real advanceCup.
function shotCup(g, rt) {
  g.team = TEAMS[0];
  startCup(g);
  const c = g.cup;
  const ourTie = c.ties[0][0];
  ourTie.scoreA = 3; ourTie.scoreB = 1; ourTie.winner = g.team; ourTie.played = true;
  c.myGoals = 3; c.tiesWon = 1;
  advanceCup(g, { points: 600, rank: { name: 'World Class', color: '#b06bff' } });
}

// The end screen after a winning full match: 3–2, full stats, World Class.
function shotEnd(g, rt) {
  g.team = TEAMS[0];
  g.oppTeam = TEAMS[3];
  g.stadium = STADIUMS[1];
  startMatch(g);
  const m = g.match;
  m.clock = 0;
  m.scoreUs = 3; m.scoreThem = 2;
  m.shots = 12; m.shotsOn = 8; m.saves = 3;
  m.thunderLeft = 1;
  m.possUs = 68; m.possThem = 52;
  m.passes.us = { att: 22, comp: 17 };
  m.passes.them = { att: 19, comp: 13 };
  m.tackles.us = 7; m.tackles.them = 4;
  m.subsUsed = 1;
  m.offsides = { us: 1, them: 0 };
  m.throughBalls = { us: 2, them: 0 };
  m.pressWins = 3;
  m.formation = { id: 'attack', name: 'ALL OUT ATTACK', short: 'ATTACK', desc: '', push: 1.0, risk: 1.0, press: 1.0 };
  finishMatch(g);
}

export function applyShot(g, rt, name) {
  if (name === 'action') shotAction(g, rt);
  else if (name === 'trivela') shotTrivela(g, rt);
  else if (name === 'match') shotMatch(g, rt);
  else if (name === 'halftime') shotHalftime(g, rt);
  else if (name === 'cup') shotCup(g, rt);
  else if (name === 'career') shotCareer(g, rt);
  else if (name === 'end') shotEnd(g, rt);
  // 'start' leaves the title screen as-is.
}
