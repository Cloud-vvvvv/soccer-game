// WIND BENDER — game loop, screen wiring, buttons, pops.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

import {
  TEAMS, STADIUMS, GOAL_HEIGHT,
} from './config.js';
import {
  createGame, selectTeam, startShootout, takeKick, afterKick, pickBoost,
  startMatch, stepMatch, chooseFormation, makeSub, toTitle,
  startCareer, careerNext, startCup, playCupTie,
  commentaryForKick, commentaryForRound, commentaryForMatchEvent,
} from './world.js';
import { createInput } from './input.js';
import { render, buttons, W, H } from './render.js';
import { sfx, toggleMute } from './sound.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

const g = createGame(20261208);
const rt = {
  power: 78, curl: 55, aimX: 2.2, aimZ: 1.9, shotId: 'curl',
  phase: 'aim', // aim | flight | result
  flight: null, result: null, resultAt: 0,
  pops: [], frozen: false, thunderArmed: false, time: 0,
  commentary: '',
};

function addPop(x, y, text, color) {
  rt.pops.push({ x, y, text, color, t: 0 });
  if (rt.pops.length > 8) rt.pops.shift();
}

function doShoot() {
  if (g.screen !== 'shootout' || rt.phase !== 'aim') return;
  const res = takeKick(g, {
    shotId: rt.shotId, power: rt.power, curl: rt.curl, aimX: rt.aimX, aimZ: rt.aimZ,
  });
  rt.flight = { res, t: 0 };
  rt.phase = 'flight';
  rt.commentary = commentaryForKick(res, rt.shotId);
  sfx.kick();
}

function handleAction(action, click) {
  if (action === 'to-select') { g.screen = 'select'; sfx.click(); return; }
  if (action === 'to-mode') { g.screen = 'mode'; sfx.click(); return; }
  if (action === 'to-title') { toTitle(g); rt.phase = 'aim'; rt.flight = null; rt.result = null; sfx.click(); return; }
  if (action === 'mode:shootout') { startShootout(g); rt.phase = 'aim'; rt.flight = null; rt.result = null; rt.power = 78; rt.curl = 55; rt.shotId = 'curl'; sfx.whistle(); return; }
  if (action === 'mode:match') { startMatch(g); rt.thunderArmed = false; sfx.whistle(true); return; }
  if (action === 'mode:career') { startCareer(g); rt.phase = 'aim'; rt.flight = null; rt.result = null; rt.power = 78; rt.curl = 55; rt.shotId = 'curl'; rt.commentary = `Season starts at ${g.stadium.name} — ${g.team.name} vs ${g.oppTeam.name}.`; sfx.whistle(); return; }
  if (action === 'mode:cup') { startCup(g); sfx.whistle(); return; }
  if (action.startsWith('cup:tie:')) { playCupTie(g, Number(action.slice(8))); rt.thunderArmed = false; sfx.whistle(true); return; }
  if (action.startsWith('sub:')) { if (makeSub(g, 'us', action.slice(4))) { rt.commentary = commentaryForMatchEvent('sub'); sfx.click(); } return; }
  if (action === 'career:next') { careerNext(g); rt.phase = 'aim'; rt.flight = null; rt.result = null; sfx.click(); return; }
  if (action === 'again') {
    if (g.mode === 'shootout') { startShootout(g); rt.phase = 'aim'; rt.flight = null; rt.result = null; }
    else if (g.mode === 'match') { startMatch(g); rt.thunderArmed = false; }
    else if (g.mode === 'career') { startCareer(g); rt.phase = 'aim'; rt.flight = null; rt.result = null; rt.commentary = ''; }
    else if (g.mode === 'cup') { startCup(g); }
    sfx.whistle();
    return;
  }
  if (action.startsWith('team:')) {
    const t = TEAMS.find((x) => x.id === action.slice(5));
    if (t) {
      g.team = t;
      const idx = TEAMS.indexOf(t);
      g.oppTeam = TEAMS[(idx + 3) % TEAMS.length];
    }
    sfx.click();
    return;
  }
  if (action.startsWith('stadium:')) {
    const s = STADIUMS.find((x) => x.id === action.slice(8));
    if (s) g.stadium = s;
    sfx.click();
    return;
  }
  if (action.startsWith('shot:')) { rt.shotId = action.slice(5); sfx.click(); return; }
  if (action === 'shoot') { doShoot(); return; }
  if (action === 'power-bar' && click) {
    rt.power = Math.max(30, Math.min(100, ((click.x - 690) / 150) * 100));
    return;
  }
  if (action === 'curl-bar' && click) {
    rt.curl = Math.max(-100, Math.min(100, (((click.x - 860) / 150) - 0.5) * 200));
    return;
  }
  if (action.startsWith('boost:')) {
    if (pickBoost(g, action.slice(6))) { rt.phase = 'aim'; sfx.click(); }
    return;
  }
  if (action.startsWith('formation:')) { chooseFormation(g, action.slice(10)); sfx.click(); return; }
}

