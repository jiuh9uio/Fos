/** Gefahrstoff-Etikett aus den abgeschriebenen Angaben aufbauen (reine Rechnung, keine Oberfläche). */
import { PT, textWidthMm, type LabelDoc, type LabelEl } from './model';
import { ptTape, safeMm } from './ptouch';
import { HAZARD_SIZES, pictogramOf, pictogramSrc, type HazardSize, type SignalWord } from './ghsData';

export interface HazardInput {
  name: string;
  pictograms: string[];
  signal: SignalWord;
  /** Gefahrenhinweise – der gedruckte Text (vom Original abgeschrieben) */
  hazards: string[];
  /** Sicherheitshinweise */
  precautions: string[];
  /** freie Zusatzzeilen, z. B. Hersteller, Menge, „abgefüllt am …" */
  extra: string[];
  sizeId: string;
  /** nur bei „Eigenes Maß" */
  w?: number; h?: number;
  /** Rand der Raute schwarz statt rot (Schwarz-Weiß-Drucker) */
  mono?: boolean;
  /** nur Schriftband: Schriftgröße in pt (TAPE_PTS) */
  tapePt?: number;
  /** nur Schriftband: großes Kurzwort neben dem Zeichen, z. B. „Ätzend" (eigener Text, kein amtlicher Wortlaut) */
  headline?: string;
  /** nur Schriftband: Farbe des Bands – ändert nur die Vorschau, gedruckt wird immer schwarz */
  tapeColor?: TapeColor;
}
export const EMPTY_HAZARD: HazardInput = { name: '', pictograms: [], signal: '', hazards: [], precautions: [], extra: [], sizeId: 'bis3' };

export function sizeOf(i: Pick<HazardInput, 'sizeId' | 'w' | 'h'>): HazardSize {
  const s = HAZARD_SIZES.find((x) => x.id === i.sizeId) ?? HAZARD_SIZES[0];
  if (s.clp) return s;
  const w = Math.min(300, Math.max(20, Number.isFinite(i.w) ? (i.w as number) : s.w)), h = Math.min(400, Math.max(12, Number.isFinite(i.h) ? (i.h as number) : s.h));
  return { ...s, w, h };
}

/** Text an Wortgrenzen auf eine Breite umbrechen (gleiche Zeichenbreiten wie der Druck). Überlange Wörter bleiben in einer eigenen Zeile. */
export function wrapText(text: string, sizePt: number, widthMm: number, bold = false): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    // Wörter mit Schrägstrichen (Schutzhandschuhe/Schutzkleidung/…) dürfen nach dem Schrägstrich umbrechen, wenn sie allein zu breit sind
    const words = para.split(/\s+/).filter(Boolean).flatMap((w) => (textWidthMm(w, sizePt, bold) > widthMm && w.includes('/') ? w.split(/(?<=\/)/) : [w]));
    let glue = true;
    for (const word of words) {
      const next = line ? `${line}${glue ? ' ' : ''}${word}` : word;
      if (line && textWidthMm(next, sizePt, bold) > widthMm) { out.push(line); line = word; } else line = next;
      glue = !word.endsWith('/');
    }
    if (line) out.push(line);
  }
  return out;
}

export interface HazardLayout { doc: LabelDoc; /** Schriftgröße des Fließtexts in pt */ bodyPt: number; /** Kantenlänge der Raute in mm */ pictoSide: number; /** passt nicht alles aufs Etikett */ overflow: boolean; /** Piktogramm kleiner als das Mindestmaß der gewählten Größe */ pictoSmall: boolean }

const LINE = 1.22;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Kleinste Schrift, die noch gedruckt wird – eigene Festlegung zur Lesbarkeit, kein Normwert. */
export const MIN_BODY_PT = 5;

/** Schriftgrößen fürs Schriftband. Eigene Auswahl, kein Normwert: Bei 180 dpi ist ein Buchstabe in 4 pt nur etwa 5 Druckpunkte hoch. */
export const TAPE_PTS = [4, 5, 6] as const;
export const TAPE_PT_DEFAULT = 4;
export const tapePtOf = (i: Pick<HazardInput, 'tapePt'>) => (TAPE_PTS.includes(i.tapePt as never) ? (i.tapePt as number) : TAPE_PT_DEFAULT);
/** Breiteste Textspalte auf dem Band – darüber wird eine neue Spalte begonnen (Lesbarkeit; eigene Festlegung). */
export type TapeColor = 'weiss' | 'gelb';
export const TAPE_COLORS: { id: TapeColor; label: string }[] = [{ id: 'gelb', label: 'Gelb' }, { id: 'weiss', label: 'Weiß' }];
export const HEADLINE_MAX = 30;
/**
 * Kurzwörter als Vorschlag für die große Zeile – eigene, umgangssprachliche Wörter, kein Wortlaut aus der Verordnung.
 * Für „Ausrufezeichen" und „Gesundheitsgefahr" gibt es bewusst keinen Vorschlag: die Zeichen stehen für zu Verschiedenes.
 */
