// Tower — cosmetic skins: unlockable palette swaps for towers and heroes.
// Pure data + localStorage persistence (tower-skins-v1); the simulation in
// game.ts never knows about skins — the renderer applies the tint.

import { TOWER_ORDER, type HeroId, type TowerType } from './game';
import type { AchievementId, AchievementState } from './meta';

export const SKINS_KEY = 'tower-skins-v1';

export type SkinId = 'classic' | 'golden' | 'neon' | 'frost' | 'ember' | 'spirit' | 'midnight';

export interface SkinDef {
  id: SkinId;
  name: string;
  icon: string;
  desc: string;
  /** Tint painted over the sprite's opaque pixels (source-atop) — the palette swap. */
  tint: string;
  /** 0..1 strength of the tint. */
  tintAlpha: number;
  /** Optional second tint pass (additive highlight feel). */
  glow?: string;
  unlock:
    | { kind: 'default' }
    | { kind: 'shards'; cost: number }
    | { kind: 'achievement'; achievement: AchievementId };
  /** Which sprites this skin can be selected for. */
  appliesTo: 'all' | 'towers' | HeroId;
}

export const SKIN_DEFS: Record<SkinId, SkinDef> = {
  classic: {
    id: 'classic', name: 'Classic', icon: '🎨', desc: 'The original palette.',
    tint: 'rgba(0,0,0,0)', tintAlpha: 0,
    unlock: { kind: 'default' }, appliesTo: 'all',
  },
  golden: {
    id: 'golden', name: 'Golden', icon: '✨', desc: 'Gilded trim and a warm royal sheen.',
    tint: '#ffca3a', tintAlpha: 0.34, glow: '#fff3cf',
    unlock: { kind: 'shards', cost: 25 }, appliesTo: 'towers',
  },
  neon: {
    id: 'neon', name: 'Neon', icon: '🟢', desc: 'Electric arcade glow. Unlocked by the Unstoppable achievement.',
    tint: '#2affc8', tintAlpha: 0.3, glow: '#c8fff0',
    unlock: { kind: 'achievement', achievement: 'combo_50' }, appliesTo: 'towers',
  },
  frost: {
    id: 'frost', name: 'Frost', icon: '❄️', desc: 'Ice-blue crystal finish. Unlocked by the Flawless Hard achievement.',
    tint: '#8fd8ff', tintAlpha: 0.36, glow: '#e6fbff',
    unlock: { kind: 'achievement', achievement: 'noleak_hard' }, appliesTo: 'towers',
  },
  ember: {
    id: 'ember', name: 'Ember', icon: '🔥', desc: 'Forge-fire orange with a hot glow.',
    tint: '#ff7a3c', tintAlpha: 0.3, glow: '#ffd9a8',
    unlock: { kind: 'shards', cost: 15 }, appliesTo: 'towers',
  },
  spirit: {
    id: 'spirit', name: 'Spirit Fox', icon: '👻', desc: 'A pale, ghostly coat for the Ember Fox.',
    tint: '#bfe8ff', tintAlpha: 0.42, glow: '#ffffff',
    unlock: { kind: 'shards', cost: 12 }, appliesTo: 'ember',
  },
  midnight: {
    id: 'midnight', name: 'Midnight Scholar', icon: '🌙', desc: 'Deep violet robes for Professor Hoot. Unlocked by the Wise owl achievement.',
    tint: '#5a3ea8', tintAlpha: 0.4, glow: '#cdb0ff',
    unlock: { kind: 'achievement', achievement: 'hoot_10' }, appliesTo: 'hoot',
  },
};
export const SKIN_ORDER: SkinId[] = ['classic', 'golden', 'neon', 'frost', 'ember', 'spirit', 'midnight'];

export interface SkinsState {
  /** Shard-purchased unlocks (achievement skins derive from achievements). */
  purchased: Record<SkinId, boolean>;
  /** Selected skin per tower type. */
  towers: Record<TowerType, SkinId>;
  /** Selected skin per hero. */
  heroes: Record<HeroId, SkinId>;
}

export function emptySkins(): SkinsState {
  return {
    purchased: {
      classic: true, golden: false, neon: false, frost: false,
      ember: false, spirit: false, midnight: false,
    },
    towers: {
      arrow: 'classic', cannon: 'classic', frost: 'classic', tesla: 'classic',
      sniper: 'classic', alchemist: 'classic', farm: 'classic', bard: 'classic',
    },
    heroes: { ember: 'classic', hoot: 'classic' },
  };
}

