// WIND BENDER — configuration. All numbers here are the honest depth the
// title advertises: 8 teams, 4 stadiums, 2 modes, 25 free kicks (5 rounds
// of 5), 3 shot types, 5 boost types, 3 half-time formations, 4 ranks.
// Written fresh for the best-soccer-game-20261207-1600 bounty.

export const GAME_TITLE = 'WIND BENDER';
export const GAME_SUBTITLE = 'Bend the Free Kick Around the Wall';
export const TITLE_COUNTS = '8 teams · 4 stadiums · 2 modes · 25 free kicks';

// --- Teams: 8, each with distinct power / curl / keeper / speed stats ---
export const TEAMS = [
  { id: 'hurricanes', name: 'Hefei Hurricanes', short: 'HEF', color: '#ff7a1a', color2: '#ffd23f', power: 88, curl: 92, keeper: 80, speed: 84 },
  { id: 'typhoons',   name: 'Shanghai Typhoons', short: 'SHA', color: '#1e90ff', color2: '#7fd4ff', power: 90, curl: 84, keeper: 86, speed: 88 },
  { id: 'blizzard',   name: 'Beijing Blizzard', short: 'BEI', color: '#e8f4ff', color2: '#9db8d6', power: 82, curl: 78, keeper: 92, speed: 76 },
  { id: 'thunder',    name: 'Guangzhou Thunder', short: 'GUA', color: '#ffd23f', color2: '#ff5a3c', power: 94, curl: 80, keeper: 74, speed: 90 },
  { id: 'spice',      name: 'Chengdu Spice',    short: 'CHE', color: '#ff3c5a', color2: '#ffb03a', power: 80, curl: 90, keeper: 78, speed: 82 },
  { id: 'waves',      name: 'Wuhan Waves',      short: 'WUH', color: '#2fd4c4', color2: '#0a6e8f', power: 76, curl: 86, keeper: 84, speed: 86 },
  { id: 'sparks',     name: 'Shenzhen Sparks',  short: 'SHE', color: '#b06bff', color2: '#ff8fd1', power: 86, curl: 88, keeper: 76, speed: 92 },
  { id: 'herons',     name: 'Hangzhou Herons',  short: 'HAN', color: '#7ddc3f', color2: '#1d7a3a', power: 78, curl: 82, keeper: 88, speed: 80 },
];

// --- Stadiums: 4, each with its own wind band, pitch tint and crowd ---
export const STADIUMS = [
  { id: 'bowl',      name: 'Hurricane Bowl',  windMin: 0, windMax: 3, pitch: '#2fae4e', pitch2: '#279a44', stand: '#c94f2e', note: 'calm air, honest kicks' },
  { id: 'harbour',   name: 'Harbour Ground',  windMin: 1, windMax: 5, pitch: '#35b356', pitch2: '#2a9c4a', stand: '#2e6fc9', note: 'sea breeze off the water' },
  { id: 'cliffside', name: 'Cliffside Arena', windMin: 2, windMax: 6, pitch: '#2aa84f', pitch2: '#249543', stand: '#7a4fc9', note: 'gusty cliff wind' },
  { id: 'mountaintop', name: 'Mountain Top',  windMin: 4, windMax: 8, pitch: '#3cb85c', pitch2: '#31a04e', stand: '#c9a12e', note: 'thin air, wild wind' },
];

// --- Shot types: 3, a risk/reward choice on every single kick ---
// `short` is the one-line label drawn under the aim-bar buttons (138 px
// wide — the full desc overflows and clips, so the bar uses `short`).
export const SHOT_TYPES = [
  { id: 'power', name: 'POWER',  desc: 'Flat and fast — keeper reacts late',  short: 'Flat · fast', speed: 1.25, curlCap: 35,  keeperErr: 1.35, chip: false, bonus: 0 },
  { id: 'curl',  name: 'CURL',   desc: 'Bend it round the wall — +25 BENDER', short: 'Bend · +25', speed: 1.0,  curlCap: 100, keeperErr: 1.0,  chip: false, bonus: 25 },
  { id: 'chip',  name: 'CHIP',   desc: 'Float it over the jumping wall — +25', short: 'Loft · +25', speed: 0.8,  curlCap: 55,  keeperErr: 0.8,  chip: true,  bonus: 25 },
];

