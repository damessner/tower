export type TowerId = 'arrow' | 'cannon' | 'frost' | 'tesla';
export type EnemyId = 'grunt' | 'runner' | 'tank' | 'boss';

export interface TowerDef {
  id: TowerId;
  name: string;
  role: string;
  range: number;
  damage: number;
  cooldown: number;
  special?: string;
  color: string;
  accent: string;
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  role: string;
  hp: number;
  speed: number;
  mapSize: number;
  travelSeconds: number;
  color: string;
  accent: string;
}

export const TOWERS: TowerDef[] = [
  {
    id: 'arrow',
    name: 'Arrow Tower',
    role: 'Fast single-target damage',
    range: 2.6,
    damage: 12,
    cooldown: 0.5,
    color: '#34d399',
    accent: '#a7f3d0',
  },
  {
    id: 'cannon',
    name: 'Cannon Tower',
    role: 'Slow projectiles with splash damage',
    range: 2.2,
    damage: 40,
    cooldown: 1.6,
    special: 'Splash radius: 0.8 cells',
    color: '#fb923c',
    accent: '#fed7aa',
  },
  {
    id: 'frost',
    name: 'Frost Tower',
    role: 'Chills enemies to slow them down',
    range: 2.4,
    damage: 6,
    cooldown: 1.0,
    special: 'Slow: 50% for 2s',
    color: '#38bdf8',
    accent: '#bae6fd',
  },
  {
    id: 'tesla',
    name: 'Tesla Tower',
    role: 'Lightning that chains between enemies',
    range: 2.0,
    damage: 20,
    cooldown: 1.2,
    special: 'Chains to 3 targets',
    color: '#c084fc',
    accent: '#e9d5ff',
  },
];

export const ENEMIES: EnemyDef[] = [
  {
    id: 'grunt',
    name: 'Grunt',
    role: 'Basic walker, average everything',
    hp: 100,
    speed: 1.0,
    mapSize: 34,
    travelSeconds: 18,
    color: '#f87171',
    accent: '#fecaca',
  },
  {
    id: 'runner',
    name: 'Runner',
    role: 'Very fast but fragile',
    hp: 60,
    speed: 1.8,
    mapSize: 28,
    travelSeconds: 10,
    color: '#facc15',
    accent: '#fef08a',
  },
  {
    id: 'tank',
    name: 'Tank',
    role: 'Slow, heavy armor',
    hp: 300,
    speed: 0.6,
    mapSize: 42,
    travelSeconds: 26,
    color: '#dc2626',
    accent: '#fca5a5',
  },
  {
    id: 'boss',
    name: 'Boss',
    role: 'Massive health pool, end-of-wave threat',
    hp: 1200,
    speed: 0.4,
    mapSize: 50,
    travelSeconds: 32,
    color: '#a855f7',
    accent: '#e9d5ff',
  },
];

export const CELL = 48;
export const COLS = 16;
export const ROWS = 10;

export const PATH_CELLS: [number, number][] = [
  [-1, 1],
  [4, 1],
  [4, 7],
  [9, 7],
  [9, 3],
  [13, 3],
  [13, 8],
  [16, 8],
];

export const PLOTS: [number, number][] = [
  [3, 2],
  [5, 4],
  [3, 6],
  [6, 6],
  [7, 8],
  [8, 4],
  [11, 2],
  [11, 4],
  [12, 6],
  [14, 5],
  [14, 7],
];

export function cellCenter(cell: [number, number]): [number, number] {
  return [cell[0] * CELL + CELL / 2, cell[1] * CELL + CELL / 2];
}

export const PATH_D = PATH_CELLS.map((cell, i) => {
  const [x, y] = cellCenter(cell);
  return `${i === 0 ? 'M' : 'L'}${x} ${y}`;
}).join(' ');
