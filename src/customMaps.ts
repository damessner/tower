// Tower — custom maps: user-created maps from the map editor. Handles
// localStorage persistence (tower-custom-maps-v1, max 5), URL-hash
// share/import (#map=base64), and validation. Registers maps with game.ts's
// pure registry so the simulation and renderer can use them like built-ins.

import {
  COLS, MAPS, ROWS, registerCustomMap, unregisterCustomMap, validateCustomPath,
  type MapDef, type MapId, type MapTheme,
} from './game';

export const CUSTOM_MAPS_KEY = 'tower-custom-maps-v1';
export const MAX_CUSTOM_MAPS = 5;

/** Serializable form of a custom map (theme referenced by built-in id). */
export interface CustomMapData {
  id: string;
  name: string;
  /** Waypoint list (corner points), same format as MapDef.pathGrid. */
  pathGrid: Array<[number, number]>;
  /** Which built-in theme palette to reuse. */
  themeId: MapId;
  createdAt: number;
}

/** Theme choices offered in the editor (built-in palettes reuse). */
export const EDITOR_THEMES: Array<{ id: MapId; name: string; icon: string }> = [
  { id: 'meadow', name: 'Moonlit Meadow', icon: '🌙' },
  { id: 'canyon', name: 'Ember Canyon', icon: '🌵' },
  { id: 'frost', name: 'Frostbite Spiral', icon: '❄️' },
  { id: 'atoll', name: 'Coral Atoll', icon: '🏝️' },
];

