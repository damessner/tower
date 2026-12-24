import { getTower } from './defs';
import type { TowerId } from './defs';

export function TowerSprite({ id, size = 64 }: { id: TowerId; size?: number }) {
  const def = getTower(id);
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
      {id === 'mortar' && (
        <g>
          <path
            d="M23 40 L27 15 Q32 8 37 15 L41 40 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <ellipse cx="32" cy="15" rx="7" ry="4" fill={def.accent} />
          <circle
            cx="32"
            cy="43"
            r="9"
            fill={def.color}
            opacity="0.45"
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <circle cx="32" cy="43" r="3" fill={def.accent} />
        </g>
      )}
      {id === 'flame' && (
        <g>
          <path
            d="M32 7 C36 17 46 21 45 33 C44 44 39 51 32 55 C24 52 18 45 19 34 C20 26 26 22 27 13 C30 19 33 22 35 26 C37 18 34 12 32 7 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M32 28 C36 34 39 37 37 44 C36 48 34 50 32 51 C28 49 25 45 26 40 C27 35 31 34 32 28 Z"
            fill={def.accent}
          />
        </g>
      )}
      {id === 'sniper' && (
        <g strokeLinecap="round">
          <path d="M14 48 L50 12" stroke="#0b1120" strokeWidth="10" />
          <path d="M14 48 L50 12" stroke={def.color} strokeWidth="6" />
          <path d="M43 19 L52 10" stroke={def.accent} strokeWidth="3" />
          <circle cx="32" cy="32" r="9" fill="#0b1120" stroke={def.accent} strokeWidth="2" />
          <path d="M32 20 V44 M20 32 H44" stroke={def.color} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="2.5" fill={def.accent} stroke="none" />
        </g>
      )}
      {id === 'venom' && (
        <g>
          <path
            d="M32 7 C28 16 15 29 15 40 C15 50 23 56 32 56 C41 56 49 50 49 40 C49 29 36 16 32 7 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <circle cx="26" cy="39" r="4" fill={def.accent} opacity="0.9" />
          <circle cx="37" cy="45" r="3" fill={def.accent} opacity="0.75" />
          <circle cx="36" cy="32" r="2.5" fill={def.accent} opacity="0.85" />
        </g>
      )}
      {id === 'glacier' && (
        <g stroke={def.accent} strokeWidth="1.5" strokeLinejoin="round">
          <polygon points="14,26 23,20 26,40 17,48 10,38" fill={def.color} opacity="0.65" />
          <polygon points="50,26 41,20 38,40 47,48 54,38" fill={def.color} opacity="0.65" />
          <polygon points="32,6 43,29 32,56 21,29" fill={def.color} />
          <polygon points="32,17 38,29 32,44 26,29" fill={def.accent} stroke="none" />
        </g>
      )}
      {id === 'storm' && (
        <g>
          <path
            d="M16 34 C8 34 8 22 17 22 C18 12 32 10 37 19 C48 15 55 25 50 33 C48 37 44 38 40 38 H20 C18 38 17 36 16 34 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M33 34 L24 47 H31 L28 57 L43 40 H35 L40 34 Z"
            fill={def.accent}
            stroke="#0b1120"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      )}
      {id === 'prism' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 31 H25" stroke={def.accent} strokeWidth="3" />
          <path d="M39 31 L57 20 M39 34 H58 M39 37 L57 48" stroke={def.color} strokeWidth="2.5" />
          <polygon
            points="32,11 49,45 15,45"
            fill={def.color}
            fillOpacity="0.25"
            stroke={def.color}
            strokeWidth="2"
          />
          <circle cx="32" cy="32" r="4" fill={def.accent} stroke="none" />
        </g>
      )}
      {id === 'drone' && (
        <g>
          <path
            d="M32 32 L15 15 M32 32 L49 15 M32 32 L15 49 M32 32 L49 49"
            stroke={def.color}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {[
            [15, 15],
            [49, 15],
            [15, 49],
            [49, 49],
          ].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="7" fill="#0b1120" stroke={def.color} strokeWidth="3" />
              <circle cx={x} cy={y} r="2" fill={def.accent} />
            </g>
          ))}
          <circle cx="32" cy="32" r="8" fill={def.color} stroke={def.accent} strokeWidth="2" />
          <circle cx="32" cy="32" r="3" fill="#0b1120" />
        </g>
      )}
      {id === 'singularity' && (
        <g>
          <circle cx="32" cy="32" r="16" fill={def.color} opacity="0.2" />
          <ellipse
            cx="32"
            cy="32"
            rx="23"
            ry="9"
            transform="rotate(-30 32 32)"
            fill="none"
            stroke={def.color}
            strokeWidth="2.5"
          />
          <circle cx="32" cy="32" r="10" fill="#050816" stroke={def.accent} strokeWidth="2" />
          <circle cx="32" cy="32" r="4" fill={def.color} />
          <circle cx="49" cy="20" r="3" fill={def.accent} />
        </g>
      )}
      {id === 'railgun' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect
            x="9"
            y="23"
            width="24"
            height="18"
            rx="4"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <path d="M31 26 H56 M31 38 H56" stroke={def.accent} strokeWidth="3" />
          <path d="M38 19 L47 32 L38 45" fill="none" stroke={def.color} strokeWidth="3" />
          <circle cx="18" cy="32" r="4" fill="#0b1120" />
        </g>
      )}
      {id === 'inferno' && (
        <g strokeLinecap="round">
          <path
            d="M10 52 C20 45 16 36 27 31 M17 55 C28 47 25 40 33 35"
            fill="none"
            stroke={def.color}
            strokeWidth="5"
            opacity="0.65"
          />
          <circle
            cx="40"
            cy="23"
            r="13"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <circle cx="44" cy="19" r="5" fill={def.accent} opacity="0.9" stroke="none" />
          <path d="M31 16 L35 10 M48 32 L54 36" stroke={def.accent} strokeWidth="2.5" />
        </g>
      )}
      {id === 'chrono' && (
        <g strokeLinecap="round">
          <circle
            cx="32"
            cy="32"
            r="19"
            fill="#0b1120"
            stroke={def.color}
            strokeWidth="3"
            strokeDasharray="3 3"
          />
          <circle cx="32" cy="32" r="14" fill={def.color} opacity="0.18" stroke={def.accent} />
          <path d="M32 20 V32 L42 38" fill="none" stroke={def.accent} strokeWidth="3" />
          <path d="M32 14 V18 M50 32 H46 M32 50 V46 M14 32 H18" stroke={def.color} strokeWidth="2" />
          <circle cx="32" cy="32" r="2.5" fill={def.accent} stroke="none" />
        </g>
      )}
    </svg>
  );
}
