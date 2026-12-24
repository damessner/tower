import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HEIGHT, MAX_LEVEL, SPEC_DEFS, SPECIAL_DEFS, SPECIAL_ORDER, TILE, TOTAL_WAVES, TOWER_DEFS, TOWER_ORDER,
  WIDTH, canSpecialize, castSpecial, continueEndless, createGame, enemiesRemaining, goldRushAmount, isPathCell,
  meteorDamage, placeTower, sellTower, sellValue, specCost, specializeTower, startWave, step, towerAt, towerStats,
  upgradeCost, upgradeTower, type GameState, type Phase, type SpecialId, type TowerType,
} from './game';
import { VisualFx, createTerrainCanvas, drawScene, type HoverCell } from './render';

interface Hud { gold: number; lives: number; wave: number; phase: Phase; endless: boolean; remaining: number; kills: number; message: string; specialCd: Record<SpecialId, number> }
type Hover = HoverCell;

function snapshot(g: GameState): Hud {
  return { gold: g.gold, lives: g.lives, wave: g.wave, phase: g.phase, endless: g.endless, remaining: enemiesRemaining(g), kills: g.kills, message: g.message, specialCd: { ...g.specialCd } };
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
  if (type === 'tesla') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="24" cy="30" r="14" fill="#42527a" stroke="#141d33" strokeWidth="2" />
        <polygon points="18,40 30,40 27,20 21,20" fill="#3a2c5e" stroke="#1c1233" strokeWidth="1.4" />
        <ellipse cx="24" cy="35" rx="9" ry="3.6" fill="none" stroke="#e09a5e" strokeWidth="2.4" />
        <ellipse cx="24" cy="29" rx="7.6" ry="3" fill="none" stroke="#c97e4a" strokeWidth="2.4" />
        <circle cx="24" cy="14" r="9" fill="#cdb0ff" stroke="#6a3ec9" strokeWidth="2" />
        <circle cx="21" cy="11" r="3.2" fill="#ffffff" opacity="0.9" />
        <polygon points="27,6 19,17 24,17 21,25 31,13 25.5,13" fill="#ffe97a" stroke="#b57f1e" strokeWidth="1" />
      </svg>
    );
  }
  if (type === 'sniper') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="20" cy="30" r="14" fill="#65482c" stroke="#2c1e10" strokeWidth="2" />
        <ellipse cx="13" cy="24" rx="7" ry="4.4" fill="#406e42" opacity="0.85" />
        <ellipse cx="27" cy="36" rx="7" ry="4.4" fill="#608448" opacity="0.8" />
        <circle cx="18" cy="27" r="6.4" fill="#3d5a40" stroke="#16281a" strokeWidth="1.4" />
        <circle cx="21" cy="25" r="3.4" fill="#e8c39a" />
        <line x1="14" y1="29" x2="44" y2="20" stroke="#22242c" strokeWidth="3.6" strokeLinecap="round" />
        <rect x="24" y="19.5" width="8" height="3.4" rx="1.6" fill="#15161c" transform="rotate(-17 28 21)" />
        <circle cx="32.5" cy="19.5" r="1.8" fill="#7fe0a8" />
        <circle cx="40" cy="13" r="6" fill="none" stroke="#7fe0a8" strokeWidth="1.8" />
        <line x1="40" y1="4" x2="40" y2="9" stroke="#7fe0a8" strokeWidth="1.8" />
        <line x1="40" y1="17" x2="40" y2="22" stroke="#7fe0a8" strokeWidth="1.8" />
        <line x1="31" y1="13" x2="36" y2="13" stroke="#7fe0a8" strokeWidth="1.8" />
        <line x1="44" y1="13" x2="47" y2="13" stroke="#7fe0a8" strokeWidth="1.8" />
      </svg>
    );
  }
  if (type === 'alchemist') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="24" cy="31" r="14" fill="#55606e" stroke="#141a22" strokeWidth="2" />
        <circle cx="24" cy="29" r="11" fill="#23262e" stroke="#0c0d12" strokeWidth="1.6" />
        <ellipse cx="24" cy="26" rx="8.6" ry="6.4" fill="#9fe05e" />
        <ellipse cx="21" cy="24" rx="3.4" ry="2.2" fill="#e4ffb8" />
        <circle cx="27" cy="27" r="1.8" fill="#e4ffb8" />
        <circle cx="20" cy="15" r="2.4" fill="#c8f49a" opacity="0.9" />
        <circle cx="27" cy="11" r="1.8" fill="#c8f49a" opacity="0.8" />
        <circle cx="24" cy="6.5" r="1.4" fill="#c8f49a" opacity="0.7" />
        <line x1="30" y1="18" x2="42" y2="10" stroke="#8a6844" strokeWidth="3.4" strokeLinecap="round" />
        <ellipse cx="43" cy="9.5" rx="4" ry="3.2" fill="#9fe05e" stroke="#2c4a16" strokeWidth="1.2" />
        <circle cx="11" cy="38" r="4.6" fill="#7ac74a" stroke="#dff6d8" strokeWidth="1.3" />
        <circle cx="38" cy="39" r="4" fill="#4ac7a8" stroke="#dff6ee" strokeWidth="1.3" />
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
  const [meteorArmed, setMeteorArmed] = useState(false);
  const meteorRef = useRef(false);
  const armMeteor = useCallback((on: boolean) => { meteorRef.current = on; setMeteorArmed(on); }, []);

  const sync = useCallback(() => setHud(snapshot(gameRef.current)), []);
  const chooseBuild = useCallback((type: TowerType | null) => {
    buildRef.current = type; setBuild(type);
    if (type) { meteorRef.current = false; setMeteorArmed(false); }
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
        meteorArmed: meteorRef.current,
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
    if (meteorRef.current) {
      castSpecial(g, 'meteor', cell.col * TILE + TILE / 2, cell.row * TILE + TILE / 2);
      armMeteor(false);
      sync();
      return;
    }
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
    chooseBuild(null); selectTower(null); armMeteor(false);
    pausedRef.current = false; setPaused(false);
    speedRef.current = 1; setSpeed(1);
    sync();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (gameRef.current.phase === 'ready') { startWave(gameRef.current); sync(); } else togglePause();
      } else if (e.key === 'Escape') { chooseBuild(null); selectTower(null); armMeteor(false); }
      else if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const type = TOWER_ORDER[Number(e.key) - 1];
        if (gameRef.current.gold >= TOWER_DEFS[type].cost) chooseBuild(type);
      } else if (e.key.toLowerCase() === 'f') cycleSpeed();
      else if (e.key.toLowerCase() === 'q') {
        if (gameRef.current.specialCd.meteor <= 0) { chooseBuild(null); armMeteor(!meteorRef.current); }
      } else if (e.key.toLowerCase() === 'w') { castSpecial(gameRef.current, 'freeze'); sync(); }
      else if (e.key.toLowerCase() === 'e') { castSpecial(gameRef.current, 'goldrush'); sync(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chooseBuild, selectTower, sync, togglePause, cycleSpeed, armMeteor]);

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
  const selectedStats = selected ? towerStats(selected.type, selected.level, selected.spec) : null;
  const upCost = selected ? upgradeCost(selected) : null;
  const gameDone = hud.phase === 'over' || hud.phase === 'won';

  return (
    <main className="layout">
      <header className="topbar">
        <div className="title-block">
          <h1><span className="title-castle" aria-hidden="true">🏰</span> Tower</h1>
          <p className="subtitle">Hold the gate. Twenty waves are coming.</p>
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
            onContextMenu={(e) => { e.preventDefault(); chooseBuild(null); selectTower(null); armMeteor(false); }}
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
          <h2>Specials</h2>
          <div className="specials">
            {SPECIAL_ORDER.map((id) => {
              const def = SPECIAL_DEFS[id];
              const cd = hud.specialCd[id];
              const ready = cd <= 0 && !gameDone;
              const frac = Math.max(0, Math.min(1, cd / def.cooldown));
              const detail = id === 'meteor' ? `${meteorDamage(gameRef.current)} dmg` : id === 'freeze' ? '3 s freeze' : `+${goldRushAmount(gameRef.current)} 🪙`;
              return (
                <button key={id} className={`special ${id}${id === 'meteor' && meteorArmed ? ' armed' : ''}${ready ? ' ready' : ''}`}
                  disabled={!ready}
                  title={`${def.desc} (${def.cooldown} s cooldown)`}
                  onClick={() => {
                    if (id === 'meteor') { chooseBuild(null); armMeteor(!meteorArmed); }
                    else { castSpecial(gameRef.current, id); sync(); }
                  }}>
                  <span className="special-fill" style={{ height: `${frac * 100}%` }} aria-hidden="true" />
                  <span className="special-icon" aria-hidden="true">{def.icon}</span>
                  <span className="special-name">{id === 'meteor' && meteorArmed ? 'Tap target!' : def.name}</span>
                  <span className="special-detail">{cd > 0 ? `${Math.ceil(cd)} s` : detail}</span>
                  <kbd>{id === 'meteor' ? 'Q' : id === 'freeze' ? 'W' : 'E'}</kbd>
                </button>
              );
            })}
          </div>
          {meteorArmed && <p className="hint">☄️ Tap anywhere on the board to drop the meteor. <button className="link" onClick={() => armMeteor(false)}>Cancel</button></p>}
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
                    <span>{type === 'frost' ? <>SLOW <strong>48%</strong></> : type === 'cannon' ? <>SPLASH <strong>{def.splash.toFixed(1)}</strong></> : type === 'tesla' ? <>CHAIN <strong>+{def.chain}</strong></> : type === 'sniper' ? <>CRIT <strong>{Math.round(def.critChance * 100)}%</strong></> : type === 'alchemist' ? <>POISON <strong>{def.poisonDps}/s</strong></> : <>RATE <strong>{def.fireRate.toFixed(1)}/s</strong></>}</span>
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
                {selected.spec ? <span className="spec-name">{SPEC_DEFS[selected.type].find((d) => d.id === selected.spec)?.icon} {SPEC_DEFS[selected.type].find((d) => d.id === selected.spec)?.name}</span> : null}
                <span className="level-stars" aria-label={`Level ${selected.level}`}>{'★'.repeat(selected.level)}{'☆'.repeat(MAX_LEVEL - selected.level)}</span>
                {selected.level >= MAX_LEVEL ? <span className="max-badge">MAX</span> : null}</h2>
              <ul>
                <li>Damage {Math.round(selectedStats.damage)} · {selectedStats.fireRate.toFixed(1)} shots/s</li>
                <li>Range {(selectedStats.range / TILE).toFixed(1)} tiles
                  {selectedStats.splash > 0 ? ` · splash ${(selectedStats.splash / TILE).toFixed(1)}` : ''}
                  {selectedStats.slowDuration > 0 ? ` · slows to ${Math.round(selectedStats.slowFactor * 100)}%` : ''}
                  {selectedStats.chain > 0 ? ` · chains +${selectedStats.chain}` : ''}
                  {selectedStats.critChance > 0 ? ` · crit ${Math.round(selectedStats.critChance * 100)}% ×${selectedStats.critMult}` : ''}
                  {selectedStats.poisonDps > 0 ? ` · poison ${Math.round(selectedStats.poisonDps)}/s` : ''}
                  {selectedStats.auraDps > 0 ? ` · aura ${selectedStats.auraDps}/s` : ''}</li>
                <li>{selected.kills} kills</li>
              </ul>
              {canSpecialize(selected) && (
                <div className="spec-choices">
                  <p className="spec-heading">⭐ Choose a specialization (Lv 4, permanent)</p>
                  <div className="spec-grid">
                    {SPEC_DEFS[selected.type].map((def) => (
                      <button key={def.id} className="spec-card" disabled={hud.gold < specCost(selected)}
                        onClick={() => { specializeTower(gameRef.current, selected, def.id); sync(); }}>
                        <span className="spec-card-name">{def.icon} {def.name}</span>
                        <span className="spec-card-desc">{def.desc}</span>
                        <span className="spec-card-cost">🪙 {specCost(selected)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="controls">
                {!canSpecialize(selected) && (
                <button className="primary grow" disabled={upCost === null || hud.gold < upCost}
                  onClick={() => { upgradeTower(gameRef.current, selected); sync(); }}>
                  {upCost === null ? 'Max level' : `⬆ Upgrade · 🪙 ${upCost}`}
                </button>
                )}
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
              bosses arrive every 5 waves. Armored enemies shrug off small hits (cannons, snipers); wraiths hide
              behind an energy shield (poison bypasses it); teslas arc through clusters; frost slows runners.
              Tap a placed tower to upgrade to Lv 3, then choose one of two specializations at Lv {MAX_LEVEL},
              or sell it. Specials: ☄️ Meteor (tap a target), ❄️ Freeze Wave, 💰 Gold Rush — each on a cooldown.
              Keys: <kbd>1</kbd>–<kbd>6</kbd> build, <kbd>Q</kbd>/<kbd>W</kbd>/<kbd>E</kbd> specials,{' '}
              <kbd>Space</kbd> start/pause, <kbd>F</kbd> speed, <kbd>Esc</kbd> cancel.
            </p>
          </details>
        </aside>
      </div>
    </main>
  );
}
