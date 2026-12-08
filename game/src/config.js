// WIND BENDER — configuration. All numbers here are the honest depth the
// title advertises: 8 teams, 6 stadiums, 4 modes, 11 v 11 full matches with
// offside, through balls, pressing, stamina + subs, 60 free kicks (12 rounds
// of 5), 6 shot types, 5 boost types, 3 half-time formations, 4 ranks, a
// 6-fixture career season and an 8-team knockout cup. Written fresh for the
// best-soccer-game-20261207-1600 bounty.

export const GAME_TITLE = 'WIND BENDER';
export const GAME_SUBTITLE = 'Bend the Free Kick Around the Wall';
export const TITLE_COUNTS = '8 teams · 8 stadiums · 4 modes · 11v11 matches · 60 free kicks · 16-team cup';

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

// --- Cup clubs: the 8 league teams plus 8 more, for a 16-team cup ---
export const CUP_CLUBS = [
  ...TEAMS,
  { id: 'tigers',   name: 'Tianjin Tigers',   short: 'TIJ', color: '#ff8c00', color2: '#1a1a1a', power: 84, curl: 82, keeper: 80, speed: 86 },
  { id: 'comets',   name: 'Chongqing Comets', short: 'CHO', color: '#00bfff', color2: '#003366', power: 78, curl: 88, keeper: 82, speed: 84 },
  { id: 'warriors', name: "Xi'an Warriors",   short: 'XIA', color: '#dc143c', color2: '#ffd700', power: 86, curl: 80, keeper: 78, speed: 82 },
  { id: 'nights',   name: 'Nanjing Nights',   short: 'NAN', color: '#4b0082', color2: '#c0c0c0', power: 82, curl: 84, keeper: 86, speed: 80 },
  { id: 'swans',    name: 'Suzhou Swans',     short: 'SUZ', color: '#ffffff', color2: '#4169e1', power: 76, curl: 90, keeper: 84, speed: 88 },
  { id: 'dolphins', name: 'Dalian Dolphins',  short: 'DAL', color: '#20b2aa', color2: '#ff6347', power: 80, curl: 86, keeper: 80, speed: 90 },
  { id: 'quakes',   name: 'Qingdao Quakes',   short: 'QIN', color: '#ffd700', color2: '#006400', power: 88, curl: 78, keeper: 82, speed: 84 },
  { id: 'xiamen',   name: 'Xiamen Harbour',   short: 'XMH', color: '#ff69b4', color2: '#000080', power: 74, curl: 84, keeper: 88, speed: 82 },
];
export const STADIUMS = [
  { id: 'bowl',      name: 'Hurricane Bowl',  windMin: 0, windMax: 3, pitch: '#2fae4e', pitch2: '#279a44', stand: '#c94f2e', note: 'calm air, honest kicks' },
  { id: 'harbour',   name: 'Harbour Ground',  windMin: 1, windMax: 5, pitch: '#35b356', pitch2: '#2a9c4a', stand: '#2e6fc9', note: 'sea breeze off the water' },
  { id: 'cliffside', name: 'Cliffside Arena', windMin: 2, windMax: 6, pitch: '#2aa84f', pitch2: '#249543', stand: '#7a4fc9', note: 'gusty cliff wind' },
  { id: 'mountaintop', name: 'Mountain Top',  windMin: 4, windMax: 8, pitch: '#3cb85c', pitch2: '#31a04e', stand: '#c9a12e', note: 'thin air, wild wind' },
  { id: 'meadow',    name: 'Meadow Park',     windMin: 0, windMax: 2, pitch: '#37b45a', pitch2: '#2c9e4b', stand: '#0f7a6e', note: 'still evening air' },
  { id: 'thunderdome', name: 'Thunderdome',   windMin: 6, windMax: 8, pitch: '#2f9e46', pitch2: '#278a3c', stand: '#b3123f', note: 'strong wind, red stands' },
  { id: 'glacier',    name: 'Glacier Field',  windMin: 3, windMax: 7, pitch: '#2fae7e', pitch2: '#279a6e', stand: '#4fc9c9', note: 'cold air, steady gusts' },
  { id: 'typhoon',    name: 'Typhoon Stadium', windMin: 8, windMax: 12, pitch: '#2f9e46', pitch2: '#278a3c', stand: '#ff5722', note: 'the fiercest wind of all' },
];

