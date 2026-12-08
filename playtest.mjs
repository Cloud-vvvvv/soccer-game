// WIND BENDER — headless play test + screenshot capture.
// Drives the Playwright headless shell (Chromium 131) over CDP with the
// Node 24 built-in WebSocket client. No npm install needed.
// Usage: node playtest.mjs [shots|play] [only-shot]
//   shots — capture the 4 screenshots from ?shot= presets
//   shots trivela — capture only the trivela frame into 2-match.jpg
//   play  — live click-through: title -> select -> mode -> shootout kick,
//           then a short match, then a career fixture, collecting console errors.

import { execFile, spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const PORT = 9223;
const HTTP_PORT = 8123;
const GAME_DIR = new URL('.', import.meta.url).pathname;
const BASE = `http://127.0.0.1:${HTTP_PORT}/game/index.html`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const child = spawn(SHELL, [
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,720',
    '--no-first-run', '--disable-gpu', '--no-sandbox',
    'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return child;
    } catch (_) { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('headless shell did not start');
}

async function newPage() {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' });
  const target = await r.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const consoleErrors = [];
  const exceptions = [];
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      exceptions.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' || msg.method === 'Network.loadingFailed') events.push(msg.method);
  };
  const send = (method, params = {}) => new Promise((res) => {
    const mid = ++id;
    pending.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  return {
    send, consoleErrors, exceptions,
    async navigate(url) {
      await send('Page.navigate', { url });
      for (let i = 0; i < 100; i++) {
        const r = await send('Runtime.evaluate', { expression: 'window.__ready === true', returnByValue: true });
        if (r.result?.result?.value === true) return true;
        await sleep(100);
      }
      return false;
    },
    async evaljs(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result?.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails));
      return r.result?.result?.value;
    },
    async click(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async mouseMove(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    },
    async key(code, key, type = 'keyDown') {
      await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: key === ' ' ? 32 : 0 });
      if (type === 'keyDown') await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key });
    },
    async shot(path, quality = 85) {
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality });
      writeFileSync(path, Buffer.from(r.result.data, 'base64'));
    },
    close() { ws.close(); },
  };
}

