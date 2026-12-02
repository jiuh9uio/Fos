import { beforeEach, describe, expect, it } from 'vitest';
import { costing, type CostingInput } from '../calc/costing';
import { actuals, cents, offerFromCosting, offerTotals, postCalculation, progress, timerHours } from '../calc/project';
import { createProject, duplicateProject, exportProject, importProject, projectStore, updateProject } from '../store/projects';

const plan: CostingInput = {
  materials: [{ id: '1', name: 'Platte', qty: 3, price: 80 }, { id: '2', name: 'Beschläge', qty: 1, price: 60 }],
  labor: [{ id: '3', name: 'Werkstatt', qty: 10, price: 55 }],
  machines: [{ id: '4', name: 'Säge', qty: 2, price: 25 }],
  external: [], materialOverheadPercent: 10, overheadPercent: 20, profitPercent: 10, discountPercent: 0, vatPercent: 19, laborVariable: false,
};

describe('Angebot', () => {
  it('Summen: jede Position auf Cent gerundet, USt auf die Nettosumme', () => {
    const t = offerTotals([{ id: 'a', text: 'Schrank', qty: 1, unit: 'Stk.', price: 1227.6 }, { id: 'b', text: 'Montage', qty: 2.5, unit: 'h', price: 58.333 }], 19);
    expect(t.lines).toEqual([1227.6, 145.83]); // 2,5 · 58,333 = 145,8325
    expect(t.net).toBe(1373.43);
    expect(t.vat).toBe(260.95); // 1373,43 · 0,19 = 260,9517
    expect(t.gross).toBe(1634.38);
    expect(offerTotals([], 19)).toEqual({ lines: [], net: 0, vat: 0, gross: 0 });
    expect(offerTotals([{ id: 'a', text: '', qty: 1, unit: '', price: 100 }], 0).gross).toBe(100);
    expect(() => offerTotals([{ id: 'a', text: '', qty: NaN, unit: '', price: 1 }], 19)).toThrow();
    expect(cents(1.005)).toBe(1.01);
  });
  it('Positionen aus der Kalkulation ergeben exakt den Netto-Angebotspreis', () => {
    const r = costing(plan); // Herstellkosten 930, Netto 1227,60 → Faktor 1,32
    const lines = offerFromCosting(r);
    expect(lines.map((l) => l.text)).toEqual(['Material', 'Arbeitsleistung', 'Maschineneinsatz']);
    expect(lines.map((l) => l.amount)).toEqual([435.6, 726, 66]); // 330 · 1,32 / 550 · 1,32 / 50 · 1,32
    expect(cents(lines.reduce((a, l) => a + l.amount, 0))).toBe(1227.6);
    // krumme Werte: Summe stimmt trotzdem auf den Cent
    for (const profit of [7.3, 11.11, 33.333]) {
      const rr = costing({ ...plan, profitPercent: profit, discountPercent: 2.5, external: [{ id: 'e', name: 'Glas', qty: 1, price: 123.45 }] });
      expect(cents(offerFromCosting(rr).reduce((a, l) => a + l.amount, 0))).toBe(cents(rr.net));
    }
    expect(offerFromCosting(costing({ ...plan, materials: [], labor: [], machines: [] }))).toEqual([]);
  });
});

