/**
 * Thermostatventil erkennen: aus Bauweise (Gewinde/Klemm), gemessenem Durchmesser, Gewindesteigung,
 * herausstehendem Stift und dem Namen auf dem Ventil die passenden Anschlüsse bestimmen.
 */
import { VALVE_TYPES, type Mount, type ValveType } from '../data/thermostatValves';

export interface ValveClues {
  mount?: Mount | null;
  /** gemessener Außendurchmesser in mm */
  dia?: number | null;
  /** Gewindesteigung in mm */
  pitch?: number | null;
  pinOut?: boolean | null;
  /** Aufdruck auf dem Ventil, z. B. „Danfoss RA“ */
  brand?: string;
}
export interface ValveMatch { type: ValveType; score: number; why: string[] }

/** Messtoleranz beim Durchmesser (Schieblehre, Zollstock, Abrundung der Quellen) */
export const DIA_TOL = 1;

/** Gewindesteigung aus gezählten Gängen auf 10 mm. */
export function pitchFromTurns(turnsPer10mm: number): number | null {
  if (!Number.isFinite(turnsPer10mm) || turnsPer10mm <= 0) return null;
  return Math.round((10 / turnsPer10mm) * 100) / 100;
}
/** Nächste übliche Steigung (1,0 / 1,3 / 1,5 / 2,0) zu einem Messwert, wenn er nah genug liegt. */
export function nearestPitch(p: number): number | null {
  const known = [1.0, 1.3, 1.5, 2.0];
  const best = known.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
  return Math.abs(best - p) <= 0.15 ? best : null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
function brandHit(t: ValveType, brand: string): 'genau' | 'hersteller' | null {
  const b = norm(brand);
  if (!b) return null;
  const words = b.split(' ');
  // Danfoss-Bauformen über das Kürzel unterscheiden (RA / RAV / RAVL / RTD)
  const code = words.find((w) => ['ra', 'rav', 'ravl', 'rtd', 'ran', 'rafs'].includes(w));
  if (t.id.startsWith('danfoss-') || t.id === 'rtd') {
    if (!b.includes('danfoss') && !code) return null;
    if (code) {
      const want = t.id === 'rtd' ? ['rtd'] : t.id === 'danfoss-ravl' ? ['ravl'] : t.id === 'danfoss-rav' ? ['rav'] : ['ra', 'ran', 'rafs'];
      return want.includes(code) ? 'genau' : null;
    }
    return 'hersteller';
  }
  return t.makers.some((m) => norm(m).split(' ').some((w) => w.length > 2 && words.includes(w))) ? 'hersteller' : null;
}

/** Passende Anschlüsse, bester zuerst. Was den Hinweisen widerspricht, fällt weg. */
export function classifyValve(c: ValveClues): ValveMatch[] {
  const out: ValveMatch[] = [];
  for (const t of VALVE_TYPES) {
    const why: string[] = [];
    let score = t.common ? 1 : 0;
    if (c.mount) {
      if (t.mount !== 'beides' && t.mount !== c.mount) continue;
      score += 2; why.push(c.mount === 'gewinde' ? 'hat ein Gewinde' : 'Klemmanschluss ohne Gewinde');
    }
    // Bauweisen mit beiden Varianten: beim Gewinde gelten die Maße der Gewinde-Variante
    const asThread = c.mount === 'gewinde' && t.threadAlt;
    const tDia = asThread ? { min: t.threadAlt!.dia, max: t.threadAlt!.dia } : t.dia;
    const tPitch = asThread ? t.threadAlt!.pitch : t.pitch;
    const hit = c.brand ? brandHit(t, c.brand) : null;
    if (c.dia != null && Number.isFinite(c.dia)) {
      if (!tDia) { if (!hit) continue; why.push('Maße nicht bekannt – nur über den Aufdruck erkannt'); }
      else if (c.dia >= tDia.min - DIA_TOL && c.dia <= tDia.max + DIA_TOL) { score += 3; why.push(`Durchmesser passt (ca. ${fmtDia(tDia)} mm)`); }
      else continue;
    }
    if (c.pitch != null && tPitch !== undefined && c.mount !== 'klemm') {
      if (Math.abs(tPitch - c.pitch) > 0.15) continue;
      score += 2; why.push(`Steigung ${String(tPitch).replace('.', ',')} mm passt`);
    }
    if (c.pinOut != null && t.mount !== 'gewinde') {
      if (c.pinOut && t.pinOut) { score += 2; why.push('Stift steht weit heraus'); }
      else if (c.pinOut !== !!t.pinOut) score -= 2;
    }
    if (hit === 'genau') { score += 6; why.push('Bezeichnung auf dem Ventil passt'); }
    else if (hit === 'hersteller') { score += 4; why.push('Hersteller passt'); }
    out.push({ type: t, score, why });
  }
  return out.sort((a, b) => b.score - a.score);
}

export const fmtDia = (d: { min: number; max: number }) => (d.min === d.max ? fmt(d.min) : `${fmt(d.min)}–${fmt(d.max)}`);
const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