function update(dt) {
  rt.time += dt;
  for (const p of rt.pops) p.t += dt;
  rt.pops = rt.pops.filter((p) => p.t < 1.4);

  const keys = input.consumeKeys();
  const clicks = input.consumeClicks();
  const wheel = input.consumeWheel();

  for (const k of keys) {
    if (k === 'KeyM') toggleMute();
    if (k === 'Enter' && g.screen === 'title') { g.screen = 'select'; }
    if (k === 'KeyR' && g.screen === 'end') handleAction('again');
    if (k === 'KeyT' && g.screen === 'end') handleAction('to-title');
    if (k === 'Space' && g.screen === 'shootout') doShoot();
  }

  // Button clicks first — they win over pitch clicks.
  for (const c of clicks) {
    let hit = null;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) { hit = b; break; }
    }
    if (hit) { handleAction(hit.action, c); continue; }
    // Clicking the result banner advances the shootout.
    if (g.screen === 'shootout' && rt.phase === 'result') advanceShootout();
  }

  if (g.screen === 'shootout') {
    if (rt.phase === 'aim') {
      // Mouse aims at the goal mouth.
      rt.aimX = Math.max(-4.2, Math.min(4.2, (input.mouseX - 640) / 78));
      rt.aimZ = Math.max(0.15, Math.min(GOAL_HEIGHT, (300 - input.mouseY) / 78));
      // Arrows tune power/curl; wheel tunes power.
      if (input.up) rt.power = Math.min(100, rt.power + 40 * dt);
      if (input.down) rt.power = Math.max(30, rt.power - 40 * dt);
      if (input.left) rt.curl = Math.max(-100, rt.curl - 70 * dt);
      if (input.right) rt.curl = Math.min(100, rt.curl + 70 * dt);
      if (wheel) rt.power = Math.max(30, Math.min(100, rt.power - wheel * 0.05));
    } else if (rt.phase === 'flight' && rt.flight) {
      rt.flight.t += dt / Math.max(0.2, rt.flight.res.tFlight);
      if (rt.flight.t >= 1) {
        rt.flight.t = 1;
        rt.phase = 'result';
        rt.result = rt.flight.res;
        rt.resultAt = rt.time;
        const r = rt.result;
        if (r.outcome === 'goal') {
          sfx.goal();
          addPop(640, 320, `+${r.points}`, '#7ddc3f');
        } else if (r.outcome === 'saved') sfx.save();
        else if (r.outcome === 'post') sfx.post();
        else if (r.outcome === 'blocked') sfx.denied();
      }
    } else if (rt.phase === 'result') {
      if (rt.time - rt.resultAt > 1.6) advanceShootout();
    }
  }

  if (g.screen === 'match' && g.match) {
    if (g.match.flash) g.match.flash.t -= dt;
    const shootNow = keys.includes('Space');
    const thunderBefore = g.match.thunderLeft;
    if (keys.includes('KeyT') && g.match.thunderLeft > 0) rt.thunderArmed = true;
    const thunderNow = shootNow && rt.thunderArmed;
    stepMatch(g, {
      up: input.up, down: input.down, left: input.left, right: input.right,
      shoot: shootNow, pass: keys.includes('KeyX'), through: keys.includes('KeyC'),
      tackle: keys.includes('KeyZ'), thunder: thunderNow,
    }, dt);
    if (thunderNow && g.match && g.match.thunderLeft < thunderBefore) rt.thunderArmed = false;
    if (g.screen === 'match' && g.match && g.match.events.length) {
      for (const ev of g.match.events) {
        const line = commentaryForMatchEvent(ev);
        if (line) rt.commentary = line;
        if (ev === 'goal-us') { sfx.goal(); addPop(640, 260, 'GOAL! +200', '#7ddc3f'); }
        if (ev === 'goal-them') { sfx.denied(); addPop(640, 260, 'CONCEDED', '#ff5a3c'); }
        if (ev === 'save') { sfx.save(); addPop(640, 300, 'SAVE! +25', '#7fd4ff'); }
        if (ev === 'thunder') { sfx.kick(); addPop(640, 300, 'THUNDER SHOT!', '#ffd23f'); }
        if (ev === 'through') { sfx.kick(); addPop(640, 300, 'THROUGH BALL!', '#ffd23f'); }
        if (ev === 'offside') { sfx.denied(); addPop(640, 300, 'OFFSIDE!', '#ff5a3c'); }
        if (ev === 'press') { sfx.click(); addPop(640, 300, 'PRESS WINS IT!', '#7fd4ff'); }
      }
      g.match.events.length = 0;
    }
    if (g.screen === 'end') sfx.whistle(true);
  }
}

function advanceShootout() {
  const next = afterKick(g);
  rt.flight = null;
  rt.result = null;
  if (next === 'next') rt.phase = 'aim';
  else if (next === 'boost') {
    rt.phase = 'aim';
    rt.commentary = commentaryForRound(g.shootout.round, g.shootout.goals, g.shootout.points);
  }
  else if (next === 'table') rt.phase = 'aim'; // career-table screen
  else if (next === 'end') { rt.phase = 'aim'; sfx.whistle(true); }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!rt.frozen) update(dt);
  render(ctx, g, rt);
  requestAnimationFrame(loop);
}

// Screenshot presets (?shot=action|trivela|career|end|match|start).
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(g, rt, shot);
  if (shot !== 'start') rt.frozen = true;
}

window.__windBender = { g, rt, doShoot, advanceShootout, careerNext };
window.__ready = true;
requestAnimationFrame(loop);
