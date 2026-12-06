/** Foto eines Plans als Zeichenvorlage unter dem Grundriss: Lage und Größe in Plan-Millimetern. */
export interface Underlay { x: number; y: number; /** Breite in mm */ w: number; /** Höhe / Breite des Bildes */ ratio: number; /** 0.15–1 */ opacity: number }
export interface UPt { x: number; y: number }

/** Startlage: so breit wie der bisherige Grundriss, oben links bündig. Der echte Maßstab kommt erst durch `calibrate`. */
export function startUnderlay(bbox: { x0: number; y0: number; x1: number; y1: number }, ratio: number): Underlay {
  const w = Math.max(1000, bbox.x1 - bbox.x0);
  return { x: bbox.x0, y: bbox.y0, w, ratio: ratio > 0 && Number.isFinite(ratio) ? ratio : 0.75, opacity: 0.55 };
}

/**
 * Maßstab aus einer bekannten Strecke: p1 und p2 wurden im Bild angetippt (Plan-Millimeter im jetzigen Maßstab),
 * `real` ist ihre wahre Länge in mm. Das Bild wird um p1 herum skaliert, p1 bleibt also an seinem Platz.
 */
export function calibrate(u: Underlay, p1: UPt, p2: UPt, real: number): Underlay {
  const shown = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (!(shown > 0)) throw new Error('Die beiden Punkte liegen aufeinander – bitte zwei verschiedene Stellen antippen.');
  if (!(real > 0) || !Number.isFinite(real)) throw new Error('Bitte die echte Länge der Strecke eintragen.');
  const f = real / shown;
  const w = u.w * f;
  if (w < 200 || w > 500_000) throw new Error('Das ergäbe ein unglaubwürdig kleines oder großes Bild – bitte Punkte und Länge prüfen.');
  return { ...u, w, x: p1.x - (p1.x - u.x) * f, y: p1.y - (p1.y - u.y) * f };
}

export const underlayHeight = (u: Underlay) => u.w * u.ratio;
export function cleanUnderlay(raw: unknown): Underlay | undefined {
  const r = raw as Partial<Underlay> | undefined;
  if (!r || ![r.x, r.y, r.w, r.ratio].every((v) => typeof v === 'number' && Number.isFinite(v)) || !(r.w! > 0) || !(r.ratio! > 0)) return undefined;
  return { x: r.x!, y: r.y!, w: r.w!, ratio: r.ratio!, opacity: Math.min(1, Math.max(0.15, typeof r.opacity === 'number' ? r.opacity : 0.55)) };
}
