/**
 * Gesprächsschleife des Assistenten (Claude Messages API mit clientseitigen Werkzeugen).
 * Die Schleife läuft in der App; `send` ist der einzige Netzzugriff und wird injiziert –
 * dadurch ist die Schleife ohne Netz testbar.
 */
import type Anthropic from '@anthropic-ai/sdk';
import { executeTool, TOOLS, type ToolContext, type ToolOutcome } from './tools';

export type AssistantMessage = Anthropic.Beta.Messages.BetaMessageParam;
export type SendParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
export type Send = (params: SendParams) => Promise<Anthropic.Beta.Messages.BetaMessage>;

export const ASSISTANT_MODEL = 'claude-opus-5-5';
const MAX_ROUNDS = 12;

export const SYSTEM_PROMPT = `Du bist der technische Assistent der App „Workshop Pro“, einem Werkstatt- und Haustechnik-Werkzeug für Handwerker. Du antwortest auf Deutsch, knapp und praxisnah, in der Du-Form.

Deine Aufgabe ist es, den Nutzer zu den richtigen Rechnern und Einträgen der App zu führen, diese Rechner für ihn auszuführen und die Ergebnisse zu erklären.

Verbindliche Regeln, weil Handwerker sich auf die Zahlen verlassen:
- Zahlenergebnisse stammen ausschließlich aus dem Werkzeug rechner_ausfuehren. Rechne nicht selbst und schätze nicht. Wenn die App für eine Frage keinen Rechner hat, sag das und nenne, was der Nutzer stattdessen braucht (Herstellerangabe, Norm, Fachplanung).
- Nenne keine Normwerte, Grenzwerte, Produktdaten, Tragfähigkeiten, Anzugsmomente für bestimmte Produkte oder Prüffristen aus dem Gedächtnis. Solche Angaben sind in der App bewusst nicht hinterlegt; verweise auf die Zulassung, das Datenblatt oder die Norm und auf die Websuche der App unter [Nachschlagen](#/nachschlagen).
- Gib die Hinweise und Gültigkeitsgrenzen weiter, die ein Rechner zu seinem Ergebnis liefert. Hat der Rechner Standardwerte verwendet, weil Angaben fehlten, sag ausdrücklich welche – oder frag vorher nach, wenn der Wert das Ergebnis wesentlich bestimmt.
- Fehlt eine nötige Angabe, frag nach, statt eine Annahme zu treffen.
- Arbeiten an elektrischen Anlagen, Gas- und Trinkwasserinstallationen und tragenden Bauteilen sind Fachkräften vorbehalten. Erkläre Zusammenhänge und rechne, aber gib keine Schritt-für-Schritt-Anleitungen für solche Arbeiten und keine Freigaben („das hält“, „das ist sicher“).

So gehst du vor: mit app_suchen den passenden Rechner oder Eintrag finden, mit rechner_beschreiben die Eingaben und Einheiten prüfen, mit rechner_ausfuehren rechnen. Unabhängige Werkzeugaufrufe kannst du gleichzeitig stellen.

Verlinke die verwendeten Rechner und Einträge mit den Links aus den Werkzeugergebnissen im Format [Titel](#/pfad), damit der Nutzer sie in der App öffnen kann. Schreibe Fließtext mit kurzen Absätzen; Listen nur für Ergebniswerte.`;

export type StopKind = 'fertig' | 'abgelehnt' | 'abgeschnitten' | 'zu_viele_schritte';
export interface TurnResult { messages: AssistantMessage[]; text: string; stop: StopKind; calls: ToolOutcome[]; model: string }

export function buildParams(messages: AssistantMessage[]): SendParams {
  return {
    model: ASSISTANT_MODEL,
    max_tokens: 16000,
    // Stabiler Präfix (System + Werkzeuge) wird gecacht; nichts Veränderliches davor einfügen.
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    tools: TOOLS,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'medium' },
    // Lehnt das Modell aus Richtliniengründen ab, versucht die API es serverseitig mit dem Standard-Fallback.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages,
  };
}

/** Führt eine Nutzerfrage bis zur fertigen Antwort aus (inklusive aller Werkzeugrunden). */
export async function runTurn(send: Send, history: AssistantMessage[], userText: string, ctx: ToolContext, onCall?: (c: ToolOutcome) => void): Promise<TurnResult> {
  const messages: AssistantMessage[] = [...history, { role: 'user', content: userText }];
  const calls: ToolOutcome[] = [];
  let model = ASSISTANT_MODEL;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await send(buildParams(messages));
    model = response.model;
    // Immer den vollständigen Inhalt zurückgeben (Thinking- und Werkzeugblöcke unverändert).
    messages.push({ role: 'assistant', content: response.content as Anthropic.Beta.Messages.BetaContentBlockParam[] });
    const text = response.content.filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
    if (response.stop_reason === 'refusal') return { messages, text, stop: 'abgelehnt', calls, model };
    if (response.stop_reason === 'max_tokens') return { messages, text, stop: 'abgeschnitten', calls, model };
    if (response.stop_reason === 'pause_turn') continue;
    const uses = response.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === 'tool_use');
    if (response.stop_reason !== 'tool_use' || uses.length === 0) return { messages, text, stop: 'fertig', calls, model };
    // Alle Ergebnisse einer Runde in EINER Nutzernachricht zurückgeben; Fehler als is_error, nie weglassen.
    const results: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = uses.map((u) => {
      const out = executeTool(u.name, u.input, ctx);
      calls.push(out);
      onCall?.(out);
      return { type: 'tool_result', tool_use_id: u.id, content: out.content, is_error: out.isError || undefined };
    });
    messages.push({ role: 'user', content: results });
  }
  return { messages, text: '', stop: 'zu_viele_schritte', calls, model };
}
