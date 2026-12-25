import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHALLENGE_MODES, COMBO_WINDOW, DAILY_MODIFIERS, DIFFICULTIES, HEIGHT, HEAVY_ENEMIES, HERO_MAX_LEVEL, HERO_MOVE_COST,
  MAPS, MAX_LEVEL, PARAGON_DEFS, SPEC_DEFS, SPECIAL_DEFS, SPECIAL_ORDER, TARGET_MODE_LABEL, TILE,
  TOTAL_WAVES, TOWER_DEFS, TOWER_ORDER, WIDTH, ascendTower, bardBuffsFor, callEarlyBonus, callWaveEarly, canCallEarly,
  canSpecialize, castHeroAbility, castSpecial, canPlace, continueEndless, createGame, cycleTargeting, drainEvents,
  effectiveTowerStats, enemiesRemaining, farmYield, getMap, goldRushAmount, heavyName, heroDef, heroXpToNext, meteorDamage, modeAllowsTower, moveHero,
  paragonCheck, placeHero, placeTower, sellTower, sellValue, sandboxSpawn, specCost, specializeTower, startWave, step, towerAt, towerCost,
  undoPlacement, upgradeCost, upgradeTower, waveComposition,
  type ChallengeModeId, type DifficultyId, type EnemyType, type GameEvent, type GameState, type HeroId, type Phase,
  type SpecialId, type TowerType,
} from './game';
import { VisualFx, drawScene, setRenderQuality, type HoverCell } from './render';
import { sound } from './sound';
import { loadSettings, saveSettings, type Settings } from './settings';
import {
  ACHIEVEMENT_DEFS, MEDAL_ICON, QUEST_DEFS, applyRunResult, buyKnowledge, checkLiveAchievements, dailyChallenge,
  loadAchievements, loadMeta, markDailyAttempted, modifiersFromMeta, saveAchievements, saveMeta, scoreKey, todayKey,
  type AchievementState, type DailyChallenge, type KnowledgeId, type MedalTier, type MetaState, type RunResult,
} from './meta';
import {
  SKIN_DEFS, buySkin, cycleHeroSkin, cycleTowerSkin, isSkinUnlocked, loadSkins, saveSkins,
  type SkinId, type SkinsState,
} from './skins';
import { clearSave, loadRun, restoreRun, saveRun, type SavedRun } from './save';
import {
  clearMapHash, deleteCustomMap, importCustomMap, loadAndRegisterCustomMaps, loadCustomMaps,
  mapFromLocationHash, shareUrlForMap,
  type CustomMapData,
} from './customMaps';
import Menu from './Menu';
import Editor from './Editor';

interface Hud {
  gold: number; lives: number; wave: number; phase: Phase; endless: boolean;
  remaining: number; kills: number; message: string; specialCd: Record<SpecialId, number>;
  boss: { name: string; icon: string; hp: number; maxHp: number } | null;
  preview: Array<{ type: EnemyType; count: number }>;
  combo: number; comboFrac: number;
  canEarly: boolean; earlyBonus: number;
  score: number; mapName: string; diffName: string; mode: ChallengeModeId; daily: boolean;
  hero: { kind: HeroId; level: number; xp: number; xpNext: number; kills: number; cds: [number, number] } | null;
}
type Hover = HoverCell;

interface RunSummary {
  result: RunResult;
  medal: MedalTier | null;
  shards: number;
  unlocked: string[];
  endless: boolean;
}

const ENEMY_ICONS: Record<EnemyType, string> = {
  normal: '🔴', fast: '🟠', tank: '🟣', armored: '⚪', wraith: '💠',
  camo: '👻', lead: '🛡️', bat: '🦇', boss: '👑', skyfort: '🛩️', dreadnought: '🚂',
};

const HEAVY_ICONS: Record<string, string> = { boss: '👑', skyfort: '🛩️', dreadnought: '🚂' };

/** Enemy types spawnable from the Sandbox panel. */
const SANDBOX_ENEMIES: EnemyType[] = [
  'normal', 'fast', 'tank', 'armored', 'wraith', 'camo', 'lead', 'bat', 'boss', 'skyfort', 'dreadnought',
];

/** Keyboard shortcut reference rows for the ? help overlay. */
const SHORTCUTS: Array<[string, string]> = [
  ['1 – 8', 'Pick a tower to build'],
  ['Space', 'Start wave / pause'],
  ['F', 'Cycle game speed (1–4×)'],
  ['C', 'Call next wave early'],
  ['Q / W / E', 'Meteor / Freeze / Gold Rush'],
  ['T', 'Cycle targeting mode'],
  ['H', 'Place / reposition your hero'],
  ['R / V', 'Hero ability 1 / 2'],
  ['M', 'Mute sound'],
  ['?', 'Toggle this help overlay'],
  ['Esc', 'Cancel build / close overlays'],
];

const TUTORIAL_STEPS: Array<{ icon: string; text: string }> = [
  { icon: '👋', text: 'Welcome, commander! Pick a tower from the Build list, then tap a grassy cell beside the road.' },
  { icon: '🏹', text: 'Nice! Press ▶ Start wave (or Space) when you are ready.' },
  { icon: '⬆️', text: 'Tap your tower on the board, then hit ⬆ Upgrade to power it up.' },
  { icon: '🦸', text: 'Place your hero for free — it gains XP from kills near it.' },
  { icon: '☄️', text: 'Specials recharge over time — Meteor, Freeze and Gold Rush turn tough waves.' },
];

const CONTEXT_TIPS: Partial<Record<EnemyType, string>> = {
  camo: '👻 Camo Shades! Snipers always see them — Tesla/Frost at Lv 3+ can too.',
  lead: '🛡️ Lead Golems! Arrows CLANG off — use Cannons, Tesla, poison or the Meteor.',
  bat: '🦇 Sky Bats! They fly straight at the castle — Cannons and Alchemists cannot hit them.',
  dreadnought: '🚂 Iron Dreadnought! Heavy armor on the ground — it splits into lead + armored escorts.',
  skyfort: '🛩️ Skyfort inbound! A flying fortress that splits into bats + camo when destroyed.',
};

