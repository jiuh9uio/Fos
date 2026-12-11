/**
 * Druckaufträge: Warteschlange, Ausführung genau einmal, Historie, Wiederholungsdruck.
 * Status trennt bewusst: „an den Drucker übergeben“ (Daten sind raus) von „vom Drucker bestätigt“ (Drucker meldet: verarbeitet).
 * Bricht die Verbindung während des Sendens ab, ist der Auftrag „unklar“ – er wird NICHT von selbst wiederholt.
 */
import { fromLatin1, parseQlStatus, qlFit, qlJob, qlLabel, qlModel, qlPlan, sameMedia, toBase64, type Bits } from './brotherQl';
import { isTubeMedia, parsePtStatus, ptJob, ptLines, ptPlan, ptRotate, ptStatusRequest, ptTape, type Bits as PtBits } from './ptouch';
import { dotsPerMm, pngWithDpi, rasterBits, rasterPng, type BitRaster, type Raster } from './raster';
import { bonCenter, bonJob, bonWidth } from './escpos';
import { uid } from '../core/num';
import { createStore, useStore } from '../store/storage';
import { jobUsage, recordUsage } from './consumables';
import type { LabelDoc } from './model';
import { adapterOf, langOf, printerStore, type PrinterProfile } from './printers';
import { labelsHtml } from './renderSvg';
import { toTspl, tsplNotes } from './tspl';
import { parseHostStatus, toZpl, zplNotes } from './zpl';

export type JobStatus = 'wartend' | 'laeuft' | 'uebergeben' | 'bestaetigt' | 'gespeichert' | 'gestoert' | 'unklar' | 'fehler' | 'abgebrochen';
export const STATUS_LABEL: Record<JobStatus, string> = { wartend: 'wartet', laeuft: 'wird gesendet', uebergeben: 'an den Drucker übergeben', bestaetigt: 'vom Drucker bestätigt', gespeichert: 'als Datei gespeichert', gestoert: 'übergeben – Drucker meldet Störung', unklar: 'unklar – bitte am Drucker prüfen', fehler: 'nicht gedruckt', abgebrochen: 'abgebrochen' };
export interface PrintJob { id: string; title: string; profileId: string; printerName: string; docs: LabelDoc[]; copies: number; status: JobStatus; message: string; notes: string[]; created: string; finished: string }
export const jobStore = createStore<PrintJob[]>('wp.printjobs', [], (raw) => (Array.isArray(raw) ? (raw as PrintJob[]).filter((j) => j && typeof j.id === 'string' && Array.isArray(j.docs))
  // Programm wurde während eines Auftrags beendet: Ausgang unbekannt, nie automatisch neu senden
  .map((j) => (j.status === 'laeuft' ? { ...j, status: 'unklar' as const, message: 'Das Programm wurde während des Druckens beendet – am Drucker prüfen, ob das Etikett kam.' } : j.status === 'wartend' ? { ...j, status: 'abgebrochen' as const, message: 'Nicht mehr gestartet (Programm wurde beendet).' } : j)) : []));
export const useJobs = () => useStore(jobStore);
const patch = (id: string, p: Partial<PrintJob>) => jobStore.set((l) => l.map((j) => (j.id === id ? { ...j, ...p } : j)));

