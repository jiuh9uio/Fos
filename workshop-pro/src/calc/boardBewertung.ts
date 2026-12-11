/**
 * Bewertung eines Verteilers auf der zentralen Skala (calc/bewertung.ts).
 * Rechnet nichts neu: Die Befunde kommen aus den vorhandenen Prüfungen (Lastverteilung, Planungshinweise,
 * Mess-Vorschau, Meister-Check) und werden hier nur einheitlich eingestuft.
 */
import { balance, type Board } from './distribution';
import { planHints, type PlanCode } from './boardPlan';
import { boardPrecheck } from './boardPrecheck';
import { masterCheck } from './boardCheck';
import { evaluate, stampOf, type Evaluation, type Finding } from './bewertung';

const PLAN_STATE: Record<PlanCode, { state: Finding['state']; title: string; basis: Finding['basis'] }> = {
  'in-iz': { state: 'unzulaessig', title: 'Leitung zu dünn für die Sicherung', basis: 'Rechnung' },
  zuleitung: { state: 'unzulaessig', title: 'Zuleitung zu dünn für die Vorsicherung', basis: 'Rechnung' },
  drop: { state: 'warnung', title: 'Spannungsfall über dem Richtwert', basis: 'Rechnung' },
  vorsicherung: { state: 'warnung', title: 'Vorsicherung kleiner als ein Abgang', basis: 'Rechnung' },
  'rcd-fehlt': { state: 'pruefung', title: 'Fehlerstromschutz fehlt', basis: 'Norm' },
  'rcd-pruefen': { state: 'pruefung', title: 'Fehlerstromschutz klären', basis: 'Norm' },
  afdd: { state: 'pruefung', title: 'Brandschutzschalter klären', basis: 'Norm' },
  'afdd-unpassend': { state: 'pruefung', title: 'Brandschutzschalter passt evtl. nicht', basis: 'Hersteller' },
  'rcd-voll': { state: 'warnung', title: 'Viele Stromkreise an einem RCD', basis: 'Hersteller' },
  'rcd-einer': { state: 'warnung', title: 'Nur ein RCD', basis: 'Praxis' },
};

/** Fingerabdruck der Planung: alles, was die Bewertung beeinflusst – ohne Name, Artikelnummern, Raumzuordnung und die Freigabe selbst. */
export const boardStamp = (b: Board) => stampOf({ circuits: b.circuits.map(({ roomId: _room, ...c }) => c), plan: b.plan ?? null, rcds: b.rcds ?? [], extras: b.extras ?? [], rcdInfo: b.rcdInfo ?? {}, risk: b.risk ?? {}, rowTe: b.rowTe ?? null, caseRows: b.caseRows ?? null });

