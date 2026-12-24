import { useId, useState } from 'react';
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

function MapScenery({ map, prefix }: { map: MapDef; prefix: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${prefix}-field`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={map.theme.field} />
          <stop offset="0.55" stopColor={map.theme.field} />
          <stop offset="1" stopColor="#02040a" stopOpacity="0.72" />
        </linearGradient>
        <radialGradient id={`${prefix}-glow`} cx="0.15" cy="0.05" r="0.9">
          <stop offset="0" stopColor={map.theme.accent} stopOpacity="0.13" />
          <stop offset="1" stopColor={map.theme.accent} stopOpacity="0" />
        </radialGradient>
        <pattern id={`${prefix}-grid`} width={CELL} height={CELL} patternUnits="userSpaceOnUse">
          <path d={`M ${CELL} 0 L 0 0 0 ${CELL}`} fill="none" stroke={map.theme.accent} strokeOpacity="0.055" strokeWidth="1" />
          <circle cx={CELL * 0.28} cy={CELL * 0.64} r="1.4" fill={map.theme.accent} opacity="0.11" />
          <circle cx={CELL * 0.76} cy={CELL * 0.32} r="1" fill={map.theme.accent} opacity="0.08" />
        </pattern>
      </defs>
      <rect width={WIDTH} height={HEIGHT} fill={`url(#${prefix}-field)`} />
      <rect width={WIDTH} height={HEIGHT} fill={`url(#${prefix}-glow)`} />
      <rect width={WIDTH} height={HEIGHT} fill={`url(#${prefix}-grid)`} />
    </>
  );
}

function Lane({ map, path }: { map: MapDef; path: string }) {
  return (
    <>
      <path d={path} fill="none" stroke="#000000" strokeOpacity="0.5" strokeWidth={PATH_WIDTH + 14} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={map.theme.pathEdge} strokeWidth={PATH_WIDTH + 8} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={map.theme.path} strokeWidth={PATH_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={map.theme.pathCenter} strokeOpacity="0.38" strokeWidth={PATH_WIDTH * 0.72} strokeLinecap="round" strokeLinejoin="round" />
      <path className="lane-flow" d={path} fill="none" stroke={map.theme.accent} strokeOpacity="0.48" strokeWidth="1.6" strokeDasharray="3 9" strokeLinecap="round" />
    </>
  );
}

function PlotSocket({ map, x, y, active = false }: { map: MapDef; x: number; y: number; active?: boolean }) {
  const half = CELL / 2 - 8;
  const left = x - half;
  const right = x + half;
  const top = y - half;
  const bottom = y + half;
  const length = 10;
  const color = map.theme.accent;
  return (
    <>
      <rect x={left - 3} y={top - 3} width={half * 2 + 6} height={half * 2 + 6} rx="10" fill={map.theme.accent} opacity={active ? 0.1 : 0.045} />
      <rect x={left} y={top + 2} width={half * 2} height={half * 2} rx="8" fill="#000000" opacity="0.32" />
      <rect x={left} y={top} width={half * 2} height={half * 2} rx="8" fill={map.theme.plotFill} fillOpacity="0.9" stroke={color} strokeOpacity="0.35" />
      <path
        d={`M ${left} ${top + length} V ${top} H ${left + length} M ${right - length} ${top} H ${right} V ${top + length} M ${left} ${bottom - length} V ${bottom} H ${left + length} M ${right - length} ${bottom} H ${right} V ${bottom - length}`}
        fill="none"
        stroke={color}
        strokeOpacity={active ? 0.9 : 0.58}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {!active && <path d={`M ${x - 4} ${y} H ${x + 4} M ${x} ${y - 4} V ${y + 4}`} stroke={map.theme.accent} strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />}
    </>
  );
}

function Portal({ x, y, color, label, align = 'start' }: { x: number; y: number; color: string; label: string; align?: 'start' | 'end' }) {
  return (
    <>
      <circle className="portal-glow" cx={x} cy={y} r="21" fill={color} opacity="0.1" />
      <circle className="portal-ring" cx={x} cy={y} r="13" fill="none" stroke={color} strokeWidth="2" strokeOpacity="0.75" />
      <circle cx={x} cy={y} r="8" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3" />
      <circle cx={x} cy={y} r="3" fill={color} />
      <text x={align === 'start' ? 10 : WIDTH - 10} y={y - 23} fill={color} fontSize="10" fontWeight="700" letterSpacing="1.4" textAnchor={align}>
        {label}
      </text>
    </>
  );
}

export function MapThumbnail({ map }: { map: MapDef }) {
  const path = pathD(map);
  const prefix = `thumb-${useId().replace(/:/g, '')}`;
  const spawnY = cellCenter([0, map.pathCells[0][1]])[1];
  const baseY = cellCenter([0, map.pathCells[map.pathCells.length - 1][1]])[1];
  return (
    <svg className="map-thumbnail" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" focusable="false">
      <MapScenery map={map} prefix={prefix} />
      <Lane map={map} path={path} />
      {map.plots.map((plot, index) => {
        const [x, y] = cellCenter(plot);
        return <PlotSocket key={index} map={map} x={x} y={y} />;
      })}
      <Portal x={0} y={spawnY} color="#fb7185" label="SPAWN" />
      <Portal x={WIDTH} y={baseY} color="#4ade80" label="BASE" align="end" />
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
  const prefix = `board-${useId().replace(/:/g, '')}`;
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
    <div className="map-wrap" style={{ borderColor: map.theme.accent }}>
      <svg className="map-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${map.name} tower defense map`}>
        <MapScenery map={map} prefix={prefix} />
        <Lane map={map} path={path} />
        <Portal x={0} y={spawnY} color="#fb7185" label="SPAWN" />
        <Portal x={WIDTH} y={baseY} color="#4ade80" label="BASE" align="end" />

        {rangeDef && hoverPlot !== null && (
          <>
            <defs>
              <radialGradient id={`${prefix}-range`}>
                <stop offset="0" stopColor={rangeDef.color} stopOpacity="0.22" />
                <stop offset="0.72" stopColor={rangeDef.color} stopOpacity="0.08" />
                <stop offset="1" stopColor={rangeDef.color} stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx={rangeX} cy={rangeY} r={rangeDef.range * CELL} fill={`url(#${prefix}-range)`} />
            <circle cx={rangeX} cy={rangeY} r={rangeDef.range * CELL} fill="none" stroke={rangeDef.color} strokeOpacity="0.78" strokeWidth="2" strokeDasharray="9 6" />
            <circle cx={rangeX} cy={rangeY} r="5" fill="none" stroke={rangeDef.color} strokeOpacity="0.5" />
          </>
        )}

        {map.plots.map((plot, index) => {
          const [cx, cy] = cellCenter(plot);
          const placedId = placements[index];
          const isHover = hoverPlot === index;
          const actionable = placedId !== undefined || selectedTowerId !== null;
          return (
            <g
              key={index}
              onMouseEnter={() => setHoverPlot(index)}
              onMouseLeave={() => setHoverPlot(null)}
              onClick={() => {
                if (placedId) onRemove(index);
                else if (selectedTowerId) onPlace(index);
              }}
              style={{ cursor: actionable ? 'pointer' : 'default' }}
            >
              <PlotSocket map={map} x={cx} y={cy} active={Boolean(placedId) || isHover} />
              {placedId && (
                <g transform={`translate(${cx - 23},${cy - 23})`}>
                  <TowerSprite id={placedId} size={46} />
                </g>
              )}
              {!placedId && isHover && selectedTower && (
                <g transform={`translate(${cx - 23},${cy - 23})`} opacity="0.5">
                  <TowerSprite id={selectedTower.id} size={46} />
                </g>
              )}
            </g>
          );
        })}

        {showEnemies &&
          enemies.map((enemy, index) => (
            <g key={enemy.id}>
              <animateMotion dur={`${enemy.travelSeconds}s`} begin={`${-index * 3.5}s`} repeatCount="indefinite" path={path} rotate="auto" />
              <g transform={`translate(${-enemy.mapSize / 2},${-enemy.mapSize / 2})`}>
                <EnemySprite id={enemy.id} size={enemy.mapSize} />
              </g>
              <g transform={`translate(${-enemy.mapSize / 2},${-enemy.mapSize / 2 - 9})`}>
                <rect width={enemy.mapSize} height="5" rx="2.5" fill="#02040a" />
                <rect width={enemy.mapSize} height="5" rx="2.5" fill={enemy.color} />
                <rect width={enemy.mapSize * 0.72} height="2" rx="1" fill="#ffffff" opacity="0.35" />
              </g>
            </g>
          ))}
      </svg>
    </div>
  );
}
