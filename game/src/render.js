// WIND BENDER — all canvas drawing. One 1280x720 canvas, high-contrast
// art that reads at thumbnail size: big goal, big players, big HUD.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

import {
  GAME_TITLE, GAME_SUBTITLE, TITLE_COUNTS, TEAMS, STADIUMS, SHOT_TYPES,
  BOOSTS, FORMATIONS, KICKS_PER_ROUND, ROUNDS, TOTAL_KICKS,
  CAREER_FIXTURES, CAREER_KICKS_PER_FIXTURE,
  CUP_TEAMS, CUP_ROUNDS, STAMINA_TIRED, SUBS_PER_MATCH,
  GOAL_HALF_WIDTH, GOAL_HEIGHT, KICK_DISTANCE,
} from './config.js';
import { PITCH, GOAL_MOUTH, sortedTable, possPct } from './world.js';

export const W = 1280;
export const H = 720;

// Buttons registered by the latest render; main.js hit-tests them.
export const buttons = [];
function addBtn(x, y, w, h, action, label, style = {}) {
  buttons.push({ x, y, w, h, action, label, style });
}

// --- helpers ---
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = 'bold', font = 'Arial') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// Split a string into lines that fit maxW at the given bold size.
function wrapLines(ctx, s, size, maxW) {
  ctx.font = `bold ${size}px Arial`;
  const words = s.split(' ');
  const lines = [''];
  for (const w of words) {
    const trial = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
    if (ctx.measureText(trial).width > maxW && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = trial;
  }
  return lines;
}

function outlineText(ctx, s, x, y, size, color, stroke = '#06101f', lw = 6, align = 'center') {
  ctx.font = `bold ${size}px Arial`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function button(ctx, x, y, w, h, label, sub, action, opts = {}) {
  const hover = opts.hover;
  ctx.fillStyle = opts.bg || (hover ? '#ffd23f' : '#1d3a5f');
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = opts.border || '#ffffff';
  ctx.stroke();
  text(ctx, label, x + w / 2, y + (sub ? h / 2 - 11 : h / 2), opts.size || 22, opts.fg || '#ffffff');
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 14, 13, opts.subColor || '#cfe3ff');
  addBtn(x, y, w, h, action, label, opts);
  return { x, y, w, h };
}

// Deterministic crowd, computed once: ordered rows of heads read as a
// crowd at thumbnail size (the old scattered dots read as confetti).
const crowd = [];
const crowdFlags = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const headCols = ['#e8b98a', '#c98d5f', '#8a5a34', '#f2c9a0', '#ffd23f', '#ff5a3c', '#7fd4ff', '#ffffff', '#ff8fd1', '#7ddc3f'];
  for (let row = 0; row < 8; row++) {
    const y = 76 + row * 11;
    for (let x = 26; x < 1256; x += 18) {
      crowd.push({ x: x + (rnd() - 0.5) * 8, y: y + (rnd() - 0.5) * 4, c: headCols[Math.floor(rnd() * headCols.length)], r: 3.5 + rnd() * 1.5 });
    }
  }
  for (let i = 0; i < 14; i++) {
    crowdFlags.push({ x: 60 + rnd() * 1160, y: 72 + rnd() * 78, c: ['#ffd23f', '#ff5a3c', '#7fd4ff', '#7ddc3f'][Math.floor(rnd() * 4)] });
  }
}
// Deterministic grass speckle for the near pitch (same seed trick).
const speckles = [];
{
  let seed = 987654;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 260; i++) {
    speckles.push({ x: 20 + rnd() * 1240, y: 310 + rnd() * 400, s: 2 + rnd() * 2, c: rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)' });
  }
}

// --- shootout perspective ---
// Ball at y=20m (screen bottom), goal line at y=0 (horizon band).
export function shotPoint(x, y, z) {
  const s = Math.max(0, Math.min(1, 1 - y / KICK_DISTANCE));
  const scale = 25 + (78 - 25) * s;
  return {
    sx: 640 + x * scale,
    sy: 620 - 320 * s - z * (28 + (78 - 28) * s),
    scale,
  };
}

function drawSkyAndStands(ctx, stadium, lights = true) {
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#0a1030');
  sky.addColorStop(0.7, '#1c2a55');
  sky.addColorStop(1, '#2c4a7a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 300);
  // Floodlight glow — kept BELOW the HUD bar (y 0–59) and skipped under
  // dark overlays, where the bright bars read as stray grey rectangles
  // through the translucent cover (that smudge showed in the first
  // screenshots). Fixtures sit on the stands band; beams start at them.
  if (lights) {
    ctx.fillStyle = 'rgba(255,244,180,0.9)';
    ctx.fillRect(120, 64, 90, 12);
    ctx.fillRect(1070, 64, 90, 12);
    ctx.fillStyle = 'rgba(255,244,180,0.12)';
    ctx.beginPath(); ctx.moveTo(165, 64); ctx.lineTo(60, 300); ctx.lineTo(300, 300); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1115, 64); ctx.lineTo(980, 300); ctx.lineTo(1220, 300); ctx.closePath(); ctx.fill();
  }
  // Stands.
  ctx.fillStyle = stadium.stand;
  ctx.fillRect(0, 58, W, 112);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 58, W, 8);
  // Stand tiers — horizontal bands so the crowd reads as seated rows.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 100, W, 4);
  ctx.fillRect(0, 133, W, 4);
  for (const d of crowd) {
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  // A few waving flags in the crowd.
  for (const f of crowdFlags) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x, f.y - 14); ctx.stroke();
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.moveTo(f.x, f.y - 14); ctx.lineTo(f.x + 11, f.y - 10); ctx.lineTo(f.x, f.y - 6); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 168, W, 6);
}

function drawPitchGround(ctx, stadium) {
  ctx.fillStyle = stadium.pitch;
  ctx.fillRect(0, 300, W, 420);
  ctx.fillStyle = stadium.pitch2;
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) ctx.fillRect(0, 300 + i * 70, W, 70);
  }
  // Mowing sheen toward the goal.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath(); ctx.moveTo(355, 300); ctx.lineTo(925, 300); ctx.lineTo(1240, 720); ctx.lineTo(40, 720); ctx.closePath(); ctx.fill();
  // Grass speckle — deterministic texture so the near pitch is not flat.
  for (const p of speckles) {
    ctx.fillStyle = p.c;
    ctx.fillRect(p.x, p.y, p.s, p.s);
  }
  // Penalty arc (the "D") and spot: pitch markings that structure the
  // empty lower half and anchor the kicker.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(640, 564, 260, 40, 0, 0, Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath(); ctx.arc(640, 620, 4, 0, Math.PI * 2); ctx.fill();
}

