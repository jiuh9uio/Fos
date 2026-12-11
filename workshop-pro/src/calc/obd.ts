/**
 * OBD2 (Fahrzeugdiagnose über einen ELM327-Adapter) – reine Auswertung, ohne Gerätezugriff, getestet.
 * Grundlage sind die öffentlichen Standards (SAE J1979 / ISO 15031: Dienste 01, 03, 04, 07, 09, 0A; Codes nach
 * SAE J2012) und der Befehlssatz des ELM327. Herstellerspezifische Steuergeräte und Codes gehören nicht dazu.
 */

/** Antwort des Adapters in saubere Zeilen zerlegen (ohne Echo, Leerzeichen, Eingabezeichen). */
export function lines(raw: string): string[] {
  return raw.replace(/>/g, '').split(/[\r\n]+/).map((l) => l.trim()).filter((l) => l && !/^SEARCHING/i.test(l));
}

export function adapterError(raw: string): string | null {
  const t = raw.toUpperCase();
  if (t.includes('UNABLE TO CONNECT')) return 'Keine Verbindung zum Fahrzeug – Zündung einschalten (Stufe 2, Motor muss nicht laufen) und Stecker prüfen.';
  if (t.includes('BUS INIT') && t.includes('ERROR')) return 'Das Fahrzeug antwortet nicht – Zündung einschalten und erneut versuchen.';
  if (t.includes('CAN ERROR') || t.includes('BUS ERROR') || t.includes('DATA ERROR') || t.includes('BUFFER FULL')) return 'Übertragungsfehler zwischen Adapter und Fahrzeug – erneut versuchen.';
  if (t.includes('LV RESET') || t.includes('LOW VOLTAGE')) return 'Bordspannung zu niedrig – Batterie prüfen.';
  if (t.includes('STOPPED')) return 'Der Adapter wurde unterbrochen – erneut versuchen.';
  return null;
}
export const noData = (raw: string) => /NO DATA/i.test(raw);

/** Nutzdaten je Steuergerät als Hex-Kette. Mehrteilige CAN-Antworten („0:“, „1:“ …) werden zusammengesetzt. */
export function messages(raw: string): string[] {
  const out: string[] = [];
  let multi: string | null = null;
  for (const l of lines(raw)) {
    const seg = /^([0-9A-F]):\s*([0-9A-F\s]+)$/i.exec(l);
    if (seg) { if (seg[1] === '0') { if (multi !== null) out.push(multi); multi = ''; } multi = (multi ?? '') + seg[2].replace(/\s/g, ''); continue; }
    const hex = l.replace(/\s/g, '');
    if (/^[0-9A-F]{3}$/i.test(hex)) continue; // Längenzeile vor mehrteiliger Antwort
    if (/^[0-9A-F]+$/i.test(hex) && hex.length % 2 === 0) out.push(hex);
  }
  if (multi !== null) out.push(multi);
  return out.map((m) => m.toUpperCase());
}

/** Protokollnummer aus „ATDPN“ (z. B. „A6“): 6–9 und A–C sind CAN. */
export function isCanProtocol(dpn: string): boolean {
  const c = lines(dpn).join('').replace(/^A(?=.)/i, '').slice(-1).toUpperCase();
  return ['6', '7', '8', '9', 'A', 'B', 'C'].includes(c);
}

/** Zwei Bytes → Fehlercode nach SAE J2012 (z. B. 0133 → P0133, C123 → U0123). */
export function dtcFromBytes(hex4: string): string {
  const b = parseInt(hex4.slice(0, 1), 16);
  return 'PCBU'[b >> 2] + String(b & 3) + hex4.slice(1).toUpperCase();
}

/** Fehlercodes aus Dienst 03 (gespeichert), 07 (anstehend) oder 0A (dauerhaft). */
export function parseDtcs(raw: string, service: '03' | '07' | '0A', can: boolean): string[] {
  const head = { '03': '43', '07': '47', '0A': '4A' }[service];
  const out: string[] = [];
  for (const m of messages(raw)) {
    if (!m.startsWith(head)) continue;
    let data = m.slice(2);
    if (can) data = data.slice(2); // Anzahl-Byte
    for (let k = 0; k + 4 <= data.length; k += 4) {
      const c = data.slice(k, k + 4);
      if (c !== '0000') out.push(dtcFromBytes(c));
    }
  }
  return [...new Set(out)];
}

