// Integrationstests: Zeichnung ↔ Rechenergebnis, Projektverwaltung, Modulübergabe.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { optimizeLinear } from '../calc/cutting/linear';
import { optimizePanels, type PartSpec } from '../calc/cutting/panel';
import { dovetail } from '../calc/dovetail';
import { GEOMETRY_CALCS } from '../calc/geometry';
import App from '../App';
import { deck } from '../calc/deck';
import { herringbone } from '../calc/flooring';
import { layPattern, PATTERNS } from '../calc/parquet';
import { DeckSvg, HerringboneSvg, PatternSvg } from '../modules/FloorPage';
import { BarSvg } from '../modules/cutting/LinearPage';
import { SheetSvg } from '../modules/cutting/SheetSvg';
import { DovetailSvg } from '../modules/JointsPage';
import { materialList } from '../modules/ProjectsPage';
import { MODULES, SAVED_ROUTES, TASKS } from '../modules/registry';
import { createProject, duplicateProject, exportProject, importProject, projectStore, readDraft, saveItem, writeDraft } from '../store/projects';
import { settingsStore } from '../store/settings';
import { CalcRunner } from '../ui/CalcRunner';

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  projectStore.set([]);
  settingsStore.set((s) => ({ ...s, activeProjectId: null, lengthUnit: 'mm' }));
});

const parts: PartSpec[] = [
  { id: 'a', name: 'Seite', length: 2000, width: 580, qty: 2, grain: 'laengs' },
  { id: 'b', name: 'Boden', length: 964, width: 580, qty: 3, grain: 'egal' },
  { id: 'c', name: 'Leiste', length: 700, width: 90, qty: 7, grain: 'quer' },
];
const opt = { kerf: 3.2, trim: 10, minRemnantLength: 300, minRemnantWidth: 150 };

describe('Zeichnung stimmt mit dem berechneten Zuschnitt überein', () => {
  it('Platte: jedes Rechteck im SVG entspricht exakt einer Platzierung (1 Einheit = 1 mm)', () => {
    const best = optimizePanels(parts, [{ id: 's', name: 'P', length: 2800, width: 2070, qty: null }], opt).best!;
    expect(best.sheets.length).toBeGreaterThan(0);
    best.sheets.forEach((sheet, i) => {
      const { container } = render(<SheetSvg sheet={sheet} trim={opt.trim} partIndex={() => 0} showCuts sheetNo={i + 1} />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('viewBox')).toBe(`0 0 ${sheet.length} ${sheet.width}`);
      const rects = [...container.querySelectorAll('rect[data-part]')];
      expect(rects).toHaveLength(sheet.placements.length);
      for (const p of sheet.placements) {
        const r = rects.find((x) => x.getAttribute('data-part') === p.label)!;
        expect([r.getAttribute('x'), r.getAttribute('y'), r.getAttribute('width'), r.getAttribute('height')].map(Number)).toEqual([p.x, p.y, p.w, p.h]);
      }
      expect(container.querySelectorAll('rect[data-remnant]')).toHaveLength(sheet.remnants.length);
      expect(container.querySelectorAll('line.cut-line')).toHaveLength(sheet.cuts.length);
      cleanup();
    });
  });

  it('Leiste: Segmente im SVG entsprechen Schnittposition und Länge', () => {
    const best = optimizeLinear([{ id: 'a', name: 'A', length: 1200, qty: 3 }, { id: 'b', name: 'B', length: 420, qty: 4 }], [{ id: 's', name: 'S', length: 3000, qty: null }], { kerf: 3, minRest: 300, trimStart: 5 }).best!;
    for (const bar of best.bars) {
      const { container } = render(<BarSvg bar={bar} partIndex={() => 0} />);
      for (const c of bar.cuts) {
        const r = container.querySelector(`rect[data-part="${c.label}"]`)!;
        expect([Number(r.getAttribute('x')), Number(r.getAttribute('width'))]).toEqual([c.start, c.length]);
      }
      cleanup();
    }
  });

  it('Zinken: Polygone der Zeichnung verwenden die berechneten Segmentkoordinaten', () => {
    const r = dovetail({ width: 150, pinBoardThickness: 18, tailBoardThickness: 18, tails: 3, ratio: 6, pinNarrow: 6, edgePinNarrow: 6, allowance: 0 });
    const { container } = render(<DovetailSvg r={r} width={150} lu="mm" />);
    const tails = [...container.querySelectorAll('polygon[data-tail]')];
    const segs = r.segments.filter((s) => s.type === 'schwalbe');
    expect(tails).toHaveLength(3);
    tails.forEach((t, i) => expect(t.getAttribute('points')).toBe(`${segs[i].x0End},0 ${segs[i].x1End},0 ${segs[i].x1Base},18 ${segs[i].x0Base},18`));
  });
});

