// Tower — run save/resume. Autosaves to localStorage (tower-save-v1) at every
// wave start; the menu offers Continue. Saves are versioned and validated —
// corrupt or outdated saves are ignored and cleared.

import {
  CHALLENGE_MODES, COLS, DAILY_MODIFIERS, DIFFICULTIES, HERO_DEFS, MAPS, ROWS, SPEC_DEFS, TARGET_MODES, TILE, TOWER_ORDER, createGame, getMap,
  type ChallengeModeId, type DailyModifierId, type DifficultyId, type GameState, type HeroId,
  type MetaModifiers, type SpecialId, type SpecId, type TargetMode, type TowerType,
} from './game';

export const SAVE_KEY = 'tower-save-v1';
const SAVE_VERSION = 2;

export interface SavedTower {
  type: TowerType;
  col: number;
  row: number;
  level: number;
  spec: SpecId | null;
  paragon?: boolean;
  targeting: TargetMode;
  invested: number;
  kills: number;
}

export interface SavedHero {
  col: number;
  row: number;
  level: number;
  xp: number;
  kills: number;
  /** Hero kind ('ember' | 'hoot'). Optional for pre-v2.5 saves (Ember Fox). */
  kind?: HeroId;
  /** Per-ability cooldowns. Optional for pre-v2.5 saves (dashCd/novaCd). */
  abilityCd?: [number, number];
  /** Legacy v2.4 fields, still read when abilityCd is absent. */
  dashCd?: number;
  novaCd?: number;
}

export interface SavedRun {
  version: number;
  savedAt: number;
  mapId: string;
  difficulty: DifficultyId;
  /** Challenge mode id ('none' for standard runs). Optional for old saves. */
  mode?: ChallengeModeId;
  /** Chosen hero id. Optional for pre-v2.5 saves (Ember Fox). */
  heroId?: HeroId;
  /** Daily challenge date key if this was a daily run. */
  dailyDate: string | null;
  dailyModifierId: DailyModifierId | null;
  wave: number;
  gold: number;
  lives: number;
  startLives: number;
  score: number;
  kills: number;
  leaked: number;
  goldEarned: number;
  bestCombo: number;
  towersBuilt: number;
  time: number;
  endless: boolean;
  /** True when end-of-run rewards were already granted (freeplay save after a
   *  victory). Resuming such a save must not pay out a second time. */
  rewarded?: boolean;
  towers: SavedTower[];
  hero: SavedHero | null;
  specialCd: Record<SpecialId, number>;
  modifiers: MetaModifiers;
}

export function saveRun(g: GameState, dailyDate: string | null, rewarded = false): void {
  try {
    const data: SavedRun = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      mapId: g.mapId,
      difficulty: g.difficulty,
      mode: g.mode,
      heroId: g.heroId,
      dailyDate,
      dailyModifierId: g.daily?.id ?? null,
      wave: g.wave,
      gold: g.gold,
      lives: g.lives,
      startLives: g.startLives,
      score: g.score,
      kills: g.kills,
      leaked: g.leaked,
      goldEarned: g.goldEarned,
      bestCombo: g.bestCombo,
      towersBuilt: g.towersBuilt,
      time: g.time,
      endless: g.endless,
      rewarded,
      towers: g.towers.map((t) => ({
        type: t.type,
        col: t.col,
        row: t.row,
        level: t.level,
        spec: t.spec,
        paragon: t.paragon,
        targeting: t.targeting,
        invested: t.invested,
        kills: t.kills,
      })),
      hero: g.hero
        ? {
            col: g.hero.col,
            row: g.hero.row,
            level: g.hero.level,
            xp: g.hero.xp,
            kills: g.hero.kills,
            kind: g.hero.kind,
            abilityCd: [g.hero.abilityCd[0], g.hero.abilityCd[1]],
          }
        : null,
      specialCd: { ...g.specialCd },
      modifiers: { ...g.modifiers },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // storage blocked/full — ignore
  }
}

/** Load and validate a save. Returns null for missing/corrupt/outdated saves. */
export function loadRun(): SavedRun | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedRun;
    if (!data || typeof data !== 'object') return null;
    if (data.version !== SAVE_VERSION) return null;
    if (typeof data.mapId !== 'string' || !getMap(data.mapId)) return null;
    if (typeof data.difficulty !== 'string' || !(data.difficulty in DIFFICULTIES)) return null;
    // Finite numbers only — NaN/Infinity pass typeof checks but poison the sim.
    if (!Number.isFinite(data.wave) || !Number.isFinite(data.gold) || !Number.isFinite(data.lives)) return null;
    if (!Array.isArray(data.towers)) return null;
    if (!data.modifiers || typeof data.modifiers !== 'object') return null;
    if (!data.specialCd || typeof data.specialCd !== 'object') return null;
    // Sanitize enum-ish fields so corrupt values cannot crash the menu or sim.
    if (data.mode !== undefined && !(data.mode in CHALLENGE_MODES)) delete data.mode;
    if (data.dailyDate !== null && typeof data.dailyDate !== 'string') data.dailyDate = null;
    if (data.dailyModifierId !== null && !(data.dailyModifierId in DAILY_MODIFIERS)) data.dailyModifierId = null;
    return data;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Rebuild a GameState from a save. The run resumes at the start of the saved
 * wave (phase 'ready'), so the player replays that wave with their towers,
 * hero, gold and lives intact. Returns null if restoration fails.
 */
