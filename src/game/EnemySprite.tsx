import { ENEMIES } from './defs';
import type { EnemyId } from './defs';

export function EnemySprite({ id, size = 64 }: { id: EnemyId; size?: number }) {
  const def = ENEMIES.find((e) => e.id === id)!;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={def.name}>
      {id === 'grunt' && (
        <g>
          <ellipse
            cx="27"
            cy="32"
            rx="17"
            ry="14"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <circle cx="43" cy="32" r="9" fill={def.color} stroke={def.accent} strokeWidth="1.5" />
          <circle cx="46" cy="29" r="2.4" fill="#0b1120" />
          <circle cx="46" cy="35" r="2.4" fill="#0b1120" />
          <line x1="14" y1="24" x2="8" y2="18" stroke={def.accent} strokeWidth="3" strokeLinecap="round" />
          <line x1="14" y1="40" x2="8" y2="46" stroke={def.accent} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {id === 'runner' && (
        <g>
          <path
            d="M58 32 L12 16 L24 32 L12 48 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="44" cy="32" r="3" fill="#0b1120" />
        </g>
      )}
      {id === 'tank' && (
        <g>
          <rect
            x="8"
            y="15"
            width="42"
            height="34"
            rx="8"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <line x1="18" y1="17" x2="18" y2="47" stroke={def.accent} strokeWidth="2" strokeOpacity="0.6" />
          <line x1="28" y1="17" x2="28" y2="47" stroke={def.accent} strokeWidth="2" strokeOpacity="0.6" />
          <path d="M50 21 L62 32 L50 43 Z" fill={def.accent} />
          <circle cx="36" cy="32" r="7" fill={def.accent} fillOpacity="0.85" />
        </g>
      )}
      {id === 'boss' && (
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <line
              key={i}
              x1="32"
              y1="32"
              x2="32"
              y2="5"
              transform={`rotate(${i * 45} 32 32)`}
              stroke={def.color}
              strokeWidth="5"
              strokeLinecap="round"
            />
          ))}
          <circle cx="32" cy="32" r="17" fill={def.color} stroke={def.accent} strokeWidth="2" />
          <circle cx="39" cy="28" r="3" fill="#0b1120" />
          <circle cx="39" cy="37" r="3" fill="#0b1120" />
        </g>
      )}
    </svg>
  );
}
