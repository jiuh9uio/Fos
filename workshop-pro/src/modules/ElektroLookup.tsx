import { useState } from 'react';
import { Card, Field, Notice } from '../ui/components';

/** Erste Kennziffer: Schutz gegen Berührung und Fremdkörper (DIN EN 60529). */
export const IP_FIRST: { d: string; text: string }[] = [
  { d: '0', text: 'kein Schutz' },
  { d: '1', text: 'Schutz gegen Fremdkörper ab 50 mm Durchmesser – Schutz gegen Berühren mit dem Handrücken' },
  { d: '2', text: 'Schutz gegen Fremdkörper ab 12,5 mm – fingersicher' },
  { d: '3', text: 'Schutz gegen Fremdkörper ab 2,5 mm – Schutz gegen Berühren mit Werkzeug' },
  { d: '4', text: 'Schutz gegen Fremdkörper ab 1 mm – Schutz gegen Berühren mit Draht' },
  { d: '5', text: 'staubgeschützt (Staub in schädlicher Menge dringt nicht ein) – Schutz gegen Berühren mit Draht' },
  { d: '6', text: 'staubdicht – Schutz gegen Berühren mit Draht' },
  { d: 'X', text: 'nicht angegeben (nicht geprüft oder nicht nötig)' },
];
/** Zweite Kennziffer: Schutz gegen Wasser (DIN EN 60529). */
export const IP_SECOND: { d: string; text: string }[] = [
  { d: '0', text: 'kein Schutz gegen Wasser' },
  { d: '1', text: 'Schutz gegen senkrecht fallende Tropfen' },
  { d: '2', text: 'Schutz gegen fallende Tropfen, wenn das Gerät bis 15° geneigt ist' },
  { d: '3', text: 'Schutz gegen Sprühwasser (bis 60° gegen die Senkrechte)' },
  { d: '4', text: 'Schutz gegen Spritzwasser aus allen Richtungen' },
  { d: '5', text: 'Schutz gegen Strahlwasser (Düse) aus allen Richtungen' },
  { d: '6', text: 'Schutz gegen starkes Strahlwasser' },
  { d: '7', text: 'Schutz gegen zeitweiliges Untertauchen' },
  { d: '8', text: 'Schutz gegen dauerndes Untertauchen (Bedingungen legt der Hersteller fest)' },
  { d: '9', text: 'Schutz gegen Hochdruck- und Dampfstrahlreinigung (in der Fahrzeugnorm ISO 20653 als „9K“)' },
  { d: 'X', text: 'nicht angegeben (nicht geprüft oder nicht nötig)' },
];
/** IP-Code zerlegen, z. B. „IP44“, „ip x4“, „IP65“, „IP69K“. */
export function parseIp(code: string): { first: string; second: string } | null {
  const m = /^\s*ip\s*([0-6x])\s*([0-9x])\s*k?\s*$/i.exec(code);
  if (!m) return null;
  const first = m[1].toUpperCase(), second = m[2].toUpperCase();
  return IP_FIRST.some((x) => x.d === first) && IP_SECOND.some((x) => x.d === second) ? { first, second } : null;
}

const CLASSES = [
  { k: 'Schutzklasse I', sym: 'Erdungszeichen', text: 'Metallgehäuse oder berührbare Metallteile sind an den Schutzleiter angeschlossen. Nur an Steckdosen und Anschlüssen mit Schutzleiter betreiben. Prüfung mit Schutzleiterwiderstand und -strom.' },
  { k: 'Schutzklasse II', sym: 'doppeltes Quadrat (□ im □)', text: 'Doppelte oder verstärkte Isolierung, kein Schutzleiter. Flachstecker ohne Schutzkontakt sind üblich. Prüfung mit Isolationswiderstand und Berührungsstrom.' },
  { k: 'Schutzklasse III', sym: 'Raute mit „III“', text: 'Betrieb mit Schutzkleinspannung (SELV/PELV) aus einer Sicherheitsquelle, z. B. einem Sicherheitstransformator. Kein Schutzleiter.' },
];

