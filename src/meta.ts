// Tower — meta progression: Star Shards, permanent Knowledge upgrades,
// medals, achievements and the daily challenge. All persistence lives here
// (localStorage); game.ts stays pure and receives modifiers via createGame.

import {
  CHALLENGE_MODES, DAILY_MODIFIER_ORDER, DIFFICULTIES, DIFFICULTY_ORDER, MAPS, MAP_ORDER, getMap,
  type ChallengeModeId, type DailyModifierId, type DifficultyId, type HeroId, type MapId, type MetaModifiers,
} from './game';

export const META_KEY = 'tower-meta-v1';
export const ACH_KEY = 'tower-achievements';

// --- Medals ------------------------------------------------------------------

export type MedalTier = 'bronze' | 'silver' | 'gold';
export const MEDAL_ORDER: MedalTier[] = ['bronze', 'silver', 'gold'];
export const MEDAL_ICON: Record<MedalTier, string> = { bronze: '🥉', silver: '🥈', gold: '🥇' };
export const MEDAL_NAME: Record<MedalTier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };

/** Medal key for a map+difficulty pair. */
export function medalKey(mapId: string, difficulty: DifficultyId): string {
  return `${mapId}:${difficulty}`;
}

/** Best-score key for a map+difficulty (+ challenge mode when not standard). */
export function scoreKey(mapId: string, difficulty: DifficultyId, mode: ChallengeModeId = 'none'): string {
  return mode === 'none' ? medalKey(mapId, difficulty) : `${mapId}:${difficulty}:${mode}`;
}

// --- Knowledge upgrades --------------------------------------------------------

export type KnowledgeId =
  | 'war_chest' | 'stout_walls' | 'haggling' | 'fox_treat'
  | 'green_thumb' | 'quick_hands' | 'keen_eyes' | 'royal_interest';

export interface KnowledgeDef {
  id: KnowledgeId;
  name: string;
  icon: string;
  desc: string;
  maxRank: number;
  /** Shard cost per rank (index = current rank). */
  costs: number[];
  /** Human-readable effect at a given rank. */
  effect: (rank: number) => string;
}

export const KNOWLEDGE_DEFS: KnowledgeDef[] = [
  {
    id: 'war_chest', name: 'War Chest', icon: '🪙', maxRank: 3, costs: [3, 6, 10],
    desc: 'Start every run with extra gold.',
    effect: (r) => `+${r * 40} starting gold`,
  },
  {
    id: 'stout_walls', name: 'Stout Walls', icon: '❤️', maxRank: 3, costs: [3, 6, 10],
    desc: 'The castle starts with extra lives.',
    effect: (r) => `+${r * 3} starting lives`,
  },
  {
    id: 'haggling', name: 'Haggling', icon: '🏷️', maxRank: 3, costs: [4, 8, 14],
    desc: 'Towers, upgrades and specializations cost less.',
    effect: (r) => `−${r * 5}% tower costs`,
  },
  {
    id: 'fox_treat', name: 'Fox Treats', icon: '🦊', maxRank: 2, costs: [5, 10],
    desc: 'The Ember Fox gains XP faster.',
    effect: (r) => `+${r * 25}% hero XP`,
  },
  {
    id: 'green_thumb', name: 'Green Thumb', icon: '🌻', maxRank: 3, costs: [4, 8, 14],
    desc: 'Sunbloom Farms pay out more each wave.',
    effect: (r) => `+${r * 15}% farm yield`,
  },
  {
    id: 'quick_hands', name: 'Quick Hands', icon: '⏱️', maxRank: 2, costs: [5, 12],
    desc: 'Special ability cooldowns are shorter.',
    effect: (r) => `−${r * 15}% special cooldowns`,
  },
  {
    id: 'keen_eyes', name: 'Keen Eyes', icon: '👁️', maxRank: 1, costs: [8],
    desc: 'Arrow towers detect camo at Lv 3+.',
    effect: (r) => (r > 0 ? 'Arrows see camo at Lv 3+' : 'Not yet learned'),
  },
  {
    id: 'royal_interest', name: 'Royal Interest', icon: '🏦', maxRank: 2, costs: [6, 12],
    desc: 'Farms earn a higher interest rate on banked gold.',
    effect: (r) => `+${r * 2}% farm interest`,
  },
];

