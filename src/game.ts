// Tower — pure game logic (no DOM). Rendering and input live in App.tsx,
// which keeps this file easy to simulate headlessly in tests.

export const COLS = 16;
export const ROWS = 10;
export const TILE = 48;
export const WIDTH = COLS * TILE; // 768
export const HEIGHT = ROWS * TILE; // 480
export const TOTAL_WAVES = 20;
export const START_GOLD = 230;
export const START_LIVES = 20;

// --- Maps -------------------------------------------------------------------
// Each map is pure data: a grid path plus a theme palette. Waypoints and path
// cells are derived per map (cached) and stored on GameState, so the
// simulation never relies on module-level path constants.

export type MapId = 'meadow' | 'canyon' | 'frost' | 'atoll';

export interface DecorPalette {
  trunk: string;
  leafA: string; leafB: string; leafDark: string;
  rim: string;   // highlight stroke on foliage
  accent: string; // small dots (fruit, fireflies, blossoms)
  pineA: string; pineB: string; pineC: string; pineRim: string;
  rockA: string; rockB: string; rockLine: string; rockHi: string; rockMoss: string;
  bushA: string; bushB: string; berry: string;
  cactus: string; cactusDark: string; cactusFlower: string;
  snow: string;  // snow caps (frost map)
}

export interface MapTheme {
  sky: [string, string, string];       // background gradient stops
  patches: string[];                    // rgba( prefixes for soft colour patches
  detail: 'grass' | 'scrub' | 'snow' | 'sand';  // ground speckle style
  ground1: string; ground2: string;    // speckle stroke colors
  flowerColors: string[]; flowerCenter: string;
  roadShadow: string;
  road: [string, string, string, string]; // road layer colors, wide -> narrow
  rut: string;
  stones: string[]; stoneEdge: string; stoneHi: string;
  edgeStones: [string, string];
  centerWear: string;
  grid: string; checker: string;
  silhouette: string; vignette: string;
  glowMoon: string; glowCastle: string; glowPortal: string;
  portalCore: [string, string, string, string]; // portal swirl gradient stops
  portalAccent: string;                          // runes + motes
  decor: 'meadow' | 'canyon' | 'frost' | 'atoll';
  ambient: 'fireflies' | 'embers' | 'snow' | 'shimmer';
  torches: Array<[number, number]>;
  palette: DecorPalette;
}

export interface MapDef {
  id: string;
  name: string;
  blurb: string;
  /** Menu difficulty rating, 1–5 stars. */
  stars: number;
  /** Per-map balance modifiers (bot-sim tuning). Omitted = 1 / 1 / 0. */
  enemyHpMult?: number;    // enemy hp multiplier on this map
  enemySpeedMult?: number; // enemy speed multiplier on this map
  startGoldBonus?: number; // flat extra starting gold on this map
  pathGrid: Array<[number, number]>;
  theme: MapTheme;
}

const MEADOW_PALETTE: DecorPalette = {
  trunk: '#4a3421',
  leafA: '#2f6b46', leafB: '#35754c', leafDark: '#173d29',
  rim: 'rgba(190,230,200,0.35)', accent: 'rgba(255,205,110,0.85)',
  pineA: '#1d4a38', pineB: '#25604a', pineC: '#122f26', pineRim: 'rgba(180,225,205,0.28)',
  rockA: '#7d8aa0', rockB: '#454f63', rockLine: 'rgba(10,14,22,0.5)',
  rockHi: 'rgba(220,232,248,0.4)', rockMoss: 'rgba(90,160,105,0.55)',
  bushA: '#2c6544', bushB: '#153826', berry: 'rgba(240,120,150,0.9)',
  cactus: '#4a7a3a', cactusDark: '#2c4a22', cactusFlower: '#f2a7c3',
  snow: 'rgba(240,250,255,0.9)',
};

const CANYON_PALETTE: DecorPalette = {
  trunk: '#6b4a2a',
  leafA: '#8a6a3a', leafB: '#9a7a42', leafDark: '#5a4222',
  rim: 'rgba(255,200,140,0.3)', accent: 'rgba(255,160,80,0.85)',
  pineA: '#6b4a2a', pineB: '#7a5a32', pineC: '#4a3218', pineRim: 'rgba(255,200,140,0.25)',
  rockA: '#a5744e', rockB: '#6b3f28', rockLine: 'rgba(40,16,8,0.5)',
  rockHi: 'rgba(255,214,170,0.4)', rockMoss: 'rgba(160,90,50,0.5)',
  bushA: '#8a6a3a', bushB: '#5a4222', berry: 'rgba(230,120,60,0.9)',
  cactus: '#4e7a3e', cactusDark: '#2e4a26', cactusFlower: '#ffd97a',
  snow: 'rgba(255,240,220,0.9)',
};

const FROST_PALETTE: DecorPalette = {
  trunk: '#3d2b1a',
  leafA: '#2e5a6e', leafB: '#3a6e84', leafDark: '#1a3a4a',
  rim: 'rgba(200,235,255,0.4)', accent: 'rgba(190,235,255,0.9)',
  pineA: '#1d3a4a', pineB: '#275a6e', pineC: '#122a36', pineRim: 'rgba(190,230,255,0.35)',
  rockA: '#8aa8c4', rockB: '#4e6a86', rockLine: 'rgba(10,20,32,0.5)',
  rockHi: 'rgba(230,245,255,0.5)', rockMoss: 'rgba(200,230,255,0.6)',
  bushA: '#2e5a6e', bushB: '#1a3a4a', berry: 'rgba(190,235,255,0.9)',
  cactus: '#3a6e84', cactusDark: '#1a3a4a', cactusFlower: '#bdf0ff',
  snow: 'rgba(240,250,255,0.95)',
};

const ATOLL_PALETTE: DecorPalette = {
  trunk: '#6b4a2a',
  leafA: '#2e8a6e', leafB: '#3aa07e', leafDark: '#1a5a48',
  rim: 'rgba(190,255,235,0.35)', accent: 'rgba(255,210,120,0.85)',
  pineA: '#1d5a4a', pineB: '#257060', pineC: '#123a30', pineRim: 'rgba(180,240,220,0.28)',
  rockA: '#8a9a9a', rockB: '#4e5e62', rockLine: 'rgba(8,20,24,0.5)',
  rockHi: 'rgba(230,245,248,0.4)', rockMoss: 'rgba(90,180,140,0.55)',
  bushA: '#2e8a6e', bushB: '#1a5a48', berry: 'rgba(255,160,120,0.9)',
  cactus: '#3aa07e', cactusDark: '#1a5a48', cactusFlower: '#ffd9e8',
  snow: 'rgba(240,255,252,0.9)', // sea foam
};

export const MAPS: Record<MapId, MapDef> = {
  meadow: {
    id: 'meadow',
    name: 'Moonlit Meadow',
    blurb: 'The classic serpentine road through a quiet, firefly-lit meadow.',
    stars: 1,
    pathGrid: [[-1, 1], [13, 1], [13, 4], [2, 4], [2, 7], [16, 7]],
    theme: {
      sky: ['#3f7a4e', '#2f6347', '#24503e'],
      patches: ['rgba(64,130,84,', 'rgba(38,96,86,', 'rgba(96,120,62,', 'rgba(28,70,72,', 'rgba(120,104,58,'],
      detail: 'grass',
      ground1: 'rgba(140,205,145,0.5)', ground2: 'rgba(84,150,96,0.42)',
      flowerColors: ['#f2a7c3', '#ffd97a', '#c9b8ff', '#ffffff'], flowerCenter: '#f2c14e',
      roadShadow: 'rgba(0,0,0,0.4)',
      road: ['#6b4e2e', '#8a683e', '#a37f4c', '#b8925a'],
      rut: 'rgba(40,28,16,0.35)',
      stones: ['#c9b088', '#b89a6e', '#d6be96', '#a98a5f', '#c2a67c'],
      stoneEdge: 'rgba(24,16,9,0.4)', stoneHi: 'rgba(255,236,200,0.18)',
      edgeStones: ['#4c4238', '#55483c'],
      centerWear: 'rgba(236,208,160,0.09)',
      grid: 'rgba(220,240,225,0.045)', checker: 'rgba(255,255,255,0.018)',
      silhouette: 'rgba(10,32,24,0.45)', vignette: 'rgba(2,6,10,0.26)',
      glowMoon: 'rgba(165,200,255,0.55)', glowCastle: 'rgba(255,178,92,0.5)', glowPortal: 'rgba(168,110,255,0.5)',
      portalCore: ['rgba(240,225,255,0.95)', 'rgba(178,120,255,0.85)', 'rgba(96,52,180,0.9)', 'rgba(40,18,84,0.95)'],
      portalAccent: 'rgba(216,180,255,0.9)',
      decor: 'meadow', ambient: 'fireflies',
      torches: [[30, 44], [618, 44], [678, 186], [90, 246], [150, 330], [714, 330]],
      palette: MEADOW_PALETTE,
    },
  },
  canyon: {
    id: 'canyon',
    name: 'Ember Canyon',
    blurb: 'A zigzag switchback down a sun-scorched canyon of cacti and red rock.',
    stars: 2,
    pathGrid: [[-1, 1], [4, 1], [4, 3], [10, 3], [10, 6], [5, 6], [5, 7], [16, 7]],
    theme: {
      sky: ['#7a3c22', '#5f2c18', '#47200f'],
      patches: ['rgba(180,80,40,', 'rgba(140,50,30,', 'rgba(200,120,50,', 'rgba(90,40,30,', 'rgba(220,140,60,'],
      detail: 'scrub',
      ground1: 'rgba(214,150,90,0.4)', ground2: 'rgba(160,100,60,0.35)',
      flowerColors: ['#e8a04a', '#d87a3a'], flowerCenter: '#8a4a1e',
      roadShadow: 'rgba(0,0,0,0.45)',
      road: ['#1e0f0a', '#3a1c12', '#52261a', '#6b3420'],
      rut: 'rgba(30,12,6,0.4)',
      stones: ['#8a5a3c', '#7a4a30', '#96684a', '#6b3f28', '#a5744e'],
      stoneEdge: 'rgba(30,12,6,0.45)', stoneHi: 'rgba(255,214,170,0.16)',
      edgeStones: ['#5a3222', '#6b3d28'],
      centerWear: 'rgba(255,180,120,0.07)',
      grid: 'rgba(255,200,160,0.05)', checker: 'rgba(255,200,160,0.02)',
      silhouette: 'rgba(20,6,4,0.55)', vignette: 'rgba(12,4,2,0.3)',
      glowMoon: 'rgba(255,160,80,0.5)', glowCastle: 'rgba(255,140,60,0.5)', glowPortal: 'rgba(255,90,40,0.55)',
      portalCore: ['rgba(255,240,220,0.95)', 'rgba(255,170,90,0.85)', 'rgba(200,80,30,0.9)', 'rgba(90,25,10,0.95)'],
      portalAccent: 'rgba(255,190,130,0.9)',
      decor: 'canyon', ambient: 'embers',
      torches: [],
      palette: CANYON_PALETTE,
    },
  },
  frost: {
    id: 'frost',
    name: 'Frostbite Spiral',
    blurb: 'An icy spiral winding inward to a lone keep at the center of the frozen lake.',
    stars: 3,
    enemyHpMult: 0.95, // long spiral already gives towers plenty of time
    pathGrid: [[-1, 1], [13, 1], [13, 8], [2, 8], [2, 3], [11, 3], [11, 6], [5, 6], [5, 4], [9, 4]],
    theme: {
      sky: ['#33597e', '#274a6e', '#1c3a5c'],
      patches: ['rgba(120,170,220,', 'rgba(80,130,180,', 'rgba(160,200,240,', 'rgba(60,100,150,', 'rgba(200,230,255,'],
      detail: 'snow',
      ground1: 'rgba(220,240,255,0.5)', ground2: 'rgba(170,210,240,0.4)',
      flowerColors: ['#bdf0ff', '#e6fbff', '#8fd8ff'], flowerCenter: '#ffffff',
      roadShadow: 'rgba(0,0,0,0.4)',
      road: ['#24384e', '#3a5a7a', '#527aa0', '#6f96bd'],
      rut: 'rgba(20,40,60,0.35)',
      stones: ['#9fc0dc', '#8aabc9', '#b3d0e8', '#7a9ab8', '#c2dcf0'],
      stoneEdge: 'rgba(16,32,48,0.4)', stoneHi: 'rgba(255,255,255,0.25)',
      edgeStones: ['#3a5470', '#46617e'],
      centerWear: 'rgba(230,248,255,0.10)',
      grid: 'rgba(200,230,255,0.05)', checker: 'rgba(200,230,255,0.02)',
      silhouette: 'rgba(4,10,18,0.55)', vignette: 'rgba(2,8,16,0.28)',
      glowMoon: 'rgba(190,225,255,0.6)', glowCastle: 'rgba(140,200,255,0.5)', glowPortal: 'rgba(120,160,255,0.55)',
      portalCore: ['rgba(240,250,255,0.95)', 'rgba(150,210,255,0.85)', 'rgba(70,130,200,0.9)', 'rgba(20,50,90,0.95)'],
      portalAccent: 'rgba(190,225,255,0.9)',
      decor: 'frost', ambient: 'snow',
      torches: [],
      palette: FROST_PALETTE,
    },
  },
  atoll: {
    id: 'atoll',
    name: 'Coral Atoll',
    blurb: 'The road loops around a central turquoise lagoon, ending at a keep on the island itself.',
    stars: 4, // the hardest map — but beatable (Wave 6 bot-sim tuning)
    enemyHpMult: 0.85,
    enemySpeedMult: 0.92,
    startGoldBonus: 60,
    pathGrid: [[-1, 2], [14, 2], [14, 7], [1, 7], [1, 4], [12, 4], [12, 5], [8, 5]],
    theme: {
      sky: ['#1c6a72', '#15555f', '#0f424e'],
      patches: ['rgba(64,180,170,', 'rgba(40,140,150,', 'rgba(220,190,130,', 'rgba(30,110,120,', 'rgba(240,215,160,'],
      detail: 'sand',
      ground1: 'rgba(240,222,170,0.5)', ground2: 'rgba(214,190,140,0.42)',
      flowerColors: ['#ffd9e8', '#fff3d6', '#ffb3c8'], flowerCenter: '#e8b34b',
      roadShadow: 'rgba(0,0,0,0.35)',
      road: ['#3a2c1a', '#5a4428', '#7a5c38', '#8f6f45'],
      rut: 'rgba(60,44,24,0.35)',
      stones: ['#c9b48a', '#b8a078', '#d8c49a', '#a89070', '#cdb88e'],
      stoneEdge: 'rgba(60,44,24,0.4)', stoneHi: 'rgba(255,244,214,0.2)',
      edgeStones: ['#8a7a5a', '#96866a'],
      centerWear: 'rgba(255,240,200,0.10)',
      grid: 'rgba(220,255,250,0.05)', checker: 'rgba(255,255,255,0.018)',
      silhouette: 'rgba(4,16,20,0.5)', vignette: 'rgba(2,10,14,0.28)',
      glowMoon: 'rgba(150,240,230,0.55)', glowCastle: 'rgba(255,210,130,0.5)', glowPortal: 'rgba(90,220,200,0.55)',
      portalCore: ['rgba(230,255,250,0.95)', 'rgba(120,230,210,0.85)', 'rgba(30,140,130,0.9)', 'rgba(8,60,60,0.95)'],
      portalAccent: 'rgba(170,245,230,0.9)',
      decor: 'atoll', ambient: 'shimmer',
      torches: [[120, 60], [600, 60], [120, 420], [600, 420]],
      palette: ATOLL_PALETTE,
    },
  },
};
export const MAP_ORDER: MapId[] = ['meadow', 'canyon', 'frost', 'atoll'];

