/**
 * Bohrer-Übersicht: welcher Bohrertyp wofür. Allgemeines Werkstattwissen in Alltagssprache, bewusst ohne
 * Drehzahlen oder andere Zahlenwerte – die stehen beim Rechner bzw. beim Hersteller.
 */
export interface BitInfo { id: string; name: string; group: 'Holz' | 'Metall' | 'Stein & Beton' | 'Fliese & Glas' | 'Spezial'; use: string; tip: string; calc?: boolean }
export const BIT_GUIDE: BitInfo[] = [
  { id: 'holzspiral', name: 'Holzspiralbohrer', group: 'Holz', use: 'Saubere Löcher in Holz und Holzwerkstoffen.', tip: 'Die Zentrierspitze verhindert das Verlaufen, die Vorschneider schneiden den Rand sauber vor.', calc: true },
  { id: 'forstner', name: 'Forstnerbohrer', group: 'Holz', use: 'Sacklöcher mit ebenem Grund, z. B. für Topfscharniere.', tip: 'Große Durchmesser nur im Bohrständer und mit niedriger Drehzahl.', calc: true },
  { id: 'flachfraes', name: 'Flachfräsbohrer', group: 'Holz', use: 'Schnelle, grobe Löcher in Holz, z. B. für Kabel und Rohre.', tip: 'Reißt auf der Austrittsseite aus – Restholz unterlegen oder von beiden Seiten bohren.', calc: true },
  { id: 'schlangen', name: 'Schlangenbohrer', group: 'Holz', use: 'Tiefe Löcher in Balken und Kanthölzern.', tip: 'Das Gewinde an der Spitze zieht den Bohrer selbst ins Holz – nicht zusätzlich drücken.', calc: true },
  { id: 'spiral', name: 'Spiralbohrer (HSS)', group: 'Metall', use: 'Stahl, Aluminium, Messing, Kunststoff – notfalls auch Holz.', tip: 'Ankörnen, bei großen Durchmessern vorbohren, in Stahl mit Schneidöl kühlen.', calc: true },
  { id: 'stufen', name: 'Stufenbohrer', group: 'Metall', use: 'Verschiedene Lochgrößen in dünnem Blech und Kunststoff mit einem Werkzeug.', tip: 'Bis zur gewünschten Stufe bohren; entgratet das Loch gleich mit.', calc: true },
  { id: 'senker', name: 'Kegelsenker', group: 'Metall', use: 'Löcher entgraten und Senkungen für Senkkopfschrauben.', tip: 'Langsam drehen, wenig Druck – sonst rattert die Senkung.' },
  { id: 'stein', name: 'Steinbohrer', group: 'Stein & Beton', use: 'Ziegel, Kalksandstein, Mauerwerk mit der Schlagbohrmaschine.', tip: 'Die Hartmetallplatte an der Spitze zertrümmert den Stein. In Lochziegel ohne Schlag bohren.' },
  { id: 'sds', name: 'SDS-plus-Bohrer', group: 'Stein & Beton', use: 'Beton und hartes Mauerwerk mit dem Bohrhammer.', tip: 'Der Schaft mit Nuten sitzt lose im Futter – das gehört so. Schaft leicht fetten.' },
  { id: 'fliese', name: 'Fliesenbohrer', group: 'Fliese & Glas', use: 'Wandfliesen und weiche Keramik.', tip: 'Ohne Schlag, langsam, mit Wasser kühlen. Für Feinsteinzeug Diamantbohrer nehmen.' },
  { id: 'glas', name: 'Glasbohrer', group: 'Fliese & Glas', use: 'Glas, Spiegel und glasierte Keramik.', tip: 'Sehr wenig Druck, niedrige Drehzahl, ständig kühlen; Kreppband gegen Abrutschen.' },
  { id: 'lochsaege', name: 'Lochsäge', group: 'Spezial', use: 'Große Durchmesser in Holz, Gipskarton, Kunststoff, dünnem Metall.', tip: 'Der Zentrierbohrer führt. Zwischendurch herausziehen, damit die Späne frei werden.', calc: true },
];