export interface DtcClass { system: string; origin: 'genormt' | 'herstellerspezifisch'; area: string }
const P_AREAS: Record<string, string> = { '0': 'Kraftstoff- und Luftzumessung, Abgasregelung', '1': 'Kraftstoff- und Luftzumessung', '2': 'Kraftstoff- und Luftzumessung (Einspritzkreis)', '3': 'Zündanlage oder Zündaussetzer', '4': 'Abgasnachbehandlung und Zusatzsysteme', '5': 'Geschwindigkeit, Leerlauf, Hilfseingänge', '6': 'Steuergerät und Ausgänge', '7': 'Getriebe', '8': 'Getriebe', '9': 'Getriebe', A: 'Hybridantrieb', B: 'Hybridantrieb', C: 'Hybridantrieb' };
/** Aufbau eines Codes erklären – gilt für jeden Code, auch ohne Eintrag in der Datenbank. */
export function classifyDtc(code: string): DtcClass | null {
  if (!/^[PCBU][0-3][0-9A-F]{3}$/.test(code)) return null;
  const system = { P: 'Antrieb (Motor, Getriebe)', C: 'Fahrwerk', B: 'Karosserie', U: 'Datenbus / Vernetzung' }[code[0] as 'P'];
  const d = code[1];
  const generic = code[0] === 'P' ? d === '0' || d === '2' || (d === '3' && code[2] >= '4') : code[0] === 'U' ? d === '0' || d === '3' : d === '0' || d === '3';
  return { system, origin: generic ? 'genormt' : 'herstellerspezifisch', area: code[0] === 'P' && d === '0' ? P_AREAS[code[2]] ?? '' : '' /* die Bereichstabelle gilt nur für P0xxx */ };
}

/** Datenbytes eines Messwerts (Dienst 01) aus der Antwort; null = keine Antwort. */
export function pidData(raw: string, pid: string): number[] | null {
  const want = '41' + pid.toUpperCase();
  for (const m of messages(raw)) {
    const i = m.indexOf(want);
    if (i < 0 || i % 2) continue;
    const d = m.slice(i + 4);
    return (d.match(/../g) ?? []).map((x) => parseInt(x, 16));
  }
  return null;
}

export interface PidDef { pid: string; label: string; unit: string; bytes: number; digits: number; calc: (d: number[]) => number }
const ab = (d: number[]) => d[0] * 256 + d[1];
/** Messwerte nach SAE J1979 (Dienst 01). */
export const PIDS: PidDef[] = [
  { pid: '0C', label: 'Motordrehzahl', unit: '1/min', bytes: 2, digits: 0, calc: (d) => ab(d) / 4 },
  { pid: '0D', label: 'Geschwindigkeit', unit: 'km/h', bytes: 1, digits: 0, calc: (d) => d[0] },
  { pid: '05', label: 'Kühlmitteltemperatur', unit: '°C', bytes: 1, digits: 0, calc: (d) => d[0] - 40 },
  { pid: '5C', label: 'Öltemperatur', unit: '°C', bytes: 1, digits: 0, calc: (d) => d[0] - 40 },
  { pid: '0F', label: 'Ansauglufttemperatur', unit: '°C', bytes: 1, digits: 0, calc: (d) => d[0] - 40 },
  { pid: '46', label: 'Außentemperatur', unit: '°C', bytes: 1, digits: 0, calc: (d) => d[0] - 40 },
  { pid: '04', label: 'Motorlast', unit: '%', bytes: 1, digits: 0, calc: (d) => (d[0] * 100) / 255 },
  { pid: '11', label: 'Drosselklappe', unit: '%', bytes: 1, digits: 0, calc: (d) => (d[0] * 100) / 255 },
  { pid: '0B', label: 'Saugrohrdruck', unit: 'kPa', bytes: 1, digits: 0, calc: (d) => d[0] },
  { pid: '33', label: 'Luftdruck', unit: 'kPa', bytes: 1, digits: 0, calc: (d) => d[0] },
  { pid: '10', label: 'Luftmasse', unit: 'g/s', bytes: 2, digits: 1, calc: (d) => ab(d) / 100 },
  { pid: '0E', label: 'Zündwinkel', unit: '° vor OT', bytes: 1, digits: 1, calc: (d) => d[0] / 2 - 64 },
  { pid: '06', label: 'Kraftstoffkorrektur kurz (Bank 1)', unit: '%', bytes: 1, digits: 1, calc: (d) => ((d[0] - 128) * 100) / 128 },
  { pid: '07', label: 'Kraftstoffkorrektur lang (Bank 1)', unit: '%', bytes: 1, digits: 1, calc: (d) => ((d[0] - 128) * 100) / 128 },
  { pid: '2F', label: 'Tankfüllstand', unit: '%', bytes: 1, digits: 0, calc: (d) => (d[0] * 100) / 255 },
  { pid: '42', label: 'Spannung am Steuergerät', unit: 'V', bytes: 2, digits: 2, calc: (d) => ab(d) / 1000 },
  { pid: '1F', label: 'Laufzeit seit Motorstart', unit: 's', bytes: 2, digits: 0, calc: (d) => ab(d) },
  { pid: '21', label: 'Strecke mit Motorkontrollleuchte', unit: 'km', bytes: 2, digits: 0, calc: (d) => ab(d) },
  { pid: '31', label: 'Strecke seit Löschen der Fehler', unit: 'km', bytes: 2, digits: 0, calc: (d) => ab(d) },
  { pid: '30', label: 'Warmläufe seit Löschen der Fehler', unit: '', bytes: 1, digits: 0, calc: (d) => d[0] },
  { pid: '4D', label: 'Laufzeit mit Motorkontrollleuchte', unit: 'min', bytes: 2, digits: 0, calc: (d) => ab(d) },
  { pid: '4E', label: 'Laufzeit seit Löschen der Fehler', unit: 'min', bytes: 2, digits: 0, calc: (d) => ab(d) },
  { pid: 'A6', label: 'Kilometerstand laut Steuergerät', unit: 'km', bytes: 4, digits: 0, calc: (d) => (d[0] * 16777216 + d[1] * 65536 + d[2] * 256 + d[3]) / 10 },
];
/** Zähler und Stände, die nicht in die laufende Anzeige gehören. */
export const COUNTER_PIDS = ['1F', '21', '31', '30', '4D', '4E', 'A6'];
export function pidValue(raw: string, def: PidDef): number | null {
  const d = pidData(raw, def.pid);
  return d && d.length >= def.bytes ? def.calc(d) : null;
}