function customId(): string {
  return `custom:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
}

/** Build a full MapDef from serializable CustomMapData. */
export function customMapToDef(data: CustomMapData): MapDef {
  const theme: MapTheme = (MAPS[data.themeId] ?? MAPS.meadow).theme;
  return {
    id: data.id,
    name: data.name,
    blurb: 'A custom map from the map editor.',
    stars: 2,
    pathGrid: data.pathGrid,
    theme,
  };
}

// --- Persistence ---------------------------------------------------------------

/** Load all saved custom maps from localStorage (validated). */
export function loadCustomMaps(): CustomMapData[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MAPS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    const out: CustomMapData[] = [];
    for (const item of data) {
      const parsed = validateCustomMapData(item);
      if (parsed) out.push(parsed);
      if (out.length >= MAX_CUSTOM_MAPS) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Validate an unknown value as CustomMapData. Returns null if invalid. */
export function validateCustomMapData(value: unknown): CustomMapData | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || !v.id.startsWith('custom:')) return null;
  if (typeof v.name !== 'string' || v.name.length === 0 || v.name.length > 40) return null;
  if (typeof v.themeId !== 'string' || !(v.themeId in MAPS)) return null;
  if (!Array.isArray(v.pathGrid)) return null;
  const pathGrid: Array<[number, number]> = [];
  for (const wp of v.pathGrid) {
    if (!Array.isArray(wp) || wp.length !== 2) return null;
    const [c, r] = wp;
    if (typeof c !== 'number' || typeof r !== 'number' || !Number.isInteger(c) || !Number.isInteger(r)) return null;
    // Allow off-board portal coords (-1 or COLS) but reject absurd values.
    if (c < -2 || c > COLS + 1 || r < -2 || r > ROWS + 1) return null;
    pathGrid.push([c, r]);
  }
  const validation = validateCustomPath(pathGrid);
  if (!validation.ok) return null;
  return {
    id: v.id,
    name: v.name.trim().slice(0, 40),
    pathGrid,
    themeId: v.themeId as MapId,
    createdAt: typeof v.createdAt === 'number' && Number.isFinite(v.createdAt) ? v.createdAt : Date.now(),
  };
}

function persist(maps: CustomMapData[]): void {
  try {
    localStorage.setItem(CUSTOM_MAPS_KEY, JSON.stringify(maps));
  } catch {
    // storage blocked/full — session-only
  }
}

/** Load custom maps from localStorage and register them with game.ts. */
export function loadAndRegisterCustomMaps(): CustomMapData[] {
  const maps = loadCustomMaps();
  for (const data of maps) {
    registerCustomMap(customMapToDef(data));
  }
  return maps;
}

/** Add a new custom map (validates, enforces max count). Returns error or the saved data. */
export function saveCustomMap(
  name: string,
  pathGrid: Array<[number, number]>,
  themeId: MapId,
): { ok: true; data: CustomMapData } | { ok: false; error: string } {
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return { ok: false, error: 'Give your map a name.' };
  const validation = validateCustomPath(pathGrid);
  if (!validation.ok) return { ok: false, error: validation.error ?? 'Invalid path.' };
  const existing = loadCustomMaps();
  if (existing.length >= MAX_CUSTOM_MAPS) {
    return { ok: false, error: `Maximum ${MAX_CUSTOM_MAPS} custom maps — delete one first.` };
  }
  const data: CustomMapData = {
    id: customId(),
    name: trimmed,
    pathGrid,
    themeId: themeId in MAPS ? themeId : 'meadow',
    createdAt: Date.now(),
  };
  const next = [...existing, data];
  persist(next);
  registerCustomMap(customMapToDef(data));
  return { ok: true, data };
}

/** Delete a custom map by id. Returns true if it existed. */
export function deleteCustomMap(id: string): boolean {
  const existing = loadCustomMaps();
  const next = existing.filter((m) => m.id !== id);
  if (next.length === existing.length) return false;
  persist(next);
  unregisterCustomMap(id);
  return true;
}

// --- URL hash share / import ---------------------------------------------------
// Format: #map=<base64url of JSON CustomMapData>. Uses base64url (no padding)
// so the hash survives URL bar mangling. A fresh id is assigned on import so
// importing the same link twice creates two independent copies.

function base64UrlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(b64: string): string | null {
  try {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/** Encode a custom map as a URL hash string (without the leading '#'). */
export function encodeMapHash(data: CustomMapData): string {
  const payload = {
    n: data.name,
    p: data.pathGrid,
    t: data.themeId,
  };
  return `map=${base64UrlEncode(JSON.stringify(payload))}`;
}

/** Decode a URL hash string into validated CustomMapData (new id assigned). */
export function decodeMapHash(hash: string): CustomMapData | null {
  const m = /^(?:#)?map=([A-Za-z0-9\-_]+)$/.exec(hash.trim());
  if (!m) return null;
  const json = base64UrlDecode(m[1]);
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const candidate = {
      id: customId(),
      name: typeof raw.n === 'string' ? raw.n : 'Shared map',
      pathGrid: raw.p,
      themeId: typeof raw.t === 'string' ? raw.t : 'meadow',
      createdAt: Date.now(),
    };
    return validateCustomMapData(candidate);
  } catch {
    return null;
  }
}

/**
 * Import a custom map from a decoded hash. Enforces the max-count limit.
 * Returns the saved data, or an error string.
 */
export function importCustomMap(
  data: CustomMapData,
): { ok: true; data: CustomMapData } | { ok: false; error: string } {
  const existing = loadCustomMaps();
  if (existing.length >= MAX_CUSTOM_MAPS) {
    return { ok: false, error: `Maximum ${MAX_CUSTOM_MAPS} custom maps — delete one first.` };
  }
  // Assign a fresh id so re-importing the same link doesn't collide.
  const fresh: CustomMapData = { ...data, id: customId(), createdAt: Date.now() };
  const next = [...existing, fresh];
  persist(next);
  registerCustomMap(customMapToDef(fresh));
  return { ok: true, data: fresh };
}

/** Build the full shareable URL for a custom map. */
export function shareUrlForMap(data: CustomMapData): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}#${encodeMapHash(data)}`;
}

/** Parse the current URL hash for an embedded map. Returns null if absent/invalid. */
export function mapFromLocationHash(): CustomMapData | null {
  return decodeMapHash(window.location.hash);
}

/** Remove the map hash from the URL without reload (after import). */
export function clearMapHash(): void {
  try {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // ignore
  }
}