export function restoreRun(s: SavedRun): GameState | null {
  try {
    const daily = s.dailyModifierId ? DAILY_MODIFIERS[s.dailyModifierId] ?? null : null;
    // Validate the modifier snapshot field-by-field (corrupt saves must not
    // produce NaN costs/yields).
    const m = s.modifiers;
    const modifiers: MetaModifiers = {
      startGold: typeof m.startGold === 'number' ? m.startGold : 0,
      lives: typeof m.lives === 'number' ? m.lives : 0,
      costMult: typeof m.costMult === 'number' && m.costMult > 0 ? m.costMult : 1,
      heroXpMult: typeof m.heroXpMult === 'number' && m.heroXpMult > 0 ? m.heroXpMult : 1,
      farmMult: typeof m.farmMult === 'number' && m.farmMult > 0 ? m.farmMult : 1,
      specialCdMult: typeof m.specialCdMult === 'number' && m.specialCdMult > 0 ? m.specialCdMult : 1,
      arrowCamo: m.arrowCamo === true,
      interestBonus: typeof m.interestBonus === 'number' ? m.interestBonus : 0,
    };
    const g = createGame(s.mapId, s.difficulty, { modifiers, daily, mode: s.mode ?? 'none', heroId: s.heroId });
    // Scalar fields: fall back to safe defaults when corrupt (NaN/strings would
    // poison the sim and HUD).
    const num = (v: unknown, fallback: number): number =>
      typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    g.wave = Math.max(1, Math.floor(num(s.wave, 1)));
    g.gold = Math.max(0, num(s.gold, g.gold));
    g.lives = Math.max(0, num(s.lives, g.lives));
    g.startLives = Math.max(1, num(s.startLives, g.startLives));
    g.score = Math.max(0, num(s.score, 0));
    g.kills = Math.max(0, num(s.kills, 0));
    g.leaked = Math.max(0, num(s.leaked, 0));
    g.goldEarned = Math.max(0, num(s.goldEarned, 0));
    g.bestCombo = Math.max(0, num(s.bestCombo, 0));
    g.towersBuilt = Math.max(0, num(s.towersBuilt, 0));
    g.time = Math.max(0, num(s.time, 0));
    g.endless = s.endless === true;
    g.phase = 'ready';
    // Renumber ids from 1 — no projectiles/enemies persist across a save.
    let nextId = 1;
    const paragonsSeen = new Set<TowerType>();
    g.towers = s.towers
      .filter((t) =>
        t && typeof t.col === 'number' && Number.isFinite(t.col) &&
        typeof t.row === 'number' && Number.isFinite(t.row) &&
        t.col >= 0 && t.col < COLS && t.row >= 0 && t.row < ROWS &&
        (TOWER_ORDER as string[]).includes(t.type),
      )
      .map((t) => {
        const level = Math.min(4, Math.max(1, Math.floor(num(t.level, 1))));
        // Spec must be one of this tower type's two specs, else null.
        const spec = t.spec && SPEC_DEFS[t.type].some((d) => d.id === t.spec) ? t.spec : null;
        // A paragon is only valid as a Lv4 specialized tower, max one per type.
        const paragon = t.paragon === true && level >= 4 && spec !== null && !paragonsSeen.has(t.type);
        if (paragon) paragonsSeen.add(t.type);
        return {
          id: nextId++,
          type: t.type,
          col: t.col,
          row: t.row,
          x: t.col * TILE + TILE / 2,
          y: t.row * TILE + TILE / 2,
          level,
          cooldown: 0,
          angle: -Math.PI / 2,
          invested: Math.max(0, num(t.invested, 0)),
          kills: Math.max(0, num(t.kills, 0)),
          spec,
          paragon,
          auraTimer: 0,
          targeting: (TARGET_MODES as string[]).includes(t.targeting) ? t.targeting : ('first' as TargetMode),
        };
      });
    if (s.hero && typeof s.hero.col === 'number' && Number.isFinite(s.hero.col) &&
        typeof s.hero.row === 'number' && Number.isFinite(s.hero.row) &&
        s.hero.col >= 0 && s.hero.col < COLS && s.hero.row >= 0 && s.hero.row < ROWS) {
      // Hero kind: saved value, else the run's chosen hero, else Ember Fox.
      const kind: HeroId =
        s.hero.kind && s.hero.kind in HERO_DEFS ? s.hero.kind : g.heroId;
      // Ability cooldowns: new array field, else legacy dashCd/novaCd.
      const cd = s.hero.abilityCd;
      const abilityCd: [number, number] =
        Array.isArray(cd) && cd.length === 2
          ? [Math.max(0, num(cd[0], 0)), Math.max(0, num(cd[1], 0))]
          : [Math.max(0, num(s.hero.dashCd, 0)), Math.max(0, num(s.hero.novaCd, 0))];
      g.hero = {
        id: nextId++,
        kind,
        col: s.hero.col,
        row: s.hero.row,
        x: s.hero.col * TILE + TILE / 2,
        y: s.hero.row * TILE + TILE / 2,
        level: Math.min(10, Math.max(1, Math.floor(num(s.hero.level, 1)))),
        xp: Math.max(0, num(s.hero.xp, 0)),
        kills: Math.max(0, num(s.hero.kills, 0)),
        cooldown: 0,
        angle: -Math.PI / 2,
        abilityCd,
      };
    }
    g.nextId = nextId;
    g.specialCd = {
      meteor: Math.max(0, num(s.specialCd.meteor, 0)),
      freeze: Math.max(0, num(s.specialCd.freeze, 0)),
      goldrush: Math.max(0, num(s.specialCd.goldrush, 0)),
    };
    g.message = `Resumed ${(getMap(s.mapId) ?? MAPS.meadow).name} — wave ${g.wave}. Press start when ready.`;
    return g;
  } catch {
    return null;
  }
}
