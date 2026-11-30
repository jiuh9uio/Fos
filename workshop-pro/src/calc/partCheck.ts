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

/** Thermospannung in mV gegen 0 °C (Stützwerte der Grundwertreihen nach IEC 60584, dazwischen linear). */
const TC: Record<string, [number, number][]> = {
  K: [[0, 0], [50, 2.023], [100, 4.096], [150, 6.138], [200, 8.138], [250, 10.153], [300, 12.209], [350, 14.293], [400, 16.397]],
  J: [[0, 0], [50, 2.585], [100, 5.269], [150, 8.010], [200, 10.779], [250, 13.555], [300, 16.327], [350, 19.090], [400, 21.848]],
};
export function thermoMv(type: 'K' | 'J', t: number): number {
  const tab = TC[type], x = Math.max(0, Math.min(400, t));
  const k = Math.min(tab.length - 2, Math.floor(x / 50));
  return tab[k][1] + ((tab[k + 1][1] - tab[k][1]) * (x - tab[k][0])) / 50;
}
/** Soll-Widerstand eines Heizkreises bei Drehstrom aus der Gesamtleistung (U = Spannung zwischen den Außenleitern). */
export const heat3Ohm = (pTotalW: number, uLL: number, delta: boolean) => ((delta ? 3 : 1) * uLL * uLL) / pTotalW;
/** Strom je Außenleiter eines gleichmäßig belasteten Drehstromgeräts. */
export const current3 = (pTotalW: number, uLL: number) => pTotalW / (Math.sqrt(3) * uLL);
const sicht = (v: Values, limit: string, bad: string): IoRow => ({ key: 'sicht', label: 'Sichtprüfung', verdict: v.sicht === 'ok' ? 'io' : v.sicht === 'bad' ? 'nio' : 'offen', measured: v.sicht === 'ok' ? 'unauffällig' : v.sicht === 'bad' ? 'auffällig' : '–', limit, source: 'Sichtprüfung', note: v.sicht === 'bad' ? bad : undefined });
const SICHT = (bad: string): PartField => ({ key: 'sicht', label: 'Sichtprüfung', kind: 'select', def: '', options: [{ value: '', label: '– noch nicht geprüft –' }, { value: 'ok', label: 'unauffällig' }, { value: 'bad', label: bad }] });
const volt = (key: string, label: string, u: number, lo: number, hi: number, note?: string): IoRow => ({ key, label, verdict: !isNum(u) ? 'offen' : u >= lo && u <= hi ? 'io' : 'nio', measured: isNum(u) ? `${f(u, 0)} V` : '–', limit: `${f(lo, 0)} … ${f(hi, 0)} V`, source: 'Nennspannung ± 10 %', note: isNum(u) && (u < lo || u > hi) ? note : undefined });

