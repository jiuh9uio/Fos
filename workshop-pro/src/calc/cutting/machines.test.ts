import { describe, expect, it } from 'vitest';
import { checkMachine, machineErrors, recommend, recommendWork, type CutJob, type Machine } from './machines';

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

  it('Sägevorschlag ignoriert Fräsen und Bohrmaschinen', () => {
    const of: Machine = { ...base, id: 'o', type: 'oberfraese', name: 'Oberfräse', maxDepth: 55 };
    const r = recommend([of], job({}));
    expect(r.best).toBeNull();
    expect(r.others).toHaveLength(0);
  });
});

describe('Gerätevorschlag Bohren und Fräsen', () => {
  const of: Machine = { ...base, id: 'o', type: 'oberfraese', name: 'Oberfräse', maxDepth: 55 };
  const tf: Machine = { ...base, id: 'f', type: 'tischfraese', name: 'Frästisch' };
  const sb: Machine = { ...base, id: 'b', type: 'staenderbohr', name: 'Ständerbohrmaschine', maxDia: 16, throat: 150, stroke: 60 };
  const as: Machine = { ...base, id: 'a', type: 'bohrschrauber', name: 'Akkuschrauber', maxDia: 35 };
  const all = [of, tf, sb, as, tisch];
  it('Loch nahe der Kante: Ständerbohrmaschine; Loch in Plattenmitte: Akkuschrauber (Ausladung reicht nicht)', () => {
    expect(recommendWork(all, { op: 'bohren', depth: 13, d: 5, edgeDist: 37 }).best!.machine.id).toBe('b');
    const r = recommendWork(all, { op: 'bohren', depth: 19, d: 8, edgeDist: 280 });
    expect(r.best!.machine.id).toBe('a');
    expect(r.others.find((c) => c.machine.id === 'b')!.reasons.join(' ')).toContain('Ausladung');
  });
  it('durchgehende Nut und Falz: Frästisch; Einsetznut und Tasche: Oberfräse', () => {
    expect(recommendWork(all, { op: 'nut', depth: 8 }).best!.machine.id).toBe('f');
    expect(recommendWork(all, { op: 'falz', depth: 9 }).best!.machine.id).toBe('f');
    expect(recommendWork(all, { op: 'einsetznut', depth: 8 }).best!.machine.id).toBe('o');
    expect(recommendWork(all, { op: 'tasche', depth: 10 }).best!.machine.id).toBe('o');
  });
  it('zu tief für die Oberfräse und kein Frästisch: kein Vorschlag', () => {
    expect(recommendWork([of], { op: 'tasche', depth: 60 }).best).toBeNull();
  });
  it('Sägen werden beim Bohren und Fräsen nicht bewertet', () => {
    expect(recommendWork([tisch], { op: 'nut', depth: 8 }).others).toHaveLength(0);
  });
});