// --- Custom map registry ------------------------------------------------------
// User-created maps (map editor) are registered here at runtime by
// customMaps.ts (which handles localStorage persistence). The registry is pure
// data — game.ts never touches localStorage or the DOM. Custom map ids use the
// "custom:" prefix so they never collide with built-in MapId values.

const customMapRegistry = new Map<string, MapDef>();

/** Register (or replace) a custom map definition. Clears derived caches. */
export function registerCustomMap(def: MapDef): void {
  customMapRegistry.set(def.id, def);
  waypointCache.delete(def.id);
  pathCellCache.delete(def.id);
}

/** Remove a custom map. Returns true if it existed. */
export function unregisterCustomMap(id: string): boolean {
  const had = customMapRegistry.delete(id);
  waypointCache.delete(id);
  pathCellCache.delete(id);
  return had;
}

/** Look up any map (built-in or custom) by id. */
export function getMap(id: string): MapDef | undefined {
  return (MAPS as Record<string, MapDef>)[id] ?? customMapRegistry.get(id);
}

/** True when the id belongs to a user-created map. */
export function isCustomMap(id: string): boolean {
  return customMapRegistry.has(id);
}

/** All custom map definitions currently registered. */
export function customMapDefs(): MapDef[] {
  return [...customMapRegistry.values()];
}

/** All maps (built-in first, then custom) for menu display. */
export function allMapDefs(): MapDef[] {
  return [...MAP_ORDER.map((id) => MAPS[id]), ...customMapRegistry.values()];
}

const waypointCache = new Map<string, Array<{ x: number; y: number }>>();
/** Pixel waypoints for a map (cell centres; first/last may sit off-board). Cached. */
export function waypointsFor(mapId: string): Array<{ x: number; y: number }> {
  let wps = waypointCache.get(mapId);
  if (!wps) {
    const grid = (getMap(mapId) ?? MAPS.meadow).pathGrid;
    wps = grid.map(([c, r]) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 }));
    waypointCache.set(mapId, wps);
  }
  return wps;
}

const pathCellCache = new Map<string, ReadonlySet<string>>();
/** Set of "col,row" cells the road passes through. Cached. */
export function pathCellsFor(mapId: string): ReadonlySet<string> {
  let cells = pathCellCache.get(mapId);
  if (!cells) {
    const grid = (getMap(mapId) ?? MAPS.meadow).pathGrid;
    const set = new Set<string>();
    for (let i = 0; i < grid.length - 1; i++) {
      const [c1, r1] = grid[i];
      const [c2, r2] = grid[i + 1];
      const dc = Math.sign(c2 - c1);
      const dr = Math.sign(r2 - r1);
      let c = c1;
      let r = r1;
      set.add(`${c},${r}`);
      while (c !== c2 || r !== r2) {
        c += dc;
        r += dr;
        set.add(`${c},${r}`);
      }
    }
    cells = set;
    pathCellCache.set(mapId, cells);
  }
  return cells;
}

// --- Custom path validation ---------------------------------------------------
// Used by the map editor (Editor.tsx) and customMaps.ts import validation.
// A valid custom path is a simple orthogonal polyline from a portal (edge or
// off-board) to a castle (any cell), with no branches and no self-intersection.

export const CUSTOM_PATH_MIN_CELLS = 8;
export const CUSTOM_PATH_MAX_WAYPOINTS = 32;

export interface PathValidation {
  ok: boolean;
  error?: string;
  /** Expanded set of "col,row" cells the path passes through. */
  cells?: ReadonlySet<string>;
  /** Total path length in cells. */
  length?: number;
}

/**
 * Validate a pathGrid (list of orthogonal waypoints) for a custom map.
 * Checks: min length, axis-aligned segments, no diagonal jumps, no cell
 * revisits (simple path), portal at the edge, castle at the end.
 */
export function validateCustomPath(pathGrid: Array<[number, number]>): PathValidation {
  if (!Array.isArray(pathGrid) || pathGrid.length < 2) {
    return { ok: false, error: 'Path needs at least a start and an end point.' };
  }
  if (pathGrid.length > CUSTOM_PATH_MAX_WAYPOINTS) {
    return { ok: false, error: `Path has too many waypoints (max ${CUSTOM_PATH_MAX_WAYPOINTS}).` };
  }
  // Expand to individual cells and validate each segment.
  const cells = new Set<string>();
  const cellList: Array<[number, number]> = [];
  for (let i = 0; i < pathGrid.length; i++) {
    const [c, r] = pathGrid[i];
    if (!Number.isInteger(c) || !Number.isInteger(r)) {
      return { ok: false, error: 'Waypoint coordinates must be integers.' };
    }
    if (i > 0) {
      const [pc, pr] = pathGrid[i - 1];
      const dc = c - pc;
      const dr = r - pr;
      if (dc !== 0 && dr !== 0) {
        return { ok: false, error: 'Path segments must be straight (no diagonals).' };
      }
      if (dc === 0 && dr === 0) {
        return { ok: false, error: 'Consecutive waypoints must differ.' };
      }
    }
    if (i === 0) {
      cells.add(`${c},${r}`);
      cellList.push([c, r]);
      continue;
    }
    const [pc, pr] = pathGrid[i - 1];
    const dc = Math.sign(c - pc);
    const dr = Math.sign(r - pr);
    let cc = pc;
    let rr = pr;
    while (cc !== c || rr !== r) {
      cc += dc;
      rr += dr;
      const key = `${cc},${rr}`;
      if (cells.has(key)) {
        return { ok: false, error: 'Path crosses itself — it must be a simple path (no loops).' };
      }
      cells.add(key);
      cellList.push([cc, rr]);
    }
  }
  // Min length: count only on-board cells.
  const onBoard = cellList.filter(([c, r]) => c >= 0 && c < COLS && r >= 0 && r < ROWS);
  if (onBoard.length < CUSTOM_PATH_MIN_CELLS) {
    return { ok: false, error: `Path is too short — at least ${CUSTOM_PATH_MIN_CELLS} cells on the board.` };
  }
  // Portal (first waypoint) must be at or beyond the board edge.
  const [fc, fr] = pathGrid[0];
  const portalAtEdge = fc < 0 || fc >= COLS || fr < 0 || fr >= ROWS ||
    fc === 0 || fc === COLS - 1 || fr === 0 || fr === ROWS - 1;
  if (!portalAtEdge) {
    return { ok: false, error: 'The portal (path start) must be on the board edge.' };
  }
  // Castle (last waypoint) must be on the board.
  const [lc, lr] = pathGrid[pathGrid.length - 1];
  if (lc < 0 || lc >= COLS || lr < 0 || lr >= ROWS) {
    return { ok: false, error: 'The castle (path end) must be on the board.' };
  }
  return { ok: true, cells, length: onBoard.length };
}

/**
 * Compress a sequence of orthogonally-adjacent cells into waypoints
 * (corner points only). Used by the map editor to convert tapped cells
 * into the pathGrid format MapDef expects.
 */
export function cellsToWaypoints(cells: Array<[number, number]>): Array<[number, number]> {
  if (cells.length === 0) return [];
  if (cells.length <= 2) return [...cells];
  const wps: Array<[number, number]> = [cells[0]];
  for (let i = 1; i < cells.length - 1; i++) {
    const [pc, pr] = cells[i - 1];
    const [cc, cr] = cells[i];
    const [nc, nr] = cells[i + 1];
    // Keep this cell as a waypoint only if direction changes here.
    const dirIn = [Math.sign(cc - pc), Math.sign(cr - pr)];
    const dirOut = [Math.sign(nc - cc), Math.sign(nr - cr)];
    if (dirIn[0] !== dirOut[0] || dirIn[1] !== dirOut[1]) {
      wps.push([cc, cr]);
    }
  }
  wps.push(cells[cells.length - 1]);
  return wps;
}

// --- Difficulty ---------------------------------------------------------------

export type DifficultyId = 'easy' | 'normal' | 'hard';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  blurb: string;
  goldMult: number;    // starting gold multiplier
  livesBonus: number;  // flat lives added to START_LIVES
  hpMult: number;      // enemy hp multiplier
  speedMult: number;   // enemy speed multiplier
  rewardMult: number;  // kill reward multiplier
  specialBoost: number; // 0..1: extra camo/lead/bat mixed into waves (hard)
  shardMult: number;   // meta Star Shard multiplier for victories
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  easy: {
    id: 'easy', name: 'Easy',
    blurb: 'More gold and lives, softer and slower enemies. Learn the ropes.',
    goldMult: 1.25, livesBonus: 10, hpMult: 0.85, speedMult: 0.95, rewardMult: 1.1, specialBoost: 0, shardMult: 1,
  },
  normal: {
    id: 'normal', name: 'Normal',
    blurb: 'The intended balance. Twenty waves, no favours.',
    goldMult: 1, livesBonus: 0, hpMult: 1, speedMult: 1, rewardMult: 1, specialBoost: 0, shardMult: 2,
  },
  hard: {
    id: 'hard', name: 'Hard',
    blurb: 'Less gold, tougher and faster foes, and many more camo, lead and bats.',
    goldMult: 0.8, livesBonus: -5, hpMult: 1.2, speedMult: 1.08, rewardMult: 0.9, specialBoost: 0.5, shardMult: 3,
  },
};
export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard'];

// --- Daily challenge modifiers --------------------------------------------------
// Picked per day by seeded RNG in meta.ts; effects are applied here so the
// simulation stays pure data-in/data-out.

export type DailyModifierId = 'double_bats' | 'rich_farms' | 'boss_rush' | 'camo_swarm' | 'lead_wall' | 'thin_air';

export interface DailyModifier {
  id: DailyModifierId;
  name: string;
  icon: string;
  desc: string;
  batMult: number;     // duplicate sky bats in every wave
  extraCamo: number;   // fraction of fodder converted to camo (from wave 4)
  extraLead: number;   // fraction of fodder converted to lead (from wave 6)
  farmMult: number;    // farm yield multiplier
  bossEvery: number;   // extra boss every N waves (0 = off)
  hpMult: number;      // enemy hp multiplier
  speedMult: number;   // enemy speed multiplier
  startGold: number;   // flat starting gold bonus
}

export const DAILY_MODIFIERS: Record<DailyModifierId, DailyModifier> = {
  double_bats: {
    id: 'double_bats', name: 'Bat Night', icon: '🦇', desc: 'Twice as many Sky Bats in every wave.',
    batMult: 2, extraCamo: 0, extraLead: 0, farmMult: 1, bossEvery: 0, hpMult: 1, speedMult: 1, startGold: 0,
  },
  rich_farms: {
    id: 'rich_farms', name: 'Golden Harvest', icon: '🌻', desc: 'Farms yield +50%, but enemies have +10% hp.',
    batMult: 1, extraCamo: 0, extraLead: 0, farmMult: 1.5, bossEvery: 0, hpMult: 1.1, speedMult: 1, startGold: 0,
  },
  boss_rush: {
    id: 'boss_rush', name: 'Boss Rush', icon: '👑', desc: 'A boss every 3rd wave. Start with +60 gold.',
    batMult: 1, extraCamo: 0, extraLead: 0, farmMult: 1, bossEvery: 3, hpMult: 1, speedMult: 1, startGold: 60,
  },
  camo_swarm: {
    id: 'camo_swarm', name: 'Camo Swarm', icon: '👻', desc: 'Many more Camo Shades from wave 4. Start with +40 gold.',
    batMult: 1, extraCamo: 0.34, extraLead: 0, farmMult: 1, bossEvery: 0, hpMult: 1, speedMult: 1, startGold: 40,
  },
  lead_wall: {
    id: 'lead_wall', name: 'Lead Wall', icon: '🛡️', desc: 'Many more Lead Golems from wave 6. Start with +40 gold.',
    batMult: 1, extraCamo: 0, extraLead: 0.3, farmMult: 1, bossEvery: 0, hpMult: 1, speedMult: 1, startGold: 40,
  },
  thin_air: {
    id: 'thin_air', name: 'Thin Air', icon: '💨', desc: 'Enemies are 15% faster. Start with +120 gold.',
    batMult: 1, extraCamo: 0, extraLead: 0, farmMult: 1, bossEvery: 0, hpMult: 1, speedMult: 1.15, startGold: 120,
  },
};
export const DAILY_MODIFIER_ORDER: DailyModifierId[] = ['double_bats', 'rich_farms', 'boss_rush', 'camo_swarm', 'lead_wall', 'thin_air'];

// --- Challenge modes ----------------------------------------------------------
// Optional per-run modifiers chosen in the menu. They are passed into
// createGame via GameOptions.mode so the simulation stays pure data-in/data-out.

export type ChallengeModeId = 'none' | 'nomercy' | 'purist' | 'blitz' | 'sandbox';

export interface ChallengeModeDef {
  id: ChallengeModeId;
  name: string;
  icon: string;
  desc: string;
  /** Flat starting-lives override (No Mercy: 1 life). null = use difficulty. */
  livesOverride: number | null;
  hpMult: number;      // enemy hp multiplier
  speedMult: number;   // enemy speed multiplier
  rewardMult: number;  // kill/wave reward multiplier (Blitz: double)
  /** Bonus Star Shards on victory (meta layer). */
  shardBonus: number;
  /** Whether the run earns medals/shards/scores at all (Sandbox: no). */
  rewards: boolean;
}

export const CHALLENGE_MODES: Record<ChallengeModeId, ChallengeModeDef> = {
  none: {
    id: 'none', name: 'Standard', icon: '⚔️', desc: 'The classic run — full rewards.',
    livesOverride: null, hpMult: 1, speedMult: 1, rewardMult: 1, shardBonus: 0, rewards: true,
  },
  nomercy: {
    id: 'nomercy', name: 'No Mercy', icon: '💀',
    desc: 'One life. Tougher, faster enemies. Huge shard bonus on victory.',
    livesOverride: 1, hpMult: 1.3, speedMult: 1.08, rewardMult: 1, shardBonus: 8, rewards: true,
  },
  purist: {
    id: 'purist', name: 'Purist', icon: '🚫',
    desc: 'No economy or support towers — Sunbloom Farms and Bard Sprites are banned. Pure defense.',
    livesOverride: null, hpMult: 1, speedMult: 1, rewardMult: 1, shardBonus: 5, rewards: true,
  },
  blitz: {
    id: 'blitz', name: 'Blitz', icon: '⏱️',
    desc: 'Waves auto-call early every few seconds. Double gold rewards.',
    livesOverride: null, hpMult: 1, speedMult: 1, rewardMult: 2, shardBonus: 4, rewards: true,
  },
  sandbox: {
    id: 'sandbox', name: 'Sandbox', icon: '🧪',
    desc: 'Infinite gold and lives, spawn test enemies freely. No rewards.',
    livesOverride: null, hpMult: 1, speedMult: 1, rewardMult: 1, shardBonus: 0, rewards: false,
  },
};
export const CHALLENGE_MODE_ORDER: ChallengeModeId[] = ['none', 'nomercy', 'purist', 'blitz', 'sandbox'];

