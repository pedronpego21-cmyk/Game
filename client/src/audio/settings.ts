import { useEffect, useState } from 'react';

export interface GameSettings {
  musicVolume: number; // 0..1 (trilha ambiente na TV)
  sfxVolume: number; // 0..1 (efeitos sonoros)
  colorblind: boolean; // paleta segura para daltonismo + símbolos extras
  readableFont: boolean; // fonte sem serifa, mais fácil de ler
}

const KEY = 'reuniao_firma_settings_v1';
const DEFAULTS: GameSettings = { musicVolume: 0.5, sfxVolume: 1, colorblind: false, readableFont: false };

type Listener = (s: GameSettings) => void;
const listeners = new Set<Listener>();

function load(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const p = JSON.parse(raw) as Partial<GameSettings>;
    const clamp = (n: unknown, d: number) =>
      typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d;
    return {
      musicVolume: clamp(p.musicVolume, DEFAULTS.musicVolume),
      sfxVolume: clamp(p.sfxVolume, DEFAULTS.sfxVolume),
      colorblind: Boolean(p.colorblind),
      readableFont: Boolean(p.readableFont),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

let current: GameSettings = typeof window === 'undefined' ? { ...DEFAULTS } : load();

export function getSettings(): GameSettings {
  return current;
}

export function applyA11yClasses(s: GameSettings = current): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('cb-mode', s.colorblind);
  document.documentElement.classList.toggle('font-readable', s.readableFont);
}

export function updateSettings(partial: Partial<GameSettings>): void {
  current = { ...current, ...partial };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  applyA11yClasses(current);
  listeners.forEach((l) => l(current));
}

export function subscribeSettings(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSettings(): GameSettings {
  const [s, setS] = useState(current);
  useEffect(() => subscribeSettings(setS), []);
  return s;
}

applyA11yClasses();
