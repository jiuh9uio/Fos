// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { operate, RAIL, simulate, SWITCH_CIRCUITS, switchCircuit, terminals, VIEW, type SwState } from '../calc/switchWiring';
import { ElektroSwitches } from '../modules/ElektroSwitches';
import { search } from '../modules/searchIndex';

afterEach(cleanup);
const C = (id: string) => switchCircuit(id)!;
const on = (id: string, s: SwState, lamp = 'E1') => simulate(C(id), s).lamps[lamp];

describe('Lichtschaltungen: Durchgangsrechnung', () => {
  it('es gibt neun Schaltungen, jede mit Lampe, N und PE an der Lampe', () => {
    expect(SWITCH_CIRCUITS.map((c) => c.id)).toEqual(['aus', 'serie', 'wechsel', 'kreuz', 'taster', 'melder', 'steckdose', 'kontroll', 'dimmer']);
    for (const c of SWITCH_CIRCUITS) for (const d of c.devices.filter((x) => x.kind === 'lampe')) {
      expect(c.wires.some((w) => w.from === `${d.id}.N` && w.to === 'N' && w.role === 'N'), c.id).toBe(true);
      expect(c.wires.some((w) => w.from === `${d.id}.PE` && w.to === 'PE' && w.role === 'PE'), c.id).toBe(true);
    }
  });
  it('in keiner Stellung entsteht ein Kurzschluss, und nie wird der Neutralleiter geschaltet', () => {
    for (const c of SWITCH_CIRCUITS) {
      const sw = c.devices.filter((d) => d.kind !== 'lampe');
      for (let m = 0; m < 4 ** sw.length; m++) {
        const s: SwState = {}; sw.forEach((d, i) => { s[d.id] = (m >> (2 * i)) & (d.kind === 'serie' ? 3 : 1); });
        expect(simulate(c, s).short, `${c.id} ${JSON.stringify(s)}`).toBe(false);
      }
      for (const w of c.wires.filter((x) => x.role === 'N' || x.role === 'PE')) expect(['N', 'PE']).toContain(w.to);
    }
  });
  it('jeder Draht beginnt und endet auf einer Klemme oder Schiene – auch in der Zeichnung', () => {
    for (const c of SWITCH_CIRCUITS) {
      const pos = new Map(c.devices.flatMap((d) => terminals(d).map((t) => [t.id, [t.x, t.y]] as const)));
      const onWire = (p: readonly number[]) => c.wires.some((w) => w.pts.some((q, i) => i > 0 && ((q[0] === w.pts[i - 1][0] && p[0] === q[0] && (p[1] - q[1]) * (p[1] - w.pts[i - 1][1]) <= 0) || (q[1] === w.pts[i - 1][1] && p[1] === q[1] && (p[0] - q[0]) * (p[0] - w.pts[i - 1][0]) <= 0))));
      for (const w of c.wires) {
        const ends = [[w.from, w.pts[0]], [w.to, w.pts[w.pts.length - 1]]] as const;
        for (const [id, p] of ends) {
          if (id === 'L' || id === 'N' || id === 'PE') { expect(p[1], `${c.id} ${id}`).toBe(RAIL[id]); continue; }
          const t = pos.get(id); expect(t, `${c.id} ${id}`).toBeDefined();
          // direkt auf der Klemme oder als Abzweig auf einem Draht
          expect((t![0] === p[0] && t![1] === p[1]) || onWire(p), `${c.id} ${w.from}→${w.to}`).toBe(true);
        }
        for (let i = 1; i < w.pts.length; i++) expect(w.pts[i][0] === w.pts[i - 1][0] || w.pts[i][1] === w.pts[i - 1][1], `${c.id} schräg`).toBe(true);
        for (const p of w.pts) { expect(p[0]).toBeLessThanOrEqual(VIEW.w); expect(p[1]).toBeLessThanOrEqual(VIEW.h); }
      }
    }
  });
  it('Ausschaltung: an nur bei geschlossenem Schalter', () => {
    expect(on('aus', {})).toBe(false);
    expect(on('aus', { S1: 1 })).toBe(true);
  });
  it('Serienschaltung: jede Wippe schaltet nur ihre Lampe', () => {
    for (let p = 0; p < 4; p++) { expect(on('serie', { S1: p }, 'E1')).toBe(!!(p & 1)); expect(on('serie', { S1: p }, 'E2')).toBe(!!(p & 2)); }
  });
  it('Wechselschaltung: jeder Schalter schaltet um, egal wie der andere steht', () => {
    for (const a of [0, 1]) for (const b of [0, 1]) {
      expect(on('wechsel', { S1: a, S2: b })).toBe(a === b);
      expect(on('wechsel', { S1: 1 - a, S2: b })).toBe(!on('wechsel', { S1: a, S2: b }));
      expect(on('wechsel', { S1: a, S2: 1 - b })).toBe(!on('wechsel', { S1: a, S2: b }));
    }
  });
  it('Kreuzschaltung: jeder der drei Schalter schaltet in jeder Stellung um', () => {
    for (let m = 0; m < 8; m++) {
      const s = { S1: m & 1, S2: (m >> 1) & 1, S3: (m >> 2) & 1 };
      const base = on('kreuz', s);
      expect(base).toBe((s.S1 + s.S2 + s.S3) % 2 === 0);
      for (const k of ['S1', 'S2', 'S3'] as const) expect(on('kreuz', { ...s, [k]: 1 - s[k] })).toBe(!base);
    }
  });
  it('Tasterschaltung: jeder Tasterdruck schaltet um; ohne Druck bekommt die Spule keine Spannung', () => {
    const c = C('taster');
    expect(simulate(c, {}).coil).toBe(false);
    expect(simulate(c, { T2: 1 }).coil).toBe(true);
    let s: SwState = {};
    s = operate(c, s, 'T1'); expect(simulate(c, s).lamps.E1).toBe(true);
    s = operate(c, s, 'T2'); expect(simulate(c, s).lamps.E1).toBe(false);
    s = operate(c, s, 'T2'); expect(simulate(c, s).lamps.E1).toBe(true);
    expect(s.T1 ?? 0).toBe(0);
  });
  it('Bedienen: Schalter kippen, Wippen einzeln', () => {
    expect(operate(C('aus'), {}, 'S1')).toEqual({ S1: 1 });
    expect(operate(C('serie'), { S1: 1 }, 'S1', 2)).toEqual({ S1: 3 });
    expect(operate(C('aus'), {}, 'gibtsnicht')).toEqual({});
  });
  it('im Bild beginnt jede Schaltung mit Lampe aus', () => {
    for (const c of SWITCH_CIRCUITS) expect(Object.values(simulate(c, c.start ?? {}).lamps).some(Boolean), c.id).toBe(false);
  });
  it('Texte: grün-gelb und „L schalten“ werden genannt', () => {
    expect(C('aus').traps.join(' ')).toContain('nie den Neutralleiter');
    expect(C('wechsel').traps.join(' ')).toContain('grün-gelbe');
    expect(C('taster').traps.join(' ')).toContain('Anschlussbild des Herstellers');
  });
});

