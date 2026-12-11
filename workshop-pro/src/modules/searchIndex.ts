/**
 * Globale Volltextsuche über Module, alle Rechner und die Nachschlagedaten.
 * Der Index wird einmalig aus den vorhandenen Datenmodulen aufgebaut – neue Rechner erscheinen automatisch.
 */
import { GEOMETRY_CALCS } from '../calc/geometry';
import { MILL_CALCS, SAW_CALCS } from '../calc/machining';
import { PATTERNS } from '../calc/parquet';
import type { CalcDef } from '../core/calcdef';
import { ANCHOR_TYPES } from '../data/anchorData';
import { DIAG_TREES } from '../data/diagnosis';
import { GUIDES } from '../data/guides';
import { JOINTS } from '../data/jointsData';
import { MATERIALS } from '../data/materialsDb';
import { NORMS } from '../data/normsData';
import { SCREW_TYPES } from '../data/screwData';
import { MODULES } from './registry';
import { TECH_SETS } from './TechnikPage';
import { BAU_TABS, METALL_TABS } from './TradePage';
import { fold } from '../core/fold';
import { HOLZ_ASSIST_CALCS } from '../calc/holzAssist';

export interface SearchEntry { title: string; sub: string; path: string; kind: 'Modul' | 'Anleitung' | 'Rechner' | 'Material' | 'Norm' | 'Verbindung' | 'Schraube' | 'Dübel' | 'Diagnose'; text: string }

const calcs = (list: CalcDef[], path: string, where: string): SearchEntry[] =>
  list.map((c) => ({ title: c.title, sub: `${where} · ${c.group}`, path: `${path}?rechner=${c.id}`, kind: 'Rechner', text: `${c.title} ${c.group} ${c.description ?? ''} ${c.inputs.map((i) => i.label).join(' ')} ${c.formula.join(' ')}` }));

export interface CalcEntry { key: string; def: CalcDef; path: string; module: string }
let calcCache: CalcEntry[] | null = null;
/** Alle deklarativen Rechner der App mit eindeutigem Schlüssel „modul/id“ (Grundlage für Suche und Assistent). */
export function allCalcs(): CalcEntry[] {
  if (calcCache) return calcCache;
  const add = (list: CalcDef[], path: string, module: string): CalcEntry[] => list.map((def) => ({ key: `${path.slice(1)}/${def.id}`, def, path: `${path}?rechner=${def.id}`, module }));
  calcCache = [
    ...add(GEOMETRY_CALCS, '/geometrie', 'Geometrie'), ...add(MILL_CALCS, '/fraesen', 'Fräsen'), ...add(SAW_CALCS, '/saegen', 'Sägen'),
    ...add(Object.values(TECH_SETS).flat(), '/haustechnik', 'Haustechnik'), ...add(BAU_TABS.flatMap((t) => t.calcs), '/bau', 'Bau & Ausbau'), ...add(METALL_TABS.flatMap((t) => t.calcs), '/metall', 'Metall & Mechanik'),
    ...HOLZ_ASSIST_CALCS.map(({ def, path }) => ({ key: `${path.slice(1).split('?')[0]}/${def.id}`, def, path, module: def.group })),
  ];
  return calcCache;
}

