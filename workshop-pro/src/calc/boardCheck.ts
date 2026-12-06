/**
 * Meister-Check: geht den Verteiler so durch, wie man es beim Aufbau tut – Trennen, Überspannung, Fehlerstrom,
 * Brandschutz, Platz, Beschriftung. Reine Rechenlogik.
 *
 * Herkunft der Aussagen (steht bei jedem Punkt dabei):
 * - „Norm“: aus Fachartikeln und Herstellerunterlagen ZU den Normen (DIN VDE 0100-410/-420/-443/-534, DIN 18015-2).
 *   Die Normtexte selbst wurden nicht eingesehen – daher immer „prüfen“, nie „erfüllt“.
 * - „Praxis“: übliche Vorgehensweise, keine Normforderung.
 * - „Hersteller“: Angaben von Anbietern (Löschmodule) – nicht unabhängig geprüft.
 * Das Programm stellt keine Normkonformität fest. Die Entscheidung trifft die Elektrofachkraft.
 */
import type { Board, ExtraId } from './distribution';
import { RCD_MAX_CIRCUITS, afddApplies } from './boardPlan';
import { boardLayout, rcdNames } from './boardLayout';

export type CheckState = 'ok' | 'todo' | 'check' | 'info';
export interface CheckItem { id: string; title: string; state: CheckState; text: string; source: 'Norm' | 'Praxis' | 'Hersteller'; /** Baustein, der sich per Knopf einbauen lässt */ add?: ExtraId | 'fi' }
/** Reserve im Verteiler als Planungswert (Empfehlung rund 20 % – Herstellerunterlage zur DIN 18015-2) */
export const RESERVE_SHARE = 0.2;

export const RISKS: { id: keyof NonNullable<Board['risk']>; label: string; help: string }[] = [
  { id: 'neu', label: 'Neue Anlage oder größere Änderung', help: 'Neubau, neuer Verteiler oder Erweiterung – dann gelten die heutigen Regeln.' },
  { id: 'freileitung', label: 'Strom kommt über eine Freileitung', help: 'Leitung über Masten zum Haus statt Erdkabel.' },
  { id: 'schlaf', label: 'Räume, in denen geschlafen wird', help: 'Schlafzimmer, Kinderzimmer, Gästezimmer, Heim, Hotel.' },
  { id: 'brennbar', label: 'Holzbau oder brennbare Baustoffe', help: 'Holzständerbau, Holzverkleidung, Dämmung aus brennbarem Material.' },
  { id: 'feuer', label: 'Feuergefährdeter Betrieb', help: 'Holzstaub, Heu, Stroh, Papier, Lager mit brennbaren Stoffen.' },
  { id: 'gueter', label: 'Unersetzbare Dinge im Gebäude', help: 'Archiv, Sammlung, Kunst, Daten ohne Sicherung.' },
  { id: 'unbeaufsichtigt', label: 'Verteiler unbeaufsichtigt oder im Fluchtweg', help: 'Keller, Dachboden, Nebengebäude, Treppenhaus – ein Brand würde spät bemerkt oder versperrt den Weg.' },
  { id: 'dc', label: 'Wallbox, Solaranlage, Wärmepumpe oder Frequenzumrichter', help: 'Geräte, die glatte Gleichfehlerströme erzeugen können.' },
];

