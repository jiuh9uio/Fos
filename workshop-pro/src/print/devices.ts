/**
 * Geräteprofile der unterstützten Etikettendrucker – nur belegte Angaben, jeweils mit Quelle.
 * Weitere Geräte lassen sich hier ergänzen (gleiche Struktur); die Ansteuerung steckt in den Adaptern (printers.ts).
 */
import type { AdapterId } from './printers';

export type DeviceId = 'pt-e560bt' | 'makeid-d50' | 'makeid-ep71';
/** direkt = FacilityOS erzeugt die Druckdaten selbst; treiber = über Windows-Treiber bzw. Hersteller-Druckdienst; export = nur Datei für die Hersteller-App */
export type Integration = 'direkt' | 'treiber' | 'export';
export interface Fact { text: string; source: string }
export interface DeviceProfile {
  id: DeviceId; maker: 'Brother' | 'MakeID'; name: string; kind: string;
  dpi: number; /** größte bedruckbare Breite quer zum Material, mm */ maxPrintMm: number;
  media: string; consumable: string; cutter: string; connections: string[];
  integration: Integration; adapters: AdapterId[]; /** was am Gerät noch nicht erprobt ist */ untested: string;
  facts: Fact[];
}
const BROTHER_DOC = 'Brother Bedienungsanleitung und Datenblatt PT-E560BT (brother.de/.in/.ca)';
const MAKEID_SDK = 'MakeID-SDK auf GitHub (MakeID-Developer/label-print): Treiber-Dateien und Druckdienst-Doku';
export const DEVICES: DeviceProfile[] = [
  {
    id: 'pt-e560bt', maker: 'Brother', name: 'Brother P-touch PT-E560BT', kind: 'Beschriftungsgerät, Thermotransfer auf Kassette (Band oder Schlauch)',
    dpi: 180, maxPrintMm: 18, media: 'TZe-Band 3,5–24 mm (Endlos), HSe-Schrumpfschlauch 2:1 (5,8–23,6 mm); HSe 3:1 (5,2–21 mm) kann das Gerät laut Brother, in FacilityOS noch nicht freigegeben', consumable: 'TZe- und HSe-Kassetten (Band bzw. Schlauch mit Farbband)',
    cutter: 'automatischer Vollschnitt und Halbschnitt (Halbschnitt wird von FacilityOS nicht genutzt)', connections: ['USB-C (Druckerklasse, Brother-Windows-Treiber)', 'Bluetooth Classic (SPP – als COM-Anschluss koppelbar)'],
    integration: 'direkt', adapters: ['ptouch-win', 'ptouch-serial'], untested: 'Rasterdruck und Bluetooth am Gerät; Schrumpfschlauch-Druckbereich am PT-E560BT selbst.',
    facts: [
      { text: '180 dpi, 128-Punkte-Druckkopf, max. 18 mm Druckbreite', source: BROTHER_DOC },
      { text: 'Bänder TZe 3,5/6/9/12/18/24 mm, Schlauch HSe 2:1 und 3:1', source: 'Brother User’s Guide (PT-E310BT/E560BT)' },
      { text: 'Windows-Druckertreiber, P-touch Editor, b-PAC ab 3.4, Raster-Befehlsreferenz für das Gerät vorhanden', source: 'Brother Support-Seiten PT-E560BT' },
      { text: 'Druckdaten: Raster-Befehlsfolge wie ptouch-print (USB-ID 04F9:2203); Druckbereich je Band laut Rasterreferenz PT-E550W-Reihe', source: 'ptouch-print, ptouch-go, nbuchwitz/ptouch' },
    ],
  },
  {
    id: 'makeid-d50', maker: 'MakeID', name: 'MakeID D50', kind: 'Kompaktes Akku-Gerät, Thermotransfer mit Kassette (Etikett und Farbband in einem)',
    dpi: 300, maxPrintMm: 48, media: 'Stanzetiketten und Endlosband in Kassetten (Etikettbreiten im Handel 38, 41, 50 mm)', consumable: 'Kassetten ZP… (gestanzt) und ZD… (Endlos)',
    cutter: 'automatischer Abschneider (Treiber-Einstellung „CutMode“)', connections: ['USB-C', 'Bluetooth'],
    integration: 'treiber', adapters: ['windows', 'makeid'], untested: 'Druck über Windows-Treiber und über den MakeID-Druckdienst mit diesem Gerät.',
    facts: [
      { text: '300 dpi und max. 576 Punkte (48 mm) Druckbreite laut Windows-Treiber „wewin D50“', source: MAKEID_SDK },
      { text: 'Windows-Treiber vorhanden; der MakeID-Druckdienst druckt über den Treiber', source: MAKEID_SDK },
      { text: 'Bluetooth und USB-C; WLAN nicht belegt', source: 'MakeID-Produktseite D50 (Suchauszug)' },
      { text: 'Keine dokumentierte Druckersprache (herstellereigen) – darum Druck als Grafik über Treiber oder Druckdienst', source: MAKEID_SDK },
    ],
  },
  {
    id: 'makeid-ep71', maker: 'MakeID', name: 'MakeID EP71 (4 Zoll)', kind: 'Industrie-Etikettendrucker 4 Zoll mit Akku, Thermotransfer mit Kassette',
    dpi: 300, maxPrintMm: 105.6, media: 'Stanzetiketten in Kassetten (z. B. 4 × 6 Zoll, 4 × 4 Zoll, 4 × 3 Zoll); Endlos nicht belegt', consumable: 'Kassetten EP… (Etikett und Farbband in einem)',
    cutter: 'nicht belegt', connections: ['USB-C', 'Bluetooth'],
    integration: 'export', adapters: ['pdf', 'png'], untested: 'Alles am Gerät. Ein Windows-Treiber für den EP71 wurde nicht gefunden (der P71-Treiber hat die passende Breite – ob er den EP71 bedient, ist unbestätigt).',
    facts: [
      { text: '300 dpi, 105,6 mm Druckbreite', source: 'MakeID-Handbuch/FCC-Unterlagen EP71 (Suchauszüge)' },
      { text: 'Kein Windows-Treiber im MakeID-SDK (dort nur D50, P31, P51, P71)', source: MAKEID_SDK },
      { text: 'Druck darum über die MakeID-App: FacilityOS gibt das Etikett als PNG (300 dpi, Originalgröße) oder PDF aus', source: 'FacilityOS' },
    ],
  },
];
export const deviceOf = (id: string | undefined) => DEVICES.find((d) => d.id === id);
export const INTEGRATION_TEXT: Record<Integration, string> = {
  direkt: 'Direkt angesteuert – FacilityOS erzeugt die Druckdaten selbst',
  treiber: 'Über Windows-Treiber bzw. MakeID-Druckdienst (beides vom Hersteller)',
  export: 'Nicht direkt ansteuerbar – Ausgabe als Bild/PDF für die Hersteller-App',
};
