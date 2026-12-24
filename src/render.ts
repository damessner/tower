// Tower — canvas renderer. All drawing lives here; game.ts stays pure logic.
// Visual effects are derived from state the logic already exposes (tower
// angle/cooldown, projectile identity, enemy hp/positions, floaters), so
// balance and simulation are untouched.

import {
  COLS, ENEMY_DEFS, HEIGHT, METEOR_RADIUS, ROWS, SPEC_DEFS, TILE, TOWER_DEFS, WAYPOINTS, WIDTH,
  canPlace, isPathCell, towerStats,
  type Enemy, type GameState, type Projectile, type SpecId, type Tower, type TowerType,
} from './game';

export interface HoverCell { col: number; row: number; inside: boolean }

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Deterministic pseudo-random in [0,1) from a numeric seed. */
function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function rand(seed: number, lo: number, hi: number): number {
  return lo + seeded(seed) * (hi - lo);
}

function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}
function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}
function poly(ctx: Ctx, pts: Array<[number, number]>) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}
function star(ctx: Ctx, x: number, y: number, r: number, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i / 10) * TAU;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
// Gradients are cached: their coordinates live in local user space, so one
// instance can be repainted under any transform. Creating gradients every
// frame for every sprite is a classic source of phone jank.
const gradientCache = new Map<string, CanvasGradient>();
function cachedGradient(key: string, make: () => CanvasGradient): CanvasGradient {
  let g = gradientCache.get(key);
  if (!g) {
    g = make();
    gradientCache.set(key, g);
  }
  return g;
}

function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.38) {
  const g = cachedGradient('shadow', () => {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    return grad;
  });
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.fillStyle = g;
  circle(ctx, 0, 0, 1);
  ctx.fill();
  ctx.restore();
}
function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  const g = cachedGradient(`glow:${color}`, () => {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    return grad;
  });
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = g;
  circle(ctx, 0, 0, 1);
  ctx.fill();
  ctx.restore();
}

// --- Path geometry ----------------------------------------------------------

interface Seg { x1: number; y1: number; x2: number; y2: number; len: number; angle: number; start: number }
const SEGMENTS: Seg[] = (() => {
  const segs: Seg[] = [];
  let acc = 0;
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const a = WAYPOINTS[i];
    const b = WAYPOINTS[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, len, angle: Math.atan2(b.y - a.y, b.x - a.x), start: acc });
    acc += len;
  }
  return segs;
})();
const PATH_LENGTH = SEGMENTS.reduce((s, seg) => s + seg.len, 0);

function pointAlongPath(d: number): { x: number; y: number; angle: number } {
  const dist = clamp(d, 0, PATH_LENGTH - 0.001);
  for (const seg of SEGMENTS) {
    if (dist <= seg.start + seg.len) {
      const t = (dist - seg.start) / seg.len;
      return { x: lerp(seg.x1, seg.x2, t), y: lerp(seg.y1, seg.y2, t), angle: seg.angle };
    }
  }
  const last = SEGMENTS[SEGMENTS.length - 1];
  return { x: last.x2, y: last.y2, angle: last.angle };
}

function tracePath(ctx: Ctx, offsetY = 0) {
  ctx.beginPath();
  ctx.moveTo(WAYPOINTS[0].x, WAYPOINTS[0].y + offsetY);
  for (const wp of WAYPOINTS.slice(1)) ctx.lineTo(wp.x, wp.y + offsetY);
}

// --- Visual effects state ---------------------------------------------------

type SparkShape = 'spark' | 'smoke' | 'soul' | 'shard' | 'coin';
interface Spark {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; color: string;
  shape: SparkShape; rot: number; vr: number;
}
interface Shock { x: number; y: number; life: number; maxLife: number; maxR: number; color: string; width: number }
interface EnemyVis { x: number; y: number; hp: number; angle: number; flash: number; type: Enemy['type']; radius: number }
interface TowerVis { cooldown: number; recoil: number; muzzle: number; angle: number }
interface ProjVis { x: number; y: number; type: TowerType; trail: Array<{ x: number; y: number }>; emit: number }

const MAX_SPARKS = 240;

export class VisualFx {
  sparks: Spark[] = [];
  shocks: Shock[] = [];
  enemyVis = new Map<number, EnemyVis>();
  towerVis = new Map<number, TowerVis>();
  projVis = new Map<Projectile, ProjVis>();

  private addSpark(s: Spark) {
    if (this.sparks.length >= MAX_SPARKS) this.sparks.splice(0, this.sparks.length - MAX_SPARKS + 1);
    this.sparks.push(s);
  }

  burst(x: number, y: number, color: string, n: number, speed: number, shape: SparkShape = 'spark', size = 2.6, life = 0.55) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.25 + Math.random() * 0.85);
      this.addSpark({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - (shape === 'soul' ? 26 : 0),
        life: 0, maxLife: life * (0.6 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.9), color, shape,
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10,
      });
    }
  }

  shock(x: number, y: number, maxR: number, color: string, width = 3, life = 0.42) {
    this.shocks.push({ x, y, life: 0, maxLife: life, maxR, color, width });
    if (this.shocks.length > 24) this.shocks.shift();
  }

  /** Advance visual-only state. dt is game-scaled seconds (0 while paused). */
  update(g: GameState, dt: number) {
    if (dt <= 0) return;

    // Towers: detect shots via cooldown jumping up; smooth aim; recoil decay.
    const seenTowers = new Set<number>();
    for (const t of g.towers) {
      seenTowers.add(t.id);
      let vis = this.towerVis.get(t.id);
      if (!vis) {
        vis = { cooldown: t.cooldown, recoil: 0, muzzle: 0, angle: t.angle };
        this.towerVis.set(t.id, vis);
        this.shock(t.x, t.y, 30, TOWER_DEFS[t.type].color, 2.5, 0.5);
      }
      if (t.cooldown > vis.cooldown + 0.02) {
        vis.recoil = 1;
        vis.muzzle = 1;
        const tipX = t.x + Math.cos(t.angle) * 24;
        const tipY = t.y + Math.sin(t.angle) * 24;
        if (t.type === 'cannon') {
          this.burst(tipX, tipY, '#ffb35e', 7, 95, 'spark', 3, 0.3);
          this.burst(tipX, tipY, 'rgba(200,205,215,0.8)', 5, 34, 'smoke', 6, 0.9);
        } else if (t.type === 'frost') {
          this.burst(tipX, tipY, '#bdf0ff', 6, 55, 'shard', 2.6, 0.45);
        } else if (t.type === 'tesla') {
          this.burst(tipX, tipY, '#cdb0ff', 8, 85, 'spark', 2.4, 0.35);
        } else if (t.type === 'sniper') {
          this.burst(tipX, tipY, '#d8ffe2', 5, 110, 'spark', 2, 0.25);
          this.burst(tipX, tipY, 'rgba(200,205,215,0.8)', 3, 26, 'smoke', 5, 0.8);
        } else if (t.type === 'alchemist') {
          this.burst(tipX, tipY, '#b8f07a', 7, 55, 'spark', 2.8, 0.5);
        } else {
          this.burst(tipX, tipY, '#ffe9b0', 3, 60, 'spark', 2, 0.25);
        }
      }
      vis.cooldown = t.cooldown;
      // Shortest-arc angle smoothing.
      let diff = t.angle - vis.angle;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      vis.angle += diff * Math.min(1, dt * 14);
      vis.recoil *= Math.exp(-dt * 9);
      vis.muzzle *= Math.exp(-dt * 16);
    }
    for (const id of [...this.towerVis.keys()]) if (!seenTowers.has(id)) this.towerVis.delete(id);

    // Enemies: facing from movement, hit flash from hp drops, death/leak bursts.
    const seenEnemies = new Set<number>();
    for (const e of g.enemies) {
      seenEnemies.add(e.id);
      const prev = this.enemyVis.get(e.id);
      if (prev) {
        const dx = e.x - prev.x;
        const dy = e.y - prev.y;
        if (Math.hypot(dx, dy) > 0.4) prev.angle = Math.atan2(dy, dx);
        if (e.hp < prev.hp - 0.01) {
          prev.flash = 1;
          this.burst(e.x, e.y, '#ffffff', 2, 55, 'spark', 1.8, 0.28);
        }
        prev.x = e.x; prev.y = e.y; prev.hp = e.hp;
        prev.flash *= Math.exp(-dt * 10);
      } else {
        this.enemyVis.set(e.id, { x: e.x, y: e.y, hp: e.hp, angle: 0, flash: 0, type: e.type, radius: e.radius });
      }
    }
    for (const [id, prev] of [...this.enemyVis.entries()]) {
      if (seenEnemies.has(id)) continue;
      this.enemyVis.delete(id);
      if (prev.x > WIDTH - 72) {
        // Leaked through the gate.
        this.shock(WIDTH - 18, prev.y, 44, '#ff7a8a', 4, 0.55);
        this.burst(WIDTH - 20, prev.y, '#ff7a8a', 12, 85, 'spark', 2.8, 0.5);
      } else if (prev.x > -10) {
        // Died on the field: soul wisps + coin glints + a soft ring.
        const color = ENEMY_DEFS[prev.type].color;
        this.burst(prev.x, prev.y, color, prev.type === 'boss' ? 26 : 10, 70, 'soul', 3.4, 0.9);
        this.burst(prev.x, prev.y - 4, '#ffd97a', prev.type === 'boss' ? 16 : 6, 65, 'coin', 2.6, 0.7);
        this.shock(prev.x, prev.y, prev.type === 'boss' ? 78 : 34, color, 3, prev.type === 'boss' ? 0.7 : 0.4);
        if (prev.type === 'boss') this.shock(prev.x, prev.y, 118, '#ffd97a', 2.5, 0.9);
      }
    }

    // Projectiles: trails, smoke/sparkle emission, impact bursts on removal.
    const seenProj = new Set<Projectile>();
    for (const p of g.projectiles) {
      seenProj.add(p);
      let vis = this.projVis.get(p);
      if (!vis) {
        vis = { x: p.x, y: p.y, type: p.type, trail: [{ x: p.x, y: p.y }], emit: 0 };
        this.projVis.set(p, vis);
      }
      vis.x = p.x; vis.y = p.y;
      const lastPt = vis.trail[vis.trail.length - 1];
      if (!lastPt || Math.hypot(p.x - lastPt.x, p.y - lastPt.y) > 5) {
        vis.trail.push({ x: p.x, y: p.y });
        if (vis.trail.length > 11) vis.trail.shift();
      }
      vis.emit -= dt;
      if (vis.emit <= 0) {
        if (p.type === 'cannon') {
          vis.emit = 0.045;
          this.addSpark({
            x: p.x, y: p.y, vx: (Math.random() - 0.5) * 14, vy: -12 - Math.random() * 10,
            life: 0, maxLife: 0.65, size: 4.5 + Math.random() * 3,
            color: 'rgba(190,196,208,0.75)', shape: 'smoke', rot: 0, vr: 0,
          });
        } else if (p.type === 'tesla' || p.type === 'alchemist') {
          vis.emit = 0.04;
          this.addSpark({
            x: p.x, y: p.y, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 26,
            life: 0, maxLife: 0.35, size: 2, color: p.type === 'tesla' ? '#cdb0ff' : '#b8f07a',
            shape: 'spark', rot: 0, vr: 0,
          });
        } else if (p.type === 'frost') {
          vis.emit = 0.05;
          this.addSpark({
            x: p.x, y: p.y, vx: (Math.random() - 0.5) * 22, vy: 8 + Math.random() * 16,
            life: 0, maxLife: 0.45, size: 1.9, color: '#bdf0ff', shape: 'shard',
            rot: Math.random() * TAU, vr: 6,
          });
        }
      }
    }
    for (const [p, vis] of [...this.projVis.entries()]) {
      if (seenProj.has(p)) continue;
      this.projVis.delete(p);
      if (vis.type === 'cannon') {
        this.shock(vis.x, vis.y, 56, '#f0a35e', 4.5, 0.45);
        this.shock(vis.x, vis.y, 34, '#ffe0ae', 3, 0.32);
        this.burst(vis.x, vis.y, '#ffb35e', 16, 150, 'spark', 3.2, 0.5);
        this.burst(vis.x, vis.y, 'rgba(160,150,140,0.85)', 8, 46, 'smoke', 8, 1.0);
      } else if (vis.type === 'tesla') {
        this.shock(vis.x, vis.y, 30, '#b78cff', 3, 0.35);
        this.burst(vis.x, vis.y, '#cdb0ff', 10, 95, 'spark', 2.6, 0.4);
      } else if (vis.type === 'sniper') {
        this.shock(vis.x, vis.y, 24, '#7fe0a8', 2.5, 0.3);
        this.burst(vis.x, vis.y, '#d8ffe2', 8, 90, 'spark', 2.4, 0.35);
      } else if (vis.type === 'alchemist') {
        this.shock(vis.x, vis.y, 28, '#9fe05e', 2.5, 0.45);
        this.burst(vis.x, vis.y, '#b8f07a', 12, 70, 'spark', 3, 0.6);
        this.burst(vis.x, vis.y, 'rgba(140,220,90,0.8)', 5, 30, 'smoke', 7, 0.9);
      } else if (vis.type === 'frost') {
        this.shock(vis.x, vis.y, 26, '#8fe3ff', 2.5, 0.38);
        this.burst(vis.x, vis.y, '#bdf0ff', 8, 70, 'shard', 2.6, 0.5);
      } else {
        this.burst(vis.x, vis.y, '#ffe9b0', 4, 62, 'spark', 2, 0.3);
      }
    }

    // Integrate sparks and shockwaves.
    for (const s of this.sparks) {
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      const drag = s.shape === 'smoke' ? 0.94 : s.shape === 'soul' ? 0.97 : 0.9;
      s.vx *= Math.pow(drag, dt * 60);
      s.vy *= Math.pow(drag, dt * 60);
      if (s.shape === 'soul') s.vy -= 34 * dt;
      if (s.shape === 'coin') s.vy += 130 * dt;
      if (s.shape === 'smoke') s.vy -= 16 * dt;
    }
    this.sparks = this.sparks.filter((s) => s.life < s.maxLife);
    for (const s of this.shocks) s.life += dt;
    this.shocks = this.shocks.filter((s) => s.life < s.maxLife);
  }
}

