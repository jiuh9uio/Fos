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
export type MachineType = 'format' | 'tisch' | 'tauch' | 'kapp' | 'stich' | 'oberfraese' | 'tischfraese' | 'staenderbohr' | 'bohrschrauber' | 'sonstiges';
export type LimitKey = 'cutHeight' | 'ripWidth' | 'maxCutLength' | 'crossWidth' | 'maxPiece' | 'maxDepth' | 'maxDia' | 'throat' | 'stroke';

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
  /** oberfraese: größte Frästiefe (Hub) */
  maxDepth?: number;
  /** bohren: größter Bohrdurchmesser im Werkstoff */
  maxDia?: number;
  /** staenderbohr: Ausladung (Bohrermitte bis Säule) */
  throat?: number;
  /** staenderbohr: Pinolenhub */
  stroke?: number;
  /** freie Notiz (Zubehör, Standort, Besonderheiten) */
  note?: string;
}

export const MACHINE_LABEL: Record<MachineType, string> = {
  format: 'Formatkreissäge', tisch: 'Tischkreissäge', tauch: 'Tauchsäge mit Führungsschiene', kapp: 'Kapp-/Zugsäge', stich: 'Stichsäge',
  oberfraese: 'Oberfräse', tischfraese: 'Tischfräse / Frästisch', staenderbohr: 'Ständer-/Tischbohrmaschine', bohrschrauber: 'Bohrmaschine / Akkuschrauber', sonstiges: 'Sonstiges Gerät',
};
export const MACHINE_GROUPS: { title: string; types: MachineType[] }[] = [
  { title: 'Sägen', types: ['format', 'tisch', 'tauch', 'kapp', 'stich'] },
  { title: 'Fräsen', types: ['oberfraese', 'tischfraese'] },
  { title: 'Bohren', types: ['staenderbohr', 'bohrschrauber'] },
  { title: 'Sonstiges', types: ['sonstiges'] },
];
export const SAW_TYPES: MachineType[] = ['format', 'tisch', 'tauch', 'kapp', 'stich'];
export const WORK_TYPES: MachineType[] = ['oberfraese', 'tischfraese', 'staenderbohr', 'bohrschrauber'];

/** Welche Grenzwerte je Maschinenart gebraucht werden */
export const MACHINE_FIELDS: Record<MachineType, { key: LimitKey; label: string; help?: string }[]> = {
  format: [{ key: 'maxCutLength', label: 'Schnittlänge Schiebetisch' }, { key: 'ripWidth', label: 'Schnittbreite am Parallelanschlag' }, { key: 'cutHeight', label: 'Schnitthöhe 90°' }],
  tisch: [{ key: 'ripWidth', label: 'Schnittbreite am Parallelanschlag' }, { key: 'cutHeight', label: 'Schnitthöhe 90°' }, { key: 'maxPiece', label: 'Größtes Werkstück', help: 'längste Seite, die du darauf sicher führen kannst' }],
  tauch: [{ key: 'maxCutLength', label: 'Schnittlänge mit Schiene', help: 'längste Schiene abzüglich Ein- und Auslauf' }, { key: 'cutHeight', label: 'Schnitttiefe auf der Schiene' }],
  kapp: [{ key: 'crossWidth', label: 'Schnittbreite 90°' }, { key: 'cutHeight', label: 'Schnitthöhe 90°' }],
  stich: [{ key: 'cutHeight', label: 'Schnitttiefe im Material' }],
  oberfraese: [{ key: 'maxDepth', label: 'Größte Frästiefe (Hub)' }],
  tischfraese: [],
  staenderbohr: [{ key: 'maxDia', label: 'Größter Bohr-Ø' }, { key: 'throat', label: 'Ausladung', help: 'Bohrermitte bis Säule' }, { key: 'stroke', label: 'Pinolenhub' }],
  bohrschrauber: [{ key: 'maxDia', label: 'Größter Bohr-Ø', help: 'im verwendeten Werkstoff' }],
  sonstiges: [],
};