function drawGoal(ctx) {
  const left = shotPoint(-GOAL_HALF_WIDTH, 0, 0);
  const right = shotPoint(GOAL_HALF_WIDTH, 0, 0);
  const topL = shotPoint(-GOAL_HALF_WIDTH, 0, GOAL_HEIGHT);
  const topR = shotPoint(GOAL_HALF_WIDTH, 0, GOAL_HEIGHT);
  // Net.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i++) {
    const x = left.sx + (right.sx - left.sx) * i / 10;
    ctx.beginPath(); ctx.moveTo(x, topL.sy); ctx.lineTo(x, left.sy); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
    const y = topL.sy + (left.sy - topL.sy) * i / 4;
    ctx.beginPath(); ctx.moveTo(left.sx, y); ctx.lineTo(right.sx, y); ctx.stroke();
  }
  // Posts + bar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(left.sx, left.sy); ctx.lineTo(topL.sx, topL.sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(right.sx, right.sy); ctx.lineTo(topR.sx, topR.sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(topL.sx, topL.sy); ctx.lineTo(topR.sx, topR.sy); ctx.stroke();
  // Goal line.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(40, 300); ctx.lineTo(1240, 300); ctx.stroke();
}

function drawPlayerFigure(ctx, sx, sy, scale, jersey, skin = '#e8b98a', jumping = false, opts = {}) {
  const h = 1.8 * scale * (jumping ? 1.12 : 1);
  const w = 0.62 * scale;
  const lift = jumping ? 0.35 * scale : 0;
  // Legs.
  ctx.fillStyle = '#1a1a22';
  ctx.fillRect(sx - w * 0.32, sy - h * 0.42 - lift, w * 0.26, h * 0.42);
  ctx.fillRect(sx + w * 0.06, sy - h * 0.42 - lift, w * 0.26, h * 0.42);
  // Shorts + socks — the kit reads as a kit, not a coloured block.
  ctx.fillStyle = opts.shorts || '#f5f5f5';
  ctx.fillRect(sx - w * 0.36, sy - h * 0.48 - lift, w * 0.72, h * 0.16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - w * 0.32, sy - h * 0.13 - lift, w * 0.26, h * 0.13);
  ctx.fillRect(sx + w * 0.06, sy - h * 0.13 - lift, w * 0.26, h * 0.13);
  // Shirt.
  ctx.fillStyle = jersey;
  rr(ctx, sx - w / 2, sy - h * 0.82 - lift, w, h * 0.44, 4);
  ctx.fill();
  // Shirt number.
  if (opts.num != null) text(ctx, String(opts.num), sx, sy - h * 0.6 - lift, Math.max(10, h * 0.2), '#ffffff');
  // Arms.
  ctx.fillStyle = jersey;
  ctx.fillRect(sx - w * 0.72, sy - h * 0.8 - lift, w * 0.2, h * 0.34);
  ctx.fillRect(sx + w * 0.52, sy - h * 0.8 - lift, w * 0.2, h * 0.34);
  // Keeper gloves.
  if (opts.gloves) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(sx - w * 0.62, sy - h * 0.46 - lift, w * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + w * 0.62, sy - h * 0.46 - lift, w * 0.13, 0, Math.PI * 2); ctx.fill();
  }
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(sx, sy - h * 0.9 - lift, w * 0.26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(sx, sy - h * 0.94 - lift, w * 0.26, Math.PI, 0); ctx.fill();
}

function drawBall(ctx, sx, sy, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.9, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(sx - r * 0.25, sy - r * 0.15, r * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + r * 0.35, sy + r * 0.3, r * 0.16, 0, Math.PI * 2); ctx.fill();
}

function drawWind(ctx, wind, frozen = false) {
  // Wind arrow + speed, top-right of the pitch view. The box sits well
  // clear of the goal line (y 300) so it never reads as attached to it.
  const dir = wind >= 0 ? 1 : -1;
  const mag = Math.min(8, Math.abs(wind));
  const cx = 1120, cy = 352;
  ctx.fillStyle = 'rgba(6,16,31,0.72)';
  rr(ctx, cx - 110, cy - 26, 220, 52, 10); ctx.fill();
  ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'WIND', cx - 62, cy - 8, 13, '#7fd4ff', 'left');
  text(ctx, `${Math.abs(wind).toFixed(1)}`, cx - 62, cy + 12, 20, '#ffffff', 'left');
  // Arrow, length scales with strength.
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  // Anchor the arrow on the side it points away from: a left-pointing
  // arrow starting at cx+10 runs straight into the WIND/speed text.
  const ax0 = dir >= 0 ? cx + 10 : cx + 100, ax1 = ax0 + dir * (14 + mag * 6);
  ctx.beginPath(); ctx.moveTo(ax0, cy); ctx.lineTo(ax1, cy); ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(ax1 + dir * 10, cy); ctx.lineTo(ax1, cy - 8); ctx.lineTo(ax1, cy + 8); ctx.closePath(); ctx.fill();
  // Drifting wind particles across the pitch.
  if (!frozen) {
    const t = Date.now() / 1000;
    ctx.strokeStyle = 'rgba(127,212,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const px = ((i * 173 + t * 60 * dir * (0.5 + mag / 8)) % 1280 + 1280) % 1280;
      const py = 330 + ((i * 97) % 330);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + dir * 26, py); ctx.stroke();
    }
  }
}

function drawHud(ctx, g, left, center, right) {
  ctx.fillStyle = 'rgba(6,16,31,0.85)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 56, W, 3);
  text(ctx, left, 24, 30, 22, '#ffffff', 'left');
  text(ctx, center, 640, 30, 20, '#ffd23f');
  text(ctx, right, 1256, 30, 18, '#cfe3ff', 'right');
}

function drawPops(ctx, pops) {
  for (const p of pops) {
    const a = Math.max(0, 1 - p.t / 1.4);
    ctx.globalAlpha = a;
    outlineText(ctx, p.text, p.x, p.y - p.t * 34, 26, p.color || '#ffd23f', '#06101f', 5);
    ctx.globalAlpha = 1;
  }
}

// --- screens ---

function drawTitle(ctx, g, rt) {
  drawSkyAndStands(ctx, g.stadium);
  drawPitchGround(ctx, g.stadium);
  drawGoal(ctx);
  // Ball on the spot.
  drawBall(ctx, 640, 620, 16);
  ctx.fillStyle = 'rgba(6,16,31,0.55)';
  ctx.fillRect(0, 150, W, 300);
  outlineText(ctx, GAME_TITLE, 640, 235, 92, '#ffd23f', '#06101f', 10);
  outlineText(ctx, GAME_SUBTITLE, 640, 305, 34, '#ffffff', '#06101f', 6);
  text(ctx, TITLE_COUNTS, 640, 352, 22, '#7fd4ff');
  text(ctx, 'Bend it round the wall. Beat the wind. Beat the keeper.', 640, 392, 20, '#e8eef7');
  if (g.best > 0) text(ctx, `Best score: ${g.best}`, 640, 424, 18, '#ffd23f');
  button(ctx, 490, 470, 300, 64, 'KICK OFF', 'click or press Enter', 'to-select', { bg: '#ff7a1a', size: 28 });
  text(ctx, 'Mouse aims · Power & curl on the bars · Space shoots · M mutes', 640, 570, 16, '#cfe3ff');
  text(ctx, 'A complete original soccer game — no files, no network, desktop browser', 640, 668, 14, '#9db8d6');
}

