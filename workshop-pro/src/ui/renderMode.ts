/**
 * Leistungsmodus: auf schwachen Geräten werden die räumlichen Skizzen als „Lehrbuch“-Zeichnungen dargestellt –
 * schwarze Umrisse, Weiß- und Grautöne, keine Verläufe, Schatten oder Animationen, weniger Flächen je Körper.
 * Der Schalter liegt global, weil die Skizzen ihre Flächen schon beim Berechnen einfärben.
 */
export type Performance = 'auto' | 'schoen' | 'lehrbuch';
let lite = false;
export const isLite = () => lite;

/** Schwaches Gerät? (wenige Prozessorkerne oder wenig Arbeitsspeicher) */
export function weakDevice(nav: { hardwareConcurrency?: number; deviceMemory?: number } = typeof navigator !== 'undefined' ? (navigator as never) : {}): boolean {
  const cores = nav.hardwareConcurrency ?? 8, mem = nav.deviceMemory ?? 8;
  return cores <= 4 || mem <= 4;
}
export const resolveLite = (mode: Performance, weak = weakDevice()) => (mode === 'lehrbuch' ? true : mode === 'schoen' ? false : weak);

export function applyPerformance(mode: Performance) {
  lite = resolveLite(mode);
  if (typeof document !== 'undefined') {
    if (lite) document.documentElement.setAttribute('data-lite', ''); else document.documentElement.removeAttribute('data-lite');
  }
}
/** Für Tests */
export const setLite = (v: boolean) => { lite = v; };