/**
 * Vorlagen bekannter Modelle. Werte aus Händlerangaben (Stand der Recherche siehe `checked`), nicht aus der
 * Bedienungsanleitung – vor dem Verlassen darauf mit der eigenen Anleitung vergleichen. Nicht belegte Felder bleiben leer.
 */
export const MACHINE_TEMPLATES: { type: MachineType; name: string; values: Partial<Record<LimitKey, number>>; source: string; checked: string }[] = [
  { type: 'stich', name: 'Festool PS 420 (CARVEX)', values: { cutHeight: 120 }, source: 'Händlerangabe: Schnitttiefe Holz 120 mm', checked: '2026-11' },
  { type: 'tisch', name: 'Festool CSC SYS 50', values: { ripWidth: 280, cutHeight: 48 }, source: 'Händlerangaben: Parallelschnittbreite 280 mm, Schnitthöhe 0° 48 mm', checked: '2026-11' },
  { type: 'kapp', name: 'Festool KAPEX KS 120', values: { crossWidth: 305, cutHeight: 88 }, source: 'Händlerangaben: Schnitttiefe 90°/90° 305 × 88 mm', checked: '2026-11' },
];

export function machineErrors(m: Machine): string[] {
  const e: string[] = [];
  if (!m.name.trim()) e.push('Bezeichnung fehlt.');
  for (const f of MACHINE_FIELDS[m.type]) {
    const v = m[f.key];
    if (!(typeof v === 'number' && Number.isFinite(v) && v > 0)) e.push(`${f.label} fehlt.`);
  }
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
    default:
      yes.push('Notlösung für gerade Schnitte – Kante nacharbeiten');
      how = `Riss bei ${fm(job.fence)} mm anzeichnen, mit Führungsleiste schneiden`;
      break;
  }
  return { machine: m, ok: no.length === 0, how, reasons: no.length ? no : yes };
}

export function recommend(machines: Machine[], job: CutJob): Recommendation {
  machines = machines.filter((m) => SAW_TYPES.includes(m.type));
  const complete = machines.filter((m) => machineErrors(m).length === 0);
  const checks = complete.map((m) => checkMachine(m, job));
  const rank = RANK[job.kind];
  const ok = checks.filter((c) => c.ok).sort((a, b) => rank.indexOf(a.machine.type) - rank.indexOf(b.machine.type));
  const best = ok[0] ?? null;
  return { best, others: checks.filter((c) => c !== best), incomplete: machines.filter((m) => machineErrors(m).length > 0) };
}

/* ---------- Bohren und Fräsen (Werkstückprogramme) ---------- */
export interface WorkJob {
  op: 'bohren' | 'falz' | 'nut' | 'einsetznut' | 'tasche';
  /** wirksame Tiefe (durchgehend = Materialstärke) */
  depth: number;
  /** Bohrdurchmesser */
  d?: number;
  /** größter Abstand eines Lochs zur nächsten Werkstückkante (für die Ausladung) */
  edgeDist?: number;
}

const WORK_RANK: Record<WorkJob['op'], MachineType[]> = {
  bohren: ['staenderbohr', 'bohrschrauber'], falz: ['tischfraese', 'oberfraese'], nut: ['tischfraese', 'oberfraese'], einsetznut: ['oberfraese'], tasche: ['oberfraese'],
};

