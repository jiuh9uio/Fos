/**
 * Bauteile prüfen mit dem Multimeter: i. O. / n. i. O. für typische elektrische Bauteile in Geräten und Maschinen.
 * Sollwerte werden – wo es geht – aus dem Typenschild gerechnet (Heizelement R = U² / P, Leitung R = L / (56 · A),
 * NTC nach B-Wert, Pt100/Pt1000 nach IEC 60751). Wo es keine rechenbare Vorgabe gibt, zählt die Datenblatt-Angabe,
 * die der Nutzer einträgt. Toleranzen und Schwellen sind Richtwerte der Praxis, einstellbar und als solche benannt.
 * Alle Messungen am ausgesteckten, spannungsfreien Gerät – außer wo ausdrücklich „Spannung messen“ steht.
 */
import { isNum } from '../core/num';
import type { IoRow, IoVerdict } from './ioCheck';

export type Yn = '' | 'ja' | 'nein';
export interface PartField { key: string; label: string; kind: 'num' | 'yn' | 'select'; unit?: string; help?: string; options?: { value: string; label: string }[]; def?: number | string }
export type Values = Record<string, number | string>;
export interface PartDef {
  id: string; title: string; group: 'Schutz & Schalten' | 'Wärme' | 'Motor & Antrieb' | 'Fühler & Elektronik' | 'Leitung & Versorgung';
  /** so wird gemessen */ how: string;
  /** Stammdaten (Typenschild, Datenblatt) und Messwerte */ fields: PartField[];
  check: (v: Values) => IoRow[];
}

const f = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const n = (v: Values, k: string) => (typeof v[k] === 'number' ? (v[k] as number) : NaN);
const S_PRAXIS = 'Richtwert der Praxis';
const ohm = (v: number) => (v >= 1e6 ? `${f(v / 1e6, 2)} MΩ` : v >= 1000 ? `${f(v / 1000, 2)} kΩ` : `${f(v, v < 10 ? 2 : 1)} Ω`);

/** Durchgang ja/nein gegen die Erwartung. */
function yn(key: string, label: string, val: unknown, want: 'ja' | 'nein', bad: string, source = 'Funktionsprinzip des Bauteils'): IoRow {
  const v = val === 'ja' || val === 'nein' ? val : '';
  return { key, label, verdict: (v === '' ? 'offen' : v === want ? 'io' : 'nio') as IoVerdict, measured: v === '' ? '–' : v === 'ja' ? 'Durchgang' : 'kein Durchgang', limit: want === 'ja' ? 'Durchgang' : 'kein Durchgang', source, note: v !== '' && v !== want ? bad : undefined };
}
/** Messwert gegen Sollwert ± Toleranz. */
function within(key: string, label: string, measured: number, nominal: number, tolPct: number, unit: (v: number) => string, source: string, low: string, high: string): IoRow {
  if (!isNum(nominal) || nominal <= 0) return { key, label, verdict: 'offen', measured: isNum(measured) ? unit(measured) : '–', limit: 'Sollwert fehlt', source };
  const lo = nominal * (1 - tolPct / 100), hi = nominal * (1 + tolPct / 100);
  const verdict: IoVerdict = !isNum(measured) ? 'offen' : measured >= lo - 1e-9 && measured <= hi + 1e-9 ? 'io' : 'nio';
  return { key, label, verdict, measured: isNum(measured) ? unit(measured) : '–', limit: `${unit(lo)} … ${unit(hi)}`, source, note: verdict === 'nio' ? (measured < lo ? low : high) : `Soll ${unit(nominal)} ± ${f(tolPct, 0)} %` };
}
const YN_FIELD = (key: string, label: string, help?: string): PartField => ({ key, label, kind: 'yn', help });
const NUM = (key: string, label: string, unit: string, help?: string, def?: number): PartField => ({ key, label, kind: 'num', unit, help, def });

/** NTC nach der B-Wert-Gleichung. */
export const ntcOhm = (r25: number, b: number, tempC: number) => r25 * Math.exp(b * (1 / (tempC + 273.15) - 1 / 298.15));
/** Platin-Fühler nach IEC 60751 (0 … 850 °C; darunter mit Zusatzglied). */
export function ptOhm(r0: number, t: number): number {
  const A = 3.9083e-3, B = -5.775e-7, C = -4.183e-12;
  return t >= 0 ? r0 * (1 + A * t + B * t * t) : r0 * (1 + A * t + B * t * t + C * (t - 100) * t * t * t);
}

