export type MapId = 'greenfield' | 'desert' | 'frostpeak' | 'void';
export type Cell = [number, number];

export interface MapTheme {
  field: string;
  pathEdge: string;
  path: string;
  pathCenter: string;
  plotFill: string;
  plotHover: string;
  plotStroke: string;
  accent: string;
}

export interface MapDef {
  id: MapId;
  order: number;
  name: string;
  subtitle: string;
  description: string;
  theme: MapTheme;
  pathCells: Cell[];
  plots: Cell[];
}

export const CELL = 48;
export const COLS = 16;
export const ROWS = 10;
export const PATH_WIDTH = CELL * 0.62;

export const MAPS: MapDef[] = [
  {
    id: 'greenfield',
    order: 1,
    name: 'Greenfield',
    subtitle: 'Starting map',
    description: 'A gentle S-curve for learning the basics.',
    theme: {
      field: '#0e1a13',
      pathEdge: '#241d12',
      path: '#54452e',
      pathCenter: '#8a7650',
      plotFill: '#16222e',
      plotHover: '#1b2a3a',
      plotStroke: '#31435a',
      accent: '#34d399',
    },
    pathCells: [
      [-1, 1],
      [4, 1],
      [4, 7],
      [9, 7],
      [9, 3],
      [13, 3],
      [13, 8],
      [16, 8],
    ],
    plots: [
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
    ],
  },
  {
    id: 'desert',
    order: 2,
    name: 'Desert Ruins',
    subtitle: 'Second unlock',
    description: 'Long lanes reward artillery and precision.',
    theme: {
      field: '#211708',
      pathEdge: '#3b2510',
      path: '#8a5a2b',
      pathCenter: '#d6a85f',
      plotFill: '#2b2116',
      plotHover: '#3a2b1a',
      plotStroke: '#6b4c2a',
      accent: '#fb923c',
    },
    pathCells: [
      [-1, 8],
      [3, 8],
      [3, 2],
      [7, 2],
      [7, 6],
      [11, 6],
      [11, 1],
      [16, 1],
    ],
    plots: [
      [1, 7],
      [2, 5],
      [4, 4],
      [5, 1],
      [6, 3],
      [8, 4],
      [8, 7],
      [10, 5],
      [12, 3],
      [12, 2],
      [14, 2],
    ],
  },
  {
    id: 'frostpeak',
    order: 3,
    name: 'Frostpeak',
    subtitle: 'Third unlock',
    description: 'Switchbacks favor control and chain damage.',
    theme: {
      field: '#0d1b26',
      pathEdge: '#15293a',
      path: '#31566f',
      pathCenter: '#8fc7e8',
      plotFill: '#142634',
      plotHover: '#1c3547',
      plotStroke: '#35566d',
      accent: '#67e8f9',
    },
    pathCells: [
      [-1, 2],
      [5, 2],
      [5, 8],
      [9, 8],
      [9, 4],
      [13, 4],
      [13, 7],
      [16, 7],
    ],
    plots: [
      [2, 1],
      [3, 3],
      [4, 5],
      [6, 6],
      [6, 7],
      [8, 6],
      [10, 5],
      [10, 3],
      [12, 3],
      [12, 5],
      [14, 6],
      [14, 8],
    ],
  },
  {
    id: 'void',
    order: 4,
    name: 'Void Citadel',
    subtitle: 'Final unlock',
    description: 'A compact serpentine for advanced towers.',
    theme: {
      field: '#150f24',
      pathEdge: '#241639',
      path: '#493265',
      pathCenter: '#a78bfa',
      plotFill: '#1d1630',
      plotHover: '#2a2042',
      plotStroke: '#4c3a6b',
      accent: '#c084fc',
    },
    pathCells: [
      [-1, 5],
      [2, 5],
      [2, 1],
      [6, 1],
      [6, 8],
      [10, 8],
      [10, 3],
      [14, 3],
      [14, 6],
      [16, 6],
    ],
    plots: [
      [1, 3],
      [3, 2],
      [4, 2],
      [5, 4],
      [7, 6],
      [7, 7],
      [8, 7],
      [9, 4],
      [11, 2],
      [11, 4],
      [12, 4],
      [13, 5],
      [15, 5],
    ],
  },
];

export function cellCenter(cell: Cell): Cell {
  return [cell[0] * CELL + CELL / 2, cell[1] * CELL + CELL / 2];
}

export function pathD(map: MapDef): string {
  return map.pathCells
    .map((cell, i) => {
      const [x, y] = cellCenter(cell);
      return `${i === 0 ? 'M' : 'L'}${x} ${y}`;
    })
    .join(' ');
}

export function getMap(id: MapId): MapDef {
  return MAPS.find((map) => map.id === id)!;
}
