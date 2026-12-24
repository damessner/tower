import { useCallback, useEffect, useRef, useState } from 'react';
import {
  COLS, ENEMY_DEFS, HEIGHT, MAX_LEVEL, ROWS, TILE, TOTAL_WAVES, TOWER_DEFS, TOWER_ORDER,
  WAYPOINTS, WIDTH, canPlace, continueEndless, createGame, enemiesRemaining, isPathCell,
  placeTower, sellTower, sellValue, startWave, step, towerAt, towerStats, upgradeCost,
  upgradeTower, type GameState, type Phase, type Tower, type TowerType,
} from './game';

interface Hud { gold: number; lives: number; wave: number; phase: Phase; endless: boolean; remaining: number; kills: number; message: string }
interface Hover { col: number; row: number; inside: boolean }

function snapshot(g: GameState): Hud {
  return { gold: g.gold, lives: g.lives, wave: g.wave, phase: g.phase, endless: g.endless, remaining: enemiesRemaining(g), kills: g.kills, message: g.message };
}
function seeded(n: number): number { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function drawTower(ctx: CanvasRenderingContext2D, t: { type: TowerType; x: number; y: number; level: number; angle: number }) {
  const def = TOWER_DEFS[t.type];
  ctx.save(); ctx.translate(t.x, t.y);
  ctx.fillStyle = '#39445e'; ctx.strokeStyle = '#141b2c'; ctx.lineWidth = 2;
  const s = TILE * 0.78;
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b3550';
  ctx.beginPath(); ctx.roundRect(-s / 2 + 5, -s / 2 + 5, s - 10, s - 10, 5); ctx.fill();
  ctx.rotate(t.angle); ctx.fillStyle = def.color;
  if (t.type === 'cannon') {
    ctx.fillRect(2, -5, 22, 10);
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a3a2a'; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (t.type === 'frost') {
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(0, -9); ctx.lineTo(-11, 0); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dff6ff'; ctx.beginPath(); ctx.arc(1, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = def.color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(4, 0, 12, -1.15, 1.15); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(9.5, -11); ctx.lineTo(19, 0); ctx.lineTo(9.5, 11); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(-t.angle);
  for (let i = 0; i < t.level; i++) {
    ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(-8 + i * 8, s / 2 - 5, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function draw(ctx: CanvasRenderingContext2D, g: GameState, hover: Hover, build: TowerType | null, selected: Tower | undefined) {
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grad.addColorStop(0, '#101827'); grad.addColorStop(1, '#0b101c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if ((c + r) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.022)'; ctx.fillRect(c * TILE, r * TILE, TILE, TILE); }
    if (!isPathCell(c, r)) for (let i = 0; i < 2; i++) {
      const s = seeded(c * 31 + r * 57 + i * 13);
      ctx.fillStyle = i === 0 ? 'rgba(94,160,110,0.35)' : 'rgba(160,175,200,0.18)';
      ctx.beginPath(); ctx.arc(c * TILE + 6 + s * (TILE - 12), r * TILE + 6 + seeded(s * 999) * (TILE - 12), i === 0 ? 2.2 : 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  const trace = () => { ctx.beginPath(); ctx.moveTo(WAYPOINTS[0].x, WAYPOINTS[0].y); for (const wp of WAYPOINTS.slice(1)) ctx.lineTo(wp.x, wp.y); };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  trace(); ctx.strokeStyle = '#241a30'; ctx.lineWidth = TILE * 0.92; ctx.stroke();
  trace(); ctx.strokeStyle = '#4d3b2a'; ctx.lineWidth = TILE * 0.8; ctx.stroke();
  trace(); ctx.strokeStyle = 'rgba(255,214,150,0.28)'; ctx.lineWidth = 3;
  ctx.setLineDash([14, 18]); ctx.lineDashOffset = -g.time * 42; ctx.stroke(); ctx.setLineDash([]);

  const portalY = WAYPOINTS[0].y;
  for (let i = 3; i >= 1; i--) {
    ctx.beginPath(); ctx.arc(6, portalY, i * 8 + Math.sin(g.time * 3 + i) * 2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(150,90,255,${0.16 + (3 - i) * 0.14})`; ctx.fill();
  }
  const gateY = WAYPOINTS[WAYPOINTS.length - 1].y;
  ctx.fillStyle = '#2c3752'; ctx.fillRect(WIDTH - 30, gateY - 34, 30, 68);
  ctx.fillStyle = '#3a4a6e';
  for (let i = 0; i < 3; i++) ctx.fillRect(WIDTH - 30 + i * 11, gateY - 42, 8, 10);
  ctx.fillStyle = '#0a0d16';
  ctx.beginPath(); ctx.arc(WIDTH - 14, gateY + 8, 13, Math.PI, 0); ctx.fillRect(WIDTH - 27, gateY + 8, 26, 24); ctx.fill();
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(WIDTH - 15, gateY - 42); ctx.lineTo(WIDTH - 15, gateY - 62); ctx.stroke();
  ctx.fillStyle = '#d84a5a';
  ctx.beginPath(); ctx.moveTo(WIDTH - 15, gateY - 62);
  ctx.lineTo(WIDTH + 4, gateY - 56 + Math.sin(g.time * 5) * 2); ctx.lineTo(WIDTH - 15, gateY - 50); ctx.closePath(); ctx.fill();

  if (build && hover.inside) {
    const ok = canPlace(g, hover.col, hover.row) && g.gold >= TOWER_DEFS[build].cost;
    const cx = hover.col * TILE + TILE / 2, cy = hover.row * TILE + TILE / 2;
    ctx.beginPath(); ctx.arc(cx, cy, towerStats(build, 1).range, 0, Math.PI * 2);
    ctx.fillStyle = ok ? 'rgba(120,230,160,0.10)' : 'rgba(255,90,90,0.10)'; ctx.fill();
    ctx.strokeStyle = ok ? 'rgba(120,230,160,0.55)' : 'rgba(255,90,90,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = ok ? 'rgba(120,230,160,0.35)' : 'rgba(255,90,90,0.35)';
    ctx.fillRect(hover.col * TILE + 2, hover.row * TILE + 2, TILE - 4, TILE - 4);
    ctx.globalAlpha = 0.75; drawTower(ctx, { type: build, x: cx, y: cy, level: 1, angle: -Math.PI / 2 }); ctx.globalAlpha = 1;
  } else if (selected) {
    ctx.beginPath(); ctx.arc(selected.x, selected.y, towerStats(selected.type, selected.level).range, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,217,122,0.08)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2;
    ctx.strokeRect(selected.col * TILE + 2, selected.row * TILE + 2, TILE - 4, TILE - 4);
  }

  for (const t of g.towers) drawTower(ctx, t);

  for (const e of g.enemies) {
    const def = ENEMY_DEFS[e.type]; const slowed = g.time < e.slowUntil;
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.8, e.radius * 0.9, e.radius * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.color; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (e.type === 'fast') {
      ctx.moveTo(e.radius, 0); ctx.lineTo(-e.radius * 0.8, -e.radius * 0.85); ctx.lineTo(-e.radius * 0.8, e.radius * 0.85); ctx.closePath();
    } else if (e.type === 'tank' || e.type === 'boss') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        if (i === 0) ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        else ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
      }
      ctx.closePath();
    } else ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (e.type === 'armored') {
      ctx.strokeStyle = '#d7e3f2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.62, -0.9, 0.9); ctx.stroke();
    }
    if (e.type === 'boss') {
      ctx.fillStyle = '#ffd97a'; ctx.beginPath();
      ctx.moveTo(-12, -e.radius - 2); ctx.lineTo(-12, -e.radius - 12); ctx.lineTo(-6, -e.radius - 5);
      ctx.lineTo(0, -e.radius - 14); ctx.lineTo(6, -e.radius - 5); ctx.lineTo(12, -e.radius - 12);
      ctx.lineTo(12, -e.radius - 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.arc(-e.radius * 0.32, -e.radius * 0.15, e.radius * 0.16, 0, Math.PI * 2);
    ctx.arc(e.radius * 0.32, -e.radius * 0.15, e.radius * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14101c'; ctx.beginPath();
    ctx.arc(-e.radius * 0.32, -e.radius * 0.15, e.radius * 0.08, 0, Math.PI * 2);
    ctx.arc(e.radius * 0.32, -e.radius * 0.15, e.radius * 0.08, 0, Math.PI * 2); ctx.fill();
    if (slowed) {
      ctx.strokeStyle = 'rgba(140,225,255,0.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    if (e.hp < e.maxHp) {
      const w = Math.max(30, e.radius * 2), frac = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(e.x - w / 2, e.y - e.radius - 11, w, 5);
      ctx.fillStyle = frac > 0.5 ? '#6fe08a' : frac > 0.25 ? '#f2c14e' : '#ff6b7a';
      ctx.fillRect(e.x - w / 2 + 0.5, e.y - e.radius - 10.5, (w - 1) * frac, 4);
    }
  }

  for (const p of g.projectiles) {
    if (p.type === 'cannon') {
      ctx.fillStyle = '#1c1c22'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f0a35e'; ctx.lineWidth = 2; ctx.stroke();
    } else if (p.type === 'frost') {
      ctx.fillStyle = '#bdf0ff'; ctx.shadowColor = '#5fc7e8'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.stroke();
    }
  }
  for (const p of g.particles) {
    ctx.globalAlpha = 1 - p.life / p.maxLife; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 14px ui-sans-serif, system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.globalAlpha = 1 - f.life / 1.1; ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export default function App() {
  const gameRef = useRef<GameState>(createGame());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<Hover>({ col: -1, row: -1, inside: false });
  const buildRef = useRef<TowerType | null>(null);
  const selectedRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const speedRef = useRef(1);
  const [hud, setHud] = useState<Hud>(() => snapshot(gameRef.current));
  const [build, setBuild] = useState<TowerType | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);

  const sync = useCallback(() => setHud(snapshot(gameRef.current)), []);
  const chooseBuild = useCallback((type: TowerType | null) => {
    buildRef.current = type; setBuild(type);
    if (type) { selectedRef.current = null; setSelectedId(null); }
  }, []);
  const selectTower = useCallback((id: number | null) => {
    selectedRef.current = id; setSelectedId(id);
    if (id !== null) { buildRef.current = null; setBuild(null); }
  }, []);
  const togglePause = useCallback(() => { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); }, []);
  const cycleSpeed = useCallback(() => {
    const next = speedRef.current >= 3 ? 1 : speedRef.current + 1;
    speedRef.current = next; setSpeed(next);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!, wrap = wrapRef.current!, ctx = canvas.getContext('2d')!;
    const resize = () => {
      const w = wrap.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(((w * HEIGHT) / WIDTH) * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap);
    let raf = 0, last = performance.now(), hudTimer = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dtReal = Math.min((now - last) / 1000, 0.05); last = now;
      const g = gameRef.current;
      if (!pausedRef.current) {
        let remaining = dtReal * speedRef.current;
        while (remaining > 0) { const dt = Math.min(remaining, 1 / 30); step(g, dt); remaining -= dt; }
      }
      const scale = canvas.width / WIDTH;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(ctx, g, hoverRef.current, buildRef.current, g.towers.find((t) => t.id === selectedRef.current));
      hudTimer += dtReal;
      if (hudTimer > 0.12) { hudTimer = 0; sync(); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [sync]);

  const cellFromEvent = (e: React.PointerEvent): Hover => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const col = Math.floor((((e.clientX - rect.left) / rect.width) * WIDTH) / TILE);
    const row = Math.floor((((e.clientY - rect.top) / rect.height) * HEIGHT) / TILE);
    return { col, row, inside: col >= 0 && col < COLS && row >= 0 && row < ROWS };
  };

  const handleTap = (cell: Hover) => {
    const g = gameRef.current;
    if (!cell.inside || g.phase === 'over' || g.phase === 'won') return;
    if (buildRef.current) {
      const type = buildRef.current;
      if (placeTower(g, type, cell.col, cell.row)) {
        if (g.gold < TOWER_DEFS[type].cost) chooseBuild(null);
      } else {
        const existing = towerAt(g, cell.col, cell.row);
        if (existing) selectTower(existing.id);
        else g.message = isPathCell(cell.col, cell.row) ? "Can't build on the path." : 'Not enough gold.';
      }
    } else {
      const existing = towerAt(g, cell.col, cell.row);
      selectTower(existing ? existing.id : null);
    }
    sync();
  };

  const restart = () => {
    gameRef.current = createGame();
    chooseBuild(null); selectTower(null);
    pausedRef.current = false; setPaused(false);
    speedRef.current = 1; setSpeed(1);
    sync();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (gameRef.current.phase === 'ready') { startWave(gameRef.current); sync(); } else togglePause();
      } else if (e.key === 'Escape') { chooseBuild(null); selectTower(null); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') {
        const type = TOWER_ORDER[Number(e.key) - 1];
        if (gameRef.current.gold >= TOWER_DEFS[type].cost) chooseBuild(type);
      } else if (e.key.toLowerCase() === 'f') cycleSpeed();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chooseBuild, selectTower, sync, togglePause, cycleSpeed]);

  const selected = gameRef.current.towers.find((t) => t.id === selectedId);
  const selectedStats = selected ? towerStats(selected.type, selected.level) : null;
  const upCost = selected ? upgradeCost(selected) : null;
  const gameDone = hud.phase === 'over' || hud.phase === 'won';

  return (
    <main className="layout">
      <header className="topbar">
        <h1>🏰 Tower</h1>
        <div className="stats" aria-label="Game status">
          <span className="stat gold">🪙 {hud.gold}</span>
          <span className="stat lives">❤️ {hud.lives}</span>
          <span className="stat">🌊 Wave {hud.wave}{hud.endless ? ' ∞' : ` / ${TOTAL_WAVES}`}</span>
          <span className="stat">👾 {hud.remaining}</span>
        </div>
      </header>
      <div className="content">
        <section className="board-wrap" ref={wrapRef}>
          <canvas
            ref={canvasRef} className="board"
            onPointerMove={(e) => { hoverRef.current = cellFromEvent(e); }}
            onPointerLeave={() => { hoverRef.current = { col: -1, row: -1, inside: false }; }}
            onPointerUp={(e) => handleTap(cellFromEvent(e))}
            onContextMenu={(e) => { e.preventDefault(); chooseBuild(null); selectTower(null); }}
          />
          {gameDone && (
            <div className="overlay">
              <h2>{hud.phase === 'won' ? '🏆 Victory!' : '💀 The castle has fallen'}</h2>
              <p>
                {hud.phase === 'won'
                  ? `All ${TOTAL_WAVES} waves repelled with ${hud.lives} lives to spare.`
                  : `You survived to wave ${hud.wave}.`} {hud.kills} enemies defeated.
              </p>
              <div className="overlay-buttons">
                {hud.phase === 'won' && (
                  <button className="primary" onClick={() => { continueEndless(gameRef.current); sync(); }}>
                    Continue endless ∞
                  </button>
                )}
                <button className={hud.phase === 'won' ? '' : 'primary'} onClick={restart}>Play again</button>
              </div>
            </div>
          )}
        </section>
        <aside className="panel">
          <div className="controls">
            <button className="primary grow" disabled={hud.phase !== 'ready'}
              onClick={() => { startWave(gameRef.current); sync(); }}>
              {hud.phase === 'wave' ? `Wave ${hud.wave}…` : hud.phase === 'ready' ? `▶ Start wave ${hud.wave}` : '—'}
            </button>
            <button onClick={togglePause} aria-label={paused ? 'Resume' : 'Pause'}>{paused ? '▶' : '⏸'}</button>
            <button onClick={cycleSpeed} aria-label="Game speed">{speed}×</button>
            <button onClick={restart} aria-label="Restart game">↺</button>
          </div>
          <p className="message" role="status">{paused && !gameDone ? 'Paused. ' : ''}{hud.message}</p>
          <h2>Build</h2>
          <div className="tower-cards">
            {TOWER_ORDER.map((type, i) => {
              const def = TOWER_DEFS[type];
              return (
                <button key={type} className={`tower-card${build === type ? ' active' : ''}`}
                  disabled={hud.gold < def.cost || gameDone}
                  onClick={() => chooseBuild(build === type ? null : type)} title={def.blurb}>
                  <span className="tower-icon">{def.icon}</span>
                  <span className="tower-name">{def.name} <kbd>{i + 1}</kbd></span>
                  <span className="tower-cost">🪙 {def.cost}</span>
                  <span className="tower-blurb">{def.blurb}</span>
                </button>
              );
            })}
          </div>
          {build && (
            <p className="hint">
              Tap a cell to place the {TOWER_DEFS[build].name} tower — the circle is its range.{' '}
              <button className="link" onClick={() => chooseBuild(null)}>Cancel</button>
            </p>
          )}
          {selected && selectedStats && (
            <div className="selected">
              <h2>{TOWER_DEFS[selected.type].icon} {TOWER_DEFS[selected.type].name} · Lv {selected.level}
                {selected.level >= MAX_LEVEL ? ' (max)' : ''}</h2>
              <ul>
                <li>Damage {Math.round(selectedStats.damage)} · {selectedStats.fireRate.toFixed(1)} shots/s</li>
                <li>Range {(selectedStats.range / TILE).toFixed(1)} tiles
                  {selectedStats.splash > 0 ? ` · splash ${(selectedStats.splash / TILE).toFixed(1)}` : ''}
                  {selected.type === 'frost' ? ' · slows to 52%' : ''}</li>
                <li>{selected.kills} kills</li>
              </ul>
              <div className="controls">
                <button className="primary grow" disabled={upCost === null || hud.gold < upCost}
                  onClick={() => { upgradeTower(gameRef.current, selected); sync(); }}>
                  {upCost === null ? 'Max level' : `⬆ Upgrade · 🪙 ${upCost}`}
                </button>
                <button onClick={() => { sellTower(gameRef.current, selected); selectTower(null); sync(); }}>
                  Sell · 🪙 {sellValue(selected)}
                </button>
              </div>
            </div>
          )}
          <details className="help">
            <summary>How to play</summary>
            <p>
              Enemies follow the dirt path from the portal to your castle gate. Build towers beside the path,
              earn gold for every kill, and don't let your ❤️ reach zero. Survive {TOTAL_WAVES} waves to win —
              bosses arrive every 5 waves. Armored enemies shrug off small hits, so answer them with cannons;
              frost towers slow fast runners for everyone else. Tap a placed tower to upgrade (max Lv {MAX_LEVEL})
              or sell it. Keys: <kbd>1</kbd>–<kbd>3</kbd> build, <kbd>Space</kbd> start/pause, <kbd>F</kbd> speed,{' '}
              <kbd>Esc</kbd> cancel.
            </p>
          </details>
        </aside>
      </div>
    </main>
  );
}
