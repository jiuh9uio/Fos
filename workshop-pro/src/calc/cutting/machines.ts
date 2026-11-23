/**
 * Werkzeugvorschlag je Schnitt aus dem eigenen Maschinenpark.
 *
 * Die App kennt keine Maschinendaten: Alle Grenzwerte (Schnittbreite, Schnitthöhe, Schienenlänge …) trägt der
 * Nutzer aus Bedienungsanleitung bzw. eigener Erfahrung ein. Geprüft wird nur, ob ein Schnitt innerhalb dieser
 * Grenzen liegt. Unter den passenden Maschinen entscheidet eine feste, offen gelegte Rangfolge:
 *   Platten:  Formatkreissäge → Kappsäge (kurzer Querschnitt) → Tischkreissäge → Tauchsäge mit Schiene → Stichsäge
 *   Leisten:  Kappsäge → Formatkreissäge → Tischkreissäge → Tauchsäge → Stichsäge
 * Der Vorschlag ersetzt nicht die Beurteilung vor Ort (Werkstück sicher führbar, Spaltkeil, Schutzhaube usw.).
 */
export type MachineType = 'format' | 'tisch' | 'tauch' | 'kapp' | 'stich';

export interface Machine {
  id: string;
  type: MachineType;
  name: string;
  /** größte Materialstärke bei 90° */
  cutHeight: number;
  /** tisch/format: größte Breite am Parallelanschlag */
  ripWidth: number;
  /** format: Schnittlänge am Schiebetisch · tauch: längste Schnittlänge mit der Führungsschiene */
  maxCutLength: number;
  /** kapp: größte Schnittbreite bei 90° */
  crossWidth: number;
  /** tisch: längste Werkstückseite, die sich darauf noch sicher führen lässt (eigene Einschätzung) */
  maxPiece: number;
}

export const MACHINE_LABEL: Record<MachineType, string> = { format: 'Formatkreissäge', tisch: 'Tischkreissäge', tauch: 'Tauchsäge mit Führungsschiene', kapp: 'Kapp-/Zugsäge', stich: 'Stichsäge' };

/** Welche Grenzwerte je Maschinenart gebraucht werden */
export const MACHINE_FIELDS: Record<MachineType, { key: 'cutHeight' | 'ripWidth' | 'maxCutLength' | 'crossWidth' | 'maxPiece'; label: string; help?: string }[]> = {
  format: [{ key: 'maxCutLength', label: 'Schnittlänge Schiebetisch' }, { key: 'ripWidth', label: 'Schnittbreite am Parallelanschlag' }, { key: 'cutHeight', label: 'Schnitthöhe 90°' }],
  tisch: [{ key: 'ripWidth', label: 'Schnittbreite am Parallelanschlag' }, { key: 'cutHeight', label: 'Schnitthöhe 90°' }, { key: 'maxPiece', label: 'Größtes Werkstück', help: 'längste Seite, die du darauf sicher führen kannst' }],
  tauch: [{ key: 'maxCutLength', label: 'Schnittlänge mit Schiene', help: 'längste Schiene abzüglich Ein- und Auslauf' }, { key: 'cutHeight', label: 'Schnitttiefe auf der Schiene' }],
  kapp: [{ key: 'crossWidth', label: 'Schnittbreite 90°' }, { key: 'cutHeight', label: 'Schnitthöhe 90°' }],
  stich: [{ key: 'cutHeight', label: 'Schnitttiefe im Material' }],
};

export function machineErrors(m: Machine): string[] {
  const e: string[] = [];
  if (!m.name.trim()) e.push('Bezeichnung fehlt.');
  for (const f of MACHINE_FIELDS[m.type]) if (!(typeof m[f.key] === 'number' && Number.isFinite(m[f.key]) && m[f.key] > 0)) e.push(`${f.label} fehlt.`);
  return e;
}

export interface CutJob {
  kind: 'platte' | 'leiste';
  /** Länge des Sägeschnitts */
  cutLength: number;
  /** Anschlagmaß (Fertigmaß des Stücks an der Bezugskante) */
  fence: number;
  /** längste Seite des Werkstücks auf der Säge */
  pieceLong: number;
  thickness: number;
}

export interface MachineCheck { machine: Machine; ok: boolean; how: string; reasons: string[] }
export interface Recommendation { best: MachineCheck | null; others: MachineCheck[]; incomplete: Machine[] }

const fm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
const RANK: Record<CutJob['kind'], MachineType[]> = { platte: ['format', 'kapp', 'tisch', 'tauch', 'stich'], leiste: ['kapp', 'format', 'tisch', 'tauch', 'stich'] };

