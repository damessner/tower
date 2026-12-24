import { useState } from 'react';
import { getTower } from './defs';
import type { EnemyDef, TowerDef, TowerId } from './defs';
import { CELL, COLS, PATH_WIDTH, ROWS, cellCenter, pathD } from './maps';
import type { MapDef } from './maps';
import { EnemySprite } from './EnemySprite';
import { TowerSprite } from './TowerSprite';

const WIDTH = COLS * CELL;
const HEIGHT = ROWS * CELL;

interface MapBoardProps {
  map: MapDef;
  enemies: EnemyDef[];
  selectedTowerId: TowerId | null;
  placements: Record<number, TowerId>;
  onPlace: (plot: number) => void;
  onRemove: (plot: number) => void;
  showEnemies: boolean;
}

export function MapThumbnail({ map }: { map: MapDef }) {
  const path = pathD(map);
  return (
    <svg
      className="map-thumbnail"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      aria-hidden="true"
      focusable="false"
    >
      <rect width={WIDTH} height={HEIGHT} fill={map.theme.field} />
      <path
        d={path}
        fill="none"
        stroke={map.theme.pathEdge}
        strokeWidth={PATH_WIDTH + 8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={path}
        fill="none"
        stroke={map.theme.path}
        strokeWidth={PATH_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {map.plots.map((plot, i) => {
        const [x, y] = cellCenter(plot);
        return (
          <rect
            key={i}
            x={x - CELL / 2 + 9}
            y={y - CELL / 2 + 9}
            width={CELL - 18}
            height={CELL - 18}
            rx="6"
            fill={map.theme.plotFill}
            stroke={map.theme.plotStroke}
            strokeWidth="2"
          />
        );
      })}
    </svg>
  );
}

export function MapBoard({
  map,
  enemies,
  selectedTowerId,
  placements,
  onPlace,
  onRemove,
  showEnemies,
}: MapBoardProps) {
  const [hoverPlot, setHoverPlot] = useState<number | null>(null);
  const path = pathD(map);
  const spawnY = cellCenter([0, map.pathCells[0][1]])[1];
  const baseY = cellCenter([0, map.pathCells[map.pathCells.length - 1][1]])[1];

  const selectedTower = selectedTowerId ? getTower(selectedTowerId) : null;
  const hoverPlaced = hoverPlot !== null ? placements[hoverPlot] : undefined;
  const rangeDef: TowerDef | null =
    hoverPlot === null
      ? null
      : hoverPlaced
        ? getTower(hoverPlaced)
        : selectedTower;
  const [rangeX, rangeY] = hoverPlot !== null ? cellCenter(map.plots[hoverPlot]) : [0, 0];

  return (
    <div className="map-wrap" style={{ borderColor: map.theme.plotStroke }}>
      <svg
        className="map-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${map.name} tower defense map`}
      >
        <rect width={WIDTH} height={HEIGHT} fill={map.theme.field} />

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
          d={path}
          fill="none"
          stroke={map.theme.pathEdge}
          strokeWidth={PATH_WIDTH + 8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={path}
          fill="none"
          stroke={map.theme.path}
          strokeWidth={PATH_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={path}
          fill="none"
          stroke={map.theme.pathCenter}
          strokeWidth="2"
          strokeDasharray="6 8"
          strokeOpacity="0.6"
          strokeLinecap="round"
        />

        <polygon points={`4,${spawnY - 14} 26,${spawnY} 4,${spawnY + 14}`} fill="#fca5a5" />
        <text x="32" y={spawnY - 20} fill="#fca5a5" fontSize="11" fontWeight="600">
          SPAWN
        </text>
        <polygon
          points={`${WIDTH - 26},${baseY - 14} ${WIDTH - 4},${baseY} ${WIDTH - 26},${baseY + 14}`}
          fill="#86efac"
        />
        <text
          x={WIDTH - 32}
          y={baseY - 20}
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

        {map.plots.map((plot, i) => {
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
                fill={isHover ? map.theme.plotHover : map.theme.plotFill}
                stroke={isHover && rangeDef ? rangeDef.color : map.theme.plotStroke}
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
          enemies.map((enemy, i) => (
            <g key={enemy.id}>
              <animateMotion
                dur={`${enemy.travelSeconds}s`}
                begin={`${-i * 3.5}s`}
                repeatCount="indefinite"
                path={path}
                rotate="auto"
              />
              <g transform={`translate(${-enemy.mapSize / 2},${-enemy.mapSize / 2})`}>
                <EnemySprite id={enemy.id} size={enemy.mapSize} />
              </g>
              <g transform={`translate(${-enemy.mapSize / 2},${-enemy.mapSize / 2 - 9})`}>
                <rect width={enemy.mapSize} height="4" rx="2" fill="#0b1120" />
                <rect width={enemy.mapSize} height="4" rx="2" fill={enemy.color} />
              </g>
            </g>
          ))}
      </svg>
    </div>
  );
}