describe('Ist-Kosten und Nachkalkulation', () => {
  const act = actuals({
    times: [{ id: 't1', date: '2026-11-20', hours: 8, rate: 55, who: '', text: '' }, { id: 't2', date: '2026-11-21', hours: 4.5, rate: 55, who: '', text: '' }],
    expenses: [{ id: 'e1', date: '2026-11-20', text: 'Platten', amount: 250, material: true }, { id: 'e2', date: '2026-11-21', text: 'Anfahrt', amount: 40, material: false }],
    stockMaterial: 30,
  });
  it('Ist-Kosten: 12,5 h, Arbeit 687,50 €, Material 280 €, Sonstiges 40 €', () => {
    expect(act).toEqual({ hours: 12.5, labor: 687.5, material: 280, other: 40, direct: 1007.5 });
  });
  it('Soll-Ist-Vergleich mit den Zuschlagssätzen der Kalkulation', () => {
    const r = costing(plan);
    const pc = postCalculation({ input: plan, result: r }, act, 1227.6);
    // Ist-Selbstkosten = (280 · 1,1 + 687,5 + 40) · 1,2 = 1242,60
    expect(pc.actualCost).toBeCloseTo(1242.6, 9);
    expect(pc.plannedCost).toBeCloseTo(1116, 9);
    expect(pc.costDiff).toBeCloseTo(126.6, 9);
    expect(pc.hoursDiff).toBeCloseTo(2.5, 9);
    expect(pc.plannedResult).toBeCloseTo(111.6, 9);
    expect(pc.actualResult).toBeCloseTo(-15, 9); // Auftrag endet im Minus
    expect(pc.actualMarginPercent).toBeCloseTo(-1.222, 3);
    // ohne Kalkulation: keine Zuschläge, kein Soll
    const none = postCalculation(null, act, 1500);
    expect(none.actualCost).toBeCloseTo(1007.5, 9);
    expect(none.plannedCost).toBe(0);
    expect(none.actualResult).toBeCloseTo(492.5, 9);
  });
  it('Stoppuhr und Fortschritt', () => {
    expect(timerHours('2026-11-23T08:00:00.000Z', new Date('2026-11-23T09:30:20.000Z'))).toBe(1.5);
    expect(timerHours('2026-11-23T08:00:00.000Z', new Date('2026-11-23T08:07:40.000Z'))).toBeCloseTo(8 / 60, 9);
    expect(timerHours('2026-11-23T08:00:00.000Z', new Date('2026-11-23T07:00:00.000Z'))).toBe(0);
    expect(timerHours('kaputt', new Date())).toBe(0);
    expect(progress([])).toBe(0);
    expect(progress([{ id: 'a', title: '', status: 'erledigt', due: '', who: '' }, { id: 'b', title: '', status: 'laeuft', due: '', who: '' }])).toBe(50);
  });
});

describe('Projektdaten bleiben kompatibel', () => {
  beforeEach(() => { localStorage.clear(); projectStore.set([]); });
  it('Alte Projekte ohne die neuen Felder werden unverändert geladen; Export/Import behält Aufgaben, Zeiten und Angebot', () => {
    const p = createProject('Küche');
    expect(projectStore.get()[0].tasks).toBeUndefined();
    updateProject(p.id, {
      customer: 'Familie Muster', status: 'auftrag', orderValue: 1200,
      tasks: [{ id: 't', title: 'Aufmaß', status: 'erledigt', due: '2026-12-01', who: '' }],
      times: [{ id: 'z', date: '2026-11-20', hours: 2, rate: 55, who: '', text: 'Aufmaß' }],
      offer: { number: 'A-2026-001', date: '2026-11-23', validDays: 30, subject: 'Küche', intro: '', closing: '', vatPercent: 19, lines: [{ id: 'l', text: 'Küche', qty: 1, unit: 'psch.', price: 1200 }] },
    });
    const imported = importProject(exportProject(projectStore.get()[0]));
    expect(imported).toMatchObject({ customer: 'Familie Muster', status: 'auftrag', orderValue: 1200 });
    expect(imported.tasks).toHaveLength(1);
    expect(imported.times![0].hours).toBe(2);
    expect(imported.offer!.lines[0].price).toBe(1200);
    // Kopie übernimmt Plan (Aufgaben offen, Angebot), aber keine Ist-Zeiten
    const copy = duplicateProject(p.id)!;
    expect(copy.times).toEqual([]);
    expect(copy.tasks![0].status).toBe('offen');
    // Angebot mit Positionen, aber ohne Nummer und Datum (sonst doppelte Angebotsnummer)
    expect(copy.offer!.number).toBe('');
    expect(copy.offer!.lines[0].price).toBe(1200);
  });
});
