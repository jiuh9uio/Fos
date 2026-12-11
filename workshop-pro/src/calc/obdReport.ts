/**
 * Auswertungen über dem gelesenen Fahrzeugstand: Gesundheits-Check, Abgas-Check (Prüfbereitschaft),
 * Gebrauchtwagen-Check. Alles aus genormten OBD2-Daten; die Schwellen sind Faustwerte der Werkstattpraxis
 * und als Hinweise formuliert – keine Zusicherung über den Zustand eines Fahrzeugs.
 */
import type { Status } from './obd';

export interface Snapshot {
  vin: string | null; brand: string; volt: number | null; running: boolean; ecus: number;
  status: Status | null; stored: string[]; pending: string[]; permanent: string[];
  /** Zähler; null = vom Fahrzeug nicht gemeldet */
  distMil: number | null; distClear: number | null; warmups: number | null; minClear: number | null; minMil: number | null; odo: number | null;
}
export type Level = 'ok' | 'warn' | 'bad' | 'info';
export interface Finding { key: string; level: Level; title: string; text: string }
const km = (v: number) => `${Math.round(v).toLocaleString('de-DE')} km`;

/** Wurde der Fehlerspeicher vor Kurzem gelöscht? (Strecke, Warmläufe oder Laufzeit seit dem Löschen sehr klein) */
export function recentlyCleared(s: Snapshot): boolean {
  return (s.distClear !== null && s.distClear < 100) || (s.warmups !== null && s.warmups < 10) || (s.minClear !== null && s.minClear < 120);
}

export function healthFindings(s: Snapshot): Finding[] {
  const out: Finding[] = [];
  const all = new Set([...s.stored, ...s.permanent]);
  out.push(s.status?.mil
    ? { key: 'mil', level: 'bad', title: 'Motorkontrollleuchte ist an', text: 'Das Fahrzeug meldet einen abgasrelevanten Fehler. Fehlerspeicher ansehen und die Ursache beheben.' }
    : { key: 'mil', level: s.status ? 'ok' : 'info', title: s.status ? 'Motorkontrollleuchte ist aus' : 'Status der Motorkontrollleuchte nicht gemeldet', text: s.status ? 'Kein bestätigter abgasrelevanter Fehler.' : '' });
  out.push(all.size
    ? { key: 'dtc', level: 'bad', title: `${all.size} gespeicherte${all.size === 1 ? 'r' : ''} Fehler`, text: [...all].join(', ') }
    : { key: 'dtc', level: 'ok', title: 'Keine gespeicherten Fehler', text: 'Im genormten Motor- und Abgasbereich.' });
  const onlyPending = s.pending.filter((c) => !all.has(c));
  if (onlyPending.length) out.push({ key: 'pending', level: 'warn', title: `${onlyPending.length} anstehende${onlyPending.length === 1 ? 'r' : ''} Fehler`, text: `${onlyPending.join(', ')} – einmal aufgetreten, noch nicht bestätigt. Beobachten.` });
  if (s.volt !== null) {
    const ok = s.running ? s.volt >= 13.2 && s.volt <= 14.8 : s.volt >= 12.2;
    out.push({ key: 'volt', level: ok ? 'ok' : 'warn', title: `Bordspannung ${String(s.volt).replace('.', ',')} V`, text: s.running ? (ok ? 'Lichtmaschine lädt (üblich etwa 13,5–14,7 V).' : 'Bei laufendem Motor außerhalb des üblichen Bereichs von etwa 13,5–14,7 V – Ladesystem prüfen.') : (ok ? 'Ruhespannung in Ordnung (voll geladen etwa 12,6 V).' : 'Ruhespannung niedrig – Batterie laden oder prüfen (voll geladen etwa 12,6 V).') });
  }
  if (s.status?.monitors.length) {
    const open = s.status.monitors.filter((m) => !m.ready);
    out.push(open.length
      ? { key: 'ready', level: 'warn', title: `Prüfbereitschaft: ${open.length} von ${s.status.monitors.length} offen`, text: `${open.map((m) => m.name).join(', ')} – nach dem Löschen oder Abklemmen der Batterie normal; schließt nach einigen Fahrten ab.` }
      : { key: 'ready', level: 'ok', title: 'Prüfbereitschaft vollständig', text: 'Alle Eigenprüfungen des Fahrzeugs sind abgeschlossen.' });
  }
  if (s.distMil !== null && s.distMil > 0) out.push({ key: 'distMil', level: 'warn', title: `${km(s.distMil)} mit leuchtender Motorkontrollleuchte gefahren`, text: 'Der Fehler besteht schon länger.' });
  if (s.ecus > 0) out.push({ key: 'ecus', level: 'info', title: `${s.ecus} Steuergerät${s.ecus === 1 ? '' : 'e'} antwort${s.ecus === 1 ? 'et' : 'en'} über OBD2`, text: 'Erreichbar ist der genormte Motor- und Abgasbereich; ABS, Airbag und Komfort nicht.' });
  return out;
}
export function overallLevel(f: Finding[]): Level {
  return f.some((x) => x.level === 'bad') ? 'bad' : f.some((x) => x.level === 'warn') ? 'warn' : 'ok';
}