/** Unterstützte Messwerte aus „0100“, „0120“ … (Bitmaske über je 32 Kennungen). */
export function supportedPids(raw: string, base: number): string[] {
  const d = pidData(raw, base.toString(16).padStart(2, '0'));
  if (!d || d.length < 4) return [];
  const out: string[] = [];
  for (let k = 0; k < 32; k++) if (d[k >> 3] & (0x80 >> (k & 7))) out.push((base + k + 1).toString(16).toUpperCase().padStart(2, '0'));
  return out;
}

export interface Monitor { name: string; ready: boolean }
export interface Status { mil: boolean; count: number; diesel: boolean; monitors: Monitor[] }
const CONT = ['Zündaussetzer', 'Kraftstoffsystem', 'Bauteile (umfassend)'];
const SPARK = ['Katalysator', 'Beheizter Katalysator', 'Tankentlüftung', 'Sekundärluft', 'Klimaanlagen-Kältemittel', 'Lambdasonde', 'Lambdasonden-Heizung', 'Abgasrückführung'];
const DIESEL = ['NMHC-Katalysator', 'NOx-Nachbehandlung / SCR', '', 'Ladedruck', '', 'Abgassensor', 'Partikelfilter', 'Abgasrückführung / Ventilsteuerung'];
/** Motorkontrollleuchte, Anzahl Fehler und Prüfbereitschaft (Dienst 01, Kennung 01). */
export function parseStatus(raw: string): Status | null {
  const d = pidData(raw, '01');
  if (!d || d.length < 4) return null;
  const diesel = !!(d[1] & 0x08);
  const monitors: Monitor[] = [];
  CONT.forEach((name, k) => { if (d[1] & (1 << k)) monitors.push({ name, ready: !(d[1] & (1 << (k + 4))) }); });
  (diesel ? DIESEL : SPARK).forEach((name, k) => { if (name && d[2] & (1 << k)) monitors.push({ name, ready: !(d[3] & (1 << k)) }); });
  return { mil: !!(d[0] & 0x80), count: d[0] & 0x7f, diesel, monitors };
}

/** Fahrgestellnummer aus „0902“ (CAN mehrteilig oder ältere Protokolle zeilenweise). */
export function parseVin(raw: string): string | null {
  let hex = '';
  for (const m of messages(raw)) {
    const i = m.indexOf('4902');
    if (i < 0) continue;
    hex += m.slice(i + 6); // 49 02 + Zähler-/Folgebyte
  }
  const txt = (hex.match(/../g) ?? []).map((x) => parseInt(x, 16)).filter((c) => c >= 0x30 && c <= 0x5a).map((c) => String.fromCharCode(c)).join('');
  const vin = txt.slice(-17);
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin) ? vin : null;
}

/** Bordspannung aus „ATRV“ (z. B. „12.4V“). */
export function parseVoltage(raw: string): number | null {
  const m = /(\d{1,2}\.\d)\s*V/i.exec(raw);
  return m ? Number(m[1]) : null;
}