export type KnowledgeRanks = Record<KnowledgeId, number>;

export function emptyKnowledge(): KnowledgeRanks {
  return {
    war_chest: 0, stout_walls: 0, haggling: 0, fox_treat: 0,
    green_thumb: 0, quick_hands: 0, keen_eyes: 0, royal_interest: 0,
  };
}

// --- Meta state -----------------------------------------------------------------

export interface DailyRecord {
  attempted: boolean;
  completed: boolean;
  medal: MedalTier | null;
}

// --- Daily quests ---------------------------------------------------------------
// Three rotating quests per local date, picked with the same seeded RNG as the
// daily challenge. Progress accumulates across the day's runs (tracked in
// meta); completing a quest pays Star Shards once.

export type QuestId = 'camo_hunt' | 'farm_gold' | 'slayer' | 'giant_slayer' | 'combo_25' | 'minimalist';
export type QuestMetric = 'camoKills' | 'farmGold' | 'kills' | 'bossKills' | 'bestCombo' | 'lowTowerWin';

export interface QuestDef {
  id: QuestId;
  name: string;
  icon: string;
  desc: string;
  metric: QuestMetric;
  target: number;
  reward: number; // Star Shards on completion
}

export const QUEST_DEFS: Record<QuestId, QuestDef> = {
  camo_hunt: {
    id: 'camo_hunt', name: 'Camo Hunt', icon: '👻',
    desc: 'Defeat 25 Camo Shades across today’s runs.',
    metric: 'camoKills', target: 25, reward: 4,
  },
  farm_gold: {
    id: 'farm_gold', name: 'Golden Harvest', icon: '🌻',
    desc: 'Earn 400 gold from Sunbloom Farms today.',
    metric: 'farmGold', target: 400, reward: 4,
  },
  slayer: {
    id: 'slayer', name: 'Slayer', icon: '⚔️',
    desc: 'Defeat 150 enemies across today’s runs.',
    metric: 'kills', target: 150, reward: 3,
  },
  giant_slayer: {
    id: 'giant_slayer', name: 'Giant Slayer', icon: '👑',
    desc: 'Defeat 5 bosses or blimps across today’s runs.',
    metric: 'bossKills', target: 5, reward: 5,
  },
  combo_25: {
    id: 'combo_25', name: 'On Fire', icon: '🔥',
    desc: 'Reach a ×25 kill combo in a single run today.',
    metric: 'bestCombo', target: 25, reward: 3,
  },
  minimalist: {
    id: 'minimalist', name: 'Minimalist', icon: '🏰',
    desc: 'Win a run with 8 or fewer towers built.',
    metric: 'lowTowerWin', target: 8, reward: 6,
  },
};
export const QUEST_ORDER: QuestId[] = ['camo_hunt', 'farm_gold', 'slayer', 'giant_slayer', 'combo_25', 'minimalist'];

export interface QuestDay {
  ids: QuestId[];
  progress: Record<QuestId, number>;
  done: Record<QuestId, boolean>;
}

export interface MetaState {
  shards: number;
  knowledge: KnowledgeRanks;
  /** Chosen hero (menu select) — only this hero is placeable in a run. */
  hero: HeroId;
  /** medalKey(map, difficulty) -> best medal earned. */
  medals: Record<string, MedalTier>;
  /** medalKey(map, difficulty) -> highest wave reached (milestone tracking). */
  bestWave: Record<string, number>;
  /** scoreKey(map, difficulty[, mode]) -> best freeplay/endless score. */
  bestScores: Record<string, number>;
  /** date key (YYYYMMDD) -> daily challenge record. */
  daily: Record<string, DailyRecord>;
  /** date key (YYYYMMDD) -> daily quest progress. */
  quests: Record<string, QuestDay>;
  runs: number;
  victories: number;
  /** Lifetime playtime in seconds (finished runs). */
  playtimeSeconds: number;
}

