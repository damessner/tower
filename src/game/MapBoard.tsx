import { useState } from 'react';
import { CELL, COLS, ENEMIES, PATH_D, PLOTS, ROWS, TOWERS, cellCenter } from './defs';
import type { TowerDef, TowerId } from './defs';
import { EnemySprite } from './EnemySprite';
import { TowerSprite } from './TowerSprite';

const WIDTH = COLS * CELL;
const HEIGHT = ROWS * CELL;
const PATH_WIDTH = CELL * 0.62;
const SPAWN_Y = cellCenter([0, 1])[1];
const BASE_Y = cellCenter([0, 8])[1];

interface MapBoardProps {
  selectedTowerId: TowerId | null;
  placements: Record<number, TowerId>;
  onPlace: (plot: number) => void;
  onRemove: (plot: number) => void;
  showEnemies: boolean;
}

export function MapBoard({
  selectedTowerId,
  placements,
  onPlace,
  onRemove,
  showEnemies,
}: MapBoardProps) {
  const [hoverPlot, setHoverPlot] = useState<number | null>(null);

  const selectedTower = TOWERS.find((t) => t.id === selectedTowerId) ?? null;
  const hoverPlaced = hoverPlot !== null ? placements[hoverPlot] : undefined;
  const rangeDef: TowerDef | null =
    hoverPlot === null
      ? null
      : hoverPlaced
        ? (TOWERS.find((t) => t.id === hoverPlaced) ?? null)
        : selectedTower;
  const [rangeX, rangeY] = hoverPlot !== null ? cellCenter(PLOTS[hoverPlot]) : [0, 0];

  return (
    <div className="map-wrap">
      <svg
        className="map-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Tower defense map"
      >
        <rect width={WIDTH} height={HEIGHT} fill="#0e1a13" />

        {Array.from({ length: COLS - 1 }, (_, i) => (
          <line
            key={`v${i}`}
            x1={(i + 1) * CELL}
            y1="0"
            x2={(i + 1) * CELL}
            y2={HEIGHT}
            stroke="#ffffff"
            strokeOpacity="0.05"
          />
        ))}
        {Array.from({ length: ROWS - 1 }, (_, i) => (
          <line
            key={`h${i}`}
            x1="0"
            y1={(i + 1) * CELL}
            x2={WIDTH}
            y2={(i + 1) * CELL}
            stroke="#ffffff"
            strokeOpacity="0.05"
          />
        ))}

        <path
          d={PATH_D}
          fill="none"
          stroke="#241d12"
          strokeWidth={PATH_WIDTH + 8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={PATH_D}
          fill="none"
          stroke="#54452e"
          strokeWidth={PATH_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={PATH_D}
          fill="none"
          stroke="#8a7650"
          strokeWidth="2"
          strokeDasharray="6 8"
          strokeOpacity="0.6"
          strokeLinecap="round"
        />

        <polygon
          points={`4,${SPAWN_Y - 14} 26,${SPAWN_Y} 4,${SPAWN_Y + 14}`}
          fill="#fca5a5"
        />
        <text x="32" y={SPAWN_Y - 20} fill="#fca5a5" fontSize="11" fontWeight="600">
          SPAWN
        </text>
        <polygon
          points={`${WIDTH - 26},${BASE_Y - 14} ${WIDTH - 4},${BASE_Y} ${WIDTH - 26},${BASE_Y + 14}`}
          fill="#86efac"
        />
        <text
          x={WIDTH - 32}
          y={BASE_Y - 20}
          fill="#86efac"
          fontSize="11"
          fontWeight="600"
          textAnchor="end"
        >
          BASE
        </text>

        {rangeDef && hoverPlot !== null && (
          <circle
            cx={rangeX}
            cy={rangeY}
            r={rangeDef.range * CELL}
            fill={rangeDef.color}
            fillOpacity="0.08"
            stroke={rangeDef.color}
            strokeOpacity="0.6"
            strokeWidth="1.5"
            strokeDasharray="5 5"
          />
        )}

        {PLOTS.map((plot, i) => {
          const [cx, cy] = cellCenter(plot);
          const placedId = placements[i];
          const isHover = hoverPlot === i;
          const actionable = placedId !== undefined || selectedTowerId !== null;
          return (
            <g
              key={i}
              onMouseEnter={() => setHoverPlot(i)}
              onMouseLeave={() => setHoverPlot(null)}
              onClick={() => {
                if (placedId) onRemove(i);
                else if (selectedTowerId) onPlace(i);
              }}
              style={{ cursor: actionable ? 'pointer' : 'default' }}
            >
              <rect
                x={cx - CELL / 2 + 7}
                y={cy - CELL / 2 + 7}
                width={CELL - 14}
                height={CELL - 14}
                rx="8"
                fill={isHover ? '#1b2a3a' : '#16222e'}
                stroke={isHover && rangeDef ? rangeDef.color : '#31435a'}
                strokeWidth="1.5"
                strokeDasharray={placedId ? undefined : '4 3'}
              />
              {placedId && (
                <g transform={`translate(${cx - 19},${cy - 19})`}>
                  <TowerSprite id={placedId} size={38} />
                </g>
              )}
              {!placedId && isHover && selectedTower && (
                <g transform={`translate(${cx - 19},${cy - 19})`} opacity="0.45">
                  <TowerSprite id={selectedTower.id} size={38} />
                </g>
              )}
            </g>
          );
        })}

        {showEnemies &&
          ENEMIES.map((enemy, i) => (
            <g key={enemy.id}>
              <animateMotion
                dur={`${enemy.travelSeconds}s`}
                begin={`${-i * 3.5}s`}
                repeatCount="indefinite"
                path={PATH_D}
                rotate="auto"
              />
              <g transform={`translate(${-enemy.mapSize / 2},${-enemy.mapSize / 2})`}>
                <EnemySprite id={enemy.id} size={enemy.mapSize} />
              </g>
              <g transform={`translate(${-enemy.mapSize / 2},${-enemy.mapSize / 2 - 9})`}>
                <rect width={enemy.mapSize} height="4" rx="2" fill="#0b1120" />
                <rect
                  width={enemy.mapSize}
                  height="4"
                  rx="2"
                  fill={enemy.id === 'boss' ? '#c084fc' : '#4ade80'}
                />
              </g>
            </g>
          ))}
      </svg>
    </div>
  );
}