describe('Zuschnitt interaktiv', () => {
  it('Schrittanzeige zeigt genau die ersten n Schnitte, Auswahl und Fortschritt werden markiert', () => {
    const parts: PartSpec[] = [{ id: 'a', name: 'A', length: 800, width: 400, qty: 3, grain: 'egal' }, { id: 'b', name: 'B', length: 500, width: 300, qty: 2, grain: 'egal' }];
    const sheet = optimizePanels(parts, [{ id: 's', name: 'S', length: 2000, width: 1000, qty: null }], { kerf: 3, trim: 0, minRemnantLength: 300, minRemnantWidth: 150 }).best!.sheets[0];
    const first = sheet.placements[0].label;
    const picked: (string | null)[] = [];
    const { container } = render(<SheetSvg sheet={sheet} trim={0} partIndex={() => 0} showCuts={false} sheetNo={1} cutStep={2} selected={first} done={new Set([first])} onSelect={(l) => picked.push(l)} />);
    expect(container.querySelectorAll('g[data-cut]')).toHaveLength(2);
    expect(container.querySelectorAll('g.cut-current')).toHaveLength(1);
    expect(container.querySelectorAll('rect.part.sel')).toHaveLength(1);
    expect(container.querySelector(`rect[data-part="${first}"]`)!.classList.contains('done')).toBe(true);
    fireEvent.click(container.querySelector(`rect[data-part="${first}"]`)!);
    fireEvent.click(container.querySelector(`rect[data-part="${sheet.placements[1].label}"]`)!);
    expect(picked).toEqual([null, sheet.placements[1].label]);
  });
});

describe('Boden- und Terrassenpläne stimmen mit der Berechnung überein', () => {
  it('Fischgrät: ein Polygon je berechnetem Stabstück, Koordinaten identisch', () => {
    const room = { length: 3000, width: 2400, cutLength: 800, cutWidth: 600 };
    const r = herringbone({ room, gap: 10, plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, align: 'auto', wastePercent: 10 });
    const { container } = render(<HerringboneSvg r={r} room={room} />);
    const polys = [...container.querySelectorAll('polygon[data-plank]')];
    expect(polys).toHaveLength(r.pieces.reduce((a, p) => a + p.polys.length, 0));
    expect(polys.filter((p) => p.getAttribute('data-full') === '1')).toHaveLength(r.pieces.filter((p) => p.full).reduce((a, p) => a + p.polys.length, 0));
    const first = r.pieces[0].polys[0].map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ');
    expect(polys[0].getAttribute('points')).toBe(first);
  });
  it('Verlegemuster: je Muster ein Polygon je berechnetem Stück, Koordinaten identisch', () => {
    const room = { length: 3000, width: 2400, cutLength: 800, cutWidth: 600 };
    for (const p of PATTERNS) {
      const r = layPattern({ pattern: p.id, room, gap: 10, plankLength: 500, plankWidth: 100, direction: 'laenge', diagonal: false, offsetX: 0, offsetY: 0, wastePercent: 10 });
      const { container, unmount } = render(<PatternSvg r={r} room={room} />);
      const polys = [...container.querySelectorAll('polygon[data-piece]')];
      expect(polys).toHaveLength(r.pieces.reduce((a, x) => a + x.polys.length, 0));
      expect(polys[0].getAttribute('points')).toBe(r.pieces[0].polys[0].map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' '));
      unmount();
    }
  });
  it('Terrasse: Anzahl gezeichneter Dielen und Balken = Ergebnis', () => {
    const d = { length: 4000, width: 3000, boardWidth: 140, boardLength: 4000, gap: 5, joistSpacing: 500, overhang: 50, supportSpacing: 800, screwsPerCrossing: 2, slopePercent: 2, wastePercent: 0 };
    const r = deck(d);
    const { container } = render(<DeckSvg d={d} r={r} />);
    expect(container.querySelectorAll('rect[data-board]')).toHaveLength(r.rows);
    expect(container.querySelectorAll('rect[data-joist]')).toHaveLength(r.joists);
  });
});

