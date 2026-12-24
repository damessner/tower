// Tower — pure game logic (no DOM). Rendering and input live in App.tsx,
// which keeps this file easy to simulate headlessly in tests.

export const COLS = 16;
export const ROWS = 10;
export const TILE = 48;
export const WIDTH = COLS * TILE; // 768
export const HEIGHT = ROWS * TILE; // 480
export const TOTAL_WAVES = 20;
export const START_GOLD = 230;
export const START_LIVES = 20;

export type TowerType = 'arrow' | 'cannon' | 'frost' | 'tesla' | 'sniper' | 'alchemist';
export type EnemyType = 'normal' | 'fast' | 'tank' | 'armored' | 'wraith' | 'boss';
export type SpecId =
  | 'rapid' | 'piercing' | 'cluster' | 'siege' | 'deepfreeze' | 'blizzard'
  | 'storm' | 'overcharge' | 'deadeye' | 'railgun' | 'plague' | 'acid';
export type SpecialId = 'meteor' | 'freeze' | 'goldrush';
export type Phase = 'ready' | 'wave' | 'won' | 'over';

export interface TowerDef {
  name: string;
  icon: string;
  cost: number;
  range: number; // in tiles
  damage: number;
  fireRate: number; // shots per second
  splash: number; // splash radius in tiles, 0 = single target
  slowFactor: number; // speed multiplier applied on hit, 1 = no slow
  slowDuration: number; // seconds
  projectileSpeed: number; // px per second
  chain: number; // extra enemies a tesla shot jumps to
  critChance: number;
  critMult: number;
  poisonDps: number;
  poisonDuration: number;
  color: string;
  blurb: string;
}

export const TOWER_DEFS: Record<TowerType, TowerDef> = {
  arrow: {
    name: 'Arrow',
    icon: '🏹',
    cost: 50,
    range: 2.7,
    damage: 10,
    fireRate: 2.4,
    splash: 0,
    slowFactor: 1,
    slowDuration: 0,
    projectileSpeed: 520,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#e8b34b',
    blurb: 'Fast, cheap, reliable single-target shots.',
  },
  cannon: {
    name: 'Cannon',
    icon: '💣',
    cost: 110,
    range: 2.5,
    damage: 38,
    fireRate: 0.55,
    splash: 1.15,
    slowFactor: 1,
    slowDuration: 0,
    projectileSpeed: 340,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#e0654a',
    blurb: 'Slow shells that explode over an area. Cracks armor.',
  },
  frost: {
    name: 'Frost',
    icon: '❄️',
    cost: 70,
    range: 2.6,
    damage: 4,
    fireRate: 1.4,
    splash: 0,
    slowFactor: 0.52,
    slowDuration: 1.8,
    projectileSpeed: 430,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#5fc7e8',
    blurb: 'Chills enemies, nearly halving their speed.',
  },
  tesla: {
    name: 'Tesla', icon: '⚡', cost: 130, range: 2.6, damage: 17, fireRate: 0.95,
    splash: 0, slowFactor: 1, slowDuration: 0, projectileSpeed: 980,
    chain: 3, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#b78cff', blurb: 'Lightning arcs between clustered enemies.',
  },
  sniper: {
    name: 'Sniper', icon: '🎯', cost: 150, range: 4.7, damage: 66, fireRate: 0.38,
    splash: 0, slowFactor: 1, slowDuration: 0, projectileSpeed: 1250,
    chain: 0, critChance: 0.25, critMult: 2.6, poisonDps: 0, poisonDuration: 0,
    color: '#7fe0a8', blurb: 'Huge range, huge hits, 25% crits. Slow to fire.',
  },
  alchemist: {
    name: 'Alchemist', icon: '🧪', cost: 90, range: 2.5, damage: 6, fireRate: 1.05,
    splash: 0, slowFactor: 1, slowDuration: 0, projectileSpeed: 460,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 11, poisonDuration: 3,
    color: '#9fe05e', blurb: 'Poison flasks: stacking damage over time.',
  },
};

