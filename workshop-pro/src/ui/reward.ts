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
/** Früher gab es einen zweiten Zähler („wp.erfolge“) neben dem Fortschritt – er wurde nirgends angezeigt und konnte
 *  vom Fortschritt abweichen. Punkte, Serie und Zähler stehen nur noch im Fortschritt; der alte Eintrag wird entfernt. */
try { localStorage.removeItem('wp.erfolge'); } catch { /* egal */ }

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
  const step = addProgress(progressStore.get(), kind);
  progressStore.set(step.next);
  const s = settingsStore.get();
  if (s.sounds) { if (kind === 'tick') tone([880], 0.07, 0.035); else if (kind === 'done') tone([660, 990], 0.16, 0.05); else tone([523, 659, 784, 1047], 0.3, 0.06); }
  if (s.effects) {
    try { navigator.vibrate?.(kind === 'tick' ? 8 : kind === 'done' ? [12, 40, 12] : [14, 50, 14, 50, 30]); } catch { /* nicht unterstützt */ }
    const ev: RewardEvent = { id: ++seq, kind, text, xp: step.gained };
    listeners.forEach((fn) => fn(ev));
    const extra: RewardEvent[] = [
      ...(step.goalReached ? [{ id: ++seq, kind: 'goal' as const, text: 'Tagesziel geschafft!' }] : []),
      ...(step.levelUp ? [{ id: ++seq, kind: 'level' as const, text: `Stufe ${step.levelUp.level}: ${step.levelUp.title}` }] : []),
      ...step.newBadges.map((b) => ({ id: ++seq, kind: 'badge' as const, text: `Abzeichen: ${b.title}` })),
    ];
    extra.forEach((x, i) => window.setTimeout(() => { if (s.sounds) tone([523, 784, 1047, 1319], 0.35, 0.06); listeners.forEach((fn) => fn(x)); }, 650 + i * 900));
  }
}