/** Seconds between automatic early wave calls in Blitz mode. */
export const BLITZ_AUTO_CALL_DELAY = 10;
/** Freeplay milestone cadence (every N waves past the victory wave). */
export const MILESTONE_EVERY = 10;
/** Hard caps so late freeplay cannot melt phone GPUs. */
export const MAX_ENEMIES = 140;
export const MAX_PROJECTILES = 220;

// --- Meta progression modifiers --------------------------------------------------
// Permanent Knowledge upgrades (purchased with Star Shards in meta.ts) are
// passed into createGame via GameOptions so game.ts stays pure.

export interface MetaModifiers {
  startGold: number;      // flat bonus starting gold
  lives: number;          // flat bonus starting lives
  costMult: number;       // tower build/upgrade/spec cost multiplier (1 = none)
  heroXpMult: number;     // hero XP gain multiplier
  farmMult: number;       // farm yield multiplier
  specialCdMult: number;  // special cooldown multiplier
  arrowCamo: boolean;     // arrow towers see camo at Lv3+
  interestBonus: number;  // additive farm interest rate
}

export const NO_MODIFIERS: MetaModifiers = {
  startGold: 0, lives: 0, costMult: 1, heroXpMult: 1, farmMult: 1,
  specialCdMult: 1, arrowCamo: false, interestBonus: 0,
};

export type TowerType = 'arrow' | 'cannon' | 'frost' | 'tesla' | 'sniper' | 'alchemist' | 'farm' | 'bard';
export type EnemyType =
  | 'normal' | 'fast' | 'tank' | 'armored' | 'wraith' | 'camo' | 'lead' | 'bat' | 'boss'
  | 'skyfort' | 'dreadnought';
export type SpecId =
  | 'rapid' | 'piercing' | 'cluster' | 'siege' | 'deepfreeze' | 'blizzard'
  | 'storm' | 'overcharge' | 'deadeye' | 'railgun' | 'plague' | 'acid'
  | 'harvest' | 'bank' | 'warsong' | 'lullaby';
export type SpecialId = 'meteor' | 'freeze' | 'goldrush';
export type Phase = 'ready' | 'wave' | 'won' | 'over';
export type TargetMode = 'first' | 'strong' | 'close' | 'last';
export const TARGET_MODES: TargetMode[] = ['first', 'strong', 'close', 'last'];
export const TARGET_MODE_LABEL: Record<TargetMode, string> = {
  first: 'First',
  strong: 'Strong',
  close: 'Close',
  last: 'Last',
};

export interface TowerDef {
  name: string;
  icon: string;
  cost: number;
  range: number; // in tiles
  damage: number;
  fireRate: number; // shots per second
  splash: number; // splash radius in tiles, 0 = single target
  slowFactor: number; // speed multiplier applied on hit, 1 = no slow
  slowDuration: number; // seconds
  projectileSpeed: number; // px per second
  chain: number; // extra enemies a tesla shot jumps to
  critChance: number;
  critMult: number;
  poisonDps: number;
  poisonDuration: number;
  color: string;
  blurb: string;
  /** Economy towers only: base gold paid at the end of each wave. */
  income?: number;
  /** Economy towers only: fraction of banked gold paid as interest per wave. */
  interest?: number;
  /** Economy towers only: max banked gold that earns interest. */
  interestCap?: number;
}

export const TOWER_DEFS: Record<TowerType, TowerDef> = {
  arrow: {
    name: 'Arrow',
    icon: '🏹',
    cost: 50,
    range: 2.7,
    damage: 10,
    fireRate: 2.4,
    splash: 0,
    slowFactor: 1,
    slowDuration: 0,
    projectileSpeed: 520,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#e8b34b',
    blurb: 'Fast, cheap, reliable single-target shots.',
  },
  cannon: {
    name: 'Cannon',
    icon: '💣',
    cost: 110,
    range: 2.5,
    damage: 38,
    fireRate: 0.55,
    splash: 1.15,
    slowFactor: 1,
    slowDuration: 0,
    projectileSpeed: 340,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#e0654a',
    blurb: 'Slow shells that explode over an area. Cracks armor.',
  },
  frost: {
    name: 'Frost',
    icon: '❄️',
    cost: 70,
    range: 2.6,
    damage: 4,
    fireRate: 1.4,
    splash: 0,
    slowFactor: 0.52,
    slowDuration: 1.8,
    projectileSpeed: 430,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#5fc7e8',
    blurb: 'Chills enemies, nearly halving their speed.',
  },
  tesla: {
    name: 'Tesla', icon: '⚡', cost: 130, range: 2.6, damage: 17, fireRate: 0.95,
    splash: 0, slowFactor: 1, slowDuration: 0, projectileSpeed: 980,
    chain: 3, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#b78cff', blurb: 'Lightning arcs between clustered enemies.',
  },
  sniper: {
    name: 'Sniper', icon: '🎯', cost: 150, range: 4.7, damage: 66, fireRate: 0.38,
    splash: 0, slowFactor: 1, slowDuration: 0, projectileSpeed: 1250,
    chain: 0, critChance: 0.25, critMult: 2.6, poisonDps: 0, poisonDuration: 0,
    color: '#7fe0a8', blurb: 'Huge range, huge hits, 25% crits. Slow to fire.',
  },
  alchemist: {
    name: 'Alchemist', icon: '🧪', cost: 90, range: 2.5, damage: 6, fireRate: 1.05,
    splash: 0, slowFactor: 1, slowDuration: 0, projectileSpeed: 460,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 11, poisonDuration: 3,
    color: '#9fe05e', blurb: 'Poison flasks: stacking damage over time.',
  },
  farm: {
    name: 'Sunbloom Farm',
    icon: '🌻',
    cost: 100,
    range: 0,
    damage: 0,
    fireRate: 0,
    splash: 0,
    slowFactor: 1,
    slowDuration: 0,
    projectileSpeed: 0,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#f2c14e',
    blurb: 'Economy tower: pays gold at the end of every wave, plus interest on your bank. Never attacks.',
    income: 22,
    interest: 0.05,
    interestCap: 160,
  },
  bard: {
    name: 'Bard Sprite',
    icon: '🎵',
    cost: 120,
    range: 2.9, // aura radius in tiles
    damage: 0,
    fireRate: 0,
    splash: 0,
    slowFactor: 1,
    slowDuration: 0,
    projectileSpeed: 0,
    chain: 0, critChance: 0, critMult: 1, poisonDps: 0, poisonDuration: 0,
    color: '#ff9df0',
    blurb: 'Support sprite: its song grants towers in the aura +fire rate (and +range at higher levels). Never attacks.',
  },
};

export interface SpecDef { id: SpecId; name: string; icon: string; desc: string }
export const SPEC_DEFS: Record<TowerType, [SpecDef, SpecDef]> = {
  arrow: [
    { id: 'rapid', name: 'Rapid Fire', icon: '🌪️', desc: '+90% fire rate, −15% damage. A hail of arrows.' },
    { id: 'piercing', name: 'Piercing', icon: '🗡️', desc: '+70% damage and shots ignore armor completely.' },
  ],
  cannon: [
    { id: 'cluster', name: 'Cluster Bombs', icon: '🎆', desc: '+55% splash radius, +25% fire rate.' },
    { id: 'siege', name: 'Siege Cannon', icon: '🏯', desc: '+120% damage, bigger splash, ignores armor. Fires slower.' },
  ],
  frost: [
    { id: 'deepfreeze', name: 'Deep Freeze', icon: '🧊', desc: 'Slows to 28% speed for 3 s.' },
    { id: 'blizzard', name: 'Blizzard Aura', icon: '🌨️', desc: 'Chilling aura: damages and slows everything in range.' },
  ],
  tesla: [
    { id: 'storm', name: 'Storm Lord', icon: '⛈️', desc: 'Chains to +3 more enemies with almost no falloff.' },
    { id: 'overcharge', name: 'Overcharge', icon: '🔋', desc: '+110% damage; primary target is stunned briefly.' },
  ],
  sniper: [
    { id: 'deadeye', name: 'Deadeye', icon: '👁️', desc: '50% crit chance, crits deal 3.5× damage.' },
    { id: 'railgun', name: 'Railgun', icon: '🚀', desc: '+80% damage, +15% range, small blast, ignores armor.' },
  ],
  alchemist: [
    { id: 'plague', name: 'Plague', icon: '☣️', desc: 'Poison spreads to nearby enemies when its victim dies.' },
    { id: 'acid', name: 'Acid Bath', icon: '🧫', desc: 'Triple flask damage, +80% poison, melts armor away.' },
  ],
  farm: [
    { id: 'harvest', name: 'Harvest', icon: '🌾', desc: '+70% payout, and a 30% chance each wave of a golden bloom that pays double.' },
    { id: 'bank', name: 'Bank', icon: '🏦', desc: 'Interest 2.5× higher on 3× more banked gold; +25% Gold Rush per Bank farm.' },
  ],
  bard: [
    { id: 'warsong', name: 'War Song', icon: '⚔️', desc: 'Battle hymn: towers in the aura gain +20% damage and +10% crit chance.' },
    { id: 'lullaby', name: 'Lullaby', icon: '🌙', desc: 'Soothing tune: slows enemies in the aura and grants camo detection to towers in it.' },
  ],
};

export interface SpecialDef { name: string; icon: string; cooldown: number; desc: string }
export const SPECIAL_DEFS: Record<SpecialId, SpecialDef> = {
  meteor: { name: 'Meteor Strike', icon: '☄️', cooldown: 45, desc: 'Tap a spot: massive area damage.' },
  freeze: { name: 'Freeze Wave', icon: '❄️', cooldown: 60, desc: 'Freeze every enemy on the field.' },
  goldrush: { name: 'Gold Rush', icon: '💰', cooldown: 75, desc: 'Instant gold from the royal treasury.' },
};
export const SPECIAL_ORDER: SpecialId[] = ['meteor', 'freeze', 'goldrush'];
export const METEOR_RADIUS = 2.25 * TILE;

// --- Paragons (ultimate towers) -------------------------------------------------
// A Lv4 specialized tower plus two other towers of the same type can ascend:
// the two others are consumed and the tower becomes a one-of-a-kind Paragon
// with massive stats, a golden aura and its own name. At most one per type.

export interface ParagonDef {
  name: string;
  icon: string;
  cost: number; // base gold cost (before Knowledge discounts)
  desc: string;
  damageMult: number;
  fireRateMult: number;
  rangeMult: number;
  splashMult?: number;
  chainBonus?: number;
  critChance?: number;
  critMult?: number;
  poisonMult?: number;
  slowFactor?: number;
  slowDuration?: number;
  pierceArmor?: boolean;
  acid?: boolean;
}

export const PARAGON_DEFS: Record<TowerType, ParagonDef> = {
  arrow: {
    name: 'Stormcaller', icon: '🌩️', cost: 420,
    desc: 'A hail of armor-piercing storm arrows at double rate.',
    damageMult: 2.2, fireRateMult: 2.0, rangeMult: 1.3, pierceArmor: true,
  },
  cannon: {
    name: 'Earthshaker', icon: '💥', cost: 750,
    desc: 'Colossal armor-crushing shells with huge splash.',
    damageMult: 2.6, fireRateMult: 1.5, rangeMult: 1.2, splashMult: 1.5, pierceArmor: true,
  },
  frost: {
    name: 'Winterheart', icon: '🥶', cost: 480,
    desc: 'Glacial bolts that nearly stop enemies cold.',
    damageMult: 3, fireRateMult: 1.3, rangeMult: 1.3, slowFactor: 0.2, slowDuration: 3.5,
  },
  tesla: {
    name: 'Thunderhead', icon: '⛈️', cost: 850,
    desc: 'Lightning that chains to four extra foes with almost no falloff.',
    damageMult: 2.4, fireRateMult: 1.4, rangeMult: 1.15, chainBonus: 4,
  },
  sniper: {
    name: 'Horizon Piercer', icon: '🌠', cost: 950,
    desc: 'Extreme-range armor-piercing shots with 60% crits at 4×.',
    damageMult: 3, fireRateMult: 1.2, rangeMult: 1.25, critChance: 0.6, critMult: 4, pierceArmor: true,
  },
  alchemist: {
    name: 'Plaguebringer', icon: '☠️', cost: 600,
    desc: 'Triple-strength melting poison that eats armor away.',
    damageMult: 2.5, fireRateMult: 1.3, rangeMult: 1.2, poisonMult: 3, acid: true,
  },
  farm: {
    name: 'Midas Grove', icon: '🌳', cost: 650,
    desc: 'A golden grove: triple payout, double interest on triple the bank.',
    damageMult: 1, fireRateMult: 1, rangeMult: 1,
  },
  bard: {
    name: 'Siren Eternal', icon: '🎶', cost: 700,
    desc: 'An overwhelming song: big aura buffs plus camo detection for all.',
    damageMult: 1, fireRateMult: 1, rangeMult: 1.2,
  },
};

/** Other same-type towers consumed by an ascension. */
export const PARAGON_CONSUMES = 2;

export const TOWER_ORDER: TowerType[] = ['arrow', 'cannon', 'frost', 'tesla', 'sniper', 'alchemist', 'farm', 'bard'];
export const MAX_LEVEL = 4; // Lv4 = chosen specialization

interface EnemyDef {
  hp: number;
  speed: number; // px per second
  reward: number;
  damage: number; // lives lost if it leaks
  radius: number;
  armor: number; // flat damage reduction per hit (cannon ignores most of it)
  shieldFrac: number; // fraction of hp that is an energy shield (wraith)
  color: string;
  flying: boolean; // sky bat: straight line to the castle, only some towers can hit it
  camo: boolean; // camo shade: invisible to towers without camo detection
  immunePhysical: boolean; // lead golem: sharp/projectile physical damage does 0
  /** Blimp-class: on death, spawn children directly into state.enemies.
   *  hpFrac is the child's hp as a fraction of the parent's maxHp. */
  splits?: Array<{ type: EnemyType; count: number; hpFrac: number }>;
}

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  normal: { hp: 32, speed: 64, reward: 6, damage: 1, radius: 13, armor: 0, shieldFrac: 0, color: '#e8505f', flying: false, camo: false, immunePhysical: false },
  fast: { hp: 20, speed: 118, reward: 7, damage: 1, radius: 11, armor: 0, shieldFrac: 0, color: '#f89a4c', flying: false, camo: false, immunePhysical: false },
  tank: { hp: 190, speed: 33, reward: 15, damage: 2, radius: 17, armor: 0, shieldFrac: 0, color: '#a86fe0', flying: false, camo: false, immunePhysical: false },
  armored: { hp: 105, speed: 46, reward: 13, damage: 1, radius: 14, armor: 5, shieldFrac: 0, color: '#9fb4cc', flying: false, camo: false, immunePhysical: false },
  wraith: { hp: 78, speed: 64, reward: 12, damage: 1, radius: 13, armor: 0, shieldFrac: 0.45, color: '#7fe8d8', flying: false, camo: false, immunePhysical: false },
  camo: { hp: 60, speed: 70, reward: 11, damage: 1, radius: 12, armor: 0, shieldFrac: 0, color: '#9a86c8', flying: false, camo: true, immunePhysical: false },
  lead: { hp: 240, speed: 30, reward: 18, damage: 2, radius: 16, armor: 8, shieldFrac: 0, color: '#8a9aad', flying: false, camo: false, immunePhysical: true },
  bat: { hp: 45, speed: 95, reward: 9, damage: 1, radius: 11, armor: 0, shieldFrac: 0, color: '#6a7ae8', flying: true, camo: false, immunePhysical: false },
  boss: { hp: 650, speed: 27, reward: 160, damage: 6, radius: 24, armor: 3, shieldFrac: 0, color: '#d83a56', flying: false, camo: false, immunePhysical: false },
  // Blimp-class. Huge, slow, and they split into escorts when destroyed.
  // Child hp is a fraction of the parent's maxHp so it scales with the wave.
  skyfort: {
    hp: 600, speed: 17, reward: 240, damage: 8, radius: 30, armor: 4, shieldFrac: 0,
    color: '#9fb4e8', flying: true, camo: false, immunePhysical: false,
    splits: [
      { type: 'bat', count: 4, hpFrac: 0.03 },
      { type: 'camo', count: 2, hpFrac: 0.04 },
    ],
  },
  dreadnought: {
    hp: 480, speed: 21, reward: 200, damage: 6, radius: 26, armor: 10, shieldFrac: 0,
    color: '#e0654a', flying: false, camo: false, immunePhysical: false,
    splits: [
      { type: 'lead', count: 3, hpFrac: 0.08 },
      { type: 'armored', count: 4, hpFrac: 0.02 },
    ],
  },
};

