import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HEIGHT, MAX_LEVEL, TILE, TOTAL_WAVES, TOWER_DEFS, TOWER_ORDER,
  WIDTH, continueEndless, createGame, enemiesRemaining, isPathCell,
  placeTower, sellTower, sellValue, startWave, step, towerAt, towerStats, upgradeCost,
  upgradeTower, type GameState, type Phase, type TowerType,
} from './game';
import { VisualFx, createTerrainCanvas, drawScene, type HoverCell } from './render';

interface Hud { gold: number; lives: number; wave: number; phase: Phase; endless: boolean; remaining: number; kills: number; message: string }
type Hover = HoverCell;

function snapshot(g: GameState): Hud {
  return { gold: g.gold, lives: g.lives, wave: g.wave, phase: g.phase, endless: g.endless, remaining: enemiesRemaining(g), kills: g.kills, message: g.message };
}

function TowerIcon({ type }: { type: TowerType }) {
  if (type === 'arrow') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="24" cy="27" r="15" fill="#65482c" stroke="#2c1e10" strokeWidth="2" />
        <polygon points="10,20 24,6 38,20 32,20 24,12 16,20" fill="#a85a3c" stroke="#4a2413" strokeWidth="1.6" />
        <path d="M30 17 A11 11 0 0 1 30 37" fill="none" stroke="#c98a4b" strokeWidth="3.4" strokeLinecap="round" />
        <line x1="30" y1="17" x2="30" y2="37" stroke="#f0f0e6" strokeWidth="1.2" />
        <line x1="22" y1="27" x2="38" y2="27" stroke="#f4e3b2" strokeWidth="2.4" strokeLinecap="round" />
        <polygon points="38,23.6 44,27 38,30.4" fill="#eef3fa" />
        <polygon points="22,27 17,23.4 19,27 17,30.6" fill="#d84a5a" />
      </svg>
    );
  }
  if (type === 'cannon') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="22" cy="26" r="16" fill="#42527a" stroke="#141d33" strokeWidth="2" />
        <circle cx="22" cy="26" r="11.5" fill="#2b3a5c" stroke="#5d6f96" strokeWidth="1.6" />
        <rect x="12" y="31" width="13" height="9" rx="2.5" fill="#5d4128" stroke="#2c1e10" strokeWidth="1.4" />
        <polygon points="18,21 40,23.4 44,21.8 44,30.2 40,28.6 18,31" fill="#33363f" stroke="#0c0d12" strokeWidth="1.6" />
        <rect x="26" y="22.2" width="3" height="7.6" fill="#c9a24e" />
        <rect x="37" y="23" width="2.8" height="6" fill="#c9a24e" />
        <circle cx="16" cy="26" r="4.6" fill="#22242c" stroke="#7d8494" strokeWidth="1.4" />
        <circle cx="13" cy="40" r="3.6" fill="#15161c" stroke="#5a5f6e" strokeWidth="1.2" />
        <circle cx="20" cy="41.5" r="3.6" fill="#15161c" stroke="#5a5f6e" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
      <circle cx="24" cy="29" r="15" fill="#33436a" stroke="#141d33" strokeWidth="2" />
      <circle cx="24" cy="29" r="12" fill="none" stroke="#8fe3ff" strokeWidth="1.4" strokeDasharray="4 4" opacity="0.75" />
      <polygon points="13,38 16,22 20,38 16.5,33" fill="#4aa8cc" stroke="#dff6ff" strokeWidth="1.2" />
      <polygon points="35,38 32,24 28,38 31.5,33.5" fill="#4aa8cc" stroke="#dff6ff" strokeWidth="1.2" />
      <polygon points="24,5 30.5,34 24,28 17.5,34" fill="#8fe3ff" stroke="#e6fbff" strokeWidth="1.5" />
      <line x1="24" y1="5" x2="24" y2="28" stroke="#ffffff" strokeWidth="1.3" opacity="0.85" />
      <polygon points="24,13 25.6,17.4 30,17.4 26.6,20 27.8,24.4 24,21.8 20.2,24.4 21.4,20 18,17.4 22.4,17.4" fill="#ffffff" />
    </svg>
  );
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
  const fxRef = useRef<VisualFx>(new VisualFx());
  const terrainRef = useRef<HTMLCanvasElement | null>(null);
  const visualTimeRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const prevPhaseRef = useRef<Phase>('ready');
  const [hud, setHud] = useState<Hud>(() => snapshot(gameRef.current));
  const [build, setBuild] = useState<TowerType | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [banner, setBanner] = useState<{ wave: number; boss: boolean; key: number } | null>(null);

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
    if (!terrainRef.current) terrainRef.current = createTerrainCanvas();
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = motionQuery.matches;
    const onMotion = (e: MediaQueryListEvent) => { reducedMotionRef.current = e.matches; };
    motionQuery.addEventListener('change', onMotion);
    const resize = () => {
      const w = canvas.getBoundingClientRect().width || wrap.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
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
        visualTimeRef.current += dtReal;
        fxRef.current.update(g, dtReal * speedRef.current);
      }
      const scale = canvas.width / WIDTH;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawScene(ctx, g, {
        hover: hoverRef.current,
        build: buildRef.current,
        selected: g.towers.find((t) => t.id === selectedRef.current),
        fx: fxRef.current,
        time: visualTimeRef.current,
        reducedMotion: reducedMotionRef.current,
        terrain: terrainRef.current,
      });
      hudTimer += dtReal;
      if (hudTimer > 0.12) { hudTimer = 0; sync(); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); motionQuery.removeEventListener('change', onMotion); };
  }, [sync]);

  const cellFromEvent = (e: React.PointerEvent): Hover => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const col = Math.floor((((e.clientX - rect.left) / rect.width) * WIDTH) / TILE);
    const row = Math.floor((((e.clientY - rect.top) / rect.height) * HEIGHT) / TILE);
    return { col, row, inside: col >= 0 && col < WIDTH / TILE && row >= 0 && row < HEIGHT / TILE };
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
    fxRef.current = new VisualFx();
    setBanner(null);
    prevPhaseRef.current = 'ready';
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

  useEffect(() => {
    if (hud.phase === 'wave' && prevPhaseRef.current !== 'wave') {
      setBanner({ wave: hud.wave, boss: hud.wave % 5 === 0, key: Date.now() });
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase, hud.wave]);
  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 2100);
    return () => window.clearTimeout(id);
  }, [banner]);

  const selected = gameRef.current.towers.find((t) => t.id === selectedId);
  const selectedStats = selected ? towerStats(selected.type, selected.level) : null;
  const upCost = selected ? upgradeCost(selected) : null;
  const gameDone = hud.phase === 'over' || hud.phase === 'won';

  return (
    <main className="layout">
      <header className="topbar">
        <div className="title-block">
          <h1><span className="title-castle" aria-hidden="true">🏰</span> Tower</h1>
          <p className="subtitle">Hold the gate. Fifteen waves are coming.</p>
        </div>
        <div className="stats" aria-label="Game status">
          <span className="stat gold"><span className="stat-icon" aria-hidden="true">🪙</span><span className="stat-body"><small>Gold</small><strong>{hud.gold}</strong></span></span>
          <span className="stat lives"><span className="stat-icon" aria-hidden="true">❤️</span><span className="stat-body"><small>Lives</small><strong>{hud.lives}</strong></span></span>
          <span className="stat wave"><span className="stat-icon" aria-hidden="true">🌊</span><span className="stat-body"><small>Wave</small><strong>{hud.wave}{hud.endless ? ' ∞' : ` / ${TOTAL_WAVES}`}</strong></span></span>
          <span className="stat foes"><span className="stat-icon" aria-hidden="true">👾</span><span className="stat-body"><small>Enemies</small><strong>{hud.remaining}</strong></span></span>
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
          {banner && !gameDone && (
            <div className={`wave-banner${banner.boss ? ' boss' : ''}`} key={banner.key} aria-hidden="true">
              <span className="wave-banner-kicker">{banner.boss ? '⚠ Something big approaches' : 'The horde advances'}</span>
              <span className="wave-banner-title">Wave {banner.wave}{banner.boss ? ' — Boss!' : ''}</span>
            </div>
          )}
          {gameDone && (
            <div className={`overlay ${hud.phase === 'won' ? 'won' : 'lost'}`}>
              <h2>{hud.phase === 'won' ? '🏆 Victory!' : '💀 The castle has fallen'}</h2>
              <p>
                {hud.phase === 'won'
                  ? `All ${TOTAL_WAVES} waves repelled with ${hud.lives} lives to spare.`
                  : `You survived to wave ${hud.wave}.`}
              </p>
              <div className="overlay-stats">
                <span>⚔️ {hud.kills} defeated</span>
                <span>❤️ {hud.lives} lives</span>
                <span>🌊 Wave {hud.wave}{hud.endless ? ' ∞' : ` / ${TOTAL_WAVES}`}</span>
              </div>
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
          <p className="message" role="status"><span className="message-icon" aria-hidden="true">✦</span> {paused && !gameDone ? 'Paused. ' : ''}{hud.message}</p>
          <h2>Build</h2>
          <div className="tower-cards">
            {TOWER_ORDER.map((type, i) => {
              const def = TOWER_DEFS[type];
              return (
                <button key={type} className={`tower-card ${type}${build === type ? ' active' : ''}`}
                  disabled={hud.gold < def.cost || gameDone}
                  onClick={() => chooseBuild(build === type ? null : type)} title={def.blurb}>
                  <span className="tower-icon"><TowerIcon type={type} /></span>
                  <span className="tower-name">{def.name} <kbd>{i + 1}</kbd></span>
                  <span className="tower-cost">🪙 {def.cost}</span>
                  <span className="tower-blurb">{def.blurb}</span>
                  <span className="tower-stats">
                    <span>DMG <strong>{def.damage}</strong></span>
                    <span>RNG <strong>{def.range.toFixed(1)}</strong></span>
                    <span>{type === 'frost' ? <>SLOW <strong>48%</strong></> : type === 'cannon' ? <>SPLASH <strong>{def.splash.toFixed(1)}</strong></> : <>RATE <strong>{def.fireRate.toFixed(1)}/s</strong></>}</span>
                  </span>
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
              <h2 className="selected-title"><TowerIcon type={selected.type} /> {TOWER_DEFS[selected.type].name}
                <span className="level-stars" aria-label={`Level ${selected.level}`}>{'★'.repeat(selected.level)}{'☆'.repeat(MAX_LEVEL - selected.level)}</span>
                {selected.level >= MAX_LEVEL ? <span className="max-badge">MAX</span> : null}</h2>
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