export function boardFindings(board: Board): Finding[] {
  const out: Finding[] = [];
  if (!board.circuits.length) return [{ id: 'leer', state: 'unvollstaendig', title: 'Noch keine Stromkreise', text: 'Ohne Stromkreise gibt es nichts zu bewerten.', basis: 'Rechnung' }];
  const label = (id: string) => { const c = board.circuits.find((x) => x.id === id); return c ? [c.nr, c.name].filter(Boolean).join(' ') || 'Stromkreis' : undefined; };
  const bal = balance(board.circuits), hints = planHints(board), pre = boardPrecheck(board);
  const bad = new Set<string>();
  const hard = new Set(hints.filter((h) => h.code === 'in-iz').map((h) => h.id));
  for (const i of bal.issues) {
    if (i.code === 'leistung-fehlt') continue; // steckt unten in „Angaben fehlen“
    if (i.code === 'in-iz' && hard.has(i.id)) continue; // dieselbe Aussage genauer aus den Planungshinweisen
    bad.add(i.id);
    out.push({ id: `last-${i.code}-${i.id}`, state: 'unzulaessig', title: i.code === 'ib-in' ? 'Mehr Strom als die Sicherung trägt' : 'Leitung zu dünn für die Sicherung', text: i.text, basis: 'Rechnung', ref: label(i.id) });
  }
  for (const h of hints) {
    const m = PLAN_STATE[h.code];
    if (m.state !== 'plausibel') bad.add(h.id);
    out.push({ id: `plan-${h.code}-${h.id}`, state: m.state, title: m.title, text: h.text, basis: m.basis, ref: label(h.id) });
  }
  const zvMissing = !Number.isFinite(pre.zv);
  for (const r of pre.rows) {
    const c = board.circuits.find((x) => x.id === r.id)!;
    const name = [r.nr, r.name].filter(Boolean).join(' ') || 'Stromkreis';
    const missing = [...r.missing, ...(Number.isFinite(c.power) ? [] : ['Leistung'])];
    if (missing.length) { bad.add(r.id); out.push({ id: `fehlt-${r.id}`, state: 'unvollstaendig', title: 'Angaben fehlen', text: `${name}: Es fehlt ${missing.join(', ')}. Ohne diese Angaben lässt sich der Stromkreis nicht durchrechnen.`, basis: 'Rechnung', ref: name }); }
    if (r.zsState === 'fail') { bad.add(r.id); out.push({ id: `zs-${r.id}`, state: 'unzulaessig', title: 'Abschaltbedingung rechnerisch nicht erfüllt', text: `${name}: Die erwartete Schleifenimpedanz liegt über dem Grenzwert für ${c.characteristic}${c.rated}. Im Fehlerfall würde die Sicherung zu langsam auslösen.${r.betterArea ? ` Mit ${String(r.betterArea).replace('.', ',')} mm² läge der Wert im grünen Bereich.` : ''}`, basis: 'Rechnung', ref: name }); }
    else if (r.zsState === 'offen') bad.add(r.id); // nicht beurteilbar – nie als plausibel ausgeben
    else if (r.zsState === 'knapp') { bad.add(r.id); out.push({ id: `zs-${r.id}`, state: 'warnung', title: 'Abschaltbedingung knapp', text: `${name}: Die erwartete Schleifenimpedanz liegt nahe am Grenzwert. Die Messung kann darüber liegen.${r.betterArea ? ` Mit ${String(r.betterArea).replace('.', ',')} mm² wäre mehr Luft.` : ''}`, basis: 'Rechnung', ref: name }); }
  }
  if (zvMissing) out.push({ id: 'zv', state: 'unvollstaendig', title: 'Schleifenimpedanz am Verteiler fehlt', text: 'Ohne den Wert am Einspeisepunkt lässt sich die Abschaltbedingung der Stromkreise nicht beurteilen. In der Mess-Vorschau eintragen (messen oder beim Netzbetreiber erfragen).', basis: 'Rechnung' });
  for (const i of masterCheck(board)) {
    if (i.state === 'ok' || i.state === 'info') continue;
    // „fehlt“ aus üblicher Praxis ist eine Warnung; alles, was an Regeln oder Herstellerangaben hängt, muss die Fachkraft beurteilen
    out.push({ id: `meister-${i.id}`, state: i.state === 'todo' && i.source === 'Praxis' ? 'warnung' : 'pruefung', title: i.title, text: i.text, basis: i.source });
  }
  for (const c of board.circuits) if (!bad.has(c.id)) out.push({ id: `ok-${c.id}`, state: 'plausibel', title: 'Rechnerisch plausibel', text: `${[c.nr, c.name].filter(Boolean).join(' ') || 'Stromkreis'}: Strom, Querschnitt, Spannungsfall und Abschaltbedingung passen rechnerisch zusammen.`, basis: 'Rechnung', ref: [c.nr, c.name].filter(Boolean).join(' ') });
  return out;
}

export const boardEvaluation = (board: Board): Evaluation => evaluate(boardFindings(board), boardStamp(board), board.release);
