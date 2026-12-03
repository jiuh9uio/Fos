/**
 * Anschlüsse von Heizkörper-Thermostatventilen: Bauweise, ungefähre Maße, typische Hersteller, nötiger Adapter.
 *
 * Grundlage sind Hersteller- und Händlerangaben sowie Adapter-Übersichten (Quellen je Eintrag). Die Maße sind
 * Circa-Werte zum Erkennen, keine Fertigungsmaße. Wo sich die Quellen widersprechen, steht das bei `conflict`.
 * Nicht selbst nachgemessen. Herstellerlisten (eQ-3, Danfoss) waren beim Erstellen nur über Suchergebnisse zugänglich.
 */

export type Mount = 'gewinde' | 'klemm';
export interface ValveSource { label: string; url: string }

export interface ValveType {
  id: string;
  name: string;
  /** „beides“: je nach Ventil Klemm oder Gewinde */
  mount: Mount | 'beides';
  /** Gewindebezeichnung, z. B. „M30 × 1,5“ */
  thread?: string;
  /** Außendurchmesser am Ventilanschluss in mm (ungefähr) – null: keine geprüfte Angabe */
  dia: { min: number; max: number } | null;
  /** Gewindesteigung in mm */
  pitch?: number;
  /** Woran man es erkennt */
  look: string;
  makers: string[];
  /** Schließmaß (Abstand Gewinde/Anschluss bis Stiftende bei geschlossenem Ventil), wenn bekannt */
  closing?: string;
  /** Was man braucht */
  need: string;
  /** Adapter mit Artikelnummer, wie in den Quellen genannt */
  parts: string[];
  /** Stift ragt sichtbar weit heraus */
  pinOut?: boolean;
  /** Bei „beides“: Maße der Gewinde-Variante */
  threadAlt?: { thread: string; dia: number; pitch: number };
  /** Kerben / Zähne am Klemmhals */
  notches?: boolean;
  note?: string;
  conflict?: string;
  common: boolean;
  sources: ValveSource[];
}

const S = {
  drohnen: { label: 'drohnen.de – Adapter für Heizkörperthermostate', url: 'https://www.drohnen.de/71790/adapter-heizkoerperthermostate-smart-home/' },
  eq3: { label: 'eQ-3 Ventil-Kompatibilitätsliste', url: 'https://homematic-ip.com/sites/default/files/downloads/ventil-kompatibilitaetsliste.pdf' },
  htv: { label: 'haustechnikverstehen.de – Übersicht Adapter', url: 'https://www.haustechnikverstehen.de/die-grosse-uebersicht-adapter-fuer-thermostatventile/' },
  ratgeber: { label: 'heizkoerperthermostat-ratgeber.de – Ventilkompatibilität', url: 'https://heizkoerperthermostat-ratgeber.de/heizkoerperthermostat-ventil-kompatibilitaet/' },
  danfoss: { label: 'Danfoss Datenblätter Heizkörperthermostate', url: 'https://assets.danfoss.com/documents/latest/99923/AF179586475449de-DE0101.pdf' },
  strawa: { label: 'Strawa – Schließmaße Ventile (Richtwerte)', url: 'https://www.strawa.com/wp-content/uploads/2020/04/FBH_Ventile.pdf' },
  oventrop: { label: 'Oventrop Adapter 1011445 (Händlerangabe)', url: 'https://www.selfio.de/produkte/oventrop-thermostatventil-adapter-gewindeanschluss-m-30-x-1-0-auf-m-30-x-1-5' },
  heimeierOv: { label: 'IMI Heimeier 9700-10.700 (Händlerangabe)', url: 'https://www.heizman24.de/heizung/heizkoerper/thermostatkoepfe/1908/imi-heimeier-9700-10.700-adapter-thermostatkoepfe-m30x1-5-fuer-oventrop-thermostat-ventilunterteile' },
  rtd: { label: 'Danfoss RTD-N-Adapter 014G0253 (Händlerangabe)', url: 'https://www.galaxus.ch/de/s2/product/danfoss-thermostat-adapter-fuer-rtd-zubehoer-heizen-14568262' },
};