export function isSkinUnlocked(skins: SkinsState, ach: AchievementState, id: SkinId): boolean {
  const def = SKIN_DEFS[id];
  if (!def) return false;
  if (def.unlock.kind === 'default') return true;
  if (def.unlock.kind === 'shards') return skins.purchased[id] === true;
  return ach.unlocked[def.unlock.achievement] === true;
}

/** True when this skin can be selected for the given tower type / hero. */
export function skinAppliesTo(def: SkinDef, target: TowerType | HeroId): boolean {
  if (def.appliesTo === 'all') return true;
  if (def.appliesTo === 'towers') return (TOWER_ORDER as string[]).includes(target);
  return def.appliesTo === target;
}

/** Unlocked skins selectable for a tower type, in SKIN_ORDER order. */
export function towerSkinOptions(skins: SkinsState, ach: AchievementState): SkinId[] {
  return SKIN_ORDER.filter((id) => {
    const def = SKIN_DEFS[id];
    return (def.appliesTo === 'all' || def.appliesTo === 'towers') && isSkinUnlocked(skins, ach, id);
  });
}

/** Unlocked skins selectable for a hero, in SKIN_ORDER order. */
export function heroSkinOptions(skins: SkinsState, ach: AchievementState, hero: HeroId): SkinId[] {
  return SKIN_ORDER.filter(
    (id) => skinAppliesTo(SKIN_DEFS[id], hero) && isSkinUnlocked(skins, ach, id),
  );
}

/** Mark a shard skin as purchased (the caller deducts the shards from meta). */
export function buySkin(skins: SkinsState, id: SkinId): SkinsState {
  const def = SKIN_DEFS[id];
  if (!def || def.unlock.kind !== 'shards') return skins;
  if (skins.purchased[id]) return skins;
  return { ...skins, purchased: { ...skins.purchased, [id]: true } };
}

/** Cycle a tower type's selected skin to the next unlocked option. */
export function cycleTowerSkin(skins: SkinsState, ach: AchievementState, type: TowerType): SkinsState {
  const options = towerSkinOptions(skins, ach);
  if (options.length === 0) return skins;
  const cur = skins.towers[type] ?? 'classic';
  const i = options.indexOf(cur);
  const next = options[(i + 1) % options.length];
  if (next === cur) return skins;
  return { ...skins, towers: { ...skins.towers, [type]: next } };
}

/** Cycle a hero's selected skin to the next unlocked option. */
export function cycleHeroSkin(skins: SkinsState, ach: AchievementState, hero: HeroId): SkinsState {
  const options = heroSkinOptions(skins, ach, hero);
  if (options.length === 0) return skins;
  const cur = skins.heroes[hero] ?? 'classic';
  const i = options.indexOf(cur);
  const next = options[(i + 1) % options.length];
  if (next === cur) return skins;
  return { ...skins, heroes: { ...skins.heroes, [hero]: next } };
}

export function loadSkins(ach: AchievementState): SkinsState {
  const base = emptySkins();
  try {
    const raw = localStorage.getItem(SKINS_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<SkinsState>;
    if (!data || typeof data !== 'object') return base;
    // Purchased flags: known ids only.
    const stored = (data.purchased ?? {}) as Partial<Record<SkinId, unknown>>;
    for (const id of SKIN_ORDER) {
      if (stored[id] === true) base.purchased[id] = true;
    }
    base.purchased.classic = true;
    // Selections: known id, applicable, and actually unlocked — else classic.
    const towers = (data.towers ?? {}) as Partial<Record<TowerType, unknown>>;
    for (const type of TOWER_ORDER) {
      const v = towers[type];
      if (typeof v === 'string' && v in SKIN_DEFS) {
        const id = v as SkinId;
        if (skinAppliesTo(SKIN_DEFS[id], type) && isSkinUnlocked(base, ach, id)) base.towers[type] = id;
      }
    }
    const heroes = (data.heroes ?? {}) as Partial<Record<HeroId, unknown>>;
    for (const hero of ['ember', 'hoot'] as HeroId[]) {
      const v = heroes[hero];
      if (typeof v === 'string' && v in SKIN_DEFS) {
        const id = v as SkinId;
        if (skinAppliesTo(SKIN_DEFS[id], hero) && isSkinUnlocked(base, ach, id)) base.heroes[hero] = id;
      }
    }
    return base;
  } catch {
    return base;
  }
}

export function saveSkins(skins: SkinsState): void {
  try {
    localStorage.setItem(SKINS_KEY, JSON.stringify(skins));
  } catch {
    // storage blocked/full — session-only
  }
}
