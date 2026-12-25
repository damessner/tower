// Tower — menu screen: map select with path previews, difficulty select,
// daily challenge, hero select, meta currency + Knowledge upgrades, and a
// Collection tab (stats, daily quests, medals, best scores, skins,
// achievements). Also: custom maps section, map editor entry, watch-bot demo.
// Rendered as DOM overlay before a run starts.

import { useEffect, useState } from 'react';
import {
  CHALLENGE_MODES, CHALLENGE_MODE_ORDER, DAILY_MODIFIERS, DIFFICULTIES, DIFFICULTY_ORDER, HERO_DEFS, HERO_ORDER,
  MAPS, MAP_ORDER, TOWER_DEFS, TOWER_ORDER, getMap,
  type ChallengeModeId, type DifficultyId, type HeroId, type MapDef, type TowerType,
} from './game';
import {
  ACHIEVEMENT_DEFS, KNOWLEDGE_DEFS, MEDAL_ICON, QUEST_DEFS, medalKey, questDayFor, scoreKey, todayKey,
  type AchievementState, type DailyChallenge, type KnowledgeId, type MetaState,
} from './meta';
import {
  SKIN_DEFS, SKIN_ORDER, isSkinUnlocked,
  type SkinId, type SkinsState,
} from './skins';
import type { SavedRun } from './save';
import { MAX_CUSTOM_MAPS, type CustomMapData } from './customMaps';

interface MenuProps {
  meta: MetaState;
  ach: AchievementState;
  skins: SkinsState;
  save: SavedRun | null;
  daily: DailyChallenge;
  customMaps: CustomMapData[];
  onPlay: (mapId: string, difficulty: DifficultyId, daily: DailyChallenge | null, mode: ChallengeModeId) => void;
  onContinue: () => void;
  onBuy: (id: KnowledgeId) => void;
  onSelectHero: (id: HeroId) => void;
  onBuySkin: (id: SkinId) => void;
  onCycleTowerSkin: (type: TowerType) => void;
  onCycleHeroSkin: (hero: HeroId) => void;
  onOpenEditor: () => void;
  onWatchBot: () => void;
  onDeleteCustomMap: (id: string) => void;
  onShareCustomMap: (data: CustomMapData) => void;
  /** Map id to auto-select on mount (fresh editor save or #map= hash import). */
  focusMapId: string | null;
}

/** Mini path preview for a map card (SVG polyline over the theme colors). */
function MapPreview({ map }: { map: MapDef }) {
  const pts = map.pathGrid.map(([c, r]) => `${c + 0.5},${r + 0.5}`).join(' ');
  const first = map.pathGrid[0];
  const last = map.pathGrid[map.pathGrid.length - 1];
  return (
    <svg viewBox="-1.4 -1.4 18.8 12.8" className="map-preview" aria-hidden="true">
      <rect x="-1.4" y="-1.4" width="18.8" height="12.8" fill={map.theme.sky[1]} />
      <polyline
        points={pts}
        fill="none"
        stroke={map.theme.road[3]}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={pts}
        fill="none"
        stroke={map.theme.stones[2]}
        strokeWidth="0.45"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="0.1 0.55"
      />
      <circle cx={first[0] + 0.5} cy={first[1] + 0.5} r="0.55" fill={map.theme.portalAccent} />
      <rect
        x={last[0] + 0.5 - 0.5}
        y={last[1] + 0.5 - 0.5}
        width="1"
        height="1"
        fill="#ffd97a"
        stroke="#8a5f10"
        strokeWidth="0.12"
      />
    </svg>
  );
}

function formatPlaytime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

/** Human label for what a skin applies to. */
function skinAppliesLabel(appliesTo: string): string {
  if (appliesTo === 'all') return 'Towers + heroes';
  if (appliesTo === 'towers') return 'All towers';
  return HERO_DEFS[appliesTo as HeroId]?.name ?? appliesTo;
}

