// Free-kick flight physics — pure functions, no DOM. The twist lives here:
// curl (Magnus bend) + visible wind push the ball sideways in flight, and
// a chip floats a loft bump over the jumping wall.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

import {
  GOAL_HALF_WIDTH, GOAL_HEIGHT, KICK_DISTANCE, WALL_DISTANCE,
  WALL_HEIGHT, WALL_JUMP, WALL_X0, WALL_X1, PTS_GOAL, PTS_TOP_BIN,
} from './config.js';

const G = 9.8;

// One integration of a kick. `p` carries everything the shot needs.
// Returns the outcome, the points, the full trajectory (for the visible
// curl trail) and the keeper's dive, so render can show the twist working.
export function simulateKick(p, rng) {
  const shot = p.shot; // { speed, curlCap, keeperErr, chip, bonus }
  const power = Math.max(30, Math.min(100, p.power));
  const curl = Math.max(-100, Math.min(100, p.curl)); // -100..100, + bends right
  const aimX = p.aimX; // metres, 0 = centre of goal
  const aimZ = Math.max(0.2, Math.min(GOAL_HEIGHT, p.aimZ));

  // Flight time from distance and shot speed (power 100 ≈ 30 m/s).
  const speed = (18 + power * 0.12) * shot.speed;
  const tFlight = KICK_DISTANCE / speed;

  // Initial velocity points at the aim — then curl + wind bend the ball
  // AWAY from that line, so the skill is aiming off-target and letting
  // the bend bring it back. Arrival = aim + bend + wind push.
  const vz0 = (aimZ - 0.1 + 0.5 * G * tFlight * tFlight) / tFlight;

  // Lateral accelerations: curl (Magnus) + wind. Curl is capped by shot type.
  // TRIVELA bends the OPPOSITE way: outside of the boot, the Magnus
  // force flips sign, so a +curl input bends the ball left.
  const curlEffRaw = Math.max(-shot.curlCap, Math.min(shot.curlCap, curl));
  const curlEff = shot.trivela ? -curlEffRaw : curlEffRaw;
  const curlAccel = (curlEff / 100) * 7.0; // m/s^2 (curl boost is applied to p.curl by the caller)
  const windAccel = (p.wind || 0) * 0.9; // wind -8..+8 m/s, signed
  const ax = curlAccel + windAccel;
  const vx0 = aimX / tFlight;

  // Chip loft: a sinusoidal bump peaking over the wall, zero at the goal
  // line, so a chip clears the jumping wall and still lands on target.
  const loft = shot.chip ? 1.5 : 0.4;

  // Keeper: reads the shot's initial direction (the AIM) with probability
  // q — better keepers read more, slower shots are easier to read, power
  // shots and Steady Nerves make him guess worse. When he reads it he
  // dives at the aim (so a bending ball beats him); when he doesn't, he
  // guesses a random spot. He can only dive so far from centre.
  const maxDive = 2.0 + (p.keeperStat || 80) / 200;
  const q = Math.max(0.3, Math.min(0.85,
    (((p.keeperStat || 80) / 140) + (100 - power) * 0.002)
    / (shot.keeperErr * (p.keeperErrMul || 1))));
  let diveX, diveZ;
  if (rng() < q) {
    diveX = Math.max(-maxDive, Math.min(maxDive, aimX + (rng() * 2 - 1) * 0.5));
    diveZ = Math.min(Math.max(aimZ, 0.4), 1.6);
  } else {
    diveX = (rng() * 2 - 1) * 3.4;
    diveZ = 0.4 + rng() * 1.3;
  }
  const keeperReach = 0.85;

  // KNUCKLE wobble: a random phase (drawn here, after the keeper, so
  // non-knuckle shots consume no extra rng and old seeds still replay).
  const wobblePhase = shot.wobble ? rng() * Math.PI * 2 : 0;

  // Step the flight with exact closed-form positions (no Euler drift):
  // y falls linearly, x bends quadratically, z is a parabola solved to
  // arrive at the aimed height — so top-bin/post calls are exact.
  const dt = 0.016;
  const traj = [];
  let outcome = null, outcomeDetail = '';
  let wallCrossed = false, wallBlocked = false;
  let x = 0, y = KICK_DISTANCE, z = 0.1, t = 0;
  const wallTop = WALL_HEIGHT + (p.wallJumps === false ? 0 : WALL_JUMP);
  while (y > 0 && t < 3) {
    t += dt;
    y = KICK_DISTANCE - speed * t;
    x = vx0 * t + 0.5 * ax * t * t;
    // Wobble: the knuckleball snakes sideways, so the keeper's read
    // (taken at the aim) is wrong by the time the ball arrives.
    if (shot.wobble) x += shot.wobble * Math.sin(t * 9 + wobblePhase);
    z = 0.1 + vz0 * t - 0.5 * G * t * t;
    // Loft bump (visual + wall clearance), zero at both ends.
    const s = 1 - y / KICK_DISTANCE; // 0 at kick, 1 at goal line
    let zb = z + loft * Math.sin(Math.PI * Math.min(1, Math.max(0, s)));
    // DIP: the ball drops late — aimed high, it falls under the bar
    // (and under the keeper's high dive) in the last half of flight.
    if (shot.dip) zb -= shot.dip * Math.pow(Math.max(0, (s - 0.5) * 2), 2);
    traj.push({ x, y, z: zb, t });
    if (!wallCrossed && y <= WALL_DISTANCE) {
      wallCrossed = true;
      if (x >= WALL_X0 && x <= WALL_X1 && zb < wallTop) {
        wallBlocked = true;
        outcome = 'blocked';
        outcomeDetail = 'Into the wall';
      }
    }
    if (z < 0) { outcome = 'missed'; outcomeDetail = 'Dribbled short'; break; }
    if (wallBlocked) break;
  }
  const goalX0 = x;
  // Interpolate x and z exactly at the goal line (y=0) from the last two
  // samples, so post/top-bin calls are not decided by step rounding.
  let goalX = goalX0, goalZ = traj.length ? traj[traj.length - 1].z : z;
  if (traj.length >= 2) {
    const a = traj[traj.length - 2], b = traj[traj.length - 1];
    if (a.y > 0 && b.y <= 0 && a.y !== b.y) {
      const f = a.y / (a.y - b.y);
      goalX = a.x + (b.x - a.x) * f;
      goalZ = a.z + (b.z - a.z) * f;
    }
  }

  if (!outcome) {
    if (Math.abs(goalX) <= GOAL_HALF_WIDTH && goalZ <= GOAL_HEIGHT && goalZ >= 0) {
      // Keeper save check: ball within reach of the dive point?
      const dx = goalX - diveX, dz = goalZ - diveZ;
      if (dx * dx + dz * dz <= keeperReach * keeperReach) {
        outcome = 'saved';
        outcomeDetail = 'Keeper got a hand to it';
      } else {
        outcome = 'goal';
        outcomeDetail = 'In the back of the net';
      }
    } else if (Math.abs(goalX) > GOAL_HALF_WIDTH && Math.abs(goalX) <= GOAL_HALF_WIDTH + 0.3 && goalZ <= GOAL_HEIGHT) {
      outcome = 'post';
      outcomeDetail = 'Off the woodwork!';
    } else if (goalZ > GOAL_HEIGHT) {
      outcome = 'missed';
      outcomeDetail = 'Over the bar';
    } else {
      outcome = 'missed';
      outcomeDetail = 'Wide of the post';
    }
  }

  // Did the wind beat a ball that would otherwise have scored? Re-run
  // the same kick with no wind and no curl change — for the why-ended list.
  let windBeat = false;
  if (outcome !== 'goal') {
    const calm = simulateKickNoWind({ ...p, wind: 0 }, rng);
    if (calm === 'goal') windBeat = true;
  }

  // Scoring.
  let points = 0;
  const breakdown = [];
  const topBin = outcome === 'goal' && Math.abs(goalX) >= 2.9 && goalZ >= 1.9;
  if (outcome === 'goal') {
    points += PTS_GOAL;
    breakdown.push(`Goal +${PTS_GOAL}`);
    if (topBin) { points += PTS_TOP_BIN; breakdown.push(`Top bin +${PTS_TOP_BIN}`); }
    // Bonus gates are per shot type — each pays only when the shot was
    // really played its way (a straight CURL is not a bend, a low DIP
    // never dropped, a weak TRIVELA never flipped).
    let bonusPaid = false;
    if (shot.bonus) {
      if (shot.id === 'curl' || shot.id === 'chip') bonusPaid = Math.abs(curlEff) >= 40;
      else if (shot.id === 'knuckle') bonusPaid = Math.abs(curlEff) <= 10;
      else if (shot.id === 'dip') bonusPaid = aimZ >= 1.6;
      else if (shot.id === 'trivela') bonusPaid = Math.abs(curlEff) >= 60;
    }
    if (bonusPaid) {
      points += shot.bonus;
      const label = { curl: 'Bender', chip: 'Chip', knuckle: 'Knuckle', dip: 'Dip', trivela: 'Trivela' }[shot.id] || 'Bonus';
      breakdown.push(`${label} +${shot.bonus}`);
    }
    if (p.golden) { points *= 2; breakdown.push('Golden Boot x2'); }
  }

  return {
    outcome, outcomeDetail, points, breakdown, traj,
    keeper: { diveX, diveZ },
    wall: { jumped: p.wallJumps !== false, blocked: wallBlocked },
    windBeat, topBin, goalX, goalZ, tFlight,
  };
}

