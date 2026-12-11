/** Druckerprofile, Standarddrucker je Dokumentart und die Liste der Ansteuerungen (Adapter). */
import { uid } from '../core/num';
import { textWidthMm, type LabelDoc } from './model';
import { createStore, useStore } from '../store/storage';
import { qlLabel, qlModel } from './brotherQl';
import { ptTape, safeMm, tapesFor } from './ptouch';
import { bonWidth } from './escpos';

export type AdapterId = 'windows' | 'pdf' | 'png' | 'zpl-tcp' | 'tspl-tcp' | 'zpl-win' | 'tspl-win' | 'zpl-serial' | 'tspl-serial' | 'makeid' | 'brother-tcp' | 'brother-win' | 'ptouch-win' | 'ptouch-serial' | 'escpos-win' | 'escpos-tcp' | 'escpos-serial';
export type DocKind = 'etikett' | 'dokument' | 'plan';
export interface Media { w: number; h: number; continuous: boolean; gap: number; material: string; ribbon: string }
export interface PrinterProfile {
  id: string; name: string; adapter: AdapterId; vendor: string;
  /** Windows-Druckername (Treiber- und Spooler-Wege) */ deviceName: string;
  /** Netzwerkdrucker */ host: string; port: number;
  /** Bluetooth/seriell: Teil des Anschlussnamens, z. B. „COM5“ */ serial: string; baud: number;
  /** MakeID-Dienst: Kennzeichen „über Windows-Treiber“ (1) oder direkt über USB (0), so wie der Dienst es meldet */ hasDrive: string;
  /** Brother QL: Modell (z. B. „QL-820NWB“), eingelegte Rolle (Kennung aus der Rollenliste), Schwarz/Rot-Rolle */ model: string; qlLabel: string; redTape: boolean;
  /** Brother P-touch: eingelegte Bandbreite in mm (TZe) */ ptTape: number;
  /** Druckauflösung in dpi (für ZPL/TSPL maßgeblich) */ dpi: number;
  /** Epson-Bondrucker: Papier nach jedem Zettel abschneiden (Vorgabe: ja); ausschalten bei Druckern ohne Messer */ bonCut?: boolean;
  /** eingelegtes Material – von Hand gepflegt, solange der Drucker es nicht selbst meldet */ media: Media;
  /** Gerät aus der Geräteliste (devices.ts), falls bekannt */ device?: string;
  /** eingelegte Kassette/Rolle aus der Materialliste (consumables.ts) – für Passung, Kosten und Restmenge */ consumable?: string;
  /** Testetikett vom Nutzer als sauber gedruckt bestätigt (Datum ISO) – die einzige Hardware-Bestätigung, die FacilityOS kennt */ confirmedAt?: string;
}
export const ADAPTERS: { id: AdapterId; label: string; text: string; needs: ('deviceName' | 'host' | 'serial' | 'makeid' | 'brother' | 'ptouch' | 'epson')[]; native: boolean; verified: string }[] = [
  { id: 'windows', label: 'Windows-Druckertreiber', text: 'Jeder in Windows eingerichtete Drucker: A4/A3, Etikettendrucker, virtuelle Drucker. Druckt das Etikett als Grafik in Originalgröße.', needs: ['deviceName'], native: false, verified: 'Druckweg von Chromium/Windows; Bildschirmvorschau und PDF geprüft, an Hardware noch nicht.' },
  { id: 'png', label: 'Bilddatei (PNG) für die Hersteller-App', text: 'Speichert jedes Etikett als PNG in Originalgröße bei der Druckauflösung des Profils (z. B. 300 dpi). Für Drucker ohne Windows-Treiber (z. B. MakeID EP71): Bild in der MakeID-App öffnen und dort drucken.', needs: [], native: false, verified: 'Bilderzeugung im Programm geprüft; Druck aus der Hersteller-App liegt außerhalb von FacilityOS.' },
  { id: 'pdf', label: 'PDF-Datei', text: 'Speichert das Etikett oder Dokument als PDF in Originalgröße.', needs: [], native: false, verified: 'Im Programm geprüft.' },
  { id: 'zpl-tcp', label: 'Zebra ZPL – Netzwerk (LAN/WLAN)', text: 'Sendet ZPL direkt an den Drucker (üblich Anschluss 9100) und fragt danach den Druckerstatus ab.', needs: ['host'], native: true, verified: 'Befehle laut ZPL-II-Handbuch; gegen nachgebauten Drucker geprüft, an Hardware noch nicht.' },
  { id: 'tspl-tcp', label: 'TSC TSPL – Netzwerk (LAN/WLAN)', text: 'Sendet TSPL direkt an den Drucker (üblich Anschluss 9100).', needs: ['host'], native: true, verified: 'Befehle laut TSPL-Handbuch; gegen nachgebauten Drucker geprüft, an Hardware noch nicht.' },
  { id: 'zpl-win', label: 'Zebra ZPL – über Windows (USB)', text: 'Sendet ZPL als Rohdaten an einen in Windows eingerichteten Drucker (Spooler, Datentyp RAW).', needs: ['deviceName'], native: true, verified: 'Spooler-Schnittstelle laut Microsoft; unter Windows noch nicht ausgeführt.' },
  { id: 'tspl-win', label: 'TSC TSPL – über Windows (USB)', text: 'Sendet TSPL als Rohdaten an einen in Windows eingerichteten Drucker.', needs: ['deviceName'], native: true, verified: 'Spooler-Schnittstelle laut Microsoft; unter Windows noch nicht ausgeführt.' },
  { id: 'zpl-serial', label: 'Zebra ZPL – Bluetooth/seriell (COM)', text: 'Für klassisches Bluetooth: Drucker in Windows koppeln, der dabei angelegte COM-Anschluss wird hier gewählt.', needs: ['serial'], native: true, verified: 'An Hardware noch nicht geprüft.' },
  { id: 'tspl-serial', label: 'TSC TSPL – Bluetooth/seriell (COM)', text: 'Wie oben, mit TSPL.', needs: ['serial'], native: true, verified: 'An Hardware noch nicht geprüft.' },
  { id: 'makeid', label: 'MakeID – über den MakeID-Druckdienst (USB)', text: 'Nutzt den offiziellen Druckdienst von MakeID („label-print-server“ aus dem MakeID-SDK), der auf diesem Rechner laufen muss. Das Etikett wird hier als Bild erzeugt und dem Dienst übergeben.', needs: ['makeid'], native: true, verified: 'Anfragen laut SDK-Quelltext v2.0.9; gegen nachgebauten Dienst geprüft, mit echtem Dienst und Drucker noch nicht.' },
  { id: 'brother-tcp', label: 'Brother QL – Netzwerk (LAN/WLAN)', text: 'Sendet das Etikett als Rasterbild direkt an einen Brother QL (Anschluss 9100). Fragt vorher die eingelegte Rolle ab und druckt nur, wenn sie passt.', needs: ['host', 'brother'], native: true, verified: 'Befehle laut Brothers Raster-Befehlsreferenz (QL-Reihe), Rollenmaße wie im Projekt brother_ql; gegen nachgebauten Drucker geprüft, an Hardware noch nicht.' },
  { id: 'brother-win', label: 'Brother QL – über Windows (USB)', text: 'Sendet dieselben Rasterdaten als Rohdaten an den in Windows eingerichteten Brother QL. Auf diesem Weg kommt keine Rückmeldung vom Drucker – die Rolle wird von Hand gewählt.', needs: ['deviceName', 'brother'], native: true, verified: 'Wie oben; Spooler-Weg unter Windows noch nicht ausgeführt.' },
  { id: 'ptouch-win', label: 'Brother P-touch (PT-E560BT, PT-E310BT) – über den Brother-Treiber (Bluetooth oder Kabel)', text: 'Für das orange P-touch-Gerät aus der L-BOXX: Sendet das Etikett als Rasterbild an den in Windows eingerichteten Drucker (Brother-Treiber installiert; Verbindung per Bluetooth oder Kabel, wie in Windows eingerichtet). Auf diesem Weg meldet das Gerät nichts zurück – die Bandbreite wird von Hand gewählt.', needs: ['deviceName', 'ptouch'], native: true, verified: 'Befehlsfolge wie im offenen Werkzeug ptouch-print (dort für PT-E560BT geführt); an diesem Gerät noch nicht erprobt.' },
  { id: 'ptouch-serial', label: 'Brother P-touch (PT-E560BT, PT-E310BT) – Bluetooth direkt', text: 'Gerät in Windows per Bluetooth koppeln; den dabei angelegten COM-Anschluss hier eintragen. Auf diesem Weg kann FacilityOS das eingelegte Band und Störungen abfragen.', needs: ['serial', 'ptouch'], native: true, verified: 'Wie oben; ob das Gerät sich als COM-Anschluss koppeln lässt, ist nicht geprüft.' },
  { id: 'escpos-win', label: 'Epson-Bondrucker (TM-Reihe) – über Windows (USB)', text: 'Für Kassenbon-Drucker von Epson: Sendet den Zettel als Bild (ESC/POS) an den in Windows eingerichteten Drucker. Auf diesem Weg meldet der Drucker nichts zurück.', needs: ['deviceName', 'epson'], native: true, verified: 'Befehle laut Epsons ESC/POS-Befehlsreferenz (ESC @, GS v 0, GS V); Druckdaten im Programm geprüft, an einem Epson-Drucker noch nicht erprobt. Ob der Epson-Treiber Rohdaten durchreicht, ist nicht geprüft.' },
  { id: 'escpos-tcp', label: 'Epson-Bondrucker (TM-Reihe) – Netzwerk (LAN/WLAN)', text: 'Sendet den Zettel als Bild (ESC/POS) direkt an den Drucker (üblich Anschluss 9100).', needs: ['host', 'epson'], native: true, verified: 'Befehle laut Epsons ESC/POS-Befehlsreferenz (ESC @, GS v 0, GS V); Druckdaten im Programm geprüft, an einem Epson-Drucker noch nicht erprobt.' },
  { id: 'escpos-serial', label: 'Epson-Bondrucker (TM-Reihe) – Bluetooth/seriell (COM)', text: 'Drucker in Windows per Bluetooth koppeln; den dabei angelegten COM-Anschluss hier eintragen.', needs: ['serial', 'epson'], native: true, verified: 'Befehle laut Epsons ESC/POS-Befehlsreferenz (ESC @, GS v 0, GS V); Druckdaten im Programm geprüft, an einem Epson-Drucker noch nicht erprobt. Ob sich das Gerät als COM-Anschluss koppeln lässt, hängt vom Modell ab und ist nicht geprüft.' },
];
export const adapterOf = (id: AdapterId) => ADAPTERS.find((a) => a.id === id) ?? ADAPTERS[0];
export const isRaw = (a: AdapterId) => a !== 'windows' && a !== 'pdf' && a !== 'png';
export const langOf = (a: AdapterId): 'zpl' | 'tspl' | null => (a.startsWith('zpl') ? 'zpl' : a.startsWith('tspl') ? 'tspl' : null);