export const HEADLINE_HINTS: Record<string, string> = { explos: 'Explosiv', flamme: 'Entzündbar', rondflam: 'Brandfördernd', bottle: 'Gas unter Druck', acid: 'Ätzend', skull: 'Giftig', pollu: 'Umweltgefährlich' };
export const headlineOf = (i: Pick<HazardInput, 'headline'>) => (i.headline ?? '').trim().slice(0, HEADLINE_MAX);
/** Größte Schrift der großen Zeile auf dem Band (pt). */
const HEAD_MAX_PT = 26;
const TAPE_COL = 60;
const TAPE_MAX_LEN = 1000;

/**
 * Schriftband (Endlosband, z. B. Brother TZe): Zeichen links nebeneinander, daneben der Text in kleiner Schrift über die ganze
 * bedruckbare Höhe, bei viel Text in mehreren Spalten. Die Länge ergibt sich aus dem Inhalt. Die Zeichen sind immer einfarbig,
 * weil ein Schriftband nur eine Druckfarbe hat.
 */
function tapeLayout(input: HazardInput, tapeMm: number): HazardLayout {
  const tape = ptTape(tapeMm), H = tapeMm, band = (tape ? safeMm(tape) : H - 2) - 0.3, top = (H - band) / 2, pad = 1, gap = 1.5;
  const pt = tapePtOf(input);
  const pics = input.pictograms.map(pictogramOf).filter((p): p is NonNullable<typeof p> => !!p);
  const clean = (a: string[]) => a.map((s) => s.trim()).filter(Boolean);
  const hazards = clean(input.hazards), precautions = clean(input.precautions), extra = clean(input.extra), name = input.name.trim();
  const items: { text: string; pt: number; bold: boolean }[] = [];
  if (name) items.push({ text: name, pt: pt + 2, bold: true });
  // Große Zeile: Signalwort und Kurzwort füllen zusammen die Bandhöhe. Ohne Kurzwort bleibt das Signalwort klein beim Text.
  const head = headlineOf(input), big = head ? [input.signal, head].filter(Boolean) : [];
  if (input.signal && !head) items.push({ text: input.signal, pt: pt + 1.5, bold: true });
  if (hazards.length) items.push({ text: hazards.join(' '), pt, bold: false });
  if (precautions.length) items.push({ text: precautions.join(' '), pt, bold: false });
  for (const e of extra) items.push({ text: e, pt, bold: false });

  type Ln = { text: string; pt: number; bold: boolean; h: number };
  const flow = (colW: number): Ln[][] => {
    const cols: Ln[][] = [[]];
    let y = 0;
    for (const it of items) for (const text of wrapText(it.text, it.pt, colW, it.bold)) {
      const h = it.pt * PT * LINE;
      if (y + h > band + 0.01 && cols[cols.length - 1].length) { cols.push([]); y = 0; }
      cols[cols.length - 1].push({ text, pt: it.pt, bold: it.bold, h }); y += h;
    }
    return cols;
  };
  // Passt alles in eine Spalte, dann so schmal wie möglich (spart Band); sonst mehrere Spalten in voller Breite.
  let cols = flow(TAPE_COL);
  if (cols.length === 1) for (let w = 16; w < TAPE_COL; w += 2) { const c = flow(w); if (c.length === 1 && c[0].every((l) => textWidthMm(l.text, l.pt, l.bold) <= w + 0.01)) { cols = c; break; } }

  const els: LabelEl[] = [];
  let x = pad, n = 0;
  for (const p of pics) { els.push({ id: `p${++n}`, type: 'image', x: r2(x), y: r2(top), w: r2(band), h: r2(band), src: pictogramSrc(p, true) }); x += band + (gap * 0.6); }
  if (big.length) {
    if (pics.length) x += gap * 0.4;
    const bpt = Math.min(HEAD_MAX_PT, Math.floor((band / (big.length * PT * LINE)) * 2) / 2), lh = bpt * PT * LINE;
    const bw = Math.max(...big.map((t) => textWidthMm(t, bpt, true)));
    let y = top + (band - big.length * lh) / 2;
    for (const t of big) { els.push({ id: `h${++n}`, type: 'text', x: r2(x), y: r2(y), w: r2(bw + 0.3), text: t, size: bpt, bold: true, align: 'left' }); y += lh; }
    x += bw + gap * 1.5;
  } else if (pics.length && cols[0].length) x += gap * 0.4;
  for (const col of cols) {
    if (!col.length) continue;
    const cw = Math.max(...col.map((l) => textWidthMm(l.text, l.pt, l.bold)));
    let y = top;
    for (const l of col) { els.push({ id: `t${++n}`, type: 'text', x: r2(x), y: r2(y), w: r2(cw + 0.2), text: l.text, size: l.pt, bold: l.bold, align: 'left' }); y += l.h; }
    x += cw + gap;
  }
  const W = Math.max(10, r2(x - gap + pad + (els.length ? 0 : gap)));
  const side = r2(band / Math.SQRT2);
  return { doc: { w: W, h: H, continuous: true, elements: els }, bodyPt: pt, pictoSide: side, overflow: W > TAPE_MAX_LEN, pictoSmall: pics.length > 0 };
}