describe('Lichtschalter anschließen: Oberfläche', () => {
  it('Auswahl zeigt das Schaltbild; Antippen schaltet die Lampe', () => {
    const { container } = render(<ElektroSwitches />);
    expect(container.querySelectorAll('[data-sw-choice]')).toHaveLength(9);
    expect(container.querySelector('[data-sw-svg]')).toBeNull();
    fireEvent.click(container.querySelector('[data-sw-choice="wechsel"]')!);
    const lamp = () => container.querySelector('[data-sw-lamp="E1"]')!.getAttribute('data-sw-on');
    expect(lamp()).toBe('0');
    fireEvent.click(container.querySelector('[data-sw-device="S2"] rect')!);
    expect(lamp()).toBe('1');
    fireEvent.click(container.querySelector('[data-sw-device="S1"] rect')!);
    expect(lamp()).toBe('0');
    expect(container.querySelector('[data-sw-card]')!.textContent).toContain('Spannungsfreiheit');
    expect(container.querySelector('[data-sw-card]')!.textContent).toContain('ersetzt keine Messung');
    fireEvent.click(container.querySelector('[data-sw-choice="taster"]')!);
    expect(lamp()).toBe('0');
    fireEvent.click(container.querySelector('[data-sw-device="T2"] rect')!);
    expect(lamp()).toBe('1');
  });
  it('ist über die Suche zu finden', () => {
    expect(search('Wechselschaltung').some((e) => e.path === '/elektro?reiter=schalter')).toBe(true);
    expect(search('Lichtschalter verkabeln').some((e) => e.path === '/elektro?reiter=schalter')).toBe(true);
  });
});

