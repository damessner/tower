// Tower — map editor screen. Tap cells on a 16×10 grid to draw a path from
// a portal (edge) to a castle. Pick a theme, name the map, save it to
// localStorage (max 5) or share it as a URL hash. Validates a simple
// orthogonal path (no branches, no self-intersection, min length).

import { useCallback, useMemo, useState } from 'react';
import {
  COLS, ROWS, cellsToWaypoints, validateCustomPath,
  type MapId,
} from './game';
import {
  EDITOR_THEMES, MAX_CUSTOM_MAPS, encodeMapHash, loadCustomMaps, saveCustomMap,
  type CustomMapData,
} from './customMaps';
import { sound } from './sound';

interface EditorProps {
  onBack: () => void;
  onSaved: (data: CustomMapData) => void;
  pushToast: (text: string) => void;
}

const CELL = 40; // px per cell in the editor grid
const GRID_W = COLS * CELL;
const GRID_H = ROWS * CELL;

export default function Editor({ onBack, onSaved, pushToast }: EditorProps) {
  // The path as a sequence of tapped cells (each orthogonally adjacent to the previous).
  const [cells, setCells] = useState<Array<[number, number]>>([]);
  const [name, setName] = useState('');
  const [themeId, setThemeId] = useState<MapId>('meadow');
  const [error, setError] = useState<string | null>(null);
  const customCount = useMemo(() => loadCustomMaps().length, []);


  // Live validation of the current cell sequence.
  const waypoints = useMemo(() => cellsToWaypoints(cells), [cells]);
  const validation = useMemo(() => {
    if (cells.length === 0) return { ok: false, error: 'Tap a cell on the edge to place the portal.' };
    return validateCustomPath(waypoints);
  }, [cells, waypoints]);

  const handleCellTap = useCallback((col: number, row: number) => {
    setError(null);
    setCells((prev) => {
      // Tap the last cell again to undo it.
      if (prev.length > 0) {
        const [lc, lr] = prev[prev.length - 1];
        if (lc === col && lr === row) {
          sound.play('click');
          return prev.slice(0, -1);
        }
      }
      if (prev.length === 0) {
        // First tap: must be on the board edge (portal).
        const atEdge = col === 0 || col === COLS - 1 || row === 0 || row === ROWS - 1;
        if (!atEdge) {
          setError('The portal must start on the board edge.');
          return prev;
        }
        sound.play('place');
        return [[col, row]];
      }
      // Subsequent taps: must be orthogonally adjacent to the last cell.
      const [lc, lr] = prev[prev.length - 1];
      const dc = Math.abs(col - lc);
      const dr = Math.abs(row - lr);
      if (dc + dr !== 1) {
        setError('Tap a cell directly adjacent (up/down/left/right) to extend the path.');
        return prev;
      }
      // Prevent revisiting a cell (simple path).
      if (prev.some(([c, r]) => c === col && r === row)) {
        setError('The path cannot cross itself.');
        return prev;
      }
      sound.play('click');
      return [...prev, [col, row]];
    });
  }, []);

  const handleClear = useCallback(() => {
    setCells([]);
    setError(null);
    sound.play('click');
  }, []);

  const handleSave = useCallback(() => {
    if (!validation.ok) {
      setError(validation.error ?? 'Invalid path.');
      sound.play('clang');
      return;
    }
    const result = saveCustomMap(name, waypoints, themeId);
    if (!result.ok) {
      setError(result.error);
      sound.play('clang');
      return;
    }
    sound.play('upgrade');
    pushToast(`🗺️ Map "${result.data.name}" saved!`);
    onSaved(result.data);
  }, [validation, name, waypoints, themeId, onSaved, pushToast]);

  const handleShare = useCallback(async () => {
    if (!validation.ok) {
      setError(validation.error ?? 'Fix the path before sharing.');
      sound.play('clang');
      return;
    }
    if (!name.trim()) {
      setError('Name your map before sharing.');
      sound.play('clang');
      return;
    }
    // Share the current (unsaved) design via URL hash.
    const data: CustomMapData = {
      id: 'custom:share',
      name: name.trim().slice(0, 40),
      pathGrid: waypoints,
      themeId,
      createdAt: Date.now(),
    };
    const base = window.location.origin + window.location.pathname;
    const url = `${base}#${encodeMapHash(data)}`;
    const text = `Check out my Tower map "${data.name}"!`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Tower custom map', text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      pushToast('🔗 Share link copied to clipboard!');
      sound.play('coin');
    } catch {
      // Clipboard blocked — show the URL in a prompt as last resort.
      window.prompt('Copy this share link:', url);
    }
  }, [validation, name, waypoints, themeId, pushToast]);

  // Build a set of path cells for rendering.
  const pathCellSet = useMemo(() => {
    const s = new Set<string>();
    for (const [c, r] of cells) s.add(`${c},${r}`);
    return s;
  }, [cells]);

  const lastCell = cells.length > 0 ? cells[cells.length - 1] : null;
  const firstCell = cells.length > 0 ? cells[0] : null;

  return (
    <main className="layout menu editor-layout">
      <header className="menu-header">
        <h1><span className="title-castle" aria-hidden="true">🗺️</span> Map Editor</h1>
        <p className="subtitle">
          Tap cells to draw a path from a portal (edge) to a castle.
          {' '}Custom maps: {customCount}/{MAX_CUSTOM_MAPS}
        </p>
      </header>

      <div className="editor-body">
        <div className="editor-grid-wrap">
          <svg
            viewBox={`0 0 ${GRID_W} ${GRID_H}`}
            className="editor-grid"
            role="application"
            aria-label="Map editor grid — tap cells to draw the path"
          >
            {/* Grid background */}
            {Array.from({ length: ROWS }, (_, r) =>
              Array.from({ length: COLS }, (_, c) => {
                const key = `${c},${r}`;
                const isPath = pathCellSet.has(key);
                const isFirst = firstCell && firstCell[0] === c && firstCell[1] === r;
                const isLast = lastCell && lastCell[0] === c && lastCell[1] === r;
                const atEdge = c === 0 || c === COLS - 1 || r === 0 || r === ROWS - 1;
                let fill = (c + r) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
                if (isPath) fill = 'rgba(255,217,122,0.35)';
                if (isFirst) fill = 'rgba(168,110,255,0.55)';
                if (isLast && cells.length > 1) fill = 'rgba(255,178,92,0.65)';
                return (
                  <rect
                    key={key}
                    x={c * CELL}
                    y={r * CELL}
                    width={CELL}
                    height={CELL}
                    fill={fill}
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth={1}
                    onClick={() => handleCellTap(c, r)}
                    style={{ cursor: 'pointer' }}
                  >
                    <title>{`Cell ${c},${r}${atEdge ? ' (edge)' : ''}${isFirst ? ' — portal' : ''}${isLast && cells.length > 1 ? ' — castle' : ''}`}</title>
                  </rect>
                );
              }),
            )}
            {/* Path polyline overlay */}
            {cells.length > 1 && (
              <polyline
                points={cells.map(([c, r]) => `${c * CELL + CELL / 2},${r * CELL + CELL / 2}`).join(' ')}
                fill="none"
                stroke="#ffd97a"
                strokeWidth={6}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.7}
                pointerEvents="none"
              />
            )}
            {/* Portal marker */}
            {firstCell && (
              <text
                x={firstCell[0] * CELL + CELL / 2}
                y={firstCell[1] * CELL + CELL / 2 + 6}
                textAnchor="middle"
                fontSize={18}
                pointerEvents="none"
              >🌀</text>
            )}
            {/* Castle marker */}
            {lastCell && cells.length > 1 && (
              <text
                x={lastCell[0] * CELL + CELL / 2}
                y={lastCell[1] * CELL + CELL / 2 + 6}
                textAnchor="middle"
                fontSize={18}
                pointerEvents="none"
              >🏰</text>
            )}
          </svg>
        </div>

        <div className="editor-panel">
          <label className="editor-field">
            <span>Map name</span>
            <input
              type="text"
              value={name}
              maxLength={40}
              placeholder="My custom map"
              onChange={(e) => setName(e.target.value)}
              aria-label="Map name"
            />
          </label>

          <div className="editor-field">
            <span>Theme</span>
            <div className="editor-theme-row" role="group" aria-label="Theme">
              {EDITOR_THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`editor-theme-pill${themeId === t.id ? ' selected' : ''}`}
                  onClick={() => { setThemeId(t.id); sound.play('click'); }}
                  aria-pressed={themeId === t.id}
                  title={t.name}
                >
                  {t.icon} {t.name}
                </button>
              ))}
            </div>
          </div>

          <div className={`editor-validation${validation.ok ? ' ok' : ' bad'}`} role="status">
            {validation.ok
              ? `✓ Valid path — ${validation.length} cells, ${waypoints.length} waypoints`
              : `✗ ${validation.error ?? error ?? 'Draw a path to begin'}`}
          </div>
          {error && !validation.ok && <p className="editor-error" role="alert">{error}</p>}

          <p className="hint">
            Tap the last cell again to undo. Path rules: starts on the edge (portal 🌀),
            ends on the board (castle 🏰), straight segments only, no crossing itself,
            minimum 8 cells.
          </p>

          <div className="editor-actions">
            <button className="primary" onClick={handleSave} disabled={!validation.ok || !name.trim()}>
              💾 Save map
            </button>
            <button onClick={handleShare} disabled={!validation.ok || !name.trim()}>
              🔗 Share link
            </button>
            <button onClick={handleClear} disabled={cells.length === 0}>
              🗑️ Clear
            </button>
            <button onClick={onBack}>← Back</button>
          </div>
        </div>
      </div>

      <span className="version-stamp">v2.6-overnight</span>
    </main>
  );
}
