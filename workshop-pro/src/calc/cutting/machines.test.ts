import { describe, expect, it } from 'vitest';
import { checkMachine, machineErrors, recommend, type CutJob, type Machine } from './machines';

const base = { cutHeight: 0, ripWidth: 0, maxCutLength: 0, crossWidth: 0, maxPiece: 0 };
const tisch: Machine = { ...base, id: 't', type: 'tisch', name: 'Tischkreissäge', ripWidth: 600, cutHeight: 70, maxPiece: 1300 };
const tauch: Machine = { ...base, id: 'ts', type: 'tauch', name: 'Tauchsäge', maxCutLength: 2600, cutHeight: 50 };
const kapp: Machine = { ...base, id: 'k', type: 'kapp', name: 'Kappsäge', crossWidth: 300, cutHeight: 80 };
const stich: Machine = { ...base, id: 's', type: 'stich', name: 'Stichsäge', cutHeight: 60 };
const all = [stich, tauch, tisch, kapp];
const job = (p: Partial<CutJob>): CutJob => ({ kind: 'platte', cutLength: 1000, fence: 400, pieceLong: 1000, thickness: 19, ...p });

describe('Werkzeugvorschlag', () => {
  it('große Platte: Tauchsäge, weil die Tischkreissäge das Werkstück nicht führt', () => {
    const r = recommend(all, job({ cutLength: 2050, fence: 1800, pieceLong: 2780 }));
    expect(r.best!.machine.id).toBe('ts');
    expect(r.others.find((c) => c.machine.id === 't')!.ok).toBe(false);
    expect(r.others.find((c) => c.machine.id === 't')!.reasons.join(' ')).toContain('1800');
  });
  it('handliches Stück: Tischkreissäge mit Parallelanschlag auf das Fertigmaß', () => {
    const r = recommend(all, job({ cutLength: 1000, fence: 400, pieceLong: 1000 }));
    expect(r.best!.machine.id).toBe('t');
    expect(r.best!.how).toBe('Parallelanschlag auf 400 mm');
  });
  it('kurzer Querschnitt eines Streifens: Kappsäge', () => {
    expect(recommend(all, job({ cutLength: 100, fence: 762, pieceLong: 1800 })).best!.machine.id).toBe('k');
  });
  it('zu dickes Material schließt eine Maschine aus; passt nichts, gibt es keinen Vorschlag', () => {
    expect(checkMachine(tauch, job({ thickness: 60 })).ok).toBe(false);
    const r = recommend([tauch], job({ thickness: 60 }));
    expect(r.best).toBeNull();
    expect(r.others).toHaveLength(1);
  });
  it('Stichsäge nur, wenn sonst nichts passt', () => {
    expect(recommend([stich, tisch], job({ cutLength: 3000, fence: 900, pieceLong: 3000 })).best!.machine.id).toBe('s');
  });
  it('Leisten: Kappsäge zuerst', () => {
    expect(recommend(all, job({ kind: 'leiste', cutLength: 0, fence: 850, pieceLong: 2000, thickness: 0 })).best!.machine.id).toBe('k');
  });
  it('Maschinen ohne Grenzwerte werden nicht bewertet, sondern als unvollständig gemeldet', () => {
    const leer: Machine = { ...base, id: 'x', type: 'tisch', name: 'Neu' };
    expect(machineErrors(leer)).toHaveLength(3);
    const r = recommend([leer], job({}));
    expect(r.best).toBeNull();
    expect(r.incomplete).toHaveLength(1);
  });
});
