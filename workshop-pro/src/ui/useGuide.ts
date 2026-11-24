import { useEffect, useState } from 'react';
import { readJson, writeJson } from '../store/storage';
import { reward } from './reward';

const KEY = 'wp.draft.fuehrung';
const MAX = 40;

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + s.length.toString(36);
}

export function readGuidePos(sig: string, max: number): number {
  const v = readJson<Record<string, number>>(KEY, {})[hash(sig)];
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
}

function writeGuidePos(sig: string, i: number) {
  const all = readJson<Record<string, number>>(KEY, {});
  const k = hash(sig);
  delete all[k];
  if (i > 0) all[k] = i; // zuletzt benutzte Führung steht hinten
  const keys = Object.keys(all);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX))) delete all[old];
  writeJson(KEY, all);
}

/**
 * Gemeinsames Verhalten der Vollbild-Führungen: Schrittzähler, der je Plan (sig) gespeichert wird und nach einer
 * Unterbrechung an derselben Stelle weitermacht; Pfeiltasten/Esc; Seite dahinter scrollt nicht; Bildschirm bleibt an,
 * soweit das Gerät das unterstützt.
 */
export function useGuide(sig: string, n: number, onClose: () => void): [number, (i: number) => void] {
  const [i, setRaw] = useState(() => readGuidePos(sig, n));
  const setI = (v: number) => {
    const c = Math.max(0, Math.min(n, v));
    if (c > i) reward(c === n ? 'big' : 'tick', c === n ? 'Alle Schritte geschafft!' : undefined);
    setRaw(c);
    writeGuidePos(sig, c);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') setRaw((x) => { const c = Math.max(0, x - 1); writeGuidePos(sig, c); return c; });
      else if (e.key === 'ArrowRight') setRaw((x) => { const c = Math.min(n, x + 1); if (c > x) window.setTimeout(() => reward(c === n ? 'big' : 'tick', c === n ? 'Alle Schritte geschafft!' : undefined), 0); writeGuidePos(sig, c); return c; });
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let lock: { release: () => Promise<void> } | null = null;
    let closed = false;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    wl?.request('screen').then((l) => { if (closed) void l.release(); else lock = l; }).catch(() => { /* nicht unterstützt oder abgelehnt */ });
    return () => {
      closed = true;
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      void lock?.release().catch(() => {});
    };
  }, [sig, n, onClose]);
  return [i, setI];
}
