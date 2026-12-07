/**
 * Gefahrstoff-Kennzeichnung (GHS/CLP): die neun Gefahrenpiktogramme, Signalwörter, Gefahrenhinweise (H-/EUH-Sätze) und Sicherheitshinweise (P-Sätze).
 *
 * WICHTIG – Herkunft und Grenzen (steht auch im Programm):
 *  - Die PIKTOGRAMME sind eigene, vereinfachte Zeichnungen nach Art der GHS-Symbole. Es sind NICHT die amtlichen Bilddateien
 *    (die konnten beim Bau nicht geladen werden). Gegen die CLP-Verordnung (EG) Nr. 1272/2008, Anhang V, wurde nichts abgeglichen.
 *  - Der WORTLAUT der H-, EUH- und P-Sätze ist ohne Abgleich mit dem aktuellen Verordnungstext hinterlegt (Anhang III und IV ändern sich
 *    mit den Anpassungen, z. B. bei den P-Sätzen zu ärztlicher Hilfe). Sätze, bei denen der Wortlaut unsicher war, fehlen bewusst –
 *    sie lassen sich als eigener Text eintragen. Maßgeblich ist immer das Originaletikett bzw. das Sicherheitsdatenblatt.
 *  - Das Programm entscheidet NICHT, welches Piktogramm oder welcher Satz zu einem Produkt gehört. Es wird abgeschrieben, was auf dem Original steht.
 */