export interface PrinterDb { profiles: PrinterProfile[]; defaults: Partial<Record<DocKind, string>> }
const MEDIA: Media = { w: 62, h: 29, continuous: false, gap: 2, material: '', ribbon: '' };
export const emptyProfile = (p: Partial<PrinterProfile> = {}): PrinterProfile => ({ id: uid('dr'), name: '', adapter: 'windows', vendor: '', deviceName: '', host: '', port: 9100, serial: '', baud: 9600, hasDrive: '', model: '', qlLabel: '', redTape: false, ptTape: 12, dpi: 203, ...p, media: { ...MEDIA, ...(p.media ?? {}) } });
/**
 * Woran man erkennt, dass zwei Profile denselben Drucker meinen: P-touch über das Modell (USB und Bluetooth sind derselbe Drucker),
 * sonst Anschlussart + Windows-Name bzw. Adresse bzw. COM-Anschluss. Ohne Anschlussangabe: Modell + Name.
 */
const isPt = (p: PrinterProfile) => p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial';
export function deviceKey(p: PrinterProfile): string {
  // Ein älterer allgemeiner Windows-Eintrag für den P-touch ist derselbe Drucker (er druckte mit falschem Format quer und abgeschnitten)
  const pt = isPt(p) || p.adapter === 'windows' ? /PT-?E(560|310)BT/i.exec(`${p.model} ${p.deviceName} ${p.name}`) : null;
  if (pt) return `ptouch|pt-e${pt[1]}bt`;
  if (isPt(p)) return `ptouch|${(p.model || p.name).trim().toLowerCase()}`;
  if (p.adapter === 'pdf' || p.adapter === 'png') return p.adapter;
  const target = p.deviceName.trim() || (p.host.trim() ? `${p.host.trim()}:${p.port}` : '') || p.serial.trim() || `${p.model}|${p.name}`.trim();
  return `${p.adapter}|${target.toLowerCase()}`;
}
/** Doppelt angelegte Drucker zusammenführen: Es bleibt der Standarddrucker, sonst der bestätigte, sonst der zuletzt angelegte. */
export function dedupeProfiles(db: PrinterDb): PrinterDb {
  const groups = new Map<string, PrinterProfile[]>();
  for (const p of db.profiles) { const k = deviceKey(p); groups.set(k, [...(groups.get(k) ?? []), p]); }
  if (groups.size === db.profiles.length) return db;
  const isDefault = (p: PrinterProfile) => Object.values(db.defaults).includes(p.id);
  const map = new Map<string, string>(), keep: PrinterProfile[] = [];
  for (const g of groups.values()) {
    const c = g.some(isPt) ? g.filter(isPt) : g; // der eingerichtete P-touch-Eintrag geht einem allgemeinen Windows-Eintrag vor
    const win = c.find(isDefault) ?? [...c].reverse().find((p) => p.confirmedAt) ?? c[c.length - 1];
    keep.push(win);
    for (const p of g) map.set(p.id, win.id);
  }
  return { profiles: keep, defaults: Object.fromEntries(Object.entries(db.defaults).map(([k, id]) => [k, map.get(id as string) ?? id])) as PrinterDb['defaults'] };
}
export const printerStore = createStore<PrinterDb>('wp.printers', { profiles: [], defaults: {} }, (raw) => {
  const r = (raw ?? {}) as Partial<PrinterDb>;
  const profiles = Array.isArray(r.profiles) ? r.profiles.filter((p) => p && typeof p.id === 'string').map((p) => emptyProfile(p)) : [];
  const d = (r.defaults ?? {}) as PrinterDb['defaults'];
  // Standardzuweisungen auf gelöschte Profile verfallen
  return dedupeProfiles({ profiles, defaults: Object.fromEntries(Object.entries(d).filter(([, id]) => profiles.some((p) => p.id === id))) as PrinterDb['defaults'] });
});
export const usePrinters = () => useStore(printerStore);
/**
 * Drucker speichern. Gibt es denselben Drucker schon (siehe deviceKey), wird der vorhandene Eintrag aktualisiert statt ein
 * zweiter angelegt – zurück kommt das gespeicherte Profil mit der gültigen Kennung.
 */