interface Res { state: string; error?: string; reply?: string; path?: string }
export interface PrintApi {
  html: (o: { html: string; deviceName: string; widthMm: number; heightMm: number; copies: number }) => Promise<Res>;
  htmlPdf: (o: { html: string; widthMm: number; heightMm: number; fileName: string }) => Promise<Res>;
  rawTcp: (o: { jobId: string; host: string; port: number; data: string; ask?: string; b64?: boolean; listenMs?: number }) => Promise<Res>;
  rawWin: (o: { deviceName: string; data: string; b64?: boolean }) => Promise<Res>;
  /** Hilfsprozess für den Windows-Rohdruck vorab starten (erst ab der EXE 0.177.0 vorhanden) */ rawWarm?: () => Promise<boolean>;
  cancel: (id: string) => Promise<boolean>;
  makeid?: (o: { what: 'list' | 'print' | 'preview'; jobId?: string; printer?: string; hasDrive?: string; copies?: number; labels?: { w: number; h: number; png: string }[] }) => Promise<Res & { printers?: { printer: string; dots: number; hasDrive: string; usbId: string }[]; image?: string; done?: number; total?: number }>;
  makeidSetup?: (what: 'info' | 'run' | 'runtime' | 'start') => Promise<{ bundled?: boolean; version?: string; windows?: boolean; runtimeOk?: boolean; runtimeBundled?: boolean; installed?: boolean; started?: boolean; restart?: boolean; error?: string }>;
  scan?: () => Promise<string[]>; ask?: (o: { host: string; port: number; what: string }) => Promise<Res>;
  page?: (o: object) => Promise<Res>; pagePdf?: (o: object) => Promise<Res>;
}
export const printApi = (): PrintApi | undefined => (window as unknown as { workshopDesktop?: { print?: PrintApi } }).workshopDesktop?.print;
/** Rohdaten über einen seriellen Anschluss (klassisches Bluetooth als COM). Wird von der Oberfläche gesetzt, weil es den Browser braucht. */
export type SerialSend = (portName: string, baud: number, data: string) => Promise<Res>;
/** Binärdaten senden und danach optional Antwort lesen (Bluetooth als COM). */
export type SerialExchange = (portName: string, baud: number, data: Uint8Array, readLen?: number, timeoutMs?: number) => Promise<Res & { bytes?: Uint8Array }>;
let serialExchange: SerialExchange | null = null;
export const setSerialExchange = (f: SerialExchange | null) => { serialExchange = f; };
let serialSend: SerialSend | null = null;
export const setSerialSend = (f: SerialSend | null) => { serialSend = f; };

let raster: Raster = rasterPng;
/** Datei speichern (Download); austauschbar für Tests. */
let fileSaver = async (name: string, dataUrl: string) => { const a = document.createElement('a'); a.href = dataUrl; a.download = name; a.click(); };
export const setFileSaver = (f: typeof fileSaver | null) => { fileSaver = f ?? (async (name, dataUrl) => { const a = document.createElement('a'); a.href = dataUrl; a.download = name; a.click(); }); };
/** Bilderzeugung austauschen (Tests laufen ohne echten Browser). */
export const setRaster = (f: Raster | null) => { raster = f ?? rasterPng; };
/** Etiketten als Bilder für den MakeID-Dienst (Größe in Druckpunkten). */
export async function makeidLabels(docs: LabelDoc[], p: PrinterProfile): Promise<{ w: number; h: number; png: string }[]> {
  const dots = dotsPerMm(p.dpi), out = [];
  for (const d of docs) out.push({ w: Math.round(d.w * dots), h: Math.round(d.h * dots), png: await raster(d, dots) });
  return out;
}

let bitRaster: BitRaster = rasterBits;
export const setBitRaster = (f: BitRaster | null) => { bitRaster = f ?? rasterBits; };
export const hasDotPreview = (adapter: string | undefined) => !!adapter && (/^(brother|ptouch|escpos)-/.test(adapter) || adapter === 'makeid' || adapter === 'png');
/**
 * Druckpunkt-Vorschau: dasselbe Schwarz-Weiß-Bild in derselben Punktgröße, die der Druckweg erzeugt (vor Drehen/Ausrichten).
 * Nur für Wege, die ein fertiges Bild senden. Bei ZPL/TSPL/Windows rechnet der Drucker bzw. Treiber selbst → null.
 */
