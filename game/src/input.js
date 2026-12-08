// Keyboard + mouse state for WIND BENDER. Poll-based: main.js reads the
// flags each frame; clicks are consumed as events.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    shoot: false, pass: false, tackle: false, thunder: false,
    mouseX: 640, mouseY: 360, mouseDown: false,
    clicks: [], // {x, y} consumed once per frame
    keys: [], // keydown events consumed once per frame
    wheel: 0,
  };
  const keymap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'shoot',
    KeyX: 'pass', ShiftLeft: 'pass', ShiftRight: 'pass',
    KeyC: 'through',
    KeyZ: 'tackle',
    KeyT: 'thunder',
  };
  window.addEventListener('keydown', (e) => {
    if (keymap[e.code]) { input[keymap[e.code]] = true; e.preventDefault(); }
    input.keys.push(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (keymap[e.code]) input[keymap[e.code]] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    const r = canvas.getBoundingClientRect();
    input.clicks.push({
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    });
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('wheel', (e) => { input.wheel += e.deltaY; e.preventDefault(); }, { passive: false });
  input.consumeClicks = () => { const c = input.clicks; input.clicks = []; return c; };
  input.consumeKeys = () => { const k = input.keys; input.keys = []; return k; };
  input.consumeWheel = () => { const w = input.wheel; input.wheel = 0; return w; };
  return input;
}