export function saveProfile(p: PrinterProfile): PrinterProfile {
  let saved = p;
  printerStore.set((s) => {
    if (s.profiles.some((x) => x.id === p.id)) return { ...s, profiles: s.profiles.map((x) => (x.id === p.id ? p : x)) };
    const twin = s.profiles.find((x) => deviceKey(x) === deviceKey(p));
    if (!twin) return { ...s, profiles: [...s.profiles, p] };
    if (isPt(twin) && !isPt(p)) { saved = twin; return s; } // P-touch ist schon richtig eingerichtet – nicht durch einen allgemeinen Eintrag ersetzen
    saved = { ...p, id: twin.id, name: p.name.trim() || twin.name };
    return { ...s, profiles: s.profiles.map((x) => (x.id === twin.id ? saved : x)) };
  });
  return saved;
}
/** Eingelegtes Band eines P-touch umstellen (Profil und Materialmaß zusammen). */
export function setTape(p: PrinterProfile, mm: number): PrinterProfile {
  return saveProfile({ ...p, ptTape: mm, media: { ...p.media, h: mm } });
}
export const removeProfile = (id: string) => printerStore.set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id), defaults: Object.fromEntries(Object.entries(s.defaults).filter(([, v]) => v !== id)) as PrinterDb['defaults'] }));
export const setDefault = (kind: DocKind, id: string) => printerStore.set((s) => ({ ...s, defaults: { ...s.defaults, [kind]: id } }));
/** Drucker für eine Dokumentart: Standardzuweisung, sonst der erste passende. */
export function printerFor(kind: DocKind, db: PrinterDb = printerStore.get()): PrinterProfile | null {
  const d = db.profiles.find((p) => p.id === db.defaults[kind]);
  if (d) return d;
  return db.profiles.find((p) => (kind === 'etikett' ? true : !isRaw(p.adapter))) ?? null;
}
export function profileError(p: PrinterProfile): string | null {
  if (!p.name.trim()) return 'Bitte einen Namen für den Drucker vergeben.';
  const a = adapterOf(p.adapter);
  if (a.needs.includes('deviceName') && !p.deviceName) return 'Bitte den Windows-Drucker auswählen.';
  if (a.needs.includes('makeid') && !p.deviceName.trim()) return 'Bitte den Drucker vom MakeID-Dienst übernehmen (Drucker › MakeID-Dienst abfragen).';
  if (a.needs.includes('brother') && (!qlModel(p.model) || !qlLabel(p.qlLabel))) return 'Bitte Brother-Modell und eingelegte Rolle wählen.';
  if (a.needs.includes('ptouch') && !ptTape(p.ptTape)) return 'Bitte die eingelegte Bandbreite wählen.';
  if (a.needs.includes('ptouch') && p.model === 'PT-E310BT' && !tapesFor(p.model).includes(ptTape(p.ptTape)!)) return `Das ${ptTape(p.ptTape)!.kind === 'hse' ? 'Material' : 'Band'} ${ptTape(p.ptTape)!.name} ist für den PT-E310BT nicht freigegeben (Band 3,5–18 mm).`;
  if (a.needs.includes('epson') && !bonWidth(p)) return 'Bitte Papierbreite und Auflösung des Bondruckers wählen.';
  if (a.needs.includes('host') && !/^\d{1,3}(\.\d{1,3}){3}$/.test(p.host.trim())) return 'Bitte die Netzwerkadresse des Druckers eintragen, z. B. 192.168.178.40.';
  if (a.needs.includes('serial') && !p.serial.trim()) return 'Bitte den COM-Anschluss eintragen, z. B. COM5.';
  if (isRaw(p.adapter) && !(p.dpi >= 100 && p.dpi <= 1200)) return 'Bitte die Druckauflösung eintragen (üblich 203, 300 oder 600 dpi).';
  if (!(p.media.w > 0 && p.media.h > 0)) return 'Bitte Breite und Höhe des eingelegten Etiketts eintragen.';
  return null;
}