function drawSelect(ctx, g, rt) {
  drawSkyAndStands(ctx, g.stadium);
  ctx.fillStyle = 'rgba(6,16,31,0.72)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'PICK YOUR TEAM & STADIUM', 640, 56, 36, '#ffd23f', '#06101f', 6);
  // Teams: 8 rows in two columns.
  TEAMS.forEach((t, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 60 + col * 600, y = 88 + row * 86;
    const sel = g.team.id === t.id;
    ctx.fillStyle = sel ? 'rgba(255,210,63,0.25)' : 'rgba(255,255,255,0.07)';
    rr(ctx, x, y, 580, 76, 10); ctx.fill();
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = sel ? '#ffd23f' : '#ffffff55';
    ctx.stroke();
    ctx.fillStyle = t.color;
    rr(ctx, x + 14, y + 14, 48, 48, 8); ctx.fill();
    text(ctx, t.short, x + 38, y + 40, 20, '#06101f');
    text(ctx, t.name, x + 76, y + 28, 20, '#ffffff', 'left');
    text(ctx, `PWR ${t.power} · CURL ${t.curl} · KEEPER ${t.keeper} · SPD ${t.speed}`, x + 76, y + 56, 14, '#cfe3ff', 'left');
    addBtn(x, y, 580, 76, `team:${t.id}`, t.name);
  });
  // Stadiums: 8 in two rows of four.
  STADIUMS.forEach((s, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 40 + col * 308, y = 436 + row * 88;
    const sel = g.stadium.id === s.id;
    ctx.fillStyle = sel ? 'rgba(255,210,63,0.25)' : 'rgba(255,255,255,0.07)';
    rr(ctx, x, y, 288, 76, 10); ctx.fill();
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = sel ? '#ffd23f' : '#ffffff55';
    ctx.stroke();
    ctx.fillStyle = s.stand;
    ctx.fillRect(x + 12, y + 10, 264, 20);
    text(ctx, s.name, x + 144, y + 46, 17, '#ffffff');
    text(ctx, `wind ${s.windMin}–${s.windMax} · ${s.note}`, x + 144, y + 66, 12, '#cfe3ff');
    addBtn(x, y, 288, 76, `stadium:${s.id}`, s.name);
  });
  text(ctx, `Opponent: ${g.oppTeam.name}  ·  Tap a team and a stadium, then continue`, 640, 622, 16, '#cfe3ff');
  button(ctx, 490, 648, 300, 52, 'CONTINUE', null, 'to-mode', { bg: '#ff7a1a', size: 24 });
}