/** Hersteller aus den ersten drei Zeichen der Fahrgestellnummer (WMI) – nur verbreitete, sicher bekannte Kennungen. */
const WMI: Record<string, string> = {
  WVW: 'Volkswagen', WV1: 'Volkswagen Nutzfahrzeuge', WV2: 'Volkswagen Nutzfahrzeuge', WAU: 'Audi', TRU: 'Audi', WUA: 'Audi Sport', WBA: 'BMW', WBS: 'BMW M', WBY: 'BMW i', WMW: 'MINI',
  WDB: 'Mercedes-Benz', WDD: 'Mercedes-Benz', W1K: 'Mercedes-Benz', WDC: 'Mercedes-Benz', W1N: 'Mercedes-Benz', WME: 'smart', W0L: 'Opel', W0V: 'Opel', WF0: 'Ford', WP0: 'Porsche', WP1: 'Porsche',
  TMB: 'Škoda', VSS: 'SEAT', VF1: 'Renault', VF3: 'Peugeot', VF7: 'Citroën', UU1: 'Dacia', ZFA: 'Fiat', ZAR: 'Alfa Romeo', YV1: 'Volvo', SAL: 'Land Rover', SAJ: 'Jaguar',
  JTD: 'Toyota', VNK: 'Toyota', SB1: 'Toyota', KMH: 'Hyundai', TMA: 'Hyundai', KNA: 'Kia', KNE: 'Kia', U5Y: 'Kia', JN1: 'Nissan', SJN: 'Nissan', JMZ: 'Mazda', JHM: 'Honda', SHH: 'Honda', JSA: 'Suzuki', TSM: 'Suzuki', JMB: 'Mitsubishi', JF1: 'Subaru',
};
export const brandFromVin = (vin: string | null): string | null => (vin ? WMI[vin.slice(0, 3)] ?? null : null);
export const BRANDS = ['Volkswagen', 'Audi', 'Škoda', 'SEAT', 'BMW', 'MINI', 'Mercedes-Benz', 'smart', 'Opel', 'Ford', 'Porsche', 'Renault', 'Dacia', 'Peugeot', 'Citroën', 'Fiat', 'Alfa Romeo', 'Volvo', 'Toyota', 'Hyundai', 'Kia', 'Nissan', 'Mazda', 'Honda', 'Suzuki', 'Mitsubishi', 'Subaru', 'Land Rover', 'Jaguar'];

/** Baujahr-unabhängige Plausibilität der Bordspannung (Richtwerte der Werkstattpraxis, kein Grenzwert). */
export function voltageHint(v: number, running: boolean): { level: 'ok' | 'warn'; text: string } {
  if (running) return v >= 13.2 && v <= 14.8 ? { level: 'ok', text: 'Lichtmaschine lädt (üblich etwa 13,5–14,7 V).' } : { level: 'warn', text: v < 13.2 ? 'Bei laufendem Motor niedrig – Ladesystem prüfen (üblich etwa 13,5–14,7 V).' : 'Bei laufendem Motor hoch – Laderegler prüfen (üblich etwa 13,5–14,7 V).' };
  return v >= 12.2 ? { level: 'ok', text: 'Ruhespannung in Ordnung (voll geladen etwa 12,6 V).' } : { level: 'warn', text: 'Ruhespannung niedrig – Batterie laden oder prüfen (voll geladen etwa 12,6 V).' };
}

/** Umgebungsdaten zum Fehlerzeitpunkt (Dienst 02): Antwort „42 <Kennung> <Rahmen> <Daten>“. */
export function freezeData(raw: string, pid: string): number[] | null {
  const want = '42' + pid.toUpperCase();
  for (const m of messages(raw)) {
    const i = m.indexOf(want);
    if (i < 0 || i % 2) continue;
    return (m.slice(i + 6).match(/../g) ?? []).map((x) => parseInt(x, 16));
  }
  return null;
}
export function freezeValue(raw: string, def: PidDef): number | null {
  const d = freezeData(raw, def.pid);
  return d && d.length >= def.bytes ? def.calc(d) : null;
}
/** Fehlercode, zu dem die Umgebungsdaten gespeichert wurden („0202“). */
export function freezeDtc(raw: string): string | null {
  const d = freezeData(raw, '02');
  if (!d || d.length < 2 || (d[0] === 0 && d[1] === 0)) return null;
  return dtcFromBytes(d.slice(0, 2).map((b) => b.toString(16).padStart(2, '0')).join(''));
}
/** Text aus Dienst 09 (z. B. Kalibrierkennung „0904“, Steuergerätename „090A“). */
export function infoText(raw: string, pid: string): string | null {
  let hex = '';
  for (const m of messages(raw)) { const i = m.indexOf('49' + pid.toUpperCase()); if (i >= 0) hex += m.slice(i + 6); }
  const t = (hex.match(/../g) ?? []).map((x) => parseInt(x, 16)).filter((c) => c >= 0x20 && c <= 0x7e).map((c) => String.fromCharCode(c)).join('').trim();
  return t.length >= 3 ? t : null;
}
/** Anzahl antwortender Steuergeräte: je Steuergerät eine Antwortzeile auf „0100“. */
export const ecuCount = (raw0100: string): number => messages(raw0100).filter((m) => m.includes('4100')).length;