function snapshot(g: GameState): Hud {
  // Boss bar: the toughest heavy enemy alive (boss, Skyfort, Dreadnought).
  let heavy: GameState['enemies'][number] | null = null;
  for (const e of g.enemies) {
    if (!e.alive || !HEAVY_ENEMIES.has(e.type)) continue;
    if (!heavy || e.maxHp > heavy.maxHp) heavy = e;
  }
  let preview: Array<{ type: EnemyType; count: number }> = [];
  if (g.phase === 'ready') {
    const counts = new Map<EnemyType, number>();
    for (const t of waveComposition(g.wave, g.difficulty, g.daily)) counts.set(t, (counts.get(t) ?? 0) + 1);
    preview = [...counts.entries()].map(([type, count]) => ({ type, count }));
  }
  return {
    gold: g.gold, lives: g.lives, wave: g.wave, phase: g.phase, endless: g.endless,
    remaining: enemiesRemaining(g), kills: g.kills, message: g.message, specialCd: { ...g.specialCd },
    boss: heavy
      ? {
          name: heavyName(heavy.type, g.wave),
          icon: HEAVY_ICONS[heavy.type] ?? '👑',
          hp: Math.max(0, Math.ceil(heavy.hp)),
          maxHp: heavy.maxHp,
        }
      : null,
    preview,
    combo: g.combo,
    comboFrac: g.comboTimer / COMBO_WINDOW,
    canEarly: canCallEarly(g),
    earlyBonus: callEarlyBonus(g),
    score: g.score,
    mapName: (getMap(g.mapId) ?? MAPS.meadow).name,
    diffName: (DIFFICULTIES[g.difficulty] ?? DIFFICULTIES.normal).name,
    mode: g.mode,
    daily: g.daily !== null,
    hero: g.hero
      ? {
          kind: g.hero.kind,
          level: g.hero.level,
          xp: g.hero.xp,
          xpNext: heroXpToNext(g.hero.level),
          kills: g.hero.kills,
          cds: [g.hero.abilityCd[0], g.hero.abilityCd[1]],
        }
      : null,
  };
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
  if (type === 'farm') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="24" cy="30" r="14" fill="#65482c" stroke="#2c1e10" strokeWidth="2" />
        <ellipse cx="24" cy="31" rx="11" ry="8" fill="#3f7a36" stroke="#1e3d1a" strokeWidth="1.4" />
        <path d="M24 34 Q22 24 24 16" fill="none" stroke="#3f7a36" strokeWidth="3.4" strokeLinecap="round" />
        <ellipse cx="17" cy="27" rx="5" ry="2.6" fill="#4e9a42" transform="rotate(-24 17 27)" />
        <ellipse cx="31" cy="27" rx="5" ry="2.6" fill="#4e9a42" transform="rotate(24 31 27)" />
        <g>
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffd94a" stroke="#b57f1e" strokeWidth="1.1" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffd94a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(45 24 15)" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffe98a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(90 24 15)" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffd94a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(135 24 15)" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffe98a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(180 24 15)" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffd94a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(225 24 15)" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffe98a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(270 24 15)" />
          <ellipse cx="24" cy="7.5" rx="3.4" ry="5.4" fill="#ffd94a" stroke="#b57f1e" strokeWidth="1.1" transform="rotate(315 24 15)" />
        </g>
        <circle cx="24" cy="15" r="6" fill="#8a5a22" stroke="#4a2c0c" strokeWidth="1.4" />
        <circle cx="22" cy="13.5" r="1" fill="#e8c87a" />
        <circle cx="26" cy="14" r="1" fill="#e8c87a" />
        <circle cx="24" cy="17" r="1" fill="#e8c87a" />
        <circle cx="38" cy="36" r="5" fill="#ffd97a" stroke="#92600f" strokeWidth="1.4" />
        <text x="38" y="39" fontSize="7" fontWeight="800" textAnchor="middle" fill="#8a5f10">G</text>
      </svg>
    );
  }
  if (type === 'bard') {
    return (
      <svg viewBox="0 0 48 48" className="tower-svg" aria-hidden="true">
        <circle cx="24" cy="31" r="14" fill="#4a2c5e" stroke="#1c1233" strokeWidth="2" />
        <ellipse cx="15" cy="15" rx="4.6" ry="2.6" fill="#ffd9f5" opacity="0.85" transform="rotate(-30 15 15)" />
        <ellipse cx="33" cy="15" rx="4.6" ry="2.6" fill="#ffd9f5" opacity="0.85" transform="rotate(30 33 15)" />
        <circle cx="24" cy="19" r="9.5" fill="#ff9df0" stroke="#8a3ec9" strokeWidth="2" />
        <circle cx="20.5" cy="17.5" r="1.5" fill="#3a1a4e" />
        <circle cx="27.5" cy="17.5" r="1.5" fill="#3a1a4e" />
        <path d="M21 22.5 Q24 25 27 22.5" fill="none" stroke="#3a1a4e" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M35 33 L35 13 L44 10 L44 27" fill="none" stroke="#ffd97a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="32" cy="33" rx="3.6" ry="2.8" fill="#ffd97a" stroke="#8a5f10" strokeWidth="1.3" />
        <ellipse cx="41" cy="27" rx="3.6" ry="2.8" fill="#ffd97a" stroke="#8a5f10" strokeWidth="1.3" />
        <circle cx="12" cy="34" r="2" fill="#ff9df0" />
        <path d="M13.6 34 L13.6 28.5" stroke="#ff9df0" strokeWidth="1.6" strokeLinecap="round" />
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
  const [screen, setScreen] = useState<'menu' | 'game' | 'editor'>('menu');
  const [meta, setMeta] = useState<MetaState>(() => loadMeta());
  const [ach, setAch] = useState<AchievementState>(() => loadAchievements());
  const [skins, setSkins] = useState<SkinsState>(() => loadSkins(ach));
  // Custom maps must register before loadRun() validates a save's mapId —
  // otherwise a save on a custom map is rejected on cold load.
  const [customMaps, setCustomMaps] = useState<CustomMapData[]>(() => loadAndRegisterCustomMaps());
  const [save, setSave] = useState<SavedRun | null>(() => loadRun());
  // Map to auto-select in the menu after an editor save or a #map= hash import.
  const [focusMapId, setFocusMapId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: number; text: string }>>([]);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const daily = useMemo(() => dailyChallenge(todayKey()), []);

  const gameRef = useRef<GameState>(createGame());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<Hover>({ col: -1, row: -1, inside: false });
  const buildRef = useRef<TowerType | null>(null);
  const selectedRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const speedRef = useRef(1);
  const fxRef = useRef<VisualFx>(new VisualFx());
  const visualTimeRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const prevPhaseRef = useRef<Phase>('ready');
  const screenRef = useRef(screen);
  const metaRef = useRef(meta);
  const achRef = useRef(ach);
  const skinsRef = useRef(skins);
  const dailyDateRef = useRef<string | null>(null);
  const runConfigRef = useRef<{ mapId: string; difficulty: DifficultyId; daily: DailyChallenge | null; mode: ChallengeModeId }>({
    mapId: 'meadow', difficulty: 'normal', daily: null, mode: 'none',
  });
  const runRewardedRef = useRef(false);
  const lastSaveWaveRef = useRef(0);
  const toastIdRef = useRef(0);
  // Bot demo mode (attract mode): AI plays the game, any tap exits.
  const botModeRef = useRef(false);
  const [botMode, setBotMode] = useState(false);
  const botTimerRef = useRef(0);
  const botBuildOrderRef = useRef(0);
  const [hud, setHud] = useState<Hud>(() => snapshot(gameRef.current));
  const [build, setBuild] = useState<TowerType | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [banner, setBanner] = useState<{ wave: number; boss: boolean; key: number; milestone?: boolean; paragon?: string } | null>(null);
  const [meteorArmed, setMeteorArmed] = useState(false);
  const meteorRef = useRef(false);
  const armMeteor = useCallback((on: boolean) => { meteorRef.current = on; setMeteorArmed(on); }, []);
  const [heroMode, setHeroMode] = useState<'place' | 'move' | null>(null);
  const heroModeRef = useRef<'place' | 'move' | null>(null);
  const armHero = useCallback((mode: 'place' | 'move' | null) => {
    heroModeRef.current = mode;
    setHeroMode(mode);
    if (mode) {
      buildRef.current = null; setBuild(null);
      meteorRef.current = false; setMeteorArmed(false);
      selectedRef.current = null; setSelectedId(null);
    }
    sound.play('click');
  }, []);
  const shakeRef = useRef({ t: 0, dur: 0, mag: 0 });
  const hitStopRef = useRef(0);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [showFloaters, setShowFloaters] = useState(() => {
    try { return localStorage.getItem('tower-floaters') !== '0'; } catch { return true; }
  });
  const floatersRef = useRef(showFloaters);
  // Wave 4 QoL settings (persisted).
  const [autoStart, setAutoStart] = useState(() => {
    try { return localStorage.getItem('tower-autostart') === '1'; } catch { return false; }
  });
  const autoStartRef = useRef(autoStart);
  const autoTimerRef = useRef(1.8);
  const [shakeOn, setShakeOn] = useState(() => {
    try { return localStorage.getItem('tower-shake') !== '0'; } catch { return true; }
  });
  const shakeEnabledRef = useRef(shakeOn);
  const [musicMuted, setMusicMuted] = useState(() => sound.isMusicMuted());
  const [musicVol, setMusicVol] = useState(() => Math.round(sound.getMusicVolume() * 100));
  const fireworkTimerRef = useRef(2);
  // Wave 5 accessibility & display settings (persisted under tower-settings-v1).
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; saveSettings(settings); }, [settings]);
  const toggleSetting = useCallback((key: keyof Settings) => {
    setSettings((s) => ({ ...s, [key]: !s[key] }));
    sound.play('click');
  }, []);
  // Adaptive quality + FPS readout (pause menu).
  const qualityRef = useRef(1);
  const fpsRef = useRef(60);
  const perfTimerRef = useRef(0);
  const [perfInfo, setPerfInfo] = useState({ fps: 60, quality: 1 });
  // Keyboard shortcuts help overlay (? key).
  const [showHelp, setShowHelp] = useState(false);
  // Undo last placement (3 s full-refund window).
  const [undoInfo, setUndoInfo] = useState<{ id: number; until: number } | null>(null);
  const undoRef = useRef<{ id: number; until: number } | null>(null);
  // Sell confirmation (specialized towers only).
  const [sellArmId, setSellArmId] = useState<number | null>(null);
  // First-run tutorial coach marks (persisted).
  const [tutStep, setTutStep] = useState(() => {
    try {
      const v = localStorage.getItem('tower-tutorial');
      if (v === null) return 1;
      if (v === 'done') return 0;
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? Math.max(0, Math.min(TUTORIAL_STEPS.length, n)) : 0;
    } catch {
      return 1;
    }
  });
  // Contextual tips already shown (persisted).
  const seenTipsRef = useRef<Set<string> | null>(null);
  if (seenTipsRef.current === null) {
    try {
      const raw = localStorage.getItem('tower-tips');
      seenTipsRef.current = new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      seenTipsRef.current = new Set();
    }
  }

  // Keep refs in sync with state (the RAF loop reads refs, not closures).
  useEffect(() => { screenRef.current = screen; }, [screen]);
  useEffect(() => { metaRef.current = meta; saveMeta(meta); }, [meta]);
  useEffect(() => { achRef.current = ach; saveAchievements(ach); }, [ach]);
  useEffect(() => { skinsRef.current = skins; saveSkins(skins); }, [skins]);

  const pushToast = useCallback((text: string) => {
    const id = ++toastIdRef.current;
    setToasts((t) => [...t.slice(-3), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  const toggleMute = useCallback(() => {
    const m = sound.toggleMuted();
    setMuted(m);
    if (!m) sound.play('click');
  }, []);
  const toggleFloaters = useCallback(() => {
    setShowFloaters((v) => {
      const next = !v;
      floatersRef.current = next;
      try { localStorage.setItem('tower-floaters', next ? '1' : '0'); } catch { /* session-only */ }
      return next;
    });
    sound.play('click');
  }, []);

  // Map drained game events to sound, screen shake and hit-stop. Uses refs
  // only, so this callback is stable across renders.
  const handleGameEvent = useCallback((ev: GameEvent) => {
    const addShake = (mag: number, dur: number) => {
      if (reducedMotionRef.current || !shakeEnabledRef.current) return;
      const s = shakeRef.current;
      s.mag = Math.max(s.mag, mag);
      s.t = Math.max(s.t, dur);
      s.dur = Math.max(s.dur, dur);
    };
    switch (ev.kind) {
      case 'shoot': sound.play('shoot', { tower: ev.tower }); break;
      case 'kill': sound.play('pop'); break;
      case 'bossKill':
        sound.play('bossDown');
        addShake(13, 0.6);
        hitStopRef.current = reducedMotionRef.current ? 0.12 : 0.3;
        break;
      case 'leak':
        sound.play('alarm');
        addShake(6, 0.35);
        fxRef.current.leakAt(ev.x, ev.y);
        break;
      case 'place': sound.play('place'); break;
      case 'upgrade': sound.play('upgrade'); break;
      case 'specialize': sound.play('upgrade'); break;
      case 'sell': sound.play('sell'); break;
      case 'waveStart': sound.play(ev.boss ? 'bossWarning' : 'waveHorn'); break;
      case 'waveClear': sound.play('coin'); break;
      case 'meteor': sound.play('meteor'); addShake(11, 0.5); break;
      case 'freeze': sound.play('freeze'); break;
      case 'goldrush': sound.play('goldrush'); break;
      case 'victory':
        sound.play('victory');
        fxRef.current.confetti(90);
        fxRef.current.firework(WIDTH * 0.3, HEIGHT * 0.32);
        fxRef.current.firework(WIDTH * 0.72, HEIGHT * 0.24);
        break;
      case 'defeat': sound.play('defeat'); addShake(9, 0.6); break;
      case 'combo': sound.play('combo', { combo: ev.combo }); break;
      case 'callEarly': sound.play('coin'); break;
      case 'farmPay':
        sound.play('farmPay');
        fxRef.current.coinFly(ev.x, ev.y - 18, 6);
        fxRef.current.shock(ev.x, ev.y, 40, '#ffd97a', 3, 0.5);
        break;
      case 'clang': sound.play('clang'); break;
      case 'heroLevel': {
        const hc = gameRef.current.hero ? heroDef(gameRef.current.hero.kind).color : '#ffb35e';
        sound.play('heroLevel');
        fxRef.current.burst(ev.x, ev.y - 10, hc, 18, 90, 'spark', 3, 0.7);
        fxRef.current.shock(ev.x, ev.y, 46, '#ffd97a', 3, 0.55);
        break;
      }
      case 'heroAbility':
        if (ev.ability === 'dash') {
          sound.play('heroDash');
          fxRef.current.shock(ev.x, ev.y, 2.3 * TILE, '#ff9a5e', 5, 0.6);
        } else if (ev.ability === 'nova') {
          sound.play('heroNova');
          addShake(10, 0.45);
          fxRef.current.shock(ev.x, ev.y, 3.4 * TILE, '#ffd97a', 6, 0.8);
        } else if (ev.ability === 'dilation') {
          sound.play('freeze');
          fxRef.current.shock(WIDTH / 2, HEIGHT / 2, WIDTH * 0.75, '#cdb0ff', 6, 0.9);
        } else {
          // swarm: five meteors — one big shake covers the volley.
          sound.play('meteor');
          addShake(9, 0.5);
        }
        break;
      case 'paragon': {
        // Ascension ceremony: dedicated fanfare, banner, flash (render-gated by
        // the reduce-flashes setting) and a firework over the tower.
        sound.play('paragon');
        addShake(8, 0.4);
        hitStopRef.current = reducedMotionRef.current ? 0 : 0.18;
        fxRef.current.burst(ev.x, ev.y, '#ffd97a', 30, 120, 'spark', 3, 0.8);
        fxRef.current.shock(ev.x, ev.y, 60, '#ffd97a', 4, 0.6);
        fxRef.current.shock(ev.x, ev.y, 110, '#fff3d6', 2.5, 0.9);
        fxRef.current.firework(ev.x, Math.max(40, ev.y - 60));
        fxRef.current.confetti(40);
        const def = PARAGON_DEFS[ev.tower];
        setBanner({ wave: 0, boss: false, key: Date.now(), paragon: `${def.icon} ${def.name}` });
        break;
      }
      case 'milestone': {
        sound.play('coin');
        if (gameRef.current.mode !== 'sandbox') {
          const bonus = 2;
          const m = { ...metaRef.current, shards: metaRef.current.shards + bonus };
          metaRef.current = m;
          setMeta(m);
          pushToast(`🏁 Wave ${ev.wave} milestone! ⭐ +${bonus} Star Shards`);
        } else {
          pushToast(`🏁 Wave ${ev.wave} milestone!`);
        }
        setBanner({ wave: ev.wave, boss: false, key: Date.now(), milestone: true });
        break;
      }
    }
  }, [pushToast]);

  const sync = useCallback(() => setHud(snapshot(gameRef.current)), []);
  const chooseBuild = useCallback((type: TowerType | null) => {
    buildRef.current = type; setBuild(type);
    heroModeRef.current = null; setHeroMode(null);
    if (type) { meteorRef.current = false; setMeteorArmed(false); }
    if (type) { selectedRef.current = null; setSelectedId(null); }
    sound.play('click');
  }, []);
  const selectTower = useCallback((id: number | null) => {
    selectedRef.current = id; setSelectedId(id);
    heroModeRef.current = null; setHeroMode(null);
    if (id !== null) { buildRef.current = null; setBuild(null); }
    sound.play('click');
  }, []);
  const togglePause = useCallback(() => {
    pausedRef.current = !pausedRef.current; setPaused(pausedRef.current);
    sound.play('click');
  }, []);
  const cycleSpeed = useCallback(() => {
    const next = speedRef.current >= 4 ? 1 : speedRef.current + 1;
    speedRef.current = next; setSpeed(next);
    sound.play('click');
  }, []);
  const toggleAutoStart = useCallback(() => {
    setAutoStart((v) => {
      const next = !v;
      autoStartRef.current = next;
      try { localStorage.setItem('tower-autostart', next ? '1' : '0'); } catch { /* session-only */ }
      return next;
    });
    sound.play('click');
  }, []);
  const toggleShake = useCallback(() => {
    setShakeOn((v) => {
      const next = !v;
      shakeEnabledRef.current = next;
      try { localStorage.setItem('tower-shake', next ? '1' : '0'); } catch { /* session-only */ }
      return next;
    });
    sound.play('click');
  }, []);
  const toggleMusicMute = useCallback(() => {
    const m = sound.toggleMusicMuted();
    setMusicMuted(m);
    sound.play('click');
  }, []);
  const changeMusicVol = useCallback((v: number) => {
    setMusicVol(v);
    sound.setMusicVolume(v / 100);
  }, []);
  const advanceTutorial = useCallback((next: number) => {
    setTutStep((s) => {
      if (s <= 0 || s !== next - 1) return s;
      const v = next > TUTORIAL_STEPS.length ? 0 : next;
      try { localStorage.setItem('tower-tutorial', v === 0 ? 'done' : String(v)); } catch { /* session-only */ }
      return v;
    });
  }, []);
  const skipTutorial = useCallback(() => {
    setTutStep(0);
    try { localStorage.setItem('tower-tutorial', 'done'); } catch { /* session-only */ }
    sound.play('click');
  }, []);
  const doStartWave = useCallback(() => {
    if (startWave(gameRef.current)) {
      advanceTutorial(3);
      sync();
    }
  }, [advanceTutorial, sync]);
  const doCastSpecial = useCallback((id: SpecialId, x = 0, y = 0) => {
    if (castSpecial(gameRef.current, id, x, y)) {
      advanceTutorial(TUTORIAL_STEPS.length + 1);
      sync();
    }
  }, [advanceTutorial, sync]);
  const doUndo = useCallback(() => {
    const g = gameRef.current;
    const info = undoRef.current;
    undoRef.current = null;
    setUndoInfo(null);
    if (!info || Date.now() > info.until) return;
    const t = g.towers.find((tw) => tw.id === info.id);
    if (t && undoPlacement(g, t)) {
      selectTower(null);
      sync();
    }
  }, [selectTower, sync]);

  /** Reset per-run UI refs and swap in a fresh (or restored) game state. */
  const enterGame = useCallback((g: GameState) => {
    gameRef.current = g;
    fxRef.current = new VisualFx();
    setBanner(null);
    setRunSummary(null);
    prevPhaseRef.current = 'ready';
    chooseBuild(null); selectTower(null); armMeteor(false); armHero(null);
    pausedRef.current = false; setPaused(false);
    speedRef.current = 1; setSpeed(1);
    shakeRef.current = { t: 0, dur: 0, mag: 0 };
    hitStopRef.current = 0;
    lastSaveWaveRef.current = 0;
    runRewardedRef.current = false;
    autoTimerRef.current = 1.8;
    fireworkTimerRef.current = 2;
    undoRef.current = null;
    setUndoInfo(null);
    setSellArmId(null);
    setScreen('game');
    sound.startMusic(g.mapId);
    sync();
  }, [chooseBuild, selectTower, armMeteor, armHero, sync]);

  const startRun = useCallback((mapId: string, difficulty: DifficultyId, dailyCh: DailyChallenge | null, mode: ChallengeModeId = 'none') => {
    const modifiers = modifiersFromMeta(metaRef.current);
    const dailyMod = dailyCh ? DAILY_MODIFIERS[dailyCh.modifierId] : null;
    const g = createGame(mapId, difficulty, { modifiers, daily: dailyMod, mode, heroId: metaRef.current.hero });
    dailyDateRef.current = dailyCh ? dailyCh.date : null;
    runConfigRef.current = { mapId, difficulty, daily: dailyCh, mode };
    if (dailyCh) {
      const m = markDailyAttempted(metaRef.current, dailyCh.date);
      metaRef.current = m;
      setMeta(m);
    }
    clearSave();
    setSave(null);
    setFocusMapId(null);
    enterGame(g);
    sound.play('click');
  }, [enterGame]);

  const continueRun = useCallback(() => {
    const s = loadRun();
    if (!s) { setSave(null); return; }
    const g = restoreRun(s);
    if (!g) { clearSave(); setSave(null); return; }
    // A daily save from a previous day resumes as a standard run — daily
    // rewards are same-day only, so the stale date (and its modifier) is dropped.
    const dailyDate = s.dailyDate && s.dailyDate === todayKey() ? s.dailyDate : null;
    if (s.dailyDate && !dailyDate) g.daily = null;
    dailyDateRef.current = dailyDate;
    runConfigRef.current = {
      mapId: s.mapId,
      difficulty: s.difficulty,
      daily: dailyDate ? dailyChallenge(dailyDate) : null,
      mode: s.mode ?? 'none',
    };
    setFocusMapId(null);
    enterGame(g);
    // Freeplay saves after a victory were already rewarded — don't pay twice.
    runRewardedRef.current = s.rewarded === true;
    sound.play('click');
  }, [enterGame]);

  const goMenu = useCallback(() => {
    botModeRef.current = false;
    setBotMode(false);
    setSave(loadRun());
    setFocusMapId(null);
    setScreen('menu');
    sound.stopMusic();
    sound.play('click');
  }, []);

  const retryRun = useCallback(() => {
    const cfg = runConfigRef.current;
    startRun(cfg.mapId, cfg.difficulty, null, cfg.mode);
  }, [startRun]);

  const handleBuy = useCallback((id: KnowledgeId) => {
    const next = buyKnowledge(metaRef.current, id);
    if (next !== metaRef.current) {
      metaRef.current = next;
      setMeta(next);
      sound.play('upgrade');
    }
  }, []);

  const handleSelectHero = useCallback((id: HeroId) => {
    if (metaRef.current.hero === id) return;
    const m = { ...metaRef.current, hero: id };
    metaRef.current = m;
    setMeta(m);
    sound.play('click');
  }, []);

  const handleBuySkin = useCallback((id: SkinId) => {
    const def = SKIN_DEFS[id];
    if (!def || def.unlock.kind !== 'shards') return;
    if (isSkinUnlocked(skinsRef.current, achRef.current, id)) return;
    if (metaRef.current.shards < def.unlock.cost) return;
    const m = { ...metaRef.current, shards: metaRef.current.shards - def.unlock.cost };
    metaRef.current = m;
    setMeta(m);
    const s = buySkin(skinsRef.current, id);
    skinsRef.current = s;
    setSkins(s);
    sound.play('upgrade');
  }, []);

  const handleCycleTowerSkin = useCallback((type: TowerType) => {
    const s = cycleTowerSkin(skinsRef.current, achRef.current, type);
    if (s !== skinsRef.current) {
      skinsRef.current = s;
      setSkins(s);
      sound.play('click');
    }
  }, []);

  const handleCycleHeroSkin = useCallback((hero: HeroId) => {
    const s = cycleHeroSkin(skinsRef.current, achRef.current, hero);
    if (s !== skinsRef.current) {
      skinsRef.current = s;
      setSkins(s);
      sound.play('click');
    }
  }, []);

  // --- Custom maps ------------------------------------------------------------
  const refreshCustomMaps = useCallback(() => {
    setCustomMaps(loadCustomMaps());
  }, []);

  const handleDeleteCustomMap = useCallback((id: string) => {
    if (deleteCustomMap(id)) {
      refreshCustomMaps();
      pushToast('🗑️ Custom map deleted.');
      sound.play('sell');
    }
  }, [refreshCustomMaps, pushToast]);

  const handleShareCustomMap = useCallback(async (data: CustomMapData) => {
    const url = shareUrlForMap(data);
    const text = `Check out my Tower map "${data.name}"!`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Tower custom map', text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      pushToast('🔗 Share link copied!');
      sound.play('coin');
    } catch {
      window.prompt('Copy this share link:', url);
    }
  }, [pushToast]);

  const handleEditorSaved = useCallback((data: CustomMapData) => {
    refreshCustomMaps();
    // Auto-select the fresh map in the menu so it is playable immediately.
    setFocusMapId(data.id);
    setScreen('menu');
  }, [refreshCustomMaps]);

  // --- Bot demo mode (attract mode) -------------------------------------------
  const startBotDemo = useCallback(() => {
    const modifiers = modifiersFromMeta(metaRef.current);
    const g = createGame('meadow', 'normal', { modifiers, heroId: metaRef.current.hero });
    botModeRef.current = true;
    setBotMode(true);
    botTimerRef.current = 0;
    botBuildOrderRef.current = 0;
    runConfigRef.current = { mapId: 'meadow', difficulty: 'normal', daily: null, mode: 'none' };
    dailyDateRef.current = null;
    clearSave();
    setSave(null);
    setFocusMapId(null);
    enterGame(g);
    // Demo runs don't earn rewards — mark as already rewarded.
    runRewardedRef.current = true;
    sound.play('click');
  }, [enterGame]);

  const stopBotDemo = useCallback(() => {
    if (!botModeRef.current) return;
    botModeRef.current = false;
    setBotMode(false);
    goMenu();
  }, [goMenu]);

  /**
   * Bot tick — called from the RAF loop while bot mode is active. Makes a
   * decision every ~0.4s of real time: place/upgrade towers near the path,
   * start waves, cast specials when lots of enemies are on screen.
   */
  const botTick = useCallback((dtReal: number) => {
    const g = gameRef.current;
    if (g.phase === 'over' || g.phase === 'won') {
      // Demo ended — restart after a short pause.
      botTimerRef.current += dtReal;
      if (botTimerRef.current > 3) {
        botTimerRef.current = 0;
        startBotDemo();
      }
      return;
    }
    botTimerRef.current += dtReal;
    if (botTimerRef.current < 0.4) return;
    botTimerRef.current = 0;

    // Cast freeze when many enemies are on screen.
    if (g.enemies.length >= 8 && g.specialCd.freeze <= 0) {
      castSpecial(g, 'freeze');
      return;
    }
    // Cast meteor on the leading cluster when available.
    if (g.enemies.length >= 5 && g.specialCd.meteor <= 0) {
      const lead = g.enemies.reduce((a, b) => (a.travelled > b.travelled ? a : b), g.enemies[0]);
      if (lead) { castSpecial(g, 'meteor', lead.x, lead.y); return; }
    }

    if (g.phase === 'ready') {
      // Build/upgrade phase. Simple priority: upgrade existing towers first,
      // then place new ones near the path.
      const upgradable = g.towers
        .filter((t) => t.level < 3 && upgradeCost(g, t) !== null && g.gold >= (upgradeCost(g, t) ?? Infinity))
        .sort((a, b) => a.level - b.level);
      if (upgradable.length > 0 && g.gold > 200) {
        upgradeTower(g, upgradable[0]);
        sync();
        return;
      }
      // Place a new tower: find a free cell adjacent to the path.
      const buildOrder: TowerType[] = ['arrow', 'arrow', 'cannon', 'frost', 'tesla', 'arrow', 'sniper', 'cannon', 'farm', 'tesla'];
      const type = buildOrder[botBuildOrderRef.current % buildOrder.length];
      const cost = towerCost(g, type);
      if (g.gold >= cost && modeAllowsTower(g, type)) {
        // Find the best free cell: adjacent to a path cell, not occupied.
        let bestCell: { col: number; row: number } | null = null;
        let bestScore = -1;
        for (let r = 0; r < 10; r++) {
          for (let c = 0; c < 16; c++) {
            if (!canPlace(g, c, r)) continue;
            // Score: number of path cells within range (covering more road = better).
            let score = 0;
            for (let dr = -3; dr <= 3; dr++) {
              for (let dc = -3; dc <= 3; dc++) {
                if (g.pathCells.has(`${c + dc},${r + dr}`)) score++;
              }
            }
            if (score > bestScore) { bestScore = score; bestCell = { col: c, row: r }; }
          }
        }
        if (bestCell && bestScore > 0) {
          if (placeTower(g, type, bestCell.col, bestCell.row)) {
            botBuildOrderRef.current += 1;
            sync();
            return;
          }
        }
      }
      // Place hero if not yet placed.
      if (!g.hero) {
        for (let r = 0; r < 10; r++) {
          for (let c = 0; c < 16; c++) {
            if (canPlace(g, c, r) && g.pathCells.has(`${c + 1},${r}`)) {
              if (placeHero(g, c, r)) { sync(); return; }
            }
          }
        }
      }
      // Start the next wave.
      if (g.towers.length > 0) {
        startWave(g);
        sync();
      }
    }
  }, [startBotDemo, sync]);

  // --- Share run result ---------------------------------------------------------
  const shareResult = useCallback(async () => {
    const summary = runSummary;
    if (!summary) return;
    const r = summary.result;
    const mapName = (getMap(r.mapId) ?? MAPS.meadow).name;
    const diffName = (DIFFICULTIES[r.difficulty] ?? DIFFICULTIES.normal).name;
    const outcome = r.victory
      ? `🏆 Victory on ${mapName} (${diffName})! All ${TOTAL_WAVES} waves repelled.`
      : summary.endless
        ? `💀 Freeplay ended at wave ${r.wave} on ${mapName} (${diffName}) — score ⭐ ${r.score}.`
        : `💀 Defeated on ${mapName} (${diffName}) at wave ${r.wave}.`;
    const stats = `⚔️ ${r.kills} kills · 💀 ${r.leaked} leaked · 🔥 combo ×${r.bestCombo} · ⭐ ${r.score} score`;
    const url = window.location.origin + window.location.pathname;
    const text = `${outcome}\n${stats}\n\nCan you beat it? ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Tower — run result', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      pushToast('📋 Result copied to clipboard!');
      sound.play('coin');
    } catch {
      window.prompt('Copy your result:', text);
    }
  }, [runSummary, pushToast]);

  // --- URL hash import (#map=base64) --------------------------------------------
  useEffect(() => {
    const imported = mapFromLocationHash();
    if (!imported) return;
    const result = importCustomMap(imported);
    if (result.ok) {
      refreshCustomMaps();
      setFocusMapId(result.data.id);
      pushToast(`🗺️ Imported map "${result.data.name}"!`);
    } else {
      pushToast(`⚠️ ${result.error}`);
    }
    clearMapHash();
  }, [refreshCustomMaps, pushToast]);

  // --- Main loop (only while the game screen is mounted) ----------------------
  useEffect(() => {
    if (screen !== 'game') return;
    const canvas = canvasRef.current!, wrap = wrapRef.current!, ctx = canvas.getContext('2d')!;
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
      const rawDt = (now - last) / 1000;
      const dtReal = Math.min(rawDt, 0.05); last = now;
      // FPS EMA + adaptive quality, evaluated every ~2.5 s: drop particle /
      // shadow quality on slow frames, restore it when there is headroom.
      if (rawDt > 0 && rawDt < 0.5) fpsRef.current = fpsRef.current * 0.92 + (1 / rawDt) * 0.08;
      perfTimerRef.current += dtReal;
      if (perfTimerRef.current >= 2.5) {
        perfTimerRef.current = 0;
        const fps = fpsRef.current;
        let q = qualityRef.current;
        if (fps < 32 && q > 0.25) q = q === 1 ? 0.5 : 0.25;
        else if (fps > 55 && q < 1) q = q === 0.25 ? 0.5 : 1;
        if (q !== qualityRef.current) {
          qualityRef.current = q;
          setRenderQuality(q);
        }
        setPerfInfo({ fps: Math.round(fps), quality: q });
      }
      const g = gameRef.current;
      const phaseBefore = g.phase;
      // Drain logic events -> sound / shake / hit-stop. Done even while
      // paused so UI-action events (place, upgrade, ...) still fire.
      for (const ev of drainEvents(g)) handleGameEvent(ev);
      if (!pausedRef.current) {
        let rate = speedRef.current;
        if (hitStopRef.current > 0) {
          hitStopRef.current = Math.max(0, hitStopRef.current - dtReal);
          rate *= 0.25; // brief slow-mo
        }
        let remaining = dtReal * rate;
        while (remaining > 0) { const dt = Math.min(remaining, 1 / 30); step(g, dt); remaining -= dt; }
        visualTimeRef.current += dtReal;
        fxRef.current.update(g, dtReal * rate);
      }

      // Bot demo mode: AI plays the game. Any tap exits (handled in handleTap).
      if (botModeRef.current && !pausedRef.current) {
        botTick(dtReal);
      }

      // Autosave: at every wave start and every wave clear (never in Sandbox
      // or bot demo mode — demo runs must not clobber the player's save).
      if (g.mode !== 'sandbox' && !botModeRef.current) {
        if (g.phase === 'wave' && g.wave !== lastSaveWaveRef.current) {
          lastSaveWaveRef.current = g.wave;
          saveRun(g, dailyDateRef.current, runRewardedRef.current);
        } else if (g.phase === 'ready' && phaseBefore === 'wave') {
          saveRun(g, dailyDateRef.current, runRewardedRef.current);
        }
      }

      // Music intensity follows the action (boss/blimp waves push it to 1).
      let heavyAlive = false;
      for (const e of g.enemies) {
        if (e.alive && HEAVY_ENEMIES.has(e.type)) { heavyAlive = true; break; }
      }
      sound.setMusicIntensity(g.phase === 'wave' ? (heavyAlive ? 1 : 0.45) : 0.18);

      // Auto-start the next wave after a short breather (needs at least one tower).
      if (autoStartRef.current && !pausedRef.current && g.phase === 'ready' && g.towers.length > 0) {
        autoTimerRef.current -= dtReal;
        if (autoTimerRef.current <= 0) {
          autoTimerRef.current = 1.8;
          if (startWave(g)) {
            advanceTutorial(3);
            sync();
          }
        }
      } else if (g.phase !== 'ready') {
        autoTimerRef.current = 1.8;
      }

      // Victory fireworks while the win overlay is up.
      if (g.phase === 'won' && !reducedMotionRef.current && !pausedRef.current) {
        fireworkTimerRef.current -= dtReal;
        if (fireworkTimerRef.current <= 0) {
          fireworkTimerRef.current = 1.1 + Math.random() * 1.2;
          fxRef.current.firework(70 + Math.random() * (WIDTH - 140), 50 + Math.random() * HEIGHT * 0.45);
        }
      }

      // End of run: award meta once, clear the save, show the summary.
      // Bot demo runs never earn rewards or save scores.
      if ((g.phase === 'won' || g.phase === 'over') && phaseBefore !== 'won' && phaseBefore !== 'over') {
        clearSave();
        if (botModeRef.current) {
          // Demo run ended — botTick will restart it after a short pause.
          setRunSummary(null);
        } else {
        const result: RunResult = {
          mapId: g.mapId,
          difficulty: g.difficulty,
          mode: g.mode,
          victory: g.phase === 'won',
          wave: g.wave,
          lives: g.lives,
          startLives: g.startLives,
          leaked: g.leaked,
          kills: g.kills,
          bestCombo: g.bestCombo,
          goldEarned: g.goldEarned,
          timePlayed: g.time,
          score: g.score,
          heroLevel: g.hero?.level ?? 0,
          heroKind: g.hero?.kind ?? null,
          farms: g.towers.filter((t) => t.type === 'farm').length,
          towersBuilt: g.towersBuilt,
          camoKills: g.camoKills,
          farmGold: g.farmGold,
          bossKills: g.bossKills,
          date: todayKey(),
          dailyDate: dailyDateRef.current,
        };
        if (!runRewardedRef.current) {
          runRewardedRef.current = true;
          if (g.mode === 'sandbox') {
            // Sandbox runs earn no meta rewards.
            setRunSummary({ result, medal: null, shards: 0, unlocked: [], endless: g.endless });
          } else {
            const reward = applyRunResult(metaRef.current, achRef.current, result);
            metaRef.current = reward.meta;
            achRef.current = reward.ach;
            setMeta(reward.meta);
            setAch(reward.ach);
            if (reward.shards > 0) pushToast(`⭐ +${reward.shards} Star Shards`);
            for (const id of reward.unlocked) {
              const def = ACHIEVEMENT_DEFS.find((d) => d.id === id);
              if (def) pushToast(`🏅 ${def.name} — ${def.desc}`);
            }
            for (const qid of reward.questsCompleted) {
              const q = QUEST_DEFS[qid];
              pushToast(`📜 Quest complete: ${q.icon} ${q.name} — ⭐ +${q.reward}`);
            }
            setRunSummary({ result, medal: reward.medal, shards: reward.shards, unlocked: reward.unlocked, endless: g.endless });
          }
        } else {
          // Endless (freeplay) defeat after rewards were already granted.
          // Still record the final score as a personal best (never in Sandbox).
          if (g.mode !== 'sandbox') {
            const sKey = scoreKey(result.mapId, result.difficulty, result.mode);
            if (result.score > (metaRef.current.bestScores[sKey] ?? 0)) {
              const m = { ...metaRef.current, bestScores: { ...metaRef.current.bestScores, [sKey]: result.score } };
              metaRef.current = m;
              setMeta(m);
            }
          }
          setRunSummary({ result, medal: null, shards: 0, unlocked: [], endless: true });
        }
        }
      }

      const scale = canvas.width / WIDTH;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      // Screen shake: decaying random offset + slight zoom so no edges show.
      const shake = shakeRef.current;
      if (shake.t > 0) {
        shake.t = Math.max(0, shake.t - dtReal);
        const k = shake.dur > 0 ? shake.t / shake.dur : 0;
        const amp = shake.mag * k * k;
        ctx.translate(WIDTH / 2 + (Math.random() * 2 - 1) * amp, HEIGHT / 2 + (Math.random() * 2 - 1) * amp);
        ctx.scale(1.04, 1.04);
        ctx.translate(-WIDTH / 2, -HEIGHT / 2);
        if (shake.t === 0) shake.mag = 0;
      }
      drawScene(ctx, g, {
        hover: hoverRef.current,
        build: buildRef.current,
        meteorArmed: meteorRef.current,
        selected: g.towers.find((t) => t.id === selectedRef.current),
        selectedHero: g.hero && g.hero.id === selectedRef.current ? g.hero : null,
        heroMode: heroModeRef.current,
        skinForTower: (type) => skinsRef.current.towers[type] ?? 'classic',
        skinForHero: (kind) => skinsRef.current.heroes[kind] ?? 'classic',
        fx: fxRef.current,
        time: visualTimeRef.current,
        reducedMotion: reducedMotionRef.current,
        showFloaters: floatersRef.current,
        colorblind: settingsRef.current.colorblindIcons,
        reduceFlashes: settingsRef.current.reduceFlashes,
      });
      hudTimer += dtReal;
      if (hudTimer > 0.12) { hudTimer = 0; sync(); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); motionQuery.removeEventListener('change', onMotion); };
  }, [screen, sync, handleGameEvent, pushToast, advanceTutorial, botTick]);

  // Mid-run achievement checks (combo, hero level, farms, lifetime kills).
  // Sandbox and bot demo runs earn nothing — not even achievements.
  useEffect(() => {
    if (screen !== 'game') return;
    if (botModeRef.current) return;
    const g = gameRef.current;
    if (g.mode === 'sandbox') return;
    const { ach: next, unlocked } = checkLiveAchievements(achRef.current, {
      bestCombo: g.bestCombo,
      heroLevel: g.hero?.level ?? 0,
      heroKind: g.hero?.kind ?? null,
      farms: g.towers.filter((t) => t.type === 'farm').length,
      totalKills: achRef.current.totalKills + g.kills,
    });
    if (unlocked.length > 0) {
      achRef.current = next;
      setAch(next);
      for (const id of unlocked) {
        const def = ACHIEVEMENT_DEFS.find((d) => d.id === id);
        if (def) pushToast(`🏅 ${def.name} — ${def.desc}`);
      }
    }
  }, [hud, screen, pushToast]);

  const cellFromEvent = (e: React.PointerEvent): Hover => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const col = Math.floor((((e.clientX - rect.left) / rect.width) * WIDTH) / TILE);
    const row = Math.floor((((e.clientY - rect.top) / rect.height) * HEIGHT) / TILE);
    return { col, row, inside: col >= 0 && col < WIDTH / TILE && row >= 0 && row < HEIGHT / TILE };
  };

  const handleTap = (cell: Hover) => {
    const g = gameRef.current;
    // Bot demo mode: any tap exits back to the menu.
    if (botModeRef.current) {
      stopBotDemo();
      return;
    }
    if (!cell.inside || g.phase === 'over' || g.phase === 'won') return;
    if (meteorRef.current) {
      doCastSpecial('meteor', cell.col * TILE + TILE / 2, cell.row * TILE + TILE / 2);
      armMeteor(false);
      sync();
      return;
    }
    if (heroModeRef.current) {
      const mode = heroModeRef.current;
      const ok = mode === 'place' ? placeHero(g, cell.col, cell.row) : moveHero(g, cell.col, cell.row);
      if (ok) {
        armHero(null);
        if (mode === 'place') advanceTutorial(5);
        if (g.hero) selectTower(g.hero.id);
      } else if (mode === 'move' && g.hero && g.hero.col === cell.col && g.hero.row === cell.row) {
        g.message = `${heroDef(g.hero.kind).name} is already on that cell.`;
      } else {
        const hd = heroDef(g.hero?.kind ?? g.heroId);
        g.message =
          mode === 'place'
            ? `${hd.name} needs a free cell off the path.`
            : `Repositioning needs a free cell, ${HERO_MOVE_COST} gold, and a moment between waves.`;
      }
      sync();
      return;
    }
    if (buildRef.current) {
      const type = buildRef.current;
      if (!modeAllowsTower(g, type)) {
        g.message = '🚫 Purist mode: Sunbloom Farms and Bard Sprites are banned — pure defense only.';
        sync();
        return;
      }
      const placed = placeTower(g, type, cell.col, cell.row);
      if (placed) {
        // Undo window: full refund within 3 s.
        const until = Date.now() + 3000;
        undoRef.current = { id: placed.id, until };
        setUndoInfo({ id: placed.id, until });
        window.setTimeout(() => {
          if (undoRef.current?.id === placed.id) {
            undoRef.current = null;
            setUndoInfo(null);
          }
        }, 3100);
        advanceTutorial(2);
        if (g.gold < towerCost(g, type)) chooseBuild(null);
      } else {
        const existing = towerAt(g, cell.col, cell.row);
        if (existing) selectTower(existing.id);
        else g.message = g.pathCells.has(`${cell.col},${cell.row}`) ? "Can't build on the path." : 'Not enough gold.';
      }
    } else {
      const existing = towerAt(g, cell.col, cell.row);
      const heroHere = g.hero && g.hero.col === cell.col && g.hero.row === cell.row ? g.hero : null;
      selectTower(existing ? existing.id : heroHere ? heroHere.id : null);
    }
    sync();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screenRef.current !== 'game') return;
      // Bot demo mode: any key exits back to the menu.
      if (botModeRef.current) {
        stopBotDemo();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (gameRef.current.phase === 'ready') doStartWave(); else togglePause();
      } else if (e.key === 'Escape') {
        setShowHelp(false);
        chooseBuild(null); selectTower(null); armMeteor(false); armHero(null);
      } else if (e.key === '?') {
        setShowHelp((v) => !v);
      } else if (['1', '2', '3', '4', '5', '6', '7', '8'].includes(e.key)) {
        const type = TOWER_ORDER[Number(e.key) - 1];
        if (gameRef.current.gold >= towerCost(gameRef.current, type) && modeAllowsTower(gameRef.current, type)) chooseBuild(type);
      } else if (e.key.toLowerCase() === 'f') cycleSpeed();
      else if (e.key.toLowerCase() === 'q') {
        if (gameRef.current.specialCd.meteor <= 0) { chooseBuild(null); armMeteor(!meteorRef.current); }
      } else if (e.key.toLowerCase() === 'w') { doCastSpecial('freeze'); }
      else if (e.key.toLowerCase() === 'e') { doCastSpecial('goldrush'); }
      else if (e.key.toLowerCase() === 'c') { callWaveEarly(gameRef.current); sync(); }
      else if (e.key.toLowerCase() === 'm') toggleMute();
      else if (e.key.toLowerCase() === 't') {
        const g = gameRef.current;
        const sel = g.towers.find((t) => t.id === selectedRef.current);
        if (sel && sel.type !== 'farm') { cycleTargeting(sel); sync(); }
      } else if (e.key.toLowerCase() === 'h') {
        const g = gameRef.current;
        if (!g.hero) armHero(heroModeRef.current === 'place' ? null : 'place');
        else if (g.phase === 'ready') armHero(heroModeRef.current === 'move' ? null : 'move');
      } else if (e.key.toLowerCase() === 'r' || e.key.toLowerCase() === 'v') {
        const g = gameRef.current;
        const hd = heroDef(g.hero?.kind ?? g.heroId);
        castHeroAbility(g, hd.abilities[e.key.toLowerCase() === 'r' ? 0 : 1].id);
        sync();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chooseBuild, selectTower, sync, togglePause, cycleSpeed, armMeteor, armHero, toggleMute, doStartWave, doCastSpecial, stopBotDemo]);

  useEffect(() => {
    if (botModeRef.current) { prevPhaseRef.current = hud.phase; return; }
    if (hud.phase === 'wave' && prevPhaseRef.current !== 'wave') {
      setBanner({ wave: hud.wave, boss: hud.wave % 5 === 0, key: Date.now() });
      // Contextual tips the first time camo/lead/bat/blimps appear (persisted).
      const g = gameRef.current;
      const comp = waveComposition(hud.wave, g.difficulty, g.daily);
      const seen = seenTipsRef.current;
      if (seen) {
        let changed = false;
        for (const t of Object.keys(CONTEXT_TIPS) as EnemyType[]) {
          if (!comp.includes(t) || seen.has(t)) continue;
          seen.add(t);
          changed = true;
          pushToast(CONTEXT_TIPS[t]!);
        }
        if (changed) {
          try { localStorage.setItem('tower-tips', JSON.stringify([...seen])); } catch { /* session-only */ }
        }
      }
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase, hud.wave, pushToast]);
  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 2100);
    return () => window.clearTimeout(id);
  }, [banner]);

  // --- Menu screen ------------------------------------------------------------
  if (screen === 'menu') {
    return (
      <>
        <Menu
          meta={meta}
          ach={ach}
          skins={skins}
          save={save}
          daily={daily}
          customMaps={customMaps}
          onPlay={startRun}
          onContinue={continueRun}
          onBuy={handleBuy}
          onSelectHero={handleSelectHero}
          onBuySkin={handleBuySkin}
          onCycleTowerSkin={handleCycleTowerSkin}
          onCycleHeroSkin={handleCycleHeroSkin}
          onOpenEditor={() => { setFocusMapId(null); setScreen('editor'); sound.play('click'); }}
          onWatchBot={startBotDemo}
          onDeleteCustomMap={handleDeleteCustomMap}
          onShareCustomMap={handleShareCustomMap}
          focusMapId={focusMapId}
        />
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}
        </div>
      </>
    );
  }

  // --- Editor screen ----------------------------------------------------------
  if (screen === 'editor') {
    return (
      <>
        <Editor
          onBack={() => { setScreen('menu'); sound.play('click'); }}
          onSaved={handleEditorSaved}
          pushToast={pushToast}
        />
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}
        </div>
      </>
    );
  }

  // --- Game screen ------------------------------------------------------------
  const g = gameRef.current;
  const heroHud = hud.hero;
  const runHeroDef = heroDef(heroHud?.kind ?? g.heroId);
  const selected = g.towers.find((t) => t.id === selectedId);
  const selectedStats = selected ? effectiveTowerStats(g, selected) : null;
  const selectedFarm = selected && selected.type === 'farm' ? farmYield(g, selected) : null;
  const selectedBuffs =
    selected && selected.type !== 'bard' && selected.type !== 'farm' ? bardBuffsFor(g, selected) : null;
  const selectedBard = selected && selected.type === 'bard'
    ? (() => {
        const st = effectiveTowerStats(g, selected);
        const lvl = Math.min(selected.level, 3) - 1;
        const buffed = g.towers.filter(
          (t) =>
            t.id !== selected.id && t.type !== 'bard' && t.type !== 'farm' &&
            Math.hypot(t.x - selected.x, t.y - selected.y) <= st.range,
        ).length;
        return { range: st.range, rate: [15, 22, 30][lvl], rangeBonus: [0, 6, 12][lvl], buffed };
      })()
    : null;
  const upCost = selected ? upgradeCost(g, selected) : null;
  const paragonInfo =
    selected && !selected.paragon && selected.level >= MAX_LEVEL && selected.spec
      ? { check: paragonCheck(g, selected), def: PARAGON_DEFS[selected.type] }
      : null;
  const gameDone = hud.phase === 'over' || hud.phase === 'won';
  const summary = runSummary;

  return (
    <main className={`layout${settings.largeHud ? ' large-hud' : ''}${settings.leftHanded ? ' left-handed' : ''}`}>
      <header className="topbar">
        <div className="title-block">
          <h1><span className="title-castle" aria-hidden="true">🏰</span> Tower</h1>
          <p className="subtitle">
            {hud.mapName} · {hud.diffName}
            {hud.mode !== 'none' ? ` · ${CHALLENGE_MODES[hud.mode].icon} ${CHALLENGE_MODES[hud.mode].name}` : ''}
            {hud.endless ? ' · Freeplay ∞' : ''}
          </p>
        </div>
        <div className="stats" aria-label="Game status">
          <span className="stat gold"><span className="stat-icon" aria-hidden="true">🪙</span><span className="stat-body"><small>Gold</small><strong>{hud.gold}</strong></span></span>
          <span className="stat lives"><span className="stat-icon" aria-hidden="true">❤️</span><span className="stat-body"><small>Lives</small><strong>{hud.lives}</strong></span></span>
          <span className="stat wave"><span className="stat-icon" aria-hidden="true">🌊</span><span className="stat-body"><small>Wave</small><strong>{hud.wave}{hud.endless ? ' ∞' : ` / ${TOTAL_WAVES}`}</strong></span></span>
          <span className="stat foes"><span className="stat-icon" aria-hidden="true">👾</span><span className="stat-body"><small>Enemies</small><strong>{hud.remaining}</strong></span></span>
          <span className="stat score"><span className="stat-icon" aria-hidden="true">⭐</span><span className="stat-body"><small>Score</small><strong>{hud.score}</strong></span></span>
          {hud.mode !== 'none' && (
            <span className={`stat mode ${hud.mode}`} title={CHALLENGE_MODES[hud.mode].desc}>
              <span className="stat-icon" aria-hidden="true">{CHALLENGE_MODES[hud.mode].icon}</span>
              <span className="stat-body"><small>Mode</small><strong>{CHALLENGE_MODES[hud.mode].name}</strong></span>
            </span>
          )}
          {hud.daily && (
            <span className="stat daily" title="Daily challenge run — one attempt per day">
              <span className="stat-icon" aria-hidden="true">📅</span>
              <span className="stat-body"><small>Daily</small><strong>Challenge</strong></span>
            </span>
          )}
          {hud.combo >= 2 && (
            <span className="stat combo" role="status" aria-label={`Kill combo times ${hud.combo}`}>
              <span className="stat-icon" aria-hidden="true">🔥</span>
              <span className="stat-body"><small>Combo</small><strong>×{hud.combo}</strong></span>
              <span className="combo-decay" aria-hidden="true"><i style={{ width: `${Math.round(hud.comboFrac * 100)}%` }} /></span>
            </span>
          )}
        </div>
        <div className="topbar-actions">
          <button className="icon-btn" onClick={goMenu} aria-label="Back to menu" title="Menu (progress autosaves)">☰</button>
          <button className="icon-btn help-btn" onClick={() => setShowHelp((v) => !v)} aria-label="Keyboard shortcuts help"
            title="Keyboard shortcuts (?)" aria-pressed={showHelp}>?</button>
          <button className="icon-btn" onClick={toggleMute} aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute (M)' : 'Mute (M)'}>{muted ? '🔇' : '🔊'}</button>
          <button className={`icon-btn numbers-btn${showFloaters ? '' : ' off'}`} onClick={toggleFloaters}
            aria-label={showFloaters ? 'Hide damage numbers' : 'Show damage numbers'}
            title="Toggle damage numbers" aria-pressed={showFloaters}>🔢</button>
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
          {botMode && (
            <div className="bot-demo-badge" role="status" onClick={stopBotDemo}>
              🤖 Bot demo — tap anywhere to exit
            </div>
          )}
          {hud.boss && !gameDone && (
            <div className="boss-bar" role="status" aria-label={`Boss: ${hud.boss.name}`}>
              <div className="boss-bar-top">
                <span className="boss-bar-name">{hud.boss.icon} {hud.boss.name}</span>
                <span className="boss-bar-hp">{hud.boss.hp} / {hud.boss.maxHp}</span>
              </div>
              <div className="boss-bar-track">
                <div className="boss-bar-fill" style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%` }} />
              </div>
            </div>
          )}
          {banner && !gameDone && (
            <div className={`wave-banner${banner.boss ? ' boss' : ''}${banner.milestone ? ' milestone' : ''}${banner.paragon ? ' paragon' : ''}`} key={banner.key} aria-hidden="true">
              <span className="wave-banner-kicker">
                {banner.paragon ? '✨ Ascension ceremony' : banner.milestone ? '🏁 Freeplay milestone' : banner.boss ? '⚠ Something big approaches' : 'The horde advances'}
              </span>
              <span className="wave-banner-title">
                {banner.paragon ? banner.paragon : banner.milestone ? `Wave ${banner.wave} cleared!` : `Wave ${banner.wave}${banner.boss ? ' — Boss!' : ''}`}
              </span>
            </div>
          )}
          {banner?.paragon && !gameDone && !settings.reduceFlashes && (
            <div className="ascension-flash" key={`flash-${banner.key}`} aria-hidden="true" />
          )}
          {summary && (
            <div className={`overlay ${summary.result.victory ? 'won' : 'lost'}`}>
              <h2>{summary.result.victory ? '🏆 Victory!' : summary.endless ? '💀 Freeplay over' : '💀 The castle has fallen'}</h2>
              <p>
                {summary.result.victory
                  ? `${hud.mapName} · ${hud.diffName} — all ${TOTAL_WAVES} waves repelled.`
                  : summary.endless
                    ? `Freeplay ended at wave ${summary.result.wave} — final score ⭐ ${summary.result.score}.`
                    : `You survived to wave ${summary.result.wave} on ${hud.mapName} · ${hud.diffName}.`}
              </p>
              {summary.medal && (
                <p className="overlay-medal">{MEDAL_ICON[summary.medal]} {summary.medal} medal earned{summary.shards > 0 ? ` · ⭐ +${summary.shards} shards` : ''}</p>
              )}
              {!summary.medal && summary.shards > 0 && (
                <p className="overlay-medal">⭐ +{summary.shards} Star Shards earned</p>
              )}
              <div className="overlay-stats">
                <span>⚔️ {summary.result.kills} kills</span>
                <span>💀 {summary.result.leaked} leaked</span>
                <span>🪙 {summary.result.goldEarned} gold earned</span>
                <span>🔥 best combo ×{summary.result.bestCombo}</span>
                <span>⏱️ {formatTime(summary.result.timePlayed)}</span>
                <span>⭐ {summary.result.score} score</span>
              </div>
              <div className="overlay-buttons">
                {summary.result.victory && !summary.endless && (
                  <button className="primary" onClick={() => { continueEndless(gameRef.current); setRunSummary(null); sound.play('click'); sync(); }}>
                    Continue freeplay ∞
                  </button>
                )}
                <button className="share-btn" onClick={shareResult}>📤 Share result</button>
                <button className={summary.result.victory && !summary.endless ? '' : 'primary'} onClick={retryRun}>Retry</button>
                <button onClick={goMenu}>Menu</button>
              </div>
            </div>
          )}
          {paused && !gameDone && !summary && (
            <div className="overlay pause-overlay">
              <h2>⏸ Paused</h2>
              <div className="overlay-buttons">
                <button className="primary" onClick={togglePause}>▶ Resume</button>
                <button onClick={retryRun}>↺ Restart</button>
                <button onClick={goMenu}>☰ Menu</button>
              </div>
              <div className="settings-grid">
                <button onClick={toggleMute}>{muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
                <button onClick={toggleFloaters}>{showFloaters ? '🔢 Numbers on' : '🔢 Numbers off'}</button>
                <button onClick={toggleShake}>{shakeOn ? '📳 Shake on' : '📳 Shake off'}</button>
                <button onClick={toggleMusicMute}>{musicMuted ? '🎵 Music off' : '🎵 Music on'}</button>
                <button onClick={() => toggleSetting('colorblindIcons')} aria-pressed={settings.colorblindIcons}>
                  {settings.colorblindIcons ? '🔷 Enemy shapes on' : '🔷 Enemy shapes off'}
                </button>
                <button onClick={() => toggleSetting('reduceFlashes')} aria-pressed={settings.reduceFlashes}>
                  {settings.reduceFlashes ? '⚡ Flashes reduced' : '⚡ Flashes normal'}
                </button>
                <button onClick={() => toggleSetting('largeHud')} aria-pressed={settings.largeHud}>
                  {settings.largeHud ? '🔠 HUD text large' : '🔠 HUD text normal'}
                </button>
                <button onClick={() => toggleSetting('leftHanded')} aria-pressed={settings.leftHanded}>
                  {settings.leftHanded ? '✋ Left-handed layout' : '✋ Right-handed layout'}
                </button>
              </div>
              <p className="fps-line">
                📈 {perfInfo.fps} FPS · render quality{' '}
                {perfInfo.quality === 1 ? 'high' : perfInfo.quality === 0.5 ? 'medium' : 'low'} (auto-adjusts)
              </p>
              <label className="settings-row">
                🎚️ Music volume
                <input
                  type="range" min={0} max={100} value={musicVol}
                  onChange={(e) => changeMusicVol(Number(e.target.value))}
                  aria-label="Music volume"
                />
              </label>
              <label className="settings-row">
                ⏩ Auto-start waves
                <input type="checkbox" checked={autoStart} onChange={toggleAutoStart} aria-label="Auto-start waves" />
              </label>
            </div>
          )}
          {showHelp && !gameDone && (
            <div className="overlay help-overlay" role="dialog" aria-label="Keyboard shortcuts">
              <h2>⌨️ Keyboard shortcuts</h2>
              <div className="shortcut-grid">
                {SHORTCUTS.map(([key, label]) => (
                  <div key={key} className="shortcut-row">
                    <kbd>{key}</kbd>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <div className="overlay-buttons">
                <button className="primary" onClick={() => setShowHelp(false)}>Close</button>
              </div>
            </div>
          )}
        </section>
        <aside className="panel">
          <div className="controls">
            <button className="primary grow" disabled={hud.phase !== 'ready'}
              onClick={doStartWave}>
              {hud.phase === 'wave' ? `Wave ${hud.wave}…` : hud.phase === 'ready' ? `▶ Start wave ${hud.wave}` : '—'}
            </button>
            <button onClick={togglePause} aria-label={paused ? 'Resume' : 'Pause'}>{paused ? '▶' : '⏸'}</button>
            <button onClick={cycleSpeed} aria-label="Game speed">{speed}×</button>
            <button className={`auto-btn${autoStart ? ' on' : ''}`} onClick={toggleAutoStart}
              aria-pressed={autoStart} title="Auto-start waves (after a short breather)">⏩</button>
            <button onClick={retryRun} aria-label="Restart run">↺</button>
          </div>
          {undoInfo && (
            <button className="undo-btn" onClick={doUndo}>
              ↩ Undo placement · full refund ({Math.max(0, Math.ceil((undoInfo.until - Date.now()) / 1000))}s)
            </button>
          )}
          {hud.phase === 'wave' && hud.canEarly && (
            <button className="call-early" onClick={() => { callWaveEarly(gameRef.current); sync(); }}>
              ⚡ Call wave {hud.wave + 1} early · +{hud.earlyBonus} 🪙 <kbd>C</kbd>
            </button>
          )}
          {hud.phase === 'ready' && hud.preview.length > 0 && (
            <div className="wave-preview" aria-label={`Wave ${hud.wave} composition`}>
              <span className="wave-preview-label">Wave {hud.wave}:</span>
              {hud.preview.map((p) => (
                <span key={p.type} className={`preview-chip ${p.type}`} title={p.type}>
                  <span aria-hidden="true">{ENEMY_ICONS[p.type]}</span> ×{p.count}
                </span>
              ))}
            </div>
          )}
          <p className="message" role="status"><span className="message-icon" aria-hidden="true">✦</span> {paused && !gameDone ? 'Paused. ' : ''}{hud.message}</p>
          <h2 className="panel-h specials-h">Specials</h2>
          <div className="specials">
            {SPECIAL_ORDER.map((id) => {
              const def = SPECIAL_DEFS[id];
              const cd = hud.specialCd[id];
              const ready = cd <= 0 && !gameDone;
              const frac = Math.max(0, Math.min(1, cd / (def.cooldown * g.modifiers.specialCdMult)));
              const detail = id === 'meteor' ? `${meteorDamage(g)} dmg` : id === 'freeze' ? '3 s freeze' : `+${goldRushAmount(g)} 🪙`;
              return (
                <button key={id} className={`special ${id}${id === 'meteor' && meteorArmed ? ' armed' : ''}${ready ? ' ready' : ''}`}
                  disabled={!ready}
                  title={`${def.desc} (${Math.round(def.cooldown * g.modifiers.specialCdMult)} s cooldown)`}
                  onClick={() => {
                    if (id === 'meteor') { chooseBuild(null); armMeteor(!meteorArmed); }
                    else { doCastSpecial(id); }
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
          {g.mode === 'sandbox' && (
            <>
              <h2>🧪 Sandbox</h2>
              <p className="hint">Infinite gold & lives. Spawn test enemies instantly — no rewards are earned.</p>
              <div className="sandbox-grid">
                {SANDBOX_ENEMIES.map((t) => (
                  <button key={t} onClick={() => { sandboxSpawn(gameRef.current, t); sync(); }} title={`Spawn a ${t}`}>
                    <span aria-hidden="true">{ENEMY_ICONS[t]}</span> {t}
                  </button>
                ))}
              </div>
            </>
          )}
          <h2 className="panel-h hero-h">Hero</h2>
          {!heroHud ? (
            <button className="hero-place" disabled={gameDone}
              onClick={() => armHero(heroMode === 'place' ? null : 'place')}>
              {runHeroDef.icon} Place {runHeroDef.name} — free <kbd>H</kbd>
            </button>
          ) : (
            <div className="hero-panel">
              <div className="hero-head">
                <span className="hero-name">{runHeroDef.icon} {runHeroDef.name}</span>
                <span className="hero-level">Lv {heroHud.level}/{HERO_MAX_LEVEL}</span>
                <span className="hero-kills">⚔️ {heroHud.kills}</span>
              </div>
              <div className="hero-xp-track" role="progressbar" aria-label={`Hero XP ${heroHud.xp} of ${heroHud.xpNext}`}
                aria-valuenow={heroHud.xp} aria-valuemax={heroHud.xpNext}>
                <div className="hero-xp-fill" style={{ width: `${Math.min(100, (heroHud.xp / heroHud.xpNext) * 100)}%` }} />
              </div>
              <div className="hero-abilities">
                {runHeroDef.abilities.map((a, i) => {
                  const unlocked = heroHud.level >= a.unlockLevel;
                  const cd = heroHud.cds[i];
                  const ready = unlocked && cd <= 0 && !gameDone;
                  return (
                    <button
                      key={a.id}
                      className={`hero-ability ${a.id}${ready ? ' ready' : ''}`}
                      disabled={!unlocked || cd > 0 || gameDone}
                      title={unlocked ? a.desc : `Unlocks at Lv ${a.unlockLevel}`}
                      onClick={() => { castHeroAbility(gameRef.current, a.id); sync(); }}>
                      <span className="hero-ability-icon" aria-hidden="true">{a.icon}</span>
                      <span className="hero-ability-name">{a.name}</span>
                      <span className="hero-ability-detail">
                        {!unlocked ? `Unlocks Lv ${a.unlockLevel}` : cd > 0 ? `${Math.ceil(cd)} s` : `Ready · ${i === 0 ? 'R' : 'V'}`}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button className="hero-move"
                disabled={hud.phase !== 'ready' || hud.gold < HERO_MOVE_COST || gameDone}
                title={`Move ${runHeroDef.name} between waves (H)`}
                onClick={() => armHero(heroMode === 'move' ? null : 'move')}>
                📍 Reposition · 🪙 {HERO_MOVE_COST} <kbd>H</kbd>
              </button>
            </div>
          )}
          {heroMode && (
            <p className="hint">
              {runHeroDef.icon} Tap a free cell to {heroMode === 'place' ? 'place' : 'reposition'} {runHeroDef.name}.{' '}
              <button className="link" onClick={() => armHero(null)}>Cancel</button>
            </p>
          )}
          <h2 className="panel-h build-h">Build</h2>
          <div className="tower-cards">
            {TOWER_ORDER.map((type, i) => {
              const def = TOWER_DEFS[type];
              const cost = towerCost(g, type);
              const banned = !modeAllowsTower(g, type);
              const skin = skins.towers[type] ?? 'classic';
              return (
                <button key={type} className={`tower-card ${type} skin-${skin}${build === type ? ' active' : ''}`}
                  disabled={hud.gold < cost || gameDone || banned}
                  onClick={() => chooseBuild(build === type ? null : type)}
                  title={banned ? '🚫 Banned in Purist mode' : `${def.blurb}${skin !== 'classic' ? ` · ${SKIN_DEFS[skin].icon} ${SKIN_DEFS[skin].name} skin` : ''}`}>
                  <span className="tower-icon"><TowerIcon type={type} /></span>
                  <span className="tower-name">{def.name} <kbd>{i + 1}</kbd></span>
                  <span className="tower-cost">🪙 {cost}</span>
                  {skin !== 'classic' ? (
                    <span className="tower-skin-badge" aria-hidden="true">{SKIN_DEFS[skin].icon}</span>
                  ) : null}
                  <span className="tower-blurb">{def.blurb}</span>
                  <span className="tower-stats">
                    <span>DMG <strong>{def.damage}</strong></span>
                    <span>RNG <strong>{def.range.toFixed(1)}</strong></span>
                    <span>{type === 'farm' ? <>YIELD <strong>+{def.income ?? 0}/wave</strong></> : type === 'bard' ? <>AURA <strong>+rate/range</strong></> : type === 'frost' ? <>SLOW <strong>48%</strong></> : type === 'cannon' ? <>SPLASH <strong>{def.splash.toFixed(1)}</strong></> : type === 'tesla' ? <>CHAIN <strong>+{def.chain}</strong></> : type === 'sniper' ? <>CRIT <strong>{Math.round(def.critChance * 100)}%</strong></> : type === 'alchemist' ? <>POISON <strong>{def.poisonDps}/s</strong></> : <>RATE <strong>{def.fireRate.toFixed(1)}/s</strong></>}</span>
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
              <h2 className="selected-title"><TowerIcon type={selected.type} /> {selected.paragon ? `${PARAGON_DEFS[selected.type].icon} ${PARAGON_DEFS[selected.type].name}` : TOWER_DEFS[selected.type].name}
                {selected.spec ? <span className="spec-name">{SPEC_DEFS[selected.type].find((d) => d.id === selected.spec)?.icon} {SPEC_DEFS[selected.type].find((d) => d.id === selected.spec)?.name}</span> : null}
                <span className="level-stars" aria-label={`Level ${selected.level}`}>{'★'.repeat(selected.level)}{'☆'.repeat(MAX_LEVEL - selected.level)}</span>
                {selected.paragon ? <span className="paragon-badge">PARAGON</span> : selected.level >= MAX_LEVEL ? <span className="max-badge">MAX</span> : null}</h2>
              {selectedFarm ? (
                <ul>
                  <li>Pays <strong>+{selectedFarm.total}</strong> gold at wave end ({selectedFarm.base} base + {selectedFarm.interest} interest)</li>
                  <li>Interest {Math.round(selectedFarm.rate * 100)}% of banked gold, up to 🪙 {selectedFarm.cap}</li>
                  {selectedFarm.bloomChance > 0 ? <li>🌟 {Math.round(selectedFarm.bloomChance * 100)}% chance each wave of a golden bloom (pays double base)</li> : null}
                  <li>Never attacks — pure economy. {selected.kills} kills</li>
                </ul>
              ) : selectedBard ? (
                <ul>
                  <li>Aura radius <strong>{(selectedBard.range / TILE).toFixed(1)}</strong> tiles — buffing <strong>{selectedBard.buffed}</strong> tower{selectedBard.buffed === 1 ? '' : 's'}</li>
                  <li>+{selectedBard.rate}% fire rate{selectedBard.rangeBonus > 0 ? `, +${selectedBard.rangeBonus}% range` : ''} to towers in the aura</li>
                  {selected.spec === 'warsong' ? <li>⚔️ War Song: +20% damage and +10% crit chance in the aura</li> : null}
                  {selected.spec === 'lullaby' ? <li>🌙 Lullaby: slows enemies in the aura; towers in it gain camo detection</li> : null}
                  <li>Never attacks — pure support. {selected.kills} kills</li>
                </ul>
              ) : (
                <ul>
                  <li>Damage {Math.round(selectedStats.damage)} · {selectedStats.fireRate.toFixed(1)} shots/s</li>
                  <li>Range {(selectedStats.range / TILE).toFixed(1)} tiles
                    {selectedStats.splash > 0 ? ` · splash ${(selectedStats.splash / TILE).toFixed(1)}` : ''}
                    {selectedStats.slowDuration > 0 ? ` · slows to ${Math.round(selectedStats.slowFactor * 100)}%` : ''}
                    {selectedStats.chain > 0 ? ` · chains +${selectedStats.chain}` : ''}
                    {selectedStats.critChance > 0 ? ` · crit ${Math.round(selectedStats.critChance * 100)}% ×${selectedStats.critMult}` : ''}
                    {selectedStats.poisonDps > 0 ? ` · poison ${Math.round(selectedStats.poisonDps)}/s` : ''}
                    {selectedStats.auraDps > 0 ? ` · aura ${selectedStats.auraDps}/s` : ''}</li>
                  {selectedBuffs && (selectedBuffs.rate > 0 || selectedBuffs.range > 0 || selectedBuffs.damage > 0 || selectedBuffs.crit > 0 || selectedBuffs.camo) ? (
                    <li>🎵 Bard buff: +{Math.round(selectedBuffs.rate * 100)}% rate
                      {selectedBuffs.range > 0 ? `, +${Math.round(selectedBuffs.range * 100)}% range` : ''}
                      {selectedBuffs.damage > 0 ? `, +${Math.round(selectedBuffs.damage * 100)}% damage` : ''}
                      {selectedBuffs.crit > 0 ? `, +${Math.round(selectedBuffs.crit * 100)}% crit` : ''}
                      {selectedBuffs.camo ? ', camo detection' : ''}</li>
                  ) : null}
                  <li>{selected.kills} kills</li>
                </ul>
              )}
              {canSpecialize(selected) && (
                <div className="spec-choices">
                  <p className="spec-heading">⭐ Choose a specialization (Lv 4, permanent)</p>
                  <div className="spec-grid">
                    {SPEC_DEFS[selected.type].map((def) => (
                      <button key={def.id} className="spec-card" disabled={hud.gold < specCost(g, selected)}
                        onClick={() => { specializeTower(gameRef.current, selected, def.id); sync(); }}>
                        <span className="spec-card-name">{def.icon} {def.name}</span>
                        <span className="spec-card-desc">{def.desc}</span>
                        <span className="spec-card-cost">🪙 {specCost(g, selected)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {paragonInfo && (
                <div className="paragon-section">
                  <p className="paragon-heading">{paragonInfo.def.icon} Ascend to {paragonInfo.def.name}</p>
                  <p className="paragon-desc">{paragonInfo.def.desc}</p>
                  <ul className="paragon-checklist">
                    <li className={paragonInfo.check.specialized ? 'ok' : 'bad'}>
                      {paragonInfo.check.specialized ? '✓' : '✗'} Lv {MAX_LEVEL} specialized tower
                    </li>
                    <li className={paragonInfo.check.others >= paragonInfo.check.othersNeeded ? 'ok' : 'bad'}>
                      {paragonInfo.check.others >= paragonInfo.check.othersNeeded ? '✓' : '✗'}{' '}
                      {paragonInfo.check.others}/{paragonInfo.check.othersNeeded} other {TOWER_DEFS[selected.type].name} towers (consumed)
                    </li>
                    <li className={!paragonInfo.check.alreadyParagon ? 'ok' : 'bad'}>
                      {!paragonInfo.check.alreadyParagon ? '✓' : '✗'} No {paragonInfo.def.name} yet (max 1 per type)
                    </li>
                    <li className={paragonInfo.check.affordable ? 'ok' : 'bad'}>
                      {paragonInfo.check.affordable ? '✓' : '✗'} 🪙 {paragonInfo.check.cost} gold
                    </li>
                  </ul>
                  <button className="paragon-btn" disabled={!paragonInfo.check.ok}
                    onClick={() => { if (ascendTower(gameRef.current, selected)) sync(); }}>
                    ✨ Ascend to {paragonInfo.def.name} · 🪙 {paragonInfo.check.cost}
                  </button>
                </div>
              )}
              <div className="controls">
                {!canSpecialize(selected) && !selected.paragon && (
                <button className="primary grow" disabled={upCost === null || hud.gold < upCost}
                  onClick={() => { if (upgradeTower(gameRef.current, selected)) advanceTutorial(4); sync(); }}>
                  {upCost === null ? 'Max level' : `⬆ Upgrade · 🪙 ${upCost}`}
                </button>
                )}
                {selected.type !== 'farm' && (
                  <button className="targeting-btn" title="Cycle targeting mode (T)"
                    onClick={() => { cycleTargeting(selected); sync(); }}>
                    🎯 {TARGET_MODE_LABEL[selected.targeting]} <kbd>T</kbd>
                  </button>
                )}
                {!selected.paragon && (
                <button onClick={() => {
                  // Sell confirmation only for specialized towers.
                  if (selected.spec && sellArmId !== selected.id) {
                    setSellArmId(selected.id);
                    window.setTimeout(() => setSellArmId((s) => (s === selected.id ? null : s)), 2600);
                    sound.play('click');
                  } else {
                    setSellArmId(null);
                    sellTower(gameRef.current, selected);
                    selectTower(null);
                    sync();
                  }
                }}>
                  {sellArmId === selected.id ? '⚠ Confirm sell?' : `Sell · 🪙 ${sellValue(selected)}`}
                </button>
                )}
              </div>
            </div>
          )}
          <details className="help">
            <summary>How to play</summary>
            <p>
              Enemies follow the road from the portal to your castle. Build towers beside the road,
              earn gold for every kill, and don't let your ❤️ reach zero. Survive {TOTAL_WAVES} waves
              to win — bosses arrive every 5 waves, with 🚂 Iron Dreadnoughts from wave 10 and 🛩️
              Skyforts from wave 15 (both split into escorts when destroyed). 👻 Camo Shades are
              invisible unless a tower has camo detection (snipers always; tesla/frost at Lv 3+;
              the 🦊 Ember Fox at Lv 5+ or a 🌙 Lullaby Bard grants it nearby — the 🦉 Professor
              Hoot sees camo from Lv 1), 🛡️ Lead Golems are immune
              to arrows and normal sniper shots (cannon splash, tesla, frost, poison, meteor and
              hero fire hurt them), and 🦇 Sky Bats fly straight to the castle — only arrow, sniper,
              tesla, frost and the hero can hit them. Tap a placed tower to upgrade to Lv 3, then
              choose one of two specializations at Lv {MAX_LEVEL}, or sell it (specialized towers
              ask for confirmation). 🌻 Sunbloom Farms pay gold plus bank interest at the end of
              every wave; 🎵 Bard Sprites never attack but buff towers in their aura (+fire rate,
              +range at higher levels). Your hero — 🦊 Ember Fox or 🦉 Professor Hoot, chosen in
              the menu — levels up from kills near it and can be repositioned between waves.
              Specials:
              ☄️ Meteor (tap a target), ❄️ Freeze Wave, 💰 Gold Rush — each on a cooldown. Quick
              kills within 2 s build a 🔥 combo — milestones at ×10, ×25 and ×50 pay bonus gold.
              While a wave is running you can ⚡ call the next one early (<kbd>C</kbd>) for bonus
              gold. New placements can be undone for a full refund within 3 s; ⏩ auto-starts waves;
              the pause menu has sound, music, shake and floaters settings. Keys:{' '}
              <kbd>1</kbd>–<kbd>8</kbd> build, <kbd>T</kbd> targeting mode, <kbd>H</kbd> hero,{' '}
              <kbd>R</kbd>/<kbd>V</kbd> hero abilities, <kbd>Q</kbd>/<kbd>W</kbd>/<kbd>E</kbd>{' '}
              specials, <kbd>Space</kbd> start/pause, <kbd>F</kbd> speed (up to 4×), <kbd>C</kbd>{' '}
              call wave early, <kbd>M</kbd> mute, <kbd>Esc</kbd> cancel.
            </p>
          </details>
        </aside>
      </div>
      {tutStep > 0 && tutStep <= TUTORIAL_STEPS.length && !gameDone && !paused && !botMode && (
        <div className="coach-mark" role="status">
          <p><span aria-hidden="true">{TUTORIAL_STEPS[tutStep - 1].icon}</span> {TUTORIAL_STEPS[tutStep - 1].text}</p>
          <div className="coach-row">
            <span className="coach-dots" aria-label={`Tutorial step ${tutStep} of ${TUTORIAL_STEPS.length}`}>
              {'●'.repeat(tutStep)}{'○'.repeat(TUTORIAL_STEPS.length - tutStep)}
            </span>
            <button className="link" onClick={skipTutorial}>Skip tutorial</button>
          </div>
        </div>
      )}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}
      </div>
      <span className="version-stamp">v2.7-polish</span>
    </main>
  );
}
