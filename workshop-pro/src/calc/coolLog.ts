/**
 * Kühlprotokoll (Temperaturkontrolle der Kühlkette) – reine Logik, ohne Speicher und Oberfläche.
 *
 * Grenzwerte trägt der Betrieb je Gerät selbst ein. Die Vorschläge unten sind übliche Richtwerte und ersetzen nicht
 * die Herstellerangaben, das eigene HACCP-Konzept und die Vorgaben der zuständigen Lebensmittelüberwachung.
 */

export type UnitKind = 'kuehlschrank' | 'kuehlzelle' | 'tiefkuehl' | 'theke' | 'sonstiges';
export const UNIT_KINDS: { id: UnitKind; label: string; max: number | null; hint: string }[] = [
  { id: 'kuehlschrank', label: 'Kühlschrank', max: 7, hint: 'Richtwert höchstens +7 °C für gekühlte Lebensmittel allgemein' },
  { id: 'kuehlzelle', label: 'Kühlzelle / Kühlraum', max: 7, hint: 'Richtwert höchstens +7 °C für gekühlte Lebensmittel allgemein' },
  { id: 'tiefkuehl', label: 'Tiefkühltruhe / Tiefkühler', max: -18, hint: 'Tiefgefrorene Lebensmittel: −18 °C oder kälter' },
  { id: 'theke', label: 'Kühltheke / Vitrine', max: 7, hint: 'Richtwert höchstens +7 °C für gekühlte Lebensmittel allgemein' },
  { id: 'sonstiges', label: 'Sonstiges Gerät', max: null, hint: 'Grenzwert selbst eintragen' },
];
export const LIMIT_NOTE =
  'Vorschläge sind Richtwerte. Für empfindliche Ware (z. B. Hackfleisch, frischer Fisch) gelten strengere Höchstwerte – maßgeblich sind Herstellerangaben, dein HACCP-Konzept und die Vorgaben deiner Lebensmittelüberwachung.';

/** Übliche Maßnahmen bei einer Abweichung – zum Antippen, eigener Text ist immer möglich. */
export const ACTIONS = [
  'Tür war offen – geschlossen, in 30 Minuten nachmessen',
  'Gerät frisch befüllt – nachmessen',
  'Ware in anderes Kühlgerät umgelagert',
  'Ware geprüft und entsorgt',
  'Abtauen / Gerät gereinigt',
  'Techniker / Kältefirma informiert',
];

export interface CoolUnit { id: string; name: string; kind: UnitKind; max: number | null; min: number | null; checks: 1 | 2 | 3; location: string; active: boolean; updatedAt: string }
export interface CoolEntry {
  id: string; unitId: string;
  /** Messzeitpunkt, Ortszeit „JJJJ-MM-TTTHH:MM“ */
  at: string;
  temp: number;
  /** Kürzel oder Name der messenden Person */
  by: string;
  /** Maßnahme bei Abweichung (Pflicht, wenn außerhalb des Grenzwerts) */
  action: string;
  note: string;
  /** Speicherzeitpunkt (ISO, UTC) – zeigt nachträgliche Einträge */
  savedAt: string;
  /** Gestrichen statt gelöscht: bleibt im Protokoll sichtbar */
  voided?: { at: string; by: string; reason: string };
  /** Gerät, auf dem der Eintrag gemacht wurde (für die Übertragung Tablet → Rechner) */
  device?: string;
  /** Grenzwerte des Geräts im Moment der Messung – damit eine spätere Änderung alte Einträge nicht umwertet. Fehlt bei Einträgen aus älteren Versionen. */
  lim?: { max: number | null; min: number | null };
}