/** Nachschlagen im Elektro-Modul: IP-Schutzart entschlüsseln, Schutzklassen, Bereiche im Bad. */
export function ElektroLookup() {
  const [code, setCode] = useState('IP44');
  const ip = parseIp(code);
  return (
    <>
      <Card title="IP-Schutzart entschlüsseln">
        <Field label="Schutzart vom Typenschild" help="z. B. IP20, IP44, IPX4, IP65, IP67"><input type="text" aria-label="Schutzart" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
        {!ip ? <Notice kind="warn">Das ist keine gültige IP-Angabe. Sie besteht aus „IP“, einer Ziffer 0–6 (oder X) und einer Ziffer 0–9 (oder X).</Notice> : (
          <dl className="kv ip-result" data-ip-result>
            <dt>{ip.first} – Berührung und Fremdkörper</dt><dd>{IP_FIRST.find((x) => x.d === ip.first)!.text}</dd>
            <dt>{ip.second} – Wasser</dt><dd>{IP_SECOND.find((x) => x.d === ip.second)!.text}</dd>
          </dl>
        )}
        <p className="small muted">Kurzfassung der Kennziffern nach DIN EN 60529. Die Prüfbedingungen (Dauer, Wassermenge, Tiefe) stehen in der Norm bzw. beim Hersteller. Eine höhere Wasserziffer schließt die niedrigeren nicht immer ein – ein Gerät für Untertauchen (7, 8) ist nicht automatisch strahlwassergeschützt (5, 6); dann sind beide angegeben, z. B. IPX5/IPX7.</p>
        <div className="table-wrap"><table className="list small"><thead><tr><th>Ziffer</th><th>1. Kennziffer</th><th>2. Kennziffer</th></tr></thead><tbody>
          {['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <tr key={d}><td><strong>{d}</strong></td><td>{IP_FIRST.find((x) => x.d === d)?.text ?? '–'}</td><td>{IP_SECOND.find((x) => x.d === d)?.text}</td></tr>)}
        </tbody></table></div>
      </Card>
      <Card title="Schutzklassen von Geräten">
        <ul className="plain-list">{CLASSES.map((c) => <li key={c.k}><span className="print-info"><strong>{c.k}</strong> <span className="small muted">Zeichen: {c.sym}</span><br /><span className="small">{c.text}</span></span></li>)}</ul>
        <p className="small muted">Einteilung nach DIN EN 61140. Die Prüfwerte je Schutzklasse stehen im Schnelltest unter „Gerät“.</p>
      </Card>
      <Card title="Bad und Dusche: Bereiche">
        <ul className="plain-list" data-bath-zones>
          <li><span className="print-info"><strong>Bereich 0</strong><br /><span className="small">Das Innere der Badewanne oder Duschwanne. Elektrische Betriebsmittel dort mindestens IPX7.</span></span></li>
          <li><span className="print-info"><strong>Bereich 1</strong><br /><span className="small">Über der Wanne bzw. Duschwanne bis 2,25 m über dem Fußboden. Betriebsmittel mindestens IPX4.</span></span></li>
          <li><span className="print-info"><strong>Bereich 2</strong><br /><span className="small">0,60 m waagerecht um den Bereich 1 herum, ebenfalls bis 2,25 m Höhe. Betriebsmittel mindestens IPX4.</span></span></li>
        </ul>
        <ul className="hint-list small">
          <li>Wo mit Strahlwasser gereinigt wird (z. B. öffentliche Duschen), gilt in den Bereichen 1 und 2 mindestens IPX5.</li>
          <li>Für bodengleiche Duschen ohne Wanne legt die Norm eigene Maße für den Bereich 1 fest.</li>
          <li>Alle Stromkreise im Raum grundsätzlich über RCD mit höchstens 30 mA.</li>
          <li>Steckdosen und Schalter nicht in den Bereichen 0 und 1; was im Bereich 2 und daneben zulässig ist (z. B. mit Schutzkleinspannung), regelt die Norm genau.</li>
        </ul>
        <Notice>Kurzfassung nach DIN VDE 0100-701. Vor der Ausführung die geltende Ausgabe heranziehen – sie enthält weitere Bedingungen und Ausnahmen.</Notice>
      </Card>
    </>
  );
}
