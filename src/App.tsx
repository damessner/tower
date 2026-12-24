import { useState } from 'react';
import type { CSSProperties } from 'react';
import { ENEMIES, TOWERS, getTower } from './game/defs';
import type { TowerId } from './game/defs';
import { MAPS, getMap } from './game/maps';
import type { MapId } from './game/maps';
import { EnemySprite } from './game/EnemySprite';
import { MapBoard, MapThumbnail } from './game/MapBoard';
import { TowerSprite } from './game/TowerSprite';

type PlacementsByMap = Partial<Record<MapId, Record<number, TowerId>>>;

function App() {
  const [unlockedMapCount, setUnlockedMapCount] = useState(1);
  const [selectedMapId, setSelectedMapId] = useState<MapId>('greenfield');
  const [selectedTowerId, setSelectedTowerId] = useState<TowerId | null>('arrow');
  const [placementsByMap, setPlacementsByMap] = useState<PlacementsByMap>({});
  const [showEnemies, setShowEnemies] = useState(true);

  const selectedMap = getMap(selectedMapId);
  const placements = placementsByMap[selectedMapId] ?? {};
  const unlockedTowers = TOWERS.filter((tower) => tower.unlockMap <= unlockedMapCount);
  const unlockedEnemyCount = ENEMIES.filter(
    (enemy) => enemy.introducedMap <= unlockedMapCount,
  ).length;
  const previewEnemies = ENEMIES.filter((enemy) => enemy.introducedMap === selectedMap.order);
  const nextMap = unlockedMapCount < MAPS.length ? MAPS[unlockedMapCount] : null;

  const selectMap = (id: MapId) => {
    if (getMap(id).order <= unlockedMapCount) setSelectedMapId(id);
  };

  const toggleTower = (id: TowerId) => {
    if (getTower(id).unlockMap > unlockedMapCount) return;
    setSelectedTowerId((current) => (current === id ? null : id));
  };

  const handlePlace = (plot: number) => {
    if (!selectedTowerId || getTower(selectedTowerId).unlockMap > unlockedMapCount) return;
    const towerId = selectedTowerId;
    setPlacementsByMap((prev) => ({
      ...prev,
      [selectedMapId]: { ...prev[selectedMapId], [plot]: towerId },
    }));
  };

  const handleRemove = (plot: number) => {
    setPlacementsByMap((prev) => {
      const current = prev[selectedMapId];
      if (!current) return prev;
      const next = { ...current };
      delete next[plot];
      return { ...prev, [selectedMapId]: next };
    });
  };

  const clearMap = () => {
    setPlacementsByMap((prev) => ({ ...prev, [selectedMapId]: {} }));
  };

  const unlockNextMap = () => {
    if (!nextMap) return;
    setUnlockedMapCount((count) => count + 1);
    setSelectedMapId(nextMap.id);
  };

  const resetProgression = () => {
    setUnlockedMapCount(1);
    setSelectedMapId('greenfield');
    setSelectedTowerId('arrow');
    setPlacementsByMap({});
  };

  return (
    <main className="app">
      <header className="hero">
        <h1>Tower Defense — Visual Design</h1>
        <p>
          Sixteen towers, twelve enemies, and four maps for the Android / Kotlin build. Unlocking
          each new map expands the available tower roster.
        </p>
      </header>

      <section>
        <div className="section-head">
          <div className="section-heading">
            <h2>Map progression</h2>
            <p>Every new map unlocks four towers and introduces new enemies.</p>
          </div>
          <div className="progress-actions">
            <span className="progress-count">
              {unlockedMapCount} / {MAPS.length} maps unlocked
            </span>
            {nextMap && (
              <button type="button" className="unlock-button" onClick={unlockNextMap}>
                Preview unlock: {nextMap.name}
              </button>
            )}
            <button type="button" className="palette-button ghost" onClick={resetProgression}>
              Reset
            </button>
          </div>
        </div>
        <div className="map-grid">
          {MAPS.map((map) => {
            const unlocked = map.order <= unlockedMapCount;
            const selected = map.id === selectedMapId;
            const towerRewards = TOWERS.filter((tower) => tower.unlockMap === map.order).length;
            const enemyRewards = ENEMIES.filter(
              (enemy) => enemy.introducedMap === map.order,
            ).length;
            return (
              <button
                type="button"
                key={map.id}
                disabled={!unlocked}
                className={`map-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}`}
                style={{ '--map-accent': map.theme.accent } as CSSProperties}
                onClick={() => selectMap(map.id)}
              >
                <MapThumbnail map={map} />
                <span className="map-card-head">
                  <span className="map-name">{map.name}</span>
                  <span className="map-status">
                    {selected ? 'Selected' : unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </span>
                <span className="card-role">{map.description}</span>
                <span className="rewards">
                  {map.order === 1
                    ? `${towerRewards} starting towers`
                    : `Unlocks ${towerRewards} towers`}
                </span>
                <span className="rewards">
                  {map.order === 1
                    ? `${enemyRewards} starting enemies`
                    : `${enemyRewards} new enemies`}
                </span>
                {!unlocked && (
                  <span className="unlock-requirement">
                    Complete {MAPS[map.order - 2].name} to unlock
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="section-head">
          <div className="section-heading">
            <h2>{selectedMap.name}</h2>
            <p>{selectedMap.subtitle}</p>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={showEnemies}
              onChange={(e) => setShowEnemies(e.target.checked)}
            />
            Enemy path preview
          </label>
        </div>
        <p className="palette-label">
          Available towers ({unlockedTowers.length}) — newly unlocked towers can be used on any
          unlocked map.
        </p>
        <div className="palette">
          {unlockedTowers.map((tower) => (
            <button
              type="button"
              key={tower.id}
              className={`palette-button ${selectedTowerId === tower.id ? 'active' : ''}`}
              style={{ '--tower-color': tower.color } as CSSProperties}
              onClick={() => toggleTower(tower.id)}
            >
              <TowerSprite id={tower.id} size={30} />
              {tower.name}
            </button>
          ))}
          <button type="button" className="palette-button ghost" onClick={clearMap}>
            Clear map
          </button>
        </div>
        <MapBoard
          key={selectedMap.id}
          map={selectedMap}
          enemies={previewEnemies}
          selectedTowerId={selectedTowerId}
          placements={placements}
          onPlace={handlePlace}
          onRemove={handleRemove}
          showEnemies={showEnemies}
        />
        <p className="hint">
          Pick a tower, then click a plot to place it. Hover for range; click a placed tower to
          remove it. This preview shows the {previewEnemies.length} enemies introduced on{' '}
          {selectedMap.name}.
        </p>
      </section>

      <section>
        <h2>
          Towers <span className="count-label">{TOWERS.length} total · {unlockedTowers.length} unlocked</span>
        </h2>
        <div className="card-grid">
          {TOWERS.map((tower) => {
            const unlocked = tower.unlockMap <= unlockedMapCount;
            const unlockMap = MAPS[tower.unlockMap - 1];
            return (
              <button
                type="button"
                key={tower.id}
                disabled={!unlocked}
                className={`card card-button ${selectedTowerId === tower.id ? 'active' : ''} ${unlocked ? '' : 'locked'}`}
                style={{ '--tower-color': tower.color } as CSSProperties}
                onClick={() => toggleTower(tower.id)}
              >
                <span className="sprite-wrap">
                  <TowerSprite id={tower.id} size={96} />
                </span>
                <span className="card-title">{tower.name}</span>
                <span className="card-role">{tower.role}</span>
                <span className="stats">
                  <span className="stat">
                    <span className="stat-label">Range</span>
                    <span className="stat-value">{tower.range.toFixed(1)} cells</span>
                  </span>
                  <span className="stat">
                    <span className="stat-label">Damage</span>
                    <span className="stat-value">{tower.damage}</span>
                  </span>
                  <span className="stat">
                    <span className="stat-label">Cooldown</span>
                    <span className="stat-value">{tower.cooldown.toFixed(1)}s</span>
                  </span>
                </span>
                {tower.special && <span className="special">{tower.special}</span>}
                <span className="unlock-label">
                  {tower.unlockMap === 1
                    ? 'Starting tower'
                    : unlocked
                      ? `Unlocked by ${unlockMap.name}`
                      : `Locked · ${unlockMap.name} reward`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2>
          Enemies <span className="count-label">{ENEMIES.length} total · {unlockedEnemyCount} unlocked</span>
        </h2>
        <div className="card-grid">
          {ENEMIES.map((enemy) => {
            const unlocked = enemy.introducedMap <= unlockedMapCount;
            const introMap = MAPS[enemy.introducedMap - 1];
            return (
              <article key={enemy.id} className={`card ${unlocked ? '' : 'locked'}`}>
                <span className="sprite-wrap">
                  <EnemySprite id={enemy.id} size={96} />
                </span>
                <h3>{enemy.name}</h3>
                <p>{enemy.role}</p>
                <dl className="stats">
                  <div className="stat">
                    <dt>Health</dt>
                    <dd>{enemy.hp}</dd>
                  </div>
                  <div className="stat">
                    <dt>Speed</dt>
                    <dd>{enemy.speed.toFixed(1)}×</dd>
                  </div>
                </dl>
                {enemy.special && <p className="special">{enemy.special}</p>}
                <p className="unlock-label">
                  {enemy.introducedMap === 1
                    ? 'Starting enemy'
                    : unlocked
                      ? `Introduced in ${introMap.name}`
                      : `Locked · ${introMap.name} enemy`}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <footer>Visual targets only — progression rules and balancing happen in the Kotlin game code.</footer>
    </main>
  );
}

export default App;
