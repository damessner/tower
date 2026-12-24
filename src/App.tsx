import { useState } from 'react';
import type { CSSProperties } from 'react';
import { ENEMIES, TOWERS } from './game/defs';
import type { TowerId } from './game/defs';
import { EnemySprite } from './game/EnemySprite';
import { MapBoard } from './game/MapBoard';
import { TowerSprite } from './game/TowerSprite';

function App() {
  const [selectedTowerId, setSelectedTowerId] = useState<TowerId | null>('arrow');
  const [placements, setPlacements] = useState<Record<number, TowerId>>({});
  const [showEnemies, setShowEnemies] = useState(true);

  const toggleTower = (id: TowerId) =>
    setSelectedTowerId((current) => (current === id ? null : id));

  const handlePlace = (plot: number) => {
    if (!selectedTowerId) return;
    setPlacements((prev) => ({ ...prev, [plot]: selectedTowerId }));
  };

  const handleRemove = (plot: number) => {
    setPlacements((prev) => {
      const next = { ...prev };
      delete next[plot];
      return next;
    });
  };

  return (
    <main className="app">
      <header className="hero">
        <h1>Tower Defense — Visual Design</h1>
        <p>
          Asset and map visualization for the Android / Kotlin build. Pure visuals — game logic
          comes later.
        </p>
      </header>

      <section>
        <div className="section-head">
          <h2>Map</h2>
          <label className="toggle">
            <input
              type="checkbox"
              checked={showEnemies}
              onChange={(e) => setShowEnemies(e.target.checked)}
            />
            Enemy path preview
          </label>
        </div>
        <div className="palette">
          {TOWERS.map((t) => (
            <button
              type="button"
              key={t.id}
              className={`palette-button ${selectedTowerId === t.id ? 'active' : ''}`}
              style={{ '--tower-color': t.color } as CSSProperties}
              onClick={() => toggleTower(t.id)}
            >
              <TowerSprite id={t.id} size={30} />
              {t.name}
            </button>
          ))}
          <button type="button" className="palette-button ghost" onClick={() => setPlacements({})}>
            Clear map
          </button>
        </div>
        <MapBoard
          selectedTowerId={selectedTowerId}
          placements={placements}
          onPlace={handlePlace}
          onRemove={handleRemove}
          showEnemies={showEnemies}
        />
        <p className="hint">
          Pick a tower, then click a plot to place it. Hover a plot or tower to see its range.
          Click a placed tower to remove it.
        </p>
      </section>

      <section>
        <h2>Towers</h2>
        <div className="card-grid">
          {TOWERS.map((t) => (
            <button
              type="button"
              key={t.id}
              className={`card card-button ${selectedTowerId === t.id ? 'active' : ''}`}
              style={{ '--tower-color': t.color } as CSSProperties}
              onClick={() => toggleTower(t.id)}
            >
              <TowerSprite id={t.id} size={96} />
              <span className="card-title">{t.name}</span>
              <span className="card-role">{t.role}</span>
              <span className="stats">
                <span className="stat">
                  <span className="stat-label">Range</span>
                  <span className="stat-value">{t.range.toFixed(1)} cells</span>
                </span>
                <span className="stat">
                  <span className="stat-label">Damage</span>
                  <span className="stat-value">{t.damage}</span>
                </span>
                <span className="stat">
                  <span className="stat-label">Cooldown</span>
                  <span className="stat-value">{t.cooldown.toFixed(1)}s</span>
                </span>
              </span>
              {t.special && <span className="special">{t.special}</span>}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Enemies</h2>
        <div className="card-grid">
          {ENEMIES.map((e) => (
            <article key={e.id} className="card">
              <EnemySprite id={e.id} size={96} />
              <h3>{e.name}</h3>
              <p>{e.role}</p>
              <dl className="stats">
                <div className="stat">
                  <dt>Health</dt>
                  <dd>{e.hp}</dd>
                </div>
                <div className="stat">
                  <dt>Speed</dt>
                  <dd>{e.speed.toFixed(1)}×</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      <footer>Visual targets only — balancing and logic happen in the Kotlin game code.</footer>
    </main>
  );
}

export default App;