// Cheap re-run used only to decide whether the wind cost a goal.
function simulateKickNoWind(p, rng) {
  const shot = p.shot;
  const power = Math.max(30, Math.min(100, p.power));
  const curl = Math.max(-100, Math.min(100, p.curl));
  const aimX = p.aimX;
  const aimZ = Math.max(0.2, Math.min(GOAL_HEIGHT, p.aimZ));
  const speed = (18 + power * 0.12) * shot.speed;
  const tFlight = KICK_DISTANCE / speed;
  const vz0 = (aimZ - 0.1 + 0.5 * G * tFlight * tFlight) / tFlight;
  const curlEffRaw = Math.max(-shot.curlCap, Math.min(shot.curlCap, curl));
  const curlEff = shot.trivela ? -curlEffRaw : curlEffRaw;
  const ax = (curlEff / 100) * 7.0;
  const vx0 = aimX / tFlight;
  const loft = shot.chip ? 1.5 : 0.4;
  const maxDive = 2.0 + (p.keeperStat || 80) / 200;
  const q = Math.max(0.3, Math.min(0.85,
    (((p.keeperStat || 80) / 140) + (100 - power) * 0.002)
    / (shot.keeperErr * (p.keeperErrMul || 1))));
  let diveX, diveZ;
  if (rng() < q) {
    diveX = Math.max(-maxDive, Math.min(maxDive, aimX + (rng() * 2 - 1) * 0.5));
    diveZ = Math.min(Math.max(aimZ, 0.4), 1.6);
  } else {
    diveX = (rng() * 2 - 1) * 3.4;
    diveZ = 0.4 + rng() * 1.3;
  }
  const wobblePhase = shot.wobble ? rng() * Math.PI * 2 : 0;
  const dt = 0.016;
  let x = 0, y = KICK_DISTANCE, z = 0.1, t = 0, lastZb = 0.1;
  const wallTop = WALL_HEIGHT + WALL_JUMP;
  while (y > 0 && t < 3) {
    t += dt;
    y = KICK_DISTANCE - speed * t;
    x = vx0 * t + 0.5 * ax * t * t;
    if (shot.wobble) x += shot.wobble * Math.sin(t * 9 + wobblePhase);
    z = 0.1 + vz0 * t - 0.5 * G * t * t;
    const s = 1 - y / KICK_DISTANCE;
    let zb = z + loft * Math.sin(Math.PI * Math.min(1, Math.max(0, s)));
    if (shot.dip) zb -= shot.dip * Math.pow(Math.max(0, (s - 0.5) * 2), 2);
    lastZb = zb;
    if (y <= WALL_DISTANCE && x >= WALL_X0 && x <= WALL_X1 && zb < wallTop) return 'blocked';
    if (z < 0) return 'missed';
  }
  if (Math.abs(x) <= GOAL_HALF_WIDTH && lastZb <= GOAL_HEIGHT && lastZb >= 0) {
    const dx = x - diveX, dz = lastZb - diveZ;
    return (dx * dx + dz * dz <= 0.85 * 0.85) ? 'saved' : 'goal';
  }
  return 'missed';
}
