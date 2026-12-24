export type TowerId =
  | 'arrow'
  | 'cannon'
  | 'frost'
  | 'tesla'
  | 'mortar'
  | 'flame'
  | 'sniper'
  | 'venom'
  | 'glacier'
  | 'storm'
  | 'prism'
  | 'drone'
  | 'singularity'
  | 'railgun'
  | 'inferno'
  | 'chrono';

export type EnemyId =
  | 'grunt'
  | 'runner'
  | 'tank'
  | 'boss'
  | 'scarab'
  | 'sandworm'
  | 'yeti'
  | 'wisp'
  | 'snowstalker'
  | 'phantom'
  | 'riftling'
  | 'devourer';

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
  unlockMap: number;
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
  introducedMap: number;
  special?: string;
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
    unlockMap: 1,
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
    unlockMap: 1,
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
    unlockMap: 1,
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
    unlockMap: 1,
  },
  {
    id: 'mortar',
    name: 'Mortar Tower',
    role: 'Long-range explosive artillery',
    range: 3.4,
    damage: 70,
    cooldown: 2.4,
    special: 'Splash radius: 1.2 cells',
    color: '#f97316',
    accent: '#ffedd5',
    unlockMap: 2,
  },
  {
    id: 'flame',
    name: 'Flame Tower',
    role: 'Rapid close-range burn damage',
    range: 1.6,
    damage: 8,
    cooldown: 0.2,
    special: 'Burn: 12 damage over 3s',
    color: '#ef4444',
    accent: '#fecaca',
    unlockMap: 2,
  },
  {
    id: 'sniper',
    name: 'Sniper Tower',
    role: 'Extreme-range precision shots',
    range: 4.5,
    damage: 90,
    cooldown: 2.0,
    special: 'Prioritizes the strongest target',
    color: '#eab308',
    accent: '#fef08a',
    unlockMap: 2,
  },
  {
    id: 'venom',
    name: 'Venom Tower',
    role: 'Damage over time with toxic shots',
    range: 2.3,
    damage: 10,
    cooldown: 0.8,
    special: 'Poison: 30 damage over 5s',
    color: '#84cc16',
    accent: '#d9f99d',
    unlockMap: 2,
  },
  {
    id: 'glacier',
    name: 'Glacier Tower',
    role: 'Area control with deep freezes',
    range: 2.8,
    damage: 18,
    cooldown: 1.4,
    special: 'Freeze: 1s within 1 cell',
    color: '#67e8f9',
    accent: '#cffafe',
    unlockMap: 3,
  },
  {
    id: 'storm',
    name: 'Storm Tower',
    role: 'Wide-area lightning strikes',
    range: 3.0,
    damage: 32,
    cooldown: 1.8,
    special: 'Strikes up to 5 targets',
    color: '#818cf8',
    accent: '#e0e7ff',
    unlockMap: 3,
  },
  {
    id: 'prism',
    name: 'Prism Tower',
    role: 'Focused beams that pierce lines',
    range: 3.8,
    damage: 24,
    cooldown: 0.9,
    special: 'Beam pierces all targets',
    color: '#f472b6',
    accent: '#fce7f3',
    unlockMap: 3,
  },
  {
    id: 'drone',
    name: 'Drone Tower',
    role: 'Autonomous rapid-response attacker',
    range: 2.5,
    damage: 14,
    cooldown: 0.4,
    special: 'Attacks from any angle',
    color: '#2dd4bf',
    accent: '#ccfbf1',
    unlockMap: 3,
  },
  {
    id: 'singularity',
    name: 'Singularity Tower',
    role: 'Gravity well that groups enemies',
    range: 2.7,
    damage: 16,
    cooldown: 2.2,
    special: 'Pulls enemies toward its center',
    color: '#a78bfa',
    accent: '#ede9fe',
    unlockMap: 4,
  },
  {
    id: 'railgun',
    name: 'Railgun Tower',
    role: 'Map-wide armor-piercing shots',
    range: 5.0,
    damage: 120,
    cooldown: 2.8,
    special: 'Pierces every target in a line',
    color: '#e2e8f0',
    accent: '#ffffff',
    unlockMap: 4,
  },
  {
    id: 'inferno',
    name: 'Inferno Tower',
    role: 'Devastating meteor impacts',
    range: 3.2,
    damage: 100,
    cooldown: 3.0,
    special: 'Meteor splash: 1.5 cells',
    color: '#fb7185',
    accent: '#ffe4e6',
    unlockMap: 4,
  },
  {
    id: 'chrono',
    name: 'Chrono Tower',
    role: 'Time manipulation and heavy slows',
    range: 2.4,
    damage: 4,
    cooldown: 1.5,
    special: 'Time bubble: 65% slow',
    color: '#fbbf24',
    accent: '#fef3c7',
    unlockMap: 4,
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
    introducedMap: 1,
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
    introducedMap: 1,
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
    introducedMap: 1,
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
    introducedMap: 1,
    special: 'Greenfield wave boss',
  },
  {
    id: 'scarab',
    name: 'Scarab',
    role: 'Armored insect with a hard shell',
    hp: 180,
    speed: 1.2,
    mapSize: 32,
    travelSeconds: 16,
    color: '#fb923c',
    accent: '#ffedd5',
    introducedMap: 2,
    special: 'Armor reduces each hit by 4',
  },
  {
    id: 'sandworm',
    name: 'Sandworm',
    role: 'Burrowing desert behemoth',
    hp: 420,
    speed: 0.7,
    mapSize: 44,
    travelSeconds: 24,
    color: '#d97706',
    accent: '#fde68a',
    introducedMap: 2,
    special: 'Periodically untargetable while burrowed',
  },
  {
    id: 'yeti',
    name: 'Yeti',
    role: 'Huge frost brute with thick fur',
    hp: 650,
    speed: 0.5,
    mapSize: 46,
    travelSeconds: 28,
    color: '#93c5fd',
    accent: '#eff6ff',
    introducedMap: 3,
    special: 'Slow resistance: 60%',
  },
  {
    id: 'wisp',
    name: 'Wisp',
    role: 'Evasive frost spirit',
    hp: 90,
    speed: 2.0,
    mapSize: 26,
    travelSeconds: 9,
    color: '#22d3ee',
    accent: '#cffafe',
    introducedMap: 3,
    special: 'Evasion chance: 25%',
  },
  {
    id: 'snowstalker',
    name: 'Snowstalker',
    role: 'Agile pack hunter',
    hp: 240,
    speed: 1.4,
    mapSize: 36,
    travelSeconds: 14,
    color: '#bae6fd',
    accent: '#f0f9ff',
    introducedMap: 3,
    special: 'Nearby allies gain 15% speed',
  },
  {
    id: 'phantom',
    name: 'Phantom',
    role: 'Shielded void infiltrator',
    hp: 380,
    speed: 0.9,
    mapSize: 38,
    travelSeconds: 20,
    color: '#94a3b8',
    accent: '#e2e8f0',
    introducedMap: 4,
    special: 'Shield absorbs the next 200 damage',
  },
  {
    id: 'riftling',
    name: 'Riftling',
    role: 'Teleporting void skirmisher',
    hp: 160,
    speed: 1.7,
    mapSize: 30,
    travelSeconds: 11,
    color: '#d946ef',
    accent: '#fae8ff',
    introducedMap: 4,
    special: 'Blinks forward every 4s',
  },
  {
    id: 'devourer',
    name: 'Devourer',
    role: 'Final boss with a massive void maw',
    hp: 2400,
    speed: 0.35,
    mapSize: 54,
    travelSeconds: 36,
    color: '#7c3aed',
    accent: '#ddd6fe',
    introducedMap: 4,
    special: 'Final boss: spawns Riftlings',
  },
];

export function getTower(id: TowerId): TowerDef {
  return TOWERS.find((tower) => tower.id === id)!;
}

export function getEnemy(id: EnemyId): EnemyDef {
  return ENEMIES.find((enemy) => enemy.id === id)!;
}