export function checkWorkMachine(m: Machine, job: WorkJob): MachineCheck {
  const no: string[] = [], yes: string[] = [];
  const lim = (ok: boolean, good: string, bad: string) => (ok ? yes : no).push(ok ? good : bad);
  let how = '';
  const drilling = job.op === 'bohren';
  switch (m.type) {
    case 'staenderbohr':
      if (!drilling) { no.push('nur zum Bohren'); break; }
      lim((job.d ?? 0) <= (m.maxDia ?? 0) + 1e-9, `Ø ${fm(job.d ?? 0)} ≤ ${fm(m.maxDia ?? 0)} mm`, `Ø ${fm(job.d ?? 0)} mm > ${fm(m.maxDia ?? 0)} mm`);
      lim((job.edgeDist ?? 0) <= (m.throat ?? 0) + 1e-9, `Kantenabstand ${fm(job.edgeDist ?? 0)} ≤ Ausladung ${fm(m.throat ?? 0)} mm`, `Loch liegt ${fm(job.edgeDist ?? 0)} mm von der Kante – Ausladung nur ${fm(m.throat ?? 0)} mm`);
      lim(job.depth <= (m.stroke ?? 0) + 1e-9, `Tiefe ${fm(job.depth)} ≤ Hub ${fm(m.stroke ?? 0)} mm`, `Tiefe ${fm(job.depth)} mm > Hub ${fm(m.stroke ?? 0)} mm`);
      how = `Tiefenanschlag auf ${fm(job.depth)} mm, Werkstück am Anschlag ausrichten und spannen`;
      break;
    case 'bohrschrauber':
      if (!drilling) { no.push('nur zum Bohren'); break; }
      lim((job.d ?? 0) <= (m.maxDia ?? 0) + 1e-9, `Ø ${fm(job.d ?? 0)} ≤ ${fm(m.maxDia ?? 0)} mm`, `Ø ${fm(job.d ?? 0)} mm > ${fm(m.maxDia ?? 0)} mm`);
      how = `Position anreißen und ankörnen, Tiefe ${fm(job.depth)} mm mit Tiefenstopp oder Markierung am Bohrer`;
      break;
    case 'oberfraese':
      if (drilling) { no.push('nicht zum Bohren vorgesehen'); break; }
      lim(job.depth <= (m.maxDepth ?? 0) + 1e-9, `Tiefe ${fm(job.depth)} ≤ ${fm(m.maxDepth ?? 0)} mm`, `Tiefe ${fm(job.depth)} mm > Frästiefe ${fm(m.maxDepth ?? 0)} mm`);
      how = job.op === 'tasche' ? `Mit Schablone oder Anschlägen führen, Frästiefe ${fm(job.depth)} mm` : `Mit Parallelanschlag oder Führungsschiene, Frästiefe ${fm(job.depth)} mm${job.op === 'einsetznut' ? ', Anfang und Ende mit Anschlägen begrenzen' : ''}`;
      break;
    case 'tischfraese':
      if (drilling) { no.push('nicht zum Bohren'); break; }
      if (job.op === 'einsetznut' || job.op === 'tasche') { no.push(job.op === 'tasche' ? 'Taschen lassen sich am Frästisch nicht fräsen' : 'Einsetzfräsen am Frästisch wird nicht vorgeschlagen'); break; }
      yes.push('durchgehende Bearbeitung am Anschlag');
      how = `Anschlag und Fräserhöhe auf die Einstellmaße, Tiefe ${fm(job.depth)} mm`;
      break;
    default:
      no.push('für diese Bearbeitung nicht vorgesehen');
  }
  return { machine: m, ok: no.length === 0, how, reasons: no.length ? no : yes };
}

export function recommendWork(machines: Machine[], job: WorkJob): Recommendation {
  machines = machines.filter((m) => WORK_TYPES.includes(m.type));
  const checks = machines.filter((m) => machineErrors(m).length === 0).map((m) => checkWorkMachine(m, job));
  const rank = WORK_RANK[job.op];
  const ok = checks.filter((c) => c.ok && rank.includes(c.machine.type)).sort((a, b) => rank.indexOf(a.machine.type) - rank.indexOf(b.machine.type));
  const best = ok[0] ?? null;
  return { best, others: checks.filter((c) => c !== best), incomplete: machines.filter((m) => machineErrors(m).length > 0) };
}
