/**
 * Rückmeldung, die sich gut anfühlt: kurzer Klick/Vibration beim Abhaken, Erfolgsmeldung beim Speichern,
 * Konfetti, wenn etwas ganz fertig ist. Zählt außerdem mit, was heute geschafft wurde.
 * Effekte und Töne lassen sich in den Einstellungen abschalten; „Bewegung reduzieren“ des Geräts wird beachtet.
 */
import { settingsStore } from '../store/settings';
import { createStore, useStore } from '../store/storage';
import { addProgress, EMPTY_PROGRESS, sanitizeProgress, type Progress } from '../calc/progress';

/** Punkte, Stufe, Abzeichen (im Backup enthalten). */
export const progressStore = createStore<Progress>('wp.fortschritt', EMPTY_PROGRESS, sanitizeProgress);
export const useProgress = () => useStore(progressStore);

export type RewardKind = 'tick' | 'done' | 'big';
/** level/badge/goal: Zusatzmeldungen aus dem Fortschritt (Stufe aufgestiegen, Abzeichen, Tagesziel). */
export interface RewardEvent { id: number; kind: RewardKind | 'level' | 'badge' | 'goal'; text?: string; xp?: number; icon?: string }
export interface Erfolge { day: string; today: number; ticks: number; total: number; streak: number }

const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const EMPTY: Erfolge = { day: '', today: 0, ticks: 0, total: 0, streak: 0 };
export const erfolgeStore = createStore<Erfolge>('wp.erfolge', EMPTY, (raw) => {
  const r = (raw ?? {}) as Partial<Erfolge>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return { day: typeof r.day === 'string' ? r.day : '', today: n(r.today), ticks: n(r.ticks), total: n(r.total), streak: n(r.streak) };
});
export const useErfolge = () => useStore(erfolgeStore);

/** Zählerstand fortschreiben; neuer Tag setzt „heute“ zurück, aufeinanderfolgende Tage verlängern die Serie. */
/** Vortag als Kalendertag (nicht „jetzt − 24 h“ – das verfehlt nach der Zeitumstellung den Vortag). */
const dayBefore = (day: string) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d - 1, 12)); };
export function countReward(e: Erfolge, kind: RewardKind, today = dayOf(), yesterday = dayBefore(today)): Erfolge {
  const sameDay = e.day === today;
  const base: Erfolge = sameDay ? e : { ...e, day: today, today: 0, ticks: 0, streak: e.day === yesterday ? e.streak + 1 : 1 };
  return kind === 'tick' ? { ...base, ticks: base.ticks + 1 } : { ...base, today: base.today + 1, total: base.total + 1 };
}
/** Anzeige: zählt ein alter Tagesstand noch als „heute“? */
export const erfolgeHeute = (e: Erfolge, today = dayOf()): Erfolge => (e.day === today ? e : { ...e, today: 0, ticks: 0 });

const listeners = new Set<(e: RewardEvent) => void>();
export const onReward = (fn: (e: RewardEvent) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

let ctx: AudioContext | null = null;
function tone(freqs: number[], dur: number, gain: number) {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain(), at = t0 + i * 0.07;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(ctx!.destination); o.start(at); o.stop(at + dur + 0.02);
    });
  } catch { /* Ton ist nur Zugabe */ }
}

let seq = 0;
export function reward(kind: RewardKind, text?: string) {
  erfolgeStore.set((e) => countReward(e, kind));
  const step = addProgress(progressStore.get(), kind);
  progressStore.set(step.next);
  const s = settingsStore.get();
  if (s.sounds) { if (kind === 'tick') tone([880], 0.07, 0.035); else if (kind === 'done') tone([660, 990], 0.16, 0.05); else tone([523, 659, 784, 1047], 0.3, 0.06); }
  if (s.effects) {
    try { navigator.vibrate?.(kind === 'tick' ? 8 : kind === 'done' ? [12, 40, 12] : [14, 50, 14, 50, 30]); } catch { /* nicht unterstützt */ }
    const ev: RewardEvent = { id: ++seq, kind, text, xp: step.gained };
    listeners.forEach((fn) => fn(ev));
    const extra: RewardEvent[] = [
      ...(step.goalReached ? [{ id: ++seq, kind: 'goal' as const, text: 'Tagesziel geschafft!', icon: '🎯' }] : []),
      ...(step.levelUp ? [{ id: ++seq, kind: 'level' as const, text: `Stufe ${step.levelUp.level}: ${step.levelUp.title}`, icon: '⭐' }] : []),
      ...step.newBadges.map((b) => ({ id: ++seq, kind: 'badge' as const, text: `Abzeichen: ${b.title}`, icon: b.icon })),
    ];
    extra.forEach((x, i) => window.setTimeout(() => { if (s.sounds) tone([523, 784, 1047, 1319], 0.35, 0.06); listeners.forEach((fn) => fn(x)); }, 650 + i * 900));
  }
}
