/**
 * Einheitliche, dauerhafte Kennungen für QR-Codes: „FOS:<art>:<interne Kennung>“.
 * Der Code enthält nur die unveränderliche interne Kennung – nicht Name, Bestand oder Ort. Umbenennen bricht kein Etikett.
 * Ältere Etiketten (vor 0.131) trugen „inv:<Gerätenummer>“, „art:<Artikelnummer>“, „raum:<Name>“, „platz:<Ort>“ – sie werden weiter erkannt.
 */
import { today } from '../calc/maintenance';
import { dueList } from '../calc/maintenance';
import { assetStore } from './assets';
import { projectStore } from './projects';
import { ROOM_STATUS, roomStore } from './rooms';
import { stockStore } from './stock';
import { coolStore } from './coolLog';
import { findBin } from './shelves';
import { binName, contentLines } from '../calc/shelves';

export type IdentKind = 'art' | 'inv' | 'raum' | 'proj' | 'platz' | 'fach' | 'kuehl';
const KINDS: IdentKind[] = ['art', 'inv', 'raum', 'proj', 'platz', 'fach', 'kuehl'];
/** Adresse, die der QR-Code eines Geräts öffnet – nur, wenn die App über eine Web-Adresse läuft (im Windows-Programm leer). */
export function assetUrl(id: string, appUrl = ''): string { return pageUrl(`/inventar?id=${id}`, appUrl); }
/** Adresse, die der QR-Code eines Raums öffnet (Raum mit Mängelliste) – nur in der Browser-Version. */
export function roomUrl(id: string, appUrl = ''): string { return pageUrl(`/raeume?id=${encodeURIComponent(id)}`, appUrl); }
function pageUrl(route: string, appUrl: string): string {
  const base = appUrl.trim() || (typeof location !== 'undefined' && location.protocol.startsWith('http') ? location.origin + location.pathname : '');
  return base ? `${base.replace(/#.*$/, '').replace(/\/?$/, '/')}#${route}` : '';
}
/**
 * Kurzer Raum-Code für schmale Bänder (12 mm): „FOS:R:“ + 7 Zeichen (0–9, A–Z), aus der festen Raum-Kennung berechnet.
 * So passt der Inhalt in den kleinsten QR-Code (21 × 21 Module statt 25 × 25) – die Module werden größer und sicherer lesbar.
 */
export function roomShort(id: string): string {
  let h = 0x811c9dc5; // FNV-1a, 32 Bit
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).toUpperCase().padStart(7, '0');
}
export const shortRoomIdent = (id: string) => `FOS:R:${roomShort(id)}`;
/** Großer Code am Schlüsselbrett: öffnet die Liste aller Zimmer (kurz, damit er groß und grob gedruckt wird). */
export const ROOM_LIST_IDENT = 'FOS:R:ZIMMER';
/** Internetadresse der Zimmerliste (nur in der Browser-Version, sonst leer). */
export const roomListUrl = (appUrl = '') => pageUrl('/raeume?ansicht=alle', appUrl);
export const identOf = (kind: IdentKind, id: string) => `FOS:${kind}:${kind === 'platz' ? encodeURIComponent(id) : id}`;

/** Gescannten Text zerlegen. Scanner liefern manchmal Leerzeichen oder Zeilenumbrüche mit. */
export function parseIdent(raw: string): { kind: IdentKind; value: string; legacy: boolean } | null {
  const s = raw.trim().replace(/[\r\n]+/g, '');
  const m = /^FOS:([a-z]+):(.+)$/i.exec(s);
  if (m && KINDS.includes(m[1].toLowerCase() as IdentKind)) { const kind = m[1].toLowerCase() as IdentKind; return { kind, value: kind === 'platz' ? safeDecode(m[2]) : m[2], legacy: false }; }
  // Regalfach: lesbarer Text vorne (Ort und Inhalt), Kennung am Ende – „… · FOS:fach:<id>“
  const f = /(?:^|\s)FOS:fach:([A-Za-z0-9_-]+)\s*$/.exec(s);
  if (f) return { kind: 'fach', value: f[1], legacy: false };
  const l = /^(inv|art|raum|platz):(.+)$/.exec(s);
  return l ? { kind: l[1] as IdentKind, value: l[2], legacy: true } : null;
}
const safeDecode = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };

