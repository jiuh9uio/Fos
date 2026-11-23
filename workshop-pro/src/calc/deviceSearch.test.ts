import { describe, expect, it } from 'vitest';
import { deviceSearches } from './deviceSearch';

const q = (url: string) => decodeURIComponent(new URL(url).search);

describe('Gerätesuche', () => {
  it('ohne Angaben keine Suche', () => {
    expect(deviceSearches({ manufacturer: ' ', model: '', serial: '', problem: '' })).toEqual([]);
  });
  it('Hersteller und Modell ergeben Anleitung, Service, Ersatzteile, Zeichnung, Video, Kundendienst', () => {
    const s = deviceSearches({ manufacturer: 'Miele', model: ' G 7100  SC ', serial: '', problem: '' });
    expect(s.map((x) => x.key)).toEqual(['anleitung', 'service', 'ersatzteile', 'explosion', 'video', 'kundendienst']);
    expect(q(s[0].url)).toContain('Miele G 7100 SC Bedienungsanleitung filetype:pdf');
    expect(s.find((x) => x.key === 'explosion')!.url).toContain('tbm=isch');
    expect(s.find((x) => x.key === 'video')!.url).toContain('youtube.com');
  });
  it('Fehlerbild steht an erster Stelle und geht in die Videosuche ein', () => {
    const s = deviceSearches({ manufacturer: 'Miele', model: 'G 7100', serial: '', problem: 'Fehler F78' });
    expect(s[0].key).toBe('fehler');
    expect(q(s[0].url)).toContain('Miele G 7100 Fehler F78');
    expect(q(s.find((x) => x.key === 'video')!.url)).toContain('Fehler F78');
  });
  it('Seriennummer wird wörtlich gesucht, auch ohne Modell', () => {
    const s = deviceSearches({ manufacturer: 'Grundfos', model: '', serial: 'P1-2104 5567', problem: '' });
    const ser = s.find((x) => x.key === 'serial')!;
    expect(q(ser.url)).toContain('"P1-2104 5567"');
    expect(s.some((x) => x.key === 'serial')).toBe(true);
    expect(deviceSearches({ manufacturer: '', model: '', serial: 'ABC123', problem: '' }).map((x) => x.key)).toEqual(['serial']);
  });
  it('Sonderzeichen werden für die Adresse kodiert', () => {
    const s = deviceSearches({ manufacturer: 'Müller & Söhne', model: 'X/2', serial: '', problem: '' });
    expect(s[0].url).not.toContain(' ');
    expect(q(s[0].url)).toContain('Müller & Söhne X/2');
  });
});
