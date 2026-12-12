/**
 * Datenquellen für Etiketten: Felder kommen aus den vorhandenen Datensätzen des Programms – nichts wird neu eingetippt.
 * Prüfkennzeichnungen gibt es nur für Geräte mit dokumentierter Prüfung oder Kalibrierung (Eintrag in der Gerätehistorie).
 */
import { todayIso as localToday } from '../core/date';
import { dueInfo } from '../calc/maintenance';
import { assetStore, KIND_LABEL, labelName, type Asset } from '../store/assets';
import { distributionStore } from '../store/distribution';
import { inspectionStore } from '../store/inspections';
import { identOf, roomUrl, shortRoomIdent } from '../store/ident';
import { settingsStore } from '../store/settings';
import { projectStore } from '../store/projects';
import { roomStore } from '../store/rooms';
import { stockStore } from '../store/stock';
import { allBins } from '../store/shelves';
import { binName, binQrText, binShortContents } from '../calc/shelves';
import type { Data, SourceId } from './model';

export interface Rec { id: string; title: string; sub: string; data: Data }
const de = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
/** Felder eines Geräts für Etiketten (auch für den Etikettendruck beim Anlegen). */
export const assetData = (a: Asset, room = ''): Data => ({ inventarnr: a.inventoryNo?.trim() || a.code, kaufdatum: de(a.purchaseDate), garantie: de(a.warrantyUntil), garantienr: a.warrantyNo ?? '', code: a.code, name: labelName(a), vollname: a.name, art: KIND_LABEL[a.kind], kategorie: a.category, hersteller: a.manufacturer, modell: a.model, seriennummer: a.serial, standort: a.location, raum: room, kennung: identOf('inv', a.id) });

export const SOURCE_LABEL: Record<SourceId, string> = { frei: 'Freie Eingabe', inventar: 'Inventar: Geräte, Maschinen, Werkzeuge', pruefung: 'Dokumentierte Prüfungen', wartung: 'Wartungsaufgaben', lager: 'Lager: Artikel, Lagerplätze und Regalfächer', raum: 'Räume', projekt: 'Projekte', stromkreis: 'Stromkreise aus Verteilern und Messprotokollen' };
/** Felder, die eine Quelle liefert (für den Editor: „Feld einfügen“). */
export const SOURCE_FIELDS: Record<SourceId, string[]> = {
  frei: ['text', 'zeile2', 'zeile3'],
  inventar: ['inventarnr', 'code', 'name', 'art', 'kategorie', 'hersteller', 'modell', 'seriennummer', 'standort', 'raum', 'kaufdatum', 'garantie', 'garantienr', 'kennung'],
  pruefung: ['code', 'name', 'seriennummer', 'pruefart', 'pruefdatum', 'pruefer', 'ergebnis', 'naechste', 'kennung'],
  wartung: ['code', 'name', 'aufgabe', 'intervall', 'zuletzt', 'faellig', 'kennung'],
  lager: ['nummer', 'name', 'lagerplatz', 'kategorie', 'einheit', 'inhalt', 'kennung'],
  raum: ['name', 'bereich', 'art', 'kennung', 'kurz', 'adresse'],
  projekt: ['name', 'notiz', 'kennung'],
  stromkreis: ['name', 'schutz', 'rcd', 'querschnitt', 'anlage', 'protokoll'],
};