export interface SpecDef { id: SpecId; name: string; icon: string; desc: string }
export const SPEC_DEFS: Record<TowerType, [SpecDef, SpecDef]> = {
  arrow: [
    { id: 'rapid', name: 'Rapid Fire', icon: '🌪️', desc: '+90% fire rate, −15% damage. A hail of arrows.' },
    { id: 'piercing', name: 'Piercing', icon: '🗡️', desc: '+70% damage and shots ignore armor completely.' },
  ],
  cannon: [
    { id: 'cluster', name: 'Cluster Bombs', icon: '🎆', desc: '+55% splash radius, +25% fire rate.' },
    { id: 'siege', name: 'Siege Cannon', icon: '🏯', desc: '+120% damage, bigger splash, ignores armor. Fires slower.' },
  ],
  frost: [
    { id: 'deepfreeze', name: 'Deep Freeze', icon: '🧊', desc: 'Slows to 28% speed for 3 s.' },
    { id: 'blizzard', name: 'Blizzard Aura', icon: '🌨️', desc: 'Chilling aura: damages and slows everything in range.' },
  ],
  tesla: [
    { id: 'storm', name: 'Storm Lord', icon: '⛈️', desc: 'Chains to +3 more enemies with almost no falloff.' },
    { id: 'overcharge', name: 'Overcharge', icon: '🔋', desc: '+110% damage; primary target is stunned briefly.' },
  ],
  sniper: [
    { id: 'deadeye', name: 'Deadeye', icon: '👁️', desc: '50% crit chance, crits deal 3.5× damage.' },
    { id: 'railgun', name: 'Railgun', icon: '🚀', desc: '+80% damage, +15% range, small blast, ignores armor.' },
  ],
  alchemist: [
    { id: 'plague', name: 'Plague', icon: '☣️', desc: 'Poison spreads to nearby enemies when its victim dies.' },
    { id: 'acid', name: 'Acid Bath', icon: '🧫', desc: 'Triple flask damage, +80% poison, melts armor away.' },
  ],
};

export interface SpecialDef { name: string; icon: string; cooldown: number; desc: string }
export const SPECIAL_DEFS: Record<SpecialId, SpecialDef> = {
  meteor: { name: 'Meteor Strike', icon: '☄️', cooldown: 45, desc: 'Tap a spot: massive area damage.' },
  freeze: { name: 'Freeze Wave', icon: '❄️', cooldown: 60, desc: 'Freeze every enemy on the field.' },
  goldrush: { name: 'Gold Rush', icon: '💰', cooldown: 75, desc: 'Instant gold from the royal treasury.' },
};
export const SPECIAL_ORDER: SpecialId[] = ['meteor', 'freeze', 'goldrush'];
export const METEOR_RADIUS = 2.25 * TILE;

export const TOWER_ORDER: TowerType[] = ['arrow', 'cannon', 'frost', 'tesla', 'sniper', 'alchemist'];
export const MAX_LEVEL = 4; // Lv4 = chosen specialization

interface EnemyDef {
  hp: number;
  speed: number; // px per second
  reward: number;
  damage: number; // lives lost if it leaks
  radius: number;
  armor: number; // flat damage reduction per hit (cannon ignores most of it)
  shieldFrac: number; // fraction of hp that is an energy shield (wraith)
  color: string;
}

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  normal: { hp: 32, speed: 56, reward: 6, damage: 1, radius: 13, armor: 0, shieldFrac: 0, color: '#d84a5a' },
  fast: { hp: 20, speed: 108, reward: 7, damage: 1, radius: 11, armor: 0, shieldFrac: 0, color: '#f08c3c' },
  tank: { hp: 190, speed: 33, reward: 15, damage: 2, radius: 17, armor: 0, shieldFrac: 0, color: '#9a5fd0' },
  armored: { hp: 105, speed: 46, reward: 13, damage: 1, radius: 14, armor: 5, shieldFrac: 0, color: '#8fa3b8' },
  wraith: { hp: 78, speed: 64, reward: 12, damage: 1, radius: 13, armor: 0, shieldFrac: 0.45, color: '#7fe8d8' },
  boss: { hp: 650, speed: 27, reward: 160, damage: 6, radius: 24, armor: 3, shieldFrac: 0, color: '#c22e4a' },
};

// --- Path -----------------------------------------------------------------
// Serpentine route across the board, in grid coordinates (centres of cells).
// First/last points sit off-board so enemies walk in and out.
const PATH_GRID: Array<[number, number]> = [
  [-1, 1],
  [13, 1],
  [13, 4],
  [2, 4],
  [2, 7],
  [16, 7],
];

export const WAYPOINTS = PATH_GRID.map(([c, r]) => ({
  x: c * TILE + TILE / 2,
  y: r * TILE + TILE / 2,
}));

