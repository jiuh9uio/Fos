import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { applyMeasurement, GLM_AUTOSYNC, parseGlm, resetLaser } from '../ui/laser';
import { NumInput } from '../ui/components';
import { settingsStore, updateSettings } from '../store/settings';

afterEach(() => { cleanup(); resetLaser(); localStorage.clear(); updateSettings({ lengthUnit: 'mm' }); });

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