export default function Menu({
  meta, ach, skins, save, daily, customMaps, onPlay, onContinue, onBuy,
  onSelectHero, onBuySkin, onCycleTowerSkin, onCycleHeroSkin,
  onOpenEditor, onWatchBot, onDeleteCustomMap, onShareCustomMap, focusMapId,
}: MenuProps) {
  const [tab, setTab] = useState<'play' | 'collection'>('play');
  const [selMap, setSelMap] = useState<string>(() =>
    focusMapId && getMap(focusMapId) ? focusMapId : 'meadow');
  const [selDiff, setSelDiff] = useState<DifficultyId>('normal');
  const [selMode, setSelMode] = useState<ChallengeModeId>('none');

  // Auto-select a freshly saved / imported custom map (set after mount).
  useEffect(() => {
    if (focusMapId && getMap(focusMapId)) setSelMap(focusMapId);
  }, [focusMapId]);

  const dailyMod = DAILY_MODIFIERS[daily.modifierId];
  const dailyRec = meta.daily[daily.date];
  const dailyDone = dailyRec?.completed ?? false;
  const dailyAttempted = dailyRec?.attempted ?? false;
  const dailyMedal = dailyRec?.medal ?? null;
  const saveMap = save ? getMap(save.mapId) : null;
  const selMapDef = getMap(selMap);

  // Daily quests (seeded by today's date; progress stored in meta).
  const questDate = todayKey();
  const questDay = questDayFor(meta, questDate);

  // Best scores, best first.
  const scoreEntries = Object.entries(meta.bestScores)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => {
      const [mapId, diff, mode] = k.split(':');
      return {
        key: k,
        score: v,
        mapName: getMap(mapId)?.name ?? mapId,
        diffName: DIFFICULTIES[diff as DifficultyId]?.name ?? diff,
        modeName: mode && CHALLENGE_MODES[mode as ChallengeModeId] ? CHALLENGE_MODES[mode as ChallengeModeId].name : null,
      };
    });

  return (
    <main className="layout menu">
      <header className="menu-header">
        <h1><span className="title-castle" aria-hidden="true">🏰</span> Tower</h1>
        <p className="subtitle">Hold the gate. Twenty waves are coming.</p>
        <span className="shard-balance" title="Star Shards — earned from runs, spent on Knowledge and skins">
          ⭐ {meta.shards} <small>Star Shards</small>
        </span>
      </header>

      <div className="menu-tabs" role="tablist" aria-label="Menu sections">
        <button
          role="tab" aria-selected={tab === 'play'}
          className={`menu-tab${tab === 'play' ? ' active' : ''}`}
          onClick={() => setTab('play')}
        >
          ⚔️ Play
        </button>
        <button
          role="tab" aria-selected={tab === 'collection'}
          className={`menu-tab${tab === 'collection' ? ' active' : ''}`}
          onClick={() => setTab('collection')}
        >
          🏛️ Collection
        </button>
      </div>

      {tab === 'play' ? (
        <>
          {/* Big Play CTA in the first screen — selections below update its
              label; no scrolling through the whole menu to start a run. */}
          <button
            className="primary play-btn play-btn-top"
            disabled={!selMapDef}
            onClick={() => onPlay(selMap, selDiff, null, selMode)}
          >
            ▶ Play — {selMapDef?.name ?? 'Select a map'} · {DIFFICULTIES[selDiff].name}
            {selMode !== 'none' ? ` · ${CHALLENGE_MODES[selMode].icon} ${CHALLENGE_MODES[selMode].name}` : ''}
            {' '}· {HERO_DEFS[meta.hero].icon} {HERO_DEFS[meta.hero].name}
          </button>

          {save && saveMap && (
            <section className="menu-card continue-card">
              <div className="menu-card-body">
                <h2>▶ Continue run</h2>
                <p>
                  {saveMap.name} · {DIFFICULTIES[save.difficulty].name}
                  {save.mode && save.mode !== 'none' && CHALLENGE_MODES[save.mode]
                    ? ` · ${CHALLENGE_MODES[save.mode].icon} ${CHALLENGE_MODES[save.mode].name}`
                    : ''}
                  {' '}· wave {save.wave}
                  {save.dailyDate ? ' · daily challenge' : ''} — 🪙 {save.gold} · ❤️ {save.lives}
                </p>
              </div>
              <button className="primary" onClick={onContinue}>Continue</button>
            </section>
          )}

          <section className={`menu-card daily-card${dailyDone ? ' done' : ''}`}>
            <div className="menu-card-body">
              <h2>📅 Daily challenge <small>{daily.date}</small></h2>
              <p>
                {MAPS[daily.mapId].name} · {DIFFICULTIES[daily.difficulty].name} · {dailyMod.icon} <strong>{dailyMod.name}</strong> — {dailyMod.desc}
              </p>
              <p className="daily-status">
                {dailyDone
                  ? `Completed${dailyMedal ? ` · ${MEDAL_ICON[dailyMedal]} medal earned` : ''} — come back tomorrow!`
                  : dailyAttempted
                    ? 'Attempt used — better luck tomorrow.'
                    : 'One attempt today. Victory earns bonus ⭐ shards.'}
              </p>
            </div>
            <button
              className="primary"
              disabled={dailyAttempted}
              onClick={() => onPlay(daily.mapId, daily.difficulty, daily, 'none')}
            >
              {dailyDone ? '✓ Done' : dailyAttempted ? 'Attempt used' : 'Play daily'}
            </button>
          </section>

          <div className="menu-utility-row">
            <button className="menu-utility-btn" onClick={onOpenEditor}>
              🗺️ Map editor
            </button>
            <button className="menu-utility-btn" onClick={onWatchBot}>
              🤖 Watch bot demo
            </button>
          </div>

          <h2 className="menu-section-title">Choose your map</h2>
          <div className="map-grid">
            {MAP_ORDER.map((id) => {
              const map = MAPS[id];
              // Per-map balance modifiers (shown in the star rating tooltip).
              const modParts: string[] = [];
              if (map.enemyHpMult && map.enemyHpMult !== 1) modParts.push(`enemy hp ×${map.enemyHpMult}`);
              if (map.enemySpeedMult && map.enemySpeedMult !== 1) modParts.push(`enemy speed ×${map.enemySpeedMult}`);
              if (map.startGoldBonus) modParts.push(`+${map.startGoldBonus} starting gold`);
              const modsNote = modParts.length > 0 ? ` — ${modParts.join(', ')}` : '';
              // Best freeplay scores per challenge mode (best across difficulties).
              const modeBests = CHALLENGE_MODE_ORDER
                .filter((m) => m !== 'none')
                .map((m) => ({
                  m,
                  best: Math.max(0, ...DIFFICULTY_ORDER.map((d) => meta.bestScores[scoreKey(id, d, m)] ?? 0)),
                }))
                .filter((x) => x.best > 0);
              return (
                <button
                  key={id}
                  className={`map-card${selMap === id ? ' selected' : ''}`}
                  onClick={() => setSelMap(id)}
                  aria-pressed={selMap === id}
                >
                  <MapPreview map={map} />
                  <span className="map-name">{map.name}</span>
                  <span className="map-stars" title={`Difficulty rating: ${map.stars} of 5 stars${modsNote}`} aria-label={`Difficulty ${map.stars} of 5`}>
                    {'★'.repeat(map.stars)}{'☆'.repeat(5 - map.stars)}
                  </span>
                  <span className="map-blurb">{map.blurb}</span>
                  <span className="map-medals" aria-label="Medals earned">
                    {DIFFICULTY_ORDER.map((d) => {
                      const medal = meta.medals[medalKey(id, d)];
                      const best = meta.bestScores[scoreKey(id, d)] ?? 0;
                      return (
                        <span key={d} className={`medal-slot${medal ? ` earned ${medal}` : ''}`} title={`${DIFFICULTIES[d].name}: ${medal ?? 'no medal'}${best > 0 ? ` · best score ${best}` : ''}`}>
                          {medal ? MEDAL_ICON[medal] : '·'} <small>{DIFFICULTIES[d].name}</small>
                          {best > 0 ? <small className="best-score">⭐ {best}</small> : null}
                        </span>
                      );
                    })}
                  </span>
                  {modeBests.length > 0 && (
                    <span className="map-mode-scores" aria-label="Best challenge-mode scores">
                      {modeBests.map(({ m, best }) => (
                        <small key={m} title={`${CHALLENGE_MODES[m].name} best score (any difficulty)`}>
                          {CHALLENGE_MODES[m].icon} ⭐ {best}
                        </small>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* --- Custom maps ------------------------------------------------ */}
          <h2 className="menu-section-title">
            🗺️ Custom maps <small>{customMaps.length}/{MAX_CUSTOM_MAPS} · created in the map editor</small>
          </h2>
          {customMaps.length === 0 ? (
            <p className="collection-empty">
              No custom maps yet — open the 🗺️ Map editor to draw your own path, or import one from a shared link.
            </p>
          ) : (
            <div className="map-grid">
              {customMaps.map((cm) => {
                const def = getMap(cm.id);
                if (!def) return null;
                return (
                  <div
                    key={cm.id}
                    className={`map-card custom${selMap === cm.id ? ' selected' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelMap(cm.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelMap(cm.id); }}
                    aria-pressed={selMap === cm.id}
                  >
                    <MapPreview map={def} />
                    <span className="map-name">{cm.name}</span>
                    <span className="map-stars" title="Custom map">🗺️ custom</span>
                    <span className="map-blurb">Your creation — {cm.pathGrid.length} waypoints.</span>
                    <span className="custom-map-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        className="custom-map-btn"
                        title="Copy share link"
                        onClick={() => onShareCustomMap(cm)}
                      >🔗</button>
                      <button
                        className="custom-map-btn danger"
                        title="Delete this map"
                        onClick={() => onDeleteCustomMap(cm.id)}
                      >🗑️</button>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <h2 className="menu-section-title">Difficulty</h2>
          <div className="diff-row" role="group" aria-label="Difficulty">
            {DIFFICULTY_ORDER.map((d) => {
              const def = DIFFICULTIES[d];
              return (
                <button
                  key={d}
                  className={`diff-pill ${d}${selDiff === d ? ' selected' : ''}`}
                  onClick={() => setSelDiff(d)}
                  aria-pressed={selDiff === d}
                  title={def.blurb}
                >
                  <strong>{def.name}</strong>
                  <small>{def.blurb}</small>
                  <span className="diff-shards">⭐ ×{def.shardMult} shards</span>
                </button>
              );
            })}
          </div>

          <h2 className="menu-section-title">Challenge mode <small>optional modifiers · bonus shards on victory</small></h2>
          <div className="mode-row" role="group" aria-label="Challenge mode">
            {CHALLENGE_MODE_ORDER.map((m) => {
              const def = CHALLENGE_MODES[m];
              return (
                <button
                  key={m}
                  className={`mode-pill ${m}${selMode === m ? ' selected' : ''}`}
                  onClick={() => setSelMode(m)}
                  aria-pressed={selMode === m}
                  title={def.desc}
                >
                  <strong>{def.icon} {def.name}</strong>
                  <small>{def.desc}</small>
                  {def.shardBonus > 0 ? <span className="mode-shards">⭐ +{def.shardBonus} on victory</span> : null}
                  {m === 'sandbox' ? <span className="mode-shards">no rewards</span> : null}
                </button>
              );
            })}
          </div>

          <h2 className="menu-section-title">Hero <small>joins every run · free to place · choice persists</small></h2>
          <div className="hero-select-row" role="group" aria-label="Hero select">
            {HERO_ORDER.map((id) => {
              const def = HERO_DEFS[id];
              return (
                <button
                  key={id}
                  className={`hero-pill${meta.hero === id ? ' selected' : ''}`}
                  onClick={() => onSelectHero(id)}
                  aria-pressed={meta.hero === id}
                  title={def.blurb}
                >
                  <span className="hero-pill-icon" aria-hidden="true">{def.icon}</span>
                  <span className="hero-pill-body">
                    <strong>{def.name}</strong>
                    <small>{def.blurb}</small>
                  </span>
                </button>
              );
            })}
          </div>

          <button
            className="primary play-btn"
            disabled={!selMapDef}
            onClick={() => onPlay(selMap, selDiff, null, selMode)}
          >
            ▶ Play — {selMapDef?.name ?? 'Select a map'} · {DIFFICULTIES[selDiff].name}
            {selMode !== 'none' ? ` · ${CHALLENGE_MODES[selMode].icon} ${CHALLENGE_MODES[selMode].name}` : ''}
            {' '}· {HERO_DEFS[meta.hero].icon} {HERO_DEFS[meta.hero].name}
          </button>

          <h2 className="menu-section-title">Knowledge <small>permanent upgrades · ⭐ {meta.shards} available</small></h2>
          <div className="knowledge-grid">
            {KNOWLEDGE_DEFS.map((def) => {
              const rank = meta.knowledge[def.id] ?? 0;
              const maxed = rank >= def.maxRank;
              const cost = maxed ? null : def.costs[rank];
              const affordable = cost !== null && meta.shards >= cost;
              return (
                <div key={def.id} className={`knowledge-card${maxed ? ' maxed' : ''}`}>
                  <span className="knowledge-icon" aria-hidden="true">{def.icon}</span>
                  <div className="knowledge-body">
                    <span className="knowledge-name">{def.name}</span>
                    <span className="knowledge-desc">{def.desc}</span>
                    <span className="knowledge-effect">{def.effect(rank)}</span>
                    <span className="knowledge-pips" aria-label={`Rank ${rank} of ${def.maxRank}`}>
                      {'●'.repeat(rank)}{'○'.repeat(def.maxRank - rank)}
                    </span>
                  </div>
                  <button
                    className="knowledge-buy"
                    disabled={maxed || !affordable}
                    onClick={() => onBuy(def.id)}
                    title={maxed ? 'Fully upgraded' : `Buy rank ${rank + 1}`}
                  >
                    {maxed ? 'MAX' : `⭐ ${cost ?? 0}`}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {/* --- Collection: lifetime stats ------------------------------------ */}
          <h2 className="menu-section-title">Lifetime stats</h2>
          <div className="stats-grid">
            <span className="stats-chip">⚔️ <strong>{ach.totalKills}</strong> kills</span>
            <span className="stats-chip">🏆 <strong>{meta.victories}</strong> victories</span>
            <span className="stats-chip">▶️ <strong>{meta.runs}</strong> runs</span>
            <span className="stats-chip">⏱️ <strong>{formatPlaytime(meta.playtimeSeconds)}</strong> played</span>
            <span className="stats-chip">📅 <strong>{ach.dailyDone}</strong> dailies</span>
            <span className="stats-chip">🔥 best combo <strong>×{ach.bestCombo}</strong></span>
            <span className="stats-chip">🦊 fox Lv <strong>{ach.heroMaxLevel}</strong></span>
            <span className="stats-chip">🦉 hoot Lv <strong>{ach.hootMaxLevel}</strong></span>
          </div>

          {/* --- Collection: daily quests -------------------------------------- */}
          <h2 className="menu-section-title">📜 Daily quests <small>{questDate} · three rotate in every day · progress spans the day's runs</small></h2>
          <div className="quest-list">
            {questDay.ids.map((id) => {
              const def = QUEST_DEFS[id];
              const raw = questDay.progress[id] ?? 0;
              const done = questDay.done[id] === true;
              const p = Math.min(raw, def.target);
              const progressText = def.metric === 'lowTowerWin'
                ? done ? '✓ won' : `win with ≤ ${def.target} towers`
                : `${Math.floor(p)} / ${def.target}`;
              return (
                <div key={id} className={`quest-card${done ? ' done' : ''}`}>
                  <span className="quest-icon" aria-hidden="true">{def.icon}</span>
                  <div className="quest-body">
                    <span className="quest-name">{def.name}{done ? ' ✓' : ''}</span>
                    <span className="quest-desc">{def.desc}</span>
                    <span className="quest-track" aria-hidden="true">
                      <i style={{ width: `${Math.round((p / def.target) * 100)}%` }} />
                    </span>
                  </div>
                  <span className="quest-side">
                    <span className="quest-progress">{progressText}</span>
                    <span className="quest-reward">{done ? '✓ paid' : `⭐ ${def.reward}`}</span>
                  </span>
                </div>
              );
            })}
          </div>

          {/* --- Collection: medals grid ---------------------------------------- */}
          <h2 className="menu-section-title">Medals <small>per map × difficulty</small></h2>
          <div className="medal-grid">
            {MAP_ORDER.map((m) => (
              <div key={m} className="medal-row">
                <span className="medal-map">{MAPS[m].name}</span>
                <span className="medal-row-slots">
                  {DIFFICULTY_ORDER.map((d) => {
                    const medal = meta.medals[medalKey(m, d)];
                    return (
                      <span
                        key={d}
                        className={`medal-slot${medal ? ` earned ${medal}` : ''}`}
                        title={`${MAPS[m].name} · ${DIFFICULTIES[d].name}: ${medal ?? 'no medal'}`}
                      >
                        {medal ? MEDAL_ICON[medal] : '·'} <small>{DIFFICULTIES[d].name}</small>
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}
          </div>

          {/* --- Collection: best scores ---------------------------------------- */}
          <h2 className="menu-section-title">Best scores <small>freeplay / endless personal bests</small></h2>
          {scoreEntries.length === 0 ? (
            <p className="collection-empty">No scores yet — win a run, then continue into freeplay.</p>
          ) : (
            <ul className="score-list">
              {scoreEntries.map((e) => (
                <li key={e.key}>
                  <span>{e.mapName} · {e.diffName}{e.modeName ? ` · ${e.modeName}` : ''}</span>
                  <strong>⭐ {e.score}</strong>
                </li>
              ))}
            </ul>
          )}

          {/* --- Collection: skins ---------------------------------------------- */}
          <h2 className="menu-section-title">🎨 Skins <small>cosmetic palette swaps · no gameplay effect</small></h2>
          <div className="skin-grid">
            {SKIN_ORDER.map((id) => {
              const def = SKIN_DEFS[id];
              const unlocked = isSkinUnlocked(skins, ach, id);
              const unlockAch = def.unlock.kind === 'achievement' ? def.unlock.achievement : null;
              const achName = unlockAch
                ? ACHIEVEMENT_DEFS.find((a) => a.id === unlockAch)?.name ?? 'achievement'
                : '';
              return (
                <div key={id} className={`skin-card skin-${id}${unlocked ? ' unlocked' : ''}`}>
                  <span className="skin-swatch" aria-hidden="true" />
                  <div className="skin-body">
                    <span className="skin-name">{def.icon} {def.name}</span>
                    <span className="skin-desc">{def.desc}</span>
                    <span className="skin-applies">{skinAppliesLabel(def.appliesTo)}</span>
                  </div>
                  {unlocked ? (
                    <span className="skin-state">✓</span>
                  ) : def.unlock.kind === 'shards' ? (
                    <button
                      className="skin-buy"
                      disabled={meta.shards < def.unlock.cost}
                      onClick={() => onBuySkin(id)}
                      title={`Unlock ${def.name} for ${def.unlock.cost} Star Shards`}
                    >
                      ⭐ {def.unlock.cost}
                    </button>
                  ) : (
                    <span className="skin-state locked" title={`Unlock via achievement: ${achName}`}>
                      🔒
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <h2 className="menu-section-title">Tower skins <small>tap a tower to cycle its unlocked skins</small></h2>
          <div className="skin-select-grid">
            {TOWER_ORDER.map((type) => {
              const cur = skins.towers[type] ?? 'classic';
              return (
                <button
                  key={type}
                  className={`skin-select skin-${cur}`}
                  onClick={() => onCycleTowerSkin(type)}
                  title={`${TOWER_DEFS[type].name}: ${SKIN_DEFS[cur].name} skin — tap to cycle`}
                >
                  <span className="skin-select-icon" aria-hidden="true">{TOWER_DEFS[type].icon}</span>
                  <span className="skin-select-name">{TOWER_DEFS[type].name}</span>
                  <span className="skin-select-cur">{SKIN_DEFS[cur].icon} {SKIN_DEFS[cur].name}</span>
                </button>
              );
            })}
          </div>

          <h2 className="menu-section-title">Hero skins <small>tap a hero to cycle</small></h2>
          <div className="skin-select-grid">
            {HERO_ORDER.map((hid) => {
              const cur = skins.heroes[hid] ?? 'classic';
              return (
                <button
                  key={hid}
                  className={`skin-select skin-${cur}`}
                  onClick={() => onCycleHeroSkin(hid)}
                  title={`${HERO_DEFS[hid].name}: ${SKIN_DEFS[cur].name} skin — tap to cycle`}
                >
                  <span className="skin-select-icon" aria-hidden="true">{HERO_DEFS[hid].icon}</span>
                  <span className="skin-select-name">{HERO_DEFS[hid].name}</span>
                  <span className="skin-select-cur">{SKIN_DEFS[cur].icon} {SKIN_DEFS[cur].name}</span>
                </button>
              );
            })}
          </div>

          {/* --- Collection: achievements ---------------------------------------- */}
          <h2 className="menu-section-title">Achievements <small>{ACHIEVEMENT_DEFS.filter((d) => ach.unlocked[d.id]).length} / {ACHIEVEMENT_DEFS.length}</small></h2>
          <ul className="achievement-list">
            {ACHIEVEMENT_DEFS.map((def) => {
              const unlocked = ach.unlocked[def.id];
              return (
                <li key={def.id} className={unlocked ? 'unlocked' : ''}>
                  <span className="ach-icon" aria-hidden="true">{def.icon}</span>
                  <span className="ach-body">
                    <strong>{def.name}</strong>
                    <small>{def.desc}</small>
                  </span>
                  <span className="ach-state">{unlocked ? '✓' : '○'}</span>
                </li>
              );
            })}
          </ul>
          <p className="ach-stats">
            Lifetime: ⚔️ {ach.totalKills} kills · 🔥 best combo ×{ach.bestCombo} · 🏆 {ach.victories} victories · 📅 {ach.dailyDone} dailies
          </p>
        </>
      )}

      <details className="help menu-help">
        <summary>How to play</summary>
        <p>
          Enemies follow the road from the portal to your castle. Build towers beside the road,
          earn gold per kill, and don't let your ❤️ reach zero. Survive 20 waves to win — bosses
          arrive every 5 waves, with 🚂 Iron Dreadnoughts from wave 10 and 🛩️ Skyforts from wave 15
          (both split into escorts when destroyed). 👻 Camo Shades need camo detection (snipers
          always; tesla/frost at Lv 3+; the 🦊 Ember Fox at Lv 5+ or a 🌙 Lullaby Bard nearby — the
          🦉 Professor Hoot sees camo from Lv 1), 🛡️ Lead Golems are immune to arrows (use cannons,
          tesla, frost, poison, meteor or hero bolts), and 🦇 Sky Bats fly straight to the castle —
          only arrow, sniper, tesla, frost and the hero can hit them. Tap a tower to upgrade to
          Lv 3, then pick one of two specializations at Lv 4. 🌻 Sunbloom Farms pay gold plus
          interest every wave; 🎵 Bard Sprites buff nearby towers with their song instead of
          attacking. Specials: ☄️ Meteor, ❄️ Freeze Wave, 💰 Gold Rush. Quick kills within 2 s
          build a 🔥 combo (×10/×25/×50 pay bonus gold). Call the next wave early (C) for bonus
          gold. Keys: 1–8 build, T targeting, H hero, R/V hero abilities, Q/W/E specials, Space
          start/pause, F speed (up to 4×), C call early, M mute, Esc cancel.
        </p>
        <p>
          Win runs to earn 🥉🥈🥇 medals per map + difficulty (gold = no leaks, silver = half lives
          left) and ⭐ Star Shards — spend them on permanent Knowledge upgrades and cosmetic
          skins. Three 📜 daily quests rotate in every day (Collection tab) and pay bonus shards.
          Progress autosaves every wave; use Continue to resume. After victory you can keep
          playing in freeplay (endless) for score. In-game: ⏩ auto-starts waves, new placements
          can be undone within 3 s for a full refund, and the pause menu holds sound/music/shake
          settings. Generative background music starts after your first tap — adjust it in the
          pause menu. Create your own maps in the 🗺️ Map editor (up to 5 saved), share them via
          link, or sit back and 🤖 Watch bot demo.
        </p>
      </details>

      <span className="version-stamp">v2.7-polish</span>
    </main>
  );
}