export const PATH_CELLS: ReadonlySet<string> = (() => {
  const cells = new Set<string>();
  for (let i = 0; i < PATH_GRID.length - 1; i++) {
    const [c1, r1] = PATH_GRID[i];
    const [c2, r2] = PATH_GRID[i + 1];
    const dc = Math.sign(c2 - c1);
    const dr = Math.sign(r2 - r1);
    let c = c1;
    let r = r1;
    cells.add(`${c},${r}`);
    while (c !== c2 || r !== r2) {
      c += dc;
      r += dr;
      cells.add(`${c},${r}`);
    }
  }
  return cells;
})();

export function isPathCell(col: number, row: number): boolean {
  return PATH_CELLS.has(`${col},${row}`);
}

// --- Entities ---------------------------------------------------------------

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  damage: number;
  radius: number;
  armor: number;
  waypoint: number; // index of the waypoint it is heading to
  travelled: number; // px travelled, used for "first" targeting
  slowFactor: number;
  slowUntil: number; // game time when the slow expires
  shield: number;
  maxShield: number;
  poison: Array<{ dps: number; until: number; sourceId: number }>;
  acidUntil: number; // armor halved while acid eats at it
  stunUntil: number;
  frozenUntil: number;
  alive: boolean;
}

export interface Tower {
  id: number;
  type: TowerType;
  col: number;
  row: number;
  x: number;
  y: number;
  level: number;
  cooldown: number;
  angle: number;
  invested: number;
  kills: number;
  spec: SpecId | null; // chosen at Lv3 -> becomes Lv4, mutually exclusive
  auraTimer: number; // blizzard pulse timer
}