export interface ScanHit { kind: IdentKind; id: string; title: string; sub: string; path: string; /** Eckdaten zum Anzeigen (Bezeichnung, Wert) */ details?: [string, string][]; /** Lagerartikel: aktueller Bestand */ qty?: number; unit?: string }
/** Code einem Datensatz zuordnen – offline, nur aus den lokalen Daten. */
export function resolveScan(raw: string): ScanHit | { error: string } {
  const clean = raw.trim().replace(/[\r\n]+/g, '');
  if (/^FOS:R:ZIMMER$/i.test(clean) || /#\/raeume\?ansicht=alle$/.test(clean)) {
    const n = roomStore.get().length;
    return { kind: 'raum', id: '', title: 'Alle Zimmer', sub: n === 1 ? '1 Raum angelegt' : `${n} Räume angelegt`, path: '/raeume?ansicht=alle' };
  }
  const short = /^FOS:R:([0-9A-Z]{7})$/i.exec(clean);
  if (short) {
    const code = short[1].toUpperCase();
    const hits = roomStore.get().filter((r) => roomShort(r.id) === code);
    if (hits.length === 1) return resolveScan(identOf('raum', hits[0].id));
    return { error: hits.length ? 'Dieser kurze Raum-Code passt zu mehreren Räumen – bitte das Etikett neu drucken.' : 'Diesen Raum gibt es auf diesem Gerät nicht.' };
  }
  const p = parseIdent(raw);
  const plain = raw.trim();
  // ältere Geräteetiketten aus der Web-Version: Adresse mit „#/inventar?id=…“
  const web = /#\/inventar\?id=([^&\s]+)/.exec(plain);
  if (!p && web) return resolveScan(identOf('inv', decodeURIComponent(web[1])));
  const webRoom = /#\/raeume\?id=([^&\s]+)/.exec(plain);
  if (!p && webRoom) return resolveScan(identOf('raum', safeDecode(webRoom[1])));
  if (!p) {
    // kein F.O.S-Code: vielleicht eine Artikelnummer (z. B. Strichcode auf dem Lageretikett)
    const a = stockStore.get().articles.find((x) => x.number && x.number === plain);
    if (a) return { kind: 'art', id: a.id, title: a.name, sub: `${a.number}${a.location ? ` · ${a.location}` : ''}`, path: `/inventar?reiter=lager&artikel=${encodeURIComponent(a.id)}`, qty: a.qty, unit: a.unit };
    return { error: `„${plain.slice(0, 60)}“ ist kein F.O.S-Code und keine bekannte Artikelnummer.` };
  }
  switch (p.kind) {
    case 'art': {
      const a = stockStore.get().articles.find((x) => (p.legacy ? x.number === p.value : x.id === p.value));
      return a ? { kind: 'art', id: a.id, title: a.name, sub: `${a.number}${a.location ? ` · ${a.location}` : ''}`, path: `/inventar?reiter=lager&artikel=${encodeURIComponent(a.id)}`, qty: a.qty, unit: a.unit } : { error: 'Diesen Lagerartikel gibt es auf diesem Gerät nicht (gelöscht oder Daten nicht übertragen).' };
    }
    case 'inv': {
      const a = assetStore.get().assets.find((x) => (p.legacy ? x.code === p.value : x.id === p.value));
      if (!a) return { error: 'Dieses Gerät gibt es im Inventar auf diesem Gerät nicht.' };
      const next = dueList([a], today())[0];
      const d = (iso: string) => iso.split('-').reverse().join('.');
      const t = today();
      const details: [string, string][] = ([
        ['Inventarnummer', a.inventoryNo ?? ''], ['Kategorie', a.category], ['Hersteller', a.manufacturer], ['Modell / Teilenummer', a.model], ['Seriennummer', a.serial],
        ['Akku-System', a.batterySystem ?? ''], ['Kaufdatum', a.purchaseDate ? d(a.purchaseDate) : ''],
        ['Garantie bis', a.warrantyUntil ? `${d(a.warrantyUntil)}${a.warrantyUntil < t ? ' (abgelaufen)' : ''}` : ''], ['Garantienummer', a.warrantyNo ?? ''], ['Standort', a.location],
      ] as [string, string][]).filter(([, v]) => v.trim());
      return { kind: 'inv', id: a.id, title: a.name, sub: `${a.code}${next?.info.nextDue ? ` · nächste Fälligkeit ${d(next.info.nextDue)} (${next.task.title})` : ''}`, path: `/inventar?id=${encodeURIComponent(a.id)}`, details };
    }
    case 'raum': {
      const r = roomStore.get().find((x) => (p.legacy ? x.name === p.value : x.id === p.value));
      if (!r) return { error: 'Diesen Raum gibt es auf diesem Gerät nicht.' };
      const open = r.tasks.filter((t) => !t.done).sort((a, b) => Number(b.priority === 'dringend') - Number(a.priority === 'dringend'));
      const details: [string, string][] = ([
        ['Zustand', ROOM_STATUS[r.status] ?? ''],
        ['Offene Mängel', open.length === 0 ? 'keine' : `${open.length}${open.some((t) => t.priority === 'dringend') ? ' (dringend dabei)' : ''}`],
        ...open.slice(0, 5).map((t, i): [string, string] => [`Mangel ${i + 1}`, `${t.title}${t.priority === 'dringend' ? ' – dringend' : ''}`]),
        ['Zuletzt angesehen', r.lastCheck ? r.lastCheck.slice(0, 10).split('-').reverse().join('.') : ''],
      ] as [string, string][]).filter(([, v]) => v.trim());
      return { kind: 'raum', id: r.id, title: r.name, sub: [r.area, r.kind].filter(Boolean).join(' · '), path: `/raeume?id=${encodeURIComponent(r.id)}`, details };
    }
    case 'kuehl': {
      const u = coolStore.get().units.find((x) => x.id === p.value);
      if (!u) return { error: 'Dieses Kühlgerät gibt es im Kühlprotokoll auf diesem Gerät nicht (gelöscht oder Daten nicht übertragen).' };
      const last = coolStore.get().entries.filter((e) => e.unitId === u.id && !e.voided).sort((a, b) => b.at.localeCompare(a.at))[0];
      const lim = [u.min !== null ? `ab ${String(u.min).replace('.', ',')} °C` : '', u.max !== null ? `bis ${String(u.max).replace('.', ',')} °C` : ''].filter(Boolean).join(' ');
      const details: [string, string][] = ([['Grenzwerte', lim], ['Letzte Messung', last ? `${String(last.temp).replace('.', ',')} °C am ${last.at.slice(0, 10).split('-').reverse().join('.')} um ${last.at.slice(11)} Uhr` : 'noch keine'], ['Standort', u.location]] as [string, string][]).filter(([, v]) => v.trim());
      return { kind: 'kuehl', id: u.id, title: u.name, sub: 'Kühlprotokoll – Temperatur eintragen', path: `/kuehlprotokoll?geraet=${encodeURIComponent(u.id)}`, details };
    }
    case 'proj': {
      const pr = projectStore.get().find((x) => x.id === p.value);
      return pr ? { kind: 'proj', id: pr.id, title: pr.name, sub: 'Projekt', path: `/projekte?id=${encodeURIComponent(pr.id)}` } : { error: 'Dieses Projekt gibt es auf diesem Gerät nicht.' };
    }
    case 'fach': {
      const hit = findBin(p.value);
      if (!hit) return { error: 'Dieses Fach gibt es auf diesem Gerät nicht (gelöscht oder Daten nicht übertragen). Der Text im QR-Code zeigt den Inhalt vom Druckzeitpunkt.' };
      const { depot, shelf, bin } = hit;
      const items = contentLines(bin);
      const arts = stockStore.get().articles.filter((a) => a.binId === bin.id);
      const details: [string, string][] = ([
        ['Lager', depot.name], ['Regal', shelf.name],
        ...(items.length ? items.map((t, i): [string, string] => [i === 0 ? 'Gehört hinein' : '', t]) : [['Gehört hinein', 'noch nicht festgelegt'] as [string, string]]),
        ...arts.map((a, i): [string, string] => [i === 0 ? 'Artikel hier' : '', `${a.name} – ${String(a.qty).replace('.', ',')} ${a.unit}`]),
        ['Hinweis', bin.note],
      ] as [string, string][]).filter(([, v]) => v.trim());
      return { kind: 'fach', id: bin.id, title: `${shelf.name} · ${binName(bin)}`, sub: depot.name, path: `/inventar?reiter=lager&tab=regale&fach=${encodeURIComponent(bin.id)}`, details };
    }
    case 'platz': {
      const arts = stockStore.get().articles.filter((x) => x.location.trim() === p.value);
      return { kind: 'platz', id: p.value, title: `Lagerplatz ${p.value}`, sub: `${arts.length} Artikel`, path: `/inventar?reiter=lager&platz=${encodeURIComponent(p.value)}` };
    }
  }
}
