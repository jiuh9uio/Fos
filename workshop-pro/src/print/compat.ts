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
import { bonWidth, isBon } from './escpos';
import { PT_MODELS, PT_TAPES, ptPlan, ptTape, tapesFor } from './ptouch';

export type Fit = 'passt' | 'material' | 'nein';
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const mm = (v: number) => String(v).replace('.', ',');

/** Was wird zum Drucken gebraucht – unabhängig vom Gerät. */
export function needText(doc: LabelDoc): string {
  if (doc.tube) {
    const t = PT_TAPES.find((x) => x.kind === 'hse' && near(x.mm, doc.h));
    return `Schrumpfschlauch Brother HSe ${mm(t?.mm ?? doc.h)} mm, 2:1${t ? ` (z. B. ${t.example})` : ''}`;
  }
  if (doc.continuous) {
    const t = PT_TAPES.find((x) => x.kind === 'tze' && near(x.mm, doc.h));
    return t ? `TZe-Band ${t.name} (z. B. ${t.example}) oder Endlosrolle ${mm(doc.h)} mm` : `Endlosrolle ${mm(doc.h)} mm`;
  }
  return `Etikett ${mm(doc.w)} × ${mm(doc.h)} mm`;
}

/** Passt die Vorlage zum Drucker mit seinem eingelegten Material? */
export function fitFor(doc: LabelDoc, p: PrinterProfile): { fit: Fit; why: string } {
  if (p.adapter === 'pdf') return { fit: 'passt', why: 'PDF in Originalgröße' };
  if (p.adapter === 'png') return { fit: 'passt', why: 'Bild in Originalgröße für die Hersteller-App' };
  if (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial') {
    if (!doc.continuous) return { fit: 'nein', why: 'Das Gerät druckt nur auf Band, nicht auf gestanzte Etiketten.' };
    const model = PT_MODELS.includes(p.model as never) ? p.model : PT_MODELS[0], tapes = tapesFor(model);
    const need = tapes.find((t) => !('error' in ptPlan(doc, t)));
    if (!need) return { fit: 'nein', why: doc.tube ? `Schrumpfschlauch ist für den ${model} nicht freigegeben.` : `Keine Bandbreite des ${model} passt (${tapes.filter((t) => t.kind === 'tze').map((t) => t.name).join(', ')}).` };
    const cur = ptTape(p.ptTape), curOk = cur && tapes.includes(cur) ? cur : undefined;
    const label = (t: { kind: string; name: string }) => (t.kind === 'hse' ? t.name : `Band ${t.name}`);
    return curOk && !('error' in ptPlan(doc, curOk)) ? { fit: 'passt', why: `${label(curOk)} eingelegt` } : { fit: 'material', why: `Braucht ${label(need)} (eingelegt: ${cur ? label(cur) : '–'})` };
  }
  if (doc.tube) return { fit: 'nein', why: 'Schrumpfschlauch druckt nur der Brother P-touch (PT-E560BT).' };
  if (p.adapter === 'brother-tcp' || p.adapter === 'brother-win') {
    const model = qlModel(p.model), cur = qlLabel(p.qlLabel);
    if (!model) return { fit: 'nein', why: 'Modell fehlt im Profil.' };
    if (cur && !('error' in qlPlan(doc, cur, model))) return { fit: 'passt', why: `Rolle ${cur.name} eingelegt` };
    const alt = labelsFor(model).find((l) => !('error' in qlPlan(doc, l, model)));
    return alt ? { fit: 'material', why: `Braucht Rolle ${alt.name}` } : { fit: 'nein', why: 'Keine QL-Rolle passt.' };
  }
  if (isBon(p)) {
    const w = bonWidth(p);
    if (!w) return { fit: 'nein', why: 'Papierbreite fehlt im Profil.' };
    return doc.w <= w.mm + 0.5 ? { fit: 'passt', why: `Bonpapier ${w.paper} mm eingelegt` } : { fit: 'nein', why: `Zu breit für das Bonpapier: ${mm(doc.w)} mm, bedruckbar sind ${mm(w.mm)} mm.` };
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
    if (p.adapter === 'pdf' || p.adapter === 'png') { out[p.id] = 'ja'; continue; }
    if (['windows', 'zpl-win', 'tspl-win', 'brother-win', 'ptouch-win', 'escpos-win'].includes(p.adapter)) {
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

/** Echte Drucker (ohne „als PDF/Bild speichern“). */
export const realPrinters = (profiles: PrinterProfile[]) => profiles.filter((p) => p.adapter !== 'pdf' && p.adapter !== 'png');
/**
 * Kann irgendein eingerichteter Drucker dieses Format überhaupt drucken (notfalls mit anderem Band / anderer Rolle)?
 * Ohne eingerichteten Drucker gilt alles als druckbar – dann gibt es nichts, wonach man aussortieren könnte.
 */
export function canPrint(doc: LabelDoc, profiles: PrinterProfile[]): boolean {
  const real = realPrinters(profiles);
  return real.length === 0 || real.some((p) => fitFor(doc, p).fit !== 'nein');
}
