/**
 * Zentrale Bewertung für die Elektrotechnik: EINE Skala für alle Bereiche.
 * Rein deterministisch – jede Einstufung folgt aus Zahlen und festen Regeln, nie aus einer Schätzung.
 *
 * Grundsätze:
 *  - „Fachlich geprüft“ vergibt das Programm NIE selbst. Der Zustand entsteht nur durch einen
 *    Freigabe-Eintrag mit Name und Datum – und fällt weg, sobald die Planung danach geändert wird.
 *  - Fehlende Angaben werden nicht durch Annahmen ersetzt, sondern als „Unvollständige Daten“ gemeldet.
 *  - „Rechnerisch plausibel“ heißt: Die Rechnung findet keinen Widerspruch. Es ist keine Messung und keine Freigabe.
 */
export type EvalState = 'plausibel' | 'geprueft' | 'warnung' | 'unzulaessig' | 'unvollstaendig' | 'pruefung' | 'freigabe';
/** Woher eine Aussage stammt */
export type EvalBasis = 'Rechnung' | 'Norm' | 'Hersteller' | 'Praxis';
export interface Finding {
  id: string;
  /** Einzelbefunde tragen nie „geprueft“ oder „freigabe“ – das sind Zustände des Ganzen */
  state: Exclude<EvalState, 'geprueft' | 'freigabe'>;
  title: string; text: string; basis: EvalBasis;
  /** betroffener Stromkreis oder Teil, falls vorhanden */ ref?: string;
}
export interface Release { name: string; date: string; note?: string; stamp: string }
export interface Evaluation {
  state: EvalState;
  findings: Finding[];
  counts: Record<Finding['state'], number>;
  /** Freigabe ist eingetragen UND passt noch zur Planung */ released: boolean;
  /** Freigabe ist eingetragen, die Planung wurde danach aber geändert */ stale: boolean;
  /** Freigabe darf eingetragen werden (nichts Unzulässiges, nichts Unvollständiges) */ canRelease: boolean;
}

export const EVAL_META: Record<EvalState, { label: string; cls: 'ok' | 'todo' | 'pruef' | 'info'; help: string }> = {
  unzulaessig: { label: 'Unzulässige Konfiguration', cls: 'todo', help: 'Die Rechnung zeigt einen Widerspruch zu einem Grenzwert. So nicht bauen – erst ändern.' },
  unvollstaendig: { label: 'Unvollständige Daten', cls: 'info', help: 'Es fehlen Angaben. Das Programm rät keine Werte, also kann es hier nichts beurteilen.' },
  pruefung: { label: 'Prüfung erforderlich', cls: 'pruef', help: 'Das kann eine Rechnung nicht entscheiden. Eine Elektrofachkraft muss es anhand der gültigen Regeln beurteilen.' },
  warnung: { label: 'Warnung', cls: 'pruef', help: 'Kein harter Verstoß, aber ein Richtwert ist überschritten oder etwas ist unüblich.' },
  freigabe: { label: 'Freigabe erforderlich', cls: 'pruef', help: 'Rechnerisch ist nichts zu beanstanden. Bevor gebaut oder eingeschaltet wird, muss eine Elektrofachkraft prüfen und freigeben.' },
  plausibel: { label: 'Rechnerisch plausibel', cls: 'ok', help: 'Die Rechnung findet keinen Widerspruch. Das ist keine Messung und keine Freigabe.' },
  geprueft: { label: 'Fachlich geprüft', cls: 'ok', help: 'Eine Fachkraft hat die Freigabe mit Name und Datum eingetragen. Das Programm kann nicht prüfen, wer das war.' },
};
/** schlimmster Zustand zuerst */
export const FINDING_ORDER: Finding['state'][] = ['unzulaessig', 'unvollstaendig', 'pruefung', 'warnung', 'plausibel'];

/** Fingerabdruck beliebiger Daten (stabil, unabhängig von der Schlüsselreihenfolge). Kein Sicherheitsmerkmal – er erkennt nur Änderungen. */
export function stampOf(value: unknown): string {
  const norm = (v: unknown): unknown => (Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])])) : typeof v === 'number' && !Number.isFinite(v) ? null : v);
  const s = JSON.stringify(norm(value)) ?? '';
  let h1 = 0x811c9dc5, h2 = 0x1b873593;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0; h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0; h2 ^= h2 >>> 13; }
  return `${h1.toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/** Gesamtzustand aus Einzelbefunden und (optionaler) Freigabe. `stamp` = Fingerabdruck der aktuellen Daten. */
export function evaluate(findings: Finding[], stamp: string, release?: Release): Evaluation {
  const counts = { unzulaessig: 0, unvollstaendig: 0, pruefung: 0, warnung: 0, plausibel: 0 } as Evaluation['counts'];
  for (const f of findings) counts[f.state] += 1;
  const sorted = [...findings].sort((a, b) => FINDING_ORDER.indexOf(a.state) - FINDING_ORDER.indexOf(b.state));
  const canRelease = counts.unzulaessig === 0 && counts.unvollstaendig === 0 && findings.length > 0;
  const has = !!release && !!release.name.trim();
  const released = has && canRelease && release!.stamp === stamp;
  const stale = has && release!.stamp !== stamp;
  const worst = FINDING_ORDER.find((s) => s !== 'plausibel' && counts[s] > 0);
  // Reihenfolge: Unzulässiges und Lücken schlagen alles. Danach zählt die Freigabe der Fachkraft; ohne sie bleibt „Freigabe erforderlich“ bzw. der offene Punkt.
  const state: EvalState = worst === 'unzulaessig' || worst === 'unvollstaendig' ? worst : released ? 'geprueft' : !findings.length ? 'unvollstaendig' : worst ?? 'freigabe';
  return { state, findings: sorted, counts, released, stale, canRelease };
}