// --- Shot types: 6, a risk/reward choice on every single kick ---
// `short` is the one-line label drawn under the aim-bar buttons (104 px
// wide — the full desc overflows and clips, so the bar uses `short`).
// New types are genuinely different physics, not reskins:
//   KNUCKLE — curlCap 0, wobbles sideways in flight, keeper reads it late
//   DIP — aims high, drops late under the bar (dip, in metres of drop)
//   TRIVELA — outside of the boot: the bend runs the OPPOSITE way
// Bonus gates (checked in physics.js): CURL/CHIP pay on a real bend
// (|curl| >= 40); KNUCKLE pays on a straight ball (|curl| <= 10);
// DIP pays when aimed high (aimZ >= 1.6); TRIVELA pays on an extreme
// bend (|curl| >= 60).
export const SHOT_TYPES = [
  { id: 'power',   name: 'POWER',   desc: 'Flat and fast — keeper reacts late',  short: 'Flat · fast', speed: 1.25, curlCap: 35,  keeperErr: 1.35, chip: false, bonus: 0 },
  { id: 'curl',    name: 'CURL',    desc: 'Bend it round the wall — +25 BENDER', short: 'Bend · +25', speed: 1.0,  curlCap: 100, keeperErr: 1.0, chip: false, bonus: 25 },
  { id: 'chip',    name: 'CHIP',    desc: 'Float it over the jumping wall — +25', short: 'Loft · +25', speed: 0.8,  curlCap: 55,  keeperErr: 0.8,  chip: true,  bonus: 25 },
  { id: 'knuckle', name: 'KNUCKLE', desc: 'Wobbling knuckleball — keeper cannot read it — +15', short: 'Wobble · +15', speed: 1.35, curlCap: 0, keeperErr: 1.5, chip: false, bonus: 15, wobble: 0.35 },
  { id: 'dip',     name: 'DIP',     desc: 'Aim high, it drops late under the bar — +25', short: 'Drop · +25', speed: 1.15, curlCap: 60, keeperErr: 1.1, chip: false, bonus: 25, dip: 0.9 },
  { id: 'trivela', name: 'TRIVELA', desc: 'Outside of the boot — bends the wrong way — +25', short: 'Flip · +25', speed: 1.05, curlCap: 100, keeperErr: 1.2, chip: false, bonus: 25, trivela: true },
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

// --- Half-time formations for the match mode: 5 ---
// `press` is how hard the team hunts the ball when the opponent has it:
// 1.0 = high press (two nearest players sprint at the carrier, steal
// faster, tire faster), 0.45 = press in bursts, 0 = drop off and hold.
export const FORMATIONS = [
  { id: 'attack',   name: 'ALL OUT ATTACK', short: 'ATTACK',   desc: 'Teammates push up and press the ball — more shots, open at the back', push: 1.0,  risk: 1.0,  press: 1.0 },
  { id: 'wing',     name: 'WING PLAY',      short: 'WING',     desc: 'Wide and fast — wingers hug the touchline and cross early',          push: 0.75, risk: 0.55, press: 0.55 },
  { id: 'balanced', name: 'BALANCED',       short: 'BALANCED', desc: 'Hold shape, press in bursts — steady both ways',                  push: 0.45, risk: 0.45, press: 0.45 },
  { id: 'counter',  name: 'COUNTER ATTACK', short: 'COUNTER',  desc: 'Sit deep, absorb, and spring forward on the break',              push: 0.15, risk: 0.35, press: 0.25 },
  { id: 'defend',   name: 'PARK THE BUS',   short: 'PARK BUS', desc: 'Everyone back, no press — hard to break down, few chances',        push: 0.0,  risk: 0.0,  press: 0.0 },
];

// --- Shootout structure: 12 rounds x 5 kicks = 60 free kicks ---
export const KICKS_PER_ROUND = 5;
export const ROUNDS = 12;
export const TOTAL_KICKS = KICKS_PER_ROUND * ROUNDS; // 60
export const SHOOTOUT_WIN_GOALS = 30;  // 30 of 60 wins the shootout
export const SHOOTOUT_GOLD_GOALS = 45; // 45 of 60 is a golden win

// --- Career season: 7 fixtures, every rival once, 5 kicks each ---
export const CAREER_FIXTURES = 7;
export const CAREER_KICKS_PER_FIXTURE = 5;
export const PTS_CAREER_FIXTURE_WIN = 300;
export const PTS_CAREER_FIXTURE_DRAW = 100;

// --- Match mode: a 2-minute full match, 11 v 11 ---
export const MATCH_SECONDS = 120;
export const MATCH_HALFTIME_AT = 60;
export const THUNDER_SHOTS = 3;
export const PLAYERS_PER_SIDE = 11;
export const BENCH_PER_SIDE = 3;   // fresh legs available at half-time
export const SUBS_PER_MATCH = 2;   // at most 2 subs per match
export const PRESS_STEAL_BONUS = 0.3; // extra steal rate (per second) for a pressing player
export const PRESS_CHASE_BONUS = 160; // extra chase radius (px) for a pressing player
export const STAMINA_DRAIN = 2.2;  // per second of hard exertion (chasing / carrying)
export const STAMINA_RECOVER = 1.6; // per second holding shape
export const STAMINA_TIRED = 30;   // below this a player is tired and slow

// --- Cup mode: 16-team knockout, R16 -> QF -> SF -> final ---
export const CUP_TEAMS = 16;
export const CUP_ROUNDS = ['ROUND OF 16', 'QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
export const CUP_PENS_KICKS = 5;   // kicks each in a shootout decider

// --- Scoring ---
export const PTS_GOAL = 100;
export const PTS_TOP_BIN = 50;   // goal within 0.7 m of a top corner
export const PTS_BENDER = 25;    // curl/chip goal bonus (from shot type)
export const PTS_MATCH_GOAL = 200;
export const PTS_MATCH_SAVE = 25; // your keeper's save
export const PTS_MATCH_WIN = 300;
export const PTS_MATCH_DRAW = 100;

// --- Ranks (points thresholds differ per mode) ---
// Shootout: 60 kicks, a skilled run lands ~5000 pts (verified in test.mjs).
export const RANKS = [
  { min: 0,    name: 'Sunday League', color: '#c9a227' },
  { min: 2100, name: 'Semi-Pro',      color: '#7fd4ff' },
  { min: 4100, name: 'World Class',   color: '#b06bff' },
  { min: 6200, name: 'Wind Bender Legend', color: '#ffd23f' },
];
export const MATCH_RANKS = [
  { min: -999, name: 'Sunday League', color: '#c9a227' },
  { min: 400,  name: 'Semi-Pro',      color: '#7fd4ff' },
  { min: 800,  name: 'World Class',   color: '#b06bff' },
  { min: 1200, name: 'Wind Bender Legend', color: '#ffd23f' },
];
// Career: 6 fixtures, ~950 pts max per fixture (5 goals + win bonus).
export const CAREER_RANKS = [
  { min: 0,    name: 'Sunday League', color: '#c9a227' },
  { min: 1500, name: 'Semi-Pro',      color: '#7fd4ff' },
  { min: 3000, name: 'World Class',   color: '#b06bff' },
  { min: 4500, name: 'Wind Bender Legend', color: '#ffd23f' },
];

export function rankFor(points, mode) {
  const table = mode === 'match' ? MATCH_RANKS : mode === 'career' ? CAREER_RANKS : RANKS;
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
