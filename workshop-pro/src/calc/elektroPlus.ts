/**
 * Weitere Elektro-Rechner: Kleinspannung/Gleichstrom, LED-Vorwiderstand, Widerstands-Farbcode, Kondensator entladen,
 * E-Auto laden, Akku-Laufzeit. Reine Physik (Ohmsches Gesetz, RC-Glied, Energie) und Kennzeichnungen nach
 * IEC 60062 (Farbcode, E-Reihe). Datenblattwerte (Durchlassspannung, Akkukapazität, Ladewirkungsgrad …) trägt der Nutzer ein;
 * Vorgaben sind als Richtwerte benannt.
 */
import type { CalcDef, InputDef } from '../core/calcdef';
import { CalcError, fmt } from '../core/num';

const num = (key: string, label: string, unit: string, def: number, extra: Partial<InputDef> = {}): InputDef => ({ key, label, kind: 'custom', unit, default: def, min: 0, minExclusive: true, ...extra });
const f = (v: number, d = 3) => fmt(v, d);
const KAPPA = [{ label: 'Kupfer – 56 m/(Ω·mm²)', value: 56 }, { label: 'Aluminium – 35 m/(Ω·mm²)', value: 35 }];
/** Leiterquerschnitte, wie sie bei Kleinspannung üblich sind. */
export const DC_CROSS = [0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35];
const CROSS_OPT = DC_CROSS.map((a) => ({ label: `${String(a).replace('.', ',')} mm²`, value: a }));

/** E12-Reihe (IEC 60063), Mantissen einer Dekade. */
export const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
/** Kleinster E12-Wert, der mindestens so groß ist wie r. */
export function e12Up(r: number): number {
  if (!(r > 0)) return NaN;
  let decade = 10 ** Math.floor(Math.log10(r));
  const m = r / decade;
  const hit = E12.find((e) => e >= m - 1e-9);
  if (hit === undefined) decade *= 10;
  return Math.round((hit ?? 1) * decade * 1e6) / 1e6;
}
/** übliche Belastbarkeiten von Widerständen in W */
export const RESISTOR_WATTS = [0.125, 0.25, 0.5, 1, 2, 5, 10];

/** Widerstandswert lesbar mit passendem Vorsatz. */
export function ohmText(r: number): { value: number; unit: string } {
  if (r >= 1e6) return { value: r / 1e6, unit: 'MΩ' };
  if (r >= 1e3) return { value: r / 1e3, unit: 'kΩ' };
  return { value: r, unit: 'Ω' };
}

/* Farbcode nach IEC 60062 */
export const DIGIT_COLORS = ['schwarz', 'braun', 'rot', 'orange', 'gelb', 'grün', 'blau', 'violett', 'grau', 'weiß'];
const DIGITS = DIGIT_COLORS.map((c, i) => ({ value: i, label: `${c} (${i})` }));
export const MULTIPLIERS: { value: number; label: string }[] = [
  { value: 0.01, label: 'silber (× 0,01)' }, { value: 0.1, label: 'gold (× 0,1)' }, { value: 1, label: 'schwarz (× 1)' }, { value: 10, label: 'braun (× 10)' },
  { value: 100, label: 'rot (× 100)' }, { value: 1e3, label: 'orange (× 1 000)' }, { value: 1e4, label: 'gelb (× 10 000)' }, { value: 1e5, label: 'grün (× 100 000)' },
  { value: 1e6, label: 'blau (× 1 000 000)' }, { value: 1e7, label: 'violett (× 10⁷)' }, { value: 1e8, label: 'grau (× 10⁸)' }, { value: 1e9, label: 'weiß (× 10⁹)' },
];
/** Toleranzringe – nur die eindeutig belegten Farben. */
export const TOLERANCES: { value: number; label: string }[] = [
  { value: 5, label: 'gold (± 5 %)' }, { value: 10, label: 'silber (± 10 %)' }, { value: 1, label: 'braun (± 1 %)' }, { value: 2, label: 'rot (± 2 %)' },
  { value: 0.5, label: 'grün (± 0,5 %)' }, { value: 0.25, label: 'blau (± 0,25 %)' }, { value: 0.1, label: 'violett (± 0,1 %)' }, { value: 20, label: 'kein Ring (± 20 %)' },
];
/** Wert aus den Ringen: 4 Ringe = 2 Ziffern, 5 Ringe = 3 Ziffern, dann Multiplikator. */
export function colorCodeValue(rings: 4 | 5, d1: number, d2: number, d3: number, mult: number): number {
  const digits = rings === 5 ? d1 * 100 + d2 * 10 + d3 : d1 * 10 + d2;
  return Math.round(digits * mult * 1e6) / 1e6;
}