/** Testetikett in der Größe des eingelegten Materials: Rahmen am Rand, Name, Maß – zeigt sofort, ob Größe und Lage stimmen. */
export function testDoc(p: PrinterProfile): LabelDoc {
  const { w, h } = p.media;
  // P-touch: nur im Bereich, den Brother als Druckbereich angibt (Rand quer zum Band bleibt frei)
  const tape = p.adapter?.startsWith('ptouch') ? ptTape(p.ptTape) : undefined;
  const top = tape ? (h - safeMm(tape)) / 2 + 0.15 : 1, band = h - 2 * top;
  const LH = 0.3528 * 1.2; // Zeilenhöhe in mm je pt
  const texts = [
    { text: 'Testdruck', k: 1.3, bold: true },
    { text: p.name || 'Drucker', k: 1 },
    { text: `${w} × ${h} mm · ${new Date().toLocaleDateString('de-DE')}`, k: 0.9 },
  ];
  const inner = band - 1.2, lines = inner >= 7.5 ? 3 : inner >= 3.5 ? 2 : 1;
  const use = texts.slice(0, lines), sum = use.reduce((t, x) => t + x.k, 0);
  const base = Math.min(4 * 2.6 / 1.3, inner / (sum * LH));
  // so breit, dass jede Zeile in die Länge passt (Text nie über den Rand)
  const widest = Math.max(...use.map((x) => textWidthMm(x.text, base * x.k, x.bold)));
  const scale = Math.min(1, (w - 3) / widest), pt = base * scale;
  let y = top + 0.6;
  const els: LabelDoc['elements'] = [{ id: uid('el'), type: 'rect', x: tape ? 0.5 : 1, y: top, w: w - (tape ? 1 : 2), h: band, thickness: 0.3 }];
  for (const x of use) { els.push({ id: uid('el'), type: 'text', x: 1.5, y, text: x.text, size: Math.round(pt * x.k * 10) / 10, ...(x.bold ? { bold: true } : {}) }); y += pt * x.k * LH; }
  return { w, h, continuous: p.media.continuous, elements: els };
}