export function records(source: SourceId, todayIso = localToday()): Rec[] {
  const rooms = roomStore.get(), roomName = (id?: string) => rooms.find((r) => r.id === id)?.name ?? '';
  switch (source) {
    case 'frei': return [];
    case 'inventar': return assetStore.get().assets.map((a) => ({ id: a.id, title: `${a.code} · ${a.name}`, sub: [KIND_LABEL[a.kind], a.category, a.location].filter(Boolean).join(' · '), data: assetData(a, roomName(a.roomId)) }));
    case 'pruefung': return assetStore.get().assets.flatMap((a) => {
      // nur tatsächlich dokumentierte Prüfungen: jüngster Eintrag der Art Prüfung oder Kalibrierung
      const log = [...a.log].filter((l) => l.type === 'pruefung' || l.type === 'kalibrierung').sort((x, y) => y.date.localeCompare(x.date))[0];
      if (!log) return [];
      // nicht bestanden: kein Prüfkennzeichen – das Gerät darf nicht als geprüft beklebt werden
      if (log.result === 'nicht') return [];
      const task = a.tasks.find((t) => t.id === log.taskId) ?? a.tasks.find((t) => /prüf|pruef|kalibr|dguv|vde/i.test(t.title));
      const next = task ? dueInfo({ ...task, lastDone: log.date }, todayIso).nextDue /* ab dem dokumentierten Prüfdatum, nicht ab einer späteren Wartung */ : null;
      return [{ id: `${a.id}:${log.id}`, title: `${a.code} · ${a.name}`, sub: `${log.type === 'pruefung' ? 'Prüfung' : 'Kalibrierung'} vom ${de(log.date)}${log.by ? ` · ${log.by}` : ''}`, data: { ...assetData(a, roomName(a.roomId)), pruefart: log.type === 'pruefung' ? 'Geprüft' : 'Kalibriert', pruefdatum: de(log.date), pruefer: log.by, ergebnis: log.measurements || log.text, naechste: next ? de(next) : '' } }];
    });
    case 'wartung': return assetStore.get().assets.flatMap((a) => a.tasks.map((t) => { const d = dueInfo(t, todayIso); return { id: `${a.id}:${t.id}`, title: `${a.code} · ${t.title}`, sub: `${a.name}${d.nextDue ? ` · fällig ${de(d.nextDue)}` : ''}`, data: { ...assetData(a, roomName(a.roomId)), aufgabe: t.title, intervall: t.intervalDays ? `alle ${t.intervalDays} Tage` : '', zuletzt: de(t.lastDone), faellig: d.nextDue ? de(d.nextDue) : '' } }; }));
    case 'lager': {
      const arts = stockStore.get().articles;
      const places = [...new Set(arts.map((a) => a.location.trim()).filter(Boolean))].sort();
      return [...arts.map((a) => ({ id: a.id, title: `${a.number} · ${a.name}`, sub: [a.category, a.location].filter(Boolean).join(' · '), data: { nummer: a.number, name: a.name, lagerplatz: a.location, kategorie: a.category, einheit: a.unit, inhalt: '', kennung: identOf('art', a.id) } })),
        ...places.map((p) => ({ id: `platz:${p}`, title: `Lagerplatz ${p}`, sub: `${arts.filter((a) => a.location.trim() === p).length} Artikel`, data: { nummer: '', name: `Lagerplatz ${p}`, lagerplatz: p, kategorie: '', einheit: '', inhalt: '', kennung: identOf('platz', p) } })),
        ...allBins().map(({ depot, shelf, bin }) => ({ id: `fach:${bin.id}`, title: `${shelf.name} · ${binName(bin)}`, sub: [depot.name, binShortContents(bin, 60) || 'Inhalt noch nicht festgelegt'].join(' · '), data: { nummer: '', name: binName(bin), lagerplatz: [depot.name, shelf.name].filter((x) => x.trim()).join(' › '), kategorie: depot.name, einheit: '', inhalt: binShortContents(bin), kennung: binQrText(depot, shelf, bin, identOf('fach', bin.id)) } }))];
    }
    case 'raum': return rooms.map((r) => ({ id: r.id, title: r.name, sub: [r.area, r.kind].filter(Boolean).join(' · '), data: { name: r.name, bereich: r.area, art: r.kind, kennung: identOf('raum', r.id), kurz: shortRoomIdent(r.id), adresse: roomUrl(r.id, settingsStore.get().appUrl) } }));
    case 'projekt': return projectStore.get().map((p) => ({ id: p.id, title: p.name, sub: `angelegt ${de(p.createdAt)}`, data: { name: p.name, notiz: p.notes.split('\n')[0]?.slice(0, 60) ?? '', kennung: identOf('proj', p.id) } }));
    case 'stromkreis': return [...distributionStore.get().boards.flatMap((b) => b.circuits.map((c) => ({ id: `vt:${b.id}:${c.id}`, title: [c.nr, c.name].filter(Boolean).join(' ') || 'Stromkreis', sub: `Verteiler ${b.name}`, data: { name: [c.nr, c.name].filter(Boolean).join(' '), schutz: Number.isFinite(c.rated) ? `${c.characteristic}${c.rated} A` : '', rcd: c.rcd, querschnitt: Number.isFinite(c.area) ? `${String(c.area).replace('.', ',')} mm²` : '', anlage: b.name, protokoll: '' } }))), ...inspectionStore.get().flatMap((p) => p.circuits.map((c) => ({ id: `${p.id}:${c.id}`, title: c.name || 'Stromkreis', sub: `${p.title}${p.object ? ` · ${p.object}` : ''}`, data: { name: c.name, schutz: `${c.characteristic}${Number.isFinite(c.rated) ? c.rated : ''} A`, rcd: Number.isFinite(c.rcdRated) && c.rcdRated > 0 ? `RCD ${c.rcdRated} mA` : '', querschnitt: Number.isFinite(c.area) ? `${String(c.area).replace('.', ',')} mm²` : '', anlage: p.object, protokoll: p.title } })))];
  }
}