/** Boss-class enemies: boss bar, reduced freeze/stun, big death effects. */
export const HEAVY_ENEMIES: ReadonlySet<EnemyType> = new Set<EnemyType>(['boss', 'skyfort', 'dreadnought']);

/** Display name for a heavy enemy (boss bar). */
export function heavyName(type: EnemyType, wave: number): string {
  if (type === 'boss') return bossName(wave);
  if (type === 'skyfort') return 'Skyfort';
  return 'Iron Dreadnought';
}

const BOSS_NAMES = ['Gorrak the Red', 'Morvath the Pale', 'Vexis the Devourer', 'Lady Sable', 'The Hollow King'];

/** Display name for the boss of a given (boss) wave. */
export function bossName(wave: number): string {
  const i = Math.max(0, Math.floor(wave / 5) - 1) % BOSS_NAMES.length;
  return BOSS_NAMES[i];
}

// --- Path -----------------------------------------------------------------
// Path geometry lives per map (see MAPS / waypointsFor / pathCellsFor above)
// and is stored on GameState. The exports below are the Moonlit Meadow path
// kept for backwards compatibility; new code should use state.waypoints /
// state.pathCells.

/** @deprecated Use `state.waypoints` or `waypointsFor(mapId)`. */
export const WAYPOINTS = waypointsFor('meadow');

/** @deprecated Use `state.pathCells` or `pathCellsFor(mapId)`. */
export const PATH_CELLS: ReadonlySet<string> = pathCellsFor('meadow');

/** @deprecated Use `state.pathCells.has(`${col},${row}`)`. */
export function isPathCell(col: number, row: number): boolean {
  return PATH_CELLS.has(`${col},${row}`);
}

// --- Entities ---------------------------------------------------------------

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  damage: number;
  radius: number;
  armor: number;
  waypoint: number; // index of the waypoint it is heading to
  travelled: number; // px travelled, used for "first" targeting
  slowFactor: number;
  slowUntil: number; // game time when the slow expires
  shield: number;
  maxShield: number;
  poison: Array<{ dps: number; until: number; sourceId: number; fire?: boolean }>;
  acidUntil: number; // armor halved while acid eats at it
  stunUntil: number;
  frozenUntil: number;
  alive: boolean;
}

export interface Tower {
  id: number;
  type: TowerType;
  col: number;
  row: number;
  x: number;
  y: number;
  level: number;
  cooldown: number;
  angle: number;
  invested: number;
  kills: number;
  spec: SpecId | null; // chosen at Lv3 -> becomes Lv4, mutually exclusive
  paragon: boolean; // ascended ultimate tower (consumed 2 others of its type)
  auraTimer: number; // blizzard pulse timer
  targeting: TargetMode;
}

export interface Hero {
  id: number;
  kind: HeroId;
  col: number;
  row: number;
  x: number;
  y: number;
  level: number; // 1..HERO_MAX_LEVEL, gained automatically from XP
  xp: number;
  kills: number;
  cooldown: number; // attack cooldown
  angle: number;
  abilityCd: [number, number]; // per-ability cooldowns remaining
}

export interface Projectile {
  x: number;
  y: number;
  targetId: number;
  lastX: number;
  lastY: number;
  speed: number;
  damage: number;
  splash: number; // px
  slowFactor: number;
  slowDuration: number;
  type: TowerType | 'hero';
  sourceId: number;
  chain: number;
  chainFalloff: number;
  critChance: number;
  critMult: number;
  poisonDps: number;
  poisonDuration: number;
  pierceArmor: boolean;
  stun: number; // seconds of stun on primary target
  acid: boolean;
  physical: boolean; // sharp/projectile physical — lead golems are immune
  hitsFlying: boolean; // cannon/alchemist shots cannot hit sky bats
  heroKind?: HeroId; // hero bolts: which hero fired (render tint)
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface Lightning { points: Array<{ x: number; y: number }>; life: number }
export type SpecialFxKind = SpecialId | 'herodash' | 'heronova' | 'dilation';
export interface SpecialFx { kind: SpecialFxKind; x: number; y: number; radius: number; life: number; maxLife: number }

// --- Events ------------------------------------------------------------------
// Pure data describing what happened during the last step(s). The UI layer
// (App.tsx) drains this queue to trigger sound, screen shake and hit-stop, so
// this file stays free of DOM/audio imports and headless sims just let the
// capped queue fill up harmlessly.
export type GameEvent =
  | { kind: 'shoot'; tower: TowerType | 'hero' }
  | { kind: 'kill'; enemy: EnemyType }
  | { kind: 'bossKill' }
  | { kind: 'leak'; enemy: EnemyType; x: number; y: number }
  | { kind: 'place' }
  | { kind: 'upgrade' }
  | { kind: 'specialize' }
  | { kind: 'sell' }
  | { kind: 'waveStart'; wave: number; boss: boolean }
  | { kind: 'waveClear'; wave: number }
  | { kind: 'meteor' }
  | { kind: 'freeze' }
  | { kind: 'goldrush' }
  | { kind: 'victory' }
  | { kind: 'defeat' }
  | { kind: 'combo'; combo: number; bonus: number }
  | { kind: 'callEarly'; bonus: number }
  | { kind: 'farmPay'; amount: number; x: number; y: number }
  | { kind: 'clang' }
  | { kind: 'heroLevel'; level: number; x: number; y: number }
  | { kind: 'heroAbility'; ability: HeroAbilityId; x: number; y: number }
  | { kind: 'paragon'; tower: TowerType; x: number; y: number }
  | { kind: 'milestone'; wave: number };

const MAX_EVENTS = 64;
function emit(state: GameState, ev: GameEvent): void {
  if (state.events.length >= MAX_EVENTS) state.events.shift();
  state.events.push(ev);
}

/** UI layer: take and clear the pending event queue. */
export function drainEvents(state: GameState): GameEvent[] {
  if (state.events.length === 0) return [];
  const out = state.events;
  state.events = [];
  return out;
}

// Kill streak: kills within COMBO_WINDOW seconds of each other build the
// combo; milestones pay out bonus gold once per combo.
export const COMBO_WINDOW = 2;
export const COMBO_MILESTONES: Array<{ at: number; bonus: number }> = [
  { at: 10, bonus: 25 },
  { at: 25, bonus: 60 },
  { at: 50, bonus: 150 },
];

// --- Heroes -------------------------------------------------------------------
// Two playable heroes, defined as pure data. The menu choice (persisted in
// meta) reaches the simulation via GameOptions.heroId / GameState.heroId, and
// only the chosen hero can be placed. XP and leveling logic is shared; stats,
// camo sight and abilities are per-hero data. A hero is a one-of-a-kind
// tower-like unit: free to place, cannot be sold, gains XP from kills near it
// and levels up automatically. It never dies, so there is no respawn —
// reposition it between waves for a small gold fee instead.
export type HeroId = 'ember' | 'hoot';
export type HeroAbilityId = 'dash' | 'nova' | 'dilation' | 'swarm';

export interface HeroAbilityDef {
  id: HeroAbilityId;
  name: string;
  icon: string;
  desc: string;
  unlockLevel: number;
  cooldown: number; // seconds
}

export interface HeroDef {
  id: HeroId;
  name: string;
  icon: string;
  title: string;
  blurb: string;
  color: string;      // sprite / UI accent
  boltColor: string;  // projectile tint as an "r,g,b" triplet (render use)
  camoLevel: number;  // sees camo from this level (1 = always)
  camoAuraLevel: number | null; // grants camo detection to nearby towers (null = never)
  range: (level: number) => number; // px
  damage: (level: number) => number;
  fireRate: (level: number) => number; // shots per second
  projectileSpeed: number; // px per second
  abilities: [HeroAbilityDef, HeroAbilityDef];
}

export const HERO_MAX_LEVEL = 10;
export const HERO_MOVE_COST = 15;
export const HERO_CAMO_AURA = 3.5 * TILE;
export const HERO_XP: Record<EnemyType, number> = {
  normal: 5, fast: 5, tank: 12, armored: 9, wraith: 9,
  camo: 9, lead: 12, bat: 7, boss: 45, skyfort: 130, dreadnought: 100,
};

export const HERO_DEFS: Record<HeroId, HeroDef> = {
  ember: {
    id: 'ember',
    name: 'Ember Fox',
    icon: '🦊',
    title: 'the Nine-Tailed',
    blurb: 'Close-range ember bolts. Flame Dash at Lv 3, camo sight at Lv 5, Nine-Tail Nova at Lv 7.',
    color: '#ffb35e',
    boltColor: '255,160,80',
    camoLevel: 5,
    camoAuraLevel: 5,
    range: (l) => (3.1 + l * 0.06) * TILE,
    damage: (l) => 9 + l * 4,
    fireRate: (l) => 1.15 + l * 0.05,
    projectileSpeed: 540,
    abilities: [
      { id: 'dash', name: 'Flame Dash', icon: '🔥', desc: 'AoE burn around the fox.', unlockLevel: 3, cooldown: 18 },
      { id: 'nova', name: 'Nine-Tail Nova', icon: '🦊', desc: 'Big AoE damage + slow around the fox.', unlockLevel: 7, cooldown: 40 },
    ],
  },
  hoot: {
    id: 'hoot',
    name: 'Professor Hoot',
    icon: '🦉',
    title: 'the Wise',
    blurb: 'Long-range magic bolts, sees camo from Lv 1. Time Dilation at Lv 3, Meteor Swarm at Lv 7.',
    color: '#b78cff',
    boltColor: '178,140,255',
    camoLevel: 1,
    camoAuraLevel: null,
    range: (l) => (4.3 + l * 0.07) * TILE,
    damage: (l) => 7 + l * 3.5,
    fireRate: (l) => 0.95 + l * 0.04,
    projectileSpeed: 480,
    abilities: [
      { id: 'dilation', name: 'Time Dilation', icon: '⏳', desc: 'Global slow: every enemy at 50% speed for 4 s.', unlockLevel: 3, cooldown: 35 },
      { id: 'swarm', name: 'Meteor Swarm', icon: '☄️', desc: 'Call down 5 meteors on the leading enemies.', unlockLevel: 7, cooldown: 50 },
    ],
  },
};
export const HERO_ORDER: HeroId[] = ['ember', 'hoot'];

export function heroDef(id: HeroId): HeroDef {
  return HERO_DEFS[id] ?? HERO_DEFS.ember;
}

export function heroXpToNext(level: number): number {
  return 18 + level * 14;
}
export function heroRange(h: Pick<Hero, 'kind' | 'level'>): number {
  return heroDef(h.kind).range(h.level);
}

export interface GameState {
  mapId: string;
  difficulty: DifficultyId;
  mode: ChallengeModeId;                       // challenge mode (menu select)
  heroId: HeroId;                              // chosen hero (menu select) — only this hero is placeable
  waypoints: Array<{ x: number; y: number }>; // derived from mapId, cached per map
  pathCells: ReadonlySet<string>;             // derived from mapId, cached per map
  modifiers: MetaModifiers;                   // meta Knowledge upgrades (passed in)
  daily: DailyModifier | null;                // daily challenge modifier, if any
  gold: number;
  lives: number;
  startLives: number; // lives at run start (medal thresholds)
  wave: number; // wave in progress, or next wave while phase === 'ready'
  phase: Phase;
  endless: boolean;
  time: number;
  score: number; // freeplay/endless score
  enemies: Enemy[];
  towers: Tower[];
  hero: Hero | null;
  projectiles: Projectile[];
  particles: Particle[];
  floaters: Floater[];
  spawnQueue: EnemyType[];
  spawnTimer: number;
  kills: number;
  leaked: number;
  goldEarned: number;  // total gold gained during the run (not starting gold)
  camoKills: number;   // quest tracking: camo shades defeated
  farmGold: number;    // quest tracking: gold paid out by Sunbloom Farms
  bossKills: number;   // quest tracking: bosses/blimps defeated
  bestCombo: number;
  towersBuilt: number;
  nextId: number;
  message: string;
  specialCd: Record<SpecialId, number>; // seconds remaining
  lightning: Lightning[];
  specialFx: SpecialFx[];
  events: GameEvent[]; // drained by the UI layer; capped at MAX_EVENTS
  combo: number;
  comboTimer: number; // seconds left in the current combo window
  comboNext: number; // index of the next milestone in COMBO_MILESTONES
  earlyPending: boolean; // an early-called wave is still merging into this one
  blitzTimer: number; // Blitz mode: seconds toward the next auto early-call
}

export interface GameOptions {
  modifiers?: MetaModifiers;
  daily?: DailyModifier | null;
  mode?: ChallengeModeId;
  heroId?: HeroId;
}

export function createGame(
  mapId: string = 'meadow',
  difficulty: DifficultyId = 'normal',
  options: GameOptions = {},
): GameState {
  const map = getMap(mapId) ?? MAPS.meadow;
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal;
  const modifiers = options.modifiers ?? NO_MODIFIERS;
  const daily = options.daily ?? null;
  const mode = options.mode ?? 'none';
  const modeDef = CHALLENGE_MODES[mode] ?? CHALLENGE_MODES.none;
  const startLives = modeDef.livesOverride ?? Math.max(5, START_LIVES + diff.livesBonus + modifiers.lives);
  const sandbox = mode === 'sandbox';
  return {
    mapId: map.id,
    difficulty: diff.id,
    mode: modeDef.id,
    heroId: options.heroId === 'hoot' ? 'hoot' : 'ember',
    waypoints: waypointsFor(map.id),
    pathCells: pathCellsFor(map.id),
    modifiers,
    daily,
    gold: sandbox ? 10000 : Math.round(START_GOLD * diff.goldMult) + modifiers.startGold + (daily?.startGold ?? 0) + (map.startGoldBonus ?? 0),
    lives: sandbox ? 999 : startLives,
    startLives: sandbox ? 999 : startLives,
    wave: 1,
    phase: 'ready',
    endless: false,
    time: 0,
    score: 0,
    enemies: [],
    towers: [],
    hero: null,
    projectiles: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    kills: 0,
    leaked: 0,
    goldEarned: 0,
    camoKills: 0,
    farmGold: 0,
    bossKills: 0,
    bestCombo: 0,
    towersBuilt: 0,
    nextId: 1,
    message: sandbox
      ? `${map.name} · Sandbox — infinite gold & lives. Spawn test enemies from the panel.`
      : modeDef.id !== 'none'
        ? `${map.name} · ${diff.name} · ${modeDef.icon} ${modeDef.name} — ${modeDef.desc}`
        : `${map.name} · ${diff.name} — place towers, then start wave 1.`,
    specialCd: { meteor: 0, freeze: 0, goldrush: 0 },
    lightning: [],
    specialFx: [],
    events: [],
    combo: 0,
    comboTimer: 0,
    comboNext: 0,
    earlyPending: false,
    blitzTimer: 0,
  };
}

// --- Waves ------------------------------------------------------------------

export function hpScale(wave: number): number {
  const endlessExtra = Math.max(0, wave - TOTAL_WAVES) * 0.12;
  return Math.pow(1.26, wave - 1) * (1 + endlessExtra);
}

export function waveComposition(
  wave: number,
  difficulty: DifficultyId = 'normal',
  daily: DailyModifier | null = null,
): EnemyType[] {
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.normal;
  const bossWave =
    wave % 5 === 0 || (daily !== null && daily.bossEvery > 0 && wave % daily.bossEvery === 0);
  const count = 7 + wave + Math.floor(wave / 3) + Math.max(0, wave - TOTAL_WAVES)
    + (wave <= 3 ? 5 - wave : 0); // denser opening waves: constant popping from wave 1
  let list: EnemyType[] = [];
  for (let i = 0; i < count; i++) {
    if (wave >= 4 && i % 6 === 5) list.push('tank');
    else if (wave >= 6 && i % 8 === 6) list.push('wraith');
    else if (wave >= 7 && i % 7 === 3) list.push('armored');
    else if (wave >= 6 && i % 9 === 7) list.push('camo');
    else if (wave >= 8 && i % 11 === 9) list.push('lead');
    else if (wave >= 7 && i % 10 === 8) list.push('bat');
    else if (wave >= 2 && i % 3 === 2) list.push('fast');
    else list.push('normal');
  }
  // Hard difficulty mixes extra specials into the fodder (deterministic).
  if (diff.specialBoost > 0 && wave >= 6) {
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t !== 'normal' && t !== 'fast') continue;
      n += 1;
      if (wave >= 8 && n % 7 === 0) list[i] = 'lead';
      else if (wave >= 7 && n % 6 === 0) list[i] = 'bat';
      else if (n % 5 === 0) list[i] = 'camo';
    }
  }
  // Daily challenge overrides.
  if (daily) {
    if (daily.batMult > 1) {
      const out: EnemyType[] = [];
      for (const t of list) {
        out.push(t);
        if (t === 'bat') for (let k = 1; k < daily.batMult; k++) out.push('bat');
      }
      list = out;
    }
    if (daily.extraCamo > 0 && wave >= 4) {
      const every = Math.max(2, Math.round(1 / daily.extraCamo));
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t !== 'normal' && t !== 'fast') continue;
        n += 1;
        if (n % every === 0) list[i] = 'camo';
      }
    }
    if (daily.extraLead > 0 && wave >= 6) {
      const every = Math.max(2, Math.round(1 / daily.extraLead));
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t !== 'normal' && t !== 'fast') continue;
        n += 1;
        if (n % every === 0) list[i] = 'lead';
      }
    }
  }
  if (bossWave) {
    // Trim the escort a little and send the boss last.
    list.splice(Math.max(0, list.length - 4), 4);
    list.push('boss');
    // Blimp-class escorts on the regular 5-wave cadence: the Iron Dreadnought
    // from wave 10, the Skyfort from wave 15. Wave 20 fields boss + both
    // blimps (this replaces the old double boss). Daily "boss rush" extra
    // bosses stay plain bosses.
    if (wave % 5 === 0 && wave >= 10) list.push('dreadnought');
    if (wave % 5 === 0 && wave >= 15) list.push('skyfort');
  }
  return list;
}