let cache: SearchEntry[] | null = null;
export function searchIndex(): SearchEntry[] {
  if (cache) return cache;
  cache = [
    ...MODULES.filter((m) => m.id !== 'dashboard').map((m): SearchEntry => ({ title: m.title, sub: m.description, path: m.path, kind: 'Modul', text: `${m.title} ${m.description}` })),
    ...calcs(GEOMETRY_CALCS, '/geometrie', 'Geometrie'),
    ...calcs(MILL_CALCS, '/fraesen', 'Fräsen'),
    ...calcs(SAW_CALCS, '/saegen', 'Sägen'),
    ...HOLZ_ASSIST_CALCS.map(({ def, path }): SearchEntry => ({ title: def.title, sub: `${def.group} · Rechner`, path, kind: 'Rechner', text: `${def.title} ${def.group} ${def.description ?? ''} ${def.inputs.map((i) => i.label).join(' ')}` })),
    ...calcs(Object.values(TECH_SETS).flat(), '/haustechnik', 'Haustechnik'),
    ...calcs(BAU_TABS.flatMap((t) => t.calcs), '/bau', 'Bau & Ausbau'),
    ...calcs(METALL_TABS.flatMap((t) => t.calcs), '/metall', 'Metall & Mechanik'),
    ...PATTERNS.map((p): SearchEntry => ({ title: p.name, sub: `Verlegemuster · ${p.group}`, path: `/boden?muster=${p.id}`, kind: 'Rechner', text: `${p.name} ${p.group} ${p.description} Parkett Verlegeplan Verlegemuster Stabparkett Mosaik` })),
    { title: 'Wiederkehrende Aufgaben', sub: 'Hausmeister-Plan · heute fällig, Woche, Vorlagen', path: '/plan?tab=heute', kind: 'Modul', text: 'Hausmeister Plan Wochenplan Aufgabenplan wiederkehrend Wiederholung täglich wöchentlich monatlich jährlich Turnus Routine Checkliste abhaken fällig überfällig Müll Mülltonnen rausstellen Heizungsdruck ablesen Wasserfilter rückspülen Pool Poolwasser Dachrinne Notbeleuchtung Sichtkontrolle Fluchtwege Leuchtmittel Flur Außenbereich Winterdienst streuen Rasen mähen Wochenliste drucken' },
    { title: 'Zähler ablesen', sub: 'Zählerstände · Ablese-Runde, Verbrauch, Vorjahr', path: '/zaehler?ansicht=runde', kind: 'Modul', text: 'Zähler Zählerstand Ablesung ablesen Stromzähler Wasserzähler Gaszähler Wärmemengenzähler Ölstand Heizöl Verbrauch kWh m³ Liter Zählerwechsel Monatsverbrauch Vorjahr Energie CSV Export' },
    { title: 'Schlüssel ausgeben', sub: 'Schlüssel & Ausleihe · Ausgabe, Rücknahme, Schlüsselbuch', path: '/ausleihe', kind: 'Modul', text: 'Schlüssel Generalschlüssel Schließgruppe Transponder Karte Schlüsselkasten ausleihen Ausleihe verleihen ausgeben Rückgabe zurückgeben Handwerker Firma Quittung Unterschrift Schlüsselbuch Ausgabeliste verloren Schließzylinder Werkzeug Gerät überfällig' },
    { title: 'Wand mit Paneelen verkleiden', sub: 'Unterkonstruktion · Latten, Zuschnitt, Dübel, Paneele', path: '/unterkonstruktion', kind: 'Rechner', text: 'Unterkonstruktion Lattung Latten Dachlatte Traglattung Konterlattung Wandverkleidung verkleiden beplanken Paneele Paneel Profilholz Nut und Feder Holzverkleidung Wandpaneele Akustikpaneele Lattenabstand Zuschnitt Standardlänge Dübel Schrauben Eingang Foyer' },
    { title: 'Lichtschalter anschließen', sub: 'Elektro · Aus-, Serien-, Wechsel-, Kreuz- und Tasterschaltung als Schaltbild', path: '/elektro?reiter=schalter', kind: 'Rechner', text: 'Lichtschalter verkabeln verdrahten anschließen Schalter Ausschaltung Serienschaltung Wechselschaltung Kreuzschaltung Tasterschaltung Stromstoßschalter Korrespondierende Lampendraht Schaltplan Schaltbild' },
    { title: 'Klemmen & Crimpen', sub: 'Haustechnik · Aderendhülse, WAGO-Klemme, Kabelschuh nach Querschnitt', path: '/elektro?reiter=verbinden', kind: 'Rechner', text: 'Aderendhülse Aderendhülsen Farbe Farbcode weiß grau rot schwarz blau gelb Kabelschuh Kabelschuhe Ringkabelschuh Gabelkabelschuh Flachsteckhülse Flachstecker Stoßverbinder Quetschverbinder crimpen Crimpzange quetschen verpressen WAGO 221 2273 Hebelklemme Steckklemme Dosenklemme Verbindungsklemme Vakuumklemme Querschnitt mm² Litze feindrähtig flexibel starr eindrähtig Leitung verbinden anschließen Gerät reparieren Zwillingshülse' },
    { title: 'Verteiler planen', sub: 'Elektro · Stromkreisliste, Lastverteilung L1 L2 L3, RCD-Gruppen', path: '/elektro?reiter=verteiler', kind: 'Rechner', text: 'Verteiler Unterverteilung Sicherungskasten Stromkreisverteiler Stromkreisliste Stromkreisverzeichnis Lastverteilung Phasen Außenleiter L1 L2 L3 Schieflast Unsymmetrie Neutralleiter FI RCD Leitungsschutzschalter Sicherung beschriften' },
    { title: 'Lichtplaner LED-Streifen', sub: 'Elektro · indirektes Licht, Verlegeplan, Stromplan, Netzteil', path: '/elektro?reiter=licht', kind: 'Rechner', text: 'Licht Lichtplaner LED Streifen LED-Band Voute indirekt Beleuchtung 12 V 24 V Netzteil Trafo Einspeisung Verlegeplan Stromplan Dimmer Lux Helligkeit' },
    { title: 'Netzsysteme und Schutzeinrichtungen', sub: 'Elektro · Nachschlagen', path: '/elektro?reiter=nachschlagen', kind: 'Rechner', text: 'Netzsystem Netzform TN-C TN-S TN-C-S TT IT PEN Nullung Aufteilung Neutralleiter Schutzleiter Erder Leitungsschutzschalter LS Sicherung Charakteristik B C D FI RCD Fehlerstromschutzschalter RCBO FI/LS AFDD Brandschutzschalter Überspannungsschutz SPD Typ 1 Typ 2 Typ 3 RCD Typ A Typ F Typ B Typ AC' },
    { title: 'IP-Schutzart, Schutzklassen, Badbereiche', sub: 'Elektro · Nachschlagen', path: '/elektro?reiter=nachschlagen', kind: 'Rechner', text: 'IP Schutzart IP20 IP44 IPX4 IP54 IP65 IP66 IP67 IP68 spritzwassergeschützt staubdicht wasserdicht Schutzklasse I II III Bad Dusche Badewanne Bereich 0 1 2 Schutzbereich' },
    { title: 'Profil um die Ecke biegen', sub: 'Profil biegen · Ausklinken, Biegezone, Schablone', path: '/profil-biegen', kind: 'Rechner', text: 'Profil biegen L-Profil U-Profil Winkelprofil Kunststoffprofil PVC Aluminium Kantenschutz Ecke 45 Grad 90 Grad ausklinken Ausklinkung Kerbe V-Schnitt Gehrung Biegezone erwärmen Heißluft Abwicklung Zuschnitt Schablone' },
    { title: 'Gerät reparieren', sub: 'Nachschlagen · Anleitung, Ersatzteile, Fehler per Hersteller und Typ suchen', path: '/nachschlagen?reiter=geraet', kind: 'Rechner', text: 'Gerät reparieren Reparatur Seriennummer Typenschild Hersteller Modell Bedienungsanleitung Serviceanleitung Ersatzteile Explosionszeichnung Fehlercode Störung googeln' },
    { title: 'Fliesen-Verlegeplan', sub: 'Boden · Kreuzfuge, Halbverband, Drittelverband', path: '/boden?muster=fliesen', kind: 'Rechner', text: 'Fliesen Verlegeplan fliesen legen Kreuzfuge Halbverband Drittelverband diagonal Einkaufsliste Kleber Fugenmörtel Sockelfliesen' },
    { title: 'Schiffsboden', sub: 'Verlegemuster · Verbände', path: '/boden?muster=schiffsboden', kind: 'Rechner', text: 'Schiffsboden wilder Verband unregelmäßig Dielen Laminat Parkett Verlegeplan' },
    ...MATERIALS.map((m): SearchEntry => ({ title: m.name, sub: `Material · ${m.group}`, path: '/material', kind: 'Material', text: `${m.name} ${m.group} ${m.uses.join(' ')} ${m.notes.join(' ')} ${m.sawing} ${m.milling}` })),
    ...NORMS.map((n): SearchEntry => ({ title: n.id, sub: n.title, path: '/nachschlagen?reiter=normen', kind: 'Norm', text: `${n.id} ${n.title} ${n.area} ${n.note ?? ''}` })),
    ...JOINTS.map((j): SearchEntry => ({ title: j.name, sub: `Holzverbindung · ${j.group}`, path: '/holzverbindungen', kind: 'Verbindung', text: `${j.name} ${j.description} ${j.uses.join(' ')}` })),
    ...SCREW_TYPES.map((t): SearchEntry => ({ title: t.name, sub: 'Schraubenart', path: '/gewinde?teil=schrauben', kind: 'Schraube', text: `${t.name} ${t.description} ${t.uses.join(' ')}` })),
    ...ANCHOR_TYPES.map((a): SearchEntry => ({ title: a.name, sub: 'Dübel & Anker', path: '/gewinde?teil=duebel', kind: 'Dübel', text: `${a.name} ${a.principle} ${a.products.map((p) => `${p.brand} ${p.name}`).join(' ')} ${a.notes.join(' ')}` })),
    ...GUIDES.map((g): SearchEntry => ({ title: g.title, sub: `Anleitung · ${g.trade}`, path: `/anleitungen?id=${g.id}`, kind: 'Anleitung', text: `${g.title} ${g.summary} ${g.trade} ${g.steps.map((x) => x.title).join(' ')} tauschen wechseln erneuern reparieren` })),
    ...DIAG_TREES.map((t): SearchEntry => ({ title: t.title, sub: `Diagnose · ${t.category}`, path: `/diagnose?baum=${t.id}`, kind: 'Diagnose', text: `${t.title} ${t.category} ${t.nodes.map((n) => n.question).join(' ')}` })),
  ];
  return cache;
}

const norm = fold;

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