export async function printBits(d: LabelDoc, p: PrinterProfile): Promise<{ w: number; h: number; px: Uint8Array } | { error: string } | null> {
  let w: number, h: number;
  if (p.adapter === 'brother-tcp' || p.adapter === 'brother-win') {
    const model = qlModel(p.model), label = qlLabel(p.qlLabel);
    if (!model || !label) return { error: 'Im Druckerprofil fehlen Brother-Modell oder Rolle.' };
    const plan = qlPlan(d, label, model); if ('error' in plan) return plan;
    w = plan.drawW; h = plan.drawH;
  } else if (p.adapter === 'ptouch-win' || p.adapter === 'ptouch-serial') {
    const tape = ptTape(p.ptTape); if (!tape) return { error: 'Im Druckerprofil fehlt die Bandbreite.' };
    const plan = ptPlan(d, tape); if ('error' in plan) return plan;
    w = plan.drawW; h = plan.drawH;
  } else if (p.adapter.startsWith('escpos')) {
    const width = bonWidth(p); if (!width) return { error: 'Im Druckerprofil fehlen Papierbreite und Auflösung.' };
    const per = dotsPerMm(width.dpi);
    w = Math.min(Math.round(d.w * per), width.dots); h = Math.round(d.h * per);
  } else if (p.adapter === 'makeid' || p.adapter === 'png') {
    const per = dotsPerMm(p.dpi); w = Math.round(d.w * per); h = Math.round(d.h * per);
  } else return null;
  if (!(w > 0 && h > 0) || w * h > 12_000_000) return { error: 'Für die Vorschau zu groß.' };
  return { w, h, px: await bitRaster(d, w, h) };
}

/** Brother QL: Druckdaten eines Auftrags (oder eine verständliche Absage, wenn Vorlage und Rolle nicht zusammenpassen). */
export async function brotherData(docs: LabelDoc[], p: PrinterProfile, copies: number): Promise<{ error: string } | { data: Uint8Array; pages: number }> {
  const model = qlModel(p.model), label = qlLabel(p.qlLabel);
  if (!model || !label) return { error: 'Im Druckerprofil fehlen Brother-Modell oder Rolle.' };
  const pages: Bits[] = [];
  for (const d of docs) {
    const plan = qlPlan(d, label, model);
    if ('error' in plan) return plan;
    pages.push(qlFit({ w: plan.drawW, h: plan.drawH, px: await bitRaster(d, plan.drawW, plan.drawH) }, plan));
  }
  return { data: qlJob(pages, label, model, { redTape: p.redTape, copies }), pages: pages.length * copies };
}

/** Brother P-touch: Druckdaten (oder eine verständliche Absage, wenn Vorlage und Band nicht zusammenpassen). */
export async function ptouchData(docs: LabelDoc[], p: PrinterProfile, copies: number): Promise<{ error: string } | { data: Uint8Array; labels: number }> {
  const tape = ptTape(p.ptTape);
  if (!tape) return { error: 'Im Druckerprofil fehlt die Bandbreite.' };
  const labels: Uint8Array[][] = [];
  for (const d of docs) {
    const plan = ptPlan(d, tape);
    if ('error' in plan) return plan;
    let img: PtBits = { w: plan.drawW, h: plan.drawH, px: await bitRaster(d, plan.drawW, plan.drawH) };
    if (plan.rotate) img = ptRotate(img);
    const lines = ptLines(img, tape);
    for (let c = 0; c < Math.max(1, Math.min(99, Math.round(copies))); c++) labels.push(lines);
  }
  return { data: ptJob(labels, tape), labels: labels.length };
}

/** Epson-Bondrucker: Druckdaten (oder eine verständliche Absage, wenn der Zettel zu breit ist). Kopien werden als eigene Zettel gesendet. */
export async function bonData(docs: LabelDoc[], p: PrinterProfile, copies: number): Promise<{ error: string } | { data: Uint8Array; pages: number }> {
  const width = bonWidth(p);
  if (!width) return { error: 'Im Druckerprofil fehlen Papierbreite und Auflösung.' };
  const pages: Bits[] = [], per = dotsPerMm(width.dpi), n = Math.max(1, Math.min(20, Math.round(copies)));
  for (const d of docs) {
    const w = Math.round(d.w * per), h = Math.round(d.h * per);
    if (w > width.dots + 4) return { error: `Der Zettel ist ${d.w} mm breit, der Drucker bedruckt höchstens ${String(width.mm).replace('.', ',')} mm.` };
    const fit = Math.min(w, width.dots), img = bonCenter({ w: fit, h, px: await bitRaster(d, fit, h) }, width.dots);
    if ('error' in img) return img;
    for (let c = 0; c < n; c++) pages.push(img);
  }
  return { data: bonJob(pages, { cut: p.bonCut !== false }), pages: pages.length };
}

