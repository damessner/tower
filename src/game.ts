// Tower — pure game logic (no DOM). Rendering and input live in App.tsx,
// which keeps this file easy to simulate headlessly in tests.

export const COLS = 16;
export const ROWS = 10;
export const TILE = 48;
export const WIDTH = COLS * TILE; // 768
export const HEIGHT = ROWS * TILE; // 480
export const TOTAL_WAVES = 15;
export const START_GOLD = 190;
export const START_LIVES = 20;

export type TowerType = 'arrow' | 'cannon' | 'frost';
export type EnemyType = 'normal' | 'fast' | 'tank' | 'armored' | 'boss';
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
    color: '#5fc7e8',
    blurb: 'Chills enemies, nearly halving their speed.',
  },
};

export const TOWER_ORDER: TowerType[] = ['arrow', 'cannon', 'frost'];
export const MAX_LEVEL = 3;

interface EnemyDef {
  hp: number;
  speed: number; // px per second
  reward: number;
  damage: number; // lives lost if it leaks
  radius: number;
  armor: number; // flat damage reduction per hit (cannon ignores most of it)
  color: string;
}

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  normal: { hp: 32, speed: 56, reward: 6, damage: 1, radius: 13, armor: 0, color: '#d84a5a' },
  fast: { hp: 20, speed: 108, reward: 7, damage: 1, radius: 11, armor: 0, color: '#f08c3c' },
  tank: { hp: 190, speed: 33, reward: 15, damage: 2, radius: 17, armor: 0, color: '#9a5fd0' },
  armored: { hp: 105, speed: 46, reward: 13, damage: 1, radius: 14, armor: 5, color: '#8fa3b8' },
  boss: { hp: 650, speed: 27, reward: 160, damage: 6, radius: 24, armor: 3, color: '#c22e4a' },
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
  };
}

// --- Waves ------------------------------------------------------------------

export function hpScale(wave: number): number {
  const endlessExtra = Math.max(0, wave - TOTAL_WAVES) * 0.1;
  return Math.pow(1.22, wave - 1) * (1 + endlessExtra);
}

export function waveComposition(wave: number): EnemyType[] {
  const bossWave = wave % 5 === 0;
  const count = 7 + wave + Math.max(0, wave - TOTAL_WAVES);
  const list: EnemyType[] = [];
  for (let i = 0; i < count; i++) {
    if (wave >= 4 && i % 6 === 5) list.push('tank');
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
}

export function towerStats(type: TowerType, level: number): TowerStats {
  const def = TOWER_DEFS[type];
  const lvl = level - 1;
  return {
    range: def.range * TILE * (1 + lvl * 0.1),
    damage: def.damage * Math.pow(1.75, lvl),
    fireRate: def.fireRate * (1 + lvl * 0.12),
    splash: def.splash * TILE * (1 + lvl * 0.15),
  };
}

export function upgradeCost(tower: Tower): number | null {
  if (tower.level >= MAX_LEVEL) return null;
  const base = TOWER_DEFS[tower.type].cost;
  return Math.round(base * (tower.level === 1 ? 0.8 : 1.25));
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
  const reward = Math.round(def.reward * (1 + (state.wave - 1) * 0.04));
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
    alive: true,
  });
}

function damageEnemy(state: GameState, enemy: Enemy, rawDamage: number, type: TowerType, sourceId: number): void {
  if (!enemy.alive) return;
  const armor = type === 'cannon' ? Math.floor(enemy.armor / 4) : enemy.armor;
  const dealt = Math.max(1, rawDamage - armor);
  enemy.hp -= dealt;
  if (enemy.hp <= 0) {
    enemy.alive = false;
    state.kills += 1;
    state.gold += enemy.reward;
    const source = state.towers.find((t) => t.id === sourceId);
    if (source) source.kills += 1;
    addFloater(state, enemy.x, enemy.y - enemy.radius - 4, `+${enemy.reward}`, '#ffd97a');
    burst(state, enemy.x, enemy.y, ENEMY_DEFS[enemy.type].color, enemy.type === 'boss' ? 42 : 12, 90);
    if (enemy.type === 'boss') state.message = 'Boss down! The castle cheers.';
  }
}

function hitWithProjectile(state: GameState, p: Projectile, target: Enemy | undefined): void {
  if (p.splash > 0) {
    burst(state, p.x, p.y, '#f0a35e', 16, 110);
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= p.splash + e.radius * 0.5) {
        const falloff = e === target ? 1 : 0.65;
        damageEnemy(state, e, p.damage * falloff, p.type, p.sourceId);
      }
    }
  } else if (target && target.alive) {
    if (p.slowDuration > 0) {
      const current = state.time < target.slowUntil ? target.slowFactor : 1;
      target.slowFactor = Math.min(current, p.slowFactor);
      target.slowUntil = state.time + p.slowDuration;
      burst(state, target.x, target.y, '#9fe3ff', 5, 45);
    }
    damageEnemy(state, target, p.damage, p.type, p.sourceId);
  }
}

/** Advance the simulation by dt seconds (call with dt <= ~1/20). */
export function step(state: GameState, dt: number): void {
  if (state.phase === 'over' || state.phase === 'won') {
    updateFx(state, dt);
    return;
  }
  state.time += dt;

  // Spawning
  if (state.phase === 'wave' && state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const type = state.spawnQueue.shift()!;
      spawnEnemy(state, type);
      state.spawnTimer = type === 'fast' ? 0.38 : type === 'boss' ? 1.4 : 0.78;
    }
  }

  // Enemy movement
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const slow = state.time < e.slowUntil ? e.slowFactor : 1;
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
    const stats = towerStats(tower.type, tower.level);
    let best: Enemy | undefined;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - tower.x, e.y - tower.y);
      if (d <= stats.range + e.radius && (!best || e.travelled > best.travelled)) best = e;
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
          slowFactor: def.slowFactor,
          slowDuration: def.slowDuration,
          type: tower.type,
          sourceId: tower.id,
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
}