export function emptyMeta(): MetaState {
  return {
    shards: 0,
    knowledge: emptyKnowledge(),
    hero: 'ember',
    medals: {},
    bestWave: {},
    bestScores: {},
    daily: {},
    quests: {},
    runs: 0,
    victories: 0,
    playtimeSeconds: 0,
  };
}

export function loadMeta(): MetaState {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return emptyMeta();
    const data = JSON.parse(raw) as Partial<MetaState>;
    if (!data || typeof data !== 'object') return emptyMeta();
    const base = emptyMeta();
    // Validate knowledge ranks key-by-key (ignore corrupt values).
    const stored = (data.knowledge ?? {}) as Partial<KnowledgeRanks>;
    for (const def of KNOWLEDGE_DEFS) {
      const v = stored[def.id];
      if (typeof v === 'number' && v > 0) {
        base.knowledge[def.id] = Math.min(def.maxRank, Math.floor(v));
      }
    }
    // Sanitize record maps value-by-value: corrupt entries must not reach the
    // menu (bad medal tiers render "undefined", NaN scores poison comparisons).
    const numRecord = (rec: unknown): Record<string, number> => {
      const out: Record<string, number> = {};
      if (!rec || typeof rec !== 'object') return out;
      for (const [k, v] of Object.entries(rec as Record<string, unknown>)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
      }
      return out;
    };
    const medals: Record<string, MedalTier> = {};
    if (data.medals && typeof data.medals === 'object') {
      for (const [k, v] of Object.entries(data.medals as Record<string, unknown>)) {
        if (v === 'bronze' || v === 'silver' || v === 'gold') medals[k] = v;
      }
    }
    const daily: Record<string, DailyRecord> = {};
    if (data.daily && typeof data.daily === 'object') {
      for (const [k, v] of Object.entries(data.daily as Record<string, unknown>)) {
        if (!v || typeof v !== 'object') continue;
        const r = v as Partial<DailyRecord>;
        const medal = r.medal === 'bronze' || r.medal === 'silver' || r.medal === 'gold' ? r.medal : null;
        daily[k] = { attempted: r.attempted === true, completed: r.completed === true, medal };
      }
    }
    const quests: Record<string, QuestDay> = {};
    if (data.quests && typeof data.quests === 'object') {
      for (const [k, v] of Object.entries(data.quests as Record<string, unknown>)) {
        if (!v || typeof v !== 'object') continue;
        const q = v as Partial<QuestDay>;
        if (!Array.isArray(q.ids)) continue;
        const ids = q.ids.filter((id): id is QuestId => typeof id === 'string' && id in QUEST_DEFS);
        if (ids.length === 0) continue;
        const progress = {} as Record<QuestId, number>;
        const done = {} as Record<QuestId, boolean>;
        const rawProgress = (q.progress ?? {}) as Record<string, unknown>;
        const rawDone = (q.done ?? {}) as Record<string, unknown>;
        for (const id of ids) {
          const p = rawProgress[id];
          progress[id] = typeof p === 'number' && Number.isFinite(p) && p >= 0 ? p : 0;
          done[id] = rawDone[id] === true;
        }
        quests[k] = { ids, progress, done };
      }
    }
    return {
      shards: typeof data.shards === 'number' && Number.isFinite(data.shards) && data.shards >= 0 ? Math.floor(data.shards) : 0,
      knowledge: base.knowledge,
      hero: data.hero === 'hoot' ? 'hoot' : 'ember',
      medals,
      bestWave: numRecord(data.bestWave),
      bestScores: numRecord(data.bestScores),
      daily,
      quests,
      runs: typeof data.runs === 'number' && Number.isFinite(data.runs) ? data.runs : 0,
      victories: typeof data.victories === 'number' && Number.isFinite(data.victories) ? data.victories : 0,
      playtimeSeconds:
        typeof data.playtimeSeconds === 'number' && Number.isFinite(data.playtimeSeconds) && data.playtimeSeconds >= 0
          ? data.playtimeSeconds
          : 0,
    };
  } catch {
    return emptyMeta();
  }
}