// --- Terrain (pre-rendered once to an offscreen canvas) ---------------------

const TORCHES: Array<[number, number]> = [
  [30, 44], [618, 44], [678, 186], [90, 246], [150, 330], [714, 330],
];

function drawTree(ctx: Ctx, x: number, y: number, s: number, seed: number) {
  softShadow(ctx, x + 3, y + 8 * s, 17 * s, 6 * s, 0.4);
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(x - 2.2 * s, y, 4.4 * s, 10 * s);
  const blobs: Array<[number, number, number]> = [
    [0, -12, 14], [-10, -5, 10], [10, -5, 10.5], [-5, -16, 9], [6, -17, 8.5],
  ];
  for (let i = 0; i < blobs.length; i++) {
    const [bx, by, br] = blobs[i];
    const g = ctx.createRadialGradient(x + (bx - 3) * s, y + (by - 4) * s, 1, x + bx * s, y + by * s, br * s);
    g.addColorStop(0, i % 2 ? '#2f6b46' : '#35754c');
    g.addColorStop(1, '#173d29');
    ctx.fillStyle = g;
    circle(ctx, x + bx * s, y + by * s, br * s);
    ctx.fill();
  }
  // Moonlit rim + a few fruit/firefly dots.
  ctx.strokeStyle = 'rgba(190,230,200,0.35)';
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.arc(x, y - 12 * s, 13.4 * s, Math.PI * 1.05, Math.PI * 1.62);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,205,110,0.85)';
  for (let i = 0; i < 3; i++) {
    circle(ctx, x + rand(seed + i * 7, -11, 11) * s, y + rand(seed + i * 13, -18, -3) * s, 1.5 * s);
    ctx.fill();
  }
}

function drawPine(ctx: Ctx, x: number, y: number, s: number) {
  softShadow(ctx, x + 3, y + 8 * s, 14 * s, 5 * s, 0.4);
  ctx.fillStyle = '#3d2b1a';
  ctx.fillRect(x - 2 * s, y, 4 * s, 8 * s);
  const layers: Array<[number, number, number]> = [
    [17, 2, 15], [13.5, -9, 14], [9.5, -19, 13],
  ];
  for (const [w, top, h] of layers) {
    const g = ctx.createLinearGradient(x - w * s, y, x + w * s, y);
    g.addColorStop(0, '#1d4a38');
    g.addColorStop(0.55, '#25604a');
    g.addColorStop(1, '#122f26');
    ctx.fillStyle = g;
    poly(ctx, [[x - w * s, y + (top + h) * s], [x, y + top * s], [x + w * s, y + (top + h) * s]]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,225,205,0.28)';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo(x, y + top * s);
    ctx.lineTo(x - w * 0.72 * s, y + (top + h * 0.78) * s);
    ctx.stroke();
  }
}

function drawRock(ctx: Ctx, x: number, y: number, s: number, seed: number) {
  softShadow(ctx, x + 2, y + 5 * s, 13 * s, 4.5 * s, 0.36);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const r = rand(seed + i * 3, 8, 13) * s;
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72]);
  }
  const g = ctx.createLinearGradient(x, y - 10 * s, x, y + 10 * s);
  g.addColorStop(0, '#7d8aa0');
  g.addColorStop(1, '#454f63');
  ctx.fillStyle = g;
  poly(ctx, pts);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,22,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,232,248,0.4)';
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y - 3 * s);
  ctx.lineTo(x - 1 * s, y - 7 * s);
  ctx.lineTo(x + 5 * s, y - 2 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90,160,105,0.55)';
  ellipse(ctx, x + 4 * s, y + 3 * s, 5 * s, 2.4 * s);
  ctx.fill();
}

function drawBush(ctx: Ctx, x: number, y: number, s: number, seed: number) {
  softShadow(ctx, x + 2, y + 5 * s, 12 * s, 4 * s, 0.34);
  const blobs: Array<[number, number, number]> = [[-7, 0, 8], [0, -4, 9.5], [7, 0, 8]];
  for (const [bx, by, br] of blobs) {
    const g = ctx.createRadialGradient(x + (bx - 2) * s, y + (by - 3) * s, 1, x + bx * s, y + by * s, br * s);
    g.addColorStop(0, '#2c6544');
    g.addColorStop(1, '#153826');
    ctx.fillStyle = g;
    circle(ctx, x + bx * s, y + by * s, br * s);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(240,120,150,0.9)';
  for (let i = 0; i < 4; i++) {
    circle(ctx, x + rand(seed + i * 5, -9, 9) * s, y + rand(seed + i * 11, -8, 1) * s, 1.6 * s);
    ctx.fill();
  }
}

function drawTerrain(ctx: Ctx) {
  // Moonlit meadow base.
  const base = ctx.createLinearGradient(0, 0, WIDTH * 0.4, HEIGHT);
  base.addColorStop(0, '#1c3529');
  base.addColorStop(0.5, '#162b26');
  base.addColorStop(1, '#101f27');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Large soft colour patches.
  const patchColors = ['rgba(64,130,84,', 'rgba(38,96,86,', 'rgba(96,120,62,', 'rgba(28,70,72,', 'rgba(120,104,58,'];
  for (let i = 0; i < 110; i++) {
    const x = seeded(i * 3.1) * WIDTH;
    const y = seeded(i * 7.7) * HEIGHT;
    const r = rand(i * 13.3, 34, 120);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = patchColors[i % patchColors.length];
    g.addColorStop(0, `${c}0.14)`);
    g.addColorStop(1, `${c}0)`);
    ctx.fillStyle = g;
    circle(ctx, x, y, r);
    ctx.fill();
  }

  // Faint checker + grid so placement cells stay readable.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if ((c + r) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.018)';
        ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
      }
    }
  }

  // Grass blades, speckles, occasional flowers (off-path).
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (isPathCell(c, r)) continue;
      const seed = c * 131 + r * 197;
      for (let i = 0; i < 22; i++) {
        const x = c * TILE + seeded(seed + i * 3) * TILE;
        const y = r * TILE + seeded(seed + i * 7) * TILE;
        const h = rand(seed + i * 11, 3, 7);
        const lean = rand(seed + i * 17, -2, 2);
        ctx.strokeStyle = i % 4 === 0 ? 'rgba(140,205,145,0.5)' : 'rgba(84,150,96,0.42)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h);
        ctx.stroke();
      }
      if (seeded(seed + 999) < 0.16) {
        const fx = c * TILE + rand(seed + 5, 8, TILE - 8);
        const fy = r * TILE + rand(seed + 9, 8, TILE - 8);
        const petal = ['#f2a7c3', '#ffd97a', '#c9b8ff', '#ffffff'][Math.floor(seeded(seed + 21) * 4)];
        ctx.fillStyle = petal;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * TAU;
          circle(ctx, fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f2c14e';
        circle(ctx, fx, fy, 1.7);
        ctx.fill();
      }
    }
  }

  // --- The road -------------------------------------------------------------
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, 5);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = TILE * 0.98;
  ctx.stroke();
  const roadLayers: Array<[string, number]> = [
    ['#2c2015', TILE * 0.96],
    ['#46331f', TILE * 0.9],
    ['#5a4430', TILE * 0.82],
    ['#685136', TILE * 0.66],
  ];
  for (const [color, w] of roadLayers) {
    tracePath(ctx);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  // Wheel ruts.
  for (const off of [-9, 9]) {
    ctx.strokeStyle = 'rgba(40,28,16,0.35)';
    ctx.lineWidth = 3.4;
    for (const seg of SEGMENTS) {
      const nx = Math.cos(seg.angle + Math.PI / 2) * off;
      const ny = Math.sin(seg.angle + Math.PI / 2) * off;
      ctx.beginPath();
      ctx.moveTo(seg.x1 + nx, seg.y1 + ny);
      ctx.lineTo(seg.x2 + nx, seg.y2 + ny);
      ctx.stroke();
    }
  }
  // Cobblestones.
  const stonePalette = ['#7a6a55', '#6b5c49', '#857459', '#5f5142', '#77644c'];
  for (let d = 6; d < PATH_LENGTH - 4; d += 12.5) {
    const p = pointAlongPath(d);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    for (let k = 0; k < 3; k++) {
      const seed = d * 1.7 + k * 31;
      const off = rand(seed, -15, 15);
      const x = p.x + nx * off + rand(seed + 3, -3, 3);
      const y = p.y + ny * off + rand(seed + 5, -3, 3);
      const rx = rand(seed + 7, 5.5, 9.5);
      const ry = rx * rand(seed + 9, 0.55, 0.78);
      ctx.fillStyle = stonePalette[Math.floor(seeded(seed + 11) * stonePalette.length)];
      ellipse(ctx, x, y, rx, ry, p.angle + rand(seed + 13, -0.3, 0.3));
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,16,9,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,200,0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y - ry * 0.25, rx * 0.72, ry * 0.6, p.angle, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
    }
  }
  // Edge stones.
  for (let d = 8; d < PATH_LENGTH - 6; d += 17) {
    const p = pointAlongPath(d);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    for (const side of [-1, 1]) {
      const seed = d * 2.3 + side * 7;
      const off = side * rand(seed, 19.5, 22.5);
      const x = p.x + nx * off;
      const y = p.y + ny * off;
      if (x < -6 || x > WIDTH + 6 || y < -6 || y > HEIGHT + 6) continue;
      ctx.fillStyle = side < 0 ? '#4c4238' : '#55483c';
      ellipse(ctx, x, y, rand(seed + 1, 3.4, 5.2), rand(seed + 2, 2.6, 3.8), p.angle);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  // Worn pale centre.
  tracePath(ctx);
  ctx.strokeStyle = 'rgba(236,208,160,0.09)';
  ctx.lineWidth = 17;
  ctx.stroke();

  // --- Decoration (off-path, tucked toward cell corners) --------------------
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (isPathCell(c, r)) continue;
      const seed = c * 271 + r * 389;
      const roll = seeded(seed);
      const cx = c * TILE + TILE / 2 + (seeded(seed + 1) < 0.5 ? -1 : 1) * rand(seed + 2, 11, 16);
      const cy = r * TILE + TILE / 2 + (seeded(seed + 3) < 0.5 ? -1 : 1) * rand(seed + 4, 10, 15);
      const s = rand(seed + 5, 0.72, 1.02);
      if (roll < 0.1) drawTree(ctx, cx, cy, s, seed);
      else if (roll < 0.19) drawPine(ctx, cx, cy, s);
      else if (roll < 0.31) drawBush(ctx, cx, cy, s, seed);
      else if (roll < 0.41) drawRock(ctx, cx, cy, s, seed);
      else if (roll < 0.46) {
        // Mushroom cluster.
        softShadow(ctx, cx + 1, cy + 3, 9, 3.4, 0.3);
        for (let i = 0; i < 3; i++) {
          const mx = cx + (i - 1) * 7 * s;
          const my = cy + (i % 2) * 3 * s;
          ctx.fillStyle = '#e8ddc8';
          ctx.fillRect(mx - 1.6 * s, my - 4 * s, 3.2 * s, 5 * s);
          ctx.fillStyle = i === 1 ? '#b84a5e' : '#9a5fd0';
          ctx.beginPath();
          ctx.arc(mx, my - 4 * s, 5 * s, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          circle(ctx, mx - 1.6 * s, my - 6.4 * s, 1.1 * s);
          ctx.fill();
        }
      }
    }
  }

  // Torch posts (flames are drawn dynamically).
  for (const [x, y] of TORCHES) {
    softShadow(ctx, x + 1, y + 12, 8, 3, 0.35);
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(x - 1.8, y, 3.6, 13);
    ctx.fillStyle = '#2c2015';
    poly(ctx, [[x - 4.6, y + 1], [x + 4.6, y + 1], [x + 2.6, y - 5], [x - 2.6, y - 5]]);
    ctx.fill();
  }

  // Faint grid.
  ctx.strokeStyle = 'rgba(220,240,225,0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) { ctx.moveTo(c * TILE, 0); ctx.lineTo(c * TILE, HEIGHT); }
  for (let r = 1; r < ROWS; r++) { ctx.moveTo(0, r * TILE); ctx.lineTo(WIDTH, r * TILE); }
  ctx.stroke();

  // Forest-edge silhouettes + vignette + moonlight.
  ctx.fillStyle = 'rgba(6,14,16,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i / 25) * WIDTH + rand(i * 7, -10, 10);
    const h = rand(i * 11, 18, 38);
    poly(ctx, [[x - 15, 0], [x, h], [x + 15, 0]]);
    ctx.fill();
    const h2 = rand(i * 17, 16, 34);
    poly(ctx, [[x - 14, HEIGHT], [x, HEIGHT - h2], [x + 14, HEIGHT]]);
    ctx.fill();
  }
  glow(ctx, 90, 30, 340, 'rgba(165,200,255,0.55)', 0.16);
  glow(ctx, WIDTH - 10, WAYPOINTS[WAYPOINTS.length - 1].y, 190, 'rgba(255,178,92,0.5)', 0.14);
  glow(ctx, 6, WAYPOINTS[0].y, 170, 'rgba(168,110,255,0.5)', 0.15);
  const vig = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.42, WIDTH / 2, HEIGHT / 2, WIDTH * 0.72);
  vig.addColorStop(0, 'rgba(2,6,10,0)');
  vig.addColorStop(1, 'rgba(2,6,10,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export function createTerrainCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  drawTerrain(ctx);
  return canvas;
}