export function checkMachine(m: Machine, job: CutJob): MachineCheck {
  const no: string[] = [], yes: string[] = [];
  const lim = (ok: boolean, good: string, bad: string) => (ok ? yes : no).push(ok ? good : bad);
  let how = '';
  if (job.kind === 'platte' || job.thickness > 0) lim(job.thickness <= m.cutHeight + 1e-9, `Stärke ${fm(job.thickness)} ≤ ${fm(m.cutHeight)} mm`, `Materialstärke ${fm(job.thickness)} mm übersteigt ${fm(m.cutHeight)} mm`);
  if (job.kind === 'leiste') {
    // Querschnitt der Stange ist nicht erfasst – nur die Eignung der Maschinenart zum Ablängen
    how = m.type === 'kapp' ? `Längenanschlag auf ${fm(job.fence)} mm` : m.type === 'tauch' || m.type === 'stich' ? `Riss bei ${fm(job.fence)} mm, rechtwinklig mit Führung schneiden` : `Queranschlag mit Längenanschlag auf ${fm(job.fence)} mm`;
    yes.push(m.type === 'kapp' ? 'Ablängen ist die Aufgabe der Kappsäge' : 'Ablängen möglich');
    return { machine: m, ok: no.length === 0, how, reasons: no.length ? no : yes };
  }
  switch (m.type) {
    case 'format':
      if (job.cutLength <= m.maxCutLength + 1e-9) {
        yes.push(`Schnittlänge ${fm(job.cutLength)} ≤ Schiebetisch ${fm(m.maxCutLength)} mm`);
        how = `Auf dem Schiebetisch, Anschlag auf ${fm(job.fence)} mm`;
      } else {
        lim(job.fence <= m.ripWidth + 1e-9, `Anschlagmaß ${fm(job.fence)} ≤ ${fm(m.ripWidth)} mm`, `Schnittlänge ${fm(job.cutLength)} mm > Schiebetisch ${fm(m.maxCutLength)} mm und Anschlagmaß ${fm(job.fence)} mm > Parallelanschlag ${fm(m.ripWidth)} mm`);
        how = `Parallelanschlag auf ${fm(job.fence)} mm`;
      }
      break;
    case 'tisch':
      lim(job.fence <= m.ripWidth + 1e-9, `Anschlagmaß ${fm(job.fence)} ≤ ${fm(m.ripWidth)} mm`, `Anschlagmaß ${fm(job.fence)} mm > Parallelanschlag ${fm(m.ripWidth)} mm`);
      lim(job.pieceLong <= m.maxPiece + 1e-9, `Werkstück ${fm(job.pieceLong)} ≤ ${fm(m.maxPiece)} mm`, `Werkstück ${fm(job.pieceLong)} mm ist größer als dein Grenzmaß ${fm(m.maxPiece)} mm`);
      how = `Parallelanschlag auf ${fm(job.fence)} mm`;
      break;
    case 'tauch':
      lim(job.cutLength <= m.maxCutLength + 1e-9, `Schnittlänge ${fm(job.cutLength)} ≤ Schiene ${fm(m.maxCutLength)} mm`, `Schnittlänge ${fm(job.cutLength)} mm > Schiene ${fm(m.maxCutLength)} mm`);
      how = `Schiene so auflegen, dass das Stück an der Bezugskante ${fm(job.fence)} mm breit bleibt – die Sägefuge liegt jenseits davon`;
      break;
    case 'kapp':
      lim(job.cutLength <= m.crossWidth + 1e-9, `Schnittbreite ${fm(job.cutLength)} ≤ ${fm(m.crossWidth)} mm`, `Schnittbreite ${fm(job.cutLength)} mm > ${fm(m.crossWidth)} mm`);
      how = `Längenanschlag auf ${fm(job.fence)} mm`;
      break;
    case 'stich':
      yes.push('Notlösung für gerade Schnitte – Kante nacharbeiten');
      how = `Riss bei ${fm(job.fence)} mm anzeichnen, mit Führungsleiste schneiden`;
      break;
  }
  return { machine: m, ok: no.length === 0, how, reasons: no.length ? no : yes };
}

export function recommend(machines: Machine[], job: CutJob): Recommendation {
  const complete = machines.filter((m) => machineErrors(m).length === 0);
  const checks = complete.map((m) => checkMachine(m, job));
  const rank = RANK[job.kind];
  const ok = checks.filter((c) => c.ok).sort((a, b) => rank.indexOf(a.machine.type) - rank.indexOf(b.machine.type));
  const best = ok[0] ?? null;
  return { best, others: checks.filter((c) => c !== best), incomplete: machines.filter((m) => machineErrors(m).length > 0) };
}
