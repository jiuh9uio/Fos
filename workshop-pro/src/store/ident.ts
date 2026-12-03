/**
 * Einheitliche, dauerhafte Kennungen für QR-Codes: „FOS:<art>:<interne Kennung>“.
 * Der Code enthält nur die unveränderliche interne Kennung – nicht Name, Bestand oder Ort. Umbenennen bricht kein Etikett.
 * Ältere Etiketten (vor 0.131) trugen „inv:<Gerätenummer>“, „art:<Artikelnummer>“, „raum:<Name>“, „platz:<Ort>“ – sie werden weiter erkannt.
 */
import { today } from '../calc/maintenance';
import { dueList } from '../calc/maintenance';
import { assetStore } from './assets';
import { projectStore } from './projects';
import { roomStore } from './rooms';
import { stockStore } from './stock';

export type IdentKind = 'art' | 'inv' | 'raum' | 'proj' | 'platz';
const KINDS: IdentKind[] = ['art', 'inv', 'raum', 'proj', 'platz'];
/** Adresse, die der QR-Code eines Geräts öffnet – nur, wenn die App über eine Web-Adresse läuft (im Windows-Programm leer). */
export function assetUrl(id: string, appUrl = ''): string {
  const base = appUrl.trim() || (typeof location !== 'undefined' && location.protocol.startsWith('http') ? location.origin + location.pathname : '');
  return base ? `${base.replace(/#.*$/, '').replace(/\/?$/, '/')}#/inventar?id=${id}` : '';
}
export const identOf = (kind: IdentKind, id: string) => `FOS:${kind}:${kind === 'platz' ? encodeURIComponent(id) : id}`;

/** Gescannten Text zerlegen. Scanner liefern manchmal Leerzeichen oder Zeilenumbrüche mit. */
export function parseIdent(raw: string): { kind: IdentKind; value: string; legacy: boolean } | null {
  const s = raw.trim().replace(/[\r\n]+/g, '');
  const m = /^FOS:([a-z]+):(.+)$/i.exec(s);
  if (m && KINDS.includes(m[1].toLowerCase() as IdentKind)) { const kind = m[1].toLowerCase() as IdentKind; return { kind, value: kind === 'platz' ? safeDecode(m[2]) : m[2], legacy: false }; }
  const l = /^(inv|art|raum|platz):(.+)$/.exec(s);
  return l ? { kind: l[1] as IdentKind, value: l[2], legacy: true } : null;
}
const safeDecode = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };

export interface ScanHit { kind: IdentKind; id: string; title: string; sub: string; path: string; /** Eckdaten zum Anzeigen (Bezeichnung, Wert) */ details?: [string, string][]; /** Lagerartikel: aktueller Bestand */ qty?: number; unit?: string }
/** Code einem Datensatz zuordnen – offline, nur aus den lokalen Daten. */
export function resolveScan(raw: string): ScanHit | { error: string } {
  const p = parseIdent(raw);
  const plain = raw.trim();
  // ältere Geräteetiketten aus der Web-Version: Adresse mit „#/inventar?id=…“
  const web = /#\/inventar\?id=([^&\s]+)/.exec(plain);
  if (!p && web) return resolveScan(identOf('inv', decodeURIComponent(web[1])));
  if (!p) {
    // kein FacilityOS-Code: vielleicht eine Artikelnummer (z. B. Strichcode auf dem Lageretikett)
    const a = stockStore.get().articles.find((x) => x.number && x.number === plain);
    if (a) return { kind: 'art', id: a.id, title: a.name, sub: `${a.number}${a.location ? ` · ${a.location}` : ''}`, path: `/lager?artikel=${encodeURIComponent(a.id)}`, qty: a.qty, unit: a.unit };
    return { error: `„${plain.slice(0, 60)}“ ist kein FacilityOS-Code und keine bekannte Artikelnummer.` };
  }
  switch (p.kind) {
    case 'art': {
      const a = stockStore.get().articles.find((x) => (p.legacy ? x.number === p.value : x.id === p.value));
      return a ? { kind: 'art', id: a.id, title: a.name, sub: `${a.number}${a.location ? ` · ${a.location}` : ''}`, path: `/lager?artikel=${encodeURIComponent(a.id)}`, qty: a.qty, unit: a.unit } : { error: 'Diesen Lagerartikel gibt es auf diesem Gerät nicht (gelöscht oder Daten nicht übertragen).' };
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
      return r ? { kind: 'raum', id: r.id, title: r.name, sub: [r.area, r.kind].filter(Boolean).join(' · '), path: `/raeume?id=${encodeURIComponent(r.id)}` } : { error: 'Diesen Raum gibt es auf diesem Gerät nicht.' };
    }
    case 'proj': {
      const pr = projectStore.get().find((x) => x.id === p.value);
      return pr ? { kind: 'proj', id: pr.id, title: pr.name, sub: 'Projekt', path: `/projekte?id=${encodeURIComponent(pr.id)}` } : { error: 'Dieses Projekt gibt es auf diesem Gerät nicht.' };
    }
    case 'platz': {
      const arts = stockStore.get().articles.filter((x) => x.location.trim() === p.value);
      return { kind: 'platz', id: p.value, title: `Lagerplatz ${p.value}`, sub: `${arts.length} Artikel`, path: `/lager?platz=${encodeURIComponent(p.value)}` };
    }
  }
}
