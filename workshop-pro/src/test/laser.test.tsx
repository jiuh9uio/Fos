import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { applyMeasurement, GLM_AUTOSYNC, parseGlm, resetLaser } from '../ui/laser';
import { NumInput } from '../ui/components';
import { LASER_DEFAULTS, settingsStore, updateSettings } from '../store/settings';

afterEach(() => { cleanup(); resetLaser(); localStorage.clear(); updateSettings({ lengthUnit: 'mm', laser: LASER_DEFAULTS }); });

/** Messpaket wie vom Gerät: C0 55 10 06, 3 Bytes, float32 LE in Metern ab Byte 7, Rest */
function packet(m: number, head = [0xc0, 0x55, 0x10, 0x06]) {
  const b = new ArrayBuffer(16), v = new DataView(b);
  head.forEach((x, i) => v.setUint8(i, x));
  v.setFloat32(7, m, true);
  return v;
}

describe('Bosch-Laser: Protokoll', () => {
  it('liest die Entfernung aus dem Messpaket (mm)', () => {
    expect(parseGlm(packet(2.345))).toBeCloseTo(2345, 0);
    expect(parseGlm(packet(0.512))).toBeCloseTo(512, 0);
  });
  it('ignoriert andere Pakete und unplausible Werte', () => {
    expect(parseGlm(packet(2.3, [0xc0, 0x55, 0x02, 0x01]))).toBeNull();
    expect(parseGlm(packet(-1))).toBeNull();
    expect(parseGlm(packet(NaN))).toBeNull();
    expect(parseGlm(new DataView(new ArrayBuffer(5)))).toBeNull();
  });
  it('Startbefehl ist der bekannte (C0 55 02 01 00 1A)', () => { expect(GLM_AUTOSYNC).toEqual([0xc0, 0x55, 0x02, 0x01, 0x00, 0x1a]); });
});

function Form() {
  const [b, setB] = useState(1000), [h, setH] = useState(2000);
  return <div><NumInput length value={b} ariaLabel="Breite" onChange={setB} /><NumInput length value={h} ariaLabel="Höhe" onChange={setH} /><span data-out>{b}|{h}</span></div>;
}

describe('Bosch-Laser: Messwert ins Feld', () => {
  it('füllt das aktive Längenfeld und springt ins nächste', () => {
    const { container, getByLabelText } = render(<Form />);
    act(() => { (getByLabelText('Breite') as HTMLInputElement).focus(); });
    let label: string | null = null;
    act(() => { label = applyMeasurement(3125); });
    expect(label).toBe('Breite');
    expect(container.querySelector('[data-out]')!.textContent).toBe('3125|2000');
    expect(document.activeElement).toBe(getByLabelText('Höhe'));
    act(() => { applyMeasurement(2480.5); });
    expect(container.querySelector('[data-out]')!.textContent).toBe('3125|2480.5');
  });
  it('zeigt den Wert in der eingestellten Einheit (cm)', () => {
    updateSettings({ lengthUnit: 'cm' });
    const { getByLabelText } = render(<Form />);
    act(() => { (getByLabelText('Breite') as HTMLInputElement).focus(); });
    act(() => { applyMeasurement(3125); });
    expect((getByLabelText('Breite') as HTMLInputElement).value).toBe('312,5');
    expect(settingsStore.get().lengthUnit).toBe('cm');
  });
  it('ohne gewähltes Feld: nur im Verlauf, nichts überschrieben', () => {
    const { container } = render(<Form />);
    let label: string | null = 'x';
    act(() => { label = applyMeasurement(999); });
    expect(label).toBeNull();
    expect(container.querySelector('[data-out]')!.textContent).toBe('1000|2000');
  });
});

describe('Bosch-Laser: Felder reagieren', () => {
  it('verbunden: Kennzeichen am Dokument; übernommenes Feld leuchtet kurz', async () => {
    const { setLaserConnectedForTest } = await import('../ui/laser');
    act(() => { setLaserConnectedForTest(); });
    expect(document.documentElement.dataset.laser).toBe('on');
    const { getByLabelText } = render(<Form />);
    act(() => { (getByLabelText('Breite') as HTMLInputElement).focus(); });
    act(() => { applyMeasurement(1500); });
    expect(getByLabelText('Breite').parentElement!.classList.contains('laser-got')).toBe(true);
    act(() => { resetLaser(); });
    expect(document.documentElement.dataset.laser).toBeUndefined();
  });
});

