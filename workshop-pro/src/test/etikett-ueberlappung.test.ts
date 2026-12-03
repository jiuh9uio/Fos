import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../print/library';
import { BUILTIN } from '../print/templates';
import { exampleData } from '../print/examples';
import { resolve, textWidthMm } from '../print/model';
import { DEV_EXAMPLE, DEV_FIELDS, DEV_FORMATS, PRESETS, deviceLayout } from '../print/deviceLabel';
import { problems } from './labelOverlap';

describe('Etiketten-Vorlagen: keine Überschneidungen', () => {
  it('Breitenberechnung: fette Großbuchstaben sind breiter als die alte Pauschale', () => {
    expect(textWidthMm('NACHBESTELLEN', 10, true)).toBeGreaterThan('NACHBESTELLEN'.length * 10 * 0.3528 * 0.55 * 1.15);
    expect(textWidthMm('iiii', 10)).toBeLessThan(textWidthMm('MMMM', 10) / 3);
  });
  it('alle Bibliotheks- und Standardvorlagen mit Beispieldaten', () => {
    const bad: string[] = [];
    for (const t of [...LIBRARY, ...BUILTIN]) {
      const doc = resolve(t.doc, exampleData(t));
      for (const p of problems(doc)) bad.push(`${t.id}: ${p}`);
    }
    expect(bad).toEqual([]);
  });
  it('auch mit sehr langen Einträgen läuft kein Feld in Code, Nachbarfeld oder über den Rand', () => {
    const bad: string[] = [];
    for (const t of [...LIBRARY, ...BUILTIN]) {
      const ex = exampleData(t), long = Object.fromEntries(Object.keys(ex).map((k) => [k, k === 'kennung' || k === 'adresse' ? ex[k] : 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW']));
      const doc = resolve(t.doc, long);
      for (const p of problems(doc)) bad.push(`${t.id}: ${p}`);
    }
    expect(bad).toEqual([]);
  });
  it('Geräte-Etikett: alle Formate und Feldauswahlen, auch mit langen Einträgen', () => {
    const bad: string[] = [];
    const long = { ...Object.fromEntries(DEV_FIELDS.map((f) => [f.id, `${f.example} Zusatztext lang`])), qr: DEV_EXAMPLE.qr };
    for (const data of [DEV_EXAMPLE, long]) for (const p of [...PRESETS.map((x) => x.fields), DEV_FIELDS.map((f) => f.id)]) for (const fid of DEV_FORMATS) for (const qr of [true, false]) {
      const l = deviceLayout(p, data, fid, qr);
      for (const x of problems(resolve(l.template.doc, data))) bad.push(`${fid} ${p.length} Felder: ${x}`);
    }
    expect(bad).toEqual([]);
  });
});