// --- Portal & castle ----------------------------------------------------------

function drawPortal(ctx: Ctx, time: number, reduced: boolean) {
  const cx = 8;
  const cy = WAYPOINTS[0].y;
  glow(ctx, cx, cy, 74, 'rgba(168,110,255,0.65)', 0.34 + (reduced ? 0 : Math.sin(time * 2.2) * 0.06));
  // Stone ring.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.62, 1);
  const ring = ctx.createRadialGradient(-8, -14, 4, 0, 0, 42);
  ring.addColorStop(0, '#8d9bb5');
  ring.addColorStop(0.7, '#55637e');
  ring.addColorStop(1, '#2c3752');
  ctx.strokeStyle = ring;
  ctx.lineWidth = 11;
  circle(ctx, 0, 0, 36);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,14,24,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 30.5, Math.sin(a) * 30.5);
    ctx.lineTo(Math.cos(a) * 41.5, Math.sin(a) * 41.5);
    ctx.stroke();
  }
  // Swirling interior.
  const inner = ctx.createRadialGradient(0, 0, 2, 0, 0, 31);
  inner.addColorStop(0, 'rgba(240,225,255,0.95)');
  inner.addColorStop(0.35, 'rgba(178,120,255,0.85)');
  inner.addColorStop(0.75, 'rgba(96,52,180,0.9)');
  inner.addColorStop(1, 'rgba(40,18,84,0.95)');
  ctx.fillStyle = inner;
  circle(ctx, 0, 0, 31);
  ctx.fill();
  ctx.clip();
  const spin = reduced ? 0.6 : time * 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(255,240,255,${0.5 - i * 0.13})`;
    ctx.lineWidth = 4.5 - i;
    ctx.beginPath();
    ctx.arc(0, 0, 24 - i * 7, spin + i * 2.1, spin + i * 2.1 + 2.4);
    ctx.stroke();
  }
  ctx.restore();
  // Runes around the ring.
  ctx.fillStyle = 'rgba(216,180,255,0.9)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + (reduced ? 0 : time * 0.35);
    const x = cx + Math.cos(a) * 23;
    const y = cy + Math.sin(a) * 37;
    star(ctx, x, y, 2.6, a);
    ctx.fill();
  }
  // Drifting motes.
  if (!reduced) {
    ctx.fillStyle = 'rgba(216,180,255,0.75)';
    for (let i = 0; i < 9; i++) {
      const ph = seeded(i * 19) * TAU;
      const x = cx + 16 + ((time * 14 + i * 23) % 64);
      const y = cy + Math.sin(time * 1.7 + ph) * 24;
      circle(ctx, x, y, 1.7);
      ctx.fill();
    }
  }
}

function drawCastle(ctx: Ctx, time: number, reduced: boolean) {
  const gateY = WAYPOINTS[WAYPOINTS.length - 1].y;
  const x0 = WIDTH - 38;
  glow(ctx, WIDTH - 8, gateY, 96, 'rgba(255,178,92,0.55)', 0.2);
  softShadow(ctx, WIDTH - 16, gateY + 62, 42, 9, 0.45);

  // Main wall.
  const wall = ctx.createLinearGradient(x0, gateY - 60, WIDTH, gateY + 60);
  wall.addColorStop(0, '#4b5a7c');
  wall.addColorStop(0.55, '#37466a');
  wall.addColorStop(1, '#232f4d');
  ctx.fillStyle = wall;
  rr(ctx, x0, gateY - 58, 42, 116, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,12,22,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Brick courses.
  ctx.strokeStyle = 'rgba(14,20,36,0.4)';
  ctx.lineWidth = 1;
  for (let y = gateY - 44; y < gateY + 56; y += 11) {
    ctx.beginPath();
    ctx.moveTo(x0 + 2, y);
    ctx.lineTo(WIDTH + 2, y);
    ctx.stroke();
  }
  for (let row = 0; row < 10; row++) {
    const y = gateY - 55 + row * 11;
    const off = row % 2 ? 8 : 0;
    for (let x = x0 + 8 + off; x < WIDTH; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 11);
      ctx.stroke();
    }
  }
  // Battlements.
  ctx.fillStyle = '#43547a';
  for (let i = 0; i < 4; i++) {
    rr(ctx, x0 + 1 + i * 11, gateY - 68, 8, 12, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,12,22,0.5)';
    ctx.stroke();
  }
  // Turrets with cone roofs + lit windows.
  for (const ty of [gateY - 50, gateY + 50]) {
    const tg = ctx.createRadialGradient(x0 + 6, ty - 6, 2, x0 + 12, ty, 19);
    tg.addColorStop(0, '#5d6f96');
    tg.addColorStop(1, '#2b3a5c');
    ctx.fillStyle = tg;
    circle(ctx, x0 + 12, ty, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,12,22,0.6)';
    ctx.stroke();
    const roof = ctx.createLinearGradient(x0 - 4, ty, x0 + 28, ty);
    roof.addColorStop(0, '#a83a4e');
    roof.addColorStop(0.5, '#c94a5e');
    roof.addColorStop(1, '#7e2a3c');
    ctx.fillStyle = roof;
    poly(ctx, [[x0 - 3, ty - 8], [x0 + 12, ty - 30], [x0 + 27, ty - 8]]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,8,16,0.55)';
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    rr(ctx, x0 + 8.5, ty - 4, 7, 10, 3);
    ctx.fill();
    glow(ctx, x0 + 12, ty + 1, 15, 'rgba(255,205,110,0.7)', 0.35);
  }
  // Gate arch + portcullis.
  const gateGrad = ctx.createLinearGradient(0, gateY - 24, 0, gateY + 30);
  gateGrad.addColorStop(0, '#05070d');
  gateGrad.addColorStop(1, '#141a2a');
  ctx.fillStyle = gateGrad;
  ctx.beginPath();
  ctx.arc(WIDTH - 13, gateY + 2, 16, Math.PI, 0);
  ctx.lineTo(WIDTH + 3, gateY + 30);
  ctx.lineTo(WIDTH - 29, gateY + 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9a24e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(WIDTH - 13, gateY + 2, 16.5, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,175,200,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const x = WIDTH - 25 + i * 6;
    ctx.beginPath();
    ctx.moveTo(x, gateY - 12 + Math.abs(i - 2) * 3);
    ctx.lineTo(x, gateY + 28);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(WIDTH - 28, gateY + 12);
  ctx.lineTo(WIDTH + 2, gateY + 12);
  ctx.stroke();
  // Hanging banner with emblem.
  const bx = x0 + 4;
  ctx.fillStyle = '#8e2f46';
  poly(ctx, [[bx, gateY - 34], [bx + 13, gateY - 34], [bx + 13, gateY - 12], [bx + 6.5, gateY - 17], [bx, gateY - 12]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,10,20,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffd97a';
  star(ctx, bx + 6.5, gateY - 26, 4);
  ctx.fill();
  // Flag.
  const poleX = WIDTH - 18;
  ctx.strokeStyle = '#d8c9a3';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(poleX, gateY - 66);
  ctx.lineTo(poleX, gateY - 96);
  ctx.stroke();
  const wave = reduced ? 0 : Math.sin(time * 5.2) * 3;
  const flag = ctx.createLinearGradient(poleX, 0, poleX + 26, 0);
  flag.addColorStop(0, '#d84a5a');
  flag.addColorStop(1, '#a82e44');
  ctx.fillStyle = flag;
  ctx.beginPath();
  ctx.moveTo(poleX, gateY - 96);
  ctx.quadraticCurveTo(poleX + 13, gateY - 99 + wave, poleX + 26, gateY - 92 + wave * 1.4);
  ctx.quadraticCurveTo(poleX + 13, gateY - 86 + wave, poleX, gateY - 84);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  circle(ctx, poleX, gateY - 97, 2.6);
  ctx.fill();
}

function drawTorchFlame(ctx: Ctx, x: number, y: number, time: number, reduced: boolean) {
  const flick = reduced ? 1 : 1 + Math.sin(time * 11 + x * 0.7) * 0.14 + Math.sin(time * 23 + y) * 0.07;
  glow(ctx, x, y - 8, 30, 'rgba(255,168,76,0.65)', 0.3);
  const g = ctx.createRadialGradient(x, y - 6, 0.5, x, y - 8, 10 * flick);
  g.addColorStop(0, 'rgba(255,246,200,0.98)');
  g.addColorStop(0.45, 'rgba(255,180,84,0.92)');
  g.addColorStop(1, 'rgba(232,96,44,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 4.6, y - 3);
  ctx.quadraticCurveTo(x - 4, y - 11 * flick, x, y - 17 * flick);
  ctx.quadraticCurveTo(x + 4, y - 11 * flick, x + 4.6, y - 3);
  ctx.quadraticCurveTo(x, y + 0.5, x - 4.6, y - 3);
  ctx.fill();
}

// --- Towers -------------------------------------------------------------------

const LEVEL_TRIM = ['#b08a5a', '#cfd8e6', '#ffd97a', '#ff9df0'];

function drawTowerBase(ctx: Ctx, level: number, stone: boolean) {
  softShadow(ctx, 2, 15, 24, 8, 0.45);
  const g = cachedGradient(stone ? 'base-stone' : 'base-wood', () => {
    const grad = ctx.createRadialGradient(-6, -8, 3, 0, 0, 23);
    if (stone) {
      grad.addColorStop(0, '#66779c');
      grad.addColorStop(0.7, '#42527a');
      grad.addColorStop(1, '#28365a');
    } else {
      grad.addColorStop(0, '#8a6844');
      grad.addColorStop(0.7, '#65482c');
      grad.addColorStop(1, '#42301e');
    }
    return grad;
  });
  ctx.fillStyle = g;
  circle(ctx, 0, 0, 21.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,10,18,0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Paving segments.
  ctx.strokeStyle = stone ? 'rgba(16,24,44,0.45)' : 'rgba(30,20,10,0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
    ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
    ctx.stroke();
  }
  circle(ctx, 0, 0, 12.5);
  ctx.stroke();
  // Level trim ring.
  ctx.strokeStyle = LEVEL_TRIM[level - 1];
  ctx.lineWidth = level >= 3 ? 2.6 : 1.8;
  ctx.globalAlpha = 0.9;
  circle(ctx, 0, 0, 20.2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawLevelStars(ctx: Ctx, level: number) {
  for (let i = 0; i < level; i++) {
    const x = (i - (level - 1) / 2) * 10;
    ctx.fillStyle = '#ffd97a';
    ctx.strokeStyle = 'rgba(90,58,8,0.8)';
    ctx.lineWidth = 0.8;
    star(ctx, x, 19, 4.4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawArrowTower(ctx: Ctx, angle: number, recoil: number, level: number) {
  drawTowerBase(ctx, level, false);
  // Wooden platform planks.
  ctx.save();
  circle(ctx, 0, 0, 15.5);
  ctx.clip();
  ctx.fillStyle = '#7a5836';
  ctx.fillRect(-16, -16, 32, 32);
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,226,180,0.07)';
    ctx.fillRect(-16, i * 5 - 2.5, 32, 5);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,20,10,0.6)';
  ctx.lineWidth = 1.4;
  circle(ctx, 0, 0, 15.5);
  ctx.stroke();
  // Corner posts + pitched roof behind the archer.
  ctx.fillStyle = '#4a3421';
  for (const [px, py] of [[-13, -13], [13, -13], [-13, 13], [13, 13]] as Array<[number, number]>) {
    circle(ctx, px, py, 2.6);
    ctx.fill();
  }
  const roof = ctx.createLinearGradient(0, -26, 0, -8);
  roof.addColorStop(0, level === 3 ? '#c94a5e' : '#a85a3c');
  roof.addColorStop(1, '#6e3a26');
  ctx.fillStyle = roof;
  poly(ctx, [[-17, -9], [0, -27], [17, -9], [11, -9], [0, -20], [-11, -9]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,18,8,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,190,0.35)';
  ctx.beginPath();
  ctx.moveTo(-17, -9);
  ctx.lineTo(0, -27);
  ctx.stroke();
  // Archer: hooded figure + bow aimed at the target.
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(-recoil * 2.5, 0);
  // Quiver.
  ctx.fillStyle = '#5d4128';
  rr(ctx, -11, 4, 5, 9, 2);
  ctx.fill();
  ctx.strokeStyle = '#e8d9b0';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-9.5 + i * 1.8, 5);
    ctx.lineTo(-10.5 + i * 1.8, -1);
    ctx.stroke();
  }
  // Body / hood.
  const hood = ctx.createRadialGradient(-2, -3, 1, 0, 0, 9);
  hood.addColorStop(0, '#4d7a52');
  hood.addColorStop(1, '#27452e');
  ctx.fillStyle = hood;
  circle(ctx, -1, 0, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,24,14,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#e8c39a';
  circle(ctx, 2.5, 0, 4.4);
  ctx.fill();
  ctx.fillStyle = '#33543a';
  ctx.beginPath();
  ctx.arc(0.5, 0, 5.4, Math.PI * 0.55, Math.PI * 1.45);
  ctx.lineTo(0.5, 0);
  ctx.closePath();
  ctx.fill();
  // Bow + nocked arrow (string pulls back with recoil).
  const pull = recoil * 5;
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(7, 0, 12.5, -1.12, 1.12);
  ctx.stroke();
  const tipX = 7 + Math.cos(1.12) * 12.5;
  const tipY = Math.sin(1.12) * 12.5;
  ctx.strokeStyle = 'rgba(240,240,230,0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tipX, -tipY);
  ctx.lineTo(11 - pull, 0);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#f4e3b2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4 - pull, 0);
  ctx.lineTo(21, 0);
  ctx.stroke();
  ctx.fillStyle = '#dfe7f2';
  poly(ctx, [[21, -2.6], [26, 0], [21, 2.6]]);
  ctx.fill();
  ctx.fillStyle = '#d84a5a';
  poly(ctx, [[4 - pull, 0], [0 - pull, -3.4], [1.5 - pull, 0], [0 - pull, 3.4]]);
  ctx.fill();
  ctx.restore();
  drawLevelStars(ctx, level);
}

function drawCannonTower(ctx: Ctx, angle: number, recoil: number, muzzle: number, level: number) {
  drawTowerBase(ctx, level, true);
  // Crenellated stone rim.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    ctx.save();
    ctx.translate(Math.cos(a) * 16.5, Math.sin(a) * 16.5);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(-3, 0, 3, 0);
    g.addColorStop(0, '#5d6f96');
    g.addColorStop(1, '#33436a');
    ctx.fillStyle = g;
    rr(ctx, -3, -3.4, 6, 6.8, 1.6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,12,22,0.5)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }
  // Inner deck + cannonball stack.
  const deck = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
  deck.addColorStop(0, '#4d5f88');
  deck.addColorStop(1, '#2b3a5c');
  ctx.fillStyle = deck;
  circle(ctx, 0, 0, 14.5);
  ctx.fill();
  for (const [bx, by] of [[-10, 8], [-5.5, 10.5], [-8, 5]] as Array<[number, number]>) {
    const bg = ctx.createRadialGradient(bx - 1.5, by - 1.5, 0.5, bx, by, 4);
    bg.addColorStop(0, '#5a5f6e');
    bg.addColorStop(1, '#15161c');
    ctx.fillStyle = bg;
    circle(ctx, bx, by, 3.8);
    ctx.fill();
  }
  // Rotating barrel with recoil.
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(-recoil * 4.5, 0);
  // Carriage.
  ctx.fillStyle = '#5d4128';
  rr(ctx, -9, -7, 13, 14, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,10,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (const wy of [-8.5, 8.5]) {
    ctx.fillStyle = '#3d2b1a';
    circle(ctx, -3, wy, 4.2);
    ctx.fill();
    ctx.strokeStyle = '#8a6844';
    ctx.lineWidth = 1.4;
    circle(ctx, -3, wy, 2.4);
    ctx.stroke();
  }
  // Barrel: tapered, banded, flared muzzle.
  const barrel = ctx.createLinearGradient(0, -6, 0, 6);
  barrel.addColorStop(0, '#6e7484');
  barrel.addColorStop(0.45, '#33363f');
  barrel.addColorStop(1, '#17181f');
  ctx.fillStyle = barrel;
  poly(ctx, [[-6, -5.6], [17, -4], [21, -5.2], [21, 5.2], [17, 4], [-6, 5.6]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#c9a24e';
  ctx.fillRect(2, -5.1, 2.6, 10.2);
  ctx.fillRect(13.5, -4.5, 2.4, 9);
  ctx.fillStyle = '#0a0b0f';
  ellipse(ctx, 21, 0, 2.2, 4.4);
  ctx.fill();
  // Breech knob.
  const breech = ctx.createRadialGradient(-8, -2, 0.5, -7, 0, 5);
  breech.addColorStop(0, '#7d8494');
  breech.addColorStop(1, '#22242c');
  ctx.fillStyle = breech;
  circle(ctx, -7, 0, 4.6);
  ctx.fill();
  // Muzzle flash.
  if (muzzle > 0.08) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = muzzle;
    glow(ctx, 27, 0, 26, 'rgba(255,176,84,0.8)', 0.85);
    ctx.fillStyle = '#fff3cf';
    star(ctx, 26, 0, 11 * muzzle + 3, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  drawLevelStars(ctx, level);
}

function drawFrostTower(ctx: Ctx, angle: number, level: number, time: number, reduced: boolean) {
  drawTowerBase(ctx, level, true);
  // Rune circle.
  ctx.save();
  ctx.rotate(reduced ? 0.4 : time * 0.25);
  ctx.strokeStyle = 'rgba(140,225,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 6]);
  circle(ctx, 0, 0, 16.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(189,240,255,0.9)';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    star(ctx, Math.cos(a) * 16.5, Math.sin(a) * 16.5, 2.2, a);
    ctx.fill();
  }
  ctx.restore();
  const pulse = reduced ? 0.5 : 0.5 + Math.sin(time * 2.6) * 0.5;
  glow(ctx, 0, -4, 34 + pulse * 8, 'rgba(95,199,232,0.55)', 0.32 + pulse * 0.14);
  // Side shards.
  const shard = (x: number, y: number, h: number, w: number, lean: number) => {
    const g = ctx.createLinearGradient(x - w, y, x + w, y - h);
    g.addColorStop(0, '#2e7fa8');
    g.addColorStop(0.55, '#7fd4f2');
    g.addColorStop(1, '#e6fbff');
    ctx.fillStyle = g;
    poly(ctx, [[x - w, y], [x + lean, y - h], [x + w, y], [x, y - h * 0.32]]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,255,0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(x + lean, y - h);
    ctx.lineTo(x, y - h * 0.32);
    ctx.stroke();
  };
  shard(-10.5, 9, 17 + level * 1.5, 5.5, -3.5);
  shard(10.5, 9, 15 + level * 1.5, 5, 3.5);
  shard(0, 11, 12, 6.5, 0);
  // Central crystal, leaning toward its target.
  ctx.save();
  ctx.rotate(clamp(Math.sin(angle) * 0.16, -0.16, 0.16));
  ctx.translate(Math.cos(angle) * 2, -2 + Math.sin(angle) * 1.5);
  const bob = reduced ? 0 : Math.sin(time * 2.2) * 1.6;
  shard(0, 8 + bob, 27 + level * 2.5, 8, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  star(ctx, 0, -12 + bob, 3.6 + pulse * 1.6);
  ctx.fill();
  ctx.restore();
  // Orbiting ice motes.
  if (!reduced) {
    ctx.fillStyle = 'rgba(189,240,255,0.9)';
    for (let i = 0; i < 5; i++) {
      const a = time * 1.6 + (i / 5) * TAU;
      circle(ctx, Math.cos(a) * 15, Math.sin(a) * 7 - 4, 1.7);
      ctx.fill();
    }
  }
  drawLevelStars(ctx, level);
}


function drawTeslaTower(ctx: Ctx, angle: number, recoil: number, level: number, time: number, reduced: boolean, spec: SpecId | null) {
  drawTowerBase(ctx, level, true);
  // Copper coil rings.
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i % 2 ? '#c97e4a' : '#e09a5e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 8 - i * 6, 11 - i * 1.6, 4.6 - i * 0.5, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2c5e';
  poly(ctx, [[-6, 12], [6, 12], [3.5, -8], [-3.5, -8]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,40,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Insulator posts.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e8e2f4';
    rr(ctx, side * 13 - 2.4, -2, 4.8, 12, 2);
    ctx.fill();
    ctx.fillStyle = '#b78cff';
    circle(ctx, side * 13, -4, 3.4);
    ctx.fill();
  }
  // Main orb, leaning toward target, arcs crackling.
  const pulse = reduced ? 0.5 : 0.5 + Math.sin(time * 5.2) * 0.5;
  const ox = Math.cos(angle) * 3, oy = -14 + Math.sin(angle) * 2 - recoil * 1.5;
  glow(ctx, ox, oy, 30 + pulse * 10, 'rgba(183,140,255,0.6)', 0.4 + pulse * 0.2);
  const og = ctx.createRadialGradient(ox - 3, oy - 4, 1, ox, oy, 11);
  og.addColorStop(0, '#ffffff');
  og.addColorStop(0.4, '#cdb0ff');
  og.addColorStop(1, '#6a3ec9');
  ctx.fillStyle = og;
  circle(ctx, ox, oy, 9.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,120,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (!reduced) {
    ctx.strokeStyle = 'rgba(230,215,255,0.9)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < (spec === 'storm' ? 5 : 3); i++) {
      const a = time * 2.4 + (i / 3) * TAU;
      const ex = ox + Math.cos(a) * 17, ey = oy + Math.sin(a) * 12;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo((ox + ex) / 2 + Math.sin(time * 17 + i * 9) * 4, (oy + ey) / 2 + Math.cos(time * 15 + i * 7) * 4);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = '#e6d7ff';
      circle(ctx, ex, ey, 1.8);
      ctx.fill();
    }
  }
  if (spec === 'overcharge') {
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 5]);
    circle(ctx, ox, oy, 13.5);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawLevelStars(ctx, level);
}

function drawSniperTower(ctx: Ctx, angle: number, recoil: number, level: number, spec: SpecId | null) {
  drawTowerBase(ctx, level, false);
  // Camo netting blobs.
  for (let i = 0; i < 7; i++) {
    const a = seeded(i * 31 + 4) * TAU, d = 8 + seeded(i * 17) * 9;
    ctx.fillStyle = i % 2 ? 'rgba(64,110,66,0.75)' : 'rgba(96,130,72,0.7)';
    ellipse(ctx, Math.cos(a) * d, Math.sin(a) * d * 0.8, 6.5, 4.2, a);
    ctx.fill();
  }
  // Elevated nest.
  ctx.fillStyle = '#4a3421';
  for (const [px, py] of [[-11, -9], [11, -9], [-11, 11], [11, 11]] as Array<[number, number]>) {
    circle(ctx, px, py, 2.8);
    ctx.fill();
  }
  const deck = ctx.createRadialGradient(-4, -5, 2, 0, 0, 16);
  deck.addColorStop(0, '#6e5234');
  deck.addColorStop(1, '#42301e');
  ctx.fillStyle = deck;
  circle(ctx, 0, 0, 14.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,20,10,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Sniper figure + long rifle.
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(-recoil * 3.5, 0);
  ctx.fillStyle = '#3d5a40';
  ellipse(ctx, -4, 0, 8.5, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(14,28,16,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#e8c39a';
  circle(ctx, 2.5, 0, 4.2);
  ctx.fill();
  ctx.fillStyle = '#2c4630';
  ctx.beginPath();
  ctx.arc(1.5, 0, 5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(1.5, 0);
  ctx.closePath();
  ctx.fill();
  // Rifle: long barrel, scope, bipod. Railgun gets glowing coils.
  const barrelLen = spec === 'railgun' ? 34 : 30;
  ctx.strokeStyle = '#22242c';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(barrelLen, 0);
  ctx.stroke();
  ctx.strokeStyle = '#4a3421';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(-8, 1.5);
  ctx.lineTo(4, 0.5);
  ctx.stroke();
  ctx.fillStyle = '#15161c';
  rr(ctx, 6, -4.6, 9, 3.6, 1.6);
  ctx.fill();
  ctx.fillStyle = spec === 'deadeye' ? '#ffe97a' : '#7fe0a8';
  circle(ctx, 14.5, -2.8, 1.7);
  ctx.fill();
  if (spec === 'railgun') {
    ctx.strokeStyle = '#7fe0a8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(12 + i * 6, -3.6);
      ctx.lineTo(15 + i * 6, 3.6);
      ctx.stroke();
    }
    glow(ctx, barrelLen, 0, 13, 'rgba(127,224,168,0.7)', 0.55);
  }
  ctx.strokeStyle = '#33363f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(18, 1);
  ctx.lineTo(15, 7);
  ctx.moveTo(18, 1);
  ctx.lineTo(21, 7);
  ctx.stroke();
  ctx.restore();
  drawLevelStars(ctx, level);
}

function drawAlchemistTower(ctx: Ctx, angle: number, recoil: number, level: number, time: number, reduced: boolean, spec: SpecId | null) {
  drawTowerBase(ctx, level, false);
  // Stone workbench with flasks.
  const bench = ctx.createRadialGradient(-4, -5, 2, 0, 0, 16);
  bench.addColorStop(0, '#55606e');
  bench.addColorStop(1, '#333c48');
  ctx.fillStyle = bench;
  circle(ctx, 0, 0, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,16,22,0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const flask = (x: number, y: number, r: number, color: string, bubbleSeed: number) => {
    ctx.fillStyle = 'rgba(220,240,235,0.35)';
    circle(ctx, x, y, r);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.18, r * 0.82, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,240,0.8)';
    ctx.lineWidth = 1.1;
    circle(ctx, x, y, r);
    ctx.stroke();
    ctx.fillRect(x - r * 0.28, y - r * 1.35, r * 0.56, r * 0.55);
    if (!reduced) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 3; i++) {
        const ph = (time * 0.7 + seeded(bubbleSeed + i * 7)) % 1;
        circle(ctx, x + Math.sin(ph * 9 + i) * r * 0.4, y + r * 0.6 - ph * r * 1.1, 1.1);
        ctx.fill();
      }
    }
  };
  flask(-10, 7, 5.5, spec === 'acid' ? '#c8e04a' : '#7ac74a', 3);
  flask(11, 8, 4.6, '#4ac7a8', 11);
  flask(10, -8, 4, '#b78cff', 23);
  // Big cauldron centre, bubbling brew, ladle aimed at target.
  const brew = spec === 'plague' ? '#8fe05e' : spec === 'acid' ? '#d8e84a' : '#9fe05e';
  glow(ctx, 0, -2, 26, 'rgba(159,224,94,0.5)', 0.32);
  const pot = ctx.createRadialGradient(-4, -7, 2, 0, -2, 14);
  pot.addColorStop(0, '#4a505c');
  pot.addColorStop(1, '#1c1f26');
  ctx.fillStyle = pot;
  circle(ctx, 0, -1, 12.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const bg = ctx.createRadialGradient(-3, -6, 1, 0, -3, 10);
  bg.addColorStop(0, '#e4ffb8');
  bg.addColorStop(0.55, brew);
  bg.addColorStop(1, '#4a8a2a');
  ctx.fillStyle = bg;
  ellipse(ctx, 0, -3.5, 9.6, 7.6);
  ctx.fill();
  if (!reduced) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 5; i++) {
      const ph = (time * 0.55 + seeded(i * 13 + 2)) % 1;
      circle(ctx, Math.sin(i * 2.4) * 6, -5 - ph * 9, 1 + ph * 1.6);
      ctx.fill();
    }
  }
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(-recoil * 2, 0);
  ctx.strokeStyle = '#8a6844';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(15, 0);
  ctx.stroke();
  ctx.fillStyle = brew;
  ellipse(ctx, 17.5, 0, 5, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,60,16,0.7)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
  // Alchemist hood peeking behind cauldron.
  ctx.fillStyle = '#5e7a3a';
  circle(ctx, -8.5, -8.5, 5.6);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  circle(ctx, -7, -7.5, 3.2);
  ctx.fill();
  drawLevelStars(ctx, level);
}

function drawSpecBadge(ctx: Ctx, type: TowerType, spec: SpecId) {
  const def = SPEC_DEFS[type].find((d) => d.id === spec);
  if (!def) return;
  ctx.save();
  ctx.translate(15, -17);
  ctx.fillStyle = 'rgba(16,20,34,0.92)';
  circle(ctx, 0, 0, 8.6);
  ctx.fill();
  ctx.strokeStyle = '#ff9df0';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.icon, 0, 0.5);
  ctx.restore();
}


function drawTower(
  ctx: Ctx,
  t: { type: TowerType; x: number; y: number; level: number; spec?: SpecId | null },
  vis: TowerVis | undefined,
  time: number,
  reduced: boolean,
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(t.x, t.y);
  const angle = vis?.angle ?? -Math.PI / 2;
  const spec = t.spec ?? null;
  if (spec === 'blizzard') {
    const range = towerStats(t.type, t.level, spec).range;
    ctx.strokeStyle = 'rgba(140,225,255,0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 9]);
    ctx.lineDashOffset = reduced ? 0 : time * 18;
    circle(ctx, 0, 0, range);
    ctx.stroke();
    ctx.setLineDash([]);
    glow(ctx, 0, 0, range, 'rgba(95,199,232,0.35)', 0.1);
  }
  if (t.type === 'arrow') drawArrowTower(ctx, angle, vis?.recoil ?? 0, t.level);
  else if (t.type === 'cannon') drawCannonTower(ctx, angle, vis?.recoil ?? 0, vis?.muzzle ?? 0, t.level);
  else if (t.type === 'frost') drawFrostTower(ctx, angle, t.level, time, reduced);
  else if (t.type === 'tesla') drawTeslaTower(ctx, angle, vis?.recoil ?? 0, t.level, time, reduced, spec);
  else if (t.type === 'sniper') drawSniperTower(ctx, angle, vis?.recoil ?? 0, t.level, spec);
  else drawAlchemistTower(ctx, angle, vis?.recoil ?? 0, t.level, time, reduced, spec);
  if (spec) drawSpecBadge(ctx, t.type, spec);
  ctx.restore();
}

function drawRangeRing(ctx: Ctx, x: number, y: number, range: number, ok: boolean, time: number, reduced: boolean) {
  const fill = ctx.createRadialGradient(x, y, range * 0.25, x, y, range);
  const rgb = ok ? '120,230,160' : '255,100,110';
  fill.addColorStop(0, `rgba(${rgb},0.03)`);
  fill.addColorStop(0.82, `rgba(${rgb},0.09)`);
  fill.addColorStop(1, `rgba(${rgb},0.16)`);
  ctx.fillStyle = fill;
  circle(ctx, x, y, range);
  ctx.fill();
  ctx.strokeStyle = `rgba(${rgb},0.75)`;
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = reduced ? 0 : -time * 26;
  circle(ctx, x, y, range);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(${rgb},0.3)`;
  ctx.lineWidth = 5;
  circle(ctx, x, y, range);
  ctx.stroke();
  // Cardinal ticks.
  ctx.strokeStyle = `rgba(${rgb},0.9)`;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + (reduced ? 0 : time * 0.22);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (range - 7), y + Math.sin(a) * (range - 7));
    ctx.lineTo(x + Math.cos(a) * (range + 2), y + Math.sin(a) * (range + 2));
    ctx.stroke();
  }
}