export function saveMeta(meta: MetaState): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // storage blocked/full — session-only
  }
}

/** Convert purchased Knowledge ranks into the modifiers createGame expects. */
export function modifiersFromMeta(meta: MetaState): MetaModifiers {
  const k = meta.knowledge;
  return {
    startGold: (k.war_chest ?? 0) * 40,
    lives: (k.stout_walls ?? 0) * 3,
    costMult: 1 - (k.haggling ?? 0) * 0.05,
    heroXpMult: 1 + (k.fox_treat ?? 0) * 0.25,
    farmMult: 1 + (k.green_thumb ?? 0) * 0.15,
    specialCdMult: 1 - (k.quick_hands ?? 0) * 0.15,
    arrowCamo: (k.keen_eyes ?? 0) > 0,
    interestBonus: (k.royal_interest ?? 0) * 0.02,
  };
}

/** Attempt to buy the next rank of a Knowledge upgrade. Returns new state. */
export function buyKnowledge(meta: MetaState, id: KnowledgeId): MetaState {
  const def = KNOWLEDGE_DEFS.find((d) => d.id === id);
  if (!def) return meta;
  const rank = meta.knowledge[id] ?? 0;
  if (rank >= def.maxRank) return meta;
  const cost = def.costs[rank];
  if (meta.shards < cost) return meta;
  return {
    ...meta,
    shards: meta.shards - cost,
    knowledge: { ...meta.knowledge, [id]: rank + 1 },
  };
}

export function markDailyAttempted(meta: MetaState, date: string): MetaState {
  const rec = meta.daily[date];
  if (rec?.attempted) return meta;
  return {
    ...meta,
    daily: { ...meta.daily, [date]: { attempted: true, completed: rec?.completed ?? false, medal: rec?.medal ?? null } },
  };
}

// --- Achievements ----------------------------------------------------------------

export type AchievementId =
  | 'first_victory' | 'kills_1000' | 'combo_50' | 'hero_10'
  | 'farm_empire' | 'noleak_hard' | 'daily_done' | 'hoot_10';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  icon: string;
  desc: string;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  { id: 'first_victory', name: 'First Victory', icon: '🏆', desc: 'Win any map on any difficulty.' },
  { id: 'kills_1000', name: 'Exterminator', icon: '⚔️', desc: 'Defeat 1,000 enemies across all runs.' },
  { id: 'combo_50', name: 'Unstoppable', icon: '🔥', desc: 'Reach a ×50 kill combo in a single run.' },
  { id: 'hero_10', name: 'Nine Tails', icon: '🦊', desc: 'Level the Ember Fox to Lv 10.' },
  { id: 'hoot_10', name: 'Wise Beyond Years', icon: '🦉', desc: 'Level Professor Hoot to Lv 10.' },
  { id: 'farm_empire', name: 'Farm Empire', icon: '🌻', desc: 'Have 5 Sunbloom Farms at once.' },
  { id: 'noleak_hard', name: 'Flawless Hard', icon: '💎', desc: 'Win on Hard without leaking a single enemy.' },
  { id: 'daily_done', name: 'Daily Devotion', icon: '📅', desc: 'Complete a daily challenge.' },
];

export interface AchievementState {
  unlocked: Record<AchievementId, boolean>;
  totalKills: number;
  bestCombo: number;
  heroMaxLevel: number;   // Ember Fox max level (legacy field, fox only)
  hootMaxLevel: number;   // Professor Hoot max level
  maxFarms: number;
  victories: number;
  dailyDone: number;
}

export function emptyAchievements(): AchievementState {
  return {
    unlocked: {
      first_victory: false, kills_1000: false, combo_50: false, hero_10: false,
      farm_empire: false, noleak_hard: false, daily_done: false, hoot_10: false,
    },
    totalKills: 0,
    bestCombo: 0,
    heroMaxLevel: 0,
    hootMaxLevel: 0,
    maxFarms: 0,
    victories: 0,
    dailyDone: 0,
  };
}

