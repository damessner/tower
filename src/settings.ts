// Tower — accessibility & display settings, persisted under tower-settings-v1.
// Kept separate from meta.ts (progression) and the older one-off setting keys.

export const SETTINGS_KEY = 'tower-settings-v1';

export interface Settings {
  /** Colorblind-safe mode: distinct shape icons drawn above every enemy. */
  colorblindIcons: boolean;
  /** Reduce full-screen flashes and hit flashes (photosensitivity). */
  reduceFlashes: boolean;
  /** Larger HUD text across the game screen. */
  largeHud: boolean;
  /** Put the build panel on the left (above the board on phones). */
  leftHanded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  colorblindIcons: false,
  reduceFlashes: false,
  largeHud: false,
  leftHanded: false,
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const data = JSON.parse(raw) as Partial<Settings>;
    if (!data || typeof data !== 'object') return { ...DEFAULT_SETTINGS };
    return {
      colorblindIcons: data.colorblindIcons === true,
      reduceFlashes: data.reduceFlashes === true,
      largeHud: data.largeHud === true,
      leftHanded: data.leftHanded === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // storage blocked/full — session-only
  }
}