describe('Bosch-Laser: robuster', () => {
  it('findet das Messpaket auch versetzt in längeren Daten', () => {
    const b = new ArrayBuffer(24), v = new DataView(b);
    [0x01, 0x02, 0x03, 0xc0, 0x55, 0x10, 0x06].forEach((x, i) => v.setUint8(i, x));
    v.setFloat32(3 + 7, 1.234, true);
    expect(parseGlm(v)).toBeCloseTo(1234, 0);
  });
});

describe('Bosch-Laser: weitere Messarten', () => {
  it('erkennt Einzelmessung 05 und Min/Max 09, nicht Neigung (21/58) oder Laser-Status (01/02)', () => {
    expect(parseGlm(packet(1.5, [0xc0, 0x55, 0x10, 0x05]))).toBeCloseTo(1500, 0);
    expect(parseGlm(packet(2.25, [0xc0, 0x55, 0x10, 0x09]))).toBeCloseTo(2250, 0);
    for (const t of [0x01, 0x02, 0x21, 0x58]) expect(parseGlm(packet(1.5, [0xc0, 0x55, 0x10, t]))).toBeNull();
  });
  it('Mitschnitt aus CaveSurvey #150: 6f 81 04 3f = 0,5176 m', () => {
    const bytes = [0xc0, 0x55, 0x10, 0x06, 0x08, 0x54, 0x05, 0x6f, 0x81, 0x04, 0x3f, 0, 0, 0, 0, 0];
    expect(parseGlm(new DataView(new Uint8Array(bytes).buffer))).toBeCloseTo(517.6, 0);
  });
});

describe('Bosch-Laser: Messen aus dem Programm', () => {
  it('sendet C0 56 01 00 1E: 1. Mal Laser an, 2. Mal messen', async () => {
    const { GLM_TRIGGER, triggerLaser, setLaserCharForTest, setLaserConnectedForTest, laserState } = await import('../ui/laser');
    const sent: number[][] = [];
    setLaserCharForTest({ properties: { write: true }, writeValueWithResponse: async (b: Uint8Array) => { sent.push([...b]); }, writeValue: async () => {} });
    act(() => { setLaserConnectedForTest(); });
    expect(GLM_TRIGGER).toEqual([0xc0, 0x56, 0x01, 0x00, 0x1e]);
    await act(async () => { await triggerLaser(); });
    expect(laserState().armed).toBe(true);
    await act(async () => { await triggerLaser(); });
    expect(laserState().armed).toBe(false);
    expect(sent).toEqual([GLM_TRIGGER, GLM_TRIGGER]);
  });
  it('ohne Verbindung: nichts gesendet', async () => {
    const { triggerLaser } = await import('../ui/laser');
    expect(await triggerLaser()).toBe(false);
  });
});

describe('Bosch-Laser: Geräteauswahl im Programm', () => {
  it('zeigt die Liste während der Suche und meldet die Wahl an die Desktop-Hülle', async () => {
    const chosen: string[] = [];
    (window as unknown as { workshopDesktop: unknown }).workshopDesktop = { btChoose: async (id: string) => { chosen.push(id); } };
    (navigator as unknown as { bluetooth: unknown }).bluetooth = {};
    try {
      const { setLaserChoices, setLaserSearchingForTest } = await import('../ui/laser');
      const { LaserDiagnose } = await import('../ui/LaserControl');
      const { MemoryRouter } = await import('react-router-dom');
      const { container } = render(<MemoryRouter><LaserDiagnose /></MemoryRouter>);
      act(() => { setLaserSearchingForTest(); setLaserChoices([{ id: 'AA:BB', name: '', bosch: false, fresh: true }, { id: 'CC:DD', name: 'Kopfhörer', bosch: false, fresh: false }]); });
      expect(container.querySelectorAll('.laser-dev').length).toBe(2);
      expect(container.querySelector('.laser-dev')!.textContent).toContain('gerade aufgetaucht');
      act(() => { (container.querySelector('.laser-dev') as HTMLButtonElement).click(); });
      expect(chosen).toEqual(['AA:BB']);
    } finally {
      delete (window as unknown as { workshopDesktop?: unknown }).workshopDesktop;
      delete (navigator as unknown as { bluetooth?: unknown }).bluetooth;
    }
  });
});