export function loadAchievements(): AchievementState {
  try {
    const raw = localStorage.getItem(ACH_KEY);
    if (!raw) return emptyAchievements();
    const data = JSON.parse(raw) as Partial<AchievementState>;
    if (!data || typeof data !== 'object') return emptyAchievements();
    const base = emptyAchievements();
    const stored = (data.unlocked ?? {}) as Partial<Record<AchievementId, boolean>>;
    for (const def of ACHIEVEMENT_DEFS) {
      if (stored[def.id] === true) base.unlocked[def.id] = true;
    }
    const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
    return {
      unlocked: base.unlocked,
      totalKills: num(data.totalKills),
      bestCombo: num(data.bestCombo),
      heroMaxLevel: num(data.heroMaxLevel),
      hootMaxLevel: num(data.hootMaxLevel),
      maxFarms: num(data.maxFarms),
      victories: num(data.victories),
      dailyDone: num(data.dailyDone),
    };
  } catch {
    return emptyAchievements();
  }
}

export function saveAchievements(ach: AchievementState): void {
  try {
    localStorage.setItem(ACH_KEY, JSON.stringify(ach));
  } catch {
    // storage blocked/full — session-only
  }
}

export interface LiveStats {
  bestCombo: number;
  heroLevel: number;
  heroKind: HeroId | null;
  farms: number;
  /** Lifetime kills including the current run. */
  totalKills: number;
}

/** Check achievements that can unlock mid-run. Returns updated state + newly unlocked ids. */
export function checkLiveAchievements(
  ach: AchievementState,
  live: LiveStats,
): { ach: AchievementState; unlocked: AchievementId[] } {
  const unlocked: AchievementId[] = [];
  const next: AchievementState = { ...ach, unlocked: { ...ach.unlocked } };
  const unlock = (id: AchievementId) => {
    if (!next.unlocked[id]) {
      next.unlocked[id] = true;
      unlocked.push(id);
    }
  };
  if (live.bestCombo >= 50) unlock('combo_50');
  if (live.heroLevel >= 10 && live.heroKind === 'ember') unlock('hero_10');
  if (live.heroLevel >= 10 && live.heroKind === 'hoot') unlock('hoot_10');
  if (live.farms >= 5) unlock('farm_empire');
  if (live.totalKills >= 1000) unlock('kills_1000');
  return unlocked.length > 0 ? { ach: next, unlocked } : { ach, unlocked };
}

// --- Daily challenge ---------------------------------------------------------------

