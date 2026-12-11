import { describe, expect, it } from 'vitest';
import { ASSISTANT_MODEL, buildParams, runTurn, SYSTEM_PROMPT, type Send } from './loop';
import { executeTool, TOOLS } from './tools';

const ctx = { assets: [], shareInventory: false };
type Msg = Awaited<ReturnType<Send>>;
const msg = (content: unknown[], stop: string): Msg => ({ id: 'm', type: 'message', role: 'assistant', model: ASSISTANT_MODEL, content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }) as unknown as Msg;

describe('Assistent: Werkzeuge rechnen mit der App-Logik', () => {
  it('Suche liefert Rechner mit rechner_id und Link', () => {
    const r = executeTool('app_suchen', { anfrage: 'taupunkt' }, ctx);
    expect(r.isError).toBe(false);
    expect(r.content).toMatch(/rechner_id: haustechnik\/taupunkt/);
    expect(r.content).toMatch(/Link: #\/haustechnik\?rechner=taupunkt/);
    expect(executeTool('app_suchen', { anfrage: 'xyzgibtesnicht' }, ctx).content).toMatch(/Keine Treffer/);
    expect(executeTool('app_suchen', {}, ctx).isError).toBe(true);
  });
  it('Beschreibung nennt Schlüssel, Einheiten und Standardwerte', () => {
    const r = executeTool('rechner_beschreiben', { rechner_id: 'haustechnik/spannungsfall' }, ctx);
    expect(r.content).toMatch(/- l: Einfache Leitungslänge \[m\], Standard 20/);
    expect(r.content).toMatch(/Auswahl: 1 = Wechselstrom/);
    expect(executeTool('rechner_beschreiben', { rechner_id: 'gibt/esnicht' }, ctx).isError).toBe(true);
  });
  it('Ausführen liefert dasselbe Ergebnis wie die Oberfläche (20 m, 16 A, 1,5 mm² → 3,31 %)', () => {
    const r = executeTool('rechner_ausfuehren', { rechner_id: 'haustechnik/spannungsfall', werte: { ph: 1, l: 20, i: 16, a: 1.5, k: 56, cos: 1 } }, ctx);
    expect(r.isError).toBe(false);
    expect(r.content).toMatch(/Spannungsfall: 3,31 %/);
    expect(r.content).toMatch(/Rechenweg/);
    expect(r.content).not.toMatch(/Standardwerten gerechnet/);
    // Der Link trägt die Werte mit: der Rechner öffnet sich mit genau diesem Ergebnis
    expect(r.link!.startsWith('/haustechnik?rechner=spannungsfall&werte=')).toBe(true);
    expect(JSON.parse(decodeURIComponent(r.link!.split('&werte=')[1]))).toEqual({ ph: 1, l: 20, i: 16, a: 1.5, k: 56, cos: 1 });
  });
  it('Fehlende Angaben werden als Standardwerte ausgewiesen; Unsinn wird abgelehnt', () => {
    const d = executeTool('rechner_ausfuehren', { rechner_id: 'haustechnik/spannungsfall', werte: { l: 35 } }, ctx);
    expect(d.content).toMatch(/ACHTUNG – mit Standardwerten gerechnet/);
    expect(executeTool('rechner_ausfuehren', { rechner_id: 'haustechnik/spannungsfall', werte: { laenge: 35 } }, ctx)).toMatchObject({ isError: true });
    expect(executeTool('rechner_ausfuehren', { rechner_id: 'haustechnik/spannungsfall', werte: { l: 'zwanzig' } }, ctx).isError).toBe(true);
    expect(executeTool('rechner_ausfuehren', { rechner_id: 'haustechnik/spannungsfall', werte: { l: -5 } }, ctx).content).toMatch(/abgelehnt/);
    expect(executeTool('rechner_ausfuehren', { rechner_id: 'haustechnik/spannungsfall' }, ctx).isError).toBe(true);
    expect(executeTool('gibtsnicht', {}, ctx).isError).toBe(true);
  });
  it('Inventardaten nur nach Freigabe', () => {
    expect(executeTool('wartung_uebersicht', {}, ctx).content).toMatch(/nicht freigegeben/);
    expect(executeTool('wartung_uebersicht', {}, { assets: [], shareInventory: true }).content).toMatch(/keine Geräte/);
  });
});

describe('Assistent: Gesprächsschleife', () => {
  it('Anfrage: aktuelles Modell, adaptives Denken, Fallback, stabiler gecachter Präfix, kein erzwungenes Werkzeug', () => {
    const p = buildParams([{ role: 'user', content: 'Hallo' }]);
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.thinking).toEqual({ type: 'adaptive' });
    expect(p.fallbacks).toBe('default');
    expect(p.betas).toContain('server-side-fallback-2026-07-01');
    expect(p).not.toHaveProperty('tool_choice');
    expect(p).not.toHaveProperty('temperature');
    expect(JSON.stringify(buildParams([]).system)).toBe(JSON.stringify(p.system));
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/); // nichts Veränderliches im Präfix
    for (const t of TOOLS.filter((x) => x.strict)) expect((t.input_schema as { additionalProperties?: boolean }).additionalProperties).toBe(false);
  });
  it('Werkzeugrunde: parallele Aufrufe → ein Nutzerbeitrag mit allen Ergebnissen → Antwort', async () => {
    const sent: unknown[] = [];
    const replies = [
      msg([{ type: 'thinking', thinking: '', signature: 's' }, { type: 'tool_use', id: 'a', name: 'app_suchen', input: { anfrage: 'taupunkt' } }, { type: 'tool_use', id: 'b', name: 'rechner_ausfuehren', input: { rechner_id: 'gibt/esnicht', werte: {} } }], 'tool_use'),
      msg([{ type: 'text', text: 'Der Taupunkt …' }], 'end_turn'),
    ];
    const send: Send = async (p) => { sent.push(structuredClone(p.messages)); return replies.shift()!; };
    const r = await runTurn(send, [], 'Taupunkt bei 20 °C und 50 %?', ctx);
    expect(r.stop).toBe('fertig');
    expect(r.text).toBe('Der Taupunkt …');
    expect(r.calls).toHaveLength(2);
    const second = sent[1] as { role: string; content: unknown }[];
    expect(second.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    // Assistentenbeitrag unverändert inkl. Thinking-Block; beide Ergebnisse in einer Nachricht, Fehler markiert
    expect((second[1].content as { type: string }[]).map((b) => b.type)).toEqual(['thinking', 'tool_use', 'tool_use']);
    const results = second[2].content as { tool_use_id: string; is_error?: boolean }[];
    expect(results.map((x) => x.tool_use_id)).toEqual(['a', 'b']);
    expect(results[1].is_error).toBe(true);
    expect(results[0].is_error).toBeUndefined();
  });
  it('Ablehnung, abgeschnittene Antwort und Endlosschleife werden sauber beendet', async () => {
    expect((await runTurn(async () => msg([], 'refusal'), [], 'x', ctx)).stop).toBe('abgelehnt');
    expect((await runTurn(async () => msg([{ type: 'text', text: 'halb' }], 'max_tokens'), [], 'x', ctx)).stop).toBe('abgeschnitten');
    let n = 0;
    const loop: Send = async () => { n++; return msg([{ type: 'tool_use', id: `t${n}`, name: 'app_suchen', input: { anfrage: 'holz' } }], 'tool_use'); };
    const r = await runTurn(loop, [], 'x', ctx);
    expect(r.stop).toBe('zu_viele_schritte');
    expect(n).toBe(12);
  });
  it('Netzfehler werden nicht verschluckt', async () => {
    await expect(runTurn(async () => { throw new Error('offline'); }, [], 'x', ctx)).rejects.toThrow('offline');
  });
});