describe('Nachschlagen: eigene Werte-Datenbank und Suchlink', () => {
  it('Einträge speichern, exportieren, importieren; Suchlink korrekt kodiert', async () => {
    const { addRef, exportRefs, importRefs, refStore, removeRef, searchUrl } = await import('../store/references');
    refStore.set([]);
    expect(() => addRef({ category: 'Anzugsmoment', title: '', value: '25 Nm', source: '', note: '' })).toThrow();
    const e = addRef({ category: 'Anzugsmoment', title: ' Radschraube ', value: '120 Nm', source: 'https://example.com/handbuch', note: 'trocken' });
    expect(e.title).toBe('Radschraube');
    expect(e.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const json = exportRefs();
    removeRef(e.id);
    expect(refStore.get()).toHaveLength(0);
    expect(importRefs(json)).toBe(1);
    expect(refStore.get()[0]).toMatchObject({ title: 'Radschraube', value: '120 Nm', category: 'Anzugsmoment' });
    expect(() => importRefs('{"format":"x"}')).toThrow();
    expect(searchUrl('Anzugsmoment M8 & 8.8')).toBe('https://www.google.com/search?q=Anzugsmoment%20M8%20%26%208.8');
    expect(searchUrl('Wechselschaltung', 'bilder')).toContain('&tbm=isch');
    expect(searchUrl('TAB', 'pdf')).toContain('filetype%3Apdf');
  });
});

describe('Etiketten und Nachschlagedaten', () => {
  it('Etikett: Format, Schriftgröße passt in die Breite, Inhalt wird gerendert', async () => {
    const { LABEL_FORMATS, labelFont, labelSize, LabelView } = await import('../modules/LabelsTab');
    expect(labelSize({ format: '62x29', customW: 1, customH: 1 })).toEqual({ w: 62, h: 29 });
    expect(labelSize({ format: 'frei', customW: 70, customH: 35 })).toEqual({ w: 70, h: 35 });
    for (const f of LABEL_FORMATS.filter((x) => x.id !== 'frei')) expect(`${f.w}x${f.h}`).toBe(f.id);
    // lange Zeile wird verkleinert: geschätzte Textbreite ≤ nutzbare Breite
    const long = 'Spanplattenschraube mit Teilgewinde und Fräsrippen';
    expect(labelFont(long, 62, 5) * long.length * 0.56).toBeLessThanOrEqual(58 + 1e-9);
    expect(labelFont('4 × 40', 62, 11.6)).toBe(11.6);
    const { container } = render(<LabelView item={{ id: 'x', title: 'Spanplattenschraube', size: '4,5 × 40', detail: 'TX20', copies: 1 }} w={62} h={29} />);
    const el = container.querySelector('.label') as HTMLElement;
    expect(el.style.width).toBe('62mm');
    expect(el.style.height).toBe('29mm');
    expect(el.textContent).toBe('Spanplattenschraube4,5 × 40TX20');
  });
  it('Materialdatenbank und Normenverzeichnis: vollständig und eindeutig', async () => {
    const { MATERIALS } = await import('../data/materialsDb');
    const { NORMS } = await import('../data/normsData');
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
    for (const name of ['Fichte', 'Kiefer', 'Buche', 'Eiche', 'Esche', 'Ahorn', 'Birke', 'Nussbaum', 'Lärche', 'MDF', 'HDF', 'OSB', 'Siebdruckplatte']) expect(MATERIALS.some((m) => m.name.startsWith(name)), name).toBe(true);
    for (const m of MATERIALS) {
      expect(m.density[0]).toBeGreaterThan(0);
      expect(m.density[1]).toBeGreaterThanOrEqual(m.density[0]);
      expect(m.sawing.length && m.milling.length && m.uses.length, m.id).toBeTruthy();
    }
    expect(new Set(NORMS.map((n) => n.id)).size).toBe(NORMS.length);
    for (const n of NORMS) expect(n.title.length, n.id).toBeGreaterThan(10);
  });
  it('Alle Module der Navigation sind implementiert', () => {
    expect(MODULES.filter((m) => !m.component).map((m) => m.id)).toEqual([]);
  });
});

describe('Gesamtsystem: Suche, Rechnerbestand, QR-Codes', () => {
  it('Rechner-IDs sind je Modul eindeutig (gespeicherte Werte kollidieren nicht)', async () => {
    const { TECH_SETS } = await import('../modules/TechnikPage');
    const { BAU_TABS, METALL_TABS } = await import('../modules/TradePage');
    for (const [name, list] of [['haustechnik', Object.values(TECH_SETS).flat()], ['bau', BAU_TABS.flatMap((t) => t.calcs)], ['metall', METALL_TABS.flatMap((t) => t.calcs)]] as const) {
      const ids = list.map((c) => c.id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i), name).toEqual([]);
    }
  });
  it('Jeder Rechner aller Gewerke rechnet mit Standardwerten und lehnt ungültige Zahlen ab', async () => {
    const { TECH_SETS } = await import('../modules/TechnikPage');
    const { BAU_TABS, METALL_TABS } = await import('../modules/TradePage');
    const { defaultValues, runCalc } = await import('../core/calcdef');
    const all = [...Object.values(TECH_SETS).flat(), ...BAU_TABS.flatMap((t) => t.calcs), ...METALL_TABS.flatMap((t) => t.calcs)];
    expect(all.length).toBeGreaterThan(120);
    for (const def of all) {
      const r = runCalc(def, defaultValues(def));
      expect(r.ok, def.id).toBe(true);
      if (r.ok) expect(r.outputs.every((o) => Number.isFinite(o.value)), def.id).toBe(true);
      expect(runCalc(def, { ...defaultValues(def), [def.inputs[0].key]: NaN }).ok, def.id).toBe(false);
    }
  });
  it('Volltextsuche findet Rechner, Materialien, Normen und Diagnosen; Links führen auf vorhandene Routen', async () => {
    const { search, searchIndex } = await import('../modules/searchIndex');
    expect(searchIndex().length).toBeGreaterThan(250);
    expect(search('taupunkt')[0].title).toMatch(/Taupunkt/);
    expect(search('siebdruck')[0]).toMatchObject({ kind: 'Material' });
    expect(search('spannungsfall').some((e) => e.kind === 'Rechner')).toBe(true);
    expect(search('VDE 0298')[0].kind).toBe('Norm');
    expect(search('motor startet').some((e) => e.kind === 'Diagnose')).toBe(true);
    expect(search('Fußbodenheizung').length).toBeGreaterThan(0);
    expect(search('fussbodenheizung').length).toBe(search('Fußbodenheizung').length); // ß/Umlaute tolerant
    expect(search('xyzgibtesnicht')).toEqual([]);
    expect(search('')).toEqual([]);
    const paths = new Set(MODULES.map((m) => m.path));
    for (const e of searchIndex()) expect(paths.has(e.path.split('?')[0]), e.path).toBe(true);
  });
  it('QR-Code: gültige Matrix, Geräte-Link mit hinterlegter Web-Adresse', async () => {
    const { qrMatrix } = await import('../ui/QrCode');
    const { assetUrl } = await import('../modules/InventoryPage');
    const m = qrMatrix('https://example.org/werkstatt/#/inventar?id=ger_abc')!;
    expect(m.length).toBe(m[0].length);
    expect((m.length - 17) % 4).toBe(0); // QR-Versionen: 21, 25, 29 … Module
    // Suchmuster oben links: 7 × 7 mit dunklem Rand
    expect(m[0].slice(0, 7).every(Boolean)).toBe(true);
    expect(m[1].slice(1, 6).some(Boolean)).toBe(false);
    expect(assetUrl('ger_1', 'https://example.org/werkstatt')).toBe('https://example.org/werkstatt/#/inventar?id=ger_1');
    expect(assetUrl('ger_1', 'https://example.org/werkstatt/#/alt')).toBe('https://example.org/werkstatt/#/inventar?id=ger_1');
  });
});

