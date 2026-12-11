import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { addDevice, connect, fromCircuit, removeDevice, schematicHints, toCircuit, type Schematic } from '../calc/schematic';
import { operate, simulate, SWITCH_CIRCUITS } from '../calc/switchWiring';
import { ElektroSchematic } from '../modules/ElektroSchematic';
import { schematicStore } from '../store/schematics';

afterEach(() => { cleanup(); localStorage.clear(); schematicStore.set([]); });
const ok = (r: Schematic | { error: string }) => { if ('error' in r) throw new Error(r.error); return r; };

describe('Schaltplan-Editor: Logik', () => {
  it('Ausschaltung selbst gebaut: Lampe leuchtet nur bei geschlossenem Schalter, Hinweise verschwinden', () => {
    let s: Schematic = { id: 'x', name: 't', devices: [], wires: [] };
    s = addDevice(addDevice(s, 'aus'), 'lampe');
    expect(s.devices.map((d) => d.id)).toEqual(['S1', 'E1']);
    expect(schematicHints(s).join(' ')).toMatch(/PE fehlt/);
    s = ok(connect(s, 'L', 'S1.L'));
    expect(s.wires[0]).toEqual({ from: 'S1.L', to: 'L', role: 'L' });
    s = ok(connect(s, 'S1.1', 'E1.L'));
    s = ok(connect(s, 'E1.N', 'N'));
    s = ok(connect(s, 'E1.PE', 'PE'));
    const c = toCircuit(s);
    expect(simulate(c, {}).lamps.E1).toBe(false);
    expect(simulate(c, operate(c, {}, 'S1')).lamps.E1).toBe(true);
    expect(schematicHints(s)).toEqual([]);
    expect('error' in connect(s, 'S1.1', 'E1.L')).toBe(true);
    expect('error' in connect(s, 'L', 'N')).toBe(true);
  });
  it('Fehler werden gezeigt: Schalter im N, Kurzschluss', () => {
    let s: Schematic = { id: 'x', name: 't', devices: [], wires: [] };
    s = addDevice(addDevice(s, 'aus'), 'lampe');
    s = ok(connect(s, 'S1.1', 'N'));
    expect(schematicHints(s).join(' ')).toMatch(/Neutralleiter – geschaltet wird immer der Außenleiter/);
    s = ok(connect(s, 'S1.L', 'L'));
    expect(simulate(toCircuit(s), { S1: 1 }).short).toBe(true);
  });
  it('Vorlage: jede fertige Schaltung verhält sich als Kopie genauso', () => {
    for (const c of SWITCH_CIRCUITS) {
      const k = toCircuit(fromCircuit(c, 'k'));
      expect(simulate(k, c.start ?? {}).lamps, c.id).toEqual(simulate(c, c.start ?? {}).lamps);
    }
  });
  it('Gerät löschen nimmt seine Drähte mit', () => {
    let s = fromCircuit(SWITCH_CIRCUITS[0], 'k');
    s = removeDevice(s, 'S1');
    expect(s.wires.some((w) => w.from.startsWith('S1.') || w.to.startsWith('S1.'))).toBe(false);
  });
});

describe('Schaltplan-Editor: Oberfläche', () => {
  it('Vorlage wählen, ausprobieren, Draht per Klick verbinden', () => {
    const v = render(<ElektroSchematic />);
    const q = (s: string) => v.container.querySelector(s) as HTMLElement;
    fireEvent.change(q('[data-sch-template]'), { target: { value: 'aus' } });
    expect(schematicStore.get()).toHaveLength(1);
    fireEvent.click(q('[data-sch-mode="probieren"]'));
    expect(q('[data-sw-lamp="E1"]').getAttribute('data-sw-on')).toBe('0');
    fireEvent.click(q('[data-sw-device="S1"] rect'));
    expect(q('[data-sw-lamp="E1"]').getAttribute('data-sw-on')).toBe('1');
    fireEvent.click(q('[data-sch-mode="bauen"]'));
    fireEvent.click(q('[data-sch-add="lampe"]'));
    fireEvent.click(q('[data-sch-term="E2.PE"]'));
    fireEvent.click(q('[data-sch-rail="PE"]'));
    expect(schematicStore.get()[0].wires.some((w) => w.from === 'E2.PE' && w.to === 'PE')).toBe(true);
    fireEvent.click(q('[data-sch-term="E2.N"]'));
    fireEvent.click(q('[data-sch-term="E2.N"]'));
    expect(q('[data-sch-msg]').textContent).toMatch(/zwei verschiedene Klemmen/);
  });
});
