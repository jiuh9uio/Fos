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

/** Netzsysteme: Buchstabe 1 = Erdung der Stromquelle, Buchstabe 2 = Erdung der Körper (Gehäuse). Kurzfassung nach DIN VDE 0100-100. */
export const NETS: { k: string; text: string; seen: string }[] = [
  { k: 'TN-C', text: 'Neutralleiter und Schutzleiter sind ein gemeinsamer Leiter (PEN). Fällt der PEN aus, können Gehäuse Spannung führen. RCDs wirken im TN-C-Teil nicht.', seen: 'ältere Anlagen („klassische Nullung“), oft noch in Hausanschluss und Steigleitung' },
  { k: 'TN-S', text: 'Neutralleiter (N) und Schutzleiter (PE) laufen auf ganzer Länge getrennt.', seen: 'neuere Anlagen ab der Aufteilung' },
  { k: 'TN-C-S', text: 'Bis zu einem Aufteilungspunkt ein PEN, danach getrennt in N und PE. Nach der Aufteilung dürfen N und PE nie wieder verbunden werden.', seen: 'sehr verbreitet in Wohnhäusern: PEN bis zum Hausanschluss oder Zählerplatz, danach fünfadrig bzw. dreiadrig getrennt' },
  { k: 'TT', text: 'Die Stromquelle ist geerdet, die Gehäuse haben einen eigenen Anlagenerder. Ein Körperschluss löst eine Überstrom-Sicherung meist nicht schnell genug aus – deshalb ist hier der RCD der übliche Fehlerschutz.', seen: 'ländliche Netze, manche Netzbetreiber; Baustellen, Gartenhäuser mit eigenem Erder' },
  { k: 'IT', text: 'Die Stromquelle ist nicht oder nur hochohmig geerdet. Ein erster Fehler schaltet nicht ab, sondern wird von einer Isolationsüberwachung gemeldet.', seen: 'Operationssäle, Industrie mit hoher Verfügbarkeit; im Wohnhaus praktisch nicht' },
];
/** Schutzeinrichtungen im Verteiler – wogegen sie schützen. */
export const DEVICES: { k: string; short: string; text: string }[] = [
  { k: 'Leitungsschutzschalter', short: 'LS, „Sicherung“', text: 'Schützt die Leitung vor Überlast und Kurzschluss. Die Charakteristik (B, C, D) sagt, wie hoch der Strom kurz sein darf, bevor er sofort auslöst – grob B ab etwa 3–5-fachem, C ab 5–10-fachem, D ab 10–20-fachem Nennstrom. Welcher Nennstrom zur Leitung passt, hängt von Querschnitt, Verlegeart und Häufung ab (Rechner „Kabel auslegen“).' },
  { k: 'Fehlerstrom-Schutzschalter', short: 'RCD, „FI“', text: 'Vergleicht hin- und zurückfließenden Strom. Fließt ein Teil über einen Menschen oder das Gehäuse zur Erde ab, schaltet er ab. Mit 30 mA Bemessungsfehlerstrom dient er auch als zusätzlicher Schutz bei direktem Berühren. Schützt nicht vor Überlast.' },
  { k: 'FI/LS-Schalter', short: 'RCBO', text: 'RCD und Leitungsschutzschalter in einem Gerät, für einen Stromkreis. Ein Fehler schaltet nur diesen Stromkreis ab, nicht eine ganze Gruppe.' },
  { k: 'Brandschutzschalter', short: 'AFDD', text: 'Erkennt gefährliche Lichtbögen (z. B. gequetschte Leitung, lockere Klemme), die weder LS noch RCD sehen. Wo er gefordert oder empfohlen ist, regelt DIN VDE 0100-420 in der geltenden Fassung.' },
  { k: 'Überspannungsschutz', short: 'SPD, Typ 1 / 2 / 3', text: 'Leitet Spannungsspitzen (Blitz, Schalthandlungen) ab. Typ 1 für Blitzströme (z. B. mit äußerem Blitzschutz), Typ 2 im Verteiler, Typ 3 als Geräteschutz nahe am Verbraucher. Kombi-Ableiter vereinen Typ 1 und 2. Auswahl nach DIN VDE 0100-443 und -534.' },
];
/** RCD-Typen – welche Fehlerströme sie erkennen. */
export const RCD_TYPES: { k: string; text: string }[] = [
  { k: 'Typ AC', text: 'nur reinen Wechsel-Fehlerstrom. In Deutschland für neue Anlagen nicht mehr üblich.' },
  { k: 'Typ A', text: 'Wechsel- und pulsierenden Gleich-Fehlerstrom. Der übliche Typ im Wohnhaus.' },
  { k: 'Typ F', text: 'wie Typ A, zusätzlich Mischfrequenzen – für Geräte mit einphasigem Frequenzumrichter (z. B. manche Waschmaschinen, Wärmepumpen).' },
  { k: 'Typ B', text: 'zusätzlich glatten Gleich-Fehlerstrom – wenn Geräte solche Fehlerströme erzeugen können (z. B. dreiphasige Umrichter, manche Ladeeinrichtungen). Welcher Typ nötig ist, gibt der Gerätehersteller an.' },
];

/** Nachschlagen im Elektro-Modul: IP-Schutzart entschlüsseln, Schutzklassen, Bereiche im Bad, Netzsysteme, Schutzeinrichtungen. */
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
      <Card title="Netzsysteme: TN-C, TN-S, TT …">
        <p className="small">Der erste Buchstabe sagt, wie die Stromquelle geerdet ist (T = direkt geerdet, I = nicht geerdet), der zweite, wie die Gehäuse geerdet sind (T = eigener Erder, N = über den Schutzleiter des Netzes). C = Neutral- und Schutzleiter gemeinsam, S = getrennt.</p>
        <ul className="plain-list" data-net-systems>{NETS.map((n) => <li key={n.k}><span className="print-info"><strong>{n.k}</strong><br /><span className="small">{n.text}</span><br /><span className="small muted">Wo man es antrifft: {n.seen}</span></span></li>)}</ul>
        <Notice kind="warn">Welches Netzsystem vorliegt, sagt der Netzbetreiber bzw. die Anlagendokumentation – nicht die Aderfarbe. Eine Verbindung zwischen N und PE nach dem Aufteilungspunkt ist ein Fehler, den man nur durch Messen findet.</Notice>
      </Card>
      <Card title="Was steckt im Verteiler? Schutzeinrichtungen">
        <ul className="plain-list" data-protect-devices>{DEVICES.map((d) => <li key={d.k}><span className="print-info"><strong>{d.k}</strong> <span className="small muted">{d.short}</span><br /><span className="small">{d.text}</span></span></li>)}</ul>
        <h4>RCD-Typen</h4>
        <ul className="plain-list" data-rcd-types>{RCD_TYPES.map((t) => <li key={t.k}><span className="print-info"><strong>{t.k}</strong> erkennt {t.text}</span></li>)}</ul>
        <Notice>Kurzfassung zum Verstehen – nicht am Normtext geprüft (siehe Nachschlagen → Normen: Status „nicht verifiziert“). Auswahl, Bemessung und Prüfung richten sich nach der geltenden Normausgabe, den Herstellerangaben und den Vorgaben des Netzbetreibers und gehören in die Hand einer Elektrofachkraft.</Notice>
      </Card>
    </>
  );
}