export interface Pictogram { id: string; code: string; name: string; plain: string; /** schwarzes Symbol, viewBox 0 0 100 100, liegt in der Raute */ symbol: string }
const K = 'fill="#000"';
const L = 'fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round"';
export const PICTOGRAMS: Pictogram[] = [
  { id: 'explos', code: 'GHS01', name: 'Explodierende Bombe', plain: 'kann explodieren',
    symbol: `<circle cx="50" cy="56" r="9" ${K}/><g ${K}><path d="M50 40 l-3.5 -14 l7 0 z"/><path d="M61 45 l7 -12 l5 5 z"/><path d="M66 56 l14 -3.5 l0 7 z"/><path d="M39 45 l-7 -12 l-5 5 z"/><path d="M34 56 l-14 -3.5 l0 7 z"/><path d="M60 66 l9 8 l-5 4 z"/><path d="M40 66 l-9 8 l5 4 z"/><rect x="47" y="70" width="6" height="8"/><rect x="72" y="40" width="5" height="5" transform="rotate(20 74 42)"/><rect x="23" y="40" width="5" height="5" transform="rotate(-20 25 42)"/><rect x="58" y="24" width="4" height="4"/></g>` },
  { id: 'flamme', code: 'GHS02', name: 'Flamme', plain: 'brennt leicht',
    symbol: `<path ${K} fill-rule="evenodd" d="M50 22 C54 33 67 39 67 54 C67 64 59 71 50 71 C41 71 33 64 33 54 C33 46 38 42 40 35 C42 41 44 43 47 43 C46 35 47 29 50 22 Z M50 66 C45 66 42 62 42 58 C42 53 46 51 47 47 C50 51 57 53 57 59 C57 63 54 66 50 66 Z"/><rect x="30" y="74" width="40" height="4" ${K}/>` },
  { id: 'rondflam', code: 'GHS03', name: 'Flamme über einem Kreis', plain: 'facht Feuer an (brandfördernd)',
    symbol: `<path ${K} d="M50 18 C53 27 63 32 63 44 C63 47 62 50 60 52 A13 13 0 0 0 40 52 C38 50 37 47 37 44 C37 38 41 35 42 29 C44 33 46 35 48 35 C47 29 48 23 50 18 Z"/><circle cx="50" cy="61" r="9" ${L} stroke-width="4.5"/><rect x="30" y="75" width="40" height="4" ${K}/>` },
  { id: 'bottle', code: 'GHS04', name: 'Gasflasche', plain: 'Gas unter Druck',
    symbol: `<g ${K} transform="rotate(-30 50 50)"><rect x="24" y="42" width="40" height="16" rx="7"/><path d="M63 45 h5 l3 2 v6 l-3 2 h-5 z"/><rect x="71" y="44" width="4" height="12" rx="1"/></g>` },
  { id: 'acid', code: 'GHS05', name: 'Ätzwirkung', plain: 'ätzt Haut, Augen oder Metall',
    symbol: `<g ${K}><rect x="27" y="22" width="16" height="6" rx="2" transform="rotate(25 35 25)"/><rect x="57" y="22" width="16" height="6" rx="2" transform="rotate(-25 65 25)"/><path d="M38 34 c-2.5 4 -3.5 5.5 -3.5 7.5 a3.5 3.5 0 0 0 7 0 c0 -2 -1 -3.5 -3.5 -7.5 z"/><path d="M62 34 c-2.5 4 -3.5 5.5 -3.5 7.5 a3.5 3.5 0 0 0 7 0 c0 -2 -1 -3.5 -3.5 -7.5 z"/><path d="M38 47 c-1.6 2.6 -2.3 3.6 -2.3 5 a2.3 2.3 0 0 0 4.6 0 c0 -1.4 -.7 -2.4 -2.3 -5 z"/><path d="M62 47 c-1.6 2.6 -2.3 3.6 -2.3 5 a2.3 2.3 0 0 0 4.6 0 c0 -1.4 -.7 -2.4 -2.3 -5 z"/><path d="M24 62 h9 l2 -3 l3 3 l3 -4 l2 4 h5 v7 h-24 z"/><path d="M52 66 c0 -4 3 -6 7 -6 l1.500 -3 l3 3.500 l3 -3.500 l2 3 h6 c3 0 4 2 4 4 s-1 3 -3 3 h-7 l-4 5 h-8 c-3 0 -5 -3 -5 -6 z"/></g>` },
  { id: 'skull', code: 'GHS06', name: 'Totenkopf mit gekreuzten Knochen', plain: 'giftig – schon kleine Mengen',
    symbol: `<g ${L} stroke-width="5.5"><path d="M30 58 L70 76 M70 58 L30 76"/></g><g ${K}><circle cx="28" cy="56" r="3.6"/><circle cx="30.500" cy="60" r="3.6"/><circle cx="72" cy="56" r="3.6"/><circle cx="69.500" cy="60" r="3.6"/><circle cx="28" cy="78" r="3.6"/><circle cx="30.500" cy="74" r="3.6"/><circle cx="72" cy="78" r="3.6"/><circle cx="69.500" cy="74" r="3.6"/><path d="M50 22 c-10 0 -16 7 -16 15 c0 5 2 8 5 10 v8 h22 v-8 c3 -2 5 -5 5 -10 c0 -8 -6 -15 -16 -15 z"/></g><g fill="#fff"><circle cx="43.500" cy="38" r="4.2"/><circle cx="56.500" cy="38" r="4.2"/><path d="M50 43 l-2.500 5 h5 z"/><rect x="44.500" y="50" width="1.6" height="5"/><rect x="49.200" y="50" width="1.6" height="5"/><rect x="53.900" y="50" width="1.6" height="5"/></g>` },
  { id: 'exclam', code: 'GHS07', name: 'Ausrufezeichen', plain: 'reizt, macht krank oder allergisch',
    symbol: `<path ${K} d="M43.500 24 h13 l-3.200 34 h-6.600 z"/><circle cx="50" cy="69" r="6.500" ${K}/>` },
  { id: 'silhouette', code: 'GHS08', name: 'Gesundheitsgefahr', plain: 'schadet dem Körper auf Dauer',
    symbol: `<g ${K}><circle cx="50" cy="29" r="8.500"/><path d="M29 78 V58 C29 48 37 41 50 41 C63 41 71 48 71 58 V78 Z"/></g><path fill="#fff" d="M50 46 l3 7.500 l7.500 -3 l-3 7.500 l7.500 3 l-7.500 3 l3 7.500 l-7.500 -3 l-3 7.500 l-3 -7.500 l-7.500 3 l3 -7.500 l-7.500 -3 l7.500 -3 l-3 -7.500 l7.500 3 z"/>` },
  { id: 'pollu', code: 'GHS09', name: 'Umwelt', plain: 'schadet Gewässern, Fischen und Pflanzen',
    symbol: `<g ${L} stroke-width="3.2"><path d="M36 72 V34"/><path d="M36 52 L27 42 M36 46 L45 36 M36 40 L30 31 M36 58 L46 50 M27 42 L23 43 M45 36 L49 37"/></g><g ${K}><path d="M22 72 h56 v3.500 h-56 z"/><path d="M50 62 c5 -5 14 -5 20 0 l6 -4 v10 l-6 -3 c-6 4 -15 4 -20 -3 z"/></g><circle cx="56" cy="61.500" r="1.300" fill="#fff"/>` },
];
export const pictogramOf = (id: string) => PICTOGRAMS.find((p) => p.id === id);
/** Rot der Raute – eigene Wahl eines kräftigen Rots; die Verordnung nennt nur „rot". */
export const GHS_RED = '#d40000';
/** Piktogramm als SVG: auf der Spitze stehendes Quadrat, weiß mit rotem Rand (oder schwarz für Schwarz-Weiß-Drucker), schwarzes Symbol. */
export function pictogramSvg(p: Pictogram, mono = false): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" data-ghs="1" viewBox="0 0 100 100"><path d="M50 4 L96 50 L50 96 L4 50 Z" fill="#fff" stroke="${mono ? '#000' : GHS_RED}" stroke-width="6" stroke-linejoin="miter"/>${p.symbol}</svg>`;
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
export interface HazardSize { id: string; label: string; w: number; h: number; picto: number; clp: boolean }
export const HAZARD_SIZES: HazardSize[] = [
  { id: 'bis3', label: 'bis 3 Liter – 52 × 74 mm', w: 52, h: 74, picto: 16, clp: true },
  { id: 'bis50', label: 'über 3 bis 50 Liter – 74 × 105 mm', w: 74, h: 105, picto: 23, clp: true },
  { id: 'bis500', label: 'über 50 bis 500 Liter – 105 × 148 mm', w: 105, h: 148, picto: 32, clp: true },
  { id: 'ueber500', label: 'über 500 Liter – 148 × 210 mm', w: 148, h: 210, picto: 46, clp: true },
  { id: 'eigen', label: 'Eigenes Maß (z. B. Etikettenrolle)', w: 62, h: 100, picto: 16, clp: false },
];
