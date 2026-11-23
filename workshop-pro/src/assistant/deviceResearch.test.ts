import { describe, expect, it } from 'vitest';
import { buildResearchParams, researchPrompt, runResearch } from './deviceResearch';
import type { Send } from './loop';

type Msg = Awaited<ReturnType<Send>>;
const device = { manufacturer: 'Miele', model: 'G 7100 SC', serial: '12/345', problem: 'Fehler F78' };
const reply = (content: unknown[], stop_reason: string): Msg => ({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } as unknown as Msg);
const hit = (url: string, title: string) => ({ type: 'web_search_result', url, title, encrypted_content: 'x', page_age: null });

describe('Geräterecherche', () => {
  it('Anfrage: aktuelles Websuche-Werkzeug mit Obergrenze, adaptives Denken, Fallback', () => {
    const p = buildResearchParams([{ role: 'user', content: 'x' }]);
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.tools).toEqual([{ type: 'web_search_20260209', name: 'web_search', max_uses: 6 }]);
    expect(p.thinking).toEqual({ type: 'adaptive' });
    expect(p.fallbacks).toBe('default');
  });

  it('Auftrag enthält nur die eingetragenen Angaben', () => {
    expect(researchPrompt(device)).toBe('Hersteller: Miele\nModell / Typ: G 7100 SC\nSeriennummer: 12/345\nFehlerbild oder Fehlercode: Fehler F78');
    expect(researchPrompt({ ...device, serial: '', problem: '' })).toContain('Kein Fehlerbild angegeben');
  });

  it('sammelt Text und Quellen aus Treffern und Zitaten, ohne Dubletten', async () => {
    const send: Send = async () => reply([
      { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'Miele G 7100 F78' } },
      { type: 'web_search_tool_result', tool_use_id: 's1', content: [hit('https://www.miele.de/a', 'Anleitung'), hit('javascript:alert(1)', 'böse')] },
      { type: 'text', text: 'Kurz gesagt: Umwälzpumpe.', citations: [{ type: 'web_search_result_location', url: 'https://www.miele.de/a', title: 'Anleitung', cited_text: 'F78', encrypted_index: 'i' }, { type: 'web_search_result_location', url: 'https://forum.example/t', title: null, cited_text: 'x', encrypted_index: 'j' }] },
    ], 'end_turn');
    const r = await runResearch(send, device);
    expect(r.stop).toBe('fertig');
    expect(r.text).toBe('Kurz gesagt: Umwälzpumpe.');
    expect(r.searches).toBe(1);
    expect(r.sources).toEqual([{ url: 'https://www.miele.de/a', title: 'Anleitung' }, { url: 'https://forum.example/t', title: 'https://forum.example/t' }]);
  });

  it('setzt einen pausierten Durchlauf unverändert fort', async () => {
    const seen: number[] = [];
    const paused = [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: {} }];
    const send: Send = async (p) => {
      seen.push(p.messages.length);
      return seen.length === 1 ? reply(paused, 'pause_turn') : reply([{ type: 'text', text: 'Fertig.', citations: null }], 'end_turn');
    };
    const r = await runResearch(send, device);
    expect(seen).toEqual([1, 2]);
    expect(r.text).toBe('Fertig.');
    expect(r.stop).toBe('fertig');
  });

  it('meldet Suchfehler, Ablehnung und Abbruch; endlose Pausen werden begrenzt', async () => {
    const err: Send = async () => reply([{ type: 'web_search_tool_result', tool_use_id: 's', content: { type: 'web_search_tool_result_error', error_code: 'max_uses_exceeded' } }, { type: 'text', text: 'Teilweise.', citations: null }], 'end_turn');
    expect((await runResearch(err, device)).searchError).toBe('max_uses_exceeded');
    expect((await runResearch(async () => reply([], 'refusal'), device)).stop).toBe('abgelehnt');
    expect((await runResearch(async () => reply([{ type: 'text', text: 'abg', citations: null }], 'max_tokens'), device)).stop).toBe('abgeschnitten');
    let n = 0;
    const loop: Send = async () => { n++; return reply([], 'pause_turn'); };
    expect((await runResearch(loop, device)).stop).toBe('zu_lang');
    expect(n).toBe(6);
    await expect(runResearch(err, { manufacturer: '', model: ' ', serial: '', problem: 'x' })).rejects.toThrow();
  });
});