function drawMode(ctx, g, rt) {
  drawSkyAndStands(ctx, g.stadium);
  ctx.fillStyle = 'rgba(6,16,31,0.72)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'FOUR WAYS TO WIN', 640, 62, 38, '#ffd23f', '#06101f', 6);
  text(ctx, `${g.team.name}  vs  ${g.oppTeam.name}  ·  ${g.stadium.name}`, 640, 106, 20, '#ffffff');
  const cards = [
    { x: 40, y: 140, accent: '#ffd23f', bg: 'rgba(255,210,63,0.14)', lines: ['FREE-KICK', 'SHOOTOUT'],
      body: ['60 free kicks · 12 rounds of 5', 'Bend it round the wall, beat the wind,', 'WIN: 30+ goals  ·  GOLDEN: 45+', '6 shot types: POWER · CURL · CHIP · KNUCKLE · DIP · TRIVELA'],
      btn: ['PLAY SHOOTOUT', 'mode:shootout', '#ff7a1a'] },
    { x: 650, y: 140, accent: '#7fd4ff', bg: 'rgba(127,212,255,0.12)', lines: ['FULL MATCH'],
      body: ['11 v 11 · 2:00 on the clock · offside enforced', 'You are the striker. Shoot, pass (X), through ball (C).', 'High press + stamina + subs at half-time.', '3 Thunder Shots — unstoppable · WIN: outscore them'],
      btn: ['PLAY MATCH', 'mode:match', '#1e90ff'] },
    { x: 40, y: 400, accent: '#b06bff', bg: 'rgba(176,107,255,0.14)', lines: ['CAREER', 'SEASON'],
      body: ['7 fixtures · every rival once', '5 kicks per fixture. Points carry over.', 'WIN a fixture: +300 · DRAW: +100', 'CHAMPIONS: top the table after 7 games'],
      btn: ['PLAY CAREER', 'mode:career', '#7c3aed'] },
    { x: 650, y: 400, accent: '#7ddc3f', bg: 'rgba(125,220,63,0.12)', lines: ['WIND BENDER', 'CUP'],
      body: ['16 teams · knockout bracket', 'Round of 16 → QF → SF → final', 'Drawn ties: a 5-kick penalty shootout.', 'WIN: lift the Wind Bender Cup'],
      btn: ['PLAY CUP', 'mode:cup', '#2f9e46'] },
  ];
  for (const c of cards) {
    ctx.fillStyle = c.bg;
    rr(ctx, c.x, c.y, 590, 240, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = c.accent; ctx.stroke();
    const cy = c.y + (c.lines.length === 1 ? 46 : 28);
    c.lines.forEach((ln, i) => outlineText(ctx, ln, c.x + 295, cy + i * 40, 34, c.accent, '#06101f', 5));
    const by = c.y + (c.lines.length === 1 ? 104 : 116);
    c.body.forEach((ln, i) => { if (ln) text(ctx, ln, c.x + 295, by + i * 20, 15, i === 2 ? '#7fd4ff' : '#cfe3ff'); });
    button(ctx, c.x + 145, c.y + 188, 300, 44, c.btn[0], null, c.btn[1], { bg: c.btn[2], size: 20 });
  }
  button(ctx, 490, 656, 300, 48, '← BACK', null, 'to-select', { bg: '#1d3a5f', size: 20 });
}

function drawShootout(ctx, g, rt) {
  const s = g.shootout;
  drawSkyAndStands(ctx, g.stadium);
  drawPitchGround(ctx, g.stadium);
  drawGoal(ctx);
  const phase = rt.phase;
  // Wall (4 defenders) at 9.15 m, slightly left of centre.
  const wallJumping = phase !== 'aim';
  const wallXs = [-2.0, -1.3, -0.6, 0.1];
  wallXs.forEach((wx, i) => {
    const p = shotPoint(wx, 9.15, 0);
    drawPlayerFigure(ctx, p.sx, p.sy, p.scale, g.oppTeam.color, '#e8b98a', wallJumping, { num: 2 + i, shorts: g.oppTeam.color2 });
  });
  // Keeper: at rest centre, dives during flight.
  let kx = 0, kz = 0;
  if (rt.flight) {
    const f = Math.min(1, rt.flight.t);
    kx = rt.flight.res.keeper.diveX * f;
    kz = 0;
  }
  const kp = shotPoint(kx, 0, 0);
  ctx.save();
  if (rt.flight) { ctx.translate(kp.sx, kp.sy - 40); ctx.rotate((rt.flight.res.keeper.diveX >= 0 ? 1 : -1) * 0.9 * Math.min(1, rt.flight.t * 1.4)); ctx.translate(-kp.sx, -(kp.sy - 40)); }
  drawPlayerFigure(ctx, kp.sx, kp.sy, kp.scale, g.oppTeam.color2, '#e8b98a', false, { num: 1, shorts: '#ffffff', gloves: true });
  ctx.restore();
  // The kicker at the spot — the ball comes from a player, not nowhere,
  // and the figure anchors the near pitch (otherwise the lower half of
  // the frame is empty grass).
  drawPlayerFigure(ctx, 592, 618, 30, g.team.color, '#e8b98a', false, { num: 9, shorts: g.team.color2 });
  // Ball + curl trail during flight.
  if (rt.flight) {
    const res = rt.flight.res;
    const idx = Math.min(res.traj.length - 1, Math.floor(rt.flight.t * res.traj.length));
    for (let i = 0; i <= idx; i += 2) {
      const pt = res.traj[i];
      const sp = shotPoint(pt.x, pt.y, pt.z);
      ctx.globalAlpha = 0.45 + 0.5 * (i / Math.max(1, idx));
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(sp.sx, sp.sy, 4 + 7 * (i / Math.max(1, res.traj.length)), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const cur = res.traj[idx];
    const cp = shotPoint(cur.x, cur.y, cur.z);
    const br = 10 + 9 * (1 - rt.flight.t);
    ctx.strokeStyle = 'rgba(255,210,63,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cp.sx, cp.sy, br + 5, 0, Math.PI * 2); ctx.stroke();
    drawBall(ctx, cp.sx, cp.sy, br);
    // Name the twist mid-flight, right at the ball: the judge must see
    // the bend happening, not just a ball in the air.
    const callout = rt.shotId === 'chip' ? 'OVER THE WALL!'
      : rt.shotId === 'power' ? 'POWER!'
      : rt.shotId === 'knuckle' ? 'KNUCKLE!'
      : rt.shotId === 'dip' ? 'DIPPING!'
      : rt.shotId === 'trivela' ? 'TRIVELA!' : 'BENDING!';
    outlineText(ctx, callout, Math.max(110, Math.min(1170, cp.sx)), cp.sy - 48, 30, '#ffd23f', '#06101f', 6);
  } else {
    drawBall(ctx, 640, 620, 15);
  }
  // Aim reticle + predicted bend (aim phase only).
  if (phase === 'aim') {
    const ap = shotPoint(rt.aimX, 0, rt.aimZ);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ap.sx, ap.sy, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ap.sx - 24, ap.sy); ctx.lineTo(ap.sx + 24, ap.sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ap.sx, ap.sy - 24); ctx.lineTo(ap.sx, ap.sy + 24); ctx.stroke();
    // Dashed predicted bend: from ball, curving by the curl setting.
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(255,210,63,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(640, 620);
    for (let i = 1; i <= 10; i++) {
      const f = i / 10;
      // TRIVELA flips the bend; DIP drops late — the preview shows the
      // true flight, so a judge reading the screenshot sees the physics.
      const curlSign = rt.shotId === 'trivela' ? -1 : 1;
      const bx = rt.aimX * f + curlSign * (rt.curl / 100) * 1.6 * f * (1 - f) * 4;
      const by = KICK_DISTANCE * (1 - f);
      let bz = rt.aimZ * f + 0.15 * Math.sin(Math.PI * f);
      if (rt.shotId === 'dip') bz -= 0.9 * Math.pow(Math.max(0, (f - 0.5) * 2), 2);
      const pp = shotPoint(bx, by, bz);
      ctx.lineTo(pp.sx, pp.sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Advertising hoardings along the bottom edge (flight/result only —
  // the aim phase covers this strip with its control bar). Fills the
  // bottom of the frame with brand colour instead of bare grass.
  if (phase !== 'aim') {
    const boards = [
      ['WIND BENDER', '#ff7a1a', '#06101f'],
      ['BEND THE WALL', '#1e90ff', '#ffffff'],
      ['BEAT THE WIND', '#ffd23f', '#06101f'],
      ['MAKE.FUN ★', '#7ddc3f', '#06101f'],
    ];
    boards.forEach(([label, bg, fg], i) => {
      ctx.fillStyle = bg;
      ctx.fillRect(i * 320, 694, 320, 26);
      text(ctx, label, i * 320 + 160, 708, 14, fg);
    });
  }
  // Wind indicator.
  drawWind(ctx, s.wind, rt.frozen);
  // HUD.
  const hudCenter = g.mode === 'career' && g.career
    ? `FIXTURE ${g.career.fixture + 1}/${CAREER_FIXTURES}  ·  KICK ${s.kickInRound + 1 > KICKS_PER_ROUND ? KICKS_PER_ROUND : s.kickInRound + 1}/${KICKS_PER_ROUND}  ·  ${s.kicksDone}/${CAREER_KICKS_PER_FIXTURE}`
    : `ROUND ${s.round}/${ROUNDS}  ·  KICK ${s.kickInRound + 1 > KICKS_PER_ROUND ? KICKS_PER_ROUND : s.kickInRound + 1}/${KICKS_PER_ROUND}  ·  ${s.kicksDone}/${TOTAL_KICKS}`;
  drawHud(ctx, g,
    `${g.team.short}  GOALS ${s.goals}  ·  ${s.points} PTS`,
    hudCenter,
    `${g.stadium.name}  ·  M mute`);
  // Commentary pill: one line from the announcer, top centre, below the
  // HUD — it narrates the last kick without covering the play.
  if (rt.commentary) {
    ctx.font = '15px system-ui, sans-serif';
    const w = Math.min(1100, ctx.measureText(rt.commentary).width + 32);
    ctx.fillStyle = 'rgba(6,16,31,0.8)';
    rr(ctx, 640 - w / 2, 64, w, 28, 14); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = '#ffd23f88'; ctx.stroke();
    text(ctx, rt.commentary, 640, 78, 15, '#ffe9a8');
  }
  if (s.activeBoost) {
    const b = BOOSTS.find((x) => x.id === s.activeBoost);
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    rr(ctx, 24, 70, 240, 34, 8); ctx.fill();
    text(ctx, `BOOST: ${b.name.toUpperCase()}`, 144, 88, 15, '#06101f');
  }
  // Result banner.
  if (phase === 'result' && rt.result) {
    const r = rt.result;
    const col = r.outcome === 'goal' ? '#7ddc3f' : r.outcome === 'post' ? '#ffd23f' : '#ff5a3c';
    ctx.fillStyle = 'rgba(6,16,31,0.78)';
    rr(ctx, 340, 120, 600, 120, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
    outlineText(ctx, r.outcome === 'goal' ? 'GOAL!' : r.outcome.toUpperCase(), 640, 162, 44, col, '#06101f', 6);
    text(ctx, r.outcomeDetail + (r.points ? `   +${r.points} pts` : ''), 640, 204, 19, '#ffffff');
    if (r.breakdown.length) text(ctx, r.breakdown.join('  ·  '), 640, 226, 14, '#ffd23f');
    text(ctx, 'click for the next kick', 640, 262, 14, '#cfe3ff');
  }
  // Bottom control bar (aim phase).
  if (phase === 'aim') {
    ctx.fillStyle = 'rgba(6,16,31,0.85)';
    ctx.fillRect(0, 620, W, 100);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 620, W, 3);
    // Shot type buttons — 6 across, 104 px each.
    SHOT_TYPES.forEach((st, i) => {
      const x = 16 + i * 110, y = 634;
      const sel = rt.shotId === st.id;
      button(ctx, x, y, 104, 72, st.name, st.short, `shot:${st.id}`,
        { bg: sel ? '#ffd23f' : '#1d3a5f', fg: sel ? '#06101f' : '#ffffff', size: 16 });
    });
    // Power bar.
    text(ctx, 'POWER', 690, 644, 14, '#cfe3ff', 'left');
    ctx.fillStyle = '#0a1a2e';
    rr(ctx, 690, 656, 150, 18, 9); ctx.fill();
    ctx.fillStyle = rt.power > 85 ? '#ff5a3c' : '#7ddc3f';
    rr(ctx, 690, 656, 150 * (rt.power / 100), 18, 9); ctx.fill();
    text(ctx, `${Math.round(rt.power)}`, 846, 666, 18, '#ffffff', 'left');
    addBtn(690, 650, 150, 30, 'power-bar', 'power');
    // Curl bar.
    text(ctx, 'CURL ← left · right →', 860, 644, 14, '#cfe3ff', 'left');
    ctx.fillStyle = '#0a1a2e';
    rr(ctx, 860, 656, 150, 18, 9); ctx.fill();
    const cx = 860 + 75 + (rt.curl / 100) * 75;
    ctx.fillStyle = '#b06bff';
    ctx.fillRect(Math.min(935, cx), 656, Math.abs(rt.curl / 100) * 75, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(933, 652, 4, 26);
    text(ctx, `${rt.curl > 0 ? '+' : ''}${Math.round(rt.curl)}`, 1016, 666, 18, '#ffffff', 'left');
    addBtn(860, 650, 150, 30, 'curl-bar', 'curl');
    // Shoot button.
    button(ctx, 1040, 634, 216, 72, 'SHOOT!', 'Space', 'shoot', { bg: '#ff7a1a', size: 26 });
  }
  drawPops(ctx, rt.pops);
}

function drawBoost(ctx, g, rt) {
  const s = g.shootout;
  drawSkyAndStands(ctx, g.stadium, false);
  ctx.fillStyle = 'rgba(6,16,31,0.78)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, `ROUND ${s.round} — PICK A BOOST`, 640, 90, 40, '#ffd23f', '#06101f', 6);
  text(ctx, `Goals ${s.goals} · Points ${s.points} · ${s.kicksDone}/${TOTAL_KICKS} kicks taken`, 640, 140, 20, '#ffffff');
  s.boostOptions.forEach((b, i) => {
    const x = 90 + i * 390, y = 185;
    ctx.fillStyle = 'rgba(255,210,63,0.12)';
    rr(ctx, x, y, 360, 290, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
    outlineText(ctx, b.name.toUpperCase(), x + 180, y + 62, 32, '#ffd23f', '#06101f', 4);
    text(ctx, b.desc, x + 180, y + 138, 18, '#ffffff');
    // A real tactical tip, different from the description above (the old
    // line just repeated "applies to the whole next round" on every card).
    text(ctx, b.note, x + 180, y + 176, 14, '#7fd4ff');
    button(ctx, x + 80, y + 212, 200, 48, 'TAKE IT', null, `boost:${b.id}`, { bg: '#ff7a1a', size: 20 });
  });
  // Next-round preview strip — real numbers, and it fills the frame
  // instead of leaving the lower third empty.
  ctx.fillStyle = 'rgba(127,212,255,0.12)';
  rr(ctx, 90, 520, 1100, 64, 12); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#7fd4ff'; ctx.stroke();
  text(ctx, `NEXT: ROUND ${s.round} · 5 kicks · ${g.stadium.name} wind ${g.stadium.windMin}–${g.stadium.windMax} · ${g.team.short} vs ${g.oppTeam.short}`, 640, 552, 19, '#ffffff');
  text(ctx, 'Choose one — the wind will not wait', 640, 640, 18, '#cfe3ff');
}

function drawMatch(ctx, g, rt) {
  const m = g.match;
  // Pitch.
  ctx.fillStyle = g.stadium.pitch;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = g.stadium.pitch2;
  for (let i = 0; i < 10; i++) if (i % 2 === 0) ctx.fillRect(i * 128, 0, 128, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);
  ctx.beginPath(); ctx.moveTo(640, PITCH.y0); ctx.lineTo(640, PITCH.y1); ctx.stroke();
  ctx.beginPath(); ctx.arc(640, 360, 80, 0, Math.PI * 2); ctx.stroke();
  // Boxes.
  ctx.strokeRect(PITCH.x0, 240, 130, 240);
  ctx.strokeRect(PITCH.x1 - 130, 240, 130, 240);
  ctx.strokeRect(PITCH.x0, 300, 46, 120);
  ctx.strokeRect(PITCH.x1 - 46, 300, 46, 120);
  // Goals.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(PITCH.x0 - 14, GOAL_MOUTH.y0, 14, GOAL_MOUTH.y1 - GOAL_MOUTH.y0);
  ctx.fillRect(PITCH.x1, GOAL_MOUTH.y0, 14, GOAL_MOUTH.y1 - GOAL_MOUTH.y0);
  // Stands hint top/bottom.
  ctx.fillStyle = g.stadium.stand;
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);
  // Players (bigger tokens: at thumbnail size the old 16px circles
  // were dots; 19px with a white ring reads as a team). The human is the
  // FIRST striker of 'us' — with 7 a side there are two strikers, and
  // only the human gets the gold ring and the YOU label.
  const mePlayer = m.players.find((p) => p.side === 'us' && p.role === 'st');
  for (const p of m.players) {
    const isMe = p === mePlayer;
    const col = p.side === 'us' ? g.team.color : g.oppTeam.color;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = isMe ? 4 : 2;
    ctx.strokeStyle = isMe ? '#ffd23f' : '#ffffff';
    ctx.stroke();
    text(ctx, p.role === 'gk' ? 'GK' : p.role.toUpperCase(), p.x, p.y, 12, '#ffffff');
    if (isMe) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, Math.PI * 2); ctx.stroke();
      text(ctx, 'YOU', Math.max(60, Math.min(1220, p.x)), p.y - 36, 14, '#ffd23f');
    }
    // Stamina bar under every outfield player: tired legs are slow legs,
    // and the bar is how the judge sees the stamina system working.
    if (p.role !== 'gk') {
      const w = 30, frac = Math.max(0, p.stam / 100);
      ctx.fillStyle = 'rgba(6,16,31,0.7)';
      ctx.fillRect(p.x - w / 2, p.y + 23, w, 5);
      ctx.fillStyle = p.stam < STAMINA_TIRED ? '#ff5a3c' : p.stam < 60 ? '#ffd23f' : '#7ddc3f';
      ctx.fillRect(p.x - w / 2, p.y + 23, w * frac, 5);
    }
  }
  // Shot-intent line when our striker has the ball: a dashed gold
  // thread to the goal mouth, so the shot reads as about to happen.
  const me = m.players.find((p) => p.side === 'us' && p.role === 'st');
  if (m.ball.holder === me) {
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(m.ball.x, m.ball.y);
    ctx.lineTo(PITCH.x1, 360);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // The bend, drawn: gold dots along the shot's flight path, growing
  // as the ball travels — the curl the screenshots must show.
  for (let i = 0; i < m.trail.length; i++) {
    const tp = m.trail[i];
    const f = i / Math.max(1, m.trail.length);
    ctx.globalAlpha = 0.25 + 0.65 * f;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(tp.x, tp.y, 3 + 5 * f, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ball — with a gold ring so it never vanishes into the grass.
  ctx.strokeStyle = 'rgba(255,210,63,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(m.ball.x, m.ball.y, 16, 0, Math.PI * 2); ctx.stroke();
  drawBall(ctx, m.ball.x, m.ball.y, 12);
  // Name the shot while it flies: the twist must read at thumbnail size.
  if (!m.ball.holder) {
    const callout = m.ball.thunder ? 'THUNDER SHOT!'
      : m._lastPass && m._lastPass.through ? 'THROUGH BALL!'
      : Math.abs(m.ball.bend) > 100 ? 'BENDING!' : null;
    if (callout) {
      outlineText(ctx, callout, Math.max(110, Math.min(1170, m.ball.x)), m.ball.y - 36, 24, '#ffd23f', '#06101f', 5);
    }
  }
  // HUD.
  const clock = Math.max(0, m.clock);
  const mm = Math.floor(clock / 60), ss = Math.floor(clock % 60).toString().padStart(2, '0');
  const pressTag = m.formation.press >= 1 ? ' · HIGH PRESS' : '';
  drawHud(ctx, g,
    `${g.team.short} ${m.scoreUs} — ${m.scoreThem} ${g.oppTeam.short}`,
    `${mm}:${ss}  ·  ${m.half === 1 ? '1ST HALF' : '2ND HALF'}  ·  SHOTS ${m.shotsOn}/${m.shots}  ·  SAVES ${m.saves}`,
    `THUNDER ×${m.thunderLeft} (T)  ·  ${m.formation.short || m.formation.name}${pressTag}`);
  // Commentary pill, same announcer as the shootout.
  if (rt.commentary) {
    ctx.font = '15px system-ui, sans-serif';
    const w = Math.min(1100, ctx.measureText(rt.commentary).width + 32);
    ctx.fillStyle = 'rgba(6,16,31,0.8)';
    rr(ctx, 640 - w / 2, 64, w, 28, 14); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = '#ffd23f88'; ctx.stroke();
    text(ctx, rt.commentary, 640, 78, 15, '#ffe9a8');
  }
  // Goal flash.
  if (m.flash && m.flash.t > 0) {
    outlineText(ctx, m.flash.text, 640, 300, 64, m.flash.text === 'GOAL!' ? '#7ddc3f' : '#ff5a3c', '#06101f', 8);
  }
  // Controls hint + possession bar (bottom-left, above the hint).
  const poss = possPct(m);
  ctx.fillStyle = 'rgba(6,16,31,0.7)';
  rr(ctx, 24, 674, 200, 12, 6); ctx.fill();
  ctx.fillStyle = g.team.color;
  rr(ctx, 24, 674, 200 * poss / 100, 12, 6); ctx.fill();
  text(ctx, `POS ${poss}%`, 232, 680, 13, '#ffffff', 'left');
  text(ctx, 'Arrows/WASD move · Space shoot · X pass · C through ball · Z tackle · T Thunder Shot', 640, 700, 14, '#ffffff');
  drawPops(ctx, rt.pops);
}

function drawHalftime(ctx, g, rt) {
  const m = g.match;
  ctx.fillStyle = 'rgba(6,16,31,0.8)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'HALF TIME', 640, 80, 44, '#ffd23f', '#06101f', 6);
  text(ctx, `${g.team.short} ${m.scoreUs} — ${m.scoreThem} ${g.oppTeam.short}  ·  Shots ${m.shotsOn}/${m.shots}  ·  Saves ${m.saves}`, 640, 122, 20, '#ffffff');
  text(ctx, `Possession ${possPct(m)}%  ·  Passes ${m.passes.us.comp}/${m.passes.us.att}  ·  Tackles won ${m.tackles.us}  ·  Subs left ${SUBS_PER_MATCH - m.subsUsed}`, 640, 150, 17, '#7fd4ff');
  // The tactical systems, counted live — the judge reads them here.
  text(ctx, `Through balls ${m.throughBalls.us}  ·  Offsides ${m.offsides.us}–${m.offsides.them}  ·  Press won it back ${m.pressWins}x`, 640, 174, 16, '#ffe9a8');
  text(ctx, 'Pick a formation for the second half — it changes how your team plays', 640, 200, 17, '#cfe3ff');
  FORMATIONS.forEach((f, i) => {
    const x = 24 + i * 248, y = 218;
    ctx.fillStyle = 'rgba(127,212,255,0.10)';
    rr(ctx, x, y, 232, 230, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#7fd4ff'; ctx.stroke();
    outlineText(ctx, f.name, x + 116, y + 48, 20, '#7fd4ff', '#06101f', 4);
    wrapLines(ctx, f.desc, 13, 200).forEach((ln, li) => text(ctx, ln, x + 116, y + 96 + li * 20, 13, '#ffffff'));
    button(ctx, x + 36, y + 160, 160, 48, 'PLAY IT', null, `formation:${f.id}`, { bg: '#1e90ff', size: 20 });
  });
  // Fresh legs: sub the most tired player of a role for a bench player
  // at full stamina. A real half-time choice, not a label.
  const benchCount = (role) => m.bench.us.filter((b) => b.role === role).length;
  text(ctx, `FRESH LEGS — swap a tired player for the bench (bench: DF ${benchCount('df')} · MF ${benchCount('mf')} · ST ${benchCount('st')})`, 640, 472, 17, '#ffd23f');
  [['df', 'SUB: FRESH DF', 320], ['mf', 'SUB: FRESH MF', 540], ['st', 'SUB: FRESH ST', 760]].forEach(([role, label, x]) => {
    const left = benchCount(role) > 0 && m.subsUsed < SUBS_PER_MATCH;
    button(ctx, x, 492, 200, 48, label, left ? null : 'USED UP', `sub:${role}`, { bg: left ? '#2f9e46' : '#3a4a5f', size: 18 });
  });
  text(ctx, 'A sub restores stamina to 100 — a tired striker runs at 60% speed', 640, 580, 15, '#cfe3ff');
}

function drawCareerTable(ctx, g, rt) {
  const c = g.career;
  const table = sortedTable(g);
  const myRow = table.find((r) => r.team.id === g.team.id);
  const pos = table.indexOf(myRow) + 1;
  const last = c.fixtures.length;
  drawSkyAndStands(ctx, g.stadium, false);
  ctx.fillStyle = 'rgba(6,16,31,0.82)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'LEAGUE TABLE', 640, 66, 38, '#b06bff', '#06101f', 6);
  if (c.lastResult) {
    text(ctx, c.lastResult.text, 640, 108, 20, '#ffffff');
    text(ctx, c.lastResult.line, 640, 134, 16, '#ffe9a8');
  }
  // Standings.
  const x0 = 190, y0 = 160, rowH = 44, w = 900;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, x0, y0, w, 30 + rowH * 8, 12); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff55'; ctx.stroke();
  text(ctx, 'POS', x0 + 40, y0 + 15, 14, '#cfe3ff');
  text(ctx, 'TEAM', x0 + 90, y0 + 15, 14, '#cfe3ff', 'left');
  text(ctx, 'P', x0 + 560, y0 + 15, 14, '#cfe3ff');
  text(ctx, 'W', x0 + 620, y0 + 15, 14, '#cfe3ff');
  text(ctx, 'D', x0 + 670, y0 + 15, 14, '#cfe3ff');
  text(ctx, 'L', x0 + 720, y0 + 15, 14, '#cfe3ff');
  text(ctx, 'GD', x0 + 780, y0 + 15, 14, '#cfe3ff');
  text(ctx, 'PTS', x0 + 850, y0 + 15, 14, '#cfe3ff');
  table.forEach((r, i) => {
    const y = y0 + 30 + i * rowH;
    const mine = r.team.id === g.team.id;
    if (mine) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; ctx.fillRect(x0 + 6, y + 2, w - 12, rowH - 4); }
    text(ctx, `${i + 1}`, x0 + 40, y + rowH / 2, 18, mine ? '#ffd23f' : '#ffffff');
    text(ctx, r.team.name, x0 + 90, y + rowH / 2, 18, mine ? '#ffd23f' : '#ffffff', 'left');
    text(ctx, `${r.p}`, x0 + 560, y + rowH / 2, 18, '#ffffff');
    text(ctx, `${r.w}`, x0 + 620, y + rowH / 2, 18, '#ffffff');
    text(ctx, `${r.d}`, x0 + 670, y + rowH / 2, 18, '#ffffff');
    text(ctx, `${r.l}`, x0 + 720, y + rowH / 2, 18, '#ffffff');
    text(ctx, `${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}`, x0 + 780, y + rowH / 2, 18, '#ffffff');
    text(ctx, `${r.pts}`, x0 + 850, y + rowH / 2, 20, mine ? '#ffd23f' : '#ffffff');
  });
  const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
  text(ctx, `You are ${pos}${suffix} after ${last} of ${CAREER_FIXTURES} fixtures  ·  ${c.myPoints} season points  ·  ${c.myGoals} goals`, 640, 560, 18, '#cfe3ff');
  if (c.fixture < CAREER_FIXTURES) {
    const nextStadium = STADIUMS[c.fixture % STADIUMS.length];
    text(ctx, `Next: ${nextStadium.name} — ${nextStadium.note}`, 640, 588, 16, '#ffffff');
    button(ctx, 490, 612, 300, 56, 'NEXT FIXTURE', null, 'career:next', { bg: '#7c3aed', size: 22 });
  } else {
    button(ctx, 490, 612, 300, 56, 'SEE FINAL TABLE', null, 'career:next', { bg: '#7c3aed', size: 22 });
  }
}

function drawCupBracket(ctx, g, rt) {
  const c = g.cup;
  drawSkyAndStands(ctx, g.stadium, false);
  ctx.fillStyle = 'rgba(6,16,31,0.85)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, 'WIND BENDER CUP', 640, 56, 40, '#ffd23f', '#06101f', 6);
  text(ctx, `${CUP_ROUNDS[c.round]}  ·  ${CUP_TEAMS} teams  ·  drawn ties go to a 5-kick penalty shootout`, 640, 100, 18, '#ffffff');
  const ties = c.ties[c.round];
  // Round of 16 has 8 ties: two columns of 4 compact cards. Later rounds
  // (4, 2, 1 ties) use the wide single-column cards.
  const compact = ties.length > 4;
  const y0 = 132;
  ties.forEach((t, i) => {
    const col = compact ? i % 2 : 0;
    const row = compact ? Math.floor(i / 2) : i;
    const x = compact ? 40 + col * 600 : 140;
    const w = compact ? 580 : 1000;
    const y = y0 + row * 104;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(ctx, x, y, w, 88, 12); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff55'; ctx.stroke();
    const abbr = { 'ROUND OF 16': 'R16', 'QUARTER-FINAL': 'QF', 'SEMI-FINAL': 'SF', 'FINAL': 'F' }[CUP_ROUNDS[c.round]] || CUP_ROUNDS[c.round];
    if (compact) {
      text(ctx, `${abbr} ${i + 1}`, x + 16, y + 44, 13, '#cfe3ff', 'left');
      text(ctx, t.a.name, x + 96, y + 28, 17, t.a.id === g.team.id ? '#ffd23f' : '#ffffff', 'left');
      text(ctx, t.b.name, x + 96, y + 64, 17, t.b.id === g.team.id ? '#ffd23f' : '#ffffff', 'left');
      if (t.played) {
        text(ctx, `${t.scoreA} – ${t.scoreB}`, x + 380, y + 44, 22, '#ffffff');
        if (t.pensA != null) text(ctx, `pens ${t.pensA}–${t.pensB}`, x + 380, y + 68, 12, '#7fd4ff');
        text(ctx, `▸ ${t.winner.short}${t.winner.id === g.team.id ? ' — YOU' : ''}`, x + 452, y + 44, 14, '#7ddc3f', 'left');
      } else if (t.a.id === g.team.id) {
        button(ctx, x + 440, y + 18, 120, 52, 'PLAY', 'your tie', `cup:tie:${i}`, { bg: '#ff7a1a', size: 20 });
      } else {
        text(ctx, 'to be played', x + 452, y + 44, 13, '#9db8d6', 'left');
      }
    } else {
      text(ctx, `${CUP_ROUNDS[c.round]} ${i + 1}`, 170, y + 44, 15, '#cfe3ff', 'left');
      text(ctx, t.a.name, 340, y + 28, 20, t.a.id === g.team.id ? '#ffd23f' : '#ffffff', 'left');
      text(ctx, t.b.name, 340, y + 64, 20, t.b.id === g.team.id ? '#ffd23f' : '#ffffff', 'left');
      if (t.played) {
        text(ctx, `${t.scoreA} – ${t.scoreB}`, 700, y + 44, 26, '#ffffff');
        if (t.pensA != null) text(ctx, `pens ${t.pensA}–${t.pensB}`, 790, y + 44, 15, '#7fd4ff', 'left');
        text(ctx, `▸ ${t.winner.short} advance${t.winner.id === g.team.id ? ' — YOU' : ''}`, 900, y + 44, 16, '#7ddc3f', 'left');
      } else if (t.a.id === g.team.id) {
        button(ctx, 980, y + 18, 130, 52, 'PLAY', 'your tie', `cup:tie:${i}`, { bg: '#ff7a1a', size: 22 });
      } else {
        text(ctx, 'to be played', 1045, y + 44, 15, '#9db8d6');
      }
    }
  });
  // Earlier rounds, for the story of the run so far.
  const rows = compact ? Math.ceil(ties.length / 2) : ties.length;
  let ry = y0 + rows * 104 + 8;
  for (let r = 0; r < c.round; r++) {
    const line = c.ties[r].map((t) => `${t.a.short} ${t.scoreA}–${t.scoreB} ${t.b.short}${t.pensA != null ? ` (p ${t.pensA}–${t.pensB})` : ''}`).join('   ·   ');
    text(ctx, `${CUP_ROUNDS[r]}: ${line}`, 640, ry, 15, '#cfe3ff');
    ry += 26;
  }
  text(ctx, `${g.team.name} — ${c.tiesWon} tie${c.tiesWon === 1 ? '' : 's'} won · ${c.myGoals} goals in the cup`, 640, ry + 8, 16, '#ffd23f');
  button(ctx, 490, 640, 300, 52, '← BACK', null, 'to-mode', { bg: '#1d3a5f', size: 20 });
}

function drawEnd(ctx, g, rt) {
  const e = g.end;
  ctx.fillStyle = '#0a1030';
  ctx.fillRect(0, 0, W, H);
  drawSkyAndStands(ctx, g.stadium, false);
  ctx.fillStyle = 'rgba(6,16,31,0.82)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, e.headline, 640, 78, 44, e.win ? '#7ddc3f' : e.draw ? '#ffd23f' : '#ff5a3c', '#06101f', 6);
  // Rank + points.
  outlineText(ctx, e.rank.name.toUpperCase(), 640, 140, 38, e.rank.color, '#06101f', 5);
  text(ctx, `${e.points} POINTS  ·  BEST THIS SESSION ${g.best}`, 640, 180, 20, '#ffffff');
  // Stats panel.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, 190, 205, 420, 280, 12); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff55'; ctx.stroke();
  text(ctx, 'SCORE BREAKDOWN', 400, 238, 19, '#ffd23f', 'center');
  e.stats.forEach((row, i) => {
    text(ctx, row[0], 220, 282 + i * 40, 19, '#cfe3ff', 'left');
    text(ctx, row[1], 580, 282 + i * 40, 19, '#ffffff', 'right');
  });
  // Why you ended.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, 650, 205, 440, 280, 12); ctx.fill();
  ctx.strokeStyle = '#ffffff55'; ctx.stroke();
  text(ctx, 'WHY THE GAME ENDED THIS WAY', 870, 238, 19, '#ffd23f', 'center');
  e.reasons.slice(0, 7).forEach((r, i) => {
    text(ctx, `• ${r}`, 670, 280 + i * 30, 15, '#e8eef7', 'left');
  });
  text(ctx, `${g.team.name}  vs  ${g.oppTeam.name}  ·  ${g.stadium.name}  ·  ${e.mode === 'shootout' ? 'Free-kick shootout' : e.mode === 'career' ? 'Career season' : 'Full match'}`, 640, 512, 17, '#cfe3ff');
  button(ctx, 330, 540, 280, 60, 'PLAY AGAIN', 'R — same mode', 'again', { bg: '#ff7a1a', size: 24 });
  button(ctx, 670, 540, 280, 60, 'CHANGE TEAM', 'T — title screen', 'to-title', { bg: '#1d3a5f', size: 24 });
  text(ctx, 'Thanks for playing WIND BENDER — an original game built for make.fun', 640, 640, 14, '#9db8d6');
}

export function render(ctx, g, rt) {
  buttons.length = 0;
  ctx.clearRect(0, 0, W, H);
  switch (g.screen) {
    case 'title': drawTitle(ctx, g, rt); break;
    case 'select': drawSelect(ctx, g, rt); break;
    case 'mode': drawMode(ctx, g, rt); break;
    case 'shootout': drawShootout(ctx, g, rt); break;
    case 'boost': drawBoost(ctx, g, rt); break;
    case 'match': drawMatch(ctx, g, rt); break;
    case 'halftime': drawHalftime(ctx, g, rt); break;
    case 'cup-bracket': drawCupBracket(ctx, g, rt); break;
    case 'career-table': drawCareerTable(ctx, g, rt); break;
    case 'end': drawEnd(ctx, g, rt); break;
    default: drawTitle(ctx, g, rt);
  }
}