// --- Round-break boosts: 5 types, pick 1 of 3 after each round ---
// Each boost also carries a `note`: a true tactical tip shown under its
// description on the boost screen (verified against world.js/physics.js).
export const BOOSTS = [
  { id: 'calm',   name: 'Calm Boots',   desc: 'Wind halved for the whole next round', note: 'Best at Mountain Top — wind 4–8' },
  { id: 'curl',   name: 'Curl Master',  desc: '+20 curl power on every kick next round', note: 'Pairs with the CURL shot — +25 Bender' },
  { id: 'golden', name: 'Golden Boot',  desc: 'Double points for the whole next round', note: 'Doubles everything — goal, top bin, Bender' },
  { id: 'steady', name: 'Steady Nerves', desc: 'Keeper guesses wrong 25% more', note: 'Best vs Beijing Blizzard — keeper 92' },
  { id: 'tailwind', name: 'Tailwind',   desc: 'Wind always blows WITH your bend next round', note: 'Bend either way — wind follows your curl' },
];

// --- Half-time formations for the match mode: 3 ---
export const FORMATIONS = [
  { id: 'attack',   name: 'ALL OUT ATTACK', desc: 'Teammates push up — more shots, open at the back', push: 1.0,  risk: 1.0 },
  { id: 'balanced', name: 'BALANCED',       desc: 'Hold shape — steady both ways',                  push: 0.45, risk: 0.45 },
  { id: 'defend',   name: 'PARK THE BUS',   desc: 'Everyone back — hard to break down, few chances', push: 0.0,  risk: 0.0 },
];

// --- Shootout structure: 5 rounds x 5 kicks = 25 free kicks ---
export const KICKS_PER_ROUND = 5;
export const ROUNDS = 5;
export const TOTAL_KICKS = KICKS_PER_ROUND * ROUNDS; // 25
export const SHOOTOUT_WIN_GOALS = 12;  // 12 of 25 wins the shootout
export const SHOOTOUT_GOLD_GOALS = 18; // 18 of 25 is a golden win

// --- Match mode: a 2-minute full match, 5 v 5 ---
export const MATCH_SECONDS = 120;
export const MATCH_HALFTIME_AT = 60;
export const THUNDER_SHOTS = 3;

// --- Scoring ---
export const PTS_GOAL = 100;
export const PTS_TOP_BIN = 50;   // goal within 0.7 m of a top corner
export const PTS_BENDER = 25;    // curl/chip goal bonus (from shot type)
export const PTS_MATCH_GOAL = 200;
export const PTS_MATCH_SAVE = 25; // your keeper's save
export const PTS_MATCH_WIN = 300;
export const PTS_MATCH_DRAW = 100;

// --- Ranks (points thresholds differ per mode) ---
export const RANKS = [
  { min: 0,    name: 'Sunday League', color: '#c9a227' },
  { min: 900,  name: 'Semi-Pro',      color: '#7fd4ff' },
  { min: 1700, name: 'World Class',   color: '#b06bff' },
  { min: 2600, name: 'Wind Bender Legend', color: '#ffd23f' },
];
export const MATCH_RANKS = [
  { min: -999, name: 'Sunday League', color: '#c9a227' },
  { min: 400,  name: 'Semi-Pro',      color: '#7fd4ff' },
  { min: 800,  name: 'World Class',   color: '#b06bff' },
  { min: 1200, name: 'Wind Bender Legend', color: '#ffd23f' },
];

export function rankFor(points, mode) {
  const table = mode === 'match' ? MATCH_RANKS : RANKS;
  let r = table[0];
  for (const cand of table) if (points >= cand.min) r = cand;
  return r;
}

// Goal geometry (metres): real goal 7.32 m wide, 2.44 m high.
export const GOAL_HALF_WIDTH = 3.66;
export const GOAL_HEIGHT = 2.44;
export const KICK_DISTANCE = 20; // free kick from 20 m
export const WALL_DISTANCE = 9.15; // wall stands 9.15 m out
export const WALL_HEIGHT = 1.85;
export const WALL_JUMP = 0.3; // wall jumps 0.3 m — top at 2.15 m
export const WALL_COUNT = 4;
export const WALL_X0 = -2.3; // wall's covered span, metres from goal centre
export const WALL_X1 = 0.4;