export interface Projectile {
  x: number;
  y: number;
  targetId: number;
  lastX: number;
  lastY: number;
  speed: number;
  damage: number;
  splash: number; // px
  slowFactor: number;
  slowDuration: number;
  type: TowerType;
  sourceId: number;
  chain: number;
  chainFalloff: number;
  critChance: number;
  critMult: number;
  poisonDps: number;
  poisonDuration: number;
  pierceArmor: boolean;
  stun: number; // seconds of stun on primary target
  acid: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface Lightning { points: Array<{ x: number; y: number }>; life: number }
export interface SpecialFx { kind: SpecialId; x: number; y: number; radius: number; life: number; maxLife: number }

export interface GameState {
  gold: number;
  lives: number;
  wave: number; // wave in progress, or next wave while phase === 'ready'
  phase: Phase;
  endless: boolean;
  time: number;
  enemies: Enemy[];
  towers: Tower[];
  projectiles: Projectile[];
  particles: Particle[];
  floaters: Floater[];
  spawnQueue: EnemyType[];
  spawnTimer: number;
  kills: number;
  leaked: number;
  nextId: number;
  message: string;
  specialCd: Record<SpecialId, number>; // seconds remaining
  lightning: Lightning[];
  specialFx: SpecialFx[];
}

export function createGame(): GameState {
  return {
    gold: START_GOLD,
    lives: START_LIVES,
    wave: 1,
    phase: 'ready',
    endless: false,
    time: 0,
    enemies: [],
    towers: [],
    projectiles: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    kills: 0,
    leaked: 0,
    nextId: 1,
    message: 'Place towers, then start wave 1.',
    specialCd: { meteor: 0, freeze: 0, goldrush: 0 },
    lightning: [],
    specialFx: [],
  };
}

// --- Waves ------------------------------------------------------------------

export function hpScale(wave: number): number {
  const endlessExtra = Math.max(0, wave - TOTAL_WAVES) * 0.1;
  return Math.pow(1.26, wave - 1) * (1 + endlessExtra);
}

export function waveComposition(wave: number): EnemyType[] {
  const bossWave = wave % 5 === 0;
  const count = 7 + wave + Math.floor(wave / 3) + Math.max(0, wave - TOTAL_WAVES);
  const list: EnemyType[] = [];
  for (let i = 0; i < count; i++) {
    if (wave >= 4 && i % 6 === 5) list.push('tank');
    else if (wave >= 6 && i % 8 === 6) list.push('wraith');
    else if (wave >= 7 && i % 7 === 3) list.push('armored');
    else if (wave >= 2 && i % 3 === 2) list.push('fast');
    else list.push('normal');
  }
  if (bossWave) {
    // Trim the escort a little and send the boss last.
    list.splice(Math.max(0, list.length - 4), 4);
    list.push('boss');
    if (wave >= TOTAL_WAVES) list.push('boss');
  }
  return list;
}

export function enemiesRemaining(state: GameState): number {
  return state.enemies.length + state.spawnQueue.length;
}

export function startWave(state: GameState): boolean {
  if (state.phase !== 'ready') return false;
  state.spawnQueue = waveComposition(state.wave);
  state.spawnTimer = 0;
  state.phase = 'wave';
  state.message =
    state.wave % 5 === 0 ? `Wave ${state.wave} — something big is coming…` : `Wave ${state.wave} incoming!`;
  return true;
}

export function continueEndless(state: GameState): void {
  if (state.phase !== 'won') return;
  state.endless = true;
  state.wave += 1; // victory leaves wave at TOTAL_WAVES; endless starts beyond it
  state.phase = 'ready';
  state.message = 'Endless mode — how long can the castle hold?';
}

// --- Towers -----------------------------------------------------------------

export interface TowerStats {
  range: number; // px
  damage: number;
  fireRate: number;
  splash: number; // px
  slowFactor: number;
  slowDuration: number;
  chain: number;
  chainFalloff: number;
  critChance: number;
  critMult: number;
  poisonDps: number;
  poisonDuration: number;
  pierceArmor: boolean;
  stun: number;
  acid: boolean;
  auraDps: number; // blizzard aura damage per second (0 = none)
}

export function towerStats(type: TowerType, level: number, spec: SpecId | null = null): TowerStats {
  const def = TOWER_DEFS[type];
  const lvl = Math.min(level, 3) - 1; // Lv4 power comes from the specialization
  const st: TowerStats = {
    range: def.range * TILE * (1 + lvl * 0.1),
    damage: def.damage * Math.pow(1.75, lvl),
    fireRate: def.fireRate * (1 + lvl * 0.12),
    splash: def.splash * TILE * (1 + lvl * 0.15),
    slowFactor: def.slowFactor,
    slowDuration: def.slowDuration,
    chain: def.chain + (type === 'tesla' ? lvl : 0),
    chainFalloff: 0.65,
    critChance: def.critChance,
    critMult: def.critMult,
    poisonDps: def.poisonDps * Math.pow(1.75, lvl),
    poisonDuration: def.poisonDuration,
    pierceArmor: false,
    stun: 0,
    acid: false,
    auraDps: 0,
  };
  switch (spec) {
    case 'rapid': st.fireRate *= 1.9; st.damage *= 0.85; break;
    case 'piercing': st.damage *= 1.7; st.pierceArmor = true; break;
    case 'cluster': st.splash *= 1.55; st.fireRate *= 1.25; break;
    case 'siege': st.damage *= 2.2; st.splash *= 1.2; st.fireRate *= 0.75; st.pierceArmor = true; break;
    case 'deepfreeze': st.slowFactor = 0.28; st.slowDuration = 3; st.damage *= 1.6; break;
    case 'blizzard': st.auraDps = 26; st.slowFactor = 0.62; st.slowDuration = 1.2; break;
    case 'storm': st.chain += 3; st.chainFalloff = 0.86; break;
    case 'overcharge': st.damage *= 2.1; st.fireRate *= 0.82; st.stun = 0.45; break;
    case 'deadeye': st.critChance = 0.5; st.critMult = 3.5; break;
    case 'railgun': st.damage *= 1.8; st.range *= 1.15; st.splash = 0.7 * TILE; st.fireRate *= 0.72; st.pierceArmor = true; break;
    case 'plague': st.poisonDps *= 1.45; st.poisonDuration = 4; break;
    case 'acid': st.damage *= 3; st.poisonDps *= 1.8; st.acid = true; break;
    case null: break;
  }
  return st;
}

export function upgradeCost(tower: Tower): number | null {
  if (tower.level >= 3) return null; // Lv3 -> choose a specialization instead
  const base = TOWER_DEFS[tower.type].cost;
  return Math.round(base * (tower.level === 1 ? 0.8 : 1.25));
}

export function specCost(tower: Tower): number {
  return Math.round(TOWER_DEFS[tower.type].cost * 2.6);
}

export function canSpecialize(tower: Tower): boolean {
  return tower.level === 3 && tower.spec === null;
}

export function sellValue(tower: Tower): number {
  return Math.floor(tower.invested * 0.7);
}

export function towerAt(state: GameState, col: number, row: number): Tower | undefined {
  return state.towers.find((t) => t.col === col && t.row === row);
}

export function canPlace(state: GameState, col: number, row: number): boolean {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
  if (isPathCell(col, row)) return false;
  return !towerAt(state, col, row);
}

export function placeTower(state: GameState, type: TowerType, col: number, row: number): Tower | null {
  const def = TOWER_DEFS[type];
  if (!canPlace(state, col, row) || state.gold < def.cost) return null;
  if (state.phase === 'over' || state.phase === 'won') return null;
  state.gold -= def.cost;
  const tower: Tower = {
    id: state.nextId++,
    type,
    col,
    row,
    x: col * TILE + TILE / 2,
    y: row * TILE + TILE / 2,
    level: 1,
    cooldown: 0,
    angle: -Math.PI / 2,
    invested: def.cost,
    kills: 0,
    spec: null,
    auraTimer: 0,
  };
  state.towers.push(tower);
  burst(state, tower.x, tower.y, def.color, 10, 60);
  return tower;
}

export function upgradeTower(state: GameState, tower: Tower): boolean {
  const cost = upgradeCost(tower);
  if (cost === null || state.gold < cost) return false;
  state.gold -= cost;
  tower.invested += cost;
  tower.level += 1;
  burst(state, tower.x, tower.y, '#ffd97a', 16, 80);
  addFloater(state, tower.x, tower.y - 26, `Lv ${tower.level}`, '#ffd97a');
  return true;
}

export function specializeTower(state: GameState, tower: Tower, spec: SpecId): boolean {
  if (!canSpecialize(tower)) return false;
  if (!SPEC_DEFS[tower.type].some((d) => d.id === spec)) return false;
  const cost = specCost(tower);
  if (state.gold < cost) return false;
  state.gold -= cost;
  tower.invested += cost;
  tower.spec = spec;
  tower.level = MAX_LEVEL;
  const def = SPEC_DEFS[tower.type].find((d) => d.id === spec)!;
  burst(state, tower.x, tower.y, TOWER_DEFS[tower.type].color, 30, 110);
  burst(state, tower.x, tower.y, '#ffd97a', 18, 80);
  addFloater(state, tower.x, tower.y - 30, `${def.icon} ${def.name}!`, '#ffd97a');
  state.message = `${TOWER_DEFS[tower.type].name} specialized: ${def.name}.`;
  return true;
}

// --- Special abilities --------------------------------------------------------

export function meteorDamage(state: GameState): number {
  return Math.round(240 + state.wave * 42);
}
export function goldRushAmount(state: GameState): number {
  return 110 + state.wave * 12;
}

export function castSpecial(state: GameState, id: SpecialId, x = 0, y = 0): boolean {
  if (state.phase === 'over' || state.phase === 'won') return false;
  if (state.specialCd[id] > 0) return false;
  state.specialCd[id] = SPECIAL_DEFS[id].cooldown;
  if (id === 'meteor') {
    const dmg = meteorDamage(state);
    state.specialFx.push({ kind: 'meteor', x, y, radius: METEOR_RADIUS, life: 0, maxLife: 0.9 });
    burst(state, x, y, '#ffb35e', 42, 190);
    burst(state, x, y, '#ff7a5e', 24, 120);
    addFloater(state, x, y - METEOR_RADIUS * 0.5, '☄️', '#ffb35e');
    for (const e of [...state.enemies]) {
      if (e.alive && Math.hypot(e.x - x, e.y - y) <= METEOR_RADIUS + e.radius * 0.5) {
        damageEnemy(state, e, dmg, 'cannon', -1, { pierceArmor: true });
      }
    }
    state.enemies = state.enemies.filter((e) => e.alive);
    state.message = 'Meteor strike!';
  } else if (id === 'freeze') {
    state.specialFx.push({ kind: 'freeze', x: WIDTH / 2, y: HEIGHT / 2, radius: WIDTH, life: 0, maxLife: 1.1 });
    for (const e of state.enemies) {
      if (!e.alive) continue;
      e.frozenUntil = Math.max(e.frozenUntil, state.time + (e.type === 'boss' ? 1.4 : 3));
      burst(state, e.x, e.y, '#bdf0ff', 6, 50);
    }
    state.message = 'Freeze wave — everything stops!';
  } else {
    const amount = goldRushAmount(state);
    state.gold += amount;
    state.specialFx.push({ kind: 'goldrush', x: WIDTH - 60, y: 50, radius: 90, life: 0, maxLife: 1 });
    addFloater(state, WIDTH - 70, 44, `+${amount} 💰`, '#ffd97a');
    state.message = `Gold Rush! +${amount} gold.`;
  }
  return true;
}

export function sellTower(state: GameState, tower: Tower): void {
  state.gold += sellValue(tower);
  state.towers = state.towers.filter((t) => t.id !== tower.id);
  burst(state, tower.x, tower.y, '#c9d4e3', 10, 55);
}

// --- Effects ----------------------------------------------------------------

function burst(state: GameState, x: number, y: number, color: string, n: number, speed: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.4,
      color,
      size: 2 + Math.random() * 2.5,
    });
  }
}