export const PARTS: PartDef[] = [
  { id: 'sicherung', group: 'Schutz & Schalten', title: 'Sicherung (Fein- oder Schmelzsicherung)', how: 'Sicherung herausnehmen und über beide Kappen auf Durchgang prüfen.',
    fields: [YN_FIELD('d', 'Durchgang über die Sicherung')],
    check: (v) => [yn('d', 'Durchgang über die Sicherung', v.d, 'ja', 'Sicherung ist durchgebrannt. Nur durch denselben Typ und Wert ersetzen – und die Ursache suchen (Kurzschluss, blockierter Motor), sonst brennt die neue gleich wieder durch.')] },
  { id: 'schalter', group: 'Schutz & Schalten', title: 'Schalter, Taster, Türkontakt', how: 'Bauteil abklemmen oder Gerät ausstecken. Über die beiden Anschlüsse eines Kontakts messen – einmal betätigt, einmal unbetätigt.',
    fields: [{ key: 'art', label: 'Kontaktart', kind: 'select', def: 'no', options: [{ value: 'no', label: 'Schließer (betätigt = ein)' }, { value: 'nc', label: 'Öffner (betätigt = aus)' }] }, YN_FIELD('ein', 'Durchgang, wenn betätigt'), YN_FIELD('aus', 'Durchgang, wenn nicht betätigt'), NUM('r', 'Widerstand bei geschlossenem Kontakt', 'Ω', 'optional – zeigt verbrannte Kontakte')],
    check: (v) => {
      const no = v.art !== 'nc';
      const rows = [yn('ein', 'Betätigt', v.ein, no ? 'ja' : 'nein', no ? 'Kontakt schließt nicht – Schalter defekt oder Kontakte verbrannt.' : 'Kontakt öffnet nicht – verklebt oder verschweißt.'), yn('aus', 'Nicht betätigt', v.aus, no ? 'nein' : 'ja', no ? 'Kontakt bleibt geschlossen – verklebt oder verschweißt.' : 'Kontakt schließt nicht – Schalter defekt.')];
      const r = n(v, 'r');
      if (isNum(r)) rows.push({ key: 'r', label: 'Übergangswiderstand', verdict: r <= 1 ? 'io' : 'nio', measured: ohm(r), limit: '≤ 1 Ω', source: S_PRAXIS, note: r > 1 ? 'Kontakte verbrannt oder oxidiert – der Schalter wird unter Last heiß.' : 'Widerstand der Messleitungen vorher abziehen.' });
      return rows;
    } },
  { id: 'relais', group: 'Schutz & Schalten', title: 'Relais / Schütz', how: 'Ausgebaut oder abgeklemmt messen: erst die Spule (A1–A2), dann die Kontakte im Ruhezustand. Zum Prüfen „angezogen“ die Spule mit ihrer Nennspannung versorgen oder den Anker von Hand drücken.',
    fields: [YN_FIELD('spule', 'Spule: Durchgang (A1–A2)'), NUM('rs', 'Spulenwiderstand gemessen', 'Ω', 'optional'), NUM('rsoll', 'Spulenwiderstand laut Datenblatt', 'Ω', 'optional'), YN_FIELD('noRuhe', 'Schließer in Ruhe: Durchgang'), YN_FIELD('noAn', 'Schließer angezogen: Durchgang'), YN_FIELD('ncRuhe', 'Öffner in Ruhe: Durchgang', 'nur wenn vorhanden')],
    check: (v) => {
      const rows = [yn('spule', 'Spule', v.spule, 'ja', 'Spule unterbrochen – das Relais zieht nicht mehr an.')];
      if (isNum(n(v, 'rs')) && isNum(n(v, 'rsoll'))) rows.push(within('rs', 'Spulenwiderstand', n(v, 'rs'), n(v, 'rsoll'), 15, ohm, 'Datenblatt ± 15 % (Richtwert)', 'Deutlich zu niedrig – Windungsschluss in der Spule.', 'Deutlich zu hoch – Spule oder Anschluss beschädigt.'));
      rows.push(yn('noRuhe', 'Schließer in Ruhe', v.noRuhe, 'nein', 'Kontakt klebt – Relais tauschen.'), yn('noAn', 'Schließer angezogen', v.noAn, 'ja', 'Kontakt schließt nicht – abgebrannt.'));
      if (v.ncRuhe === 'ja' || v.ncRuhe === 'nein') rows.push(yn('ncRuhe', 'Öffner in Ruhe', v.ncRuhe, 'ja', 'Öffner hat keinen Durchgang – Kontakt abgebrannt.'));
      return rows;
    } },
  { id: 'thermo', group: 'Schutz & Schalten', title: 'Thermostat, Temperaturbegrenzer, Thermosicherung', how: 'Im kalten Zustand über die beiden Anschlüsse messen. Regler und Begrenzer sind kalt geschlossen; ein Begrenzer mit Rückstellknopf muss vorher eingedrückt werden.',
    fields: [YN_FIELD('kalt', 'Durchgang im kalten Zustand')],
    check: (v) => [yn('kalt', 'Kalt geschlossen', v.kalt, 'ja', 'Kein Durchgang: Thermosicherung hat ausgelöst oder Regler ist defekt. Eine ausgelöste Thermosicherung ist ein Zeichen für Überhitzung – Ursache suchen (Lüfter, Verkalkung, verstopfter Luftweg), nie überbrücken.')] },

  { id: 'druckschalter', group: 'Schutz & Schalten', title: 'Druckschalter, Druckwächter, Niveauschalter', how: 'Stecker abziehen. Zwischen dem gemeinsamen Anschluss und den Schaltkontakten messen – erst ohne Druck, dann mit Druck (bei Niveauschaltern leicht in den Schlauch blasen, bis es klickt; bei Kompressor-Druckschaltern den Kessel füllen bzw. entleeren). Welcher Kontakt Öffner und welcher Schließer ist, steht auf dem Schalter oder im Schaltplan.',
    fields: [YN_FIELD('ncRuhe', 'Öffner ohne Druck: Durchgang'), YN_FIELD('noRuhe', 'Schließer ohne Druck: Durchgang', 'nur wenn vorhanden'), YN_FIELD('ncDruck', 'Öffner mit Druck: Durchgang'), YN_FIELD('noDruck', 'Schließer mit Druck: Durchgang', 'nur wenn vorhanden'), YN_FIELD('klick', 'Schaltet hörbar um und hält den Druck', 'Membran und Schlauch dicht?')],
    check: (v) => {
      const rows = [yn('ncRuhe', 'Öffner ohne Druck', v.ncRuhe, 'ja', 'Kein Durchgang im Ruhezustand – Kontakt abgebrannt oder Schalter hängt in Schaltstellung.'), yn('ncDruck', 'Öffner mit Druck', v.ncDruck, 'nein', 'Schaltet unter Druck nicht um – Membran undicht, Schlauch verstopft oder Kontakt verschweißt.')];
      if (v.noRuhe === 'ja' || v.noRuhe === 'nein') rows.push(yn('noRuhe', 'Schließer ohne Druck', v.noRuhe, 'nein', 'Kontakt klebt.'));
      if (v.noDruck === 'ja' || v.noDruck === 'nein') rows.push(yn('noDruck', 'Schließer mit Druck', v.noDruck, 'ja', 'Schließt unter Druck nicht – Kontakt abgebrannt oder Schaltpunkt wird nicht erreicht.'));
      rows.push({ key: 'klick', label: 'Umschalten und Dichtheit', verdict: v.klick === 'ja' ? 'io' : v.klick === 'nein' ? 'nio' : 'offen', measured: v.klick === 'ja' ? 'schaltet, hält Druck' : v.klick === 'nein' ? 'schaltet nicht oder verliert Druck' : '–', limit: 'klickt und hält den Druck', source: 'Funktionsprinzip des Bauteils', note: v.klick === 'nein' ? 'Zuerst den Schlauch und die Luftfalle prüfen (verstopft, abgeknickt, porös) – der Schalter selbst ist seltener defekt.' : undefined });
      return rows;
    } },

  { id: 'heizung', group: 'Wärme', title: 'Heizelement (Heizstab, Kochplatte, Wasserkocher, Heizlüfter)', how: 'Gerät ausstecken, Heizelement abklemmen. Widerstand über die beiden Anschlüsse messen, danach jeden Anschluss gegen das Metallgehäuse.',
    fields: [NUM('p', 'Leistung laut Typenschild', 'W'), NUM('u', 'Nennspannung', 'V', undefined, 230), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert', 10), NUM('r', 'Widerstand gemessen', 'Ω', 'zeigt das Messgerät „OL“, Feld leer lassen und unten „kein Durchgang“ wählen'), YN_FIELD('d', 'Durchgang über das Heizelement'), YN_FIELD('g', 'Durchgang Anschluss gegen Gehäuse')],
    check: (v) => {
      const soll = isNum(n(v, 'p')) && n(v, 'p') > 0 && isNum(n(v, 'u')) ? (n(v, 'u') ** 2) / n(v, 'p') : NaN;
      return [yn('d', 'Heizelement durchgängig', v.d, 'ja', 'Heizwendel unterbrochen – Heizelement tauschen.'),
        within('r', 'Widerstand', n(v, 'r'), soll, isNum(n(v, 'tol')) ? n(v, 'tol') : 10, ohm, 'gerechnet: R = U² / P', 'Deutlich zu niedrig – Windungsschluss; das Element zieht zu viel Strom.', 'Deutlich zu hoch – Heizwendel angegriffen oder Übergangswiderstand am Anschluss.'),
        yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Masseschluss: Das Heizelement ist durchgeschlagen (löst den FI aus). Tauschen. Ein Multimeter findet nur grobe Schlüsse – sicher ist erst die Isolationsmessung.')];
    } },
  { id: 'lampe', group: 'Wärme', title: 'Glüh- oder Halogenlampe, Backofenlampe', how: 'Lampe herausnehmen und über Fußkontakt und Gewinde (bzw. beide Stifte) messen.',
    fields: [YN_FIELD('d', 'Durchgang über die Lampe')],
    check: (v) => [yn('d', 'Glühfaden', v.d, 'ja', 'Glühfaden durchgebrannt. Der Kaltwiderstand einer intakten Lampe ist viel kleiner, als die Leistung vermuten lässt – das ist normal.')] },

  { id: 'zuendtrafo', group: 'Wärme', title: 'Zündtrafo (Öl- und Gasbrenner)', how: 'LEBENSGEFAHR durch Hochspannung: nur am ausgeschalteten, spannungsfreien Brenner messen, niemals die Ausgangsspannung messen. Netzanschluss und Zündkabel abziehen. Primärseite (Netzanschluss) und Sekundärseite (die beiden Hochspannungsausgänge) auf Durchgang messen. Elektronische Zündgeräte lassen sich so nicht prüfen – dort zählen nur Sichtprüfung und Funkenbild.',
    fields: [YN_FIELD('p', 'Primärwicklung: Durchgang'), YN_FIELD('s', 'Sekundärwicklung: messbarer Widerstand zwischen den Hochspannungsausgängen', 'liegt im Kiloohm-Bereich – Messbereich hochstellen'), NUM('rs', 'Sekundärwiderstand gemessen', 'kΩ', 'optional'), NUM('rsoll', 'Sekundärwiderstand laut Datenblatt', 'kΩ', 'optional'), YN_FIELD('pg', 'Durchgang Primäranschluss gegen Gehäuse'), { key: 'sicht', label: 'Sichtprüfung Trafo, Zündkabel, Elektroden', kind: 'select', def: '', options: [{ value: '', label: '– noch nicht geprüft –' }, { value: 'ok', label: 'unauffällig' }, { value: 'bad', label: 'Risse, Brandspuren, ausgelaufene Vergussmasse, poröse Kabel, verrußte oder abgebrannte Elektroden' }] }],
    check: (v) => {
      const rows = [yn('p', 'Primärwicklung', v.p, 'ja', 'Primärwicklung unterbrochen – Trafo tauschen.'), yn('s', 'Sekundärwicklung', v.s, 'ja', 'Sekundärwicklung unterbrochen – kein Zündfunke. (Bei elektronischen Zündgeräten ist „kein Durchgang“ normal.)')];
      if (isNum(n(v, 'rs')) && isNum(n(v, 'rsoll'))) rows.push(within('rs', 'Sekundärwiderstand', n(v, 'rs'), n(v, 'rsoll'), 20, (x) => `${f(x, 1)} kΩ`, 'Datenblatt ± 20 % (Richtwert)', 'Deutlich zu niedrig – Windungsschluss, schwacher Funke.', 'Deutlich zu hoch – Wicklung beschädigt.'));
      rows.push(yn('pg', 'Primär gegen Gehäuse', v.pg, 'nein', 'Masseschluss der Primärwicklung – Trafo tauschen.'),
        { key: 'sicht', label: 'Sichtprüfung', verdict: v.sicht === 'ok' ? 'io' : v.sicht === 'bad' ? 'nio' : 'offen', measured: v.sicht === 'ok' ? 'unauffällig' : v.sicht === 'bad' ? 'beschädigt' : '–', limit: 'keine Risse, Brandspuren, porösen Kabel', source: 'Sichtprüfung', note: v.sicht === 'bad' ? 'Beschädigte Teile tauschen. Elektrodenabstand und -stellung nach Angabe des Brennerherstellers einstellen.' : 'Die Sekundärseite ist bei vielen Zündtrafos mit dem Gehäuse verbunden – Durchgang dorthin ist dann normal.' });
      return rows;
    } },
  { id: 'magnetron', group: 'Wärme', title: 'Magnetron (Mikrowelle)', how: 'LEBENSGEFAHR: Im Mikrowellengerät liegt Hochspannung an, und der Hochspannungskondensator bleibt auch ausgesteckt geladen. Nur als Fachkraft: ausstecken, Kondensator fachgerecht entladen, Anschlüsse am Magnetron abziehen. Dann zwischen den beiden Heizfaden-Anschlüssen messen und jeden Anschluss gegen das Metallgehäuse. Gerät niemals offen betreiben.',
    fields: [NUM('r', 'Widerstand zwischen den beiden Heizfaden-Anschlüssen', 'Ω', 'Messleitungen vorher kurzschließen und den Wert abziehen'), YN_FIELD('d', 'Durchgang zwischen den Heizfaden-Anschlüssen'), YN_FIELD('g', 'Durchgang Anschluss gegen Gehäuse'), { key: 'sicht', label: 'Sichtprüfung', kind: 'select', def: '', options: [{ value: '', label: '– noch nicht geprüft –' }, { value: 'ok', label: 'unauffällig' }, { value: 'bad', label: 'Magnet gerissen, Antennenkappe verbrannt, Brandspuren, Kühlrippen verfärbt' }] }],
    check: (v) => {
      const r = n(v, 'r');
      return [yn('d', 'Heizfaden durchgängig', v.d, 'ja', 'Heizfaden unterbrochen – Magnetron defekt, das Gerät läuft, heizt aber nicht.'),
        { key: 'r', label: 'Heizfaden-Widerstand', verdict: !isNum(r) ? 'offen' : r >= 0 && r < 1 ? 'io' : 'nio', measured: isNum(r) ? ohm(r) : '–', limit: 'unter 1 Ω', source: S_PRAXIS, note: isNum(r) && r >= 1 ? 'Zu hoch – Heizfaden oder Anschluss beschädigt (Steckkontakte auf Brandspuren prüfen).' : 'Der Heizfaden ist sehr niederohmig – der Widerstand der Messleitungen fällt ins Gewicht.' },
        yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Schluss zum Gehäuse – Magnetron defekt (oft brennt dabei die Hochspannungssicherung durch).'),
        { key: 'sicht', label: 'Sichtprüfung', verdict: v.sicht === 'ok' ? 'io' : v.sicht === 'bad' ? 'nio' : 'offen', measured: v.sicht === 'ok' ? 'unauffällig' : v.sicht === 'bad' ? 'beschädigt' : '–', limit: 'Magnete ganz, Antenne sauber', source: 'Sichtprüfung', note: v.sicht === 'bad' ? 'Tauschen. Auch Hohlleiter-Abdeckung im Garraum prüfen.' : 'Misst das Magnetron gut und das Gerät heizt trotzdem nicht: Hochspannungsdiode, -kondensator, -sicherung und Türschalter prüfen.' }];
    } },

  { id: 'kondensator', group: 'Motor & Antrieb', title: 'Kondensator (Motor-, Betriebs-, Anlaufkondensator)', how: 'ACHTUNG: Kondensator vor dem Anfassen entladen (über einen Widerstand, nicht kurzschließen) und abklemmen. Kapazität mit dem Multimeter im Bereich µF messen. Sichtprüfung: aufgebläht, ausgelaufen, verschmort?',
    fields: [NUM('c', 'Kapazität laut Aufdruck', 'µF'), NUM('tol', 'Toleranz laut Aufdruck', '%', 'steht meist dabei, z. B. ± 5 %', 5), NUM('m', 'Kapazität gemessen', 'µF'), { key: 'sicht', label: 'Sichtprüfung', kind: 'select', def: '', options: [{ value: '', label: '– noch nicht geprüft –' }, { value: 'ok', label: 'unauffällig' }, { value: 'bad', label: 'aufgebläht, ausgelaufen oder verschmort' }] }],
    check: (v) => [
      { key: 'sicht', label: 'Sichtprüfung', verdict: v.sicht === 'ok' ? 'io' : v.sicht === 'bad' ? 'nio' : 'offen', measured: v.sicht === 'ok' ? 'unauffällig' : v.sicht === 'bad' ? 'beschädigt' : '–', limit: 'keine Beule, kein Austritt', source: 'Sichtprüfung', note: v.sicht === 'bad' ? 'Tauschen – unabhängig vom Messwert.' : undefined },
      within('m', 'Kapazität', n(v, 'm'), n(v, 'c'), isNum(n(v, 'tol')) ? n(v, 'tol') : 5, (x) => `${f(x, 2)} µF`, 'Aufdruck des Kondensators', 'Kapazität verloren – typischer Altersfehler: Motor brummt, läuft schwer oder gar nicht an. Durch gleichen Wert und gleiche Spannung ersetzen.', 'Höher als der Aufdruck erlaubt – Kondensator innen beschädigt, tauschen.'),
    ] },
  { id: 'motor1', group: 'Motor & Antrieb', title: 'Einphasen-Motor (Haupt- und Hilfswicklung)', how: 'Motor abklemmen. Zwischen den drei Wicklungsanschlüssen messen: Hauptwicklung, Hilfswicklung und beide in Reihe. Dann jeden Anschluss gegen das Motorgehäuse.',
    fields: [NUM('h', 'Hauptwicklung', 'Ω'), NUM('z', 'Hilfswicklung', 'Ω'), NUM('s', 'Beide in Reihe', 'Ω', 'optional – muss etwa die Summe sein'), YN_FIELD('g', 'Durchgang Wicklung gegen Gehäuse')],
    check: (v) => {
      const h = n(v, 'h'), z = n(v, 'z'), s = n(v, 's');
      const w = (key: string, label: string, r: number): IoRow => ({ key, label, verdict: !isNum(r) ? 'offen' : r > 0.2 && r < 2000 ? 'io' : 'nio', measured: isNum(r) ? ohm(r) : '–', limit: 'messbarer Widerstand (nicht 0, nicht unendlich)', source: S_PRAXIS, note: isNum(r) && r <= 0.2 ? 'Praktisch Kurzschluss – Windungsschluss.' : isNum(r) && r >= 2000 ? 'Unterbrochen – Wicklung oder eingebauter Thermoschutz offen (abkühlen lassen und erneut messen).' : undefined });
      const rows = [w('h', 'Hauptwicklung', h), w('z', 'Hilfswicklung', z)];
      if (isNum(h) && isNum(z)) rows.push({ key: 'verh', label: 'Verhältnis', verdict: z >= h ? 'io' : 'nio', measured: `Hilfs ${ohm(z)} / Haupt ${ohm(h)}`, limit: 'Hilfswicklung ≥ Hauptwicklung', source: S_PRAXIS, note: z < h ? 'Ungewöhnlich – Anschlüsse vertauscht zugeordnet oder Windungsschluss in der Hilfswicklung.' : undefined });
      if (isNum(s) && isNum(h) && isNum(z)) rows.push(within('s', 'Reihe = Summe', s, h + z, 10, ohm, 'Haupt + Hilfs ± 10 % (Richtwert)', 'Kleiner als die Summe – Schluss zwischen den Wicklungen.', 'Größer als die Summe – schlechter Anschluss.'));
      rows.push(yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Körperschluss – Motor nicht mehr betreiben. Sicher beurteilen lässt sich die Isolation nur mit dem Isolationsmessgerät.'));
      return rows;
    } },
  { id: 'motor3', group: 'Motor & Antrieb', title: 'Drehstrommotor (drei Wicklungen)', how: 'Motor abklemmen, Brücken im Klemmbrett entfernen. Jede Wicklung einzeln messen (U1–U2, V1–V2, W1–W2), dann Wicklung gegen Wicklung und gegen Gehäuse.',
    fields: [NUM('u', 'Wicklung U1–U2', 'Ω'), NUM('v', 'Wicklung V1–V2', 'Ω'), NUM('w', 'Wicklung W1–W2', 'Ω'), NUM('tol', 'Zulässiger Unterschied', '%', 'Richtwert', 5), YN_FIELD('ww', 'Durchgang zwischen zwei Wicklungen'), YN_FIELD('g', 'Durchgang Wicklung gegen Gehäuse')],
    check: (v) => {
      const r = [n(v, 'u'), n(v, 'v'), n(v, 'w')], tol = isNum(n(v, 'tol')) ? n(v, 'tol') : 5;
      const all = r.every(isNum), avg = all ? (r[0] + r[1] + r[2]) / 3 : NaN, dev = all && avg > 0 ? Math.max(...r.map((x) => Math.abs(x - avg))) / avg * 100 : NaN;
      return [{ key: 'sym', label: 'Wicklungen gleich', verdict: !all ? 'offen' : r.some((x) => x <= 0) ? 'nio' : dev <= tol ? 'io' : 'nio', measured: all ? `${r.map((x) => ohm(x)).join(' / ')} · Abweichung ${f(dev, 1)} %` : '–', limit: `Abweichung ≤ ${f(tol, 0)} %`, source: S_PRAXIS, note: all && dev > tol ? 'Eine Wicklung weicht ab – Windungsschluss (kleinerer Wert) oder schlechte Verbindung (größerer Wert). Der Motor läuft unrund und wird heiß.' : undefined },
        yn('ww', 'Wicklung gegen Wicklung', v.ww, 'nein', 'Schluss zwischen zwei Wicklungen (Brücken wirklich entfernt?).'),
        yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Körperschluss – Motor nicht mehr betreiben. Sicher beurteilen lässt sich die Isolation nur mit dem Isolationsmessgerät.')];
    } },
  { id: 'luefter', group: 'Motor & Antrieb', title: 'Lüftermotor (Gebläse, Dunstabzug, Kühlgerät, Brenner)', how: 'Ausstecken und Motor abklemmen. Laufrad von Hand drehen: Es muss leicht und ohne Schleifen laufen. Dann die Wicklung über die Motoranschlüsse messen und jeden Anschluss gegen das Gehäuse. Hat der Motor einen Kondensator, diesen getrennt unter „Kondensator“ prüfen. Kleine Elektronik-Lüfter (Gleichstrom, EC) lassen sich so nicht messen – dort nur Leichtgängigkeit und Versorgungsspannung prüfen.',
    fields: [YN_FIELD('dreht', 'Laufrad dreht leicht und läuft aus'), NUM('r', 'Wicklungswiderstand gemessen', 'Ω'), NUM('rsoll', 'Wicklungswiderstand laut Datenblatt', 'Ω', 'optional'), YN_FIELD('g', 'Durchgang Wicklung gegen Gehäuse'), NUM('u', 'Spannung am Motoranschluss bei Anforderung', 'V', 'optional – nur mit sicherem Messaufbau unter Spannung'), NUM('usoll', 'Nennspannung des Motors', 'V', undefined, 230)],
    check: (v) => {
      const r = n(v, 'r'), u = n(v, 'u'), us = n(v, 'usoll');
      const rows: IoRow[] = [{ key: 'dreht', label: 'Leichtgängigkeit', verdict: v.dreht === 'ja' ? 'io' : v.dreht === 'nein' ? 'nio' : 'offen', measured: v.dreht === 'ja' ? 'läuft leicht' : v.dreht === 'nein' ? 'schwergängig oder fest' : '–', limit: 'dreht leicht, läuft aus', source: 'Funktionsprinzip des Bauteils', note: v.dreht === 'nein' ? 'Lager trocken oder verharzt, Laufrad verschmutzt oder blockiert – häufigste Ursache; ein schwergängiger Motor überhitzt und löst den Thermoschutz aus.' : undefined }];
      rows.push(isNum(n(v, 'rsoll'))
        ? within('r', 'Wicklungswiderstand', r, n(v, 'rsoll'), 15, ohm, 'Datenblatt ± 15 % (Richtwert)', 'Zu niedrig – Windungsschluss.', 'Zu hoch – Wicklung oder Anschluss beschädigt.')
        : { key: 'r', label: 'Wicklungswiderstand', verdict: !isNum(r) ? 'offen' : r > 0.5 && r < 5000 ? 'io' : 'nio', measured: isNum(r) ? ohm(r) : '–', limit: 'messbarer Widerstand (nicht 0, nicht unendlich)', source: S_PRAXIS, note: isNum(r) && r <= 0.5 ? 'Praktisch Kurzschluss – Windungsschluss.' : isNum(r) && r >= 5000 ? 'Unterbrochen – Wicklung oder eingebaute Thermosicherung offen (abkühlen lassen und erneut messen).' : 'Kleine Lüftermotoren liegen oft bei einigen zehn bis einigen hundert Ohm – der genaue Wert steht nur im Datenblatt.' });
      rows.push(yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Körperschluss – Motor tauschen.'));
      if (isNum(u) && isNum(us) && us > 0) rows.push({ key: 'u', label: 'Versorgung am Motor', verdict: u >= us * 0.9 && u <= us * 1.1 ? 'io' : 'nio', measured: `${f(u, 0)} V`, limit: `${f(us * 0.9, 0)} … ${f(us * 1.1, 0)} V`, source: 'Nennspannung ± 10 %', note: u < us * 0.9 ? 'Am Motor kommt keine oder zu wenig Spannung an – Fehler liegt davor: Schalter, Steuerung, Thermostat, Leitung.' : 'Spannung liegt an – dreht der Motor trotzdem nicht, ist er selbst (oder sein Kondensator) defekt.' });
      return rows;
    } },

  { id: 'ventil', group: 'Motor & Antrieb', title: 'Magnetventil, Hubmagnet, Pumpenspule', how: 'Stecker abziehen und über die beiden Spulenanschlüsse messen. Sollwert aus dem Datenblatt; bei Gleichstromspulen lässt er sich aus Spannung und Leistung rechnen.',
    fields: [NUM('rsoll', 'Spulenwiderstand laut Datenblatt', 'Ω', 'oder leer lassen und bei Gleichstrom Leistung und Spannung eintragen'), NUM('p', 'Leistung (nur Gleichstromspule)', 'W'), NUM('u', 'Spannung (nur Gleichstromspule)', 'V'), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert', 15), NUM('r', 'Widerstand gemessen', 'Ω'), YN_FIELD('d', 'Durchgang über die Spule')],
    check: (v) => {
      const soll = isNum(n(v, 'rsoll')) ? n(v, 'rsoll') : isNum(n(v, 'p')) && n(v, 'p') > 0 && isNum(n(v, 'u')) ? n(v, 'u') ** 2 / n(v, 'p') : NaN;
      return [yn('d', 'Spule durchgängig', v.d, 'ja', 'Spule unterbrochen – das Ventil schaltet nicht mehr.'), within('r', 'Spulenwiderstand', n(v, 'r'), soll, isNum(n(v, 'tol')) ? n(v, 'tol') : 15, ohm, isNum(n(v, 'rsoll')) ? 'Datenblatt' : 'gerechnet: R = U² / P (nur Gleichstrom)', 'Zu niedrig – Windungsschluss, die Spule wird heiß.', 'Zu hoch – Spule beschädigt.')];
    } },

  { id: 'ntc', group: 'Fühler & Elektronik', title: 'Temperaturfühler NTC', how: 'Fühler abklemmen, Widerstand messen und die Temperatur am Fühler daneben messen (Raumtemperatur reicht). Nennwert und B-Wert stehen im Datenblatt des Geräts oder Fühlers.',
    fields: [NUM('r25', 'Nennwiderstand bei 25 °C', 'Ω', 'z. B. 10000 für einen 10-kΩ-Fühler'), NUM('b', 'B-Wert', 'K', 'laut Datenblatt, häufig um 3950', 3950), NUM('t', 'Temperatur am Fühler', '°C', undefined, 20), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert', 10), NUM('r', 'Widerstand gemessen', 'Ω')],
    check: (v) => [within('r', 'Widerstand bei dieser Temperatur', n(v, 'r'), isNum(n(v, 'r25')) && isNum(n(v, 'b')) && isNum(n(v, 't')) ? ntcOhm(n(v, 'r25'), n(v, 'b'), n(v, 't')) : NaN, isNum(n(v, 'tol')) ? n(v, 'tol') : 10, ohm, 'gerechnet aus Nennwert und B-Wert', 'Zu niedrig – Fühler oder Leitung hat einen Schluss (Feuchtigkeit?); das Gerät „sieht“ zu hohe Temperatur.', 'Zu hoch oder unendlich – Fühler oder Leitung unterbrochen; das Gerät „sieht“ zu niedrige Temperatur.')] },
  { id: 'pt', group: 'Fühler & Elektronik', title: 'Temperaturfühler Pt100 / Pt1000', how: 'Fühler abklemmen, Widerstand messen (Messleitungen abziehen) und die Temperatur am Fühler daneben messen.',
    fields: [{ key: 'typ', label: 'Fühler', kind: 'select', def: '1000', options: [{ value: '100', label: 'Pt100' }, { value: '1000', label: 'Pt1000' }] }, NUM('t', 'Temperatur am Fühler', '°C', undefined, 20), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert für die Fehlersuche', 2), NUM('r', 'Widerstand gemessen', 'Ω')],
    check: (v) => [within('r', 'Widerstand bei dieser Temperatur', n(v, 'r'), isNum(n(v, 't')) ? ptOhm(v.typ === '100' ? 100 : 1000, n(v, 't')) : NaN, isNum(n(v, 'tol')) ? n(v, 'tol') : 2, ohm, 'gerechnet nach IEC 60751', 'Zu niedrig – Schluss im Fühler oder in der Leitung.', 'Zu hoch oder unendlich – Fühler oder Leitung unterbrochen, Klemmstelle prüfen.')] },
  { id: 'diode', group: 'Fühler & Elektronik', title: 'Diode, Gleichrichter', how: 'Multimeter auf Diodentest. Einmal rot an Anode / schwarz an Kathode (Durchlass), dann umgekehrt (Sperr). Mindestens einen Anschluss auslöten, sonst misst man die Schaltung mit.',
    fields: [NUM('f', 'Anzeige in Durchlassrichtung', 'V', 'Silizium etwa 0,5–0,8 V; Schottky etwa 0,15–0,45 V'), { key: 'typ', label: 'Bauart', kind: 'select', def: 'si', options: [{ value: 'si', label: 'Silizium-Diode / Gleichrichter' }, { value: 'sch', label: 'Schottky-Diode' }] }, YN_FIELD('s', 'Anzeige in Sperrrichtung (irgendein Wert statt „OL“)')],
    check: (v) => {
      const sch = v.typ === 'sch', lo = sch ? 0.15 : 0.45, hi = sch ? 0.45 : 0.85, x = n(v, 'f');
      return [{ key: 'f', label: 'Durchlassrichtung', verdict: !isNum(x) ? 'offen' : x >= lo && x <= hi ? 'io' : 'nio', measured: isNum(x) ? `${f(x, 2)} V` : '–', limit: `${f(lo, 2)} … ${f(hi, 2)} V`, source: 'übliche Durchlassspannung', note: isNum(x) && x < lo ? 'Nahe 0 V – Diode durchlegiert (Kurzschluss).' : isNum(x) && x > hi ? 'Zu hoch oder „OL“ – Diode unterbrochen.' : undefined },
        yn('s', 'Sperrrichtung', v.s, 'nein', 'Leitet auch in Sperrrichtung – Diode durchlegiert.')];
    } },
  { id: 'trafo', group: 'Fühler & Elektronik', title: 'Transformator, Netzteil-Trafo, Klingeltrafo', how: 'Ausgesteckt: Primär- und Sekundärwicklung auf Durchgang, dann Primär gegen Sekundär. Danach – nur mit sicherem Messaufbau – eingesteckt die Leerlaufspannung am Ausgang messen.',
    fields: [YN_FIELD('p', 'Primärwicklung: Durchgang'), YN_FIELD('s', 'Sekundärwicklung: Durchgang'), YN_FIELD('ps', 'Durchgang Primär gegen Sekundär'), NUM('usoll', 'Ausgangsspannung laut Typenschild', 'V'), NUM('u', 'Ausgangsspannung gemessen (ohne Last)', 'V')],
    check: (v) => {
      const us = n(v, 'usoll'), u = n(v, 'u');
      return [yn('p', 'Primärwicklung', v.p, 'ja', 'Unterbrochen – oft die eingebaute Thermosicherung nach Überlast.'), yn('s', 'Sekundärwicklung', v.s, 'ja', 'Sekundärwicklung unterbrochen.'), yn('ps', 'Primär gegen Sekundär', v.ps, 'nein', 'Gefährlich: Schluss zwischen Netz- und Ausgangsseite – Trafo sofort ersetzen.'),
        { key: 'u', label: 'Leerlaufspannung', verdict: !isNum(u) || !isNum(us) || us <= 0 ? 'offen' : u >= us * 0.95 && u <= us * 1.4 ? 'io' : 'nio', measured: isNum(u) ? `${f(u, 1)} V` : '–', limit: isNum(us) && us > 0 ? `${f(us * 0.95, 1)} … ${f(us * 1.4, 1)} V` : 'Sollwert fehlt', source: S_PRAXIS, note: 'Ohne Last liegt die Spannung normal etwas über dem Nennwert, bei kleinen Trafos deutlich.' }];
    } },

  { id: 'leitung', group: 'Leitung & Versorgung', title: 'Leitung, Netzkabel, Verlängerung', how: 'Beide Enden frei (ausgesteckt, abgeklemmt). Jede Ader von Ende zu Ende messen, dann Ader gegen Ader. Kabel dabei bewegen und knicken – Wackelkontakte zeigen sich nur so.',
    fields: [NUM('l', 'Länge', 'm'), NUM('a', 'Querschnitt', 'mm²', undefined, 1.5), NUM('r', 'Widerstand einer Ader gemessen', 'Ω', 'Messleitungen vorher kurzschließen und den Wert abziehen'), YN_FIELD('d', 'Jede Ader hat Durchgang – auch beim Bewegen'), YN_FIELD('k', 'Durchgang zwischen zwei Adern')],
    check: (v) => {
      const soll = isNum(n(v, 'l')) && isNum(n(v, 'a')) && n(v, 'a') > 0 ? n(v, 'l') / (56 * n(v, 'a')) : NaN, r = n(v, 'r');
      return [yn('d', 'Adern durchgängig', v.d, 'ja', 'Aderbruch – meist am Stecker oder an der Knickstelle am Geräteeingang.'),
        { key: 'r', label: 'Aderwiderstand', verdict: !isNum(r) || !isNum(soll) ? 'offen' : r <= soll + 0.3 ? 'io' : 'nio', measured: isNum(r) ? ohm(r) : '–', limit: isNum(soll) ? `≤ ${f(soll + 0.3, 2)} Ω` : 'Länge und Querschnitt fehlen', source: 'gerechnet: R = L / (56 · A) + 0,3 Ω für Klemm- und Messstellen (Richtwert)', note: isNum(r) && isNum(soll) && r > soll + 0.3 ? 'Zu hoch – einzelne Litzen gebrochen oder Klemmstelle verschmort. Wird unter Last warm.' : isNum(soll) ? `Kupfer rechnerisch ${f(soll, 3)} Ω` : undefined },
        yn('k', 'Ader gegen Ader', v.k, 'nein', 'Kurzschluss zwischen zwei Adern – Kabel ersetzen.')];
    } },
  { id: 'batterie', group: 'Leitung & Versorgung', title: 'Batterie, Akku', how: 'Spannung direkt an den Polen messen, Gerät ausgeschaltet. Unter Last (Gerät an) bricht die Spannung einer schwachen Batterie zusätzlich ein.',
    fields: [{ key: 'typ', label: 'Art', kind: 'select', def: 'alk', options: [{ value: 'alk', label: 'Alkaline 1,5 V (AA, AAA, C, D)' }, { value: 'nimh', label: 'NiMH-Akku 1,2 V' }, { value: 'li', label: 'Lithium-Ionen-Zelle 3,6 / 3,7 V' }, { value: 'pb12', label: 'Blei-Akku 12 V (Auto, USV)' }, { value: '9v', label: '9-V-Block (Alkaline)' }] }, NUM('u', 'Spannung gemessen', 'V')],
    check: (v) => {
      const T: Record<string, [number, number, string]> = { alk: [1.3, 1.65, 'unter 1,3 V schwach, unter 1,1 V leer'], nimh: [1.2, 1.45, 'unter 1,2 V leer – laden'], li: [3.3, 4.25, 'unter 3,3 V fast leer; unter 2,5 V tiefentladen – nicht mehr laden'], pb12: [12.2, 12.9, 'unter 12,2 V nachladen; unter 11,8 V tiefentladen'], '9v': [7.8, 9.9, 'unter 7,8 V schwach'] };
      const [lo, hi, text] = T[String(v.typ)] ?? T.alk, u = n(v, 'u');
      return [{ key: 'u', label: 'Leerlaufspannung', verdict: !isNum(u) ? 'offen' : u >= lo && u <= hi ? 'io' : 'nio', measured: isNum(u) ? `${f(u, 2)} V` : '–', limit: `${f(lo, 2)} … ${f(hi, 2)} V`, source: S_PRAXIS, note: isNum(u) && u > hi ? 'Höher als üblich – falsche Art gewählt oder Akku wird gerade geladen.' : text }];
    } },
];

export const partById = (id: string) => PARTS.find((p) => p.id === id) ?? PARTS[0];
export const defaultsOf = (p: PartDef): Values => Object.fromEntries(p.fields.map((x) => [x.key, x.def ?? (x.kind === 'num' ? NaN : '')]));
