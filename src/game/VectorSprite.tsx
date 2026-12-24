import scenes from '../../android/content/sprites.json';

type SpriteShape = {
  type: 'path' | 'circle' | 'ellipse' | 'rect' | 'line';
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
  rx?: number;
  ry?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  dash?: number[];
  rotate?: number;
  pivot?: number[];
  motion?: 'spin' | 'spin-slow' | 'pulse' | 'bob' | 'recoil';
  phase?: number;
  lineCap?: 'butt' | 'round' | 'square';
  lineJoin?: 'miter' | 'round' | 'bevel';
};

type SpriteScene = { shapes: SpriteShape[] };

const catalog = scenes as unknown as Record<string, SpriteScene>;

function channels(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function mix(first: string, second: string, amount: number): string {
  const a = channels(first);
  const b = channels(second);
  const values = a.map((value, index) => Math.round(value + (b[index] - value) * amount));
  return `#${values.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function paint(role: string | undefined, color: string, accent: string): string | undefined {
  if (!role) return undefined;
  switch (role) {
    case 'none': return 'none';
    case 'color': return color;
    case 'accent': return accent;
    case 'light': return mix(accent, '#ffffff', 0.65);
    case 'dark': return '#070d1a';
    case 'shadow': return '#02040a';
    case 'steel': return '#94a3b8';
    case 'steelDark': return '#334155';
    case 'white': return '#ffffff';
    default: return role;
  }
}

export function VectorSprite({
  id,
  color,
  accent,
  size = 64,
  label,
  isFiring = false,
}: {
  id: string;
  color: string;
  accent: string;
  size?: number;
  label: string;
  isFiring?: boolean;
}) {
  const scene = catalog[id];
  if (!scene) throw new Error(`Missing sprite scene: ${id}`);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      className={isFiring ? 'sprite-firing' : undefined}
    >
      {scene.shapes.map((shape, index) => {
        const pivot = shape.pivot ?? [32, 32];
        const transform = shape.rotate
          ? `rotate(${shape.rotate} ${pivot[0]} ${pivot[1]})`
          : undefined;
        const common = {
          fill: paint(shape.fill, color, accent),
          stroke: paint(shape.stroke, color, accent),
          strokeWidth: shape.strokeWidth,
          strokeDasharray: shape.dash?.join(' '),
          strokeLinecap: shape.lineCap,
          strokeLinejoin: shape.lineJoin,
          opacity: shape.opacity ?? 1,
          transform,
        };
        let element: React.ReactNode;
        switch (shape.type) {
          case 'path':
            element = <path d={shape.d} {...common} />;
            break;
          case 'circle':
            element = <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...common} />;
            break;
          case 'ellipse':
            element = <ellipse cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...common} />;
            break;
          case 'rect':
            element = (
              <rect
                x={shape.x}
                y={shape.y}
                width={shape.width}
                height={shape.height}
                rx={shape.rx}
                {...common}
              />
            );
            break;
          case 'line':
            element = (
              <line
                x1={shape.x1}
                y1={shape.y1}
                x2={shape.x2}
                y2={shape.y2}
                {...common}
              />
            );
            break;
        }
        if (!shape.motion) return <g key={index}>{element}</g>;
        return (
          <g
            key={index}
            className={`sprite-motion sprite-${shape.motion}`}
            style={{ transformOrigin: `${pivot[0]}px ${pivot[1]}px`, animationDelay: `${-(shape.phase ?? 0) * 0.2}s` }}
          >
            {element}
          </g>
        );
      })}
    </svg>
  );
}