// --- Enemies ------------------------------------------------------------------

function drawEyes(ctx: Ctx, r: number, angry: boolean, glowEyes = false) {
  for (const side of [-1, 1]) {
    const ex = r * 0.42;
    const ey = side * r * 0.34;
    if (glowEyes) {
      glow(ctx, ex, ey, r * 0.42, 'rgba(255,214,90,0.8)', 0.8);
      ctx.fillStyle = '#ffe9a0';
      circle(ctx, ex, ey, r * 0.13);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fff';
      circle(ctx, ex, ey, r * 0.19);
      ctx.fill();
      ctx.fillStyle = '#17101f';
      circle(ctx, ex + r * 0.07, ey, r * 0.1);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      circle(ctx, ex + r * 0.11, ey - r * 0.04, r * 0.035);
      ctx.fill();
    }
    if (angry) {
      ctx.strokeStyle = 'rgba(20,10,16,0.85)';
      ctx.lineWidth = Math.max(1.6, r * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - r * 0.16, ey - side * r * 0.3);
      ctx.lineTo(ex + r * 0.2, ey - side * r * 0.12);
      ctx.stroke();
    }
  }
}

function bodyGradient(ctx: Ctx, r: number, light: string, mid: string, dark: string) {
  return cachedGradient(`body:${r}:${mid}`, () => {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.15, 0, 0, r * 1.25);
    g.addColorStop(0, light);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, dark);
    return g;
  });
}