describe('Bosch-Laser: Auswahl-Logik der Desktop-Hülle', () => {
  it('gemerkter Laser zuerst, dann Bosch-Name, sonst Nutzer fragen; Laser ohne Namen weit oben', async () => {
    const { createRequire } = await import('node:module');
    const { autoPick, describeDevices } = createRequire(import.meta.url)('../../electron/bt-pick.cjs') as {
      autoPick: (d: { deviceId: string; deviceName: string }[], pref: string, ex: string[]) => string | null;
      describeDevices: (d: { deviceId: string; deviceName: string }[], seen: Map<string, number>, start: number, now: number) => { id: string; fresh: boolean }[];
    };
    const devs = [{ deviceId: 'x1', deviceName: 'Fernseher' }, { deviceId: 'x2', deviceName: '' }, { deviceId: 'x3', deviceName: 'GLM 50-27 CG' }];
    expect(autoPick(devs, 'x2', [])).toBe('x2');
    expect(autoPick(devs, '', [])).toBe('x3');
    expect(autoPick(devs, 'x2', ['x2'])).toBe('x3');
    expect(autoPick(devs.slice(0, 2), '', [])).toBeNull();
    const seen = new Map<string, number>();
    describeDevices(devs.slice(0, 1), seen, 0, 100);
    const list = describeDevices([...devs.slice(0, 2), { deviceId: 'x4', deviceName: '' }], seen, 0, 5000);
    expect(list.map((d: { id: string }) => d.id)).toEqual(['x2', 'x4', 'x1']);
    expect(list[0].fresh).toBe(true);
    expect(list[2].fresh).toBe(false);
  });
});

describe('Bosch-Laser: Neigung und Einstellungen', () => {
  function anglePacket(type: number, a: number, b?: number) {
    const v = new DataView(new ArrayBuffer(20));
    [0xc0, 0x55, 0x10, type].forEach((x, i) => v.setUint8(i, x));
    v.setFloat32(7, a, true); if (b !== undefined) v.setFloat32(11, b, true);
    return v;
  }
  it('liest Neigung aus Messart 21 (ein Wert) und 58 (zwei Werte); Längenpakete sind keine Neigung', async () => {
    const { parseGlmAngle } = await import('../ui/laser');
    expect(parseGlmAngle(anglePacket(0x21, 12.34))).toEqual([12.3]);
    expect(parseGlmAngle(anglePacket(0x58, -3.06, 45.04))).toEqual([-3.1, 45]);
    expect(parseGlmAngle(anglePacket(0x06, 1.2))).toBeNull();
    expect(parseGlmAngle(anglePacket(0x21, 999))).toBeNull();
  });
  it('Modusbefehle sind die bekannten', async () => {
    const { GLM_MODE_LENGTH, GLM_MODE_ANGLE } = await import('../ui/laser');
    expect(GLM_MODE_LENGTH).toEqual([0xc0, 0x55, 0x02, 0xf1, 0x01, 0xee]);
    expect(GLM_MODE_ANGLE).toEqual([0xc0, 0x55, 0x02, 0xf1, 0x08, 0xac]);
  });
  it('Winkel übernehmen: gewählter Wert als Betrag ins °-Feld', async () => {
    const { applyAngle, setLaserAngleForTest } = await import('../ui/laser');
    const { updateLaserPrefs } = await import('../store/settings');
    function F() { const [w, setW] = useState(90); return <div><NumInput unit="°" value={w} ariaLabel="Winkel" onChange={setW} /><span data-w>{w}</span></div>; }
    const { container, getByLabelText } = render(<F />);
    act(() => { (getByLabelText('Winkel') as HTMLInputElement).focus(); setLaserAngleForTest([-3.1, 45]); });
    act(() => { expect(applyAngle()).toBe('Winkel'); });
    expect(container.querySelector('[data-w]')!.textContent).toBe('3.1');
    act(() => { updateLaserPrefs({ angleAxis: 1 }); });
    act(() => { applyAngle(); });
    expect(container.querySelector('[data-w]')!.textContent).toBe('45');
  });
  it('„Nicht ins nächste Feld springen“ wirkt', async () => {
    const { updateLaserPrefs } = await import('../store/settings');
    updateLaserPrefs({ advance: false });
    const { getByLabelText } = render(<Form />);
    act(() => { (getByLabelText('Breite') as HTMLInputElement).focus(); });
    act(() => { applyMeasurement(1200); });
    expect(document.activeElement).toBe(getByLabelText('Breite'));
  });
  it('Einstellungen: alte Daten ohne Laser-Teil bekommen Standardwerte', () => {
    localStorage.setItem('wp.settings', JSON.stringify({ theme: 'dark' }));
    expect(settingsStore.get().laser.button).toBe(true);
  });
});
