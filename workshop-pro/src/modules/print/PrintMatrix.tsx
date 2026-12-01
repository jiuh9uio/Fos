import { MATRIX } from '../../print/matrix';
import { Card, Notice } from '../../ui/components';

const TONE = { umgesetzt: 'good', teilweise: 'warn', offen: 'bad' } as const;
/** Ehrliche Übersicht: welche Hersteller auf welchem Weg laufen, was geprüft ist und was fehlt. */
export function PrintMatrix() {
  return (
    <Card title="Welche Drucker funktionieren – und wie">
      <Notice>„Umgesetzt“ heißt: im Programm vorhanden und mit Tests abgesichert. An echten Druckern ist bisher nichts erprobt – der erste Testdruck vor Ort entscheidet.</Notice>
      <div className="print-matrix" data-print-matrix>{MATRIX.map((r) => (
        <div key={r.vendor} className="matrix-row">
          <h3 className="sub-h">{r.vendor} <span className={`badge ${TONE[r.state]}`}>{r.state}</span></h3>
          <dl className="kv small"><dt>Modelle</dt><dd>{r.models}</dd><dt>Weg</dt><dd>{r.way}</dd><dt>Verbindung</dt><dd>{r.connections}</dd><dt>Funktionen</dt><dd>{r.functions}</dd><dt>Hinweis</dt><dd>{r.note}</dd></dl>
        </div>
      ))}</div>
    </Card>
  );
}