function drawEnemyBody(ctx: Ctx, e: Enemy) {
  const r = e.radius;
  ctx.lineJoin = 'round';
  if (e.type === 'normal') {
    // Goblin: ears, round body, fangs.
    ctx.fillStyle = '#b83a4c';
    poly(ctx, [[-r * 0.3, -r * 0.72], [-r * 1.25, -r * 1.05], [-r * 0.72, -r * 0.28]]);
    ctx.fill();
    poly(ctx, [[-r * 0.3, r * 0.72], [-r * 1.25, r * 1.05], [-r * 0.72, r * 0.28]]);
    ctx.fill();
    ctx.fillStyle = bodyGradient(ctx, r, '#f08090', '#d84a5a', '#8e2438');
    circle(ctx, 0, 0, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,10,20,0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,205,190,0.5)';
    ellipse(ctx, r * 0.18, r * 0.42, r * 0.52, r * 0.36);
    ctx.fill();
    drawEyes(ctx, r, true);
    // Grin with fangs.
    ctx.strokeStyle = 'rgba(60,10,20,0.8)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(r * 0.52, 0, r * 0.34, -0.85, 0.85);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    poly(ctx, [[r * 0.78, -r * 0.26], [r * 0.98, -r * 0.1], [r * 0.72, -r * 0.02]]);
    ctx.fill();
    poly(ctx, [[r * 0.78, r * 0.26], [r * 0.98, r * 0.1], [r * 0.72, r * 0.02]]);
    ctx.fill();
  } else if (e.type === 'fast') {
    // Runner: sleek teardrop, ears swept back, streaming tail.
    ctx.strokeStyle = 'rgba(240,140,60,0.55)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const off of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, off * r);
      ctx.lineTo(-r * 2.0, off * r * 1.25);
      ctx.stroke();
    }
    ctx.fillStyle = '#c96a28';
    poly(ctx, [[-r * 0.75, 0], [-r * 1.85, -r * 0.34], [-r * 1.55, 0], [-r * 1.85, r * 0.34]]);
    ctx.fill();
    ctx.fillStyle = '#d97c33';
    poly(ctx, [[-r * 0.15, -r * 0.62], [-r * 0.95, -r * 1.1], [-r * 0.55, -r * 0.3]]);
    ctx.fill();
    poly(ctx, [[-r * 0.15, r * 0.62], [-r * 0.95, r * 1.1], [-r * 0.55, r * 0.3]]);
    ctx.fill();
    ctx.fillStyle = bodyGradient(ctx, r, '#ffb26b', '#f08c3c', '#b85a1e');
    ctx.beginPath();
    ctx.moveTo(r * 1.25, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.95, -r * 0.55, -r * 0.78);
    ctx.quadraticCurveTo(-r * 1.05, 0, -r * 0.55, r * 0.78);
    ctx.quadraticCurveTo(r * 0.55, r * 0.95, r * 1.25, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,42,8,0.55)';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,220,0.75)';
    ellipse(ctx, r * 0.72, 0, r * 0.42, r * 0.4);
    ctx.fill();
    drawEyes(ctx, r * 0.92, false);
    ctx.fillStyle = '#5a2c10';
    circle(ctx, r * 1.16, 0, r * 0.13);
    ctx.fill();
  } else if (e.type === 'tank') {
    // Ogre: massive shoulders, horns, belly, underbite.
    ctx.fillStyle = '#6e4396';
    circle(ctx, -r * 0.18, -r * 0.88, r * 0.52);
    ctx.fill();
    circle(ctx, -r * 0.18, r * 0.88, r * 0.52);
    ctx.fill();
    ctx.strokeStyle = '#e8ddc8';
    ctx.lineWidth = r * 0.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.62, r * 0.5, Math.PI * 0.9, Math.PI * 1.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-r * 0.32, r * 0.62, r * 0.5, Math.PI * 0.35, Math.PI * 1.1);
    ctx.stroke();
    ctx.fillStyle = bodyGradient(ctx, r, '#c39ae8', '#9a5fd0', '#5e3488');
    circle(ctx, 0, 0, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,16,64,0.6)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(238,222,255,0.45)';
    ellipse(ctx, r * 0.12, r * 0.4, r * 0.58, r * 0.42);
    ctx.fill();
    // Shoulder spikes.
    ctx.fillStyle = '#e8ddc8';
    for (const side of [-1, 1]) {
      poly(ctx, [[-r * 0.42, side * r * 1.18], [-r * 0.1, side * r * 0.92], [r * 0.08, side * r * 1.22]]);
      ctx.fill();
    }
    drawEyes(ctx, r, true);
    ctx.fillStyle = '#fff';
    poly(ctx, [[r * 0.86, -r * 0.3], [r * 1.08, -r * 0.34], [r * 0.94, -r * 0.08]]);
    ctx.fill();
    poly(ctx, [[r * 0.86, r * 0.3], [r * 1.08, r * 0.34], [r * 0.94, r * 0.08]]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,16,64,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r * 0.58, 0, r * 0.36, -0.8, 0.8);
    ctx.stroke();
  } else if (e.type === 'armored') {
    // Knight: plume, steel helm, visor glow, shield up front.
    ctx.fillStyle = '#c94a5e';
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.quadraticCurveTo(-r * 1.5, -r * 0.25, -r * 1.72, r * 0.42);
    ctx.quadraticCurveTo(-r * 1.15, r * 0.3, -r * 0.72, r * 0.42);
    ctx.closePath();
    ctx.fill();
    const steel = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.15, 0, 0, r * 1.3);
    steel.addColorStop(0, '#e6eef8');
    steel.addColorStop(0.5, '#9fb2c9');
    steel.addColorStop(1, '#5a6c85');
    ctx.fillStyle = steel;
    circle(ctx, 0, 0, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,34,52,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Helm ridge + rivets.
    ctx.strokeStyle = 'rgba(70,88,112,0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, 0);
    ctx.lineTo(r * 0.55, 0);
    ctx.stroke();
    ctx.fillStyle = '#42536e';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.5;
      circle(ctx, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, 1.7);
      ctx.fill();
    }
    // Visor slit with glowing eyes.
    ctx.fillStyle = '#141c2c';
    rr(ctx, r * 0.18, -r * 0.52, r * 0.52, r * 1.04, r * 0.24);
    ctx.fill();
    glow(ctx, r * 0.44, -r * 0.26, r * 0.4, 'rgba(255,190,90,0.85)', 0.85);
    glow(ctx, r * 0.44, r * 0.26, r * 0.4, 'rgba(255,190,90,0.85)', 0.85);
    ctx.fillStyle = '#ffd97a';
    circle(ctx, r * 0.44, -r * 0.26, r * 0.11);
    ctx.fill();
    circle(ctx, r * 0.44, r * 0.26, r * 0.11);
    ctx.fill();
    // Shield.
    const shield = ctx.createLinearGradient(r * 0.55, -r, r * 1.15, r);
    shield.addColorStop(0, '#7d90ad');
    shield.addColorStop(1, '#42536e');
    ctx.fillStyle = shield;
    ctx.beginPath();
    ctx.arc(r * 0.42, 0, r * 0.78, -0.92, 0.92);
    ctx.quadraticCurveTo(r * 1.28, 0, r * 0.42 + Math.cos(0.92) * r * 0.78, Math.sin(0.92) * r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9a24e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    star(ctx, r * 0.92, 0, r * 0.3);
    ctx.fill();
  } else if (e.type === 'wraith') {
    // Wraith: translucent ghost, tattered tail, hollow glowing eyes.
    ctx.fillStyle = 'rgba(90,200,190,0.35)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.5);
    ctx.quadraticCurveTo(-r * 1.7, 0, -r * 1.35, r * 0.75);
    ctx.quadraticCurveTo(-r * 0.95, r * 0.45, -r * 0.75, r * 0.9);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.5, -r * 0.3, r * 0.85);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.45, r * 0.05, r * 0.8);
    ctx.quadraticCurveTo(r * 0.25, r * 0.4, r * 0.45, r * 0.7);
    ctx.quadraticCurveTo(r * 1.05, r * 0.35, r * 1.02, -r * 0.25);
    ctx.quadraticCurveTo(r * 0.85, -r * 1.0, 0, -r * 1.02);
    ctx.quadraticCurveTo(-r * 0.65, -r * 1.0, -r * 0.7, -r * 0.5);
    ctx.fill();
    const wg = ctx.createRadialGradient(-r * 0.3, -r * 0.45, r * 0.12, 0, 0, r * 1.2);
    wg.addColorStop(0, 'rgba(235,255,252,0.95)');
    wg.addColorStop(0.55, 'rgba(127,232,216,0.82)');
    wg.addColorStop(1, 'rgba(38,130,140,0.85)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(r * 0.08, -r * 0.08, r * 0.94, Math.PI * 0.62, Math.PI * 1.95);
    ctx.quadraticCurveTo(r * 1.08, r * 0.55, r * 0.45, r * 0.72);
    ctx.quadraticCurveTo(r * 0.2, r * 0.38, -r * 0.05, r * 0.78);
    ctx.quadraticCurveTo(-r * 0.3, r * 0.4, -r * 0.55, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.95, r * 0.3, -r * 0.82, -r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,255,245,0.75)';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    // Hollow eyes + wailing mouth.
    for (const side of [-1, 1]) {
      glow(ctx, r * 0.42, side * r * 0.34, r * 0.42, 'rgba(120,255,240,0.85)', 0.9);
      ctx.fillStyle = '#062a30';
      ellipse(ctx, r * 0.42, side * r * 0.34, r * 0.15, r * 0.2);
      ctx.fill();
      ctx.fillStyle = '#bffff4';
      circle(ctx, r * 0.46, side * r * 0.34, r * 0.055);
      ctx.fill();
    }
    ctx.fillStyle = '#062a30';
    ellipse(ctx, r * 0.62, 0, r * 0.16, r * 0.24);
    ctx.fill();
    // Wispy arms.
    ctx.strokeStyle = 'rgba(160,255,245,0.7)';
    ctx.lineWidth = r * 0.16;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(r * 0.25, side * r * 0.72);
      ctx.quadraticCurveTo(r * 0.75, side * r * 1.05, r * 1.05, side * r * 0.82);
      ctx.stroke();
    }
  } else {
    // Boss: demon with curved horns, crown, cape, glowing eyes.
    ctx.fillStyle = '#4a1224';
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.95);
    ctx.quadraticCurveTo(-r * 1.75, -r * 0.5, -r * 1.6, r * 0.15);
    ctx.quadraticCurveTo(-r * 1.85, r * 0.75, -r * 0.55, r * 0.95);
    ctx.quadraticCurveTo(-r * 0.95, 0, -r * 0.55, -r * 0.95);
    ctx.fill();
    ctx.strokeStyle = '#e8ddc8';
    ctx.lineWidth = r * 0.22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.78, r * 0.62, Math.PI * 0.82, Math.PI * 1.72);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-r * 0.2, r * 0.78, r * 0.62, Math.PI * 0.28, Math.PI * 1.18);
    ctx.stroke();
    ctx.fillStyle = bodyGradient(ctx, r, '#e85a72', '#c22e4a', '#6e1226');
    circle(ctx, 0, 0, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(48,6,18,0.7)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Back spikes.
    ctx.fillStyle = '#7e1c34';
    for (const off of [-0.62, 0, 0.62]) {
      poly(ctx, [[-r * 0.82, off * r - r * 0.2], [-r * 1.32, off * r], [-r * 0.82, off * r + r * 0.2]]);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,205,190,0.4)';
    ellipse(ctx, r * 0.15, r * 0.44, r * 0.55, r * 0.38);
    ctx.fill();
    drawEyes(ctx, r, true, true);
    // Fanged maw.
    ctx.fillStyle = '#3d0a18';
    ctx.beginPath();
    ctx.arc(r * 0.55, 0, r * 0.38, -0.9, 0.9);
    ctx.quadraticCurveTo(r * 0.72, 0, r * 0.55 + Math.cos(-0.9) * r * 0.38, Math.sin(-0.9) * r * 0.38);
    ctx.fill();
    ctx.fillStyle = '#fff';
    for (const off of [-0.28, -0.1, 0.1, 0.28]) {
      poly(ctx, [[r * 0.82, off * r - r * 0.07], [r * 1.0, off * r], [r * 0.82, off * r + r * 0.07]]);
      ctx.fill();
    }
    // Crown.
    ctx.save();
    ctx.translate(-r * 0.08, -r * 1.02);
    ctx.rotate(-0.1);
    const crown = ctx.createLinearGradient(0, -r * 0.5, 0, 0);
    crown.addColorStop(0, '#ffe9a0');
    crown.addColorStop(1, '#c9932b');
    ctx.fillStyle = crown;
    const cw = r * 0.95;
    poly(ctx, [
      [-cw / 2, 0], [-cw / 2, -r * 0.42], [-cw / 4, -r * 0.18], [0, -r * 0.52],
      [cw / 4, -r * 0.18], [cw / 2, -r * 0.42], [cw / 2, 0],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,72,8,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#d84a5a';
    circle(ctx, 0, -r * 0.14, r * 0.11);
    ctx.fill();
    ctx.fillStyle = '#5fc7e8';
    circle(ctx, -cw * 0.32, -r * 0.12, r * 0.08);
    ctx.fill();
    circle(ctx, cw * 0.32, -r * 0.12, r * 0.08);
    ctx.fill();
    ctx.restore();
  }
}

function drawEnemy(ctx: Ctx, e: Enemy, vis: EnemyVis | undefined, g: GameState, time: number, reduced: boolean) {
  const r = e.radius;
  const slowed = g.time < e.slowUntil;
  const phase = e.travelled * 0.085 + e.id * 1.7;
  const bob = reduced ? 0 : Math.abs(Math.sin(phase)) * (e.type === 'fast' ? 3.2 : 2.1);
  const squash = reduced ? 1 : 1 + Math.sin(phase * 2) * 0.045;

  if (e.type === 'boss') {
    const pulse = reduced ? 0.5 : 0.5 + Math.sin(time * 3.4) * 0.5;
    glow(ctx, e.x, e.y, r * (2.1 + pulse * 0.35), 'rgba(216,74,90,0.55)', 0.4);
    ctx.strokeStyle = `rgba(255,140,150,${0.35 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = reduced ? 0 : time * 30;
    circle(ctx, e.x, e.y, r * 1.42);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  softShadow(ctx, e.x + 2, e.y + r * 0.82, r * 1.05, r * 0.36, 0.42);

  ctx.save();
  ctx.translate(e.x, e.y - bob);
  ctx.rotate(vis?.angle ?? 0);
  ctx.scale(2 - squash > 1 ? 1 / squash : 1, squash);
  // Feet.
  if (!reduced) {
    ctx.fillStyle = 'rgba(24,14,20,0.75)';
    const stepOff = Math.sin(phase) * r * 0.34;
    ellipse(ctx, stepOff, -r * 0.58, r * 0.3, r * 0.2);
    ctx.fill();
    ellipse(ctx, -stepOff, r * 0.58, r * 0.3, r * 0.2);
    ctx.fill();
  }
  drawEnemyBody(ctx, e);
  // Hit flash.
  if (vis && vis.flash > 0.03) {
    ctx.globalAlpha = vis.flash * 0.6;
    ctx.fillStyle = '#ffffff';
    circle(ctx, 0, 0, r * 1.02);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Chill: pale tint + ice crystals at the base.
  if (slowed) {
    ctx.fillStyle = 'rgba(150,225,255,0.3)';
    circle(ctx, 0, 0, r * 1.03);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,244,255,0.92)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      const bx = Math.cos(a) * r * 0.92;
      const by = Math.sin(a) * r * 0.92;
      poly(ctx, [[bx - 3, by + 3], [bx + Math.cos(a) * 6, by + Math.sin(a) * 6 - 4], [bx + 3, by + 3]]);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(160,230,255,0.8)';
    ctx.lineWidth = 1.8;
    circle(ctx, 0, 0, r + 3.5);
    ctx.stroke();
  }
  // Poison: green tint + stack pips + rising bubbles.
  if (e.poison.length > 0) {
    ctx.fillStyle = 'rgba(140,230,80,0.26)';
    circle(ctx, 0, 0, r * 1.03);
    ctx.fill();
    ctx.fillStyle = '#b8f07a';
    for (let i = 0; i < Math.min(6, e.poison.length); i++) {
      circle(ctx, (i - (Math.min(6, e.poison.length) - 1) / 2) * 7, r + 6, 2.6);
      ctx.fill();
    }
    if (!reduced) {
      ctx.fillStyle = 'rgba(200,255,150,0.85)';
      for (let i = 0; i < 3; i++) {
        const ph = (time * 0.9 + seeded(e.id * 7 + i * 13)) % 1;
        circle(ctx, Math.sin(i * 2.1 + e.id) * r * 0.5, -r * 0.4 - ph * r * 0.9, 1.4 + ph * 1.4);
        ctx.fill();
      }
    }
  }
  // Fully frozen (Freeze Wave): ice block.
  if (g.time < e.frozenUntil) {
    ctx.fillStyle = 'rgba(170,230,255,0.42)';
    rr(ctx, -r * 1.12, -r * 1.12, r * 2.24, r * 2.24, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,255,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.9);
    ctx.lineTo(-r * 0.2, -r * 0.3);
    ctx.lineTo(-r * 0.55, r * 0.25);
    ctx.moveTo(r * 0.75, -r * 0.75);
    ctx.lineTo(r * 0.3, -r * 0.15);
    ctx.lineTo(r * 0.65, r * 0.45);
    ctx.stroke();
  }
  // Wraith shield bubble.
  if (e.shield > 0) {
    const frac = e.maxShield > 0 ? e.shield / e.maxShield : 0;
    ctx.strokeStyle = `rgba(127,232,216,${0.35 + frac * 0.5})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = reduced ? 0 : -time * 22;
    circle(ctx, 0, 0, r + 6.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(127,232,216,0.08)';
    circle(ctx, 0, 0, r + 6.5);
    ctx.fill();
  }
  ctx.restore();

  // Health bar: rounded capsule, gradient fill, ticks on big enemies.
  if (e.hp < e.maxHp || e.type === 'boss') {
    const w = Math.max(34, r * 2.15);
    const h = e.type === 'boss' ? 8 : 6;
    const x = e.x - w / 2;
    const y = e.y - r - (e.type === 'boss' ? 26 : 15) - bob;
    const frac = clamp(e.hp / e.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(5,8,14,0.72)';
    rr(ctx, x - 1, y - 1, w + 2, h + 2, (h + 2) / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, x, y, w, h, h / 2);
    ctx.fill();
    if (frac > 0) {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      if (frac > 0.5) { grad.addColorStop(0, '#9df0ae'); grad.addColorStop(1, '#43b45e'); }
      else if (frac > 0.25) { grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#e0a52e'); }
      else { grad.addColorStop(0, '#ff9aa8'); grad.addColorStop(1, '#d83a50'); }
      ctx.save();
      rr(ctx, x, y, w, h, h / 2);
      ctx.clip();
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w * frac, h);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x, y, w * frac, h * 0.42);
      ctx.restore();
    }
    if (e.type === 'boss' || e.type === 'tank') {
      ctx.strokeStyle = 'rgba(5,8,14,0.55)';
      ctx.lineWidth = 1;
      const ticks = e.type === 'boss' ? 9 : 4;
      for (let i = 1; i <= ticks; i++) {
        const tx = x + (w * i) / (ticks + 1);
        ctx.beginPath();
        ctx.moveTo(tx, y + 0.5);
        ctx.lineTo(tx, y + h - 0.5);
        ctx.stroke();
      }
    }
  }
}

// --- Projectiles & particles ----------------------------------------------------

function drawProjectile(ctx: Ctx, p: Projectile, vis: ProjVis | undefined, time: number) {
  // Trail.
  if (vis && vis.trail.length > 1) {
    const color = p.type === 'cannon' ? '240,163,94' : p.type === 'frost' ? '140,225,255' : p.type === 'tesla' ? '205,176,255' : p.type === 'sniper' ? '160,255,195' : p.type === 'alchemist' ? '184,240,122' : '255,233,176';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 1; i < vis.trail.length; i++) {
      const t = i / vis.trail.length;
      ctx.strokeStyle = `rgba(${color},${t * 0.5})`;
      ctx.lineWidth = 1 + t * (p.type === 'cannon' ? 4.5 : 2.6);
      ctx.beginPath();
      ctx.moveTo(vis.trail[i - 1].x, vis.trail[i - 1].y);
      ctx.lineTo(vis.trail[i].x, vis.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const angle = Math.atan2(p.lastY - p.y, p.lastX - p.x);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.type === 'cannon') {
    softShadow(ctx, 2, 13, 8, 3, 0.35);
    const g = ctx.createRadialGradient(-2.4, -2.6, 0.6, 0, 0, 7.5);
    g.addColorStop(0, '#7d8494');
    g.addColorStop(0.55, '#2c2e36');
    g.addColorStop(1, '#0e0f14');
    ctx.fillStyle = g;
    circle(ctx, 0, 0, 6.4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,163,94,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 6.4, angle + 2.2, angle + 4.1);
    ctx.stroke();
    // Burning fuse.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, -4, -5, 11, 'rgba(255,176,84,0.85)', 0.8);
    ctx.fillStyle = '#fff3cf';
    star(ctx, -4, -5, 3.4 + Math.sin(time * 31 + p.x) * 0.9);
    ctx.fill();
    ctx.restore();
  } else if (p.type === 'tesla') {
    glow(ctx, 0, 0, 20, 'rgba(183,140,255,0.75)', 0.65);
    const tg = ctx.createRadialGradient(-2, -2, 0.5, 0, 0, 7);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#cdb0ff');
    tg.addColorStop(1, '#6a3ec9');
    ctx.fillStyle = tg;
    circle(ctx, 0, 0, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,215,255,0.95)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const a = time * 13 + (i / 3) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a + 0.5) * 10.5, Math.sin(a + 0.5) * 10.5);
      ctx.stroke();
    }
  } else if (p.type === 'sniper') {
    ctx.rotate(angle);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createLinearGradient(-26, 0, 10, 0);
    lg.addColorStop(0, 'rgba(127,224,168,0)');
    lg.addColorStop(1, 'rgba(200,255,220,0.95)');
    ctx.fillStyle = lg;
    ctx.fillRect(-26, -1.7, 36, 3.4);
    ctx.restore();
    ctx.fillStyle = '#eafff0';
    poly(ctx, [[12, 0], [2, -2.6], [2, 2.6]]);
    ctx.fill();
  } else if (p.type === 'alchemist') {
    ctx.rotate(angle + time * 7);
    glow(ctx, 0, 0, 15, 'rgba(159,224,94,0.6)', 0.5);
    ctx.fillStyle = 'rgba(220,240,235,0.4)';
    circle(ctx, 0, 0, 6.4);
    ctx.fill();
    ctx.fillStyle = '#9fe05e';
    ctx.beginPath();
    ctx.arc(0, 1.2, 5.2, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,240,0.9)';
    ctx.lineWidth = 1.1;
    circle(ctx, 0, 0, 6.4);
    ctx.stroke();
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(-1.8, -9.5, 3.6, 4);
  } else if (p.type === 'frost') {
    glow(ctx, 0, 0, 17, 'rgba(95,199,232,0.7)', 0.55);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-7, 0, 9, 0);
    g.addColorStop(0, '#2e7fa8');
    g.addColorStop(0.6, '#8fe3ff');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    poly(ctx, [[9, 0], [-2, -4.6], [-7.5, 0], [-2, 4.6]]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,251,255,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-7.5, 0);
    ctx.stroke();
  } else {
    ctx.rotate(angle);
    ctx.strokeStyle = '#f4e3b2';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.fillStyle = '#eef3fa';
    poly(ctx, [[7, -2.8], [13, 0], [7, 2.8]]);
    ctx.fill();
    ctx.fillStyle = '#d84a5a';
    poly(ctx, [[-10, 0], [-14.5, -3.8], [-12.5, 0], [-14.5, 3.8]]);
    ctx.fill();
  }
  ctx.restore();
}

