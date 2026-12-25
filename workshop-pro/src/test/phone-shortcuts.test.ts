import { describe, expect, it } from 'vitest';
import { shortcutRecipes } from '../calc/phoneShortcuts';

const URL0 = 'http://192.168.178.20:47781/h/0123456789abcdef0123456789abcdef/';
describe('Siri-Kurzbefehle', () => {
  it('Adressen und Inhalte passen zu den Endpunkten der Handy-Seite', () => {
    const r = shortcutRecipes(URL0 + '#raum=x', { roomId: 'r1', meterId: 'm1' });
    expect(r.map((x) => x.id)).toEqual(['zaehler', 'mangel', 'geprueft', 'oeffnen']);
    expect(r[0].url).toBe('http://192.168.178.20:47781/h/0123456789abcdef0123456789abcdef/zaehler');
    expect(r[0].body).toContain('"meterId": "m1"'); expect(r[0].body).toContain('value'); expect(r[0].body).toContain('date');
    expect(r[1].body).toContain('"roomId": "r1"'); expect(r[1].body).toContain('"urgent": false');
    expect(r.filter((x) => x.post).every((x) => x.steps.some((s) => s.includes('X-FOS')))).toBe(true);
    expect(r[3]).toMatchObject({ post: false, url: URL0 });
  });
  it('ohne Raum und Zähler bleibt nur „Seite öffnen“', () => {
    expect(shortcutRecipes(URL0, {}).map((x) => x.id)).toEqual(['oeffnen']);
  });
});

describe('Kurzbefehl „Gerät ansehen“', () => {
  it('öffnet die Handy-Seite mit vorgewähltem Gerät (nur ansehen, kein POST)', () => {
    const r = shortcutRecipes(URL0, { assetId: 'ger_1' }).find((x) => x.id === 'geraet')!;
    expect(r).toMatchObject({ post: false, url: `${URL0.replace(/\/$/, '')}/#geraet=ger_1` });
  });
});
