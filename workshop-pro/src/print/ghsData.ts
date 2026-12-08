/**
 * Gefahrstoff-Kennzeichnung (GHS/CLP): die neun Gefahrenpiktogramme, Signalwörter, Gefahrenhinweise (H-/EUH-Sätze) und Sicherheitshinweise (P-Sätze).
 *
 * WICHTIG – Herkunft und Grenzen (steht auch im Programm):
 *  - Die PIKTOGRAMME sind die GHS-Piktogramme der Vereinten Nationen, unverändert von Wikimedia Commons übernommen (dort als gemeinfrei
 *    ausgewiesen, siehe ghs-pictograms/QUELLE.md). Ein Abgleich Bild für Bild mit Anhang V der CLP-Verordnung (EG) Nr. 1272/2008 fand nicht statt.
 *  - Der WORTLAUT der H-, EUH- und P-Sätze ist ohne Abgleich mit dem aktuellen Verordnungstext hinterlegt (Anhang III und IV ändern sich
 *    mit den Anpassungen, z. B. bei den P-Sätzen zu ärztlicher Hilfe). Sätze, bei denen der Wortlaut unsicher war, fehlen bewusst –
 *    sie lassen sich als eigener Text eintragen. Maßgeblich ist immer das Originaletikett bzw. das Sicherheitsdatenblatt.
 *  - Das Programm entscheidet NICHT, welches Piktogramm oder welcher Satz zu einem Produkt gehört. Es wird abgeschrieben, was auf dem Original steht.
 */
import explos from './ghs-pictograms/explos.svg?raw';
import flamme from './ghs-pictograms/flamme.svg?raw';
import rondflam from './ghs-pictograms/rondflam.svg?raw';
import bottle from './ghs-pictograms/bottle.svg?raw';
import acid from './ghs-pictograms/acid.svg?raw';
import skull from './ghs-pictograms/skull.svg?raw';
import exclam from './ghs-pictograms/exclam.svg?raw';
import silhouette from './ghs-pictograms/silhouette.svg?raw';
import pollu from './ghs-pictograms/pollu.svg?raw';
export interface Pictogram { id: string; code: string; name: string; plain: string; /** vollständige SVG-Datei (Raute mit rotem Rand und Symbol) */ svg: string }
const P = (id: string, code: string, name: string, plain: string, svg: string): Pictogram => ({ id, code, name, plain, svg });
export const PICTOGRAMS: Pictogram[] = [
  P('explos', 'GHS01', 'Explodierende Bombe', 'kann explodieren', explos),
  P('flamme', 'GHS02', 'Flamme', 'brennt leicht', flamme),
  P('rondflam', 'GHS03', 'Flamme über einem Kreis', 'facht Feuer an (brandfördernd)', rondflam),
  P('bottle', 'GHS04', 'Gasflasche', 'Gas unter Druck', bottle),
  P('acid', 'GHS05', 'Ätzwirkung', 'ätzt Haut, Augen oder Metall', acid),
  P('skull', 'GHS06', 'Totenkopf mit gekreuzten Knochen', 'giftig – schon kleine Mengen', skull),
  P('exclam', 'GHS07', 'Ausrufezeichen', 'reizt, macht krank oder allergisch', exclam),
  P('silhouette', 'GHS08', 'Gesundheitsgefahr', 'schadet dem Körper auf Dauer', silhouette),
  P('pollu', 'GHS09', 'Umwelt', 'schadet Gewässern, Fischen und Pflanzen', pollu),
];
export const pictogramOf = (id: string) => PICTOGRAMS.find((p) => p.id === id);
/**
 * Piktogramm als SVG. Die Datei bleibt, wie sie ist; nur für Schwarz-Weiß-Drucker wird das Rot des Rands durch Schwarz ersetzt.
 * `data-ghs` markiert das Bild für die Druckprüfung.
 */
