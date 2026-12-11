/**
 * Klemmenplan eines Verteilers: eine fortlaufend nummerierte Klemmleiste X1, je Stromkreis die Leiter L (bzw. L1–L3), N und PE.
 * Nur aus den Angaben des Planers abgeleitet – Bauart der Klemmen, PE- und N-Führung legt die Elektrofachkraft fest.
 * Aderfarben sind bewusst nicht Teil der Zuordnung: Es zählt, was gemessen und beschriftet ist.
 */
import { balance, type Board } from './distribution';
import { cableText } from './boardPlan';

export interface TerminalRow { term: string; circuit: string; conductor: string; inside: string; outside: string; area: string }
export interface TerminalPlan { strip: string; rows: TerminalRow[]; notes: string[] }

const de = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

export function terminalPlan(board: Board, strip = 'X1'): TerminalPlan {
  const b = balance(board.circuits), rows: TerminalRow[] = [], notes: string[] = [];
  let n = 0;
  const unnamed: string[] = [], noArea: string[] = [], noPhase: string[] = [];
  for (const [k, c] of board.circuits.entries()) {
    const id = c.nr.trim() || `Stromkreis ${k + 1}`, label = c.name.trim() ? `${id} ${c.name.trim()}` : id;
    if (!c.nr.trim()) unnamed.push(label);
    const area = Number.isFinite(c.area) && c.area > 0 ? `${de(c.area)} mm²` : '–';
    if (area === '–') noArea.push(label);
    const out = `Leitung ${Number.isFinite(c.area) && c.area > 0 ? cableText(c) : '(Querschnitt fehlt)'} zu ${c.name.trim() || id}`;
    const rcd = c.rcbo ? `${id} (FI/LS)` : c.rcd.trim();
    const add = (conductor: string, inside: string) => rows.push({ term: `${strip}:${++n}`, circuit: label, conductor, inside, outside: out, area });
    if (c.kind === '3') {
      for (const p of ['L1', 'L2', 'L3']) add(p, `${id}, Abgang ${p}`);
      add('N', rcd ? `N-Abgang von ${rcd}` : 'N-Schiene (ohne RCD)');
      notes.push(`${label}: N nur anklemmen, wenn die Leitung einen Neutralleiter hat (5-adrig).`);
    } else {
      const ph = c.phase !== 'auto' ? c.phase : b.assigned[c.id];
      if (!ph) noPhase.push(label);
      add(ph ? `L (${ph})` : 'L', `${id}, Abgang`);
      add('N', rcd ? `N-Abgang von ${rcd}` : 'N-Schiene (ohne RCD)');
    }
    add('PE', 'PE-Schiene');
  }
  if (unnamed.length) notes.push(`Ohne Betriebsmittelkennzeichen (z. B. F3): ${unnamed.join(', ')} – im Plan eintragen, damit Klemme und Sicherung zusammenpassen.`);
  if (noArea.length) notes.push(`Querschnitt fehlt: ${noArea.join(', ')}.`);
  if (noPhase.length) notes.push(`Außenleiter noch nicht festgelegt: ${noPhase.join(', ')}.`);
  notes.push('N eines Stromkreises gehört an den RCD, über den auch sein L läuft – sonst löst der RCD aus. Hier steht der RCD aus der Planung; vor dem Anklemmen am Gerät prüfen.');
  notes.push('Klemmenart (Reihenklemmen, Schienen), Reihenfolge und Beschriftung legt die Elektrofachkraft fest. Der Plan ersetzt keine Prüfung nach dem Anschließen.');
  return { strip, rows, notes };
}