export type Verdict = 'ok' | 'warm' | 'kalt' | 'offen';
/** Bewertung gegen die eigenen Grenzwerte. „offen“: für das Gerät ist kein Grenzwert eingetragen. */
export function verdict(u: Pick<CoolUnit, 'max' | 'min'>, temp: number): Verdict {
  if (u.max === null && u.min === null) return 'offen';
  if (u.max !== null && temp > u.max) return 'warm';
  if (u.min !== null && temp < u.min) return 'kalt';
  return 'ok';
}
/** Bewertung eines gespeicherten Eintrags: gegen die Grenzwerte von damals, sonst (alte Einträge) gegen die heutigen. */
export const entryVerdict = (u: Pick<CoolUnit, 'max' | 'min'>, e: Pick<CoolEntry, 'temp' | 'lim'>): Verdict => verdict(e.lim ?? u, e.temp);
export const VERDICT_TEXT: Record<Verdict, string> = { ok: 'in Ordnung', warm: 'zu warm', kalt: 'zu kalt', offen: 'kein Grenzwert' };

export const fmtTemp = (t: number) => `${t > 0 ? '+' : t < 0 ? '−' : '±'}${Math.abs(t).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C`;
export const limitText = (u: Pick<CoolUnit, 'max' | 'min'>) =>
  u.max !== null && u.min !== null ? `${fmtTemp(u.min)} bis ${fmtTemp(u.max)}` : u.max !== null ? `höchstens ${fmtTemp(u.max)}` : u.min !== null ? `mindestens ${fmtTemp(u.min)}` : 'kein Grenzwert';