export const VALVE_TYPES: ValveType[] = [
  {
    id: 'm30x15', name: 'M30 × 1,5 – der Standard', mount: 'gewinde', thread: 'M30 × 1,5', dia: { min: 30, max: 30 }, pitch: 1.5, common: true,
    look: 'Außengewinde, ungefähr 30 mm dick. Der Kopf wird mit einer Überwurfmutter aufgeschraubt. Auf 1 cm Gewinde zählt man knapp 7 Gänge.',
    makers: ['Heimeier', 'Oventrop (neuere Ventile)', 'Honeywell / Braukmann', 'MNG', 'Junkers', 'Siemens', 'Orkli', 'Pegler', 'Drayton', 'Gampper', 'Idmar', 'Carlo Poletti', 'Diamond'],
    closing: 'meist um 11,5 mm – je nach Ventil laut Quellen etwa 10,5 bis 11,7 mm',
    need: 'Kein Adapter. Fast alle Thermostatköpfe und smarten Thermostate haben diesen Anschluss.',
    parts: [],
    note: 'Gleiches Gewinde heißt nicht automatisch passend: Weicht das Schließmaß ab, schließt der Kopf nicht ganz oder öffnet nicht voll. Im Zweifel die Angabe des Kopf-Herstellers prüfen.',
    sources: [S.drohnen, S.eq3, S.strawa, S.htv],
  },
  {
    id: 'm30x10', name: 'M30 × 1,0 – Oventrop alt', mount: 'gewinde', thread: 'M30 × 1,0', dia: { min: 30, max: 30 }, pitch: 1.0, common: true,
    look: 'Sieht aus wie M30 × 1,5, das Gewinde ist aber feiner: auf 1 cm zählt man etwa 10 Gänge. Steht oft „Oventrop“ auf dem Ventil.',
    makers: ['Oventrop (ältere Ventile)'],
    need: 'Adapter M30 × 1,0 → M30 × 1,5, dann passt jeder normale Kopf.',
    parts: ['Oventrop 1011445', 'IMI Heimeier 9700-10.700'],
    note: 'Ein M30 × 1,5-Kopf lässt sich auf M30 × 1,0 nicht sauber aufschrauben – nicht mit Gewalt versuchen.',
    sources: [S.oventrop, S.heimeierOv, S.htv],
  },
  {
    id: 'm28x15', name: 'M28 × 1,5 – Herz, Comap', mount: 'gewinde', thread: 'M28 × 1,5', dia: { min: 28, max: 28 }, pitch: 1.5, common: true,
    look: 'Außengewinde, ungefähr 28 mm dick – also etwas dünner als der Standard. Ein M30-Kopf wackelt darauf oder greift nicht.',
    makers: ['Herz', 'Comap', 'TA (Tour & Andersson)'],
    need: 'Adapter M28 × 1,5 → M30 × 1,5.',
    parts: ['Danfoss 014G0256 („M28 Herz Adapter“, für Danfoss-Elektronikthermostate)', 'Adapter „Herz/Comap“ aus dem Zubehör des jeweiligen Thermostat-Herstellers'],
    conflict: 'TA wird nur in einem Ratgeber als M28 × 1,5 genannt.',
    sources: [S.eq3, S.ratgeber, S.danfoss],
  },
  {
    id: 'rtd', name: 'Danfoss RTD', mount: 'gewinde', thread: 'M30 × 1,5 (andere Bauform)', dia: { min: 30, max: 30 }, pitch: 1.5, common: false,
    look: 'Gewindeanschluss mit „Danfoss“ und „RTD“ am Ventil. Gewinde wie M30 × 1,5, aber andere Bauhöhe am Stift.',
    makers: ['Danfoss (RTD, RTD-N)'],
    need: 'RTD-Adapter, außer der Kopf ist ausdrücklich für RTD gemacht (laut Übersicht z. B. Oventrop „vindo RTD“).',
    parts: ['Danfoss 014G0253 (RTD-N-Adapter, für Danfoss Ally/Eco)', 'RTD → M30 × 1,5-Adapter (Zubehörhandel)'],
    sources: [S.rtd, S.htv],
  },
  {
    id: 'ista', name: 'M32 × 1,0 – Ista', mount: 'gewinde', thread: 'M32 × 1,0', dia: { min: 32, max: 32 }, pitch: 1.0, common: false,
    look: 'Außengewinde, ungefähr 32 mm dick, feines Gewinde (etwa 10 Gänge auf 1 cm). Oft in Mietwohnungen mit Ista-Messdienst.',
    makers: ['Ista'],
    need: 'Adapter M32 × 1,0 (Ista) → M30 × 1,5.',
    parts: [],
    conflict: 'Eine Übersicht schreibt „Ista (Oventrop)“ – die Ventile stammen also teils von Oventrop.',
    sources: [S.eq3, S.htv],
  },
  {
    id: 'danfoss-ra', name: 'Danfoss RA (Klemmanschluss)', mount: 'klemm', dia: { min: 20, max: 23 }, notches: true, common: true,
    look: 'Kein Gewinde. Glatter Hals mit Kerben, der Kopf wird aufgesteckt und mit einer Schraube oder einem Klemmring festgezogen. Oft steht „Danfoss“ oder „RA“ darauf.',
    makers: ['Danfoss (RA, RA-N, RA-FS u. a.)'],
    need: 'Adapter „Danfoss RA“ → M30 × 1,5. Bei vielen smarten Thermostaten liegt er bei.',
    parts: ['IMI Heimeier 9702-24.700 (für Heimeier-Köpfe)', 'Danfoss 014G0251 (RA-Adapter, für Danfoss-Elektronikthermostate)'],
    conflict: 'Durchmesser: Quellen nennen „rund 20 bis 23 mm“ bzw. „23 mm mit 4 Kerben“.',
    sources: [S.eq3, S.ratgeber, S.drohnen, S.danfoss],
  },
  {
    id: 'danfoss-ravl', name: 'Danfoss RAVL (Klemmanschluss)', mount: 'klemm', dia: { min: 25.5, max: 26 }, notches: true, common: false,
    look: 'Kein Gewinde, Hals ungefähr 26 mm dick mit Kerben. Ältere Danfoss-Bauform.',
    makers: ['Danfoss (RAVL)'],
    need: 'Adapter „Danfoss RAVL“ → M30 × 1,5. Bei vielen smarten Thermostaten liegt er bei.',
    parts: ['Danfoss 014G0250 (RAV- und RAVL-Adapter mit Stopfbuchse, für Danfoss-Elektronikthermostate)'],
    sources: [S.eq3, S.ratgeber, S.danfoss],
  },
  {
    id: 'danfoss-rav', name: 'Danfoss RAV (Klemmanschluss)', mount: 'klemm', dia: { min: 34, max: 34 }, notches: true, pinOut: true, common: false,
    look: 'Kein Gewinde, dicker Hals ungefähr 34 mm, der Stift steht sichtbar weit heraus. Ältere Danfoss-Bauform.',
    makers: ['Danfoss (RAV)'],
    need: 'Adapter „Danfoss RAV“ → M30 × 1,5, meist mit Stiftverlängerung. Bei vielen smarten Thermostaten liegt er bei.',
    parts: ['Danfoss 014G0250 (RAV- und RAVL-Adapter mit Stopfbuchse, für Danfoss-Elektronikthermostate)'],
    sources: [S.eq3, S.ratgeber, S.danfoss],
  },
  {
    id: 'giacomini', name: 'Giacomini (Klemmanschluss)', mount: 'klemm', dia: { min: 22.6, max: 22.6 }, common: false,
    look: 'Kein Gewinde, Hals ungefähr 22,6 mm. Oft „Giacomini“ auf dem Ventil – sonst leicht mit Danfoss RA zu verwechseln.',
    makers: ['Giacomini'],
    need: 'Adapter „Giacomini“ → M30 × 1,5.',
    parts: [],
    sources: [S.eq3, S.ratgeber],
  },
  {
    id: 'caleffi', name: 'Caleffi', mount: 'beides', dia: { min: 23, max: 23 }, threadAlt: { thread: 'M30 × 1,5', dia: 30, pitch: 1.5 }, common: false,
    look: 'Je nach Ventil Klemmanschluss (ungefähr 23 mm) oder Gewinde M30 × 1,5. „Caleffi“ steht meist auf dem Ventil.',
    makers: ['Caleffi'],
    need: 'Bei Klemmanschluss Adapter „Caleffi“ → M30 × 1,5; bei Gewinde M30 × 1,5 kein Adapter.',
    parts: [],
    conflict: 'Quellen widersprechen sich: einmal Klemmanschluss 23 mm, einmal M30 × 1,5. Ventil ansehen und messen.',
    sources: [S.ratgeber, S.htv],
  },
  {
    id: 'vaillant', name: 'Vaillant', mount: 'beides', dia: null, common: false,
    look: 'Ventil mit „Vaillant“-Aufdruck. Für die genaue Bauform und die Maße liegt keine geprüfte Angabe vor.',
    makers: ['Vaillant'],
    need: 'Adapter „Vaillant“ aus dem Zubehör des Thermostat-Herstellers (bei manchen Thermostaten separat zu bestellen).',
    parts: [],
    conflict: 'Bauweise und Maße nicht geprüft – Ventil ansehen; erkannt wird es hier nur über den Aufdruck.',
    sources: [S.ratgeber],
  },
  {
    id: 'm38x15', name: 'M38 × 1,5 – Meges, Ondal', mount: 'gewinde', thread: 'M38 × 1,5', dia: { min: 38, max: 38 }, pitch: 1.5, common: false,
    look: 'Sehr dickes Gewinde, ungefähr 38 mm.', makers: ['Meges', 'Ondal'],
    need: 'Seltener Anschluss – Adapter beim Hersteller des Thermostats anfragen.', parts: [], sources: [S.eq3],
  },
  {
    id: 'm34x13', name: 'M34 × 1,3 – Scapi', mount: 'gewinde', thread: 'M34 × 1,3', dia: { min: 34, max: 34 }, pitch: 1.3, common: false,
    look: 'Gewinde ungefähr 34 mm.', makers: ['Scapi'],
    need: 'Seltener Anschluss – Adapter beim Hersteller des Thermostats anfragen.', parts: [], sources: [S.eq3],
  },
  {
    id: 'm33x20', name: 'M33 × 2,0 – Rossweiner', mount: 'gewinde', thread: 'M33 × 2,0', dia: { min: 33, max: 33 }, pitch: 2.0, common: false,
    look: 'Gewinde ungefähr 33 mm, grobes Gewinde (5 Gänge auf 1 cm).', makers: ['Rossweiner'],
    need: 'Seltener Anschluss – Adapter beim Hersteller des Thermostats anfragen.', parts: [], sources: [S.eq3],
  },
];
