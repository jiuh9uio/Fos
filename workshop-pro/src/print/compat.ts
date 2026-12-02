/**
 * Passt eine Vorlage zu einem Drucker? Und welches Band bzw. Etikett braucht sie?
 *
 * Brother P-touch: nur Band-Vorlagen (Endlos), eine Seite = Bandbreite (TZe). Brother QL: Rollen aus der QL-Tabelle.
 * Alle anderen (MakeID, Windows-Treiber, Zebra, TSC): das im Druckerprofil eingetragene Material – Hersteller-Angaben
 * zu allen möglichen Rollen liegen nicht verlässlich vor, darum zählt, was eingelegt ist.
 */
import type { LabelDoc } from './model';
import { labelsFor, qlLabel, qlModel, qlPlan } from './brotherQl';
import type { PrinterProfile } from './printers';
import { PT_TAPES, ptPlan, ptTape } from './ptouch';

export type Fit = 'passt' | 'material' | 'nein';
/** Beispiel-Bänder (TZe, schwarz auf weiß, laminiert) */
const TZE_EXAMPLE: Record<number, string> = { 6: 'TZe-211', 9: 'TZe-221', 12: 'TZe-231', 18: 'TZe-241', 24: 'TZe-251' };
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const mm = (v: number) => String(v).replace('.', ',');

/** Was wird zum Drucken gebraucht – unabhängig vom Gerät. */
export function needText(doc: LabelDoc): string {
  if (doc.continuous) {
    const t = PT_TAPES.find((x) => near(x.mm, doc.h));
    return t ? `TZe-Band ${t.name}${TZE_EXAMPLE[t.mm] ? ` (z. B. ${TZE_EXAMPLE[t.mm]})` : ''} oder Endlosrolle ${mm(doc.h)} mm` : `Endlosrolle ${mm(doc.h)} mm`;
  }
  return `Etikett ${mm(doc.w)} × ${mm(doc.h)} mm`;
}

/** Passt die Vorlage zum Drucker mit seinem eingelegten Material? */
export function fitFor(doc: LabelDoc, p: PrinterProfile): { fit: Fit; why: string } {
  if (p.adapter === 'pdf') return { fit: 'passt', why: 'PDF in Originalgröße' };
  if (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial') {
    if (!doc.continuous) return { fit: 'nein', why: 'Das Gerät druckt nur auf Band, nicht auf gestanzte Etiketten.' };
    const need = PT_TAPES.find((t) => !('error' in ptPlan(doc, t)));
    if (!need) return { fit: 'nein', why: 'Keine TZe-Bandbreite passt (3,5 bis 24 mm).' };
    const cur = ptTape(p.ptTape);
    return cur && !('error' in ptPlan(doc, cur)) ? { fit: 'passt', why: `Band ${cur.name} eingelegt` } : { fit: 'material', why: `Braucht Band ${need.name} (eingelegt: ${cur?.name ?? '–'})` };
  }
  if (p.adapter === 'brother-tcp' || p.adapter === 'brother-win') {
    const model = qlModel(p.model), cur = qlLabel(p.qlLabel);
    if (!model) return { fit: 'nein', why: 'Modell fehlt im Profil.' };
    if (cur && !('error' in qlPlan(doc, cur, model))) return { fit: 'passt', why: `Rolle ${cur.name} eingelegt` };
    const alt = labelsFor(model).find((l) => !('error' in qlPlan(doc, l, model)));
    return alt ? { fit: 'material', why: `Braucht Rolle ${alt.name}` } : { fit: 'nein', why: 'Keine QL-Rolle passt.' };
  }
  // MakeID, Windows-Treiber, Zebra, TSC: eingelegtes Material laut Profil
  const m = p.media;
  const ok = m.continuous ? near(doc.h, m.w) || near(doc.w, m.w) : (near(doc.w, m.w) && near(doc.h, m.h)) || (near(doc.w, m.h) && near(doc.h, m.w));
  if (ok) return { fit: 'passt', why: m.continuous ? `Endlosrolle ${mm(m.w)} mm eingelegt` : `Etiketten ${mm(m.w)} × ${mm(m.h)} mm eingelegt` };
  return { fit: 'material', why: `Braucht ${needText(doc)} (eingelegt laut Profil: ${m.continuous ? `Endlos ${mm(m.w)} mm` : `${mm(m.w)} × ${mm(m.h)} mm`})` };
}

export type Online = 'ja' | 'nein' | 'unbekannt';
/** Druckbar = passendes Material und Drucker nicht nachweislich getrennt. */
export const printable = (fit: Fit, online: Online) => fit === 'passt' && online !== 'nein';

interface WinPrinter { name: string; status?: number | null }
interface Api { ask?: (o: { host: string; port: number; what: string }) => Promise<{ state: string }>; makeid?: (o: { what: 'list' }) => Promise<{ state: string; printers?: { printer: string }[] }> }
/** Windows meldet „offline“ (0x80) bzw. „nicht verfügbar“ (0x1000) im Status-Bitfeld. */
const WIN_OFFLINE = 0x80 | 0x1000;
/** Erreichbarkeit aller Drucker prüfen – ohne etwas zu drucken. */
export async function checkOnline(profiles: PrinterProfile[], win: WinPrinter[] | null, api: Api | undefined): Promise<Record<string, Online>> {
  const out: Record<string, Online> = {};
  let makeidList: string[] | null = null;
  for (const p of profiles) {
    if (p.adapter === 'pdf') { out[p.id] = 'ja'; continue; }
    if (['windows', 'zpl-win', 'tspl-win', 'brother-win', 'ptouch-win'].includes(p.adapter)) {
      if (!win) { out[p.id] = 'unbekannt'; continue; }
      const w = win.find((x) => x.name === p.deviceName);
      out[p.id] = !w || (typeof w.status === 'number' && (w.status & WIN_OFFLINE)) ? 'nein' : 'ja';
      continue;
    }
    if (p.adapter === 'makeid') {
      if (!api?.makeid) { out[p.id] = 'unbekannt'; continue; }
      if (makeidList === null) { const r = await api.makeid({ what: 'list' }).catch(() => ({ state: 'fehler', printers: [] })); makeidList = r.state === 'ok' ? (r.printers ?? []).map((x) => x.printer) : []; }
      out[p.id] = makeidList.includes(p.deviceName) ? 'ja' : 'nein';
      continue;
    }
    if (['zpl-tcp', 'tspl-tcp', 'brother-tcp'].includes(p.adapter)) {
      if (!api?.ask) { out[p.id] = 'unbekannt'; continue; }
      const what = p.adapter === 'zpl-tcp' ? 'zpl-status' : p.adapter === 'brother-tcp' ? 'brother-status' : 'tspl-id';
      const r = await api.ask({ host: p.host, port: p.port, what }).catch(() => ({ state: 'nicht-verbunden' }));
      out[p.id] = r.state === 'nicht-verbunden' ? 'nein' : 'ja';
      continue;
    }
    out[p.id] = 'unbekannt'; // Bluetooth/COM: nur beim Druck prüfbar
  }
  return out;
}