export function hazardLayout(input: HazardInput): HazardLayout {
  const size = sizeOf(input);
  if (size.tape) return tapeLayout(input, size.tape);
  const W = size.w, H = size.h, m = Math.max(1.5, Math.min(5, W * 0.05)), inner = W - 2 * m;
  const pics = input.pictograms.map(pictogramOf).filter((p): p is NonNullable<typeof p> => !!p);
  const clean = (a: string[]) => a.map((s) => s.trim()).filter(Boolean);
  const hazards = clean(input.hazards), precautions = clean(input.precautions), extra = clean(input.extra);
  const name = input.name.trim();

  const build = (bodyPt: number, side: number) => {
    const els: LabelEl[] = [];
    let y = m, n = 0;
    const id = (p: string) => `${p}${++n}`;
    const lines = (text: string, pt: number, bold: boolean, align: 'left' | 'center') => {
      for (const l of wrapText(text, pt, inner, bold)) { els.push({ id: id('t'), type: 'text', x: m, y: r2(y), w: r2(inner), text: l, size: pt, bold, align }); y += pt * PT * LINE; }
    };
    if (name) { lines(name, Math.max(bodyPt * 1.6, bodyPt + 2), true, 'center'); y += bodyPt * PT * 0.4; }
    if (pics.length) {
      const box = side * Math.SQRT2, gap = Math.max(0.8, box * 0.06), perRow = Math.max(1, Math.floor((inner + gap) / (box + gap)));
      for (let r = 0; r * perRow < pics.length; r++) {
        const row = pics.slice(r * perRow, (r + 1) * perRow), rw = row.length * box + (row.length - 1) * gap;
        row.forEach((p, c) => els.push({ id: id('p'), type: 'image', x: r2(m + (inner - rw) / 2 + c * (box + gap)), y: r2(y), w: r2(box), h: r2(box), src: pictogramSrc(p, !!input.mono) }));
        y += box + gap;
      }
    }
    if (input.signal) { lines(input.signal, Math.max(bodyPt * 1.7, bodyPt + 3), true, 'center'); y += bodyPt * PT * 0.3; }
    const gapY = bodyPt * PT * 0.45;
    if (hazards.length) { lines(hazards.join(' '), bodyPt, true, 'left'); y += gapY; }
    if (precautions.length) { lines(precautions.join(' '), bodyPt, false, 'left'); y += gapY; }
    for (const e of extra) lines(e, bodyPt, false, 'left');
    return { els, bottom: y };
  };

  // Erst die Schrift verkleinern, dann – nur wenn nötig – die Piktogramme (nie unter 10 mm Rautenkante bzw. was die Breite hergibt).
  const maxSide = Math.max(4, (inner / Math.SQRT2));
  const wantSide = Math.min(size.picto, maxSide);
  let best = build(MIN_BODY_PT, wantSide), bodyPt = MIN_BODY_PT, side = wantSide, fits = false;
  outer: for (const s of [wantSide, wantSide * 0.85, wantSide * 0.7, wantSide * 0.6]) {
    for (let pt = Math.min(14, Math.max(7, H / 9)); pt >= MIN_BODY_PT; pt -= 0.5) {
      const b = build(pt, s);
      if (b.bottom <= H - m + 0.05) { best = b; bodyPt = pt; side = s; fits = true; break outer; }
    }
    if (!pics.length) break;
  }
  if (!fits) { best = build(MIN_BODY_PT, wantSide * 0.6); bodyPt = MIN_BODY_PT; side = wantSide * 0.6; }
  return { doc: { w: W, h: H, elements: best.els }, bodyPt, pictoSide: r2(side), overflow: !fits, pictoSmall: pics.length > 0 && side < size.picto - 0.01 };
}

/** Ist genug eingetragen, um zu drucken? Ohne Produktname kein Etikett. */
export const hazardReady = (i: HazardInput) => i.name.trim().length > 0 && (i.pictograms.length > 0 || i.hazards.some((h) => h.trim()) || !!i.signal);