function addFloater(state: GameState, x: number, y: number, text: string, color: string): void {
  state.floaters.push({ x, y, text, color, life: 0 });
}

// --- Simulation -------------------------------------------------------------

function spawnEnemy(state: GameState, type: EnemyType): void {
  const def = ENEMY_DEFS[type];
  const hp = Math.round(def.hp * hpScale(state.wave));
  const reward = Math.round(def.reward * (1 + (state.wave - 1) * 0.025));
  state.enemies.push({
    id: state.nextId++,
    type,
    x: WAYPOINTS[0].x,
    y: WAYPOINTS[0].y,
    hp,
    maxHp: hp,
    speed: def.speed,
    reward,
    damage: def.damage,
    radius: def.radius,
    armor: def.armor,
    waypoint: 1,
    travelled: 0,
    slowFactor: 1,
    slowUntil: 0,
    shield: Math.round(hp * def.shieldFrac),
    maxShield: Math.round(hp * def.shieldFrac),
    poison: [],
    acidUntil: 0,
    stunUntil: 0,
    frozenUntil: 0,
    alive: true,
  });
}

interface DamageOpts { pierceArmor?: boolean; crit?: boolean; isPoison?: boolean }

function damageEnemy(
  state: GameState, enemy: Enemy, rawDamage: number, type: TowerType, sourceId: number,
  opts: DamageOpts = {},
): void {
  if (!enemy.alive) return;
  let dealt = rawDamage;
  if (!opts.isPoison) {
    let armor = enemy.armor;
    if (state.time < enemy.acidUntil) armor = Math.floor(armor / 2);
    if (opts.pierceArmor) armor = 0;
    else if (type === 'cannon') armor = Math.floor(armor / 4);
    dealt = Math.max(1, rawDamage - armor);
  }
  // Wraith shield absorbs first (poison bypasses it — it eats from inside).
  if (enemy.shield > 0 && !opts.isPoison) {
    const absorbed = Math.min(enemy.shield, dealt);
    enemy.shield -= absorbed;
    dealt -= absorbed;
    if (enemy.shield <= 0 && absorbed > 0) burst(state, enemy.x, enemy.y, '#7fe8d8', 10, 70);
  }
  enemy.hp -= dealt;
  if (opts.crit && dealt > 0) {
    addFloater(state, enemy.x, enemy.y - enemy.radius - 16, `CRIT ${Math.round(dealt)}`, '#ffe97a');
  }
  if (enemy.hp <= 0) {
    enemy.alive = false;
    state.kills += 1;
    state.gold += enemy.reward;
    const source = state.towers.find((t) => t.id === sourceId);
    if (source) source.kills += 1;
    addFloater(state, enemy.x, enemy.y - enemy.radius - 4, `+${enemy.reward}`, '#ffd97a');
    burst(state, enemy.x, enemy.y, ENEMY_DEFS[enemy.type].color, enemy.type === 'boss' ? 42 : 12, 90);
    if (enemy.type === 'boss') state.message = 'Boss down! The castle cheers.';
    // Plague: poison jumps to neighbours when its victim dies.
    if (source?.spec === 'plague' && enemy.poison.length > 0) {
      const spread = Math.max(...enemy.poison.map((q) => q.dps)) * 0.8;
      for (const other of state.enemies) {
        if (other.alive && other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= TILE * 1.9) {
          applyPoison(other, spread, 3, sourceId, state.time);
          burst(state, other.x, other.y, '#9fe05e', 5, 45);
        }
      }
    }
  }
}