/** Abgas-Check vor der Hauptuntersuchung: Leuchte aus, keine Fehler, Prüfbereitschaft vollständig. */
export function emissionCheck(s: Snapshot): { ready: boolean | null; reasons: string[] } {
  if (!s.status) return { ready: null, reasons: ['Das Fahrzeug meldet den Status nicht.'] };
  const reasons: string[] = [];
  if (s.status.mil) reasons.push('Die Motorkontrollleuchte ist an.');
  if (s.stored.length) reasons.push(`Gespeicherte Fehler: ${s.stored.join(', ')}.`);
  if (s.permanent.length) reasons.push(`Dauerhafte Fehler: ${s.permanent.join(', ')} – verschwinden erst nach erfolgreicher Eigenprüfung.`);
  const open = s.status.monitors.filter((m) => !m.ready);
  if (open.length) reasons.push(`Prüfbereitschaft offen: ${open.map((m) => m.name).join(', ')}.`);
  return { ready: reasons.length === 0, reasons };
}

/** Gebrauchtwagen-Check: Hinweise auf frisch gelöschte Fehler und auf einen abweichenden Kilometerstand. */
export function usedCarFindings(s: Snapshot, tachoKm: number | null): Finding[] {
  const out: Finding[] = [];
  const counters = [s.distClear, s.warmups, s.minClear].some((v) => v !== null);
  if (!counters) out.push({ key: 'clear', level: 'info', title: 'Löschzeitpunkt nicht feststellbar', text: 'Dieses Fahrzeug meldet keine Zähler seit dem letzten Löschen.' });
  else if (recentlyCleared(s)) out.push({ key: 'clear', level: 'bad', title: 'Hinweis: Fehlerspeicher wohl vor Kurzem gelöscht (Faustwert)', text: `Die Schwellen (unter 100 km, unter 10 Warmläufe, unter 2 Betriebsstunden) sind eine eigene Faustregel. Das passiert auch nach Abklemmen oder Tausch der Batterie. ${[s.distClear !== null ? `${km(s.distClear)} seit dem Löschen` : '', s.warmups !== null ? `${s.warmups} Warmläufe` : '', s.minClear !== null ? `${Math.round(s.minClear / 60 * 10) / 10} Betriebsstunden`.replace('.', ',') : ''].filter(Boolean).join(' · ')}. Vorhandene Fehler können dadurch verborgen sein – nachfragen, warum gelöscht wurde, und nach einer längeren Probefahrt erneut auslesen.` });
  else out.push({ key: 'clear', level: 'ok', title: 'Kein Hinweis auf frisch gelöschte Fehler', text: [s.distClear !== null ? `${km(s.distClear)} seit dem letzten Löschen` : '', s.warmups !== null ? `${s.warmups} Warmläufe` : ''].filter(Boolean).join(' · ') });
  const open = s.status?.monitors.filter((m) => !m.ready) ?? [];
  if (open.length && !recentlyCleared(s) && counters) out.push({ key: 'ready', level: 'warn', title: 'Eigenprüfungen offen, obwohl länger nicht gelöscht', text: `${open.map((m) => m.name).join(', ')} – kann auf einen Fehler hindeuten, der die Prüfung verhindert.` });
  if (s.status?.mil || s.stored.length || s.permanent.length) out.push({ key: 'dtc', level: 'bad', title: 'Es sind Fehler gespeichert', text: [...new Set([...s.stored, ...s.permanent])].join(', ') || 'Motorkontrollleuchte an.' });
  else if (s.pending.length) out.push({ key: 'dtc', level: 'warn', title: 'Anstehende Fehler', text: s.pending.join(', ') });
  else out.push({ key: 'dtc', level: 'ok', title: 'Keine Fehler im Motor- und Abgasbereich', text: '' });
  if (s.distMil !== null && s.distMil > 0) out.push({ key: 'distMil', level: 'warn', title: `${km(s.distMil)} mit leuchtender Motorkontrollleuchte gefahren`, text: '' });
  if (s.odo === null) out.push({ key: 'odo', level: 'info', title: 'Kilometerstand im Steuergerät nicht abrufbar', text: 'Ältere Fahrzeuge melden ihn über OBD2 nicht. Ein Abgleich der Steuergeräte untereinander geht nur mit dem Diagnosegerät des Herstellers – Serviceheft, HU-Berichte und Rechnungen prüfen.' });
  else if (tachoKm === null) out.push({ key: 'odo', level: 'info', title: `Steuergerät meldet ${km(s.odo)}`, text: 'Tachostand eintragen, dann vergleicht die App.' });
  else {
    const diff = Math.abs(s.odo - tachoKm);
    out.push(diff > 100
      ? { key: 'odo', level: 'bad', title: `Kilometerstand weicht um ${km(diff)} ab`, text: `Tacho ${km(tachoKm)}, Steuergerät ${km(s.odo)}. Das kann auf einen veränderten Tachostand oder ein getauschtes Steuergerät hindeuten – Belege verlangen.` }
      : { key: 'odo', level: 'ok', title: 'Kilometerstand passt zum Steuergerät', text: `Tacho ${km(tachoKm)}, Steuergerät ${km(s.odo)}.` });
  }
  return out;
}

/** Messreihe als CSV (Semikolon, Dezimalkomma – öffnet in Excel ohne Umstellen). */
export function logCsv(cols: { label: string; unit: string }[], rows: { t: number; v: (number | null)[] }[]): string {
  const head = ['Zeit (s)', ...cols.map((c) => (c.unit ? `${c.label} (${c.unit})` : c.label))].join(';');
  const num = (v: number | null) => (v === null ? '' : String(Math.round(v * 100) / 100).replace('.', ','));
  return [head, ...rows.map((r) => [num(r.t), ...r.v.map(num)].join(';'))].join('\r\n');
}