describe('Projektverwaltung', () => {
  it('Speichern, Duplizieren, Export und Import erhalten die Eingaben', () => {
    const p = createProject('Schrank');
    const input = { material: 'MDF', thickness: 19, options: opt, parts, stocks: [{ id: 's', name: 'Platte', length: 2800, width: 2070, qty: null }] };
    saveItem('zuschnitt-platte', 'Korpus', input);
    expect(projectStore.get()[0].items).toHaveLength(1);
    // gespeicherte Eingabe ist eine Kopie, keine Referenz
    input.parts[0].qty = 99;
    expect((projectStore.get()[0].items[0].input as typeof input).parts[0].qty).toBe(2);
    input.parts[0].qty = 2;

    const copy = duplicateProject(p.id)!;
    expect(copy.name).toBe('Schrank (Kopie)');
    expect(copy.items[0].id).not.toBe(projectStore.get().find((x) => x.id === p.id)!.items[0].id);

    const json = exportProject(projectStore.get().find((x) => x.id === p.id)!);
    const imported = importProject(json);
    expect(imported.id).not.toBe(p.id);
    expect(imported.items[0].input).toEqual(input);
    expect(projectStore.get()).toHaveLength(3);
    // Persistenz im localStorage
    expect(JSON.parse(localStorage.getItem('wp.projects')!)).toHaveLength(3);
  });

  it('Import lehnt fremde und beschädigte Dateien ab', () => {
    expect(() => importProject('kein json')).toThrow(/JSON/);
    expect(() => importProject('{"format":"anderes"}')).toThrow(/Workshop-Pro/);
    expect(() => importProject(JSON.stringify({ format: 'workshop-pro-projekt', version: 99, project: {} }))).toThrow(/neueren/);
    expect(() => importProject(JSON.stringify({ format: 'workshop-pro-projekt', version: 1, project: { id: 'x' } }))).toThrow(/beschädigt/);
    expect(projectStore.get()).toHaveLength(0);
  });

  it('Speichern ohne aktives Projekt legt automatisch eines an; Materialliste wird aus Eingaben berechnet', () => {
    const state = { material: 'MDF', thickness: 19, options: opt, parts, stocks: [{ id: 's', name: 'Platte', length: 2800, width: 2070, qty: null }] };
    const { project } = saveItem('zuschnitt-platte', 'Korpus', state);
    expect(settingsStore.get().activeProjectId).toBe(project.id);
    const list = materialList(projectStore.get()[0].items);
    const sheets = optimizePanels(parts, state.stocks, opt).best!.stats.sheetCount;
    expect(list).toHaveLength(1);
    expect(list[0].qty).toBe(sheets);
    expect(materialList([{ id: 'x', moduleId: 'zuschnitt-platte', title: 'kaputt', savedAt: '', input: null }])).toEqual([]);
  });

  it('Arbeitsstand (Übergabe zwischen Modulen) wird gelesen und geschrieben', () => {
    writeDraft('bohren', { d: 12 });
    expect(readDraft('bohren', null)).toEqual({ d: 12 });
    expect(readDraft('unbekannt', 'x')).toBe('x');
  });
});