function applyPoison(enemy: Enemy, dps: number, duration: number, sourceId: number, now: number): void {
  enemy.poison = enemy.poison.filter((q) => q.until > now);
  if (enemy.poison.length >= 6) {
    // Refresh the weakest stack instead of growing without bound.
    const weakest = enemy.poison.reduce((a, b) => (a.dps <= b.dps ? a : b));
    weakest.dps = Math.max(weakest.dps, dps);
    weakest.until = now + duration;
    weakest.sourceId = sourceId;
    return;
  }
  enemy.poison.push({ dps, until: now + duration, sourceId });
}

function hitWithProjectile(state: GameState, p: Projectile, target: Enemy | undefined): void {
  const applyHit = (e: Enemy, damage: number) => {
    if (p.slowDuration > 0) {
      const current = state.time < e.slowUntil ? e.slowFactor : 1;
      e.slowFactor = Math.min(current, p.slowFactor);
      e.slowUntil = state.time + p.slowDuration;
      burst(state, e.x, e.y, '#9fe3ff', 5, 45);
    }
    if (p.poisonDps > 0) {
      applyPoison(e, p.poisonDps, p.poisonDuration, p.sourceId, state.time);
      burst(state, e.x, e.y, '#b8f07a', 6, 50);
    }
    if (p.acid) e.acidUntil = state.time + 4;
    if (p.stun > 0 && e.type !== 'boss') e.stunUntil = Math.max(e.stunUntil, state.time + p.stun);
    else if (p.stun > 0) e.stunUntil = Math.max(e.stunUntil, state.time + p.stun * 0.35);
    let dmg = damage;
    let crit = false;
    if (p.critChance > 0 && Math.random() < p.critChance) {
      dmg *= p.critMult;
      crit = true;
      burst(state, e.x, e.y, '#ffe97a', 10, 85);
    }
    damageEnemy(state, e, dmg, p.type, p.sourceId, { pierceArmor: p.pierceArmor, crit });
  };

  if (p.splash > 0) {
    burst(state, p.x, p.y, '#f0a35e', 16, 110);
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= p.splash + e.radius * 0.5) {
        applyHit(e, p.damage * (e === target ? 1 : 0.65));
      }
    }
  } else if (target && target.alive) {
    applyHit(target, p.damage);
    // Tesla chain lightning: jump to nearest unhit enemies.
    if (p.chain > 0) {
      const hit = new Set<number>([target.id]);
      let from = target;
      let dmg = p.damage;
      const points = [{ x: p.x, y: p.y }, { x: target.x, y: target.y }];
      for (let i = 0; i < p.chain; i++) {
        let next: Enemy | undefined;
        let bestD = TILE * 2.1;
        for (const e of state.enemies) {
          if (!e.alive || hit.has(e.id)) continue;
          const d = Math.hypot(e.x - from.x, e.y - from.y);
          if (d < bestD) { bestD = d; next = e; }
        }
        if (!next) break;
        hit.add(next.id);
        dmg *= p.chainFalloff;
        points.push({ x: next.x, y: next.y });
        burst(state, next.x, next.y, '#cdb0ff', 6, 70);
        damageEnemy(state, next, dmg, p.type, p.sourceId, { pierceArmor: p.pierceArmor });
        from = next;
      }
      if (points.length > 2) state.lightning.push({ points, life: 0 });
    }
  }
}