/** Druckdaten eines Auftrags für einen Rohdaten-Drucker. Kopien zählt der Drucker selbst – es wird nichts mehrfach gesendet. */
export function rawData(docs: LabelDoc[], p: PrinterProfile, copies: number): string {
  return langOf(p.adapter) === 'zpl' ? docs.map((d) => toZpl(d, p.dpi, copies)).join('\n') : docs.map((d) => toTspl(d, p.dpi, copies, p.media.gap)).join('');
}
export function jobNotes(docs: LabelDoc[], p: PrinterProfile): string[] {
  const lang = langOf(p.adapter), out = new Set<string>();
  for (const d of docs) for (const n of lang === 'zpl' ? zplNotes(d) : lang === 'tspl' ? tsplNotes(d) : []) out.add(n);
  const d = docs[0];
  if (d && !p.adapter.startsWith('brother') && !p.adapter.startsWith('ptouch') && !p.adapter.startsWith('escpos') && (Math.abs(d.w - p.media.w) > 0.5 || (!d.continuous && Math.abs(d.h - p.media.h) > 0.5))) out.add(`Die Vorlage ist ${d.w} × ${d.h} mm, im Drucker liegt laut Profil ${p.media.w} × ${p.media.h} mm.`);
  return [...out];
}

/** Bilddateien für die Hersteller-App (geht auch ohne Windows-Programm). */
async function savePngs(job: PrintJob, p: PrinterProfile): Promise<{ status: JobStatus; message: string }> {
  const n = job.docs.length, base = (job.title || 'Etikett').replace(/[\\/:*?"<>|]+/g, '-');
  try { for (let i = 0; i < n; i++) await fileSaver(`${base}${n > 1 ? `-${String(i + 1).padStart(2, '0')}` : ''}.png`, pngWithDpi(await raster(job.docs[i], dotsPerMm(p.dpi)), p.dpi)); }
  catch (e) { return { status: 'fehler', message: `Das Bild ließ sich nicht erzeugen (${e instanceof Error ? e.message : e}).` }; }
  return { status: 'gespeichert', message: `${n === 1 ? 'Ein Bild' : `${n} Bilder`} (${p.dpi} dpi, Originalgröße) im Download-Ordner gespeichert. In der Hersteller-App öffnen und dort drucken${job.copies > 1 ? ` – Kopienzahl (${job.copies}) dort einstellen` : ''}.` };
}

/** Einen Auftrag ausführen – genau ein Sendeversuch. */
export async function execute(job: PrintJob, p: PrinterProfile, api: PrintApi | undefined): Promise<{ status: JobStatus; message: string }> {
  if (!job.docs.length) return { status: 'fehler', message: 'Der Auftrag enthält keine Etiketten.' };
  const d = job.docs[0];
  if (p.adapter === 'png') return savePngs(job, p);
  if (!api) return { status: 'fehler', message: 'Drucken geht nur im Windows-Programm von FacilityOS.' };
  const fail = (r: Res): { status: JobStatus; message: string } => (r.state === 'nicht-verbunden' ? { status: 'fehler', message: `${r.error ?? 'Drucker nicht erreichbar.'} Es wurde nichts gesendet.` } : r.state === 'unklar' ? { status: 'unklar', message: `${r.error ?? 'Verbindung abgebrochen.'} Der Drucker kann einen Teil erhalten haben – erst am Drucker nachsehen, dann bei Bedarf „Erneut drucken“.` } : r.state === 'abgebrochen' ? { status: 'abgebrochen', message: 'Abgebrochen.' } : { status: 'fehler', message: r.error ?? 'Unbekannter Fehler.' });
  switch (p.adapter) {
    case 'windows': { const r = await api.html({ html: labelsHtml(job.docs), deviceName: p.deviceName, widthMm: d.w, heightMm: d.h, copies: job.copies }); return r.state === 'uebergeben' ? { status: 'uebergeben', message: 'An Windows übergeben. Windows meldet nicht zurück, ob das Etikett wirklich herauskam.' } : fail(r); }
    case 'pdf': { const r = await api.htmlPdf({ html: labelsHtml(job.docs.flatMap((x) => Array.from({ length: job.copies }, () => x))), widthMm: d.w, heightMm: d.h, fileName: `${job.title || 'Etikett'}.pdf` }); return r.state === 'gespeichert' ? { status: 'gespeichert', message: r.path ?? '' } : fail(r); }
    case 'zpl-tcp': case 'tspl-tcp': {
      const zpl = p.adapter === 'zpl-tcp';
      const r = await api.rawTcp({ jobId: job.id, host: p.host, port: p.port, data: rawData(job.docs, p, job.copies), ask: zpl ? 'zpl-status' : undefined });
      if (r.state !== 'gesendet') return fail(r);
      const st = zpl && r.reply ? parseHostStatus(r.reply) : null;
      if (!st) return { status: 'uebergeben', message: zpl ? 'Daten übergeben. Der Drucker hat keinen Status zurückgemeldet.' : 'Daten übergeben. TSPL-Drucker bestätigen den Druck über diese Verbindung nicht.' };
      const bad = [st.paperOut && 'Etiketten fehlen', st.ribbonOut && 'Farbband fehlt', st.headOpen && 'Druckkopf offen', st.paused && 'Drucker pausiert'].filter(Boolean);
      if (bad.length) return { status: 'gestoert', message: `Daten übergeben, aber der Drucker meldet: ${bad.join(', ')}. Störung beheben – der Auftrag liegt im Drucker und wird danach meist von selbst gedruckt. Nicht erneut senden, bevor das geprüft ist.` };
      return st.formatsInBuffer === 0 ? { status: 'bestaetigt', message: 'Der Drucker meldet: Auftrag verarbeitet, keine Störung.' } : { status: 'uebergeben', message: `Daten übergeben; der Drucker arbeitet noch (${st.formatsInBuffer} Etikett(e) im Speicher).` };
    }
    case 'makeid': {
      if (!api.makeid) return { status: 'fehler', message: 'Diese Programmversion kann den MakeID-Dienst noch nicht ansprechen.' };
      let labels;
      try { labels = await makeidLabels(job.docs, p); } catch (e) { return { status: 'fehler', message: `Das Etikett ließ sich nicht als Bild erzeugen (${e instanceof Error ? e.message : e}). Es wurde nichts gesendet.` }; }
      const r = await api.makeid({ what: 'print', jobId: job.id, printer: p.deviceName, hasDrive: p.hasDrive, copies: job.copies, labels });
      if (r.state === 'uebergeben') return { status: 'uebergeben', message: 'Vom MakeID-Druckdienst angenommen. Ob das Etikett herauskam, meldet der Dienst nicht.' };
      if (r.state === 'teilweise') return { status: 'gestoert', message: `${r.done ?? 0} von ${r.total ?? job.docs.length} Etiketten hat der MakeID-Dienst angenommen, dann: ${r.error ?? 'Fehler'}. Nur den Rest neu drucken.` };
      if (r.state === 'abgebrochen') return { status: 'abgebrochen', message: r.done ? `Abgebrochen – ${r.done} Etikett(e) waren schon übergeben.` : 'Abgebrochen, bevor etwas gesendet wurde.' };
      return fail(r);
    }
    case 'brother-tcp': case 'brother-win': {
      const model = qlModel(p.model), label = qlLabel(p.qlLabel);
      if (!model || !label) return { status: 'fehler', message: 'Im Druckerprofil fehlen Brother-Modell oder Rolle. Es wurde nichts gesendet.' };
      let built;
      try { built = await brotherData(job.docs, p, job.copies); } catch (e) { return { status: 'fehler', message: `Das Etikett ließ sich nicht als Bild erzeugen (${e instanceof Error ? e.message : e}). Es wurde nichts gesendet.` }; }
      if ('error' in built) return { status: 'fehler', message: `${built.error} Es wurde nichts gesendet.` };
      if (p.adapter === 'brother-win') { const r = await api.rawWin({ deviceName: p.deviceName, data: toBase64(built.data), b64: true }); return r.state === 'uebergeben' ? { status: 'uebergeben', message: 'An Windows übergeben (Rohdaten). Über USB meldet der Drucker hier nichts zurück – auch nicht, ob die Rolle passt.' } : fail(r); }
      // Netzwerk: erst fragen, was eingelegt ist – bei falscher Rolle oder Störung gar nicht erst senden
      let note = '';
      if (api.ask) {
        const q = await api.ask({ host: p.host, port: p.port, what: 'brother-status' });
        if (q.state === 'nicht-verbunden') return fail(q);
        const st = parseQlStatus(fromLatin1(q.reply ?? ''))[0];
        if (!st) note = ' Der Drucker hat vorab keinen Status gemeldet; die Rolle wurde nicht geprüft.';
        else if (st.errors.length) return { status: 'fehler', message: `Der Drucker meldet: ${st.errors.join(', ')}. Es wurde nichts gesendet.` };
        else if (st.media === 'keine') return { status: 'fehler', message: 'Im Drucker liegt keine Rolle. Es wurde nichts gesendet.' };
        else if (!sameMedia(st, label)) return { status: 'fehler', message: `Im Drucker liegt eine andere Rolle (${st.mediaW} mm${st.media === 'gestanzt' ? ` × ${st.mediaLen} mm` : ' endlos'}) als im Profil gewählt (${label.name}). Es wurde nichts gesendet – Rolle wechseln oder im Druckerprofil „Rolle vom Drucker lesen“.` };
      }
      const r = await api.rawTcp({ jobId: job.id, host: p.host, port: p.port, data: toBase64(built.data), b64: true, listenMs: Math.min(20000, 2500 + 1500 * built.pages) });
      if (r.state !== 'gesendet') return fail(r);
      const after = parseQlStatus(fromLatin1(r.reply ?? ''));
      const bad = after.find((x) => x.type === 2 || x.errors.length);
      if (bad) return { status: 'gestoert', message: `Daten übergeben, aber der Drucker meldet: ${bad.errors.join(', ') || 'Fehler'}. Am Drucker nachsehen, bevor erneut gedruckt wird.` };
      const doneCount = after.filter((x) => x.type === 1).length;
      return doneCount > 0 ? { status: 'bestaetigt', message: `Der Drucker meldet: ${doneCount >= built.pages ? 'Druck abgeschlossen' : `${doneCount} von ${built.pages} Etiketten gedruckt, der Rest läuft noch`}.` } : { status: 'uebergeben', message: `Daten übergeben. Der Drucker hat im Wartefenster keinen Abschluss gemeldet.${note}` };
    }
    case 'ptouch-win': case 'ptouch-serial': {
      const tape = ptTape(p.ptTape);
      if (!tape) return { status: 'fehler', message: 'Im Druckerprofil fehlt die Bandbreite. Es wurde nichts gesendet.' };
      let built;
      try { built = await ptouchData(job.docs, p, job.copies); } catch (e) { return { status: 'fehler', message: `Das Etikett ließ sich nicht als Bild erzeugen (${e instanceof Error ? e.message : e}). Es wurde nichts gesendet.` }; }
      if ('error' in built) return { status: 'fehler', message: `${built.error} Es wurde nichts gesendet.` };
      if (p.adapter === 'ptouch-win') { const r = await api.rawWin({ deviceName: p.deviceName, data: toBase64(built.data), b64: true }); return r.state === 'uebergeben' ? { status: 'uebergeben', message: 'An Windows übergeben (Rohdaten). Über USB meldet das Gerät nichts zurück – auch nicht, ob das Band passt.' } : fail(r); }
      if (!serialExchange) return { status: 'fehler', message: 'Der serielle Anschluss ist hier nicht verfügbar.' };
      // Bluetooth: erst fragen, was eingelegt ist – bei falschem Band oder Störung nicht senden
      const q = await serialExchange(p.serial, p.baud, ptStatusRequest(), 32, 3000);
      if (q.state === 'nicht-verbunden') return fail(q);
      const st = q.bytes ? parsePtStatus(q.bytes) : null;
      let note = '';
      if (!st) note = ' Das Gerät hat vorab keinen Status gemeldet; das Band wurde nicht geprüft.';
      else if (st.errors.length) return { status: 'fehler', message: `Das Gerät meldet: ${st.errors.join(', ')}. Es wurde nichts gesendet.` };
      else if (st.width === 0) return { status: 'fehler', message: 'Im Gerät liegt kein Band. Es wurde nichts gesendet.' };
      else if (st.width !== tape.statusWidth || isTubeMedia(st.mediaType) !== (tape.kind === 'hse') || (isTubeMedia(st.mediaType) && !st.tape)) return { status: 'fehler', message: `Im Gerät liegt ${st.tape ? (st.tape.kind === 'hse' ? st.tape.name : `Band ${st.tape.name}`) : isTubeMedia(st.mediaType) ? `ein Schrumpfschlauch (${st.width} mm), der nicht freigegeben ist` : `ein ${st.width}-mm-Band`}, im Profil steht ${tape.kind === 'hse' ? tape.name : `Band ${tape.name}`}. Es wurde nichts gesendet – Material wechseln oder im Druckerprofil „Band vom Gerät lesen“.` };
      const r = await serialExchange(p.serial, p.baud, built.data);
      return r.state === 'gesendet' ? { status: 'uebergeben', message: `Über Bluetooth übergeben (${built.labels} Etikett${built.labels === 1 ? '' : 'en'}).${note}` } : fail(r);
    }
    case 'escpos-win': case 'escpos-tcp': case 'escpos-serial': {
      let built;
      try { built = await bonData(job.docs, p, job.copies); } catch (e) { return { status: 'fehler', message: `Der Zettel ließ sich nicht als Bild erzeugen (${e instanceof Error ? e.message : e}). Es wurde nichts gesendet.` }; }
      if ('error' in built) return { status: 'fehler', message: `${built.error} Es wurde nichts gesendet.` };
      const none = 'Der Drucker meldet auf diesem Weg nicht zurück, ob der Zettel herauskam.';
      if (p.adapter === 'escpos-win') { const r = await api.rawWin({ deviceName: p.deviceName, data: toBase64(built.data), b64: true }); return r.state === 'uebergeben' ? { status: 'uebergeben', message: `An Windows übergeben (Rohdaten). ${none}` } : fail(r); }
      if (p.adapter === 'escpos-tcp') { const r = await api.rawTcp({ jobId: job.id, host: p.host, port: p.port, data: toBase64(built.data), b64: true }); return r.state === 'gesendet' ? { status: 'uebergeben', message: `Daten übergeben. ${none}` } : fail(r); }
      if (!serialExchange) return { status: 'fehler', message: 'Der serielle Anschluss ist hier nicht verfügbar.' };
      const r = await serialExchange(p.serial, p.baud, built.data);
      return r.state === 'gesendet' ? { status: 'uebergeben', message: `Über den COM-Anschluss übergeben. ${none}` } : fail(r);
    }
    case 'zpl-win': case 'tspl-win': { const r = await api.rawWin({ deviceName: p.deviceName, data: rawData(job.docs, p, job.copies) }); return r.state === 'uebergeben' ? { status: 'uebergeben', message: 'An Windows übergeben (Rohdaten).' } : fail(r); }
    case 'zpl-serial': case 'tspl-serial': { if (!serialSend) return { status: 'fehler', message: 'Der serielle Anschluss ist hier nicht verfügbar.' }; const r = await serialSend(p.serial, p.baud, rawData(job.docs, p, job.copies)); return r.state === 'gesendet' ? { status: 'uebergeben', message: 'Daten über den COM-Anschluss übergeben.' } : fail(r); }
  }
}

let running = false;
/** Wartende Aufträge der Reihe nach abarbeiten. */
export async function runQueue(api: PrintApi | undefined = printApi()): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const job = jobStore.get().find((j) => j.status === 'wartend');
      if (!job) break;
      const p = printerStore.get().profiles.find((x) => x.id === job.profileId);
      if (!p) { patch(job.id, { status: 'fehler', message: 'Der Drucker dieses Auftrags wurde gelöscht.', finished: new Date().toISOString() }); continue; }
      patch(job.id, { status: 'laeuft', message: '' });
      let res: { status: JobStatus; message: string };
      try { res = await execute({ ...job, status: 'laeuft' }, p, api); } catch (e) { res = { status: 'unklar', message: `Unerwarteter Fehler beim Senden: ${e instanceof Error ? e.message : e}. Am Drucker prüfen.` }; }
      // inzwischen abgebrochen? Dann bleibt es beim Abbruch, wenn nichts gesendet wurde
      patch(job.id, { ...res, finished: new Date().toISOString() });
      // Verbrauch der eingelegten Kassette/Rolle schätzen (nur wenn das Etikett beim Drucker angekommen ist)
      if (p.consumable && (res.status === 'uebergeben' || res.status === 'bestaetigt' || res.status === 'gestoert')) recordUsage(p.consumable, jobUsage(job.docs, job.copies));
    }
  } finally { running = false; }
}
/** Auftrag anlegen und starten. Gibt die Auftragskennung zurück. */
export function enqueue(o: { title: string; profile: PrinterProfile; docs: LabelDoc[]; copies?: number }, api?: PrintApi): string {
  const job: PrintJob = { id: uid('job'), title: o.title, profileId: o.profile.id, printerName: `${o.profile.name} (${adapterOf(o.profile.adapter).label})`, docs: o.docs, copies: Math.max(1, Math.round(o.copies ?? 1)), status: 'wartend', message: '', notes: jobNotes(o.docs, o.profile), created: new Date().toISOString(), finished: '' };
  jobStore.set((l) => [job, ...l].slice(0, 100));
  void runQueue(api);
  return job.id;
}
/** Nur bei diesen Wegen meldet das Windows-Programm einen Abbruch für laufende Aufträge an (Netzwerkverbindung bzw. MakeID-Schleife).
 *  Windows-Druckerwarteschlange, PDF und serielle Anschlüsse lassen sich von hier aus nicht mehr stoppen. */