describe('Weitere Schaltungen', () => {
  it('Bewegungsmelder: Lampe nur bei erkannter Bewegung, kein Kurzschluss', () => {
    const c = switchCircuit('melder')!;
    expect(simulate(c, {}).lamps.E1).toBe(false);
    const on = operate(c, {}, 'B1');
    expect(simulate(c, on).lamps.E1).toBe(true);
    expect(simulate(c, on).short).toBe(false);
    expect(simulate(c, operate(c, on, 'B1')).lamps.E1).toBe(false);
  });
  it('Steckdose unter dem Schalter: Steckdose hat immer Spannung, Schalter schaltet nur die Lampe', () => {
    const c = switchCircuit('steckdose')!;
    const off = simulate(c, {}), on = simulate(c, operate(c, {}, 'S1'));
    expect(off.live.has('X1.L')).toBe(true);
    expect(off.lamps.E1).toBe(false);
    expect(on.live.has('X1.L')).toBe(true);
    expect(on.lamps.E1).toBe(true);
    expect(on.short).toBe(false);
    expect(operate(c, {}, 'X1')).toEqual({});
  });
});

describe('Kontrollschalter und Dimmer', () => {
  it('Kontrolllampe leuchtet genau dann, wenn die Lampe an ist – und nur mit N an der Schalterstelle', () => {
    const c = switchCircuit('kontroll')!;
    expect(simulate(c, {}).pilots.S1).toBe(false);
    const on = simulate(c, operate(c, {}, 'S1'));
    expect(on.lamps.E1).toBe(true);
    expect(on.pilots.S1).toBe(true);
    expect(on.short).toBe(false);
    const ohneN = { ...c, wires: c.wires.filter((w) => w.from !== 'S1.N') };
    expect(simulate(ohneN, { S1: 1 }).pilots.S1).toBe(false);
    expect(simulate(ohneN, { S1: 1 }).lamps.E1).toBe(true);
    expect(c.traps.join(' ')).toMatch(/Orientierungslicht/);
  });
  it('Dimmer: Ein/Aus wie Ausschaltung, Hinweise ohne erfundene Lastwerte', () => {
    const c = switchCircuit('dimmer')!;
    expect(simulate(c, {}).lamps.E1).toBe(false);
    expect(simulate(c, operate(c, {}, 'S1')).lamps.E1).toBe(true);
    const text = [...c.needs, ...c.traps].join(' ');
    expect(text).toMatch(/dimmbar/);
    expect(text).not.toMatch(/\d+\s*W\b/);
  });
  it('Oberfläche: Kontrolllampe im Bild geht mit an', () => {
    const { container } = render(<ElektroSwitches />);
    fireEvent.click(container.querySelector('[data-sw-choice="kontroll"]')!);
    expect(container.querySelector('[data-sw-pilot]')!.getAttribute('data-sw-pilot')).toBe('0');
    fireEvent.click(container.querySelector('[data-sw-device="S1"] rect')!);
    expect(container.querySelector('[data-sw-pilot]')!.getAttribute('data-sw-pilot')).toBe('1');
    expect(container.querySelector('[data-sw-lamp="E1"]')!.getAttribute('data-sw-on')).toBe('1');
  });
});