function drawFx(ctx: Ctx, g: GameState, fx: VisualFx) {
  // Shockwaves.
  for (const s of fx.shocks) {
    const t = s.life / s.maxLife;
    const r = s.maxR * (1 - Math.pow(1 - t, 3));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width * (1 - t * 0.6);
    circle(ctx, s.x, s.y, Math.max(1, r));
    ctx.stroke();
    ctx.globalAlpha = (1 - t) * 0.3;
    ctx.lineWidth = s.width * 2.6;
    circle(ctx, s.x, s.y, Math.max(1, r * 0.82));
    ctx.stroke();
    ctx.restore();
  }
  // Smoke first (normal blending), then additive sparks.
  for (const s of fx.sparks) {
    if (s.shape !== 'smoke') continue;
    const t = s.life / s.maxLife;
    ctx.globalAlpha = (1 - t) * 0.4;
    ctx.fillStyle = s.color;
    circle(ctx, s.x, s.y, s.size * (1 + t * 1.7));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of fx.sparks) {
    if (s.shape === 'smoke') continue;
    const t = s.life / s.maxLife;
    ctx.globalAlpha = (1 - t) * 0.95;
    ctx.fillStyle = s.color;
    if (s.shape === 'shard') {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      poly(ctx, [[s.size * 1.7, 0], [-s.size, -s.size * 0.62], [-s.size, s.size * 0.62]]);
      ctx.fill();
      ctx.restore();
    } else if (s.shape === 'coin') {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(Math.abs(Math.cos(s.rot)) * 0.8 + 0.2, 1);
      circle(ctx, 0, 0, s.size);
      ctx.fill();
      ctx.strokeStyle = 'rgba(146,96,16,0.9)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    } else if (s.shape === 'soul') {
      glow(ctx, s.x, s.y, s.size * 3.2, s.color, (1 - t) * 0.5);
      circle(ctx, s.x, s.y, s.size * (1 - t * 0.4));
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      circle(ctx, s.x, s.y, s.size * 0.42);
      ctx.fill();
    } else {
      circle(ctx, s.x, s.y, s.size * (1 - t * 0.55));
      ctx.fill();
    }
  }
  // Logic particles as embers with a hot core.
  for (const p of g.particles) {
    const t = p.life / p.maxLife;
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size * (1 - t * 0.4));
    ctx.fill();
    ctx.globalAlpha = (1 - t) * 0.75;
    ctx.fillStyle = '#ffffff';
    circle(ctx, p.x, p.y, p.size * 0.38);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Floating text with pop-in, outline, and a coin for gold.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of g.floaters) {
    const t = f.life / 1.1;
    const pop = f.life < 0.16 ? 0.7 + (f.life / 0.16) * 0.45 : 1.15 - Math.min(0.15, (f.life - 0.16) * 0.3);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(pop, pop);
    ctx.globalAlpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
    ctx.font = '800 14px ui-sans-serif, system-ui, sans-serif';
    const isGold = f.text.startsWith('+');
    const textW = ctx.measureText(f.text).width;
    if (isGold) {
      const cx = -textW / 2 - 9;
      const cg = ctx.createRadialGradient(cx - 1.5, -1.5, 0.5, cx, 0, 6);
      cg.addColorStop(0, '#ffeeb0');
      cg.addColorStop(1, '#d99a2b');
      ctx.fillStyle = cg;
      circle(ctx, cx, 0, 5.6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,76,10,0.9)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#8a5f10';
      ctx.font = '800 8px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('G', cx, 0.5);
      ctx.font = '800 14px ui-sans-serif, system-ui, sans-serif';
    }
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = 'rgba(8,10,16,0.85)';
    ctx.strokeText(f.text, isGold ? 5 : 0, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, isGold ? 5 : 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// --- Scene --------------------------------------------------------------------

export interface SceneOptions {
  hover: HoverCell;
  build: TowerType | null;
  meteorArmed?: boolean;
  selected: Tower | undefined;
  fx: VisualFx;
  /** Wall-clock visual time in seconds (frozen while paused). */
  time: number;
  reducedMotion: boolean;
  terrain: HTMLCanvasElement | null;
}

export function drawScene(ctx: Ctx, g: GameState, opts: SceneOptions) {
  const { hover, build, selected, fx, time, reducedMotion: reduced, terrain, meteorArmed } = opts;

  if (terrain) ctx.drawImage(terrain, 0, 0, WIDTH, HEIGHT);
  else drawTerrain(ctx);

  // Travelling direction chevrons on the road.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let d = 34; d < PATH_LENGTH - 26; d += 76) {
    const p = pointAlongPath(d);
    if (p.x < 26 || p.x > WIDTH - 44) continue;
    const travel = reduced ? 0.45 : 0.5 + 0.5 * Math.sin((d - time * 130) / 76 * Math.PI);
    ctx.strokeStyle = `rgba(255,217,122,${0.14 + travel * 0.34})`;
    ctx.lineWidth = 3.4;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(4, 0);
    ctx.lineTo(-6, 8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  drawPortal(ctx, time, reduced);
  drawCastle(ctx, time, reduced);
  for (const [x, y] of TORCHES) drawTorchFlame(ctx, x, y, time, reduced);

  // Meteor targeting reticle.
  if (meteorArmed && hover.inside) {
    const cx = hover.col * TILE + TILE / 2;
    const cy = hover.row * TILE + TILE / 2;
    drawRangeRing(ctx, cx, cy, METEOR_RADIUS, false, time, reduced);
    ctx.strokeStyle = 'rgba(255,150,90,0.95)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as Array<[number, number]>) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 10, cy + dy * 10);
      ctx.lineTo(cx + dx * 24, cy + dy * 24);
      ctx.stroke();
    }
    ctx.font = '26px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('☄️', cx, cy - 2);
  }

  // Placement ghost / selection ring (under towers so sprites stay crisp).
  if (build && hover.inside) {
    const ok = canPlace(g, hover.col, hover.row) && g.gold >= TOWER_DEFS[build].cost;
    const cx = hover.col * TILE + TILE / 2;
    const cy = hover.row * TILE + TILE / 2;
    drawRangeRing(ctx, cx, cy, towerStats(build, 1).range, ok, time, reduced);
    ctx.fillStyle = ok ? 'rgba(120,230,160,0.2)' : 'rgba(255,100,110,0.22)';
    rr(ctx, hover.col * TILE + 2.5, hover.row * TILE + 2.5, TILE - 5, TILE - 5, 9);
    ctx.fill();
    ctx.strokeStyle = ok ? 'rgba(120,230,160,0.85)' : 'rgba(255,100,110,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const bobY = reduced ? 0 : Math.sin(time * 3.2) * 2;
    drawTower(ctx, { type: build, x: cx, y: cy + bobY, level: 1 }, undefined, time, reduced, ok ? 0.88 : 0.55);
    // Validity badge.
    const bx = hover.col * TILE + TILE - 9;
    const by = hover.row * TILE + 9;
    ctx.fillStyle = ok ? '#2f9e5f' : '#c23a4c';
    circle(ctx, bx, by, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (ok) {
      ctx.moveTo(bx - 3.6, by);
      ctx.lineTo(bx - 1, by + 3);
      ctx.lineTo(bx + 3.8, by - 3.2);
    } else {
      ctx.moveTo(bx - 3, by - 3);
      ctx.lineTo(bx + 3, by + 3);
      ctx.moveTo(bx + 3, by - 3);
      ctx.lineTo(bx - 3, by + 3);
    }
    ctx.stroke();
  } else if (selected) {
    drawRangeRing(ctx, selected.x, selected.y, towerStats(selected.type, selected.level, selected.spec).range, true, time, reduced);
    ctx.strokeStyle = 'rgba(255,217,122,0.95)';
    ctx.lineWidth = 2.2;
    rr(ctx, selected.col * TILE + 2.5, selected.row * TILE + 2.5, TILE - 5, TILE - 5, 9);
    ctx.stroke();
  }

  // Towers sorted by row for a hint of depth.
  const towers = [...g.towers].sort((a, b) => a.y - b.y);
  for (const t of towers) drawTower(ctx, t, fx.towerVis.get(t.id), time, reduced);

  // Enemies sorted by y so lower ones overlap naturally.
  const enemies = [...g.enemies].sort((a, b) => a.y - b.y);
  for (const e of enemies) drawEnemy(ctx, e, fx.enemyVis.get(e.id), g, time, reduced);

  for (const p of g.projectiles) drawProjectile(ctx, p, fx.projVis.get(p), time);

  // Chain lightning arcs (jagged, additive, short-lived).
  if (g.lightning.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const bolt of g.lightning) {
      const fade = 1 - bolt.life / 0.22;
      for (const [width, alpha, color] of [[5.5, 0.3, '150,100,255'], [2.6, 0.85, '205,176,255'], [1.2, 1, '255,250,255']] as Array<[number, number, string]>) {
        ctx.strokeStyle = `rgba(${color},${alpha * fade})`;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < bolt.points.length; i++) {
          const pt = bolt.points[i];
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else {
            const prev = bolt.points[i - 1];
            const mx = (prev.x + pt.x) / 2 + Math.sin(bolt.life * 90 + i * 12.7) * 9;
            const my = (prev.y + pt.y) / 2 + Math.cos(bolt.life * 80 + i * 9.3) * 9;
            ctx.lineTo(mx, my);
            ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawFx(ctx, g, fx);

  // Special ability effects.
  for (const f of g.specialFx) {
    const t = f.life / f.maxLife;
    if (f.kind === 'meteor') {
      // Falling streak in the first third, then explosion ring + scorch glow.
      if (t < 0.38) {
        const ft = t / 0.38;
        const mx = f.x - (1 - ft) * 190;
        const my = f.y - (1 - ft) * 250;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trail = ctx.createLinearGradient(mx - 70, my - 92, mx, my);
        trail.addColorStop(0, 'rgba(255,120,60,0)');
        trail.addColorStop(1, 'rgba(255,200,120,0.95)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - 70, my - 92);
        ctx.lineTo(mx, my);
        ctx.stroke();
        glow(ctx, mx, my, 42, 'rgba(255,160,80,0.85)', 0.85);
        ctx.fillStyle = '#fff3cf';
        circle(ctx, mx, my, 9);
        ctx.fill();
        ctx.restore();
        // Target shadow grows as it falls.
        ctx.fillStyle = `rgba(0,0,0,${0.15 + ft * 0.3})`;
        ellipse(ctx, f.x, f.y, f.radius * (0.3 + ft * 0.6), f.radius * (0.16 + ft * 0.32));
        ctx.fill();
      } else {
        const et = (t - 0.38) / 0.62;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, f.x, f.y, f.radius * 1.5, 'rgba(255,150,70,0.8)', (1 - et) * 0.75);
        ctx.strokeStyle = `rgba(255,190,110,${(1 - et) * 0.95})`;
        ctx.lineWidth = 6 * (1 - et) + 1.5;
        circle(ctx, f.x, f.y, f.radius * (0.25 + et * 0.95));
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,240,210,${(1 - et) * 0.8})`;
        ctx.lineWidth = 2.5;
        circle(ctx, f.x, f.y, f.radius * (0.15 + et * 0.7));
        ctx.stroke();
        ctx.restore();
      }
    } else if (f.kind === 'freeze') {
      ctx.save();
      ctx.fillStyle = `rgba(150,220,255,${0.2 * (1 - t)})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = `rgba(200,244,255,${0.75 * (1 - t)})`;
      ctx.lineWidth = 4;
      circle(ctx, f.x, f.y, t * WIDTH * 0.72);
      ctx.stroke();
      ctx.font = '34px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 7; i++) {
        const x = seeded(i * 41 + 3) * WIDTH;
        const y = seeded(i * 29 + 8) * HEIGHT * 0.7 + t * 70;
        ctx.fillText('❄️', x, y);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, f.x, f.y, 110, 'rgba(255,217,122,0.75)', (1 - t) * 0.6);
      ctx.font = '30px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1 - t * 0.6;
      for (let i = 0; i < 6; i++) {
        const x = f.x - 60 + i * 24 + Math.sin(i * 7.3) * 8;
        const y = f.y + 26 - t * 64 - seeded(i * 17) * 22;
        ctx.fillText('🪙', x, y);
      }
      ctx.restore();
    }
  }

  // Ambient fireflies.
  if (!reduced) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 24; i++) {
      const seed = i * 37.7;
      const x = (seeded(seed) * WIDTH + Math.sin(time * 0.24 + seed) * 26 + WIDTH) % WIDTH;
      const y = seeded(seed + 9) * HEIGHT + Math.cos(time * 0.31 + seed * 2) * 18;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.9 + seed * 3));
      ctx.globalAlpha = tw * 0.55;
      ctx.fillStyle = i % 4 === 0 ? '#bdf0ff' : '#ffe9a0';
      circle(ctx, x, y, 1.7);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