/** Temperatur aus Eingabe: Komma oder Punkt, Minuszeichen in allen Schreibweisen. null, wenn keine Zahl oder unplausibel (−60 … +60 °C). */
export function parseTemp(raw: string): number | null {
  const s = raw.trim().replace(/[−–]/g, '-').replace(',', '.').replace(/\s*°?\s*c?$/i, '');
  if (!/^[+-]?\d{1,2}(\.\d{1,2})?$/.test(s)) return null;
  const v = Math.round(Number(s) * 10) / 10;
  return v >= -60 && v <= 60 ? v : null;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const localStamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const dayOf = (at: string) => at.slice(0, 10);
export const fmtDay = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');
export const fmtAt = (at: string) => `${fmtDay(at)} ${at.slice(11, 16)}`;

/** Messrunden am Tag. Zuordnung nach Uhrzeit, damit Morgen- und Abendmessung getrennt im Bogen stehen. */
export const SLOT_LABELS: Record<1 | 2 | 3, string[]> = { 1: ['Messung'], 2: ['Morgens', 'Abends'], 3: ['Morgens', 'Mittags', 'Abends'] };
export function slotOf(checks: 1 | 2 | 3, at: string): number {
  const h = Number(at.slice(11, 13));
  if (checks === 1) return 0;
  if (checks === 2) return h < 13 ? 0 : 1;
  return h < 11 ? 0 : h < 16 ? 1 : 2;
}

const live = (e: CoolEntry) => !e.voided;

/** Stand eines Geräts an einem Tag: welche Runden erledigt sind, letzte Messung, Abweichung ohne Maßnahme. */
export function dayState(u: CoolUnit, entries: CoolEntry[], day: string) {
  const list = entries.filter((e) => live(e) && e.unitId === u.id && dayOf(e.at) === day).sort((a, b) => a.at.localeCompare(b.at));
  const slots = SLOT_LABELS[u.checks].map((label, i) => ({ label, entry: list.filter((e) => slotOf(u.checks, e.at) === i).at(-1) }));
  return { list, slots, done: slots.every((s) => !!s.entry), last: list.at(-1), missingAction: list.some((e) => entryVerdict(u, e) !== 'ok' && entryVerdict(u, e) !== 'offen' && !e.action.trim()) };
}

/** Offene Messungen heute über alle aktiven Geräte (nur Runden, deren Zeit schon begonnen hat). */
export function openToday(units: CoolUnit[], entries: CoolEntry[], now = localStamp()): { unit: CoolUnit; slot: string }[] {
  const day = dayOf(now), cur = slotOf(3, now);
  const out: { unit: CoolUnit; slot: string }[] = [];
  for (const u of units.filter((x) => x.active)) {
    const st = dayState(u, entries, day);
    st.slots.forEach((s, i) => {
      const startsLater = u.checks === 2 ? i === 1 && Number(now.slice(11, 13)) < 13 : u.checks === 3 ? i > cur : false;
      if (!s.entry && !startsLater) out.push({ unit: u, slot: s.label });
    });
  }
  return out;
}

/** Monatsbogen eines Geräts: je Tag die Runden mit Wert, Uhrzeit, Kürzel, Bewertung. */
export function monthSheet(u: CoolUnit, entries: CoolEntry[], year: number, month: number) {
  const days = new Date(year, month, 0).getDate();
  const ym = `${year}-${pad(month)}`;
  const mine = entries.filter((e) => e.unitId === u.id && e.at.startsWith(ym));
  const rows = Array.from({ length: days }, (_, i) => {
    const day = `${ym}-${pad(i + 1)}`;
    const st = dayState(u, mine, day);
    return { day, slots: st.slots.map((s) => s.entry ?? null), extra: st.list.filter((e) => !st.slots.some((s) => s.entry?.id === e.id)) };
  });
  const measured = mine.filter(live);
  const deviations = measured.filter((e) => { const v = entryVerdict(u, e); return v === 'warm' || v === 'kalt'; });
  return { rows, labels: SLOT_LABELS[u.checks], deviations, voided: mine.filter((e) => !!e.voided), count: measured.length };
}

/** Eintrag gilt als nachgetragen, wenn er mehr als 2 Stunden nach dem Messzeitpunkt gespeichert wurde (eigene Festlegung). */
export function isLate(e: CoolEntry): boolean {
  const at = new Date(`${e.at}:00`).getTime(), saved = new Date(e.savedAt).getTime();
  return Number.isFinite(at) && Number.isFinite(saved) && saved - at > 2 * 3600_000;
}

/** CSV für Tabellenprogramme (Semikolon, deutsche Zahlen). */
export function coolCsv(units: CoolUnit[], entries: CoolEntry[]): string {
  const q = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const head = 'Gerät;Messzeit;Temperatur °C;Grenzwert;Bewertung;Kürzel;Maßnahme;Bemerkung;Gespeichert;Gestrichen';
  const lines = [...entries].sort((a, b) => a.at.localeCompare(b.at)).map((e) => {
    const u = units.find((x) => x.id === e.unitId);
    return [u?.name ?? '?', fmtAt(e.at), e.temp.toLocaleString('de-DE'), u ? limitText(e.lim ?? u) : '', u ? VERDICT_TEXT[entryVerdict(u, e)] : '', e.by, e.action, e.note, e.savedAt, e.voided ? `${e.voided.reason} (${e.voided.by})` : ''].map((x) => q(String(x))).join(';');
  });
  return [head, ...lines].join('\r\n');
}

/**
 * Übertragung Tablet → Rechner: zwei Stände zusammenführen. Nichts geht verloren:
 * Einträge werden über ihre Kennung vereinigt (gestrichen gewinnt), Geräte nach jüngster Änderung.
 */
export function mergeCool(a: { units: CoolUnit[]; entries: CoolEntry[] }, b: { units: CoolUnit[]; entries: CoolEntry[] }) {
  const units = new Map(a.units.map((u) => [u.id, u]));
  let newUnits = 0, newEntries = 0, voidedNow = 0;
  for (const u of b.units) {
    const cur = units.get(u.id);
    if (!cur) { units.set(u.id, u); newUnits++; } else if (u.updatedAt > cur.updatedAt) units.set(u.id, u);
  }
  const entries = new Map(a.entries.map((e) => [e.id, e]));
  for (const e of b.entries) {
    const cur = entries.get(e.id);
    if (!cur) { entries.set(e.id, e); newEntries++; } else {
      // Maßnahmen werden nur angehängt (addAction) – beide Seiten vereinigen, nichts verlieren
      const parts = [...new Set([...cur.action.split('; '), ...e.action.split('; ')].map((x) => x.trim()).filter(Boolean))];
      let next = parts.join('; ') !== cur.action ? { ...cur, action: parts.join('; ') } : cur;
      if (!next.lim && e.lim) next = { ...next, lim: e.lim };
      if (e.voided && !cur.voided) { next = { ...next, voided: e.voided }; voidedNow++; }
      if (next !== cur) entries.set(e.id, next);
    }
  }
  return { units: [...units.values()], entries: [...entries.values()].sort((x, y) => x.at.localeCompare(y.at)), newUnits, newEntries, voidedNow };
}

/** Kurze Namen für die Auswahlknöpfe in der Tagesabfrage */
export const KIND_SHORT: Record<UnitKind, string> = { kuehlschrank: 'Kühlschrank', tiefkuehl: 'Tiefkühltruhe', kuehlzelle: 'Kühlzelle', theke: 'Kühltheke', sonstiges: 'Sonstiges' };
const COLD_KINDS: UnitKind[] = ['kuehlschrank', 'kuehlzelle', 'theke'];

/**
 * Bereiche zum Antippen. Nur „höchstens +7 °C“ und „−18 °C oder kälter“ sind die üblichen Richtwerte (siehe UNIT_KINDS);
 * die übrigen sind Auswahlmöglichkeiten für strengere eigene Vorgaben (HACCP-Konzept, Hersteller) – keine Norm.
 */
export function rangePresets(kind: UnitKind): { label: string; min: number | null; max: number | null; note?: string }[] {
  if (kind === 'tiefkuehl') return [
    { label: '−18 °C oder kälter', min: null, max: -18, note: 'Richtwert' },
    { label: '−25 bis −18 °C', min: -25, max: -18 },
    { label: '−20 °C oder kälter', min: null, max: -20 },
  ];
  if (COLD_KINDS.includes(kind)) return [
    { label: 'höchstens +7 °C', min: null, max: 7, note: 'Richtwert' },
    { label: '0 bis +7 °C', min: 0, max: 7 },
    { label: '0 bis +4 °C', min: 0, max: 4 },
    { label: '0 bis +2 °C', min: 0, max: 2 },
  ];
  return [];
}

/** Temperaturen zum Antippen: ganze Grad rund um den erlaubten Bereich (feiner mit −/+ 0,5). */
export function quickTemps(u: Pick<CoolUnit, 'kind' | 'max' | 'min'>): number[] {
  const frozen = u.kind === 'tiefkuehl' || (u.max !== null && u.max < 0);
  const max = u.max ?? (u.min !== null ? u.min + 8 : frozen ? -18 : 7);
  const lo = Math.ceil((u.min ?? max - (frozen ? 6 : 7)) - 1), hi = Math.floor(max + 3);
  const out: number[] = [];
  for (let t = lo; t <= hi && out.length < 14; t++) out.push(t);
  return out;
}

/** Tagesabfrage beim Start: Geräte, bei denen die aktuelle Messrunde noch offen ist; Geräte ohne Grenzwert zuerst. */
export function startQuestion(units: CoolUnit[], entries: CoolEntry[], now = localStamp()): { unit: CoolUnit; slot: string; needsRange: boolean }[] {
  const open = openToday(units, entries, now);
  const byUnit = new Map<string, { unit: CoolUnit; slots: string[] }>();
  for (const o of open) { const x = byUnit.get(o.unit.id) ?? { unit: o.unit, slots: [] }; x.slots.push(o.slot); byUnit.set(o.unit.id, x); }
  return [...byUnit.values()].map(({ unit, slots }) => ({ unit, slot: slots.join(', '), needsRange: unit.max === null && unit.min === null }))
    .sort((a, b) => Number(b.needsRange) - Number(a.needsRange));
}