export interface DailyChallenge {
  /** Date key, YYYYMMDD (local time). */
  date: string;
  mapId: MapId;
  difficulty: DifficultyId;
  modifierId: DailyModifierId;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Local date key YYYYMMDD. */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

/** Deterministic daily challenge for a date key: same for everyone, all day. */
export function dailyChallenge(date: string): DailyChallenge {
  const rng = mulberry32(hashString(`tower-daily-${date}`));
  const mapId = MAP_ORDER[Math.floor(rng() * MAP_ORDER.length)];
  const difficulty = DIFFICULTY_ORDER[Math.floor(rng() * DIFFICULTY_ORDER.length)];
  const modifierId = DAILY_MODIFIER_ORDER[Math.floor(rng() * DAILY_MODIFIER_ORDER.length)];
  return { date, mapId, difficulty, modifierId };
}

/** Deterministic 3 daily quests for a date key (same seeded RNG approach). */
export function dailyQuests(date: string): QuestId[] {
  const rng = mulberry32(hashString(`tower-quests-${date}`));
  const pool = [...QUEST_ORDER];
  const out: QuestId[] = [];
  while (out.length < 3 && pool.length > 0) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
}

/**
 * Quest state for a date: the stored record when it matches today's seeded
 * quests, otherwise a fresh zeroed record (pure — does not mutate meta).
 */
export function questDayFor(meta: MetaState, date: string): QuestDay {
  const ids = dailyQuests(date);
  const existing = meta.quests[date];
  if (existing && existing.ids.length === ids.length && existing.ids.every((id, i) => id === ids[i])) {
    return existing;
  }
  const progress = {} as Record<QuestId, number>;
  const done = {} as Record<QuestId, boolean>;
  for (const id of ids) {
    progress[id] = 0;
    done[id] = false;
  }
  return { ids, progress, done };
}

// --- Run results & rewards -----------------------------------------------------------

export interface RunResult {
  mapId: string;
  difficulty: DifficultyId;
  mode: ChallengeModeId;
  victory: boolean;
  wave: number;
  lives: number;
  startLives: number;
  leaked: number;
  kills: number;
  bestCombo: number;
  goldEarned: number;
  timePlayed: number;
  score: number;
  heroLevel: number;
  heroKind: HeroId | null;
  farms: number;
  towersBuilt: number;
  camoKills: number;
  farmGold: number;
  bossKills: number;
  /** Local date key (YYYYMMDD) of the run end — drives daily quest tracking. */
  date: string;
  /** Daily challenge date key if this was a daily run. */
  dailyDate: string | null;
}

export interface RunReward {
  meta: MetaState;
  ach: AchievementState;
  shards: number;
  medal: MedalTier | null;
  medalImproved: boolean;
  unlocked: AchievementId[];
  questsCompleted: QuestId[];
}

/** Medal for a finished run: gold = no leaks, silver = ≥50% lives left, bronze = any win. */
export function medalFor(result: RunResult): MedalTier | null {
  if (!result.victory) return null;
  if (result.leaked === 0) return 'gold';
  if (result.lives >= result.startLives * 0.5) return 'silver';
  return 'bronze';
}

/**
 * Apply a finished run to meta + achievements: Star Shards (victory, new
 * medals, first-time wave milestones, daily completion), medal persistence
 * and end-of-run achievements. Pure: returns new state objects.
 */
export function applyRunResult(
  meta: MetaState,
  ach: AchievementState,
  result: RunResult,
): RunReward {
  // Sandbox runs earn nothing.
  if (result.mode === 'sandbox' || !(CHALLENGE_MODES[result.mode]?.rewards ?? true)) {
    return { meta, ach, shards: 0, medal: null, medalImproved: false, unlocked: [], questsCompleted: [] };
  }
  const key = medalKey(result.mapId, result.difficulty);
  const diff = DIFFICULTIES[result.difficulty] ?? DIFFICULTIES.normal;
  const modeDef = CHALLENGE_MODES[result.mode] ?? CHALLENGE_MODES.none;
  let shards = 0;
  const unlocked: AchievementId[] = [];
  const questsCompleted: QuestId[] = [];

  const nextMeta: MetaState = {
    ...meta,
    knowledge: { ...meta.knowledge },
    medals: { ...meta.medals },
    bestWave: { ...meta.bestWave },
    bestScores: { ...meta.bestScores },
    daily: { ...meta.daily },
    quests: { ...meta.quests },
  };
  const nextAch: AchievementState = { ...ach, unlocked: { ...ach.unlocked } };
  const unlock = (id: AchievementId) => {
    if (!nextAch.unlocked[id]) {
      nextAch.unlocked[id] = true;
      unlocked.push(id);
    }
  };

  nextMeta.runs += 1;
  nextMeta.playtimeSeconds += Math.max(0, result.timePlayed);
  nextAch.totalKills += result.kills;
  nextAch.bestCombo = Math.max(nextAch.bestCombo, result.bestCombo);
  if (result.heroKind === 'hoot') {
    nextAch.hootMaxLevel = Math.max(nextAch.hootMaxLevel, result.heroLevel);
  } else {
    nextAch.heroMaxLevel = Math.max(nextAch.heroMaxLevel, result.heroLevel);
  }
  nextAch.maxFarms = Math.max(nextAch.maxFarms, result.farms);

  // Wave milestones: first time reaching wave 10 / 15 / 20 on this map+difficulty.
  const prevBest = nextMeta.bestWave[key] ?? 0;
  const brackets: Array<[number, number]> = [[10, 1], [15, 2], [20, 3]];
  for (const [wave, reward] of brackets) {
    if (result.wave >= wave && prevBest < wave) shards += reward;
  }
  nextMeta.bestWave[key] = Math.max(prevBest, result.wave);

  // Local best score (leaderboard-style) per map/difficulty/mode.
  const sKey = scoreKey(result.mapId, result.difficulty, result.mode);
  if (result.score > (nextMeta.bestScores[sKey] ?? 0)) nextMeta.bestScores[sKey] = result.score;

  // Victory, medal, shards.
  const medal = medalFor(result);
  let medalImproved = false;
  if (result.victory) {
    nextMeta.victories += 1;
    nextAch.victories += 1;
    shards += 3 * diff.shardMult + modeDef.shardBonus;
    unlock('first_victory');
    if (result.difficulty === 'hard' && result.leaked === 0) unlock('noleak_hard');
    if (medal) {
      const prev = nextMeta.medals[key];
      if (!prev || MEDAL_ORDER.indexOf(medal) > MEDAL_ORDER.indexOf(prev)) {
        nextMeta.medals[key] = medal;
        medalImproved = true;
        shards += medal === 'gold' ? 6 : medal === 'silver' ? 4 : 2;
      }
    }
  }

  // Daily challenge completion (first completion only).
  if (result.dailyDate) {
    const prev = nextMeta.daily[result.dailyDate];
    const rec: DailyRecord = {
      attempted: true,
      completed: prev?.completed ?? false,
      medal: prev?.medal ?? null,
    };
    if (result.victory && !rec.completed) {
      rec.completed = true;
      rec.medal = medal;
      shards += 6;
      nextAch.dailyDone += 1;
      unlock('daily_done');
    }
    nextMeta.daily[result.dailyDate] = rec;
  }

  // End-of-run achievement checks (mid-run ones are handled live in the UI).
  if (nextAch.totalKills >= 1000) unlock('kills_1000');
  if (nextAch.bestCombo >= 50) unlock('combo_50');
  if (nextAch.heroMaxLevel >= 10) unlock('hero_10');
  if (nextAch.hootMaxLevel >= 10) unlock('hoot_10');
  if (nextAch.maxFarms >= 5) unlock('farm_empire');

  // Daily quests: accumulate this run's stats into today's quest record and
  // pay out newly completed quests once. Old days are pruned (keep 14).
  const qd = questDayFor(nextMeta, result.date);
  const qProgress = { ...qd.progress };
  const qDone = { ...qd.done };
  for (const id of qd.ids) {
    if (qDone[id]) continue;
    const def = QUEST_DEFS[id];
    let p = qProgress[id] ?? 0;
    switch (def.metric) {
      case 'camoKills': p += result.camoKills; break;
      case 'farmGold': p += result.farmGold; break;
      case 'kills': p += result.kills; break;
      case 'bossKills': p += result.bossKills; break;
      case 'bestCombo': p = Math.max(p, result.bestCombo); break;
      case 'lowTowerWin':
        if (result.victory && result.towersBuilt <= def.target) p = def.target;
        break;
    }
    qProgress[id] = p;
    if (p >= def.target) {
      qDone[id] = true;
      shards += def.reward;
      questsCompleted.push(id);
    }
  }
  nextMeta.quests = { ...nextMeta.quests, [result.date]: { ids: qd.ids, progress: qProgress, done: qDone } };
  const qKeys = Object.keys(nextMeta.quests).sort();
  if (qKeys.length > 14) {
    const pruned: Record<string, QuestDay> = { ...nextMeta.quests };
    for (const k of qKeys.slice(0, qKeys.length - 14)) delete pruned[k];
    nextMeta.quests = pruned;
  }

  nextMeta.shards += shards;
  return { meta: nextMeta, ach: nextAch, shards, medal, medalImproved, unlocked, questsCompleted };
}

/** Display name helper for menu cards. */
export function mapName(mapId: string): string {
  return (getMap(mapId) ?? MAPS.meadow).name;
}