export function pictogramSvg(p: Pictogram, mono = false): string {
  const svg = p.svg.slice(p.svg.indexOf('<svg')).replace(/<svg\b/, '<svg data-ghs="1"');
  return mono ? svg.replace(/fill="(red|#f00)"/gi, 'fill="#000"').replace(/fill:#ff0000/gi, 'fill:#000000') : svg;
}
/** Ist dieses Bild ein Gefahrenpiktogramm? (für die Druckprüfung: darf nie stillschweigend wegfallen) */
export const isPictogramSrc = (src: string) => src.startsWith('data:image/svg+xml') && src.includes('data-ghs');
export const pictogramSrc = (p: Pictogram, mono = false) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pictogramSvg(p, mono))}`;

export type SignalWord = '' | 'Gefahr' | 'Achtung';
export const SIGNAL_WORDS: { id: SignalWord; label: string; hint: string }[] = [
  { id: 'Gefahr', label: 'Gefahr', hint: 'steht bei den schwereren Gefahren' },
  { id: 'Achtung', label: 'Achtung', hint: 'steht bei den weniger schweren Gefahren' },
  { id: '', label: 'keins', hint: 'auf dem Original steht kein Signalwort' },
];

export interface Statement { code: string; text: string }
const list = (raw: string): Statement[] => raw.trim().split('\n').map((l) => { const i = l.indexOf('|'); return { code: l.slice(0, i).trim(), text: l.slice(i + 1).trim() }; });

/** Gefahrenhinweise. Wortlaut nicht mit dem aktuellen Anhang III der CLP-Verordnung abgeglichen (siehe Kopf der Datei). */
export const H_STATEMENTS: Statement[] = list(`
H200|Instabil, explosiv.
H201|Explosiv, Gefahr der Massenexplosion.
H202|Explosiv; große Gefahr durch Splitter, Spreng- und Wurfstücke.
H203|Explosiv; Gefahr durch Feuer, Luftdruck oder Splitter, Spreng- und Wurfstücke.
H204|Gefahr durch Feuer oder Splitter, Spreng- und Wurfstücke.
H205|Gefahr der Massenexplosion bei Feuer.
H220|Extrem entzündbares Gas.
H221|Entzündbares Gas.
H222|Extrem entzündbares Aerosol.
H223|Entzündbares Aerosol.
H224|Flüssigkeit und Dampf extrem entzündbar.
H225|Flüssigkeit und Dampf leicht entzündbar.
H226|Flüssigkeit und Dampf entzündbar.
H228|Entzündbarer Feststoff.
H229|Behälter steht unter Druck: Kann bei Erwärmung bersten.
H240|Erwärmung kann Explosion verursachen.
H241|Erwärmung kann Brand oder Explosion verursachen.
H242|Erwärmung kann Brand verursachen.
H250|Entzündet sich in Berührung mit Luft von selbst.
H251|Selbsterhitzungsfähig; kann in Brand geraten.
H252|In großen Mengen selbsterhitzungsfähig; kann in Brand geraten.
H260|In Berührung mit Wasser entstehen entzündbare Gase, die sich spontan entzünden können.
H261|In Berührung mit Wasser entstehen entzündbare Gase.
H270|Kann Brand verursachen oder verstärken; Oxidationsmittel.
H271|Kann Brand oder Explosion verursachen; starkes Oxidationsmittel.
H272|Kann Brand verstärken; Oxidationsmittel.
H280|Enthält Gas unter Druck; kann bei Erwärmung explodieren.
H281|Enthält tiefgekühltes Gas; kann Kälteverbrennungen oder -verletzungen verursachen.
H290|Kann gegenüber Metallen korrosiv sein.
H300|Lebensgefahr bei Verschlucken.
H301|Giftig bei Verschlucken.
H302|Gesundheitsschädlich bei Verschlucken.
H304|Kann bei Verschlucken und Eindringen in die Atemwege tödlich sein.
H310|Lebensgefahr bei Hautkontakt.
H311|Giftig bei Hautkontakt.
H312|Gesundheitsschädlich bei Hautkontakt.
H314|Verursacht schwere Verätzungen der Haut und schwere Augenschäden.
H315|Verursacht Hautreizungen.
H317|Kann allergische Hautreaktionen verursachen.
H318|Verursacht schwere Augenschäden.
H319|Verursacht schwere Augenreizung.
H330|Lebensgefahr bei Einatmen.
H331|Giftig bei Einatmen.
H332|Gesundheitsschädlich bei Einatmen.
H334|Kann bei Einatmen Allergie, asthmaartige Symptome oder Atembeschwerden verursachen.
H335|Kann die Atemwege reizen.
H336|Kann Schläfrigkeit und Benommenheit verursachen.
H340|Kann genetische Defekte verursachen.
H341|Kann vermutlich genetische Defekte verursachen.
H350|Kann Krebs erzeugen.
H350i|Kann bei Einatmen Krebs erzeugen.
H351|Kann vermutlich Krebs erzeugen.
H360|Kann die Fruchtbarkeit beeinträchtigen oder das Kind im Mutterleib schädigen.
H360F|Kann die Fruchtbarkeit beeinträchtigen.
H360D|Kann das Kind im Mutterleib schädigen.
H360FD|Kann die Fruchtbarkeit beeinträchtigen. Kann das Kind im Mutterleib schädigen.
H360Fd|Kann die Fruchtbarkeit beeinträchtigen. Kann vermutlich das Kind im Mutterleib schädigen.
H360Df|Kann das Kind im Mutterleib schädigen. Kann vermutlich die Fruchtbarkeit beeinträchtigen.
H361|Kann vermutlich die Fruchtbarkeit beeinträchtigen oder das Kind im Mutterleib schädigen.
H361f|Kann vermutlich die Fruchtbarkeit beeinträchtigen.
H361d|Kann vermutlich das Kind im Mutterleib schädigen.
H361fd|Kann vermutlich die Fruchtbarkeit beeinträchtigen. Kann vermutlich das Kind im Mutterleib schädigen.
H362|Kann Säuglinge über die Muttermilch schädigen.
H370|Schädigt die Organe.
H371|Kann die Organe schädigen.
H372|Schädigt die Organe bei längerer oder wiederholter Exposition.
H373|Kann die Organe schädigen bei längerer oder wiederholter Exposition.
H400|Sehr giftig für Wasserorganismen.
H410|Sehr giftig für Wasserorganismen mit langfristiger Wirkung.
H411|Giftig für Wasserorganismen, mit langfristiger Wirkung.
H412|Schädlich für Wasserorganismen, mit langfristiger Wirkung.
H413|Kann für Wasserorganismen schädlich sein, mit langfristiger Wirkung.
H420|Schädigt die öffentliche Gesundheit und die Umwelt durch Ozonabbau in der äußeren Atmosphäre.
EUH014|Reagiert heftig mit Wasser.
EUH018|Kann bei Verwendung explosionsfähige/entzündbare Dampf/Luft-Gemische bilden.
EUH019|Kann explosionsfähige Peroxide bilden.
EUH029|Entwickelt bei Berührung mit Wasser giftige Gase.
EUH031|Entwickelt bei Berührung mit Säure giftige Gase.
EUH032|Entwickelt bei Berührung mit Säure sehr giftige Gase.
EUH044|Explosionsgefahr bei Erhitzen unter Einschluss.
EUH066|Wiederholter Kontakt kann zu spröder oder rissiger Haut führen.
EUH070|Giftig bei Berührung mit den Augen.
EUH071|Wirkt ätzend auf die Atemwege.
EUH202|Cyanacrylat. Gefahr. Klebt innerhalb von Sekunden Haut und Augenlider zusammen. Darf nicht in die Hände von Kindern gelangen.
EUH204|Enthält Isocyanate. Kann allergische Reaktionen hervorrufen.
EUH205|Enthält epoxidhaltige Verbindungen. Kann allergische Reaktionen hervorrufen.
EUH206|Achtung! Nicht zusammen mit anderen Produkten verwenden, da gefährliche Gase (Chlor) freigesetzt werden können.
EUH208|Enthält … (Name des sensibilisierenden Stoffes). Kann allergische Reaktionen hervorrufen.
EUH210|Sicherheitsdatenblatt auf Anfrage erhältlich.
EUH401|Zur Vermeidung von Risiken für Mensch und Umwelt die Gebrauchsanleitung einhalten.
`);

/** Sicherheitshinweise – eine Auswahl der häufigen Sätze, NICHT die vollständige Liste. Wortlaut nicht mit dem aktuellen Anhang IV abgeglichen. */
export const P_STATEMENTS: Statement[] = list(`
P101|Ist ärztlicher Rat erforderlich, Verpackung oder Kennzeichnungsetikett bereithalten.
P102|Darf nicht in die Hände von Kindern gelangen.
P201|Vor Gebrauch besondere Anweisungen einholen.
P202|Vor Gebrauch alle Sicherheitshinweise lesen und verstehen.
P210|Von Hitze, heißen Oberflächen, Funken, offenen Flammen und anderen Zündquellen fernhalten. Nicht rauchen.
P211|Nicht gegen offene Flamme oder andere Zündquelle sprühen.
P220|Von Kleidung und anderen brennbaren Materialien fernhalten.
P233|Behälter dicht verschlossen halten.
P234|Nur in Originalverpackung aufbewahren.
P235|Kühl halten.
P240|Behälter und zu befüllende Anlage erden.
P251|Nicht durchstechen oder verbrennen, auch nicht nach Gebrauch.
P260|Staub/Rauch/Gas/Nebel/Dampf/Aerosol nicht einatmen.
P261|Einatmen von Staub/Rauch/Gas/Nebel/Dampf/Aerosol vermeiden.
P262|Nicht in die Augen, auf die Haut oder auf die Kleidung gelangen lassen.
P264|Nach Gebrauch … gründlich waschen.
P270|Bei Gebrauch nicht essen, trinken oder rauchen.
P271|Nur im Freien oder in gut belüfteten Räumen verwenden.
P272|Kontaminierte Arbeitskleidung nicht außerhalb des Arbeitsplatzes tragen.
P273|Freisetzung in die Umwelt vermeiden.
P280|Schutzhandschuhe/Schutzkleidung/Augenschutz/Gesichtsschutz tragen.
P301+P310|BEI VERSCHLUCKEN: Sofort GIFTINFORMATIONSZENTRUM/Arzt/… anrufen.
P301+P312|BEI VERSCHLUCKEN: Bei Unwohlsein GIFTINFORMATIONSZENTRUM/Arzt/… anrufen.
P301+P330+P331|BEI VERSCHLUCKEN: Mund ausspülen. KEIN Erbrechen herbeiführen.
P302+P352|BEI BERÜHRUNG MIT DER HAUT: Mit viel Wasser/… waschen.
P303+P361+P353|BEI BERÜHRUNG MIT DER HAUT (oder dem Haar): Alle kontaminierten Kleidungsstücke sofort ausziehen. Haut mit Wasser abwaschen oder duschen.
P304+P340|BEI EINATMEN: Die Person an die frische Luft bringen und für ungehinderte Atmung sorgen.
P305+P351+P338|BEI KONTAKT MIT DEN AUGEN: Einige Minuten lang behutsam mit Wasser spülen. Eventuell vorhandene Kontaktlinsen nach Möglichkeit entfernen. Weiter spülen.
P310|Sofort GIFTINFORMATIONSZENTRUM/Arzt/… anrufen.
P312|Bei Unwohlsein GIFTINFORMATIONSZENTRUM/Arzt/… anrufen.
P314|Bei Unwohlsein ärztlichen Rat einholen/ärztliche Hilfe hinzuziehen.
P330|Mund ausspülen.
P331|KEIN Erbrechen herbeiführen.
P332+P313|Bei Hautreizung: Ärztlichen Rat einholen/ärztliche Hilfe hinzuziehen.
P333+P313|Bei Hautreizung oder -ausschlag: Ärztlichen Rat einholen/ärztliche Hilfe hinzuziehen.
P337+P313|Bei anhaltender Augenreizung: Ärztlichen Rat einholen/ärztliche Hilfe hinzuziehen.
P362+P364|Kontaminierte Kleidung ausziehen und vor erneutem Tragen waschen.
P363|Kontaminierte Kleidung vor erneutem Tragen waschen.
P370+P378|Bei Brand: … zum Löschen verwenden.
P391|Verschüttete Mengen aufnehmen.
P403+P233|An einem gut belüfteten Ort aufbewahren. Behälter dicht verschlossen halten.
P403+P235|An einem gut belüfteten Ort aufbewahren. Kühl halten.
P405|Unter Verschluss aufbewahren.
P410+P412|Vor Sonnenbestrahlung schützen und nicht Temperaturen über 50 °C/122 °F aussetzen.
P501|Inhalt/Behälter … zuführen.
`);

/**
 * Etikettengrößen nach Fassungsvermögen (CLP Anhang I, Abschnitt 1.2.1) – aus dem Gedächtnis hinterlegt, NICHT mit dem aktuellen
 * Verordnungstext abgeglichen (Richtwert). `picto` = Mindestmaß des Piktogramms in mm; hier als Kantenlänge der Raute umgesetzt
 * (also eher größer als nötig).
 */
export interface HazardSize { id: string; label: string; w: number; h: number; picto: number; clp: boolean; /** Schriftband (Endlosband): Bandbreite in mm – die Länge ergibt sich aus dem Text */ tape?: number }
export const HAZARD_SIZES: HazardSize[] = [
  { id: 'bis3', label: 'bis 3 Liter – 52 × 74 mm', w: 52, h: 74, picto: 16, clp: true },
  { id: 'bis50', label: 'über 3 bis 50 Liter – 74 × 105 mm', w: 74, h: 105, picto: 23, clp: true },
  { id: 'bis500', label: 'über 50 bis 500 Liter – 105 × 148 mm', w: 105, h: 148, picto: 32, clp: true },
  { id: 'ueber500', label: 'über 500 Liter – 148 × 210 mm', w: 148, h: 210, picto: 46, clp: true },
  { id: 'eigen', label: 'Eigenes Maß (z. B. Etikettenrolle)', w: 62, h: 100, picto: 16, clp: false },
  { id: 'band24', label: 'Schriftband 24 mm – Länge nach Text', w: 0, h: 24, picto: 16, clp: true, tape: 24 },
  { id: 'band18', label: 'Schriftband 18 mm – Länge nach Text', w: 0, h: 18, picto: 16, clp: true, tape: 18 },
  { id: 'band12', label: 'Schriftband 12 mm – Länge nach Text', w: 0, h: 12, picto: 16, clp: true, tape: 12 },
];

/**
 * Welche Gefahrenhinweise stehen üblicherweise bei welchem Piktogramm? Nur als VORSCHLAG zum Antippen – übernommen wird, was auf dem
 * Original steht. Zuordnung nach der Systematik der CLP-Verordnung, aus dem Gedächtnis hinterlegt und nicht mit dem Verordnungstext abgeglichen.
 */
export const PICTO_HAZARDS: Record<string, string[]> = {
  explos: ['H200', 'H201', 'H202', 'H203', 'H204', 'H240', 'H241'],
  flamme: ['H220', 'H222', 'H223', 'H224', 'H225', 'H226', 'H228', 'H242', 'H250', 'H251', 'H252', 'H260', 'H261'],
  rondflam: ['H270', 'H271', 'H272'],
  bottle: ['H280', 'H281'],
  acid: ['H290', 'H314', 'H318'],
  skull: ['H300', 'H301', 'H310', 'H311', 'H330', 'H331'],
  exclam: ['H302', 'H312', 'H332', 'H315', 'H317', 'H319', 'H335', 'H336'],
  silhouette: ['H304', 'H334', 'H340', 'H341', 'H350', 'H351', 'H360', 'H361', 'H370', 'H371', 'H372', 'H373'],
  pollu: ['H400', 'H410', 'H411'],
};
/** Vorschläge für die gewählten Piktogramme, in der Reihenfolge der Piktogramme, ohne Doppelte. */
export function hazardSuggestions(pictograms: string[]): Statement[] {
  const codes = [...new Set(pictograms.flatMap((p) => PICTO_HAZARDS[p] ?? []))];
  return codes.flatMap((c) => { const s = H_STATEMENTS.find((x) => x.code === c); return s ? [s] : []; });
}
/** Sicherheitshinweise, die auf Reinigern und ähnlichen Produkten häufig stehen – eigene Auswahl als Vorschlag, keine Vorgabe. */
export const COMMON_PRECAUTIONS: Statement[] = ['P101', 'P102', 'P280', 'P305+P351+P338', 'P301+P330+P331', 'P303+P361+P353', 'P501']
  .flatMap((c) => { const s = P_STATEMENTS.find((x) => x.code === c); return s ? [s] : []; });