export function masterCheck(board: Board): CheckItem[] {
  const r = board.risk ?? {}, ex = new Set(board.extras ?? []), out: CheckItem[] = [];
  const rcds = rcdNames(board), lay = boardLayout(board);
  const behind = board.circuits.filter((c) => !c.rcbo && c.rcd.trim()), own = board.circuits.filter((c) => c.rcbo);
  const bare = board.circuits.filter((c) => !c.rcbo && !c.rcd.trim());

  out.push(ex.has('haupt')
    ? { id: 'haupt', title: 'Abschalten', state: 'ok', source: 'Praxis', text: 'Hauptschalter ist eingeplant – damit lässt sich der ganze Verteiler mit einem Griff abschalten.' }
    : { id: 'haupt', title: 'Abschalten', state: 'todo', source: 'Praxis', add: 'haupt', text: 'Kein Hauptschalter. Üblich ist einer im Verteiler, damit man zum Arbeiten alles auf einmal abschalten kann. Sonst muss an der Vorsicherung getrennt werden.' });

  if (ex.has('spd')) out.push({ id: 'spd', title: 'Überspannung', state: 'check', source: 'Norm', text: `Überspannungsschutz ist eingeplant. Typ und Ausführung legt die Elektrofachkraft fest${r.freileitung ? ' – bei Freileitung wird in Fachartikeln zur DIN VDE 0100-443 ein Ableiter Typ 1 genannt' : ''}.` });
  else if (r.neu) out.push({ id: 'spd', title: 'Überspannung', state: 'todo', source: 'Norm', add: 'spd', text: `Kein Überspannungsschutz. In neuen Anlagen und bei größeren Änderungen wird er nach DIN VDE 0100-443/-534 gefordert (Stand Fachartikel; verbindlich seit Ende der Übergangsfrist im Dezember 2018).${r.freileitung ? ' Bei Freileitung wird ein Ableiter Typ 1 genannt.' : ''} Ob er hier im Unterverteiler sitzen muss oder schon am Zählerplatz vorhanden ist, klärt die Elektrofachkraft.` });
  else out.push({ id: 'spd', title: 'Überspannung', state: 'info', source: 'Norm', add: 'spd', text: 'Kein Überspannungsschutz eingeplant. Für bestehende Anlagen gibt es keine Nachrüstforderung; in neuen Anlagen wird er nach DIN VDE 0100-443/-534 gefordert. Oben „Neue Anlage“ ankreuzen, wenn das hier zutrifft.' });

  if (!board.circuits.length) out.push({ id: 'rcd', title: 'Fehlerstromschutz', state: 'info', source: 'Norm', text: 'Noch keine Stromkreise.' });
  else if (bare.length) out.push({ id: 'rcd', title: 'Fehlerstromschutz', state: 'check', source: 'Norm', add: 'fi', text: `${bare.length} Stromkreis(e) ohne FI: ${bare.map((c) => c.nr || c.name).join(', ')}. Steckdosen bis 32 A und in Wohnungen auch Licht brauchen laut Fachartikeln zur DIN VDE 0100-410 einen RCD mit höchstens 30 mA. Für jeden dieser Stromkreise prüfen, ob eine Ausnahme wirklich gilt.` });
  else out.push({ id: 'rcd', title: 'Fehlerstromschutz', state: 'ok', source: 'Norm', text: `Alle Stromkreise haben einen Fehlerstromschutz (${rcds.length} RCD${own.length ? `, ${own.length} FI/LS-Schalter` : ''}).` });

  const groups = rcds.length + own.length;
  if (board.circuits.length > 3) {
    const full = rcds.filter((n) => behind.filter((c) => c.rcd.trim() === n).length > RCD_MAX_CIRCUITS);
    if (groups < 2) out.push({ id: 'aufteilung', title: 'Aufteilung', state: 'todo', source: 'Norm', add: 'fi', text: 'Alles hängt an einem einzigen RCD. Löst er aus, ist alles dunkel. Grundsatz nach DIN 18015-2: Das Abschalten eines FI darf nicht alle Stromkreise ausfallen lassen – auf mindestens zwei verteilen, zum Beispiel Licht und Steckdosen getrennt.' });
    else if (full.length) out.push({ id: 'aufteilung', title: 'Aufteilung', state: 'check', source: 'Norm', add: 'fi', text: `Mehr als ${RCD_MAX_CIRCUITS} Stromkreise hinter ${full.join(', ')}. Als Planungswert gelten höchstens ${RCD_MAX_CIRCUITS} je 4-poligem RCD (Herstellerunterlage zur DIN 18015, nicht am Normtext geprüft).` });
    else out.push({ id: 'aufteilung', title: 'Aufteilung', state: 'ok', source: 'Norm', text: 'Die Stromkreise sind auf mehrere Fehlerstromschutz-Geräte verteilt.' });
  }

  if (r.dc) {
    const b = rcds.filter((n) => board.rcdInfo?.[n]?.type === 'B');
    out.push({ id: 'rcdtyp', title: 'FI-Typ', state: 'check', source: 'Norm', text: `Wallbox, Solaranlage, Wärmepumpe oder Frequenzumrichter: Ein RCD Typ A erkennt glatte Gleichfehlerströme nicht. ${b.length ? `Typ B ist gewählt bei ${b.join(', ')}.` : 'Bisher ist kein RCD als Typ B gewählt.'} Welcher Typ nötig ist (A, F, B oder eine Gleichfehlerstrom-Erkennung im Gerät), steht in der Anleitung des Geräts – danach richten.` });
  }

  const arc = [r.schlaf && 'Räume mit Schlafgelegenheiten', r.brennbar && 'brennbare Baustoffe', r.feuer && 'feuergefährdeter Betrieb', r.gueter && 'unersetzbare Güter'].filter(Boolean) as string[];
  const cand = board.circuits.filter(afddApplies), with_ = cand.filter((c) => c.afdd);
  if (arc.length) out.push(with_.length
    ? { id: 'afdd', title: 'Brandschutzschalter (AFDD)', state: 'check', source: 'Norm', text: `Risiko: ${arc.join(', ')}. AFDD eingeplant bei ${with_.length} von ${cand.length} einphasigen Stromkreisen bis 16 A. Prüfen, ob alle betroffenen Stromkreise erfasst sind – im Baukasten das Gerät antippen und tauschen oder „AFDD + B16“ nehmen.` }
    : { id: 'afdd', title: 'Brandschutzschalter (AFDD)', state: 'todo', source: 'Norm', text: `Risiko: ${arc.join(', ')}. Für genau diese Fälle empfiehlt DIN VDE 0100-420 (Ausgabe 2022-06) den Brandschutzschalter und verlangt eine Risikobewertung. Eine Einbaupflicht ist es nicht. Bisher ist keiner eingeplant – Bausteine „AFDD + B10“ und „AFDD + B16“.` });
  else out.push({ id: 'afdd', title: 'Brandschutzschalter (AFDD)', state: 'info', source: 'Norm', text: 'Keines der Risiken angekreuzt, für die DIN VDE 0100-420 (Ausgabe 2022-06) den Brandschutzschalter empfiehlt (Schlafräume, brennbare Baustoffe, feuergefährdeter Betrieb, unersetzbare Güter). Die Risikobewertung gehört trotzdem zur Planung.' });

  const fire = [r.unbeaufsichtigt && 'Verteiler unbeaufsichtigt oder im Fluchtweg', r.brennbar && 'brennbare Baustoffe', r.feuer && 'feuergefährdeter Betrieb', r.gueter && 'unersetzbare Güter'].filter(Boolean) as string[];
  const LOESCH = 'Löschmodule für die Hutschiene geben laut Hersteller ein Löschaerosol ab, wenn es im Kasten sehr heiß wird (thermischer Auslöser um 175 °C, ohne Stromanschluss). Keine Norm fordert sie, und sie ersetzen weder RCD noch Brandschutzschalter: Sie löschen erst, wenn es schon brennt. Eignung, Zulassung und passendes Gehäusevolumen stehen im Datenblatt.';
  if (ex.has('loesch')) out.push({ id: 'loesch', title: 'Löschmodul', state: 'check', source: 'Hersteller', text: `Löschmodul ist eingeplant. ${LOESCH}` });
  else if (fire.length) out.push({ id: 'loesch', title: 'Löschmodul', state: 'check', source: 'Hersteller', add: 'loesch', text: `Risiko: ${fire.join(', ')}. Ein Löschmodul kann hier sinnvoll sein. ${LOESCH}` });
  else out.push({ id: 'loesch', title: 'Löschmodul', state: 'info', source: 'Hersteller', add: 'loesch', text: `Kein besonderes Brandrisiko angekreuzt. ${LOESCH}` });

  const total = lay.rows * lay.perRow, free = total - lay.used, share = total ? free / total : 0;
  out.push(share + 1e-9 >= RESERVE_SHARE
    ? { id: 'reserve', title: 'Platzreserve', state: 'ok', source: 'Norm', text: `${free} von ${total} Teilungseinheiten sind frei (${Math.round(share * 100)} %). Empfohlen wird eine Reserve von rund 20 % für spätere Erweiterungen (Herstellerunterlage zur DIN 18015-2).` }
    : { id: 'reserve', title: 'Platzreserve', state: 'todo', source: 'Norm', text: `Nur ${free} von ${total} Teilungseinheiten frei (${Math.round(share * 100)} %). Empfohlen wird eine Reserve von rund 20 % (Herstellerunterlage zur DIN 18015-2) – einen größeren Verteiler oder eine Reihe mehr einplanen.` });

  const unnamed = board.circuits.filter((c) => !c.name.trim());
  out.push(unnamed.length
    ? { id: 'beschriftung', title: 'Beschriftung', state: 'todo', source: 'Praxis', text: `${unnamed.length} Stromkreis(e) ohne Namen: ${unnamed.map((c) => c.nr).join(', ')}. Jedes Gerät im Bild antippen und eintragen, was es versorgt – dann stimmen auch Stromkreisliste und Etiketten.` }
    : { id: 'beschriftung', title: 'Beschriftung', state: board.circuits.length ? 'ok' : 'info', source: 'Praxis', text: board.circuits.length ? 'Alle Stromkreise haben einen Namen. Etiketten lassen sich unten drucken.' : 'Noch keine Stromkreise.' });
  return out;
}