const hm = (h: number) => { const t = Math.round(h * 60); return `${Math.floor(t / 60)} h ${t % 60} min`; };

export const ELEKTRO_PLUS_CALCS: CalcDef[] = [
  {
    id: 'spannungsfall-dc', title: 'Spannungsfall bei Kleinspannung (12 V, 24 V, Gleichstrom)', group: 'Leitung',
    description: 'Für Gleichstrom und Kleinspannung mit beliebiger Spannung: LED-Streifen, Batterie, Solar, Pumpen. Hin- und Rückleiter.',
    formula: ['ΔU = 2 · L · I / (κ · A)', 'Δu % = ΔU / U · 100', 'A_min = 2 · L · I / (κ · Δu_zul · U)', 'L_max = Δu_zul · U · κ · A / (2 · I)'],
    inputs: [
      num('u', 'Spannung', 'V', 12),
      num('l', 'Einfache Leitungslänge', 'm', 5),
      num('i', 'Strom', 'A', 5),
      { key: 'a', label: 'Leiterquerschnitt', kind: 'custom', unit: 'mm²', default: 1.5, min: 0, minExclusive: true, options: CROSS_OPT },
      { key: 'k', label: 'Leitermaterial', kind: 'custom', default: 56, min: 0, minExclusive: true, options: KAPPA },
      { key: 'pct', label: 'Zulässiger Spannungsfall', kind: 'percent', default: 3, min: 0, minExclusive: true, max: 50, help: 'Richtwert; was der Verbraucher verträgt, steht im Datenblatt' },
    ],
    compute: ({ u, l, i, a, k, pct }) => {
      const du = (2 * l * i) / (k * a);
      if (du >= u) throw new CalcError('Der Spannungsfall wäre größer als die Spannung selbst – Leitung viel zu dünn oder zu lang.');
      const aMin = (2 * l * i) / (k * (pct / 100) * u);
      const next = DC_CROSS.find((x) => x >= aMin - 1e-9);
      return {
        outputs: [
          { label: 'Spannungsfall', value: (du / u) * 100, kind: 'percent', decimals: 1, primary: true },
          { label: 'Spannung am Verbraucher', value: u - du, kind: 'custom', unit: 'V', decimals: 2, primary: true },
          { label: 'Spannungsfall', value: du, kind: 'custom', unit: 'V', decimals: 2 },
          { label: 'Verlustleistung in der Leitung', value: i * du, kind: 'custom', unit: 'W', decimals: 1 },
          { label: 'Mindestquerschnitt für den Grenzwert', value: aMin, kind: 'custom', unit: 'mm²', decimals: 2 },
          { label: 'Nächster Querschnitt', value: next ?? 0, kind: 'custom', unit: 'mm²', decimals: 2 },
          { label: 'Größte einfache Länge mit diesem Querschnitt', value: ((pct / 100) * u * k * a) / (2 * i), kind: 'custom', unit: 'm', decimals: 1 },
        ],
        steps: [
          `ΔU = 2 · ${f(l)} · ${f(i)} / (${k} · ${f(a)}) = ${f(du, 3)} V = ${f((du / u) * 100, 2)} % von ${f(u)} V`,
          `A_min = 2 · ${f(l)} · ${f(i)} / (${k} · ${f(pct / 100, 3)} · ${f(u)}) = ${f(aMin, 3)} mm²`,
        ],
        notes: [
          next ? 'Bei kleiner Spannung wirkt derselbe Spannungsfall in Volt viel stärker als bei 230 V – deshalb brauchen 12-V-Leitungen oft dicke Querschnitte. 24 V halbiert den Strom und viertelt die Verluste.' : `Mehr als ${String(DC_CROSS[DC_CROSS.length - 1])} mm² nötig – Spannung erhöhen oder die Quelle näher setzen (Anzeige 0).`,
          'κ = 56 ist der übliche Rechenwert für Kupfer; warme Leitungen haben mehr Widerstand. Die Strombelastbarkeit der Leitung ist hier nicht geprüft.',
        ],
      };
    },
  },
  {
    id: 'led-vorwiderstand', title: 'LED-Vorwiderstand', group: 'Bauteile',
    description: 'Einzelne LEDs ohne Treiber: Welcher Widerstand begrenzt den Strom? Werte aus dem Datenblatt der LED.',
    formula: ['U_R = U − n · U_F', 'R = U_R / I_F', 'P_R = U_R · I_F'],
    inputs: [
      num('u', 'Versorgungsspannung', 'V', 12),
      num('uf', 'Durchlassspannung je LED', 'V', 2, { help: 'Datenblatt; rote LEDs liegen meist deutlich niedriger als weiße oder blaue' }),
      { key: 'n', label: 'LEDs in Reihe', kind: 'count', default: 1, min: 1, integer: true, max: 50 },
      num('i', 'LED-Strom', 'mA', 20, { help: 'Datenblatt – nicht über den Höchstwert' }),
    ],
    compute: ({ u, uf, n, i }) => {
      const ur = u - n * uf;
      if (ur <= 0) throw new CalcError(`Die ${n} LED(s) brauchen zusammen ${f(n * uf, 2)} V – mehr als die Versorgung liefert. Weniger LEDs in Reihe schalten.`);
      const r = ur / (i / 1000), p = ur * (i / 1000), rE = e12Up(r), iE = (ur / rE) * 1000;
      const watt = RESISTOR_WATTS.find((w) => w >= 2 * p - 1e-12) ?? 0;
      const rt = ohmText(r), et = ohmText(rE);
      return {
        outputs: [
          { label: 'Vorwiderstand rechnerisch', value: rt.value, kind: 'custom', unit: rt.unit, decimals: 2, primary: true },
          { label: 'Nächster Normwert (E12, aufgerundet)', value: et.value, kind: 'custom', unit: et.unit, decimals: 2, primary: true },
          { label: 'Strom mit dem Normwert', value: iE, kind: 'custom', unit: 'mA', decimals: 1 },
          { label: 'Leistung am Widerstand', value: p * 1000, kind: 'custom', unit: 'mW', decimals: 0 },
          { label: 'Belastbarkeit des Widerstands mindestens', value: watt, kind: 'custom', unit: 'W', decimals: 3 },
          { label: 'Anteil der Leistung, der in den LEDs ankommt', value: ((n * uf) / u) * 100, kind: 'percent', decimals: 0 },
        ],
        steps: [
          `U_R = ${f(u)} − ${n} · ${f(uf)} = ${f(ur, 3)} V`,
          `R = ${f(ur, 3)} V / ${f(i / 1000, 4)} A = ${f(r, 1)} Ω → E12 aufgerundet ${f(rE, 1)} Ω → I = ${f(iE, 2)} mA`,
          `P = ${f(ur, 3)} · ${f(i / 1000, 4)} = ${f(p, 4)} W`,
        ],
        notes: [
          'Aufgerundet wird, damit der Strom nicht über dem gewählten Wert liegt.',
          watt ? 'Belastbarkeit mit doppelter Reserve gewählt (Richtwert), damit der Widerstand nicht zu heiß wird.' : 'Mehr als 5 W Verlust am Widerstand – dafür gibt es keinen sinnvollen Vorwiderstand mehr (Anzeige 0).',
          ...(p > 1 ? ['Über 1 W wird im Widerstand nur Wärme erzeugt – ein Konstantstrom-Treiber ist hier die bessere Lösung.'] : []),
          'Mehrere LEDs nie direkt parallel an einen gemeinsamen Widerstand – jeder Strang bekommt seinen eigenen.',
        ],
      };
    },
  },
  {
    id: 'widerstand-farbcode', title: 'Widerstand: Farbringe lesen', group: 'Bauteile',
    description: 'Farbringe von links lesen – der Toleranzring (meist gold oder silber) steht rechts, oft mit etwas Abstand.',
    formula: ['4 Ringe: Wert = (Ziffer1 · 10 + Ziffer2) · Multiplikator', '5 Ringe: Wert = (Ziffer1 · 100 + Ziffer2 · 10 + Ziffer3) · Multiplikator'],
    inputs: [
      { key: 'ringe', label: 'Anzahl Ringe', kind: 'custom', default: 4, min: 4, options: [{ value: 4, label: '4 Ringe' }, { value: 5, label: '5 Ringe' }] },
      { key: 'r1', label: '1. Ring', kind: 'custom', default: 4, min: 0, options: DIGITS },
      { key: 'r2', label: '2. Ring', kind: 'custom', default: 7, min: 0, options: DIGITS },
      { key: 'r3', label: '3. Ring (nur bei 5 Ringen)', kind: 'custom', default: 0, min: 0, options: DIGITS },
      { key: 'mult', label: 'Multiplikator-Ring', kind: 'custom', default: 100, min: 0, minExclusive: true, options: MULTIPLIERS },
      { key: 'tol', label: 'Toleranzring', kind: 'custom', default: 5, min: 0, minExclusive: true, options: TOLERANCES },
    ],
    compute: ({ ringe, r1, r2, r3, mult, tol }) => {
      if (r1 === 0) throw new CalcError('Der erste Ring ist nie schwarz. Den Widerstand andersherum lesen – gold und silber stehen nie vorne.');
      const rings = ringe === 5 ? 5 : 4;
      const r = colorCodeValue(rings, r1, r2, r3, mult);
      const t = ohmText(r), lo = ohmText(r * (1 - tol / 100)), hi = ohmText(r * (1 + tol / 100));
      const digits = rings === 5 ? `${r1}${r2}${r3}` : `${r1}${r2}`;
      return {
        outputs: [
          { label: 'Widerstand', value: t.value, kind: 'custom', unit: t.unit, decimals: 3, primary: true },
          { label: 'Toleranz', value: tol, kind: 'percent', decimals: 2 },
          { label: 'kleinster zulässiger Wert', value: lo.value, kind: 'custom', unit: lo.unit, decimals: 3 },
          { label: 'größter zulässiger Wert', value: hi.value, kind: 'custom', unit: hi.unit, decimals: 3 },
        ],
        steps: [`Ziffern ${digits} · ${String(mult).replace('.', ',')} = ${f(r, 3)} Ω, Toleranz ± ${String(tol).replace('.', ',')} %`],
        notes: [
          rings === 4 ? 'Bei 4 Ringen bleibt der 3. Ring unberücksichtigt.' : '5 Ringe haben meist Präzisionswiderstände (± 1 % und besser).',
          'Mit dem Multimeter nachmessen, wenn die Farben verblasst oder verbrannt sind – ausgebaut oder mit einem Bein ausgelötet, sonst misst man die Schaltung mit.',
        ],
      };
    },
  },
  {
    id: 'kondensator-entladung', title: 'Kondensator über Widerstand entladen', group: 'Bauteile',
    description: 'Wie lange dauert es, bis ein Kondensator über einen Widerstand auf eine ungefährliche Spannung entladen ist?',
    formula: ['τ = R · C', 't = τ · ln(U0 / U_Ziel)', 'W = ½ · C · U0²', 'P_max = U0² / R'],
    inputs: [
      num('c', 'Kapazität', 'µF', 470),
      num('u0', 'Spannung am Anfang', 'V', 400),
      num('r', 'Entladewiderstand', 'kΩ', 10),
      num('ut', 'Restspannung, die höchstens bleiben soll', 'V', 50),
    ],
    compute: ({ c, u0, r, ut }) => {
      if (ut >= u0) throw new CalcError('Die Restspannung muss kleiner als die Anfangsspannung sein.');
      const R = r * 1000, C = c * 1e-6, tau = R * C, t = tau * Math.log(u0 / ut);
      return {
        outputs: [
          { label: 'Wartezeit bis zur Restspannung', value: t, kind: 'custom', unit: 's', decimals: 1, primary: true },
          { label: 'Zeitkonstante τ', value: tau, kind: 'custom', unit: 's', decimals: 2 },
          { label: 'Praktisch ganz leer nach 5 τ', value: 5 * tau, kind: 'custom', unit: 's', decimals: 1 },
          { label: 'Gespeicherte Energie', value: 0.5 * C * u0 * u0, kind: 'custom', unit: 'J', decimals: 2 },
          { label: 'Strom am Anfang', value: (u0 / R) * 1000, kind: 'custom', unit: 'mA', decimals: 1 },
          { label: 'Leistung am Widerstand am Anfang', value: (u0 * u0) / R, kind: 'custom', unit: 'W', decimals: 1 },
        ],
        steps: [`τ = ${f(R, 0)} Ω · ${f(C, 6)} F = ${f(tau, 3)} s`, `t = ${f(tau, 3)} · ln(${f(u0)} / ${f(ut)}) = ${f(t, 2)} s`, `W = ½ · ${f(C, 6)} · ${f(u0)}² = ${f(0.5 * C * u0 * u0, 2)} J`],
        notes: [
          'Nie mit einem Schraubendreher kurzschließen – das kann den Kondensator zerstören und gefährlich spritzen.',
          'Der Widerstand muss die Spannung aushalten und kurz die angegebene Leistung; die Energie W wird in ihm zu Wärme.',
          'Danach immer mit dem Messgerät prüfen, dass wirklich keine Spannung mehr anliegt – Kondensatoren können sich nach dem Entladen wieder etwas aufladen.',
        ],
      };
    },
  },
  {
    id: 'e-auto-laden', title: 'E-Auto laden: Leistung und Ladedauer', group: 'Leistung',
    description: 'Ladeleistung an Wallbox oder Steckdose und wie lange das Laden dauert.',
    formula: ['1-phasig: P = 230 V · I', '3-phasig: P = √3 · 400 V · I', 'E_Netz = Akku · (Ziel − Start) / η', 't = E_Netz / P'],
    inputs: [
      { key: 'ph', label: 'Anschluss', kind: 'custom', default: 3, min: 1, options: [{ value: 1, label: '1-phasig 230 V' }, { value: 3, label: '3-phasig 400 V' }] },
      num('i', 'Ladestrom je Außenleiter', 'A', 16, { max: 63, help: 'Einstellung der Wallbox bzw. was das Fahrzeug annimmt – der kleinere Wert zählt' }),
      num('akku', 'Nutzbare Akkukapazität', 'kWh', 60),
      { key: 'start', label: 'Ladestand am Anfang', kind: 'percent', default: 20, min: 0, max: 100 },
      { key: 'ziel', label: 'Ladestand am Ende', kind: 'percent', default: 80, min: 0, max: 100 },
      { key: 'eta', label: 'Ladewirkungsgrad', kind: 'percent', default: 90, min: 50, max: 100, help: 'Richtwert – Verluste in Ladegerät, Leitung und Akku' },
      num('preis', 'Strompreis', 'ct/kWh', 35, { minExclusive: false }),
    ],
    compute: ({ ph, i, akku, start, ziel, eta, preis }) => {
      if (ziel <= start) throw new CalcError('Der Ladestand am Ende muss höher sein als am Anfang.');
      const p = (ph === 3 ? Math.sqrt(3) * 400 : 230) * i / 1000;
      const eAkku = (akku * (ziel - start)) / 100, eNetz = eAkku / (eta / 100), t = eNetz / p;
      return {
        outputs: [
          { label: 'Ladedauer', value: t, kind: 'custom', unit: 'h', decimals: 1, primary: true },
          { label: 'Ladeleistung', value: p, kind: 'custom', unit: 'kW', decimals: 2, primary: true },
          { label: 'Energie in den Akku', value: eAkku, kind: 'custom', unit: 'kWh', decimals: 1 },
          { label: 'Energie aus dem Netz', value: eNetz, kind: 'custom', unit: 'kWh', decimals: 1 },
          { label: 'Kosten der Ladung', value: (eNetz * preis) / 100, kind: 'money' },
        ],
        steps: [
          `P = ${ph === 3 ? '1,732 · 400' : '230'} V · ${f(i)} A = ${f(p, 2)} kW`,
          `E = ${f(akku)} kWh · (${f(ziel)} − ${f(start)}) % = ${f(eAkku, 2)} kWh; aus dem Netz ${f(eAkku, 2)} / ${f(eta / 100, 2)} = ${f(eNetz, 2)} kWh`,
          `t = ${f(eNetz, 2)} / ${f(p, 2)} = ${f(t, 2)} h ≈ ${hm(t)}`,
        ],
        notes: [
          'Viele Fahrzeuge laden an Wechselstrom nur 1-phasig oder mit begrenzter Leistung (Bordladegerät) – dann den Wert eintragen, den das Fahrzeug tatsächlich annimmt.',
          'Gerechnet ist mit gleichbleibender Leistung; kurz vor voll laden manche Fahrzeuge langsamer.',
          'Ladeeinrichtungen müssen vor der Inbetriebnahme beim Netzbetreiber gemeldet werden; über 12 kVA Summen-Bemessungsleistung je Anlage braucht es vorher seine Zustimmung (NAV § 19 – aktuellen Stand und TAB des Netzbetreibers prüfen).',
          'Dauerhaftes Laden an der Haushaltssteckdose belastet Steckdose und Leitung stark – dafür ist eine Wallbox oder eine dafür zugelassene Steckvorrichtung gedacht.',
        ],
      };
    },
  },
  {
    id: 'akku-laufzeit', title: 'Akku oder Batterie: Energie und Laufzeit', group: 'Leistung',
    formula: ['E = U · C', 'E_nutzbar = E · Entladetiefe', 't = E_nutzbar · η / P', 'I = P / (η · U)'],
    description: 'Wie lange reicht ein Akku für einen Verbraucher? Auch mit Wechselrichter.',
    inputs: [
      num('u', 'Nennspannung des Akkus', 'V', 12),
      num('ah', 'Kapazität', 'Ah', 100),
      { key: 'dod', label: 'Nutzbare Entladetiefe', kind: 'percent', default: 80, min: 1, max: 100, help: 'laut Datenblatt; bei Blei-Akkus deutlich weniger als bei Lithium' },
      num('p', 'Leistung des Verbrauchers', 'W', 60),
      { key: 'eta', label: 'Wirkungsgrad Wandler / Wechselrichter', kind: 'percent', default: 100, min: 10, max: 100, help: '100 % wenn der Verbraucher direkt am Akku hängt; sonst Datenblatt' },
    ],
    compute: ({ u, ah, dod, p, eta }) => {
      const e = u * ah, en = (e * dod) / 100, t = (en * (eta / 100)) / p, i = p / ((eta / 100) * u);
      return {
        outputs: [
          { label: 'Laufzeit', value: t, kind: 'custom', unit: 'h', decimals: 1, primary: true },
          { label: 'Energie im Akku', value: e, kind: 'custom', unit: 'Wh', decimals: 0 },
          { label: 'Davon nutzbar', value: en, kind: 'custom', unit: 'Wh', decimals: 0 },
          { label: 'Strom aus dem Akku', value: i, kind: 'custom', unit: 'A', decimals: 2 },
        ],
        steps: [`E = ${f(u)} V · ${f(ah)} Ah = ${f(e, 0)} Wh; nutzbar ${f(dod)} % = ${f(en, 0)} Wh`, `t = ${f(en, 0)} · ${f(eta / 100, 2)} / ${f(p)} = ${f(t, 2)} h ≈ ${hm(t)}`],
        notes: ['Kälte und hohe Entladeströme verringern die nutzbare Kapazität – vor allem bei Blei-Akkus. Für knappe Fälle Reserve einplanen.'],
      };
    },
  },
];
