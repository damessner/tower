import { getEnemy } from './defs';
import type { EnemyId } from './defs';

export function EnemySprite({ id, size = 64 }: { id: EnemyId; size?: number }) {
  const def = getEnemy(id);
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
      {id === 'scarab' && (
        <g strokeLinecap="round">
          <path
            d="M20 23 L10 15 M18 32 H7 M20 41 L10 49 M38 22 L42 12 M40 42 L44 52"
            stroke={def.accent}
            strokeWidth="3"
          />
          <ellipse
            cx="29"
            cy="32"
            rx="16"
            ry="12"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <path d="M29 21 V43 M18 27 L29 32 L40 27" fill="none" stroke={def.accent} strokeWidth="1.5" />
          <circle cx="47" cy="32" r="7" fill={def.color} stroke={def.accent} strokeWidth="1.5" />
          <circle cx="50" cy="29" r="2" fill="#0b1120" stroke="none" />
          <circle cx="50" cy="35" r="2" fill="#0b1120" stroke="none" />
        </g>
      )}
      {id === 'sandworm' && (
        <g>
          <path
            d="M8 43 C18 17 31 50 55 24"
            fill="none"
            stroke={def.color}
            strokeWidth="13"
            strokeLinecap="round"
          />
          <path
            d="M8 43 C18 17 31 50 55 24"
            fill="none"
            stroke={def.accent}
            strokeWidth="2"
            strokeDasharray="3 7"
            strokeLinecap="round"
          />
          <circle cx="53" cy="25" r="8" fill={def.color} stroke={def.accent} strokeWidth="1.5" />
          <circle cx="57" cy="22" r="2.2" fill="#0b1120" />
          <path d="M58 29 L63 32 L58 34" fill={def.accent} />
        </g>
      )}
      {id === 'yeti' && (
        <g strokeLinejoin="round">
          <polygon points="14,23 9,7 25,18" fill={def.accent} stroke={def.color} strokeWidth="1.5" />
          <polygon points="39,18 54,7 49,25" fill={def.accent} stroke={def.color} strokeWidth="1.5" />
          <path
            d="M12 27 L18 20 L25 22 L32 16 L40 22 L48 21 L53 30 L49 36 L53 43 L44 46 L41 54 L31 50 L23 55 L18 47 L10 44 L14 36 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <ellipse cx="37" cy="34" rx="12" ry="10" fill={def.accent} opacity="0.9" />
          <circle cx="41" cy="30" r="2.5" fill="#0b1120" stroke="none" />
          <circle cx="41" cy="38" r="2.5" fill="#0b1120" stroke="none" />
        </g>
      )}
      {id === 'wisp' && (
        <g>
          <circle cx="32" cy="32" r="25" fill={def.color} opacity="0.12" />
          <path
            d="M32 6 C42 17 50 25 46 38 C43 48 36 52 32 58 C28 52 21 48 18 38 C14 26 22 17 32 6 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
            opacity="0.9"
          />
          <path d="M32 20 C38 27 40 33 36 41 C34 45 32 47 32 47 C27 42 25 36 27 31 C29 27 31 24 32 20 Z" fill={def.accent} opacity="0.8" />
          <circle cx="38" cy="29" r="2.4" fill="#0b1120" />
          <circle cx="38" cy="36" r="2.4" fill="#0b1120" />
        </g>
      )}
      {id === 'snowstalker' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 29 L4 20 M18 42 L12 53 M34 43 L32 55 M43 40 L50 50" stroke={def.color} strokeWidth="4" />
          <path d="M12 30 L4 20 L17 24" fill={def.color} stroke={def.accent} strokeWidth="1.5" />
          <ellipse
            cx="29"
            cy="33"
            rx="19"
            ry="11"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <path d="M40 24 L57 32 L40 42 L44 33 Z" fill={def.color} stroke={def.accent} strokeWidth="1.5" />
          <circle cx="49" cy="30" r="2.3" fill="#0b1120" stroke="none" />
          <path d="M18 27 L25 33 L18 39 M29 25 L36 33 L29 41" fill="none" stroke={def.accent} strokeWidth="1.5" opacity="0.7" />
        </g>
      )}
      {id === 'phantom' && (
        <g strokeLinejoin="round">
          <path
            d="M13 53 V28 C13 9 51 9 51 28 V53 L43 46 L35 55 L27 46 L19 54 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
            opacity="0.9"
          />
          <path d="M20 27 C20 17 44 17 44 27" fill="none" stroke={def.accent} strokeWidth="2" opacity="0.65" />
          <ellipse cx="39" cy="29" rx="3" ry="4" fill="#0b1120" />
          <ellipse cx="39" cy="40" rx="3" ry="4" fill="#0b1120" />
          <circle cx="25" cy="34" r="4" fill={def.accent} opacity="0.45" />
        </g>
      )}
      {id === 'riftling' && (
        <g strokeLinejoin="round">
          <ellipse
            cx="32"
            cy="32"
            rx="14"
            ry="23"
            transform="rotate(35 32 32)"
            fill="none"
            stroke={def.color}
            strokeWidth="3"
            strokeDasharray="5 3"
          />
          <path
            d="M10 32 L52 18 L40 32 L52 46 Z"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="1.5"
          />
          <path d="M25 32 L52 18 L40 32 L52 46 Z" fill={def.accent} opacity="0.55" />
          <circle cx="42" cy="32" r="3" fill="#0b1120" stroke="none" />
        </g>
      )}
      {id === 'devourer' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M17 20 L6 10 M14 32 H3 M17 44 L6 54 M25 14 L20 4 M25 50 L20 60"
            stroke={def.color}
            strokeWidth="5"
          />
          <circle
            cx="34"
            cy="32"
            r="21"
            fill={def.color}
            stroke={def.accent}
            strokeWidth="2"
          />
          <path d="M28 18 L60 32 L28 46 Q37 32 28 18 Z" fill="#0b1120" stroke={def.accent} strokeWidth="1.5" />
          <path d="M33 22 L38 28 L42 23 L47 29 L52 32 L47 35 L42 41 L38 36 L33 42 L36 32 Z" fill={def.accent} />
          <circle cx="23" cy="20" r="3" fill="#0b1120" stroke="none" />
          <circle cx="20" cy="32" r="3" fill="#0b1120" stroke="none" />
          <circle cx="23" cy="44" r="3" fill="#0b1120" stroke="none" />
        </g>
      )}
    </svg>
  );
}