const CANCEL_RUNNING = new Set(['zpl-tcp', 'tspl-tcp', 'brother-tcp', 'escpos-tcp', 'makeid']);
export function canCancelRunning(adapter: string | undefined): boolean { return !!adapter && CANCEL_RUNNING.has(adapter); }
/** Darf für diesen Auftrag ein „Abbrechen“-Knopf erscheinen? Wartende immer, laufende nur auf abbrechbaren Wegen. */
export function cancellable(j: Pick<PrintJob, 'status' | 'profileId'>): boolean {
  if (j.status === 'wartend') return true;
  if (j.status !== 'laeuft') return false;
  return canCancelRunning(printerStore.get().profiles.find((p) => p.id === j.profileId)?.adapter);
}
/** Abbrechen: wartende Aufträge sofort; ein laufender Netzwerkauftrag wird an der Verbindung abgebrochen.
 *  Gibt es keinen Abbruch mehr (schon fertig gesendet), wird das ehrlich vermerkt – nichts wird als abgebrochen vorgetäuscht. */
export async function cancelJob(id: string, api: PrintApi | undefined = printApi()): Promise<void> {
  const j = jobStore.get().find((x) => x.id === id);
  if (!j) return;
  if (j.status === 'wartend') patch(id, { status: 'abgebrochen', message: 'Vor dem Senden abgebrochen.', finished: new Date().toISOString() });
  else if (j.status === 'laeuft') {
    const ok = await api?.cancel(id);
    if (!ok && jobStore.get().find((x) => x.id === id)?.status === 'laeuft') patch(id, { message: 'Abbrechen war nicht mehr möglich – die Daten sind womöglich schon beim Drucker. Bitte am Drucker nachsehen.' });
  }
}
/** Wiederholungsdruck: immer ein neuer, eigener Auftrag – nie ein stilles erneutes Senden. */
export function reprint(id: string, api?: PrintApi): string | null {
  const j = jobStore.get().find((x) => x.id === id), p = j && printerStore.get().profiles.find((x) => x.id === j.profileId);
  return j && p ? enqueue({ title: j.title, profile: p, docs: j.docs, copies: j.copies }, api) : null;
}
export const clearHistory = () => jobStore.set((l) => l.filter((j) => j.status === 'wartend' || j.status === 'laeuft'));