export function enemiesRemaining(state: GameState): number {
  return state.enemies.length + state.spawnQueue.length;
}

export function startWave(state: GameState): boolean {
  if (state.phase !== 'ready') return false;
  state.spawnQueue = waveComposition(state.wave, state.difficulty, state.daily);
  state.spawnTimer = 0;
  state.blitzTimer = 0; // Blitz auto-call counts from the start of each wave
  state.phase = 'wave';
  state.message =
    state.wave >= TOTAL_WAVES && !state.endless
      ? 'Final wave — the Iron Dreadnought and the Skyfort are coming!'
      : state.wave % 5 === 0
        ? `Wave ${state.wave} — something big is coming…`
        : `Wave ${state.wave} incoming!`;
  emit(state, { kind: 'waveStart', wave: state.wave, boss: state.wave % 5 === 0 });
  return true;
}

/** Bonus gold for calling the next wave while the current one is still active. */
export function callEarlyBonus(state: GameState): number {
  const modeMult = CHALLENGE_MODES[state.mode]?.rewardMult ?? 1;
  return Math.round((enemiesRemaining(state) * 3 + 8) * modeMult);
}

export function canCallEarly(state: GameState): boolean {
  if (state.phase !== 'wave' || state.earlyPending) return false;
  if (!state.endless && state.wave >= TOTAL_WAVES) return false; // don't skip the victory
  return enemiesRemaining(state) > 0;
}

/**
 * Call the next wave early: its composition is appended to the current spawn
 * queue and the wave counter advances immediately, so the normal wave-cleared
 * check still lands on the right number. Grants bonus gold proportional to
 * the enemies still remaining. One early call at a time (earlyPending).
 */
export function callWaveEarly(state: GameState): boolean {
  if (!canCallEarly(state)) return false;
  const bonus = callEarlyBonus(state);
  addGold(state, bonus);
  state.wave += 1;
  state.spawnQueue.push(...waveComposition(state.wave, state.difficulty, state.daily));
  state.earlyPending = true;
  state.message = `Wave ${state.wave} called early! +${bonus} bonus gold.`;
  addFloater(state, WIDTH - 90, 60, `+${bonus} ⚡`, '#ffd97a');
  emit(state, { kind: 'callEarly', bonus });
  return true;
}

export function continueEndless(state: GameState): void {
  if (state.phase !== 'won') return;
  state.endless = true;
  state.wave += 1; // victory leaves wave at TOTAL_WAVES; endless starts beyond it
  state.phase = 'ready';
  state.message = 'Freeplay — endless waves, scaling enemies. How high can you score?';
}

// --- Towers -----------------------------------------------------------------

export interface TowerStats {
  range: number; // px
  damage: number;
  fireRate: number;
  splash: number; // px
  slowFactor: number;
  slowDuration: number;
  chain: number;
  chainFalloff: number;
  critChance: number;
  critMult: number;
  poisonDps: number;
  poisonDuration: number;
  pierceArmor: boolean;
  stun: number;
  acid: boolean;
  auraDps: number; // blizzard aura damage per second (0 = none)
}

export function towerStats(type: TowerType, level: number, spec: SpecId | null = null, paragon = false): TowerStats {
  const def = TOWER_DEFS[type];
  const lvl = Math.min(level, 3) - 1; // Lv4 power comes from the specialization
  const st: TowerStats = {
    range: def.range * TILE * (1 + lvl * 0.1),
    damage: def.damage * Math.pow(1.75, lvl),
    fireRate: def.fireRate * (1 + lvl * 0.12),
    splash: def.splash * TILE * (1 + lvl * 0.15),
    slowFactor: def.slowFactor,
    slowDuration: def.slowDuration,
    chain: def.chain + (type === 'tesla' ? lvl : 0),
    chainFalloff: 0.65,
    critChance: def.critChance,
    critMult: def.critMult,
    poisonDps: def.poisonDps * Math.pow(1.75, lvl),
    poisonDuration: def.poisonDuration,
    pierceArmor: false,
    stun: 0,
    acid: false,
    auraDps: 0,
  };
  switch (spec) {
    case 'rapid': st.fireRate *= 1.9; st.damage *= 0.85; break;
    case 'piercing': st.damage *= 1.7; st.pierceArmor = true; break;
    case 'cluster': st.splash *= 1.55; st.fireRate *= 1.25; break;
    case 'siege': st.damage *= 2.2; st.splash *= 1.2; st.fireRate *= 0.75; st.pierceArmor = true; break;
    case 'deepfreeze': st.slowFactor = 0.28; st.slowDuration = 3; st.damage *= 1.6; break;
    case 'blizzard': st.auraDps = 26; st.slowFactor = 0.62; st.slowDuration = 1.2; break;
    case 'storm': st.chain += 3; st.chainFalloff = 0.86; break;
    case 'overcharge': st.damage *= 2.1; st.fireRate *= 0.82; st.stun = 0.45; break;
    case 'deadeye': st.critChance = 0.5; st.critMult = 3.5; break;
    case 'railgun': st.damage *= 1.8; st.range *= 1.15; st.splash = 0.7 * TILE; st.fireRate *= 0.72; st.pierceArmor = true; break;
    case 'plague': st.poisonDps *= 1.45; st.poisonDuration = 4; break;
    case 'acid': st.damage *= 3; st.poisonDps *= 1.8; st.acid = true; break;
    case 'harvest': case 'bank': break; // economy specs — yield lives in farmYield()
    case 'warsong': case 'lullaby': break; // bard specs — auras live in bardBuffsFor()
    case null: break;
  }
  if (paragon) {
    // Paragon: massive multipliers on top of the Lv4 specialization.
    const pg = PARAGON_DEFS[type];
    st.damage *= pg.damageMult;
    st.fireRate *= pg.fireRateMult;
    st.range *= pg.rangeMult;
    if (pg.splashMult) st.splash *= pg.splashMult;
    if (pg.chainBonus) { st.chain += pg.chainBonus; st.chainFalloff = Math.max(st.chainFalloff, 0.9); }
    if (pg.critChance !== undefined) st.critChance = Math.max(st.critChance, pg.critChance);
    if (pg.critMult !== undefined) st.critMult = Math.max(st.critMult, pg.critMult);
    if (pg.poisonMult) st.poisonDps *= pg.poisonMult;
    if (pg.slowFactor !== undefined) st.slowFactor = Math.min(st.slowFactor, pg.slowFactor);
    if (pg.slowDuration !== undefined) st.slowDuration = Math.max(st.slowDuration, pg.slowDuration);
    if (pg.pierceArmor) st.pierceArmor = true;
    if (pg.acid) st.acid = true;
  }
  return st;
}

/** Build cost after meta Knowledge discounts. */
export function towerCost(state: GameState, type: TowerType): number {
  return Math.max(1, Math.round(TOWER_DEFS[type].cost * state.modifiers.costMult));
}

export function upgradeCost(state: GameState, tower: Tower): number | null {
  if (tower.level >= 3) return null; // Lv3 -> choose a specialization instead
  const base = TOWER_DEFS[tower.type].cost;
  return Math.max(1, Math.round(base * (tower.level === 1 ? 0.8 : 1.25) * state.modifiers.costMult));
}

export function specCost(state: GameState, tower: Tower): number {
  return Math.max(1, Math.round(TOWER_DEFS[tower.type].cost * 2.6 * state.modifiers.costMult));
}

export function canSpecialize(tower: Tower): boolean {
  return tower.level === 3 && tower.spec === null;
}

/** Challenge-mode build restrictions (Purist bans non-combat towers). */
export function modeAllowsTower(state: GameState, type: TowerType): boolean {
  if (state.mode === 'purist' && (type === 'farm' || type === 'bard')) return false;
  return true;
}

// --- Paragon ascension ----------------------------------------------------------

export function paragonCost(state: GameState, type: TowerType): number {
  return Math.max(1, Math.round(PARAGON_DEFS[type].cost * state.modifiers.costMult));
}

export interface ParagonCheck {
  /** Tower is Lv4 with a chosen specialization. */
  specialized: boolean;
  /** Other same-type towers available to consume. */
  others: number;
  othersNeeded: number;
  /** A paragon of this type already exists. */
  alreadyParagon: boolean;
  cost: number;
  affordable: boolean;
  ok: boolean;
}

/** Requirements checklist for the tower panel UI. */
export function paragonCheck(state: GameState, tower: Tower): ParagonCheck {
  const specialized = tower.level >= MAX_LEVEL && tower.spec !== null && !tower.paragon;
  const others = state.towers.filter((t) => t.type === tower.type && t.id !== tower.id && !t.paragon).length;
  const alreadyParagon = state.towers.some((t) => t.type === tower.type && t.paragon && t.id !== tower.id);
  const cost = paragonCost(state, tower.type);
  const affordable = state.gold >= cost;
  const ok =
    specialized &&
    others >= PARAGON_CONSUMES &&
    !alreadyParagon &&
    affordable &&
    state.phase !== 'over' &&
    state.phase !== 'won';
  return { specialized, others, othersNeeded: PARAGON_CONSUMES, alreadyParagon, cost, affordable, ok };
}

export function canAscend(state: GameState, tower: Tower): boolean {
  return paragonCheck(state, tower).ok;
}

/**
 * Ascend a Lv4 specialized tower to its Paragon form: pays the (huge) cost and
 * consumes the two lowest-invested other towers of the same type. The paragon
 * keeps the tower's position, spec and kill count, and counts as one tower.
 */
export function ascendTower(state: GameState, tower: Tower): boolean {
  if (!canAscend(state, tower)) return false;
  const cost = paragonCost(state, tower.type);
  state.gold -= cost;
  tower.invested += cost;
  // Consume the two weakest other towers of this type (lowest level, then invested).
  const consumed = state.towers
    .filter((t) => t.type === tower.type && t.id !== tower.id && t !== tower && !t.paragon)
    .sort((a, b) => a.level - b.level || a.invested - b.invested)
    .slice(0, PARAGON_CONSUMES);
  const consumedIds = new Set(consumed.map((t) => t.id));
  state.towers = state.towers.filter((t) => !consumedIds.has(t.id));
  tower.paragon = true;
  const def = PARAGON_DEFS[tower.type];
  burst(state, tower.x, tower.y, '#ffd97a', 40, 130);
  burst(state, tower.x, tower.y, TOWER_DEFS[tower.type].color, 26, 100);
  addFloater(state, tower.x, tower.y - 34, `${def.icon} ${def.name}!`, '#ffd97a');
  state.message = `${TOWER_DEFS[tower.type].name} ascended to ${def.name} — ${def.desc}`;
  emit(state, { kind: 'paragon', tower: tower.type, x: tower.x, y: tower.y });
  return true;
}

export function sellValue(tower: Tower): number {
  return Math.floor(tower.invested * 0.7);
}

export function cycleTargeting(tower: Tower): TargetMode {
  const i = TARGET_MODES.indexOf(tower.targeting);
  tower.targeting = TARGET_MODES[(i + 1) % TARGET_MODES.length];
  return tower.targeting;
}

/** Can this tower perceive this enemy (camo detection + flying restrictions)? */
export function canTowerTarget(state: GameState, tower: Tower, e: Enemy): boolean {
  const def = ENEMY_DEFS[e.type];
  // Paragons rise above type limits: they hit flying and always see camo.
  if (tower.paragon) return true;
  if (def.flying && (tower.type === 'cannon' || tower.type === 'alchemist')) return false;
  if (def.camo && !towerCanSee(state, tower)) return false;
  return true;
}