async function main() {
  const mode = process.argv[2] || 'shots';
  // Static server for the goal folder.
  const server = spawn('python3', ['-m', 'http.server', String(HTTP_PORT), '--directory', GAME_DIR], { stdio: 'ignore' });
  await sleep(700);
  const shell = await launch();
  const page = await newPage();
  try {
    if (mode === 'shots') {
      mkdirSync(`${GAME_DIR}screenshots`, { recursive: true });
      const allShots = [
        ['match', '1-action.jpg'],
        ['trivela', '2-match.jpg'],
        ['halftime', '3-choice.jpg'],
        ['end', '4-end.jpg'],
      ];
      const only = process.argv[3];
      const shots = only ? allShots.filter(([name]) => name === only) : allShots;
      if (only && shots.length === 0) throw new Error(`unknown shot preset: ${only}`);
      for (const [name, file] of shots) {
        const ok = await page.navigate(`${BASE}?shot=${name}`);
        if (!ok) throw new Error(`page never became ready for ?shot=${name}`);
        await sleep(600);
        await page.shot(`${GAME_DIR}screenshots/${file}`);
        const state = await page.evaljs(`JSON.stringify({screen: window.__windBender.g.screen, mode: window.__windBender.g.mode, flight: !!window.__windBender.rt.flight, frozen: window.__windBender.rt.frozen})`);
        console.log(`shot=${name} -> ${file}: ${state}`);
      }
    } else {
      // Live play-through.
      const ok = await page.navigate(BASE);
      if (!ok) throw new Error('page never became ready');
      await sleep(300);
      await page.click(640, 502); // KICK OFF
      await sleep(200);
      await page.click(350, 140); // team 1 (Hefei Hurricanes)
      await page.click(200, 538); // stadium 1
      await page.click(640, 676); // CONTINUE
      await sleep(200);
      await page.click(335, 350); // PLAY SHOOTOUT (mode card top-left)
      await sleep(300);
      console.log('screen after mode pick:', await page.evaljs('window.__windBender.g.screen'));
      // Aim at the top corner and shoot.
      await page.mouseMove(640 + 2.2 * 78, 300 - 1.9 * 78);
      await sleep(150);
      await page.key('Space', ' ');
      await sleep(2500);
      const s1 = await page.evaljs(`JSON.stringify({screen: window.__windBender.g.screen, phase: window.__windBender.rt.phase, kicks: window.__windBender.g.shootout.kicksDone, goals: window.__windBender.g.shootout.goals, pts: window.__windBender.g.shootout.points, last: window.__windBender.g.shootout.log[0] && window.__windBender.g.shootout.log[0].outcome})`);
      console.log('after 1st live kick:', s1);
      // Advance to the next kick.
      await page.click(640, 400);
      await sleep(300);
      console.log('phase after advance click:', await page.evaljs('window.__windBender.rt.phase'));
      // Now a match: reload and go to the match mode.
      await page.navigate(BASE);
      await sleep(300);
      await page.click(640, 502);
      await sleep(150);
      await page.click(640, 676);
      await sleep(150);
      await page.click(945, 350); // PLAY MATCH (mode card top-right)
      await sleep(300);
      console.log('match screen:', await page.evaljs('window.__windBender.g.screen'));
      // Play ~8 seconds: run right, shoot when possible.
      for (let i = 0; i < 16; i++) {
        await page.key('ArrowRight', 'ArrowRight');
        await sleep(200);
        await page.key('Space', ' ');
        await sleep(300);
      }
      const m1 = await page.evaljs(`JSON.stringify({screen: window.__windBender.g.screen, clock: Math.round(window.__windBender.g.match.clock), score: window.__windBender.g.match.scoreUs + '-' + window.__windBender.g.match.scoreThem, shots: window.__windBender.g.match.shots})`);
      console.log('after ~8s of match play:', m1);
      // Career: reload and play the first fixture end to end.
      await page.navigate(BASE);
      await sleep(300);
      await page.click(640, 502);
      await sleep(150);
      await page.click(640, 676);
      await sleep(150);
      await page.click(335, 610); // PLAY CAREER (mode card bottom-left)
      await sleep(300);
      console.log('career screen:', await page.evaljs('window.__windBender.g.screen'), 'mode:', await page.evaljs('window.__windBender.g.mode'));
      for (let k = 0; k < 5; k++) {
        await page.mouseMove(640 + 2.2 * 78, 300 - 1.9 * 78);
        await sleep(150);
        await page.key('Space', ' ');
        await sleep(2600); // flight + result auto-advance
      }
      const c1 = await page.evaljs(`JSON.stringify({screen: window.__windBender.g.screen, fixtures: window.__windBender.g.career.fixtures.length, myGoals: window.__windBender.g.career.myGoals, tableTop: window.__windBender.g.career.table.slice().sort((a,b)=>b.pts-a.pts)[0].team.short})`);
      console.log('after 5 career kicks (expect career-table):', c1);
      await page.click(640, 640); // NEXT FIXTURE
      await sleep(300);
      const c2 = await page.evaljs(`JSON.stringify({screen: window.__windBender.g.screen, fixture: window.__windBender.g.career.fixture, stadium: window.__windBender.g.stadium.id})`);
      console.log('after NEXT FIXTURE (expect shootout, fixture 2):', c2);
      // Cup: reload, open the bracket, play our quarter-final tie.
      await page.navigate(BASE);
      await sleep(300);
      await page.click(640, 502);
      await sleep(150);
      await page.click(640, 676);
      await sleep(150);
      await page.click(945, 610); // PLAY CUP (mode card bottom-right)
      await sleep(300);
      console.log('cup screen:', await page.evaljs('window.__windBender.g.screen'), 'round:', await page.evaljs('window.__windBender.g.cup.round'));
      await page.click(540, 176); // PLAY our round-of-16 tie (compact bracket, first card)
      await sleep(300);
      console.log('cup tie screen:', await page.evaljs('window.__windBender.g.screen'), 'cupTie:', await page.evaljs('window.__windBender.g.match && window.__windBender.g.match.cupTie'));
      for (let i = 0; i < 16; i++) {
        await page.key('ArrowRight', 'ArrowRight');
        await sleep(200);
        await page.key('Space', ' ');
        await sleep(300);
      }
      const cu = await page.evaljs(`JSON.stringify({screen: window.__windBender.g.screen, clock: Math.round(window.__windBender.g.match.clock), score: window.__windBender.g.match.scoreUs + '-' + window.__windBender.g.match.scoreThem})`);
      console.log('after ~8s of cup tie play:', cu);
    }
  } finally {
    console.log('console errors:', JSON.stringify(page.consoleErrors));
    console.log('exceptions:', JSON.stringify(page.exceptions));
    page.close();
    shell.kill();
    server.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
