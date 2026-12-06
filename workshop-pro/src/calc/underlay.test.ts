import { describe, it, expect } from 'vitest';
import { calibrate, cleanUnderlay, startUnderlay, underlayHeight } from './underlay';

describe('Plan-Foto als Vorlage', () => {
  const u = startUnderlay({ x0: 0, y0: 0, x1: 4000, y1: 3000 }, 0.5);
  it('startet in Grundrissbreite', () => { expect(u).toMatchObject({ x: 0, y: 0, w: 4000, ratio: 0.5 }); expect(underlayHeight(u)).toBe(2000); });
  it('Maßstab: bekannte Strecke wird so lang wie angegeben, Punkt 1 bleibt stehen', () => {
    // im Bild 1000 mm auseinander, in echt 2500 mm → Faktor 2,5
    const c = calibrate(u, { x: 1000, y: 500 }, { x: 2000, y: 500 }, 2500);
    expect(c.w).toBe(10000);
    // Punkt 1 lag bei 25 % der Breite und 25 % der Höhe – dort liegt er nach dem Skalieren immer noch
    expect(c.x + 0.25 * c.w).toBeCloseTo(1000);
    expect(c.y + 0.25 * underlayHeight(c)).toBeCloseTo(500);
    // Punkt 2 (50 % der Breite) liegt jetzt 2500 mm rechts von Punkt 1
    expect(c.x + 0.5 * c.w - 1000).toBeCloseTo(2500);
  });
  it('schräge Strecke zählt mit ihrer wahren Länge', () => { expect(calibrate(u, { x: 0, y: 0 }, { x: 300, y: 400 }, 1000).w).toBe(8000); });
  it('weist Unsinn zurück', () => {
    expect(() => calibrate(u, { x: 1, y: 1 }, { x: 1, y: 1 }, 1000)).toThrow(/verschiedene/);
    expect(() => calibrate(u, { x: 0, y: 0 }, { x: 100, y: 0 }, 0)).toThrow(/Länge/);
    expect(() => calibrate(u, { x: 0, y: 0 }, { x: 1, y: 0 }, 9_000_000)).toThrow(/unglaubwürdig/);
  });
  it('gespeicherte Werte werden geprüft', () => {
    expect(cleanUnderlay({ x: 0, y: 0, w: 0, ratio: 1 })).toBeUndefined();
    expect(cleanUnderlay({ x: 1, y: 2, w: 3000, ratio: 0.7, opacity: 9 })).toEqual({ x: 1, y: 2, w: 3000, ratio: 0.7, opacity: 1 });
    expect(cleanUnderlay('x')).toBeUndefined();
  });
});