/** Camo detection: snipers always; tesla/frost at Lv3+ or specced; arrow Lv3+
 *  with the Keen Eyes knowledge; hero camo aura (per-hero data); Lullaby bard
 *  aura; paragons. */
export function towerCanSee(state: GameState, tower: Tower): boolean {
  if (tower.paragon) return true;
  if (tower.type === 'sniper') return true;
  if (tower.type === 'arrow' && tower.level >= 3 && state.modifiers.arrowCamo) return true;
  if ((tower.type === 'tesla' || tower.type === 'frost') && (tower.level >= 3 || tower.spec !== null)) return true;
  const h = state.hero;
  if (h) {
    const hd = heroDef(h.kind);
    if (hd.camoAuraLevel !== null && h.level >= hd.camoAuraLevel &&
        Math.hypot(h.x - tower.x, h.y - tower.y) <= HERO_CAMO_AURA) return true;
  }
  // Lullaby bards grant camo detection to towers inside their aura.
  for (const b of state.towers) {
    if (b.type !== 'bard' || b.spec !== 'lullaby' || b.id === tower.id) continue;
    if (Math.hypot(b.x - tower.x, b.y - tower.y) <= towerStats('bard', b.level, b.spec, b.paragon).range) return true;
  }
  return false;
}

// --- Bard Sprite (support auras) ------------------------------------------------

export interface BardBuffs {
  rate: number;  // additive fire-rate bonus (0.15 = +15%)
  range: number; // additive range bonus
  damage: number; // additive damage bonus (War Song)
  crit: number;  // additive crit chance (War Song)
  camo: boolean; // camo detection grant (Lullaby)
}

/** Buffs a tower receives from nearby Bard Sprites (excluding itself). */
export function bardBuffsFor(state: GameState, tower: Tower): BardBuffs {
  const out: BardBuffs = { rate: 0, range: 0, damage: 0, crit: 0, camo: false };
  for (const b of state.towers) {
    if (b.type !== 'bard' || b.id === tower.id) continue;
    const aura = towerStats('bard', b.level, b.spec, b.paragon).range;
    if (Math.hypot(b.x - tower.x, b.y - tower.y) > aura) continue;
    const lvl = Math.min(b.level, 3) - 1;
    out.rate += [0.15, 0.22, 0.3][lvl];
    out.range += [0, 0.06, 0.12][lvl];
    if (b.spec === 'warsong') {
      out.damage += 0.2;
      out.crit += 0.1;
    }
    if (b.spec === 'lullaby') out.camo = true;
    if (b.paragon) {
      // Siren Eternal: overwhelming song.
      out.rate += 0.25;
      out.range += 0.15;
      out.damage += 0.15;
      out.crit += 0.1;
      out.camo = true;
    }
  }
  // Caps keep stacking bards from trivializing balance.
  out.rate = Math.min(out.rate, 0.6);
  out.range = Math.min(out.range, 0.25);
  out.damage = Math.min(out.damage, 0.4);
  out.crit = Math.min(out.crit, 0.25);
  return out;
}

/** Tower stats with all Bard Sprite auras applied (used by the sim + UI). */
export function effectiveTowerStats(state: GameState, tower: Tower): TowerStats {
  const st = towerStats(tower.type, tower.level, tower.spec, tower.paragon);
  if (tower.type === 'bard' || tower.type === 'farm') return st;
  const b = bardBuffsFor(state, tower);
  if (b.rate === 0 && b.range === 0 && b.damage === 0 && b.crit === 0) return st;
  st.fireRate *= 1 + b.rate;
  st.range *= 1 + b.range;
  st.damage *= 1 + b.damage;
  st.critChance = Math.min(0.75, st.critChance + b.crit);
  return st;
}

// --- Sunbloom Farm (economy) ---------------------------------------------------

export interface FarmYield {
  base: number; // flat gold per wave
  interest: number; // gold from banked interest this wave
  rate: number; // effective interest fraction
  cap: number; // effective interest cap
  bloomChance: number; // harvest spec: chance of a golden bloom (double base)
  total: number; // base + interest (before any bloom)
}

export function farmYield(state: GameState, tower: Tower): FarmYield {
  const def = TOWER_DEFS.farm;
  const lvl = Math.min(tower.level, 3) - 1;
  const levelMult = [1, 1.5, 2.2][lvl];
  let base = (def.income ?? 0) * levelMult * state.modifiers.farmMult * (state.daily?.farmMult ?? 1);
  let rate = (def.interest ?? 0) + state.modifiers.interestBonus;
  let cap = def.interestCap ?? 0;
  let bloomChance = 0;
  if (tower.spec === 'harvest') {
    base *= 1.7;
    bloomChance = 0.3;
  } else if (tower.spec === 'bank') {
    rate *= 2.5;
    cap *= 3;
  }
  if (tower.paragon) {
    // Midas Grove: triple payout, double interest on triple the bank.
    base *= 3;
    rate *= 2;
    cap *= 3;
  }
  const interest = Math.floor(Math.min(state.gold, cap) * rate);
  const roundedBase = Math.round(base);
  return { base: roundedBase, interest, rate, cap, bloomChance, total: roundedBase + interest };
}

export function towerAt(state: GameState, col: number, row: number): Tower | undefined {
  return state.towers.find((t) => t.col === col && t.row === row);
}

export function canPlace(state: GameState, col: number, row: number): boolean {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
  if (state.pathCells.has(`${col},${row}`)) return false;
  return !towerAt(state, col, row);
}

export function placeTower(state: GameState, type: TowerType, col: number, row: number): Tower | null {
  const cost = towerCost(state, type);
  if (!canPlace(state, col, row) || state.gold < cost) return null;
  if (state.phase === 'over' || state.phase === 'won') return null;
  if (!modeAllowsTower(state, type)) {
    state.message = '🚫 Purist mode: Sunbloom Farms and Bard Sprites are banned — pure defense only.';
    return null;
  }
  state.gold -= cost;
  const tower: Tower = {
    id: state.nextId++,
    type,
    col,
    row,
    x: col * TILE + TILE / 2,
    y: row * TILE + TILE / 2,
    level: 1,
    cooldown: 0,
    angle: -Math.PI / 2,
    invested: cost,
    kills: 0,
    spec: null,
    paragon: false,
    auraTimer: 0,
    targeting: 'first',
  };
  state.towers.push(tower);
  state.towersBuilt += 1;
  burst(state, tower.x, tower.y, TOWER_DEFS[type].color, 10, 60);
  emit(state, { kind: 'place' });
  return tower;
}

export function upgradeTower(state: GameState, tower: Tower): boolean {
  const cost = upgradeCost(state, tower);
  if (cost === null || state.gold < cost) return false;
  state.gold -= cost;
  tower.invested += cost;
  tower.level += 1;
  burst(state, tower.x, tower.y, '#ffd97a', 16, 80);
  addFloater(state, tower.x, tower.y - 26, `Lv ${tower.level}`, '#ffd97a');
  emit(state, { kind: 'upgrade' });
  return true;
}

export function specializeTower(state: GameState, tower: Tower, spec: SpecId): boolean {
  if (!canSpecialize(tower)) return false;
  if (!SPEC_DEFS[tower.type].some((d) => d.id === spec)) return false;
  const cost = specCost(state, tower);
  if (state.gold < cost) return false;
  state.gold -= cost;
  tower.invested += cost;
  tower.spec = spec;
  tower.level = MAX_LEVEL;
  const def = SPEC_DEFS[tower.type].find((d) => d.id === spec)!;
  burst(state, tower.x, tower.y, TOWER_DEFS[tower.type].color, 30, 110);
  burst(state, tower.x, tower.y, '#ffd97a', 18, 80);
  addFloater(state, tower.x, tower.y - 30, `${def.icon} ${def.name}!`, '#ffd97a');
  state.message = `${TOWER_DEFS[tower.type].name} specialized: ${def.name}.`;
  emit(state, { kind: 'specialize' });
  return true;
}

// --- Hero ---------------------------------------------------------------------

export function placeHero(state: GameState, col: number, row: number): boolean {
  if (state.hero) return false;
  if (state.phase === 'over' || state.phase === 'won') return false;
  if (!canPlace(state, col, row)) return false;
  const def = heroDef(state.heroId);
  state.hero = {
    id: state.nextId++,
    kind: def.id,
    col,
    row,
    x: col * TILE + TILE / 2,
    y: row * TILE + TILE / 2,
    level: 1,
    xp: 0,
    kills: 0,
    cooldown: 0,
    angle: -Math.PI / 2,
    abilityCd: [0, 0],
  };
  burst(state, state.hero.x, state.hero.y, def.color, 18, 80);
  addFloater(state, state.hero.x, state.hero.y - 30, `${def.icon} ${def.name}!`, def.color);
  state.message = `${def.name} joins the defense! Kills near it grant XP.`;
  emit(state, { kind: 'place' });
  return true;
}

/** Reposition the hero between waves for a small fee. The hero cannot be sold. */
export function moveHero(state: GameState, col: number, row: number): boolean {
  const h = state.hero;
  if (!h) return false;
  if (state.phase !== 'ready') return false;
  const def = heroDef(h.kind);
  if (h.col === col && h.row === row) {
    // Tapping the hero's own cell must not charge the move fee.
    state.message = `${def.name} is already on that cell.`;
    return false;
  }
  if (state.gold < HERO_MOVE_COST) return false;
  if (!canPlace(state, col, row)) return false;
  state.gold -= HERO_MOVE_COST;
  h.col = col;
  h.row = row;
  h.x = col * TILE + TILE / 2;
  h.y = row * TILE + TILE / 2;
  burst(state, h.x, h.y, def.color, 12, 60);
  state.message = `${def.name} repositioned (−${HERO_MOVE_COST} gold).`;
  emit(state, { kind: 'place' });
  return true;
}

export function castHeroAbility(state: GameState, id: HeroAbilityId): boolean {
  const h = state.hero;
  if (!h) return false;
  if (state.phase === 'over' || state.phase === 'won') return false;
  const def = heroDef(h.kind);
  const slot = def.abilities.findIndex((a) => a.id === id);
  if (slot < 0) return false; // ability belongs to the other hero
  const ability = def.abilities[slot];
  if (h.level < ability.unlockLevel || h.abilityCd[slot] > 0) return false;
  h.abilityCd[slot] = ability.cooldown;
  if (id === 'dash') {
    const radius = 2.3 * TILE;
    const dmg = 26 + h.level * 9;
    state.specialFx.push({ kind: 'herodash', x: h.x, y: h.y, radius, life: 0, maxLife: 0.7 });
    burst(state, h.x, h.y, '#ffb35e', 30, 150);
    burst(state, h.x, h.y, '#ff7a5e', 16, 90);
    for (const e of [...state.enemies]) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - h.x, e.y - h.y) > radius + e.radius * 0.5) continue;
      if (ENEMY_DEFS[e.type].camo && h.level < def.camoLevel) continue;
      damageEnemy(state, e, dmg, 'hero', h.id, {});
      if (e.alive) applyPoison(e, 8 + h.level * 2, 3, h.id, state.time, true); // lingering burn
    }
    state.enemies = state.enemies.filter((e) => e.alive);
    state.message = 'Flame Dash! Everything near the fox burns.';
    emit(state, { kind: 'heroAbility', ability: 'dash', x: h.x, y: h.y });
    return true;
  }
  if (id === 'nova') {
    const radius = 3.4 * TILE;
    const dmg = 70 + h.level * 16;
    state.specialFx.push({ kind: 'heronova', x: h.x, y: h.y, radius, life: 0, maxLife: 0.9 });
    burst(state, h.x, h.y, '#ffd97a', 40, 190);
    burst(state, h.x, h.y, '#ff9a5e', 24, 130);
    for (const e of [...state.enemies]) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - h.x, e.y - h.y) > radius + e.radius * 0.5) continue;
      if (ENEMY_DEFS[e.type].camo && h.level < def.camoLevel) continue;
      const current = state.time < e.slowUntil ? e.slowFactor : 1;
      e.slowFactor = Math.min(current, 0.45);
      e.slowUntil = Math.max(e.slowUntil, state.time + 2.5);
      damageEnemy(state, e, dmg, 'hero', h.id, {});
    }
    state.enemies = state.enemies.filter((e) => e.alive);
    state.message = 'Nine-Tail Nova! A blazing wave slows everything nearby.';
    emit(state, { kind: 'heroAbility', ability: 'nova', x: h.x, y: h.y });
    return true;
  }
  if (id === 'dilation') {
    // Time Dilation: global 50% slow for 4 s (heavies resist partially).
    state.specialFx.push({ kind: 'dilation', x: WIDTH / 2, y: HEIGHT / 2, radius: WIDTH, life: 0, maxLife: 1.2 });
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const factor = HEAVY_ENEMIES.has(e.type) ? 0.7 : 0.5;
      const current = state.time < e.slowUntil ? e.slowFactor : 1;
      e.slowFactor = Math.min(current, factor);
      e.slowUntil = Math.max(e.slowUntil, state.time + 4);
      burst(state, e.x, e.y, '#cdb0ff', 4, 40);
    }
    state.message = 'Time Dilation! Everything crawls at half speed.';
    emit(state, { kind: 'heroAbility', ability: 'dilation', x: h.x, y: h.y });
    return true;
  }
  // 'swarm': Meteor Swarm — 5 meteors on the leading enemies (arcane damage).
  const dmg = 55 + h.level * 13;
  const radius = 1.7 * TILE;
  const living = state.enemies.filter((e) => e.alive).sort((a, b) => b.travelled - a.travelled);
  const spots: Array<{ x: number; y: number }> = [];
  if (living.length > 0) {
    for (let i = 0; i < 5; i++) {
      const e = living[Math.min(living.length - 1, Math.floor((i * living.length) / 5))];
      spots.push({ x: e.x, y: e.y });
    }
  } else {
    // No enemies on the field: rain along the road ahead.
    const wps = state.waypoints;
    for (let i = 0; i < 5; i++) {
      const wp = wps[Math.min(wps.length - 1, 1 + i)];
      spots.push({ x: wp.x, y: wp.y });
    }
  }
  for (const s of spots) {
    state.specialFx.push({ kind: 'meteor', x: s.x, y: s.y, radius, life: 0, maxLife: 0.9 });
    burst(state, s.x, s.y, '#cdb0ff', 20, 120);
    burst(state, s.x, s.y, '#ffb35e', 10, 80);
    for (const e of [...state.enemies]) {
      if (e.alive && Math.hypot(e.x - s.x, e.y - s.y) <= radius + e.radius * 0.5) {
        damageEnemy(state, e, dmg, 'hero', h.id, { pierceArmor: true });
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.alive);
  state.message = 'Meteor Swarm! Five meteors rain down on the horde.';
  emit(state, { kind: 'heroAbility', ability: 'swarm', x: h.x, y: h.y });
  return true;
}

// --- Special abilities --------------------------------------------------------

export function meteorDamage(state: GameState): number {
  return Math.round(240 + state.wave * 42);
}
export function goldRushAmount(state: GameState): number {
  const base = 110 + state.wave * 12;
  // Bank-spec farms amplify the royal treasury's gold rush.
  const banks = state.towers.filter((t) => t.type === 'farm' && t.spec === 'bank').length;
  return Math.round(base * (1 + 0.25 * banks));
}

export function castSpecial(state: GameState, id: SpecialId, x = 0, y = 0): boolean {
  if (state.phase === 'over' || state.phase === 'won') return false;
  if (state.specialCd[id] > 0) return false;
  state.specialCd[id] = SPECIAL_DEFS[id].cooldown * state.modifiers.specialCdMult;
  if (id === 'meteor') {
    const dmg = meteorDamage(state);
    state.specialFx.push({ kind: 'meteor', x, y, radius: METEOR_RADIUS, life: 0, maxLife: 0.9 });
    burst(state, x, y, '#ffb35e', 42, 190);
    burst(state, x, y, '#ff7a5e', 24, 120);
    addFloater(state, x, y - METEOR_RADIUS * 0.5, '☄️', '#ffb35e');
    for (const e of [...state.enemies]) {
      if (e.alive && Math.hypot(e.x - x, e.y - y) <= METEOR_RADIUS + e.radius * 0.5) {
        damageEnemy(state, e, dmg, 'cannon', -1, { pierceArmor: true });
      }
    }
    state.enemies = state.enemies.filter((e) => e.alive);
    state.message = 'Meteor strike!';
    emit(state, { kind: 'meteor' });
  } else if (id === 'freeze') {
    state.specialFx.push({ kind: 'freeze', x: WIDTH / 2, y: HEIGHT / 2, radius: WIDTH, life: 0, maxLife: 1.1 });
    for (const e of state.enemies) {
      if (!e.alive) continue;
      e.frozenUntil = Math.max(e.frozenUntil, state.time + (HEAVY_ENEMIES.has(e.type) ? 1.6 : 3));
      burst(state, e.x, e.y, '#bdf0ff', 6, 50);
    }
    state.message = 'Freeze wave — everything stops!';
    emit(state, { kind: 'freeze' });
  } else {
    const amount = goldRushAmount(state);
    addGold(state, amount);
    state.specialFx.push({ kind: 'goldrush', x: WIDTH - 60, y: 50, radius: 90, life: 0, maxLife: 1 });
    addFloater(state, WIDTH - 70, 44, `+${amount} 💰`, '#ffd97a');
    state.message = `Gold Rush! +${amount} gold.`;
    emit(state, { kind: 'goldrush' });
  }
  return true;
}

export function sellTower(state: GameState, tower: Tower): void {
  if (tower.paragon) return; // Paragons cannot be sold.
  state.gold += sellValue(tower);
  state.towers = state.towers.filter((t) => t.id !== tower.id);
  burst(state, tower.x, tower.y, '#c9d4e3', 10, 55);
  emit(state, { kind: 'sell' });
}

/**
 * Undo the most recent placement for a full refund. Only valid while the
 * tower is still the last one built, untouched (Lv 1, no spec, no kills) —
 * the UI enforces the 3-second window.
 */
export function undoPlacement(state: GameState, tower: Tower): boolean {
  if (state.towers[state.towers.length - 1]?.id !== tower.id) return false;
  if (tower.level !== 1 || tower.spec !== null || tower.kills > 0) return false;
  state.gold += tower.invested; // full refund (not tracked as gold earned)
  state.towers = state.towers.filter((t) => t.id !== tower.id);
  state.towersBuilt = Math.max(0, state.towersBuilt - 1);
  burst(state, tower.x, tower.y, '#c9d4e3', 8, 50);
  addFloater(state, tower.x, tower.y - 24, `↩ +${tower.invested}`, '#9fe8c0');
  state.message = `${TOWER_DEFS[tower.type].name} placement undone — full refund.`;
  emit(state, { kind: 'sell' });
  return true;
}

// --- Effects ----------------------------------------------------------------

const MAX_PARTICLES = 220; // phone perf cap
const MAX_FLOATERS = 24;

/** Gain gold, tracking it in the run's goldEarned stat. */
function addGold(state: GameState, amount: number): void {
  state.gold += amount;
  if (amount > 0) state.goldEarned += amount;
}

function burst(state: GameState, x: number, y: number, color: string, n: number, speed: number): void {
  const room = MAX_PARTICLES - state.particles.length;
  if (room <= 0) return;
  n = Math.min(n, room);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.4,
      color,
      size: 2 + Math.random() * 2.5,
    });
  }
}

