/**
 * Globale Volltextsuche über Module, alle Rechner und die Nachschlagedaten.
 * Der Index wird einmalig aus den vorhandenen Datenmodulen aufgebaut – neue Rechner erscheinen automatisch.
 */
import { GEOMETRY_CALCS } from '../calc/geometry';
import { MILL_CALCS, SAW_CALCS } from '../calc/machining';
import type { CalcDef } from '../core/calcdef';
import { DIAG_TREES } from '../data/diagnosis';
import { JOINTS } from '../data/jointsData';
import { MATERIALS } from '../data/materialsDb';
import { NORMS } from '../data/normsData';
import { SCREW_TYPES } from '../data/screwData';
import { MODULES } from './registry';
import { TECH_SETS } from './TechnikPage';
import { BAU_TABS, METALL_TABS } from './TradePage';

export interface SearchEntry { title: string; sub: string; path: string; kind: 'Modul' | 'Rechner' | 'Material' | 'Norm' | 'Verbindung' | 'Schraube' | 'Diagnose'; text: string }

const calcs = (list: CalcDef[], path: string, where: string): SearchEntry[] =>
  list.map((c) => ({ title: c.title, sub: `${where} · ${c.group}`, path: `${path}?rechner=${c.id}`, kind: 'Rechner', text: `${c.title} ${c.group} ${c.description ?? ''} ${c.inputs.map((i) => i.label).join(' ')} ${c.formula.join(' ')}` }));

let cache: SearchEntry[] | null = null;
export function searchIndex(): SearchEntry[] {
  if (cache) return cache;
  cache = [
    ...MODULES.filter((m) => m.id !== 'dashboard').map((m): SearchEntry => ({ title: m.title, sub: m.description, path: m.path, kind: 'Modul', text: `${m.title} ${m.description}` })),
    ...calcs(GEOMETRY_CALCS, '/geometrie', 'Geometrie'),
    ...calcs(MILL_CALCS, '/fraesen', 'Fräsen'),
    ...calcs(SAW_CALCS, '/saegen', 'Sägen'),
    ...calcs(Object.values(TECH_SETS).flat(), '/haustechnik', 'Haustechnik'),
    ...calcs(BAU_TABS.flatMap((t) => t.calcs), '/bau', 'Bau & Ausbau'),
    ...calcs(METALL_TABS.flatMap((t) => t.calcs), '/metall', 'Metall & Mechanik'),
    ...MATERIALS.map((m): SearchEntry => ({ title: m.name, sub: `Material · ${m.group}`, path: '/material', kind: 'Material', text: `${m.name} ${m.group} ${m.uses.join(' ')} ${m.notes.join(' ')} ${m.sawing} ${m.milling}` })),
    ...NORMS.map((n): SearchEntry => ({ title: n.id, sub: n.title, path: '/normen', kind: 'Norm', text: `${n.id} ${n.title} ${n.area} ${n.note ?? ''}` })),
    ...JOINTS.map((j): SearchEntry => ({ title: j.name, sub: `Holzverbindung · ${j.group}`, path: '/holzverbindungen', kind: 'Verbindung', text: `${j.name} ${j.description} ${j.uses.join(' ')}` })),
    ...SCREW_TYPES.map((t): SearchEntry => ({ title: t.name, sub: 'Schraubenart', path: '/gewinde?teil=schrauben', kind: 'Schraube', text: `${t.name} ${t.description} ${t.uses.join(' ')}` })),
    ...DIAG_TREES.map((t): SearchEntry => ({ title: t.title, sub: `Diagnose · ${t.category}`, path: '/diagnose', kind: 'Diagnose', text: `${t.title} ${t.category} ${t.nodes.map((n) => n.question).join(' ')}` })),
  ];
  return cache;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

/** Alle Suchwörter müssen vorkommen; Treffer im Titel zählen mehr. */
export function search(query: string, limit = 30): SearchEntry[] {
  const words = norm(query).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return searchIndex()
    .map((e) => {
      const title = norm(e.title), text = norm(`${e.text} ${e.sub}`);
      if (!words.every((w) => title.includes(w) || text.includes(w))) return null;
      const score = words.reduce((a, w) => a + (title.startsWith(w) ? 6 : title.includes(w) ? 4 : 1), 0) + (e.kind === 'Modul' ? 2 : 0);
      return { e, score };
    })
    .filter((x): x is { e: SearchEntry; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || a.e.title.localeCompare(b.e.title, 'de'))
    .slice(0, limit)
    .map((x) => x.e);
}
