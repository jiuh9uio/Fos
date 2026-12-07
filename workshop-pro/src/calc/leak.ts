/**
 * Leck-Prüfung am Wasserzähler („Rohrbruch-Melder"): Stand notieren, eine Weile kein Wasser benutzen, Stand wieder ablesen.
 * Hat sich der Zähler bewegt, ist Wasser geflossen. Es gibt hier bewusst KEINE Grenzwerte: jede Bewegung wird gemeldet.
 * Die Prüfung sieht nur, was abgelesen wird – sie überwacht keine Leitung und ersetzt keinen Wassermelder.
 */
export interface LeakPoint { at: string; value: number }
export type LeakVerdict = 'ungueltig' | 'zu_kurz' | 'dicht' | 'fluss';
export interface LeakResult {
  verdict: LeakVerdict;
  minutes: number;
  /** Differenz in der Einheit des Zählers */
  diff: number;
  /** Hochrechnung auf 24 Stunden in der Einheit des Zählers (nur bei „fluss") */
  perDay: number | null;
}

/** Mindestdauer, ab der ein Ergebnis gezeigt wird – eigene Festlegung, kein Normwert. */
export const LEAK_MIN_MINUTES = 15;
/** Empfohlene Dauer für ein aussagekräftiges „dicht" – eigene Festlegung, kein Normwert. */
export const LEAK_GOOD_MINUTES = 120;

export function leakResult(start: LeakPoint, end: LeakPoint): LeakResult {
  const a = Date.parse(start.at);
  const b = Date.parse(end.at);
  const minutes = Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 60000) : NaN;
  // Rundung gegen Gleitkomma-Reste (Zähler zeigen höchstens Liter = 0,001 m³; 6 Stellen reichen sicher)
  const diff = Math.round((end.value - start.value) * 1e6) / 1e6;
  if (!Number.isFinite(minutes) || !Number.isFinite(diff) || minutes < 0 || diff < 0) return { verdict: 'ungueltig', minutes: Number.isFinite(minutes) ? minutes : 0, diff: Number.isFinite(diff) ? diff : 0, perDay: null };
  if (minutes < LEAK_MIN_MINUTES) return { verdict: 'zu_kurz', minutes, diff, perDay: null };
  if (diff === 0) return { verdict: 'dicht', minutes, diff, perDay: null };
  return { verdict: 'fluss', minutes, diff, perDay: (diff / minutes) * 1440 };
}

/** Menge lesbar: bei m³ zusätzlich in Litern (1 m³ = 1000 Liter). */
export function litres(amount: number, unit: string): number | null {
  const u = unit.trim().toLowerCase();
  if (u === 'm³' || u === 'm3') return amount * 1000;
  if (u === 'liter' || u === 'l') return amount;
  return null;
}

export function durationText(minutes: number): string {
  if (minutes < 60) return `${minutes} Minuten`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} ${h === 1 ? 'Stunde' : 'Stunden'}${m ? ` ${m} Minuten` : ''}`;
}
