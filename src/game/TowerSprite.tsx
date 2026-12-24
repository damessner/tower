import { TOWERS } from './defs';
import type { TowerId } from './defs';

export function TowerSprite({ id, size = 64 }: { id: TowerId; size?: number }) {
  const def = TOWERS.find((t) => t.id === id)!;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={def.name}>
      <circle cx="32" cy="32" r="26" fill="#0b1120" stroke={def.color} strokeWidth="2" />
      <circle cx="32" cy="32" r="20" fill={def.color} opacity="0.12" />
      {id === 'arrow' && (
        <path
          d="M32 12 L45 33 L37 33 L37 50 L27 50 L27 33 L19 33 Z"
          fill={def.color}
          stroke={def.accent}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {id === 'cannon' && (
        <g>
          <rect x="25" y="9" width="14" height="28" rx="4" fill={def.color} />
          <circle cx="32" cy="11" r="6" fill={def.accent} />
          <circle
            cx="32"
            cy="41"
            r="11"
            fill={def.color}
            opacity="0.45"
            stroke={def.accent}
            strokeWidth="1.5"
          />
        </g>
      )}
      {id === 'frost' && (
        <g>
          <polygon
            points="32,8 45,30 32,54 19,30"
            fill={def.color}
            opacity="0.85"
            stroke={def.accent}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon points="32,18 39,30 32,44 25,30" fill={def.accent} opacity="0.9" />
        </g>
      )}
      {id === 'tesla' && (
        <g stroke={def.color} strokeWidth="3" strokeLinecap="round">
          <line x1="32" y1="32" x2="32" y2="12" />
          <line x1="32" y1="32" x2="15" y2="42" />
          <line x1="32" y1="32" x2="49" y2="42" />
          <circle cx="32" cy="30" r="12" fill={def.color} opacity="0.35" stroke="none" />
          <circle cx="32" cy="30" r="7" fill={def.accent} stroke="none" />
        </g>
      )}
    </svg>
  );
}
