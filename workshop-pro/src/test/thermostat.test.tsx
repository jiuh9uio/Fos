// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { classifyValve, nearestPitch, pitchFromTurns } from '../calc/thermostat';
import { VALVE_TYPES } from '../data/thermostatValves';
import ThermostatPage from '../modules/ThermostatPage';
import { MODULES } from '../modules/registry';

afterEach(cleanup);
const ids = (m: ReturnType<typeof classifyValve>) => m.map((x) => x.type.id);

describe('Thermostatventile: Daten', () => {
  it('jede Bauweise hat Quelle, Erkennen, Bedarf; Gewinde haben Steigung', () => {
    expect(new Set(VALVE_TYPES.map((t) => t.id)).size).toBe(VALVE_TYPES.length);
    for (const t of VALVE_TYPES) {
      expect(t.sources.length, t.id).toBeGreaterThan(0);
      expect(t.look && t.need && t.makers.length, t.id).toBeTruthy();
      if (t.mount === 'gewinde') { expect(t.pitch, t.id).toBeGreaterThan(0); expect(t.thread, t.id).toMatch(/^M\d\d × \d,\d/); }
      if (!t.dia) expect(t.conflict, `${t.id}: ohne Maß muss das gekennzeichnet sein`).toBeTruthy();
    }
  });
  it('Modul unter Sanitär & Heizung', () => {
    expect(MODULES.find((m) => m.id === 'thermostat')).toMatchObject({ section: 'Sanitär & Heizung', path: '/thermostat' });
  });
});

describe('Thermostatventile: Erkennen', () => {
  it('Steigung aus gezählten Gängen', () => {
    expect(pitchFromTurns(7)).toBe(1.43);
    expect(nearestPitch(pitchFromTurns(7)!)).toBe(1.5);
    expect(nearestPitch(pitchFromTurns(10)!)).toBe(1.0);
    expect(nearestPitch(1.75)).toBeNull();
    expect(pitchFromTurns(0)).toBeNull();
  });
  it('Gewinde 30 mm normal → Standard; fein → Oventrop alt', () => {
    expect(ids(classifyValve({ mount: 'gewinde', dia: 30, pitch: 1.5 }))[0]).toBe('m30x15');
    const fine = ids(classifyValve({ mount: 'gewinde', dia: 30, pitch: 1.0 }));
    expect(fine[0]).toBe('m30x10');
    expect(fine).not.toContain('m30x15');
  });
  it('Gewinde 28 mm → Herz/Comap; 32 fein → Ista', () => {
    expect(ids(classifyValve({ mount: 'gewinde', dia: 28 }))[0]).toBe('m28x15');
    expect(ids(classifyValve({ mount: 'gewinde', dia: 32, pitch: 1.0 }))).toEqual(['ista']);
  });
  it('Klemm: 34 mm mit Stift → RAV; 26 → RAVL; 22 → RA/Giacomini/Caleffi', () => {
    expect(ids(classifyValve({ mount: 'klemm', dia: 34, pinOut: true }))[0]).toBe('danfoss-rav');
    expect(ids(classifyValve({ mount: 'klemm', dia: 26 }))[0]).toBe('danfoss-ravl');
    const small = ids(classifyValve({ mount: 'klemm', dia: 22.5 }));
    expect(small).toEqual(expect.arrayContaining(['danfoss-ra', 'giacomini', 'caleffi']));
    expect(small).not.toContain('m30x15');
  });
  it('Aufdruck entscheidet: „Danfoss RAVL“, „Giacomini“, „RTD“', () => {
    expect(ids(classifyValve({ brand: 'Danfoss RAVL' }))[0]).toBe('danfoss-ravl');
    expect(ids(classifyValve({ mount: 'klemm', dia: 22.5, brand: 'Giacomini' }))[0]).toBe('giacomini');
    expect(ids(classifyValve({ mount: 'gewinde', brand: 'Danfoss RTD' }))[0]).toBe('rtd');
    expect(ids(classifyValve({ mount: 'klemm', dia: 22, brand: 'danfoss ra-n' }))[0]).toBe('danfoss-ra');
  });
  it('Widersprüchliches fällt weg', () => {
    expect(classifyValve({ mount: 'gewinde', dia: 22 })).toEqual([]);
  });
});

describe('Thermostatventile: Oberfläche', () => {
  it('Schritte antippen → Ergebnis mit Skizze und Adapter', () => {
    const { container, getByLabelText } = render(<MemoryRouter><ThermostatPage /></MemoryRouter>);
    expect(container.querySelector('[data-valve-result]')).toBeNull();
    fireEvent.click(container.querySelector('[data-choice="bauweise:klemm"]')!);
    fireEvent.click(container.querySelector('[data-dia="34"]')!);
    fireEvent.click(container.querySelector('[data-choice="stift:ja"]')!);
    const first = container.querySelector('[data-valve-result] [data-valve]')!;
    expect(first.getAttribute('data-valve')).toBe('danfoss-rav');
    expect(first.querySelector('[data-valve-sketch]')?.textContent).toContain('Ø ca. 34 mm');
    expect(first.querySelector('[data-valve-need]')?.textContent).toContain('RAV');
    fireEvent.change(getByLabelText('Durchmesser in mm'), { target: { value: '50' } });
    expect(container.querySelector('[data-valve-none]')).not.toBeNull();
  });
  it('Alle Bauweisen, auf Wunsch auch die seltenen', () => {
    const { container } = render(<MemoryRouter initialEntries={['/thermostat?ansicht=alle']}><ThermostatPage /></MemoryRouter>);
    const common = VALVE_TYPES.filter((t) => t.common).length;
    expect(container.querySelectorAll('[data-valve]')).toHaveLength(common);
    fireEvent.click(container.querySelector('[data-valve-rare]')!);
    expect(container.querySelectorAll('[data-valve]')).toHaveLength(VALVE_TYPES.length);
    expect(container.querySelectorAll('[data-valve-sketch]')).toHaveLength(VALVE_TYPES.length);
  });
});