PARTS.push(
  { id: 'netz3', group: 'Leitung & Versorgung', title: 'Netzanschluss Drehstrom (am Gerät)', how: 'UNTER SPANNUNG – nur als Fachkraft mit geeignetem Messgerät: an der Anschlussklemme des Geräts zwischen den Außenleitern und gegen den Neutralleiter messen. Eine fehlende Phase ist die häufigste Ursache für „heizt schwach“ oder „Lüfter läuft nicht an“.',
    fields: [NUM('u12', 'L1–L2', 'V'), NUM('u23', 'L2–L3', 'V'), NUM('u31', 'L1–L3', 'V'), NUM('u1', 'L1–N', 'V', 'falls Neutralleiter vorhanden'), NUM('u2', 'L2–N', 'V'), NUM('u3', 'L3–N', 'V')],
    check: (v) => { const miss = 'Phase fehlt oder ist schwach – Vorsicherung, Hauptschalter, Zuleitung und Klemmstellen dieser Phase prüfen.'; return [volt('u12', 'L1–L2', n(v, 'u12'), 360, 440, miss), volt('u23', 'L2–L3', n(v, 'u23'), 360, 440, miss), volt('u31', 'L1–L3', n(v, 'u31'), 360, 440, miss), ...(['u1', 'u2', 'u3'] as const).filter((k) => isNum(n(v, k))).map((k, i) => volt(k, `L${k.slice(1)}–N`, n(v, k), 207, 253, i >= 0 ? 'Weicht stark ab – Phase oder Neutralleiter unterbrochen (bei fehlendem Neutralleiter verschieben sich die Spannungen: Gerät sofort abschalten).' : undefined))]; } },
  { id: 'strom3', group: 'Leitung & Versorgung', title: 'Stromaufnahme Drehstromgerät (Zangenamperemeter)', how: 'Mit der Stromzange einzeln um L1, L2 und L3 messen, während das Gerät durchgehend heizt (Aufheizphase, nicht im Takten). Die App rechnet den Sollstrom aus der Leistung auf dem Typenschild. Kleine Abweichungen durch Lüfter und Steuerung sind normal.',
    fields: [NUM('p', 'Anschlussleistung laut Typenschild', 'kW'), NUM('u', 'Spannung zwischen den Außenleitern', 'V', undefined, 400), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert', 10), NUM('i1', 'Strom L1', 'A'), NUM('i2', 'Strom L2', 'A'), NUM('i3', 'Strom L3', 'A')],
    check: (v) => { const soll = isNum(n(v, 'p')) && n(v, 'p') > 0 && isNum(n(v, 'u')) && n(v, 'u') > 0 ? current3(n(v, 'p') * 1000, n(v, 'u')) : NaN; return (['i1', 'i2', 'i3'] as const).map((k, i) => within(k, `Strom L${i + 1}`, n(v, k), soll, isNum(n(v, 'tol')) ? n(v, 'tol') : 10, (x) => `${f(x, 1)} A`, 'gerechnet: I = P / (√3 · U)', 'Deutlich zu niedrig – ein Heizkreis an dieser Phase ist ausgefallen: Heizelement, Schütz oder Halbleiterrelais, Sicherung und Sicherheitstemperaturbegrenzer prüfen.', 'Deutlich zu hoch – Windungs- oder Masseschluss in einem Heizkreis oder falsche Leistungsangabe.')); } },
  { id: 'heizung3', group: 'Wärme', title: 'Drehstrom-Heizung (drei Heizkreise, z. B. Heißluft, Dampfgenerator, Kochplatte)', how: 'Gerät vom Netz trennen. Heizkreise abklemmen (Brücken merken oder fotografieren) und jeden der drei Heizkreise einzeln messen, danach jeden gegen das Gehäuse. Die Schaltung (Stern oder Dreieck) steht im Schaltplan; im Dreieck liegt jeder Heizkreis an 400 V.',
    fields: [NUM('p', 'Gesamtleistung dieser Heizung', 'kW', 'laut Typenschild oder Schaltplan'), NUM('u', 'Spannung zwischen den Außenleitern', 'V', undefined, 400), { key: 'schaltung', label: 'Schaltung', kind: 'select', def: 'dreieck', options: [{ value: 'dreieck', label: 'Dreieck (jeder Heizkreis an 400 V)' }, { value: 'stern', label: 'Stern (jeder Heizkreis an 230 V)' }] }, NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert', 10), NUM('r1', 'Heizkreis 1', 'Ω'), NUM('r2', 'Heizkreis 2', 'Ω'), NUM('r3', 'Heizkreis 3', 'Ω'), YN_FIELD('g', 'Durchgang eines Heizkreises gegen Gehäuse')],
    check: (v) => { const soll = isNum(n(v, 'p')) && n(v, 'p') > 0 && isNum(n(v, 'u')) ? heat3Ohm(n(v, 'p') * 1000, n(v, 'u'), v.schaltung !== 'stern') : NaN; return [...(['r1', 'r2', 'r3'] as const).map((k, i) => within(k, `Heizkreis ${i + 1}`, n(v, k), soll, isNum(n(v, 'tol')) ? n(v, 'tol') : 10, ohm, v.schaltung === 'stern' ? 'gerechnet: R = U² / P' : 'gerechnet: R = 3 · U² / P', 'Deutlich zu niedrig – Windungsschluss.', 'Deutlich zu hoch oder unendlich – Heizkreis unterbrochen; das Gerät heizt nur noch mit zwei Dritteln oder weniger.')), yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Masseschluss – löst den FI aus. Betroffenes Heizelement tauschen; sicher beurteilen lässt sich die Isolation nur mit dem Isolationsmessgerät.')]; } },
  { id: 'ssr', group: 'Schutz & Schalten', title: 'Halbleiterrelais (SSR)', how: 'Ausgebaut oder spannungsfrei abgeklemmt: über die beiden Lastanschlüsse auf Durchgang messen. Typischer Fehler ist ein durchlegierter Ausgang – dann heizt das Gerät ununterbrochen. Die Ansteuerung lässt sich nur unter Spannung prüfen (Fachkraft).',
    fields: [YN_FIELD('aus', 'Durchgang über den Lastausgang (ohne Ansteuerung)'), YN_FIELD('steuer', 'Steuerspannung liegt bei Anforderung am Eingang an', 'unter Spannung gemessen'), YN_FIELD('last', 'Die Last bekommt bei Anforderung Spannung', 'unter Spannung gemessen')],
    check: (v) => [yn('aus', 'Ausgang sperrt', v.aus, 'nein', 'Ausgang durchlegiert – die Heizung bleibt dauernd an (Übertemperatur, STB löst aus). Relais tauschen und Kühlkörper bzw. Wärmeleitpaste prüfen.'),
      { key: 'last', label: 'Schaltet bei Anforderung', verdict: v.last === 'ja' ? 'io' : v.last === 'nein' ? (v.steuer === 'nein' ? 'offen' : 'nio') : 'offen', measured: v.last === 'ja' ? 'Last bekommt Spannung' : v.last === 'nein' ? 'keine Spannung an der Last' : '–', limit: 'schaltet mit der Steuerspannung', source: 'Funktionsprinzip des Bauteils', note: v.last === 'nein' ? (v.steuer === 'nein' ? 'Es kommt keine Steuerspannung an – der Fehler liegt davor (Steuerung, Fühler, Sicherheitskette), nicht am Relais.' : v.steuer === 'ja' ? 'Steuerspannung liegt an, aber das Relais schaltet nicht – Relais defekt.' : 'Zusätzlich die Steuerspannung am Eingang messen, um Relais und Steuerung zu unterscheiden.') : undefined }] },
  { id: 'thermoelement', group: 'Fühler & Elektronik', title: 'Thermoelement (Typ K oder J, z. B. Garraum- oder Kerntemperaturfühler)', how: 'Fühler am Gerät abklemmen. Erst auf Durchgang messen (wenige Ohm). Dann die Spitze auf eine bekannte Temperatur bringen (z. B. kochendes Wasser, 100 °C) und am Multimeter im Millivolt-Bereich die Spannung ablesen. Gemessen wird der Unterschied zwischen Spitze und Anschlussstelle.',
    fields: [{ key: 'typ', label: 'Typ', kind: 'select', def: 'K', options: [{ value: 'K', label: 'Typ K (NiCr-Ni)' }, { value: 'J', label: 'Typ J (Fe-CuNi)' }] }, YN_FIELD('d', 'Durchgang durch den Fühler'), NUM('t', 'Temperatur an der Fühlerspitze', '°C', undefined, 100), NUM('tu', 'Temperatur an der Messstelle (Raum)', '°C', undefined, 20), NUM('mv', 'Spannung gemessen', 'mV'), YN_FIELD('g', 'Durchgang Fühlerdraht gegen Mantel oder Gehäuse', 'bei isolierten Fühlern')],
    check: (v) => {
      const typ = v.typ === 'J' ? 'J' : 'K', soll = isNum(n(v, 't')) && isNum(n(v, 'tu')) ? thermoMv(typ, n(v, 't')) - thermoMv(typ, n(v, 'tu')) : NaN, mv = n(v, 'mv'), tol = isNum(soll) ? Math.max(0.3, Math.abs(soll) * 0.1) : NaN;
      const rows = [yn('d', 'Fühler durchgängig', v.d, 'ja', 'Fühlerbruch – die Steuerung zeigt meist einen Fühlerfehler oder eine unsinnige Temperatur. Häufig an der Knickstelle des Kabels.'),
        { key: 'mv', label: 'Thermospannung', verdict: (!isNum(mv) || !isNum(soll) ? 'offen' : Math.abs(mv - soll) <= tol ? 'io' : 'nio') as IoVerdict, measured: isNum(mv) ? `${f(mv, 2)} mV` : '–', limit: isNum(soll) ? `${f(soll - tol, 2)} … ${f(soll + tol, 2)} mV` : 'Temperaturen fehlen', source: `Grundwertreihe Typ ${typ} (IEC 60584), ± 10 % bzw. 0,3 mV als Richtwert`, note: isNum(mv) && isNum(soll) && Math.abs(mv - soll) > tol ? (mv < 0 && soll > 0 ? 'Vorzeichen falsch – Fühler verpolt angeschlossen.' : 'Weicht ab – Fühler gealtert, falscher Typ gewählt oder Feuchtigkeit im Fühler.') : undefined }];
      if (v.g === 'ja' || v.g === 'nein') rows.push(yn('g', 'Gegen Mantel / Gehäuse', v.g, 'nein', 'Isolationsfehler im Fühler (Feuchtigkeit) – führt zu springenden Anzeigen. Gilt nicht für Fühler, deren Messstelle absichtlich mit dem Mantel verbunden ist.'));
      return rows;
    } },
  { id: 'pumpe', group: 'Motor & Antrieb', title: 'Pumpe (Ablauf-, Umwälz-, Dosierpumpe)', how: 'Ausstecken und Pumpe abklemmen. Laufrad von Hand drehen (bei Magnetpumpen ruckt es leicht – das ist normal) und auf Fremdkörper und Kalk prüfen. Dann die Wicklung messen und gegen das Gehäuse.',
    fields: [YN_FIELD('dreht', 'Laufrad dreht frei, keine Fremdkörper'), NUM('r', 'Wicklungswiderstand gemessen', 'Ω'), NUM('rsoll', 'Wicklungswiderstand laut Datenblatt', 'Ω', 'optional'), YN_FIELD('g', 'Durchgang Wicklung gegen Gehäuse'), NUM('u', 'Spannung an der Pumpe bei Anforderung', 'V', 'optional – unter Spannung, Fachkraft'), NUM('usoll', 'Nennspannung der Pumpe', 'V', undefined, 230)],
    check: (v) => {
      const r = n(v, 'r'), u = n(v, 'u'), us = n(v, 'usoll');
      const rows: IoRow[] = [{ key: 'dreht', label: 'Laufrad frei', verdict: v.dreht === 'ja' ? 'io' : v.dreht === 'nein' ? 'nio' : 'offen', measured: v.dreht === 'ja' ? 'frei' : v.dreht === 'nein' ? 'blockiert' : '–', limit: 'dreht frei', source: 'Funktionsprinzip des Bauteils', note: v.dreht === 'nein' ? 'Blockiert durch Kalk, Speisereste oder Fremdkörper – reinigen; häufigste Ursache.' : undefined },
        isNum(n(v, 'rsoll')) ? within('r', 'Wicklungswiderstand', r, n(v, 'rsoll'), 15, ohm, 'Datenblatt ± 15 % (Richtwert)', 'Zu niedrig – Windungsschluss.', 'Zu hoch – Wicklung beschädigt.') : { key: 'r', label: 'Wicklungswiderstand', verdict: !isNum(r) ? 'offen' : r > 0.5 && r < 5000 ? 'io' : 'nio', measured: isNum(r) ? ohm(r) : '–', limit: 'messbarer Widerstand (nicht 0, nicht unendlich)', source: S_PRAXIS, note: isNum(r) && r >= 5000 ? 'Unterbrochen – Wicklung oder Thermoschutz offen.' : isNum(r) && r <= 0.5 ? 'Praktisch Kurzschluss.' : undefined },
        yn('g', 'Gegen Gehäuse', v.g, 'nein', 'Körperschluss, oft durch eingedrungenes Wasser – Pumpe tauschen.')];
      if (isNum(u) && isNum(us) && us > 0) rows.push(volt('u', 'Versorgung an der Pumpe', u, us * 0.9, us * 1.1, 'An der Pumpe kommt keine oder zu wenig Spannung an – Fehler liegt davor (Steuerung, Niveauschalter, Leitung).'));
      return rows;
    } },
  { id: 'niveau', group: 'Fühler & Elektronik', title: 'Niveauelektrode / Füllstandssonde (Dampfgenerator, Wasserbad)', how: 'Spannungsfrei, Behälter entleert und Sonde trocken: von der Sonde zum Stecker an der Steuerung messen, dann Sonde gegen Gehäuse. Verkalkte Sonden melden falsch – Kalk leitet oder isoliert je nach Zustand.',
    fields: [YN_FIELD('ltg', 'Durchgang von der Sondenspitze bis zum Stecker'), YN_FIELD('g', 'Durchgang Sonde gegen Gehäuse (trocken, entleert)'), SICHT('verkalkt, belegt oder Isolierkörper gerissen')],
    check: (v) => [yn('ltg', 'Leitung zur Sonde', v.ltg, 'ja', 'Leitung oder Steckverbindung unterbrochen – die Steuerung „sieht“ nie Wasser und füllt zu lange oder meldet Wassermangel.'), yn('g', 'Trocken gegen Gehäuse', v.g, 'nein', 'Schluss durch Kalkbrücke oder gerissenen Isolierkörper – die Steuerung „sieht“ immer Wasser und heizt womöglich trocken. Entkalken bzw. Sonde tauschen.'), sicht(v, 'sauber, Isolierkörper ganz', 'Sonde reinigen oder entkalken, bei Rissen tauschen.')] },
  { id: 'netzteil', group: 'Leitung & Versorgung', title: 'Netzteil der Steuerung (Gleichspannung)', how: 'UNTER SPANNUNG – Fachkraft: Ausgangsspannung am Netzteil messen, einmal mit angeschlossener Steuerung. Ein Netzteil, das unter Last einbricht, verursacht Abstürze, flackernde Anzeigen und sporadische Fehler.',
    fields: [NUM('usoll', 'Ausgangsspannung laut Aufdruck', 'V', 'z. B. 12 oder 24'), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert', 5), NUM('u', 'Ausgangsspannung gemessen (unter Last)', 'V')],
    check: (v) => [within('u', 'Ausgangsspannung', n(v, 'u'), n(v, 'usoll'), isNum(n(v, 'tol')) ? n(v, 'tol') : 5, (x) => `${f(x, 2)} V`, 'Aufdruck des Netzteils', 'Zu niedrig – Netzteil überlastet oder gealtert (Kondensatoren), oder ein Verbraucher zieht zu viel Strom. Zum Eingrenzen Verbraucher einzeln abziehen.', 'Zu hoch – Regelung des Netzteils defekt, tauschen (Gefahr für die Steuerung).')] },
  { id: 'induktion', group: 'Wärme', title: 'Induktionsspule (Induktionskochfeld)', how: 'Gerät vom Netz trennen und einige Minuten warten (Zwischenkreis-Kondensatoren). Spule am Generator abklemmen, über die beiden Anschlüsse messen und gegen den Spulenträger bzw. das Gehäuse.',
    fields: [YN_FIELD('d', 'Durchgang über die Spule'), NUM('r', 'Widerstand gemessen', 'Ω', 'optional – sehr klein'), YN_FIELD('g', 'Durchgang Spule gegen Träger oder Gehäuse'), SICHT('Litze verfärbt oder gebrochen, Ferrite gerissen, Isolierung verschmort')],
    check: (v) => { const r = n(v, 'r'); const rows = [yn('d', 'Spule durchgängig', v.d, 'ja', 'Spule oder Anschlusslitze unterbrochen – die Kochstelle erkennt keinen Topf.')]; if (isNum(r)) rows.push({ key: 'r', label: 'Widerstand', verdict: r < 1 ? 'io' : 'nio', measured: ohm(r), limit: 'unter 1 Ω', source: S_PRAXIS, note: r >= 1 ? 'Zu hoch – Litze teilweise gebrochen oder Anschluss verbrannt.' : 'Eine Induktionsspule ist sehr niederohmig; ein Windungsschluss lässt sich mit dem Multimeter nicht erkennen.' }); rows.push(yn('g', 'Gegen Träger / Gehäuse', v.g, 'nein', 'Isolationsfehler der Spule – tauschen.'), sicht(v, 'Litze, Ferrite und Isolierung in Ordnung', 'Spule tauschen; Lüfter und Luftwege prüfen (Überhitzung).')); return rows; } },
  { id: 'igbt', group: 'Fühler & Elektronik', title: 'Leistungshalbleiter (IGBT, Brückengleichrichter) – Kurzschlussprüfung', how: 'Gerät vom Netz trennen und warten, bis die Kondensatoren entladen sind (nachmessen). Im Diodentest zwischen den Leistungsanschlüssen messen, beide Richtungen. In einer Richtung darf eine Diodenspannung erscheinen, in der anderen nichts. Bei Gleichrichtern jede der vier Dioden einzeln wie unter „Diode“.',
    fields: [YN_FIELD('kurz', 'Durchgang (nahe 0 V) zwischen den Leistungsanschlüssen in BEIDEN Richtungen'), YN_FIELD('gate', 'Durchgang zwischen Steueranschluss (Gate) und Emitter', 'nur beim IGBT')],
    check: (v) => { const rows = [yn('kurz', 'Kein Kurzschluss', v.kurz, 'nein', 'Durchlegiert – das Bauteil ist defekt. Meist sind dann auch Sicherung, Gleichrichter und Treiberstufe betroffen; vor dem Einschalten alle prüfen.')]; if (v.gate === 'ja' || v.gate === 'nein') rows.push(yn('gate', 'Gate isoliert', v.gate, 'nein', 'Gate durchgeschlagen – IGBT defekt, Treiberbauteile mitprüfen.')); return rows; } },
  { id: 'poti', group: 'Fühler & Elektronik', title: 'Potentiometer, Drehgeber mit Widerstandsbahn', how: 'Abklemmen. Zwischen den beiden äußeren Anschlüssen den Gesamtwiderstand messen, dann zwischen Schleifer (Mitte) und einem Ende beim langsamen Durchdrehen.',
    fields: [NUM('rsoll', 'Nennwert laut Aufdruck', 'Ω', 'z. B. 10000 für 10 kΩ'), NUM('tol', 'Zulässige Abweichung', '%', 'Richtwert, übliche Bauteiltoleranz', 20), NUM('r', 'Gesamtwiderstand gemessen', 'Ω'), YN_FIELD('glatt', 'Schleifer-Wert ändert sich gleichmäßig ohne Sprünge')],
    check: (v) => [within('r', 'Gesamtwiderstand', n(v, 'r'), n(v, 'rsoll'), isNum(n(v, 'tol')) ? n(v, 'tol') : 20, ohm, 'Aufdruck des Bauteils', 'Zu niedrig – Bahn beschädigt.', 'Zu hoch oder unendlich – Widerstandsbahn gebrochen.'),
      { key: 'glatt', label: 'Schleifer', verdict: v.glatt === 'ja' ? 'io' : v.glatt === 'nein' ? 'nio' : 'offen', measured: v.glatt === 'ja' ? 'gleichmäßig' : v.glatt === 'nein' ? 'springt oder setzt aus' : '–', limit: 'gleichmäßig von 0 bis Endwert', source: 'Funktionsprinzip des Bauteils', note: v.glatt === 'nein' ? 'Bahn verschlissen oder verschmutzt – die Einstellung springt. Tauschen.' : undefined }] },
  { id: 'energieregler', group: 'Schutz & Schalten', title: 'Energieregler (Kochplatte, Wärmebrücke, Bain-Marie)', how: 'Abklemmen. Über den Schaltkontakt zur Heizung messen: in Stellung 0, in höchster Stellung und in mittlerer Stellung. In der Mitte taktet der Regler erst im Betrieb, wenn sein Bimetall warm wird – das hört man als Klicken.',
    fields: [YN_FIELD('null', 'Stellung 0: Durchgang'), YN_FIELD('max', 'Höchste Stellung: Durchgang'), YN_FIELD('takt', 'Im Betrieb auf mittlerer Stellung: taktet hörbar')],
    check: (v) => [yn('null', 'Stellung 0', v.null, 'nein', 'Kontakt klebt – die Heizung lässt sich nicht mehr abschalten. Regler tauschen.'), yn('max', 'Höchste Stellung', v.max, 'ja', 'Kontakt schließt nicht – Regler defekt, die Kochstelle bleibt kalt.'),
      { key: 'takt', label: 'Takten in der Mitte', verdict: v.takt === 'ja' ? 'io' : v.takt === 'nein' ? 'nio' : 'offen', measured: v.takt === 'ja' ? 'taktet' : v.takt === 'nein' ? 'taktet nicht' : '–', limit: 'schaltet abwechselnd ein und aus', source: 'Funktionsprinzip des Bauteils', note: v.takt === 'nein' ? 'Heizt immer voll oder gar nicht – Regler defekt.' : undefined }] },
);

/** Typischer elektrischer Aufbau von Geräten: welches Bauteil mit welcher Prüfung. Keine herstellerspezifischen Sollwerte – die stehen in den Serviceunterlagen. */
export interface DevicePart { part: string; role: string; symptom?: string }
export interface DeviceDef { id: string; title: string; hint: string; parts: DevicePart[]; notMeasurable: string }
export const DEVICES: DeviceDef[] = [
  { id: 'kombidaempfer', title: 'Kombidämpfer', hint: 'Heißluft, Dampf, Lüfterrad, Wasser- und Ablaufweg – typischer Aufbau gewerblicher Geräte.', notMeasurable: 'Steuerplatine, Bedieneinheit und Frequenzumrichter lassen sich nicht mit dem Multimeter beurteilen – hier zählen Fehlercodes, Diagnoseprogramm und Serviceunterlagen des Herstellers.',
    parts: [
      { part: 'netz3', role: 'Netzanschluss', symptom: 'heizt schwach, Lüfter läuft nicht, Gerät tot' },
      { part: 'strom3', role: 'Stromaufnahme je Phase', symptom: 'braucht zu lange zum Aufheizen' },
      { part: 'sicherung', role: 'Steuersicherungen' }, { part: 'netzteil', role: 'Netzteil der Steuerung', symptom: 'Abstürze, flackernde Anzeige' }, { part: 'trafo', role: 'Steuertransformator' },
      { part: 'heizung3', role: 'Heißluft-Heizung', symptom: 'erreicht die Temperatur nicht' }, { part: 'heizung3', role: 'Dampfgenerator-Heizung', symptom: 'kein oder wenig Dampf' },
      { part: 'relais', role: 'Heizungsschütze' }, { part: 'ssr', role: 'Halbleiterrelais der Heizung', symptom: 'überhitzt, STB löst aus' },
      { part: 'thermo', role: 'Sicherheitstemperaturbegrenzer (Garraum, Dampfgenerator)', symptom: 'heizt gar nicht' },
      { part: 'motor3', role: 'Lüftermotor (am Umrichter)' }, { part: 'luefter', role: 'Lüftermotor einphasig / Kühlgebläse' }, { part: 'kondensator', role: 'Motorkondensator' },
      { part: 'pt', role: 'Garraumfühler (Pt100/Pt1000)' }, { part: 'thermoelement', role: 'Garraum- oder Kerntemperaturfühler (Thermoelement)', symptom: 'Fühlerfehler, falsche Temperatur' }, { part: 'ntc', role: 'Fühler NTC (Dampfgenerator, Ablöschung)' },
      { part: 'ventil', role: 'Magnetventile (Füllen, Beschwaden, Ablöschen)', symptom: 'kein Wasser, Wasser läuft dauernd' }, { part: 'niveau', role: 'Niveauelektrode Dampfgenerator', symptom: 'Wassermangel-Meldung' }, { part: 'pumpe', role: 'Ablauf- und Umwälzpumpe' }, { part: 'druckschalter', role: 'Druckschalter' },
      { part: 'schalter', role: 'Türkontakt, Hauptschalter' }, { part: 'lampe', role: 'Garraumbeleuchtung' }, { part: 'leitung', role: 'Leitungen und Steckverbindungen' },
    ] },
  { id: 'kochfeld', title: 'Kochfeld / Herd (Glaskeramik, Kochplatten)', hint: 'Strahlungsheizkörper oder Kochplatten mit Energieregler bzw. Schaltern.', notMeasurable: 'Elektronische Touch-Steuerungen lassen sich nicht mit dem Multimeter beurteilen.',
    parts: [
      { part: 'netz3', role: 'Netzanschluss' }, { part: 'strom3', role: 'Stromaufnahme je Phase' },
      { part: 'heizung', role: 'Heizkörper je Kochstelle (einphasig)', symptom: 'Kochstelle bleibt kalt oder wird nur lauwarm' }, { part: 'heizung3', role: 'Kochplatte mit drei Heizkreisen' },
      { part: 'energieregler', role: 'Energieregler', symptom: 'heizt immer voll oder gar nicht' }, { part: 'schalter', role: 'Stufenschalter, Hauptschalter' }, { part: 'thermo', role: 'Stabthermostat / Temperaturbegrenzer der Kochstelle' },
      { part: 'relais', role: 'Schütz' }, { part: 'lampe', role: 'Kontrollleuchten' }, { part: 'leitung', role: 'Leitungen und Steckverbindungen', symptom: 'verschmorte Stecker' },
    ] },
  { id: 'induktion', title: 'Induktionskochfeld', hint: 'Generator mit Leistungshalbleitern, Spule, Lüfter und Fühlern.', notMeasurable: 'Die Generatorplatine arbeitet mit lebensgefährlicher Zwischenkreisspannung, die nach dem Ausschalten noch anliegt. Platinen nur als Fachkraft und nur spannungsfrei prüfen; die Funktion selbst zeigt nur das Diagnoseprogramm des Herstellers.',
    parts: [
      { part: 'netz3', role: 'Netzanschluss' }, { part: 'sicherung', role: 'Sicherungen auf dem Generator' }, { part: 'igbt', role: 'IGBT und Brückengleichrichter', symptom: 'Sicherung fliegt sofort' }, { part: 'diode', role: 'Einzeldioden' },
      { part: 'induktion', role: 'Induktionsspule', symptom: 'keine Topferkennung' }, { part: 'ntc', role: 'Temperaturfühler unter der Glaskeramik und am Kühlkörper', symptom: 'schaltet nach kurzer Zeit ab' },
      { part: 'luefter', role: 'Kühlgebläse', symptom: 'Übertemperatur-Abschaltung' }, { part: 'poti', role: 'Leistungssteller (Potentiometer)' }, { part: 'netzteil', role: 'Netzteil der Steuerung' }, { part: 'leitung', role: 'Leitungen und Steckverbindungen' },
    ] },
];

export const partById = (id: string) => PARTS.find((p) => p.id === id) ?? PARTS[0];
export const defaultsOf = (p: PartDef): Values => Object.fromEntries(p.fields.map((x) => [x.key, x.def ?? (x.kind === 'num' ? NaN : '')]));