function addFloater(state: GameState, x: number, y: number, text: string, color: string): void {
  if (state.floaters.length >= MAX_FLOATERS) state.floaters.shift();
  state.floaters.push({ x, y, text, color, life: 0 });
}

// --- Simulation -------------------------------------------------------------

function spawnEnemy(state: GameState, type: EnemyType): void {
  const def = ENEMY_DEFS[type];
  const diff = DIFFICULTIES[state.difficulty] ?? DIFFICULTIES.normal;
  const mode = CHALLENGE_MODES[state.mode] ?? CHALLENGE_MODES.none;
  const map = getMap(state.mapId) ?? MAPS.meadow;
  const hp = Math.round(def.hp * hpScale(state.wave) * diff.hpMult * (state.daily?.hpMult ?? 1) * mode.hpMult * (map.enemyHpMult ?? 1));
  const reward = Math.round(def.reward * (1 + (state.wave - 1) * 0.025) * diff.rewardMult * mode.rewardMult);
  // Freeplay pressure: enemies get a little faster every wave past the victory wave.
  const endlessSpeed = 1 + Math.max(0, state.wave - TOTAL_WAVES) * 0.02;
  const wps = state.waypoints;
  state.enemies.push({
    id: state.nextId++,
    type,
    x: wps[0].x,
    y: wps[0].y,
    hp,
    maxHp: hp,
    speed: def.speed * diff.speedMult * (state.daily?.speedMult ?? 1) * mode.speedMult * endlessSpeed * (map.enemySpeedMult ?? 1),
    reward,
    damage: def.damage,
    radius: def.radius,
    armor: def.armor,
    waypoint: 1,
    travelled: 0,
    slowFactor: 1,
    slowUntil: 0,
    shield: Math.round(hp * def.shieldFrac),
    maxShield: Math.round(hp * def.shieldFrac),
    poison: [],
    acidUntil: 0,
    stunUntil: 0,
    frozenUntil: 0,
    alive: true,
  });
}

/**
 * Spawn a blimp's split children directly into state.enemies (not the spawn
 * queue) at the parent's position, so wave-clear logic keeps working: the
 * wave is only cleared once the children are dead too. Child hp is a
 * fraction of the parent's maxHp, so it scales with the wave automatically.
 */
function spawnSplitChild(
  state: GameState, type: EnemyType, parent: Enemy, hpFrac: number, i: number, count: number,
): void {
  const def = ENEMY_DEFS[type];
  const diff = DIFFICULTIES[state.difficulty] ?? DIFFICULTIES.normal;
  const mode = CHALLENGE_MODES[state.mode] ?? CHALLENGE_MODES.none;
  const map = getMap(state.mapId) ?? MAPS.meadow;
  const hp = Math.max(1, Math.round(parent.maxHp * hpFrac));
  const reward = Math.max(1, Math.round(def.reward * (1 + (state.wave - 1) * 0.025) * diff.rewardMult * mode.rewardMult * 0.5));
  const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.9;
  const off = parent.radius * 0.9;
  state.enemies.push({
    id: state.nextId++,
    type,
    x: parent.x + Math.cos(a) * off,
    y: parent.y + Math.sin(a) * off,
    hp,
    maxHp: hp,
    speed: def.speed * diff.speedMult * (state.daily?.speedMult ?? 1) * mode.speedMult * (map.enemySpeedMult ?? 1),
    reward,
    damage: def.damage,
    radius: def.radius,
    armor: def.armor,
    waypoint: parent.waypoint,
    travelled: Math.max(0, parent.travelled - 6 - Math.random() * 10),
    slowFactor: 1,
    slowUntil: 0,
    shield: Math.round(hp * def.shieldFrac),
    maxShield: Math.round(hp * def.shieldFrac),
    poison: [],
    acidUntil: 0,
    stunUntil: 0,
    frozenUntil: 0,
    alive: true,
  });
  burst(state, parent.x, parent.y, def.color, 4, 50);
}

/** Sandbox mode only: spawn a test enemy of the given type immediately. */
export function sandboxSpawn(state: GameState, type: EnemyType): boolean {
  if (state.mode !== 'sandbox') return false;
  if (state.phase === 'over' || state.phase === 'won') return false;
  if (state.enemies.length >= MAX_ENEMIES) return false;
  spawnEnemy(state, type);
  return true;
}

interface DamageOpts { pierceArmor?: boolean; crit?: boolean; isPoison?: boolean; physical?: boolean }

function damageEnemy(
  state: GameState, enemy: Enemy, rawDamage: number, type: TowerType | 'hero', sourceId: number,
  opts: DamageOpts = {},
): void {
  if (!enemy.alive) return;
  // Lead golems shrug off sharp/projectile physical damage entirely.
  if (!opts.isPoison && opts.physical && ENEMY_DEFS[enemy.type].immunePhysical) {
    if (Math.random() < 0.3) addFloater(state, enemy.x, enemy.y - enemy.radius - 10, 'CLANG', '#c9d4e3');
    burst(state, enemy.x, enemy.y, '#e8eef8', 3, 40);
    emit(state, { kind: 'clang' });
    return;
  }
  let dealt = rawDamage;
  if (!opts.isPoison) {
    let armor = enemy.armor;
    if (state.time < enemy.acidUntil) armor = Math.floor(armor / 2);
    if (opts.pierceArmor) armor = 0;
    else if (type === 'cannon') armor = Math.floor(armor / 4);
    dealt = Math.max(1, rawDamage - armor);
  }
  // Wraith shield absorbs first (poison bypasses it — it eats from inside).
  if (enemy.shield > 0 && !opts.isPoison) {
    const absorbed = Math.min(enemy.shield, dealt);
    enemy.shield -= absorbed;
    dealt -= absorbed;
    if (enemy.shield <= 0 && absorbed > 0) burst(state, enemy.x, enemy.y, '#7fe8d8', 10, 70);
  }
  enemy.hp -= dealt;
  if (opts.crit && dealt > 0) {
    addFloater(state, enemy.x, enemy.y - enemy.radius - 16, `CRIT ${Math.round(dealt)}`, '#ffe97a');
  }
  if (enemy.hp <= 0) {
    enemy.alive = false;
    state.kills += 1;
    if (enemy.type === 'camo') state.camoKills += 1;
    if (HEAVY_ENEMIES.has(enemy.type)) state.bossKills += 1;
    addGold(state, enemy.reward);
    state.score += HEAVY_ENEMIES.has(enemy.type) ? enemy.reward * 5 : enemy.reward;
    const source = state.towers.find((t) => t.id === sourceId);
    if (source) source.kills += 1;
    // Hero: kill credit + XP for kills within its range, automatic level-ups.
    const hero = state.hero;
    if (hero) {
      const hdef = heroDef(hero.kind);
      if (sourceId === hero.id) hero.kills += 1;
      if (Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= heroRange(hero) + enemy.radius) {
        hero.xp += Math.round(HERO_XP[enemy.type] * state.modifiers.heroXpMult);
        while (hero.level < HERO_MAX_LEVEL && hero.xp >= heroXpToNext(hero.level)) {
          hero.xp -= heroXpToNext(hero.level);
          hero.level += 1;
          addFloater(state, hero.x, hero.y - 30, `${hdef.icon} Lv ${hero.level}!`, hdef.color);
          burst(state, hero.x, hero.y, hdef.color, 20, 90);
          emit(state, { kind: 'heroLevel', level: hero.level, x: hero.x, y: hero.y });
        }
      }
    }
    addFloater(state, enemy.x, enemy.y - enemy.radius - 4, `+${enemy.reward}`, '#ffd97a');
    const heavy = HEAVY_ENEMIES.has(enemy.type);
    burst(state, enemy.x, enemy.y, ENEMY_DEFS[enemy.type].color, heavy ? 42 : 12, 90);
    if (enemy.type === 'boss') state.message = 'Boss down! The castle cheers.';
    else if (heavy) state.message = 'Blimp down! But it is splitting apart…';
    // Kill streak combo.
    state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
    state.comboTimer = COMBO_WINDOW;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    const milestone = COMBO_MILESTONES[state.comboNext];
    if (milestone && state.combo >= milestone.at) {
      addGold(state, milestone.bonus);
      state.score += milestone.bonus;
      state.comboNext += 1;
      addFloater(state, enemy.x, enemy.y - enemy.radius - 24, `🔥 x${state.combo} +${milestone.bonus}`, '#ffb35e');
      emit(state, { kind: 'combo', combo: state.combo, bonus: milestone.bonus });
    }
    emit(state, { kind: 'kill', enemy: enemy.type });
    if (heavy) emit(state, { kind: 'bossKill' });
    // Blimp-class: spawn split children directly into the enemy list.
    const splits = ENEMY_DEFS[enemy.type].splits;
    if (splits) {
      for (const s of splits) {
        for (let i = 0; i < s.count; i++) spawnSplitChild(state, s.type, enemy, s.hpFrac, i, s.count);
      }
      addFloater(state, enemy.x, enemy.y - enemy.radius - 30, '💥 It splits!', '#ffd97a');
    }
    // Plague: poison jumps to neighbours when its victim dies.
    if (source?.spec === 'plague' && enemy.poison.length > 0) {
      const spreads = enemy.poison.filter((q) => !q.fire);
      if (spreads.length > 0) {
        const spread = Math.max(...spreads.map((q) => q.dps)) * 0.8;
        for (const other of state.enemies) {
          if (!other.alive || other === enemy) continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) > TILE * 1.9) continue;
          if (!canTowerTarget(state, source, other)) continue;
          applyPoison(other, spread, 3, sourceId, state.time);
          burst(state, other.x, other.y, '#9fe05e', 5, 45);
        }
      }
    }
  }
}

function applyPoison(enemy: Enemy, dps: number, duration: number, sourceId: number, now: number, fire = false): void {
  enemy.poison = enemy.poison.filter((q) => q.until > now);
  if (enemy.poison.length >= 6) {
    // Refresh the weakest stack instead of growing without bound.
    const weakest = enemy.poison.reduce((a, b) => (a.dps <= b.dps ? a : b));
    weakest.dps = Math.max(weakest.dps, dps);
    weakest.until = now + duration;
    weakest.sourceId = sourceId;
    weakest.fire = fire;
    return;
  }
  enemy.poison.push({ dps, until: now + duration, sourceId, fire });
}