/** Advance the simulation by dt seconds (call with dt <= ~1/20). */
export function step(state: GameState, dt: number): void {
  if (state.phase === 'over' || state.phase === 'won') {
    updateFx(state, dt);
    return;
  }
  state.time += dt;
  for (const id of SPECIAL_ORDER) state.specialCd[id] = Math.max(0, state.specialCd[id] - dt);

  // Poison ticks (bypasses armor and shields).
  for (const e of state.enemies) {
    if (!e.alive || e.poison.length === 0) continue;
    e.poison = e.poison.filter((q) => q.until > state.time);
    for (const q of e.poison) {
      if (!e.alive) break;
      damageEnemy(state, e, q.dps * dt, 'alchemist', q.sourceId, { isPoison: true });
    }
  }
  state.enemies = state.enemies.filter((e) => e.alive);

  // Spawning
  if (state.phase === 'wave' && state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const type = state.spawnQueue.shift()!;
      spawnEnemy(state, type);
      state.spawnTimer = type === 'fast' ? 0.38 : type === 'boss' ? 1.4 : type === 'wraith' ? 0.55 : 0.74;
    }
  }

  // Enemy movement
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const frozen = state.time < e.frozenUntil;
    const stunned = state.time < e.stunUntil;
    const slow = frozen || stunned ? 0 : state.time < e.slowUntil ? e.slowFactor : 1;
    let move = e.speed * slow * dt;
    while (move > 0 && e.waypoint < WAYPOINTS.length) {
      const wp = WAYPOINTS[e.waypoint];
      const dx = wp.x - e.x;
      const dy = wp.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= move) {
        e.x = wp.x;
        e.y = wp.y;
        e.travelled += dist;
        move -= dist;
        e.waypoint += 1;
      } else {
        e.x += (dx / dist) * move;
        e.y += (dy / dist) * move;
        e.travelled += move;
        move = 0;
      }
    }
    if (e.waypoint >= WAYPOINTS.length) {
      e.alive = false;
      state.leaked += 1;
      state.lives -= e.damage;
      addFloater(state, WIDTH - 34, e.y - 22, `-${e.damage} ❤`, '#ff7a8a');
      burst(state, WIDTH - 12, e.y, '#ff7a8a', 14, 80);
      if (state.lives <= 0) {
        state.lives = 0;
        state.phase = 'over';
        state.message = 'The castle has fallen.';
      } else {
        state.message = e.type === 'boss' ? 'The boss broke through!' : 'An enemy slipped past!';
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.alive);

  // Towers acquire the enemy furthest along the path within range ("first").
  for (const tower of state.towers) {
    tower.cooldown -= dt;
    const stats = towerStats(tower.type, tower.level, tower.spec);
    let best: Enemy | undefined;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - tower.x, e.y - tower.y);
      if (d <= stats.range + e.radius && (!best || e.travelled > best.travelled)) best = e;
    }
    // Blizzard aura pulse.
    if (stats.auraDps > 0) {
      tower.auraTimer -= dt;
      if (tower.auraTimer <= 0) {
        tower.auraTimer = 0.5;
        for (const e of state.enemies) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - tower.x, e.y - tower.y) <= stats.range + e.radius) {
            const current = state.time < e.slowUntil ? e.slowFactor : 1;
            e.slowFactor = Math.min(current, 0.62);
            e.slowUntil = Math.max(e.slowUntil, state.time + 0.7);
            damageEnemy(state, e, stats.auraDps * 0.5, 'frost', tower.id, {});
          }
        }
        state.enemies = state.enemies.filter((e) => e.alive);
      }
    }
    if (best) {
      tower.angle = Math.atan2(best.y - tower.y, best.x - tower.x);
      if (tower.cooldown <= 0) {
        const def = TOWER_DEFS[tower.type];
        tower.cooldown = 1 / stats.fireRate;
        state.projectiles.push({
          x: tower.x + Math.cos(tower.angle) * 16,
          y: tower.y + Math.sin(tower.angle) * 16,
          targetId: best.id,
          lastX: best.x,
          lastY: best.y,
          speed: def.projectileSpeed,
          damage: stats.damage,
          splash: stats.splash,
          slowFactor: stats.slowFactor,
          slowDuration: stats.slowDuration,
          type: tower.type,
          sourceId: tower.id,
          chain: stats.chain,
          chainFalloff: stats.chainFalloff,
          critChance: stats.critChance,
          critMult: stats.critMult,
          poisonDps: stats.poisonDps,
          poisonDuration: stats.poisonDuration,
          pierceArmor: stats.pierceArmor,
          stun: stats.stun,
          acid: stats.acid,
        });
      }
    }
  }

  // Projectiles (homing)
  const remaining: Projectile[] = [];
  for (const p of state.projectiles) {
    const target = state.enemies.find((e) => e.id === p.targetId && e.alive);
    if (target) {
      p.lastX = target.x;
      p.lastY = target.y;
    }
    const dx = p.lastX - p.x;
    const dy = p.lastY - p.y;
    const dist = Math.hypot(dx, dy);
    const move = p.speed * dt;
    if (dist <= Math.max(move, 6)) {
      p.x = p.lastX;
      p.y = p.lastY;
      hitWithProjectile(state, p, target);
    } else {
      p.x += (dx / dist) * move;
      p.y += (dy / dist) * move;
      remaining.push(p);
    }
  }
  state.projectiles = remaining;
  state.enemies = state.enemies.filter((e) => e.alive);

  updateFx(state, dt);

  // Wave cleared?
  if (state.phase === 'wave' && state.spawnQueue.length === 0 && state.enemies.length === 0) {
    const bonus = 18 + state.wave * 2;
    state.gold += bonus;
    if (state.wave >= TOTAL_WAVES && !state.endless) {
      state.phase = 'won';
      state.message = `Victory! Wave ${TOTAL_WAVES} cleared (+${bonus} bonus gold).`;
    } else {
      state.message = `Wave ${state.wave} cleared! +${bonus} bonus gold.`;
      state.wave += 1;
      state.phase = 'ready';
    }
  }
}

function updateFx(state: GameState, dt: number): void {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  for (const f of state.floaters) {
    f.life += dt;
    f.y -= 26 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life < 1.1);
  for (const l of state.lightning) l.life += dt;
  state.lightning = state.lightning.filter((l) => l.life < 0.22);
  for (const f of state.specialFx) f.life += dt;
  state.specialFx = state.specialFx.filter((f) => f.life < f.maxLife);
}
