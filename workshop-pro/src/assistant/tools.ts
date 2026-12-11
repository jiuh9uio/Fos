/**
 * Werkzeuge des KI-Assistenten. Der Assistent darf Zahlen nur über diese Werkzeuge erzeugen:
 * `rechner_ausfuehren` ruft dieselbe geprüfte Rechenlogik (runCalc) auf wie die Oberfläche.
 * Alle Funktionen sind rein und ohne Netz – die Ausführung findet lokal in der App statt.
 */
import type Anthropic from '@anthropic-ai/sdk';
import { dueList, today } from '../calc/maintenance';
import { runCalc } from '../core/calcdef';
import { fmt } from '../core/num';
import { allCalcs, search } from '../modules/searchIndex';
import { calcLink } from '../ui/useCalcParam';
import { LOG_LABEL, openIssues, type Asset } from '../store/assets';

export type ToolDef = Anthropic.Beta.Messages.BetaTool;

export const TOOLS: ToolDef[] = [
  {
    name: 'app_suchen',
    description: 'Durchsucht die App nach Rechnern, Materialien, Normverweisen, Holzverbindungen, Schrauben, Dübeln, Diagnosebäumen und Modulen. Liefert Treffer mit Link in die App; bei Rechnern zusätzlich die rechner_id. Vor jeder fachlichen Antwort verwenden, um den passenden Rechner oder Eintrag zu finden.',
    strict: true,
    input_schema: { type: 'object', properties: { anfrage: { type: 'string', description: 'Suchwörter auf Deutsch, z. B. „Taupunkt“ oder „Spannungsfall Leitung“' } }, required: ['anfrage'], additionalProperties: false },
  },
  {
    name: 'rechner_beschreiben',
    description: 'Liefert zu einer rechner_id die Formeln, alle Eingaben (Schlüssel, Bezeichnung, Einheit, Standardwert, zulässiger Bereich, Auswahloptionen). Vor rechner_ausfuehren aufrufen, um die richtigen Schlüssel und Einheiten zu kennen.',
    strict: true,
    input_schema: { type: 'object', properties: { rechner_id: { type: 'string', description: 'ID aus app_suchen, Form „modul/id“' } }, required: ['rechner_id'], additionalProperties: false },
  },
  {
    name: 'rechner_ausfuehren',
    description: 'Führt einen Rechner der App mit den angegebenen Werten aus und liefert Ergebnisse, Rechenschritte und Hinweise. Die einzige zulässige Quelle für Zahlenergebnisse. Nicht angegebene Eingaben erhalten den Standardwert des Rechners (wird im Ergebnis ausgewiesen). Längen in mm, Winkel in Grad, sonst die Einheit laut rechner_beschreiben.',
    input_schema: {
      type: 'object',
      properties: { rechner_id: { type: 'string' }, werte: { type: 'object', description: 'Eingabeschlüssel → Zahl, z. B. {"t": 20, "rf": 50}', additionalProperties: { type: 'number' } } },
      required: ['rechner_id', 'werte'],
    },
  },
  {
    name: 'wartung_uebersicht',
    description: 'Liefert den Stand aus dem Inventar des Nutzers: fällige und überfällige Wartungen, offene Mängel und die jüngsten Historieneinträge. Nur verwenden, wenn der Nutzer nach seinen Geräten, Wartungen oder Berichten fragt.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
];

export interface ToolContext { assets: Asset[]; shareInventory: boolean }
export interface ToolOutcome { content: string; isError: boolean; summary: string; link?: string }

const unit = (i: { kind: string; unit?: string }) => i.unit ?? ({ length: 'mm', angle: '°', mass: 'kg', percent: '%', money: '€', area: 'mm²', volume: 'mm³' } as Record<string, string>)[i.kind] ?? '';

export function executeTool(name: string, input: unknown, ctx: ToolContext): ToolOutcome {
  const arg = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const fail = (content: string): ToolOutcome => ({ content, isError: true, summary: 'Fehler' });
  switch (name) {
    case 'app_suchen': {
      if (typeof arg.anfrage !== 'string' || !arg.anfrage.trim()) return fail('Parameter „anfrage“ fehlt.');
      const hits = search(arg.anfrage, 12);
      if (!hits.length) return { content: 'Keine Treffer. Andere Suchwörter versuchen; wenn es nichts gibt, dem Nutzer sagen, dass die App dazu keinen Eintrag hat.', isError: false, summary: `Suche „${arg.anfrage}“: keine Treffer` };
      const lines = hits.map((h) => {
        const calc = h.kind === 'Rechner' ? allCalcs().find((c) => c.path === h.path) : undefined;
        return `- [${h.kind}] ${h.title} (${h.sub}) | Link: #${h.path}${calc ? ` | rechner_id: ${calc.key}` : ''}`;
      });
      return { content: lines.join('\n'), isError: false, summary: `Suche „${arg.anfrage}“: ${hits.length} Treffer` };
    }
    case 'rechner_beschreiben': {
      const c = allCalcs().find((x) => x.key === arg.rechner_id);
      if (!c) return fail(`Unbekannte rechner_id „${String(arg.rechner_id)}“. Gültige IDs liefert app_suchen.`);
      const inputs = c.def.inputs.map((i) => `- ${i.key}: ${i.label} [${unit(i) || 'ohne Einheit'}], Standard ${i.default}${i.min !== undefined ? `, ${i.minExclusive ? '>' : '≥'} ${i.min}` : ''}${i.max !== undefined ? `, ≤ ${i.max}` : ''}${i.integer ? ', ganzzahlig' : ''}${i.options ? `, Auswahl: ${i.options.map((o) => `${o.value} = ${o.label}`).join('; ')}` : ''}`);
      return { content: `${c.def.title} (${c.module})\n${c.def.description ?? ''}\nFormeln:\n${c.def.formula.join('\n')}\nEingaben:\n${inputs.join('\n')}\nLink: #${c.path}`, isError: false, summary: `Rechner „${c.def.title}“ angesehen`, link: c.path };
    }
    case 'rechner_ausfuehren': {
      const c = allCalcs().find((x) => x.key === arg.rechner_id);
      if (!c) return fail(`Unbekannte rechner_id „${String(arg.rechner_id)}“. Gültige IDs liefert app_suchen.`);
      const werte = arg.werte;
      if (!werte || typeof werte !== 'object' || Array.isArray(werte)) return fail('Parameter „werte“ muss ein Objekt Schlüssel → Zahl sein.');
      const keys = c.def.inputs.map((i) => i.key);
      const unknown = Object.keys(werte).filter((k) => !keys.includes(k));
      if (unknown.length) return fail(`Unbekannte Eingaben: ${unknown.join(', ')}. Gültig sind: ${keys.join(', ')}.`);
      const notNumber = Object.entries(werte).filter(([, v]) => typeof v !== 'number' || !Number.isFinite(v)).map(([k]) => k);
      if (notNumber.length) return fail(`Diese Eingaben sind keine gültigen Zahlen: ${notNumber.join(', ')}.`);
      const values: Record<string, number> = {};
      const defaulted: string[] = [];
      for (const i of c.def.inputs) {
        if (i.key in werte) values[i.key] = (werte as Record<string, number>)[i.key];
        else { values[i.key] = i.default; defaulted.push(`${i.label} = ${i.default} ${unit(i)}`.trim()); }
      }
      const r = runCalc(c.def, values);
      if (!r.ok) return fail(`Der Rechner hat die Eingaben abgelehnt: ${r.errors.join(' ')}`);
      const out = r.outputs.map((o) => `- ${o.label}: ${fmt(o.value, o.decimals ?? 3)} ${unit(o)}`.trim());
      return {
        content: `Ergebnis aus dem Rechner „${c.def.title}“:\n${out.join('\n')}\nRechenweg:\n${r.steps.join('\n')}${r.notes?.length ? `\nHinweise des Rechners (dem Nutzer weitergeben):\n${r.notes.join('\n')}` : ''}${defaulted.length ? `\nACHTUNG – mit Standardwerten gerechnet, weil nicht angegeben: ${defaulted.join('; ')}. Dem Nutzer ausdrücklich sagen.` : ''}\nLink: #${c.path}`,
        isError: false, summary: `Gerechnet: ${c.def.title}${defaulted.length ? ` – Achtung: nicht angegeben, deshalb Beispielwert verwendet: ${defaulted.join('; ')}` : ''}`, link: calcLink(c.path, values), // Link öffnet den Rechner mit genau diesen Werten
      };
    }
    case 'wartung_uebersicht': {
      if (!ctx.shareInventory) return { content: 'Der Nutzer hat die Weitergabe von Inventardaten an den Assistenten nicht freigegeben. Ihm sagen, dass er das auf der Assistenten-Seite einschalten kann.', isError: false, summary: 'Inventar nicht freigegeben' };
      if (!ctx.assets.length) return { content: 'Im Inventar sind keine Geräte angelegt.', isError: false, summary: 'Inventar leer' };
      const due = dueList(ctx.assets, today()).filter((d) => d.info.status !== 'ok').slice(0, 25);
      const issues = ctx.assets.flatMap((a) => openIssues(a).map((l) => `- ${a.code} ${a.name}: ${l.date} ${l.text}`)).slice(0, 25);
      const recent = ctx.assets.flatMap((a) => a.log.map((l) => ({ a, l }))).sort((x, y) => y.l.date.localeCompare(x.l.date)).slice(0, 20)
        .map(({ a, l }) => `- ${l.date} ${a.code} ${a.name} [${LOG_LABEL[l.type]}] ${l.text}${l.measurements ? ` | Messwerte: ${l.measurements}` : ''}${l.cost ? ` | ${fmt(l.cost, 2)} €` : ''}`);
      return {
        content: `Geräte gesamt: ${ctx.assets.length}\nFällige Aufgaben:\n${due.map((d) => `- ${d.asset.code} ${d.asset.name}: ${d.task.title} – ${d.info.status}${d.info.nextDue ? `, fällig ${d.info.nextDue}` : ''}`).join('\n') || '- keine'}\nOffene Mängel:\n${issues.join('\n') || '- keine'}\nJüngste Historie:\n${recent.join('\n') || '- keine'}`,
        isError: false, summary: 'Inventar und Wartungsstand gelesen', link: '/inventar',
      };
    }
    default:
      return fail(`Unbekanntes Werkzeug „${name}“.`);
  }
}