function hitWithProjectile(state: GameState, p: Projectile, target: Enemy | undefined): void {
  const src = state.towers.find((t) => t.id === p.sourceId);
  const applyHit = (e: Enemy, damage: number) => {
    if (p.slowDuration > 0) {
      const current = state.time < e.slowUntil ? e.slowFactor : 1;
      e.slowFactor = Math.min(current, p.slowFactor);
      e.slowUntil = state.time + p.slowDuration;
      burst(state, e.x, e.y, '#9fe3ff', 5, 45);
    }
    if (p.poisonDps > 0) {
      applyPoison(e, p.poisonDps, p.poisonDuration, p.sourceId, state.time);
      burst(state, e.x, e.y, '#b8f07a', 6, 50);
    }
    if (p.acid) e.acidUntil = state.time + 4;
    const heavy = HEAVY_ENEMIES.has(e.type);
    if (p.stun > 0 && !heavy) e.stunUntil = Math.max(e.stunUntil, state.time + p.stun);
    else if (p.stun > 0) e.stunUntil = Math.max(e.stunUntil, state.time + p.stun * 0.35);
    let dmg = damage;
    let crit = false;
    if (p.critChance > 0 && Math.random() < p.critChance) {
      dmg *= p.critMult;
      crit = true;
      burst(state, e.x, e.y, '#ffe97a', 10, 85);
    }
    damageEnemy(state, e, dmg, p.type, p.sourceId, { pierceArmor: p.pierceArmor, crit, physical: p.physical });
  };

  if (p.splash > 0) {
    burst(state, p.x, p.y, '#f0a35e', 16, 110);
    for (const e of state.enemies) {
      if (!e.alive) continue;
      if (!p.hitsFlying && ENEMY_DEFS[e.type].flying) continue;
      if (src && !canTowerTarget(state, src, e)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= p.splash + e.radius * 0.5) {
        applyHit(e, p.damage * (e === target ? 1 : 0.65));
      }
    }
  } else if (target && target.alive) {
    applyHit(target, p.damage);
    // Tesla chain lightning: jump to nearest unhit enemies.
    if (p.chain > 0) {
      const hit = new Set<number>([target.id]);
      let from = target;
      let dmg = p.damage;
      const points = [{ x: p.x, y: p.y }, { x: target.x, y: target.y }];
      for (let i = 0; i < p.chain; i++) {
        let next: Enemy | undefined;
        let bestD = TILE * 2.1;
        for (const e of state.enemies) {
          if (!e.alive || hit.has(e.id)) continue;
          if (src && !canTowerTarget(state, src, e)) continue;
          const d = Math.hypot(e.x - from.x, e.y - from.y);
          if (d < bestD) { bestD = d; next = e; }
        }
        if (!next) break;
        hit.add(next.id);
        dmg *= p.chainFalloff;
        points.push({ x: next.x, y: next.y });
        burst(state, next.x, next.y, '#cdb0ff', 6, 70);
        damageEnemy(state, next, dmg, p.type, p.sourceId, { pierceArmor: p.pierceArmor });
        from = next;
      }
      if (points.length > 2) state.lightning.push({ points, life: 0 });
    }
  }
}

/** Advance the simulation by dt seconds (call with dt <= ~1/20). */
export function step(state: GameState, dt: number): void {
  if (state.phase === 'over' || state.phase === 'won') {
    updateFx(state, dt);
    return;
  }
  state.time += dt;
  // Sandbox: infinite gold and lives (topped up every tick).
  if (state.mode === 'sandbox') {
    if (state.gold < 10000) state.gold = 10000;
    if (state.lives < 100) state.lives = 100;
  }
  for (const id of SPECIAL_ORDER) state.specialCd[id] = Math.max(0, state.specialCd[id] - dt);

  // Combo window decay.
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) {
      state.combo = 0;
      state.comboNext = 0;
    }
  }

  // Poison ticks (bypasses armor and shields).
  for (const e of state.enemies) {
    if (!e.alive || e.poison.length === 0) continue;
    e.poison = e.poison.filter((q) => q.until > state.time);
    for (const q of e.poison) {
      if (!e.alive) break;
      damageEnemy(state, e, q.dps * dt, 'alchemist', q.sourceId, { isPoison: true });
    }
  }
  state.enemies = state.enemies.filter((e) => e.alive);

  // Spawning
  if (state.phase === 'wave' && state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    // Cap live enemies so late freeplay stays playable on phones; the queue
    // simply waits until there is room.
    if (state.spawnTimer <= 0 && state.enemies.length < MAX_ENEMIES) {
      const type = state.spawnQueue.shift()!;
      spawnEnemy(state, type);
      state.spawnTimer =
        type === 'fast' ? 0.34 :
        type === 'boss' ? 1.4 :
        type === 'skyfort' ? 2.6 :
        type === 'dreadnought' ? 2.2 :
        type === 'wraith' ? 0.55 :
        type === 'camo' ? 0.6 :
        type === 'lead' ? 0.95 :
        type === 'bat' ? 0.42 : 0.62;
    }
  }

  // Enemy movement
  const wps = state.waypoints;
  const castle = wps[wps.length - 1];
  const gateX = Math.min(castle.x, WIDTH - 14);
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const frozen = state.time < e.frozenUntil;
    const stunned = state.time < e.stunUntil;
    const slow = frozen || stunned ? 0 : state.time < e.slowUntil ? e.slowFactor : 1;
    let move = e.speed * slow * dt;
    if (ENEMY_DEFS[e.type].flying) {
      // Sky bats ignore the road: straight line from the portal to the castle.
      const tx = castle.x;
      const ty = castle.y;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= move) {
        e.x = tx;
        e.y = ty;
        e.travelled += dist;
        e.waypoint = wps.length;
      } else {
        e.x += (dx / dist) * move;
        e.y += (dy / dist) * move;
        e.travelled += move;
      }
    } else {
      while (move > 0 && e.waypoint < wps.length) {
        const wp = wps[e.waypoint];
        const dx = wp.x - e.x;
        const dy = wp.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= move) {
          e.x = wp.x;
          e.y = wp.y;
          e.travelled += dist;
          move -= dist;
          e.waypoint += 1;
        } else {
          e.x += (dx / dist) * move;
          e.y += (dy / dist) * move;
          e.travelled += move;
          move = 0;
        }
      }
    }
    if (e.waypoint >= wps.length) {
      e.alive = false;
      state.leaked += 1;
      state.lives -= e.damage;
      addFloater(state, gateX - 20, castle.y - 22, `-${e.damage} ❤`, '#ff7a8a');
      burst(state, gateX, castle.y, '#ff7a8a', 14, 80);
      emit(state, { kind: 'leak', enemy: e.type, x: gateX, y: castle.y });
      if (state.lives <= 0) {
        state.lives = 0;
        state.phase = 'over';
        state.message = 'The castle has fallen.';
        emit(state, { kind: 'defeat' });
      } else {
        state.message = e.type === 'boss' ? 'The boss broke through!' : 'An enemy slipped past!';
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.alive);

  // Towers acquire targets within range according to their targeting mode.
  for (const tower of state.towers) {
    tower.cooldown -= dt;
    const stats = effectiveTowerStats(state, tower);
    // Blizzard aura pulse.
    if (stats.auraDps > 0) {
      tower.auraTimer -= dt;
      if (tower.auraTimer <= 0) {
        tower.auraTimer = 0.5;
        for (const e of state.enemies) {
          if (!e.alive || !canTowerTarget(state, tower, e)) continue;
          if (Math.hypot(e.x - tower.x, e.y - tower.y) <= stats.range + e.radius) {
            const current = state.time < e.slowUntil ? e.slowFactor : 1;
            e.slowFactor = Math.min(current, 0.62);
            e.slowUntil = Math.max(e.slowUntil, state.time + 0.7);
            damageEnemy(state, e, stats.auraDps * 0.5, 'frost', tower.id, {});
          }
        }
        state.enemies = state.enemies.filter((e) => e.alive);
      }
    }
    // Lullaby bard: soothing slow aura over enemies in radius (camo grant
    // for towers lives in towerCanSee).
    if (tower.type === 'bard' && tower.spec === 'lullaby') {
      tower.auraTimer -= dt;
      if (tower.auraTimer <= 0) {
        tower.auraTimer = 0.5;
        for (const e of state.enemies) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - tower.x, e.y - tower.y) > stats.range + e.radius) continue;
          const current = state.time < e.slowUntil ? e.slowFactor : 1;
          e.slowFactor = Math.min(current, 0.72);
          e.slowUntil = Math.max(e.slowUntil, state.time + 0.7);
        }
      }
    }
    // Economy towers (Sunbloom Farm) never attack.
    if (stats.fireRate <= 0 || stats.damage <= 0) continue;
    let best: Enemy | undefined;
    let bestD = 0;
    for (const e of state.enemies) {
      if (!e.alive || !canTowerTarget(state, tower, e)) continue;
      const d = Math.hypot(e.x - tower.x, e.y - tower.y);
      if (d > stats.range + e.radius) continue;
      if (!best) { best = e; bestD = d; continue; }
      switch (tower.targeting) {
        case 'first': if (e.travelled > best.travelled) { best = e; bestD = d; } break;
        case 'last': if (e.travelled < best.travelled) { best = e; bestD = d; } break;
        case 'strong': if (e.hp + e.shield > best.hp + best.shield) { best = e; bestD = d; } break;
        case 'close': if (d < bestD) { best = e; bestD = d; } break;
      }
    }
    if (best) {
      tower.angle = Math.atan2(best.y - tower.y, best.x - tower.x);
      if (tower.cooldown <= 0) {
        const def = TOWER_DEFS[tower.type];
        tower.cooldown = 1 / stats.fireRate;
        if (state.projectiles.length < MAX_PROJECTILES) {
          state.projectiles.push({
            x: tower.x + Math.cos(tower.angle) * 16,
            y: tower.y + Math.sin(tower.angle) * 16,
            targetId: best.id,
            lastX: best.x,
            lastY: best.y,
            speed: def.projectileSpeed,
            damage: stats.damage,
            splash: stats.splash,
            slowFactor: stats.slowFactor,
            slowDuration: stats.slowDuration,
            type: tower.type,
            sourceId: tower.id,
            chain: stats.chain,
            chainFalloff: stats.chainFalloff,
            critChance: stats.critChance,
            critMult: stats.critMult,
            poisonDps: stats.poisonDps,
            poisonDuration: stats.poisonDuration,
            pierceArmor: stats.pierceArmor,
            stun: stats.stun,
            acid: stats.acid,
            physical: tower.type === 'arrow' || (tower.type === 'sniper' && tower.spec !== 'railgun'),
            hitsFlying: tower.type !== 'cannon' && tower.type !== 'alchemist',
          });
          emit(state, { kind: 'shoot', tower: tower.type });
        }
      }
    }
  }

  // Hero: bolts at the furthest enemy in range; camo sight per hero data.
  const hero = state.hero;
  if (hero) {
    hero.cooldown -= dt;
    hero.abilityCd[0] = Math.max(0, hero.abilityCd[0] - dt);
    hero.abilityCd[1] = Math.max(0, hero.abilityCd[1] - dt);
    const hdef = heroDef(hero.kind);
    const range = hdef.range(hero.level);
    let best: Enemy | undefined;
    for (const e of state.enemies) {
      if (!e.alive) continue;
      if (ENEMY_DEFS[e.type].camo && hero.level < hdef.camoLevel) continue;
      const d = Math.hypot(e.x - hero.x, e.y - hero.y);
      if (d <= range + e.radius && (!best || e.travelled > best.travelled)) best = e;
    }
    if (best) {
      hero.angle = Math.atan2(best.y - hero.y, best.x - hero.x);
      if (hero.cooldown <= 0) {
        hero.cooldown = 1 / hdef.fireRate(hero.level);
        if (state.projectiles.length < MAX_PROJECTILES) {
          state.projectiles.push({
            x: hero.x + Math.cos(hero.angle) * 14,
            y: hero.y + Math.sin(hero.angle) * 14,
            targetId: best.id,
            lastX: best.x,
            lastY: best.y,
            speed: hdef.projectileSpeed,
            damage: hdef.damage(hero.level),
            splash: 0,
            slowFactor: 1,
            slowDuration: 0,
            type: 'hero',
            sourceId: hero.id,
            chain: 0,
            chainFalloff: 0.65,
            critChance: 0,
            critMult: 1,
            poisonDps: 0,
            poisonDuration: 0,
            pierceArmor: false,
            stun: 0,
            acid: false,
            physical: false,
            hitsFlying: true,
            heroKind: hero.kind,
          });
          emit(state, { kind: 'shoot', tower: 'hero' });
        }
      }
    }
  }

  // Projectiles (homing)
  const remaining: Projectile[] = [];
  for (const p of state.projectiles) {
    const target = state.enemies.find((e) => e.id === p.targetId && e.alive);
    if (target) {
      p.lastX = target.x;
      p.lastY = target.y;
    }
    const dx = p.lastX - p.x;
    const dy = p.lastY - p.y;
    const dist = Math.hypot(dx, dy);
    const move = p.speed * dt;
    if (dist <= Math.max(move, 6)) {
      p.x = p.lastX;
      p.y = p.lastY;
      hitWithProjectile(state, p, target);
    } else {
      p.x += (dx / dist) * move;
      p.y += (dy / dist) * move;
      remaining.push(p);
    }
  }
  state.projectiles = remaining;
  state.enemies = state.enemies.filter((e) => e.alive);

  updateFx(state, dt);

  // Blitz mode: automatically call the next wave early on a timer.
  if (state.mode === 'blitz' && state.phase === 'wave') {
    if (canCallEarly(state)) {
      state.blitzTimer += dt;
      if (state.blitzTimer >= BLITZ_AUTO_CALL_DELAY) {
        state.blitzTimer = 0;
        callWaveEarly(state);
      }
    } else {
      state.blitzTimer = 0;
    }
  }

  // Wave cleared?
  if (state.phase === 'wave' && state.spawnQueue.length === 0 && state.enemies.length === 0) {
    const modeMult = CHALLENGE_MODES[state.mode]?.rewardMult ?? 1;
    const bonus = Math.round((18 + state.wave * 2) * modeMult);
    addGold(state, bonus);
    state.score += state.wave * 10;
    // Sunbloom Farms pay out at the end of every wave (base + bank interest).
    for (const t of state.towers) {
      if (t.type !== 'farm') continue;
      const y = farmYield(state, t);
      let payout = y.total;
      let bloom = false;
      if (y.bloomChance > 0 && Math.random() < y.bloomChance) {
        payout += y.base;
        bloom = true;
      }
      addGold(state, payout);
      state.farmGold += payout;
      addFloater(state, t.x, t.y - 26, `+${payout} 🌻`, '#ffd97a');
      burst(state, t.x, t.y, '#ffd97a', 14, 70);
      if (bloom) addFloater(state, t.x, t.y - 46, '🌟 Golden bloom!', '#ffe97a');
      emit(state, { kind: 'farmPay', amount: payout, x: t.x, y: t.y });
    }
    state.earlyPending = false;
    state.blitzTimer = 0;
    emit(state, { kind: 'waveClear', wave: state.wave });
    // Freeplay round milestones every MILESTONE_EVERY waves (banner + bonus;
    // the UI layer converts the event into Star Shards).
    if (state.endless && state.wave % MILESTONE_EVERY === 0) {
      const milestoneBonus = 100 + state.wave * 10;
      state.score += milestoneBonus;
      addGold(state, milestoneBonus);
      addFloater(state, WIDTH / 2, 70, `🏁 Wave ${state.wave} milestone! +${milestoneBonus}`, '#ffd97a');
      emit(state, { kind: 'milestone', wave: state.wave });
    }
    if (state.wave >= TOTAL_WAVES && !state.endless) {
      state.phase = 'won';
      state.message = `Victory! Wave ${TOTAL_WAVES} cleared (+${bonus} bonus gold).`;
      emit(state, { kind: 'victory' });
    } else {
      state.message = `Wave ${state.wave} cleared! +${bonus} bonus gold.`;
      state.wave += 1;
      state.phase = 'ready';
    }
  }
}

function updateFx(state: GameState, dt: number): void {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  for (const f of state.floaters) {
    f.life += dt;
    f.y -= 26 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life < 1.1);
  for (const l of state.lightning) l.life += dt;
  state.lightning = state.lightning.filter((l) => l.life < 0.22);
  for (const f of state.specialFx) f.life += dt;
  state.specialFx = state.specialFx.filter((f) => f.life < f.maxLife);
}