describe('Oberfläche', () => {
  it('Jede gespeicherte Modulart führt zu einer registrierten Route', () => {
    for (const r of Object.values(SAVED_ROUTES)) expect(MODULES.some((m) => m.path === r.path.split('?')[0] && m.component)).toBe(true);
    expect(new Set(MODULES.map((m) => m.id)).size).toBe(MODULES.length);
  });

  it('Deklarativer Rechner zeigt Ergebnis und Fehlermeldung statt NaN', () => {
    const def = GEOMETRY_CALCS.find((c) => c.id === 'rechteck')!;
    const ok = render(<CalcRunner def={def} values={{ a: 800, b: 600 }} />);
    expect(ok.container.textContent).toContain('0,48 m²');
    expect(ok.container.textContent).toContain('1.000 mm');
    cleanup();
    const bad = render(<CalcRunner def={def} values={{ a: 0, b: 600 }} />);
    expect(bad.container.querySelector('[role="alert"]')!.textContent).toMatch(/größer als 0/);
    expect(bad.container.textContent).not.toContain('NaN');
  });

  it('App startet mit einfacher Startseite: Aufgaben statt Modulwand, Menü eingeklappt', async () => {
    const { findByRole, container, getByRole } = render(<App />);
    expect(await findByRole('heading', { level: 2, name: 'Was möchtest du machen?' }, { timeout: 5000 })).toBeTruthy();
    // alle Module bleiben erreichbar, die Bereiche sind aber zunächst eingeklappt
    expect(container.querySelectorAll('nav.sidebar ul a')).toHaveLength(MODULES.length);
    expect(container.querySelectorAll('nav.sidebar ul:not([hidden]) a')).toHaveLength(1);
    expect(container.querySelectorAll('.task')).toHaveLength(TASKS.length);
    fireEvent.click([...container.querySelectorAll('.task')].find((t) => /Boden, Wand & Decke/.test(t.textContent ?? ''))!);
    expect(container.querySelectorAll('.task-panel .choice')).toHaveLength(5);
    fireEvent.click(getByRole('button', { name: 'Geräte, Lager & Betrieb' }));
    expect(container.querySelectorAll('nav.sidebar ul:not([hidden]) a').length).toBeGreaterThan(5);
  });

  it('Aufgaben der Startseite zeigen nur auf vorhandene Module', () => {
    const seen = new Set<string>();
    for (const t of TASKS) {
      expect(t.goals.length).toBeLessThanOrEqual(5);
      for (const g of t.goals) { expect(MODULES.some((m) => m.id === g.module)).toBe(true); seen.add(g.module); }
    }
    // jedes Fachmodul ist über eine Aufgabe erreichbar
    for (const m of MODULES) if (m.status !== 'system') expect(seen.has(m.id), m.id).toBe(true);
  });
});
