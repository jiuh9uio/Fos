# Workshop Pro – Erweiterungsplanung (Master-Prompt 2.0)

Stand: Version 0.316.0 (Auswahlkacheln: Label und Beschreibung liefen zusammen). Dieses Dokument ergänzt `PLANUNG.md` und wird mit jeder Ausbaustufe fortgeschrieben.
Bestehende Funktionen, Projekte und gespeicherte Daten bleiben vollständig erhalten – alle Erweiterungen sind additiv.

## 1. Bestandsaufnahme (vor der Erweiterung, Version 0.4.1)

| Bereich | Vorhanden |
|---|---|
| Holz & Werkstatt | Platten- und Leistenzuschnitt, Bohren, Fräsen, Sägen, Holzverbindungen (Zinken + Katalog), Gewinde, Schrauben, Etikettendruck, Möbelbau (Korpus, Schubkasten, Lochreihe, Scharniere) |
| Bau & Technik | Parkett-Verlegepläne in 13 Mustern (Fischgrät 1–3fach, französisch 45°/60°, Verbände, Würfel, Flecht, Leiter, Altdeutsch), Terrasse; Haustechnik mit SHK-Grundrechnern, Anzugsmoment, Elektro-Rechnern, Leitungsdimensionierung, Farbe/Fliesen/Beton |
| Wissen | Materialdatenbank (23), Normenverzeichnis (51), Werkstatt-Tabellen, Websuche, eigene Werte-Datenbank |
| System | Projektverwaltung mit Export/Import, Favoriten, Einstellungen, PWA/Offline, Windows-Programm |
| Architektur | `core` (Zahlen, Einheiten, deklarative Rechner) → `calc` (reine Logik) → `data` → `store` → `ui` → `modules`; 107 Tests |

## 2. Gap-Analyse und Umsetzungsstand je Abschnitt des Master-Prompts

Legende: ✅ umgesetzt und getestet · 🟡 teilweise · ⏳ offen (bewusst noch nicht begonnen, keine Platzhalter in der App)

| # | Thema | Stand | Umgesetzt in 0.5.0 | Offen |
|---|---|---|---|---|
| 1 | Elektrotechnik | 🟡 | ab 0.7.0: Messprotokolle (Sichtprüfung, Messwerte je Stromkreis, Auswertung gegen editierbare Grenzwerte, Druck, Vermerk in der Anlagenhistorie); Grundlagen (Reihen-/Parallelschaltung, Spannungs-/Stromteiler, Wirkungsgrad, Stern/Dreieck, Neutralleiterstrom, Transformator, Blindwiderstände, Arbeit) zusätzlich zu den vorhandenen Rechnern und der Leitungsdimensionierung | Schmelzsicherungen, Selektivität, thermische Kurzschlussfestigkeit, Verlegearten E/F/Erde, weitere Isolierstoffe; Nachschlagewerk Schutztechnik (RCD-Typen, AFDD, SPD, Netzsysteme); interaktive Schaltbilder; strukturierte Prüfprotokolle |
| 2 | Sanitär / Rohrleitungen | 🟡 | Druckverlust (Darcy-Weisbach, Reynolds, Swamee-Jain), Einzelwiderstände, Förderhöhe/Pumpenleistung, Füllzeit, Rohrbogen/Etage, Querschnitt aus Volumenstrom | Rohr-Maßtabellen je Werkstoff, Schellenabstände, Dämmstärken, Anschlussmaße (alles Norm-/Herstellerdaten, die erst verifiziert werden müssen) |
| 3 | Heizung | 🟡 | Überschlägige Heizlast, U-Wert, Heizkörper bei anderen Systemtemperaturen, Wärmemenge/Aufheizzeit, Pufferspeicher, Fußbodenheizung-Rohrlänge, Wärmepumpe (COP/JAZ), Heizkosten | Rohrnetzdimensionierung, hydraulischer Abgleich als geführter Ablauf |
| 4 | Lüftung / Klima | 🟡 | Luftwechsel, Kanal rund/eckig, Druckverlust, Ventilatorleistung, Lufterwärmung, Wärmerückgewinnung, Mischluft, Taupunkt, Luftfeuchte, Kondensationsprüfung | Filterdatenbank, Lüftungsprotokolle, Ventilatorkennlinien, Kühllast; Sollwerte für Küchenabluft nur mit verifizierten Regelwerksdaten |
| 5 | Bautechnik | 🟡 | Steinbedarf, Mörtel, Putz, Fundament, Schalung, Bewehrungsmengen, Treppe, Dämmstoff (+ Beton aus 0.3) | Nachschlagewerke Betonklassen, Mörtelarten, Wärmeleitfähigkeiten, Befestigungsuntergründe |
| 6 | Trockenbau | ✅ | Ständerwand ein-/doppelt beplankt, Vorsatzschale, abgehängte Decke, Fugen/Spachtel | Verschnittoptimierung über den vorhandenen Plattenzuschnitt verknüpfen; Brand-/Schallschutz nur als geprüfte Systemaufbauten |
| 7 | Fliesen / Bodenbeläge | 🟡 | Fugenmörtel, Kleber, Sockel, Ausgleichsmasse, Diagonalverlegung, Paketbedarf (+ Fischgrät/Dielen/Fliesenbedarf) | grafischer Fliesen-Verlegeplaner mit Türöffnungen und Aussparungen |
| 8 | Maler | 🟡 | Tapete, Beschichtung nach Verbrauch, Schichtdicke/Ergiebigkeit, Materialkosten (+ Farbe, Wandfläche) | Beschichtungsdatenbank |
| 9 | Metall | ✅ | Profilgewichte (7 Formen), Längenausdehnung, Teilkreis-Lochbild, Abwicklung; Drehen, Fräsen, Gewindeschneiden, Rautiefe; Kehl-/V-Naht, Streckenenergie, Schweißzeit | Biegeradien-Tabellen, Schweißpositionsübersicht |
| 10 | Befestigung / Dübel | 🟡 | ab 0.7.0: Katalog mit 16 Befestigungsarten (Prinzip, Untergründe, Montage, Produktbeispiele von fischer, Hilti, TOX, Würth, Upat), Auswahl nach Untergrund und Last, Montagerechner für Kunststoffdübel, Suche nach Zulassungen | Lastwerte, Rand- und Achsabstände (bewusst nicht: nur aus der Zulassung des Produkts); Maßtabellen je Produkt |
| 11 | Werkzeugdatenbank | ✅ | Inventar-Art „Werkzeug“ mit Stammdaten, Garantie, Wartung, Historie, QR-Code | Fotos/Dateien in der App (benötigt IndexedDB-Ablage) |
| 12 | Messgeräte | 🟡 | Inventar-Art „Messgerät“ mit Kalibrierintervallen und Messwert-Historie | Messunsicherheits- und Toleranzrechner, Zertifikatsablage |
| 13 | Gebäudeverwaltung | ✅ | Objekte, Anlagen mit eindeutiger Kennung, Wartungsintervalle, Kalender, Mängel, Reparaturhistorie, Kosten, Ersatzteile aus dem Lager, QR-Code je Gerät | Raum-/Etagenstruktur als eigene Datensätze, Erinnerungen als Benachrichtigung (benötigt Push/Server) |
| 14 | Diagnoseassistent | 🟡 | Entscheidungsbaum-Engine mit Strukturprüfung, 6 Bäume, Dokumentation in die Gerätehistorie | Kategorien Geräte-, Netzwerk-, Sensorfehler; weitere Bäume |
| 15 | CAD / Zeichnungen | ⏳ | – | 2D-Editor (Linien, Kreise, Maße, Raster, Fang, SVG-/DXF-Export) – eigenes großes Arbeitspaket |
| 16 | Nachschlagewerk | 🟡 | Globale Volltextsuche über Module, alle Rechner, Materialien, Normen, Verbindungen, Schrauben, Diagnosen | redaktionelle Wissensartikel mit Quellen und Gültigkeitsstand |
| 17 | Lager | ✅ | Artikel, Lagerorte, Bestände nur über Buchungen, Mindestbestand, Bestellliste nach Lieferant, Lagerwert, Etikett je Artikel | Reservierungen für Projekte, Barcode-Scan mit Kamera |
| 18 | Projekt / Kalkulation | ✅ | Zuschlagskalkulation netto/brutto, Deckungsbeitrag, Stundensatz; ab 0.6.0: Projektstatus und Kunde, Aufgaben mit Terminen und Fortschritt, Zeiterfassung mit Stoppuhr, Ausgaben, Lagerentnahme mit Projektbezug, Nachkalkulation (Soll-Ist), Angebot mit Positionen aus der Kalkulation und Druck/PDF | Fotos, Kalenderansicht, Rechnungsstellung (bewusst nicht: steuerrechtliche Pflichtangaben) |
| 19 | KI-Assistent | 🟡 | ab 0.7.0: Assistent auf Basis der Claude Messages API mit eigenem API-Schlüssel des Nutzers, direkt aus der App (kein eigener Server); Werkzeuge: App-Suche, Rechner beschreiben, Rechner ausführen (`runCalc`), Wartungsübersicht nach Freigabe | Erläuterung von Zeichnungen, Materiallisten-Unterstützung, Gesprächsverlauf speichern; Live-Test mit echtem Schlüssel steht aus |
| 20 | Spezialmodule | 🟡 | Dach & Fassade, Garten, Türen & Fenster (Glasgewicht, Maßkette), Energie (Amortisation, Wasser), Druckluft, Hydraulik, Mechanik | Zahnrad-/Federauslegung vertieft, Beschläge/Schließtechnik als Katalog |
| 21 | Verknüpfung | 🟡 | siehe Abschnitt 4.2 | Elektroprojekt (Stromkreise → Leitungsrechner → Material → Prüfprotokoll), Raumprojekt |
| 22 | Softwarequalität | ✅ | 213 Tests, zentrale Einheiten, Rechenweg, Datensicherung/Wiederherstellung, Offline, mobil geprüft | Barrierefreiheits-Audit, Versionskennzeichnung je Datensatz in der Oberfläche |

## 3. Zielarchitektur

```
core/        Zahlen, Einheiten, CalcDef (deklarative Rechner)
calc/        reine Logik           + calc/trades/* (Gewerke-Rechner)   + maintenance, costing
data/        Nachschlagedaten      + diagnosis (Entscheidungsbäume)
store/       projects, settings, references, assets, stock, backup
ui/          Designsystem, CalcRunner, CalcCollection, WebLookup, QrCode
modules/     Seiten + registry (Abschnitte) + searchIndex
```

### 3.1 Einheitliches Datenmodell

```
Site ──< Asset (anlage | werkzeug | messgeraet) ──< Task (Intervall, zuletzt)
                    │                             └─< LogEntry (Wartung, Prüfung, Störung, Diagnose …)
                    │                                      └── partsUsed ──> Article
Article ──< Movement (Buchung, Grund, Bezug)
Project ──< SavedItem (Eingaben je Modul)  ──> Kalkulation (Material aus Lager / Zuschnitt)
RefEntry (eigene Werte mit Quelle)   RemnantEntry (Reststücke)
```

Grundsätze: Verknüpfung nur über IDs; Bestände ändern sich ausschließlich über Buchungen; gespeichert werden Eingaben, Ergebnisse werden neu berechnet; Kennungen (A-0001, ART-0001) werden nie neu vergeben.

### 3.2 Erweiterungspunkte

| Was | Aufwand |
|---|---|
| Neuer Formelrechner | ein `CalcDef` in einer Sammlung – erscheint automatisch in Reiter, Suche und Sammeltest |
| Neues Gewerk | Datei in `calc/trades/` + Eintrag in `TradePage` |
| Neuer Diagnosebaum | Datensatz in `data/diagnosis.ts` – die Strukturprüfung im Test fängt tote Enden und Schleifen ab |
| Neuer Datenbereich | Store mit Schlüssel `wp.*` – wird von der Datensicherung automatisch erfasst |

## 4. Verknüpfung der Module

1. **Möbelprojekt:** Korpusrechner → Zuschnittliste → Plattenzuschnitt → Materialliste im Projekt → Kalkulation → Angebot (Positionen aus der Kalkulation) → Zeiten, Ausgaben und Lagerentnahmen → Nachkalkulation.
2. **Wartung:** Aufgabe am Gerät → „Erledigt“ mit Messwerten → Ersatzteil wird aus dem Lager ausgebucht (Buchung trägt Gerätebezug) → Kosten und nächste Fälligkeit in Historie und Kalender → Dashboard.
3. **Störung:** Diagnosebaum → Ursache und Weg werden als offener Mangel in die Gerätehistorie geschrieben → erscheint im Wartungskalender und auf dem Dashboard.
4. **KI-Assistent:** wählt Rechner über die Suche aus und führt sie über `runCalc` aus (`assistant/tools.ts`); numerische Ergebnisse, Normangaben und Produktdaten kommen nie aus dem Sprachmodell. Die Gesprächsschleife (`assistant/loop.ts`) ist vom Netz getrennt und wird mit simulierten Antworten getestet.
6. **Elektroprüfung:** Messprotokoll nutzt Messgeräte und Anlagen aus dem Inventar und vermerkt das Ergebnis in der Anlagenhistorie.
5. **Lager → Etiketten / Kalkulation:** Artikel als Lagerplatz-Etikett drucken; Artikel mit Preis in die Kalkulation übernehmen.

## 5. Priorisierung und Entwicklungsplan

| Stufe | Inhalt | Begründung |
|---|---|---|
| A ✅ 0.5.0 | Datenbasis (Inventar, Lager, Sicherung), Wartung, Kalkulation, Diagnose-Engine, Suche, 103 Gewerke-Rechner | Fundament für alle Verknüpfungen; reine Physik ist ohne Fremddaten verifizierbar |
| B | Elektroprojekt: Stromkreisliste → Leitungsrechner → Materialliste; strukturierte Mess-/Prüfprotokolle als Dokumentation (ohne Bescheinigungscharakter); Leitungsrechner um Schmelzsicherung und Kurzschlussfestigkeit | höchster Nutzen für Elektro, baut auf A auf |
| C ✅ 0.6.0 | Projektmanagement: Aufgaben, Zeiterfassung, Nachkalkulation, Angebotsdruck, Lagerentnahme je Projekt | benötigt Kalkulation und Lager aus A; offen: Lager-Reservierungen |
| D | Nachschlagewerke mit Datenprüfung: Rohrmaße, Dübel-/Ankerkatalog, Beschichtungen, Schutztechnik | jeder Datensatz braucht Quelle und Prüfdatum – langsam, aber nur so zulässig |
| E | Grafischer Fliesen-Verlegeplaner; Trockenbau-Plattenoptimierung | nutzt vorhandene Raum- und Zuschnittlogik |
| F | 2D-Zeichnungseditor: Empfehlung, ihn nicht als vollwertiges CAD zu bauen, sondern höchstens als bemaßte Skizze (siehe Einschätzung im Projektverlauf) | großes, eigenständiges Paket mit unsicherem Nutzen |
| G | Dateiablage (Fotos, Anleitungen) in IndexedDB; Kamera-Scan für QR/Barcode | Speicherarchitektur ändern, siehe 7 |
| H | Geräteabgleich und KI-Assistent | erfordern einen Server – Grundsatzentscheidung nötig |

## 6. Teststrategie

- **Referenzfälle:** jeder Rechner hat mindestens einen per Hand nachgerechneten Fall mit der Rechnung im Testkommentar.
- **Sammeltests:** alle Rechner aller Gewerke rechnen mit Standardwerten und lehnen ungültige Zahlen ab; Rechner-IDs sind je Modul eindeutig.
- **Datenintegrität:** Kennungen eindeutig, Bestand nie negativ, Fristen über Monats-/Jahres-/Schaltjahresgrenzen, Sicherung → Löschen → Wiederherstellung.
- **Struktur:** Diagnosebäume ohne tote Enden und Schleifen; Suchtreffer verweisen nur auf vorhandene Routen.
- **Browser:** durchgehender Ablauf Lager → Wartung → Diagnose → Dashboard → Kalkulation → Sicherung; mobile Ansicht ohne horizontales Scrollen.

## 7. Datenmigration

- Alle Daten liegen als JSON unter Schlüsseln `wp.*` im lokalen Speicher. Jeder Store hat eine `normalize`-Funktion, die fehlende Felder ergänzt – ältere Datenstände bleiben lesbar, es gibt keine zerstörenden Migrationen.
- 0.5 → 0.6: Projekte erhalten optionale Felder (Status, Kunde, Aufgaben, Zeiten, Ausgaben, Angebot, Auftragswert); ältere Projekte und Exportdateien bleiben ohne Umwandlung gültig. Neues Einstellungsfeld `company`.
- 0.4 → 0.5: neue Schlüssel `wp.assets`, `wp.stock`; neues Einstellungsfeld `appUrl`. Bestehende Schlüssel sind unverändert.
- Export-/Sicherungsdateien tragen `format` und `version`; neuere Versionen werden abgelehnt statt falsch gelesen.
- Geplanter Wechsel auf IndexedDB (Stufe G): einmalige Übernahme der `wp.*`-Schlüssel beim Start, vorher automatische Sicherungsdatei anbieten; `localStorage` bleibt als Rückfallebene lesbar.
- Grenze heute: `localStorage` fasst je nach Browser etwa 5 MB – ausreichend für Stammdaten und Historien, nicht für Fotos und PDFs.

## 8. Technische Abhängigkeiten

| Paket | Zweck | Laufzeit |
|---|---|---|
| react, react-dom, react-router-dom | Oberfläche, Routing | ja (gebündelt) |
| lucide-react | Symbole | ja (gebündelt) |
| qrcode-generator | QR-Codes für Geräteetiketten | ja (gebündelt) – neu in 0.5.0 |
| @anthropic-ai/sdk | KI-Assistent (Claude Messages API) | ja, wird erst beim Öffnen des Assistenten nachgeladen – neu in 0.7.0 |
| vite, @vitejs/plugin-react, typescript | Build | nein |
| vite-plugin-pwa (Workbox) | Offline-Betrieb | nur Build |
| vitest, jsdom, @testing-library/react | Tests | nein |
| electron, electron-builder | Windows-Programm | nur Desktop-Paket |

Keine eigene Serverkomponente, keine Analyse- oder Trackingdienste. Ausgehende Verbindungen gibt es nur, wenn der Nutzer sie auslöst: die Websuche und – mit hinterlegtem API-Schlüssel – der KI-Assistent (api.anthropic.com). Der Schlüssel liegt nur lokal und ist nicht Teil der Datensicherung.

## 8a. Aktualisierung der App

| Gerät | Mechanismus |
|---|---|
| Web-App (Handy, Tablet, Browser) | Service Worker lädt beim Öffnen mit Internet automatisch die neueste Version der gehosteten Dateien |
| Windows-Programm | Inhalts-Update: `electron/update-core.cjs` lädt `update.json` (Version + SHA-256 je Datei) von der Web-Adresse der App, lädt alle Dateien in einen temporären Ordner, prüft Größe und Prüfsumme und schaltet erst danach um. Der Stand liegt im Benutzerprofil; die Daten (Origin `app://workshop`) bleiben unverändert. Nur https; ein Fehlschlag lässt den bisherigen Stand aktiv. Eine neuere Exe hat Vorrang vor einem älteren nachgeladenen Stand. |

Bewusst so gewählt, weil das Repository privat ist: GitHub-Releases wären ohne eingebautes Zugangstoken nicht abrufbar.
Die Programmhülle (Electron, Druckbrücke) wird dabei nicht ersetzt – dafür ist bei Bedarf eine neue Exe nötig.
Vertrauensanker ist die vom Nutzer eingetragene Adresse; die Prüfsummen schützen vor beschädigten und unvollständigen Downloads, nicht vor einem kompromittierten Hoster.

## 9. Umgang mit Fach- und Normdaten (verbindlich für alle Stufen)

- Physik und Geometrie werden gerechnet; Konstanten stehen in der Formel bzw. im Hinweis.
- Produkt- und herstellerabhängige Verbrauchswerte sind Eingaben mit Startwert und dem Hinweis „laut Hersteller“.
- Richtwerte aus Fachwissen sind als solche gekennzeichnet; Normverweise ohne Abgleich tragen den Vermerk „nicht am Normtext geprüft“.
- Keine Tragfähigkeiten, Prüffristen, Sollluftmengen oder Auslegungstabellen ohne verifizierte Quelle.
- Vorabschätzungen (Heizlast, Druckverlust, Leitungsbemessung) sind in der Oberfläche von normgerechter Fachplanung abgegrenzt.
- Dokumentationsfunktionen erzeugen keine Prüfbescheinigungen.


## Update von GitHub (ab 0.27.0)

Das Windows-Programm lädt seine App-Dateien standardmäßig aus dem veröffentlichten Ordner `werkstatt/` dieses Repositories (Rohdaten des Entwicklungszweigs). Jede Datei wird gegen `update.json` per SHA-256 geprüft. Ist das Repository privat, braucht das Programm einen Zugriffsschlüssel mit Leserecht „Contents“; er wird nur an `raw.githubusercontent.com` gesendet und liegt außerhalb der Datensicherung. Nach jeder Änderung muss `npm run publish:web` gelaufen und gepusht sein, sonst sieht das Programm keine neue Version.

## Fehlersuche (ab 0.48.0)

Die Diagnose heißt jetzt „Fehlersuche“ und umfasst 28 Entscheidungsbäume in sieben Bereichen: Elektro & Licht, Wasser & Heizung, Bad & Sanitär, Zimmer & Geräte (Minibar, Klima, TV, Kartenschloss, Rauchmelder, Waschmaschine), Internet & Telefon, Türen & Fenster, Maschinen & Lüftung. Ergebnisse verweisen auf vorhandene Arbeitsanleitungen und andere Fehlersuchen (`/diagnose?baum=…`) und lassen sich als Mangel beim Raum oder in der Gerätehistorie ablegen. „Internet im ganzen Haus weg“ prüft die Verbindung live. Die Texte enthalten bewusst keine Grenz- oder Sollwerte (Test prüft das); Gas, Kältekreis, Trinkwasser-Installation und Brandmeldeanlage: nur prüfen und melden.

## FRITZ!Box-Meldungen (ab 0.49.0)

Über TR-064 liest das Windows-Programm alle 5 Minuten das Ereignisprotokoll (`DeviceInfo:GetDeviceLog`) und die Leitungswerte (`WANCommonInterfaceConfig:GetCommonLinkProperties`, bei DSL zusätzlich `WANDSLInterfaceConfig:GetInfo` und `GetStatisticsTotal`). Einträge werden in `net.json` gesammelt (bis 1000), auch wenn die Box sie verwirft; die Einordnung (Störung, Neustart, Anmeldeversuch, Info) erfolgt nach Stichworten. Neue Störungen der letzten Stunde erscheinen als Warnband. Leitungswerte: Messpunkt alle 15 Minuten, 7 Tage Verlauf, Neusynchronisationen werden gezählt; keine Bewertung mit Grenzwerten. Die FRITZ!Box sendet selbst nichts an Programme (nur E-Mail-Push-Service) – deshalb Abfrage. Nur gegen eine nachgebaute Box getestet.

## Hausmeister-Plan, Zählerstände, Schlüssel & Ausleihe (ab 0.50.0)

- **Hausmeister-Plan** (`/plan`): wiederkehrende Aufgaben (täglich, Wochentage, alle N Wochen/Monate, monatlich am Tag X, jährlich) mit Ansicht „Heute“, Woche (druckbar), Verlauf; Vorlagen mit Wiederholung nur als Vorschlag, keine Pflicht-Prüffristen. Startseite zeigt die heute fälligen Aufgaben. Logik: `src/calc/recurrence.ts`.
- **Zählerstände** (`/zaehler`): Zähler je Art, Ablese-Runde, Zählerwechsel, Verbrauch je Tag/Monat (tagesanteilig), Vorjahresvergleich, Auffälligkeit nur gegenüber eigener Historie (Faktor = eigene Festlegung), CSV-Export. Logik: `src/calc/meters.ts`.
- **Schlüssel & Ausleihe** (`/ausleihe`): Bestand mit Exemplaren, Ausgabe mit Rückgabetermin und optionaler Finger-Unterschrift (Quittung für den Hausgebrauch, keine rechtsverbindliche Signatur), Rücknahme, Verlust, Verlauf, Schlüsselbuch zum Drucken. Logik: `src/calc/loans.ts`.
- Start-Kachel „Verwalten“ (Zähler, Schlüssel, Inventar); überfällige Ausleihen und fällige Ablesungen unter „Zu erledigen“.

## Profil biegen (ab 0.51.0)

`/profil-biegen` (ab 0.51.1 Schrägbild mit unverzerrter Biegeebene und Winkelbogen – Winkel in wahrer Größe): L- und U-Profile um eine Ecke biegen. Schenkel A wird ausgeklinkt, Schenkel B gebogen. Ausschnitt innen: unten Breite = Bogenlänge der neutralen Faser (r + k·t)·θ, ab Höhe r V-förmig mit je θ/2 – nach dem Biegen schließt sich eine Gehrung. Außen: Schlitz, oben Spalt 2·(r + t + h)·sin(θ/2). Zuschnitt aus Außenmaßen: L1 + L2 − 2·(r + t)·tan(θ/2) + (r + k·t)·θ. k = 0,5 ist eine gekennzeichnete Annahme (änderbar). 3D-Ansicht mit Biegeregler (Teilbiegung bei gleicher Länge der neutralen Faser), Abwicklung, 1:1-Schablone (A4). Keine Temperaturen oder Biegeradien als Vorgabe – „laut Hersteller“. Logik: `src/calc/profileBend.ts`.

## Gesamtprüfung (0.52.0)

Logik: 22 Fehler mit Tests behoben (u. a. Ortszeit statt UTC bei Datumsangaben, Rundgang „heute/gestern“, Serie über Zeitumstellung, Raum-/Wartungsstatus nach Löschen, WLAN-QR mit Rückstrich, FRITZ!Box nur an geprüfte Hausnetz-Adressen, Zinkenbrett-Schablone mit Überstand, Bohrzeit mit Spitze, Anschnitt an der Säge, Kantenband-Rundung, Deckenschrauben an Plattenstößen, Lagerbestand doppelter Artikel). Zeichnungen an echten Vorbildern ausgerichtet (Sägeblatt, Flachfräsbohrer, Kegelsenker, Dübel, Sechskant-Fase, CW/UW-Profile). Oberfläche nach WCAG 2.2 AA und 44-px-Touchzielen (Kontrast, Feldränder, Fokus, Druck).

## Projekt-Konfigurator (ab 0.53.0)

„Neues Projekt“ fragt zuerst „Was ist es?“ (Raum, Möbelstück, Reparatur, Trockenbau, Außenbereich, Haustechnik, Sonstiges) und führt dann typabhängig weiter. Raum: Grundriss skizzieren (Werkzeug des Bodenplaners), Raumhöhe, Türen und Fenster, dann Arbeiten wählen; daraus Boden-, Wand- (Umfang · Höhe − Öffnungen) und Deckenfläche. Das Projekt erhält einen geführten Ablauf als Aufgaben (`hint`, `path`, `action`); „Los“ schreibt die Maße als Entwurf in den passenden Rechner (Bodenplaner-Grundriss, Farbe, Tapete, Sockel, Trockenbau-Decke) und öffnet ihn. Logik: `src/calc/projectWizard.ts`.

## Genaues Raumaufmaß (ab 0.54.0)

Im Projekt-Konfigurator wahlweise „Genau: Wand für Wand“: 3–8 Ecken, alle Wandlängen und die Diagonalen von Ecke A (Dreiecksmessung). Jede Ecke wird als Kreisschnitt berechnet; einspringende Ecken lassen sich umlegen, Selbstüberschneidung und unmögliche Dreiecke werden gemeldet. Beim Viereck prüft eine zweite Diagonale B–D die Messung (Abweichung in mm; „ab etwa 5 mm nachmessen“ als gekennzeichneter Richtwert). Eckwinkel werden angezeigt; optional eigene Höhe je Wand für ungleich hohe Decken (Wandfläche = Σ Länge · Höhe). Der Grundriss geht als freie Form in Bodenplaner und Flächenrechnung. Logik: `src/calc/roomSurvey.ts`.

## Projekte gliedern (ab 0.55.0)

Aufgaben haben einen Bereich (Planung, Material, Vorbereitung, Ausführung, Abnahme oder eigener wie „Bad“, „Elektro“) und Unteraufgaben zum Abhaken; sind alle Unteraufgaben erledigt, ist die Aufgabe erledigt. Ansicht nach Bereich oder nach Stand (In Arbeit / Zu tun / Erledigt). Geführte Schritte bekommen ihren Bereich automatisch. Projektliste: Filter nach Art und Stand (Noch nicht begonnen, In Arbeit, Fertig), Fortschrittsbalken, Bereichs-Zähler und „Als Nächstes“. Logik: `groupByCategory`, `projectPhase`, `nextTask` in `src/calc/project.ts`.

## Aufgaben in der Raumskizze (ab 0.56.0)

Im Projekt mit Raum zeigt „Der Raum“ die Skizze mit allen Aufgaben als Knöpfe. Eine gewählte Aufgabe leuchtet in der Skizze: Boden (Boden planen), Wände (Wandfarbe, Tapete), Decke (Deckenfarbe, abgehängte Decke) oder Sockellinie. Eigene Aufgaben bekommen mit „Stelle im Raum markieren“ und einem Tipp in die Skizze eine nummerierte Nadel (`task.mark` in mm, auf den Raum begrenzt); aus der Aufgabenliste führt „Im Raum“ direkt dorthin. Zuordnung: `taskZone` in `src/calc/projectWizard.ts`, Zeichnung: `src/modules/RoomTaskMap.tsx`.

## Raum in 3D (ab 0.57.0)

„Der Raum“ zeigt den skizzierten Raum als 3D-Puppenhaus (eigene Projektion, `src/modules/Room3D.tsx`): Boden mit Raster, Wände in Raumhöhe (bei genauem Aufmaß je Wand), die vorderen Wände aufgeschnitten. Die gewählte Aufgabe leuchtet pulsierend (Wände, Boden, Decke, Sockelstreifen); bei einer Nadel dreht sich der Raum animiert, bis die Wand hinten steht, die Nadel hüpft. Nadeln nahe einer Wand (unter 45 cm) sitzen an der Wand, sonst stehen sie im Raum. Markieren per Tipp in die 3D-Ansicht (Rückrechnung auf den Boden). Drehen per Wischen oder Knöpfen; „Grundriss“ schaltet auf die Draufsicht. Bewegungen entfallen bei „Bewegung reduzieren“.

## Einkaufslisten frei und je Projekt (ab 0.58.0)

„Meine Listen“: neue Liste mit Name (Vorschlag „Einkauf vom TT.MM.“), Markt (OBI, Bauhaus, Hornbach, toom, Großhandel) und Projekt; Listen nach Projekten gruppiert. Listen aus den Rechnern landen beim aktiven Projekt. Artikel eintippen mit Vorschlägen aus der Artikeldatenbank (`src/data/bauCatalog.ts`, 714 Artikel in 12 Abteilungen mit Untergruppen, Suchbegriffen und gängigen Ausführungen; Umlaut-tolerante Suche) oder nach Abteilungen stöbern; eingetippte Größen werden vorgewählt; gleiche Artikel werden zusammengezählt; Mengen per + / −. Im Projekt: Karte „Einkauf für dieses Projekt“. „Alles zusammen“ (bisher „Smart einkaufen“) lässt sich auf ein Projekt einschränken.

## Markenprodukte in der Artikeldatenbank (ab 0.59.0)

3105 Artikel: 714 allgemeine plus rund 2400 Markenprodukte von über 500 Marken in `src/data/catalog/brands{Technik,Befestigung,Bau}.ts` (Zeilenformat Marke | Produkt | Einheit | Suchbegriffe | Varianten; Feld `brand`). Nur echte Marken und etablierte Produktlinien, bei Unsicherheit Marke + allgemeine Bezeichnung; keine Preise, Artikelnummern oder Leistungsangaben. Suche findet Marken und Produktlinien; allgemeine Artikel stehen bei allgemeinen Begriffen vorn. „Vakuumklemme“ (Nutzerbegriff) findet WAGO-/Hebelklemmen. Stöbern: je Untergruppe allgemeine Artikel, darunter Marken als Knöpfe mit Anzahl. Die Datenbank liegt in einem eigenen, nur bei Bedarf geladenen Teil der App.

## Befestigung beraten im Einkaufszettel (ab 0.60.0)

Im Eingabefeld jeder Liste: „Befestigung beraten“ (`src/modules/FixingAdvisor.tsx`). Was soll an die Wand (Bild, Spiegel, Handtuchhalter, Garderobe, Regal, Hängeschrank, TV, Gardinenstange, Kabelkanal, Deckenlampe – Gewicht und Punkte als anpassbare Beispielwerte) → Wandart → Empfehlungen aus dem Dübel-Berater (`advise`, inkl. Hebelwirkung und Warnungen) → „Größe wählen“ übernimmt den Artikel aus der Datenbank mit Varianten auf die Liste. Keine Tragfähigkeitsaussage; Verweis auf den ausführlichen Dübel-Berater.

## Befestigungsberater als Fenster (ab 0.61.0)

Kleiner Knopf „Befestigungsberater“ oben auf der Einkaufsseite öffnet ein Fenster (Esc oder Klick daneben schließt): Ziel-Liste wählen (oder neue „Befestigung – TT.MM.“), Was → Wand → Empfehlungen. Je Empfehlung „Auch von:“ mit gleichartigen Markenprodukten anderer Hersteller aus der Datenbank (z. B. Betonschrauben von Heco, Hilti, Würth). fischer UltraCut FBS II gilt jetzt auch bei leichten Lasten in Beton als Vorschlag (Auswahlhilfe, keine Lastaussage).

## 0.62.0 – Befestigungsberater rechnet mit Maßen und Hebel

- Im Befestigungsberater (Einkaufszettel) gibt man Breite, Höhe und Ausladung des Teils ein. Das Gewicht wird entweder direkt eingegeben oder aus Material, Stärke, Fachböden, Türen und Inhalt geschätzt (Dichten aus der Materialdatenbank, obere Grenze; Glas 2500 kg/m³ – Richtwerte).
- Die App schlägt Anzahl und Lage der Dübel vor: 5 cm Randabstand, höchstens 60 cm zwischen zwei Punkten, bei auskragenden Teilen ab 30 cm Höhe eine zweite Reihe unten. Danach werden so lange Punkte ergänzt, bis die Last je Punkt in der Sortierklasse für die Wand liegt (Gipskarton/Dämmung: leicht, sonst mittel). Alles als Richtwert gekennzeichnet; die Tragfähigkeit steht im Datenblatt des Herstellers.
- Hebel: Zug an der oberen Reihe = Gewicht · Hebelarm / (Hebelhöhe · Punkte oben), Drehpunkt an der Unterkante. Maßstäbliche Skizze mit Vorderansicht (Dübelpunkte, Abstand) und Seitenansicht (Zug, Drehpunkt, Gewicht, Hebelarm).
- Anzahl je Reihe lässt sich mit −/+ ändern; „Vorschlag" stellt zurück.
- Neu: `src/calc/fixingPlan.ts` (estimateWeight, planFixings) mit Tests in `src/test/befestigungsplan.test.tsx`.

## 0.63.0 – Prüfung auf Logik-, Design- und Doppelfehler

Alle 39 Seiten im Browser (Handy hell, Tablet dunkel) geprüft; dazu zwei Code-Prüfungen (Logik der neueren Module, Doppeltes).

- **Projekte:** geführte Schritte ohne Erklärung (z. B. Reparaturschritte, „Spachteln und schleifen“) verschwanden aus dem Ablauf – jetzt mit Kennzeichen `guided`. Kopie setzt auch Unteraufgaben zurück. Nur die Raumskizze erledigt = noch „geplant“. „Gültig bis“ im Angebot rechnet über die Zeitumstellung richtig. Entnahme aus dem Lager nur mit positiver Menge. Import prüft Aufgaben und behält den Hotelraum. „Los“ zeigt einen Fehler statt stumm nichts zu tun; Schrittnummern passen zu den Nummern im Raum. „Abgehängte Decke“ lässt vorhandene Trockenbau-Elemente stehen. Konfigurator: Art wechseln setzt alte Auswahl zurück; „Schnell“ erneut tippen löscht die Skizze nicht mehr.
- **Einkauf:** selbst eingetragener Preis gilt im Gesamtzettel; Kopieren/Teilen folgt dem gewählten Bereich; Listen gelöschter Projekte landen bei „Ohne Projekt“; „ohne Projekt“ bleibt beim Aktualisieren; Menge 0 lässt sich nicht hinzufügen; Zusammenführen einheitlich („Box Schrauben“ wird nicht mehr zu „boxschrauben“).
- **Befestigung:** Fehler in der Gewichtsschätzung rechnet nicht mehr mit dem Beispielgewicht weiter; „Auf der Liste“ erst, wenn wirklich etwas draufsteht; DuoPower lang, DuoHM, FID, PD, FPX-I, FNA II, EA II, FZA, Blindniet und Blindnietmutter als eigene Artikel; Beispielwerte der beiden Berater angeglichen; großer Dübel-Berater verlinkt auf den Befestigungsberater im Einkaufszettel (`/einkauf?befestigung=1`).
- **Doppeltes / Wege:** doppelter Suchtreffer „Hausmeister-Plan“ entfernt; gespeicherte „Lochreihe und Scharniere“ öffnet den richtigen Reiter; `/raeume?ansicht=maengel` springt zu den Mängeln; Hinweis „unter Mindestbestand“ öffnet den Bestellvorschlag; Querverweise Räume/Geräte → Inventar als Links; Lager-Bestellvorschlag verweist auf den Einkaufszettel; eigene Symbole für „Meine Geräte“ und „Arbeitsanleitungen“; Auswahllisten mit gleicher Dichte bzw. gleichem k-Wert zusammengefasst; Siebdruckplatte im Gewichtsrechner; Suche findet „Duebel“ wie „Dübel“.
- **Design:** Reiter brechen auf dem Handy um statt abgeschnitten zu werden; Schieberegler beschriftet.

## 0.64.0 – Doppeltes zusammengeführt

- **Ein Dübel-Berater:** Der ausführliche Berater (Gewinde → Dübel & Anker) und der Befestigungsberater im Einkaufszettel nutzen dieselben Vorlagen (`src/data/fixPresets.ts`), dieselben Bausteine (`src/modules/fixingParts.tsx`) und dieselbe Rechnung (`planObject` → `planFixings`). Die Dübelanzahl wird überall aus den Maßen vorgeschlagen (−/+ zum Ändern). Der ausführliche Berater legt Dübel und passende Schrauben direkt auf den Einkaufszettel. Nur noch eine Bohrloch-/Schraubenlängen-Rechnung, Schraubendurchmesser wählbar. Die zweite Dübel-Karte ist eine aufklappbare Nachschlage-Tabelle nach denselben Wandarten.
- **Geräte ↔ Inventar ↔ Räume:** Werkstatt-Maschinen lassen sich mit ihrem Inventar-Eintrag verknüpfen oder dort anlegen (Wartung, Seriennummer, Störungen). Inventar-Geräte haben einen Raum; die Raumansicht zeigt ihre Geräte und Störungen, die Mängelliste enthält Geräte-Störungen („Gerät: …“). Start: eine Zeile „N offene Mängel (x in Räumen, y an Geräten)“.
- **Fliesen:** eine gemeinsame Rechnung (`src/calc/tiles.ts`) für Bau-Schnellrechner, Einzelraum, Grundriss-Planer und Einkaufsliste; Zuschläge für Kleber, Fugenmörtel und Sockel sind Eingaben. Links in beide Richtungen.
- **Kleinigkeiten:** Rechner-Kennung `hebel` in Haustechnik heißt `drehmoment-hebel` (alte Entwürfe werden umgeschrieben). FRITZ!Box-Meldungen mit wechselndem Zähler „[N Meldungen seit …]“ werden nicht mehr doppelt gemeldet. Datum („05.03.2026“) und Geldbeträge überall gleich (`core/date.ts`, `money` in `core/num.ts`); gemeinsame Etiketten-Grundeinstellung.

## 0.65.0 – Klemmen & Crimpen

- Neuer Reiter **Haustechnik → Klemmen & Crimpen** (`/haustechnik?reiter=verbinden`, auch auf der Startseite unter „Reparieren & Tauschen“ und in der Suche): Querschnitt (0,5–16 mm²) → starr oder flexibel → „In eine Klemme stecken“, „Leitungen verbinden“ (Anzahl Adern) oder „Kabelschuh / Quetschverbinder“ (Ring, Gabel, Flachsteckhülse, Stoßverbinder, Stift).
- Ergebnis mit Farbe und Skizze: Aderendhülse nach deutscher Farbreihe (DIN 46228-4) bzw. Zwillingshülse; WAGO 221 (4-/6-mm²-Reihe, 2/3/5 Leiter, mehrere Klemmen mit Brücke) und WAGO 2273 (nur starr 0,5–2,5 mm², Deckelfarbe je Polzahl); isolierte Kabelschuhe rot/blau/gelb (Grenzwert 1,5 mm² zeigt beide), über 6 mm² Rohrkabelschuh. Dazu passende Crimpzange.
- Werte aus Herstellerangaben (WAGO-Datenblätter 221-412/221-612, 2273; Kabelschuh- und Aderendhülsen-Datenblätter), Recherche 11/2026; Hinweis, dass Packung/Datenblatt gilt und Farbreihen je Hersteller abweichen können.
- „Auf den Zettel“ legt Teil und Zange auf die Liste „Elektro-Kleinteile (Klemmen & Crimpen)“. Katalog ergänzt: Aderendhülsen 0,5–16 mm², Zwillings-Aderendhülsen, isolierte Ring-/Gabel-/Stift-Kabelschuhe, Flachsteckhülsen, Stoßverbinder, Crimpzangen.
- Rechnung `src/calc/connectors.ts`, Tests `src/test/klemmen.test.tsx`.

## 0.66.0 – Projektarten mit Bildern

- Konfigurator „Neues Projekt“ mit neun Arten, jede mit kleinem gezeichnetem Bild (`src/modules/projectPics.tsx`, hell/dunkel): Raum sanieren, **Wand oder Decke streichen** (neu), Trockenbau, Möbel bauen, Etwas reparieren, **Elektroarbeiten** (neu), Heizung & Wasser, Außenbereich, Etwas anderes.
- Unterarten mit Bildern (`KIND_SUBS`): Streichen (Wände / Decke / beides → Raum einzeichnen → Farbe für Wände und Decke, Spachteln, Vorbereiten); Trockenbau (Ständerwand / Vorsatzschale / abgehängte Decke, eigene Arbeitsschritte, Decke mit Dübel-Berater); Möbel (Schrank mit Schritt „Lochreihe und Scharniere“ vor dem Zuschnitt); Reparatur (**Elektrogerät** → Fehlersuche, Gerät nachschlagen, Klemmen & Aderendhülsen, Prüfung nach Instandsetzung / Nach Anleitung / Fehler noch unklar); Elektro (Steckdose, Lichtschalter, Leuchte, Durchlauferhitzer mit passender Anleitung; neue Leitung mit Leitungsberechnung; immer Freischalten → Klemmen & Crimpen → Prüfen und dokumentieren).
- Projektansicht zeigt das Bild der Art. Bestehende Projekte (auch alte Haustechnik-Projekte „Elektro“) bleiben unverändert nutzbar.
- Tests `src/test/projektarten.test.tsx`.

## 0.67.0 – Punkte, Stufen, Abzeichen

- Jede Belohnung zählt: Abhaken +2, Erledigt +10, Ganz fertig +30 XP (`src/calc/progress.ts`, Speicher `wp.fortschritt`, im Backup).
- Stufen vom „Lehrling“ über „Geselle“ und „Meister“ bis „Haus-Legende“; Aufstieg wird mit eigener Meldung, Fanfare und Konfetti gefeiert.
- Tagesziel 40 XP mit Ring, einmal je Tag „Tagesziel geschafft!“; Serie (Tage in Folge) mit Rekord.
- 18 Abzeichen (z. B. Erster Haken, Hundertschaft, Wochen-Serie, Frühaufsteher, Nachtschicht, Wochenend-Held, Gesellen- und Meisterbrief) – neu freigeschaltete erscheinen nacheinander als goldene Meldung.
- Startseite: Fortschrittskarte (Stufe, 7-Tage-Balken, Tagesziel, Serie, letzte Abzeichen). Neue Seite **Erfolge** (`/erfolge`) mit 14-Tage-Verlauf und allen Abzeichen. Stufen-Anzeige oben (Handy) bzw. in der Seitenleiste, die bei jedem Punkt aufleuchtet; „+2 XP“ steigt beim Abhaken auf, Meldungen zeigen „+10 XP“.
- Konfetti, Töne und Vibration weiterhin in den Einstellungen abschaltbar; „Bewegung reduzieren“ wird beachtet.

## 0.67.1 – Programmsymbol

- Eigenes Symbol für die Windows-Datei und das Programmfenster: Bildschirm mit Einkaufsliste (abgehakt) und Einkaufswagen. Quelle `build/icon.svg`, daraus `build/icon.ico` (16–256 px) für die .exe und `electron/icon.png` für Fenster und Taskleiste.

## 0.67.2 – Handwerkssymbol

- Programmsymbol jetzt als Handwerkssymbol: Hammer und Schraubenschlüssel gekreuzt auf grünem Grund (statt Einkaufsbildschirm). Gleiche Dateien: `build/icon.svg` → `build/icon.ico`, `electron/icon.png`.

## 0.67.3 – ohne Web-Version

- Die Web-Version wird nicht mehr genutzt. Der Ordner `werkstatt/` bleibt, weil das Windows-Programm dort seine Updates holt (`update.json` und Dateien).
- GitHub-Build: kein Web-Paket mehr; die .exe wird nur noch 3 Tage aufbewahrt; bei mehreren Pushes kurz hintereinander läuft nur der neueste Build zu Ende (spart Actions-Speicher).
- Einstellung „Web-Adresse der App (für QR-Codes)“ und der Hinweis zur Browser-Installation entfernt. Update-Quelle ist nur noch die Update-Adresse.
- Geräteetikett im Inventar: ohne Web-Adresse enthält der QR-Code Inventarnummer und Gerätename (das Handy zeigt den Text beim Scannen an); das Etikett ist damit auch im Windows-Programm druckbar.

## 0.68.0 – Leistungsmodus „Lehrbuch“

- Einstellungen → Darstellung → **Darstellung der Skizzen (Leistung)**: Automatisch (Standard) · Schöne 3D-Bilder · Lehrbuch-Zeichnungen (schnell). „Automatisch“ wählt Lehrbuch auf schwachen Geräten (≤ 4 Prozessorkerne oder ≤ 4 GB Arbeitsspeicher laut Browser). Umschalten lädt die App neu.
- Lehrbuch-Modus (`html[data-lite]`, `src/ui/renderMode.ts`): Skizzen als Strichzeichnung auf hellem „Papier“ – schwarze Umrisse, Weiß/Grau statt Farben, Verläufe und Licht abgeschaltet; beleuchtete Körper (Bohrer, Dübel, Schrauben) mit halb so vielen Ringen/Segmenten (≈ ¼ bis ⅓ der Flächen, z. B. Bohren 17 513 → 4 829) und Umrisslinie; dunkle Werkzeugtafeln werden hell.
- Außerdem aus: bewegter, unscharfer Hintergrund, Unschärfe-Effekte, weiche Schatten, Animationen, Konfetti; die Raumansicht dreht ohne Animation.
- Eigene Zeichnungen im Stil von Katalog-Strichzeichnungen – keine Herstellerbilder übernommen.
- Tests `src/test/leistungsmodus.test.tsx`.

## 0.69.0 – Erscheinungsbild 2.0 „Professionell“

- Ruhigere, sachliche Gestaltung (Block am Ende von `src/ui/styles.css`): gedeckte Farben mit einem dunkleren Grün als Akzent, keine Farbverläufe auf Knöpfen und Flächen, kein Leuchten, kein bewegter Hintergrund; Rundungen 10 px (Karten) bzw. 7 px (Knöpfe, Felder), flache Schatten.
- Reiter als klassische Registerleiste mit Unterstrich; Seitenleiste mit Markierungsbalken; Überschriften etwas kleiner und weniger fett.
- Meldungen als sachliche Hinweiskarten mit Farbbalken; Abzeichen und Meldungen mit Linien-Symbolen statt Emojis; Fortschrittskarte und Erfolge-Seite dezent (Gold nur für erreichte Ziele); weniger Konfetti.
- Schritt-Anzeige im Projekt-Konfigurator: Text über schlanker Leiste (vorher Text im Balken schlecht lesbar).
- Farbige Bereichssymbole der Startseite bleiben zur Orientierung.

## 0.70.0 – Übersichtlicher

- Startseite in klarer Reihenfolge: Datum und Begrüßung, Suche direkt darunter, schmale Fortschrittszeile, dann **Heute** (Hausmeister-Plan und „Zu erledigen“ nebeneinander, bzw. „Heute steht nichts an“), dann „Was möchtest du machen?“ mit den Kacheln, ganz unten Favoriten und „Alle Funktionen“. Die doppelte Karte „Aktives Projekt“ entfällt (steht in der Seitenleiste).
- Wegzeile auf jeder Seite: „Start › Bereich › Seite“ (Start ist ein Link).
- Handy: Fortschritt als eine Zeile, kompaktere Kacheln.

## 0.71.0 – Update einrichten per Doppelklick

- Neue Datei `scripts/windows/Update einrichten.bat` (liegt jeder Version bei): neben die Exe legen und doppelklicken. Geführt in drei Schritten – Link (Enter = Standard-Ordner auf GitHub; auch der normale Browser-Link …/tree/Zweig/werkstatt geht), privates Repository ja/nein mit Anleitung und verdeckter Eingabe des Zugriffsschlüssels, automatisch aktualisieren ja/nein. Danach prüft sie den Link (zeigt die gefundene Version oder einen verständlichen Fehler), speichert `update-setup.json` neben der Exe und im Benutzerprofil und bietet an, Workshop Pro zu starten.
- Das Programm übernimmt die Datei beim nächsten Start (Update-Quelle, Zugriffsschlüssel, Automatik), meldet „Update-Einrichtung übernommen“ und löscht alle Kopien (der Schlüssel liegt nur bis dahin in der Datei).
- Update-Quelle: GitHub-Links aus dem Browser werden automatisch in die Rohdaten-Adresse umgewandelt (`githubPageToRaw` in `electron/update-core.cjs`), auch bei Zweignamen mit Schrägstrich.

## 0.72.0 – Aktuelle Projekte, Bereiche, Unterkonstruktion

- **Startseite:** „Aktuelle Projekte“ ganz oben (bis zu 4 offene, zuletzt bearbeitete zuerst) mit Bild, Name, Fortschritt und „Als Nächstes“; Kachel „Neues Projekt“.
- **Projekt-Assistent:** neuer Schritt „Welcher Bereich?“ – ganzer Raum oder nur ein Bereich mit Namen (z. B. „Eingang“), der Name steht vorn im Projektnamen; Feld „Was hast du vor?“ wird als Projektnotiz gespeichert. Neue Projektart **Wand verkleiden** (Bereich mit groben Maßen → Schritte: vermessen und Unterkonstruktion berechnen, einkaufen, Dübel prüfen, Latten zuschneiden und befestigen, Paneele, Abschlussleisten). „Los“ übergibt die Maße an den Rechner. Raum-Projekte haben die Arbeit „Wand verkleiden (Paneele)“ (längste Wand und Raumhöhe werden übergeben).
- **Neues Modul Unterkonstruktion & Wandverkleidung** (`/unterkonstruktion`, Bau & Technik; `src/calc/battens.ts`, `src/modules/BattenPage.tsx`): Fläche mit Türen, Fenstern, Aussparungen vermessen (Skizze maßstäblich) → Paneele (Richtung, Deckbreite, Länge, Paket, Zuschlag) → Latten (24×48, 30×50, 40×60 oder eigen, Achsabstand als Beispielwert, Randlatten, Latten an Öffnungen, Wechsel, optional Konterlattung) → Befestigung (Wandart, Abstand, Randabstand, Paneelgewicht, Verankerungstiefe, Reserve; Dübel-Vorschläge über den Dübel-Berater, bei Holz keine Dübel) → Ergebnis mit großer Skizze (Latten, Wechsel, Dübelpunkte, Bemaßung), Zuschnittliste, Einkauf in Standardlängen mit Schnittplan je Latte (1D-Optimierung aus dem Zuschnitt), Dübel/Schrauben, Paneele, „Auf den Einkaufszettel“, „Im Projekt speichern“. Alle App-Vorgaben als Beispiel- bzw. Richtwert gekennzeichnet.

## 0.73.0 – Bosch-Laser über Bluetooth

- Knopf **„Laser verbinden“** (Seitenleiste bzw. Kopfzeile auf dem Handy, nur im Windows-Programm): verbindet einen Bosch-Laser-Entfernungsmesser (GLM … C/CG, auch PLR … C) per Bluetooth Low Energy. Das Programm wählt das Bosch-Gerät automatisch (`select-bluetooth-device` in `electron/main.cjs`, Abbruch nach 20 s).
- Messen am Gerät → der Wert landet im aktiven Längenfeld (bzw. im zuletzt benutzten, bis 5 Minuten), in der eingestellten Einheit; danach springt der Cursor ins nächste Längenfeld (z. B. Breite → Höhe). Ohne gewähltes Feld kommt der Wert in den Verlauf (letzte 12 Messungen, kopierbar).
- Protokoll (`src/ui/laser.ts`) nach öffentlichen Nachbauten, nicht von Bosch dokumentiert: Dienst 02a6c0d0-…, Merkmal 02a6c0d1-…, Startbefehl C0 55 02 01 00 1A, Messpaket C0 55 10 06 mit float32 (Meter) ab Byte 7. Belegt für GLM 50 C / 50-27 C(G); andere Modelle können abweichen.
- Längenfelder (`NumInput` mit `length`) nehmen Messwerte über das Ereignis `wp-laser` an. Tests `src/test/laser.test.tsx`.

## 0.74.0 – Mehrere Wände mit 3D-Ansicht, Laser-Felder

- **Unterkonstruktion:** beliebig viele Wände (Reiter „Wand 1 …“, + Wand / Duplizieren / Entfernen / Umbenennen). Anschluss an die vorherige Wand: Innenecke, Außenecke, gerade weiter, separat. Paneel-, Latten- und Befestigungseinstellungen gelten für alle Wände. Zuschnittliste je Wand und gesamt, **ein** gemeinsamer Einkauf in Standardlängen, Dübel und Paneele zusammengezählt. Jede Wand behält ihre eigenen Randlatten (Hinweis im Ergebnis). Alte Einzelwand-Stände werden zu Wand 1.
- **3D-Ansicht** (`src/modules/Batten3D.tsx`): alle Wände maßstäblich im Grundriss nach den Anschlüssen, Öffnungen ausgespart, Latten/Wechsel/Konterlatten als Leisten, Paneele zuschaltbar; drehen mit ⟲ ⟳ oder Ziehen; Wände, auf deren Rückseite man schaut, durchsichtig mit gestricheltem Umriss (Blick in den Raum). Lehrbuch-Modus ohne Animation.
- **Laser:** verbundener Laser → angewähltes Längenfeld zeigt „Laser bereit“, übernommener Wert leuchtet „✓ vom Laser“; nicht gewählte Längenfelder mit grünem Rand-Strich.

## 0.75.0 – Laser robuster, mit Diagnose

- Laser-Suche: alle Bluetooth-Geräte werden gesehen, das Programm wählt das Gerät mit „GLM“, „PLR“ oder „Bosch“ im Namen (vorher nur Geräte, die den Bosch-Dienst in der Werbung melden – das kann beim GLM 50-27 CG fehlen). Kein anderes Gerät wird mehr versehentlich gewählt.
- Startbefehl wird je nach Merkmal mit oder ohne Antwort gesendet (mit Rückfall auf die andere Art); Messpakete werden auch erkannt, wenn sie versetzt in längeren Daten stehen.
- **Einstellungen → Laser-Entfernungsmesser:** „Verbinden und protokollieren“, „Startbefehl erneut senden“, Protokoll mit jedem Schritt (sichtbare Geräte, Dienst/Merkmal gefunden, Fähigkeiten, gesendeter Befehl, empfangene Rohdaten in Hex) und „Protokoll kopieren“. Fehlermeldung am Laser-Knopf mit Link zur Diagnose.

## 0.76.0 – Programm-Update wie beim PMS

- Neu: **die Exe selbst aktualisieren** (`electron/shell-update.cjs`, nach dem Muster des Schützenhaus-PMS): neueste GitHub-Veröffentlichung abfragen (mit dem eingetragenen Zugriffsschlüssel, da das Repository privat ist) → `WorkshopPro-x.y.z.exe` als Datenstrom herunterladen (Fortschritt, bis 5 Versuche, Fortsetzen per Range, Abbruch erst nach 90 s ohne Daten; Schlüssel nur an api.github.com, nicht an den Download-Server nach der Weiterleitung) → SHA-256 mit `…exe.sha256` aus der Veröffentlichung vergleichen → Hilfsskript wartet, bis Workshop Pro beendet ist, sichert die bisherige Exe als „….vorher“, kopiert die neue darüber (bei Fehler zurück) und startet neu. Protokoll in `%APPDATA%\Workshop Pro\update\update.log`.
- Einstellungen → Programm-Update → „Programm (Exe) aktualisieren“ mit Prüfen, Installieren, Fortschritt und „Was ist neu“. Einmal täglich (bei aktivem Auto-Update) Hinweis oben, wenn eine neue Programmversion veröffentlicht ist.
- Der automatische Build legt zu jeder Veröffentlichung die Prüfsummen-Datei bei.
- Die schnellen Inhalts-Updates (App-Dateien) bleiben wie bisher.

## 0.77.0 – Laser direkt aus dem Programm

- **Ursache gefunden, warum der GLM 50-27 C(G) nicht gefunden wurde:** dieses Modell sendet bei der Bluetooth-Suche keinen Gerätenamen (belegt in CaveSurvey Issue #187 und spongebyte/bosch). Die bisherige Automatik wählte nur Geräte mit „GLM/PLR/Bosch“ im Namen und brach nach 20 s ab.
- Neu: **eigene Geräteauswahl im Programm** (`electron/bt-pick.cjs`): Die Windows-Hülle schickt die gefundenen Geräte an die App; Liste mit Bosch-Namen zuerst, dann „gerade aufgetaucht“ (Laser eben eingeschaltet), dann Geräte ohne Namen. Ein falsch gewähltes Gerät (kein Bosch-Dienst) wird erkannt, markiert und die Suche läuft gleich weiter. Der gefundene Laser wird gemerkt (`%APPDATA%\Workshop Pro\laser.json`) und beim nächsten Mal automatisch gewählt; „Vergessen“ in Einstellungen → Laser. Suche bis 90 s, Verbindung bricht nach 15 s ohne Antwort ab.
- Neu: **Messen aus dem Programm** – Befehl C0 56 01 00 1E (aus dem Mitschnitt in CaveSurvey #150, für den GLM 50-27 C bei spongebyte/bosch verwendet): wirkt wie die Messtaste, 1. Druck Laser an zum Zielen, 2. Druck misst. Knopf „Laser an“ → „Jetzt messen“ unten rechts (solange verbunden), im Laser-Fenster und in der Diagnose; der Fokus bleibt im Längenfeld, der Wert wird dort eingetragen. Nach ca. 18 s ohne Messung zurück auf „Laser an“ (der Laser schaltet nach etwa 20 s ab).
- Messpakete: neben C0 55 10 06 auch Messart 05 (Einzelmessung) und 09 (Min/Max) – Neigung und Statusmeldungen werden ignoriert.
- Nicht von Bosch dokumentiert. **Auf echter Hardware bestätigt:** GLM 50-27 CG – Verbinden, Messwerte übernehmen und Messen aus dem Programm funktionieren. Das Diagnose-Protokoll zeigt weiterhin jeden Schritt und die Rohdaten (für andere Modelle).

## 0.78.0 – Laser: Neigung und einzeln abschaltbare Funktionen

- Einstellungen → Laser → „Was das Programm mit dem Laser tun soll“ (`settings.laser`, im Backup): Messen-Knopf unten rechts, ins nächste Längenfeld springen, Meldung nach jeder Messung, Ton/Punkte bei jeder Messung, beim Verbinden auf Längenmessung stellen, Neigung messen. Alte Einstellungen bekommen die Standardwerte (alles an außer „Längenmessung beim Verbinden“ und „Neigung“).
- **Neigung (Versuch, standardmäßig aus):** Knöpfe „Länge / Neigung“ stellen den Laser um (C0 55 02 F1 01 EE bzw. C0 55 02 F1 08 AC, aus spongebyte/bosch für den GLM 50-27 C). Neigungspakete C0 55 10 21 (ein Wert) bzw. C0 55 10 58 (zwei Werte, float32 LE ab Byte 7 und 11) werden angezeigt; „Winkel übernehmen“ schreibt den gewählten Wert (Betrag) ins zuletzt benutzte Feld mit °-Einheit (Zinkenwinkel, Knickwinkel, Senkwinkel). Welcher der zwei Werte welche Achse ist, ist nicht dokumentiert – wählbar („erster/zweiter Wert“). Neigungsmeldungen landen höchstens einmal pro Sekunde im Protokoll.
- Noch nicht auf echter Hardware geprüft; Längenmessung bleibt unverändert.

## 0.79.0 – Eingaben gehen nicht mehr verloren

- **Ursache 1 – Projekt-Schritt „Verkleiden“:** schrieb die Bereichsmaße in Wand 1 der Unterkonstruktion; gab es noch keinen Stand, kam die Beispiel-Tür (1000 × 2100) mit. Jetzt (`battenDraftWithWall`): leer oder unberührtes Beispiel → eine Wand mit dem Bereichsnamen, **ohne** Beispiel-Tür; schon eigene Wände → bleiben unverändert, der Bereich kommt als weitere Wand („getrennt“) dazu, und nur einmal.
- **Ursache 2 – gespeicherte Unterkonstruktion ließ sich nicht öffnen:** im Projekt war „Öffnen“ ausgegraut (Modul fehlte in `SAVED_ROUTES`). Ergänzt, ebenso Profil biegen, Klemmen & Crimpen, Dübel-Berater. Ein Test prüft jetzt, dass jedes Modul mit „Im Projekt speichern“ wieder geöffnet werden kann.
- **„Im Projekt speichern“ jetzt auch** in Haustechnik (Rechner), Bau & Ausbau, Metall & Mechanik, Fräsen, Sägen, Profil biegen, Klemmen & Crimpen und Dübel-Berater.
- **Sicherung vor dem Überschreiben** (`replaceDraft`): Wird ein Arbeitsstand von außen ersetzt (Projekt-Schritt, gespeicherte Berechnung öffnen, Korpus → Plattenzuschnitt, Zurücksetzen), landet der bisherige zuerst in `wp.draftBackup.<modul>` (bis 5, im Backup enthalten). Unter jedem Speicherknopf: „Eingaben werden automatisch gesichert“ und ggf. „Früheren Stand wiederherstellen“ mit Zeit und Anlass; Wiederherstellen ist selbst wieder rückgängig zu machen. Eine offene Seite übernimmt einen ersetzten Stand sofort, statt ihn mit dem alten zu überschreiben.

## 0.80.0 – Festool-Akkus über Bluetooth

- Neues Modul **Festool-Akkus** (`/festool`, Holz & Werkstatt; Startseite → Verwalten): Ladestand der Festool-18-V-Bluetooth-Akkus (BP 18 … ASI, ERGO-I, TBX …), leere zuerst, mit Typ, Seriennummer, Signal und eigenem Namen (`wp.festoolNames`, im Backup). Weitere Festool-Geräte in der Nähe (z. B. ETSC 2, CSC SYS 50, CT-Sauger) werden mit Typ angezeigt, soweit sie ihn senden – ihre Messwerte sind nicht entschlüsselt (Rohdaten aufklappbar).
- Nur mithören, nichts senden: Das Windows-Programm startet für 60 s einen Bluetooth-Werbungs-Empfänger (PowerShell + Windows-Bluetooth-API `BluetoothLEAdvertisementWatcher`, `electron/festool.cjs`) und gibt nur Festool-Pakete weiter (Dienst 0xFE39, Hersteller 0x044F). Kein Koppeln, kein Konto.
- Datenformat und Typenliste nach tiehfood/ha-festool-connected (MIT-Lizenz), nicht von Festool dokumentiert. Auf echter Hardware noch nicht geprüft.
- Bewusst **nicht** gebaut: die Tischkreissäge aus dem Programm verstellen (Winkel/Höhe nach Schnittplan) – keine offene Schnittstelle, und ein fremdes Programm, das ein Sägeblatt bewegt, wäre ein Sicherheitsrisiko.

## 0.81.0 – Etagen, Grundriss-Zeichner, Projekte je Raum

- **Etagen** (`store/floors.ts`, `wp.floors`): Keller, Erdgeschoss, 1.–4. OG mit Nutzung (Vorschlag, frei änderbar: umbenennen nimmt die Räume mit, verschieben, hinzufügen, leere entfernen). Räume & Mängel zeigt die Räume nach Etagen gruppiert, mit Link zum Grundriss; beim Anlegen und im Raum wird die Etage gewählt. Neue Raumarten: Foyer / Eingang, Wohnung, Mietwohnung.
- **Grundriss-Zeichner** (`/grundriss`, `calc/sketch.ts`, `wp.sketches`): je Etage beliebig viele Räume als Vielecke – per Klick (Fang auf 15°-Winkel, volle Zentimeter, Ecken und Fluchten anderer Räume) oder Wand für Wand mit Länge (auch per Laser) und Knick (90°/45°/beliebig), Schlusswand automatisch. Ausgewählter Raum: Ecken ziehen, Wandtabelle (Länge ändern streckt den Raum in Wandrichtung, Innenwinkel je Ecke), Fläche, Umfang, Wandfläche, Prüfung auf kreuzende Wände, Rückgängig (30 Schritte), Kopie, Rechteck einfügen, Drucken. Räume lassen sich mit „Räume & Mängel“ verknüpfen oder dort anlegen.
- **Rechner-Stände je Projekt** (`PROJECT_SCOPED`, `wp.pdraft.<Projekt>.<Modul>`): Ist ein Projekt aktiv, hat jeder Rechner dort eigene Werte – keine fremden Werte aus anderen Räumen mehr. Ohne Projekt „frei rechnen“ mit dem allgemeinen Stand. Projektwechsel lädt sofort den passenden Stand; geschrieben wird nur unter dem Projekt, mit dem geladen wurde. Kopieren/Löschen eines Projekts nimmt seine Stände mit. Beim Umstieg werden die bisherigen Stände einmalig dem aktiven Projekt zugeordnet. Rechnerseiten zeigen oben „Werte gehören zu: Projekt · Raum (Etage)“ mit „Frei rechnen“.
- **Im Raum: „Was willst du hier machen?“** (`data/roomWorks.ts`): Arbeiten nach Gewerk (Boden, Wände, Decke, Türen & Fenster, Bad & Sanitär, Elektro, Heizung, Möbel, ganzer Raum) – jede startet ein eigenes Projekt in diesem Raum, vorbelegt mit Art, Unterart bzw. Anleitung; der gezeichnete Grundriss und die Raumhöhe werden übernommen und gleich in die Rechner des Projekts eingetragen. Der Raum zeigt Grundriss und die Projekte darin. Die Leiste „Direkt planen“ entfällt.

## 0.81.1 – Boden im Raum-Projekt nur mit Planer

- Boden & Terrasse: Gehört das aktive Projekt zu einem Raum mit Grundriss, zeigt die Seite nur den Grundriss-Planer (Belag und Muster wählt man dort) – die Reiter „Einzelraum: Parkett/Fliesen“ und „Holzterrasse“ entfallen dann. Ohne Projekt („frei rechnen“) bleiben sie.
- Festool-Akkus: Hinweis zur CSC SYS 50 präzisiert (motorische Verstellung, Positionen per Festool-App; Protokoll nicht offen).

## 0.82.0 – Alles in einem Ablauf: vom Laser bis zu den Kosten

- **Ablauf im Projekt** (`calc/projectFlow.ts`, `modules/ProjectFlow.tsx`): sechs Schritte mit Stand aus den vorhandenen Daten – Raum vermessen (Fläche aus dem Projekt-Grundriss) → Raum im Gebäude speichern (verknüpfter Raum, Etage, gezeichneter Grundriss) → Planen und rechnen (gespeicherte Berechnungen, Listen aus Rechnern) → Zuschnitt optimieren (Boden, Möbel, Zuschnitt, Unterkonstruktion, Trockenbau) → Einkaufsliste (Positionen, davon aus dem Lager) → Projektkosten. Jeder Schritt springt in das passende Modul (und setzt das Projekt aktiv); „als Nächstes“ markiert den ersten offenen Schritt; nicht nötige Schritte (z. B. Reparatur ohne Raum) sind ausgegraut.
- **Projektkosten (Plan)** im Reiter Kosten: Material laut Einkaufslisten des Projekts nach Lagerabzug (über den Gesamtzettel, gemerkte Preise) + geschätzte Arbeitszeit × Stundensatz (`Project.estHours`, `hourRate`; leer = erfasste Stunden bzw. Satz aus der Kalkulation). Die Nachkalkulation (Ist) bleibt darunter.
- **Laser-Aufmaß im Grundriss**: Häkchen „jede Laser-Messung fügt die Wand sofort an“ – Knick wählen, messen, nächste Wand; der Cursor bleibt im Längenfeld.
- **Grundriss geändert?** Der Ablauf merkt, wenn der Raum im Etagenplan inzwischen andere Maße hat, und übernimmt sie mit einem Klick ins Projekt und seine Rechner (der alte Stand wird gesichert).

## 0.83.0 – Eigener Ablauf je Projektart

- Der Ablauf im Projekt richtet sich jetzt nach dem, was man machen will (`flowTemplate`): Raum sanieren (vermessen → Raum speichern → planen je Arbeit → Zuschnitt nur bei Boden/Verkleidung/Trockenbau → Einkauf → ausführen → Kosten), Streichen (… Farbe → Material → ausbessern/vorbereiten → streichen), Wand verkleiden (Fläche → Latten in Standardlängen → Dübel → Material → montieren), Trockenbau, Möbel (planen → Lochreihe/Scharniere → Zuschnitt → Einkauf → Bohren → Zusammenbauen), Elektrogerät reparieren (sicher machen → Fehler eingrenzen → nachschlagen → Klemmen → Teile → reparieren → prüfen), Reparatur nach Anleitung (Anleitung → Material → Schritt für Schritt), Elektroarbeiten (freischalten → ggf. Leitung berechnen → Anleitung → Klemmen → Material → anschließen → prüfen), Heizung & Wasser, Außenbereich, freie Projekte. Jeder endet mit den Projektkosten; Schritte, die nicht passen (z. B. Raum vermessen bei einer Heizungsreparatur), gibt es dort gar nicht.
- Stand je Schritt aus Daten (Grundriss, gespeicherte Berechnungen, Einkaufslisten, Kosten) oder aus den abgehakten Aufgaben des geführten Ablaufs („2 von 5 erledigt“); Schritte ohne eigenes Modul springen zu den Aufgaben.

## 0.84.0 – Raum sanieren: erst wählen, was saniert wird

- Konfigurator „Raum sanieren“: Die Auswahl „Was willst du sanieren?“ kommt direkt nach der Projektart. Flächen (Boden, Wände, Decke, Tapete, **Wandfliesen**, Sockel, Verkleidung, abgehängte Decke, Trennwand) und **Ausstattung** ohne Vermessen (Türen, Fenster, Silikonfugen, Steckdosen/Schalter/Leuchten, Heizkörper – je mit Anleitung bzw. Klemmen und Elektroprüfung). Bereich, Skizze und Maße folgen nur, wenn eine Flächenarbeit dabei ist (`worksNeedArea`); sonst hat das Projekt keinen Raum-Grundriss.
- Ablauf: jede gewählte Arbeit ist ein eigener Schritt (z. B. Boden planen, Wandfarbe berechnen, Steckdosen …), Stand aus Rechner/Einkaufsliste oder der abgehakten Aufgabe; Vermessen und Raum speichern nur bei Flächenarbeiten, Zuschnitt nur bei Boden, Verkleidung, Decke abhängen, Trennwand.

## 0.85.0 – Raum sanieren zweistufig, Raum geführt vermessen

- **Zweistufige Auswahl** (`ROOM_AREAS`): erst die Bereiche antippen (Boden, Wände, Decke, Türen & Fenster, Bad & Fugen, Elektro, Heizung), darunter fragt die App je Bereich nach, was dort gemacht wird (z. B. Wände: streichen, tapezieren, Wandfliesen, verkleiden, Löcher und Risse spachteln, Trennwand). Bereiche mit nur einer Arbeit wählen sie direkt. Weiter geht es erst, wenn jeder gewählte Bereich mindestens eine Arbeit hat; unten steht, was gewählt ist und ob vermessen wird. Neue Arbeit „Löcher und Risse spachteln“ (Anleitung).
- **Raum genau vermessen – Schritt für Schritt** (`GuidedSurvey`, `surveySteps`, `autoFlips` in `calc/roomSurvey.ts`): Form wählen (viereckig, eine Ecke abgeschrägt, L-Form, mit Nische oder beliebig viele Ecken) – dann fragt die App Maß für Maß („Miss jetzt: Wand von A nach B“), die Strecke leuchtet in der Beispielskizze, schon gemessene Wände stehen dran. Reihenfolge: Wände rundherum, Diagonalen von A, beim Viereck die Kontrolle B–D (überspringbar), Raumhöhe. Mit verbundenem Laser springt es nach jeder Messung von selbst weiter. Einspringende Ecken (L-Form, Nische) werden automatisch richtig gelegt; passen die Maße nicht zusammen, kann man jedes einzeln ändern. Im Projekt-Assistenten (Raum skizzieren) und im Grundriss-Zeichner (legt den Raum auf der Etage an).

## 0.86.0 – Geführt messen auch für Wand, Tür, Fenster und Nische

- Baustein `GuidedMeasure` (`calc/guidedMeasure.ts`): Maß für Maß mit Ansicht von vorn, die zu messende Strecke leuchtet, mit Laser springt es weiter. Handwerksregel: an mehreren Stellen messen.
  - **Wandfläche** (Unterkonstruktion): Breite unten/Mitte/oben, Höhe links/Mitte/rechts – das größte Maß wird übernommen, Abweichungen über 1 cm werden gemeldet (Latten unterfüttern).
  - **Tür / Fenster** (Unterkonstruktion): Breite, Höhe, Abstand von links, beim Fenster Brüstungshöhe – kommt als Öffnung dazu.
  - **Nische** (Möbelbau): Breite und Höhe je dreimal, Tiefe zweimal – das kleinste Maß wird übernommen; die Luft zum Einbauen zieht man selbst ab.

## 0.87.0 – „Genau vermessen“ ist immer geführt

- Projekt-Assistent, Raum skizzieren: „Genau: Wand für Wand“ startet sofort das geführte Aufmaß (Form wählen, dann A→B, B→C …, Diagonalen, Kontrolle, Höhe) – kein Extra-Knopf mehr. Danach erscheint die Aufmaß-Tabelle zum Korrigieren einzelner Maße, plus „Noch einmal Schritt für Schritt messen“.
- Grundriss-Zeichner: Karte „Raum hinzufügen“ mit drei Wegen – **Genau vermessen** (Standard, geführt, danach gleich bereit für den nächsten Raum), **Wand + Winkel** (für bekannte Winkel, mit Laser-Aufmaß) und **Rechteck**.

## 0.88.0 – Projektarten ohne Doppelungen, Elektro-Konfigurator

- **Projektarten aufgeräumt** (Konfigurator wie beim Auto – wenige Grundarten, darunter abhaken): Raum renovieren · Verkleiden & Unterkonstruktion (innen an einer Wand oder außen an der Hauswand, außen mit Schritt „Außenwand prüfen“) · Möbel & Einbauten · Etwas reparieren · Haustechnik (Heizung, Wasser, neue Stromleitung, Gerät fest anschließen) · Außenbereich · Etwas anderes. „Wand/Decke streichen“, „Trockenbau“ und „Elektroarbeiten“ waren Doppelungen – sie sind in „Raum renovieren“ (bzw. Haustechnik) aufgegangen; alte Projekte dieser Arten bleiben unverändert gültig. Die Wandverkleidung gibt es nur noch als eigene Art (nicht zusätzlich im Raum).
- **Raum renovieren**: Wände = streichen, tapezieren, Wandfliesen, spachteln, Vorsatzschale, Trennwand; Decke = streichen, **tapezieren**, abhängen; dazu Boden, Türen & Fenster, Bad & Fugen, Elektro, Heizung. Die Raum-Arbeitsliste („Was willst du hier machen?“) führt entsprechend in die neuen Arten.
- **Elektro-Konfigurator** (`calc/elektroConfig.ts`, Schritt „Elektro zusammenstellen“): Anzahl je Steckdose (einfach, Doppel-, Dreifach-, Schalter + Steckdose), Lichtschalter, Wechselschaltung, zusätzliche Schaltstelle (Kreuzschalter), Serienschalter, Leuchtenanschluss; Preisklasse günstig / Mittelklasse / hochwertig mit Beispiel-Serien (keine Preise – im Handel vergleichen); Farbe; neue Unterputzdosen ja/nein. Daraus die Stückliste (Einsätze, Abdeckrahmen nach Fachzahl, Dosen, Klemmen) – sie landet beim Anlegen auf dem Einkaufszettel des Projekts. Prüfungen: nichts gewählt, Kreuzschalter ohne Wechselschaltung; Hinweise zu Durchschleifen bei Mehrfachsteckdosen, Adern bei Wechsel-/Serienschaltung, gleiche Serie und Farbe, nur Elektrofachkraft.

## 0.89.0 – Neues Projekt nach Gewerk, Möbel mit automatischem Zuschnitt

- **Einstieg nach Gewerk** (`TRADES`): Raum & Ausbau (Raum renovieren, Wand verkleiden, Hauswand verkleiden) · Holz (Möbelstück, Regal, Schubkasten, Platten zuschneiden, Leisten ablängen, Holzverbindung, Holz reparieren) · Metall (Profil biegen, Profile ablängen, Gewinde und Schrauben) · Sanitär (Armatur/WC/Siphon/Fugen nach Anleitung, Wasserleitung) · Heizung (Heizkörper und Thermostat, Heizung berechnen) · Elektro (Steckdosen/Schalter/Leuchten mit Konfigurator, neue Stromleitung, Gerät fest anschließen, Elektrogerät reparieren) · Außenbereich · Sonstiges. Erst das Gewerk, darunter was genau; schon festgelegte Fragen (Unterart, Arbeiten) entfallen, bei Reparaturen nach Anleitung zeigt die Liste nur die Anleitungen des Gewerks.
- Neue Projektarten **Zuschneiden** (Platten/Leisten) und **Metallarbeiten** (Profil biegen, ablängen, Gewinde) mit eigenen Abläufen.
- **Möbelstück/Regal**: Maße (Breite, Höhe, Tiefe, Plattenstärke, Fachböden, Türen) schon im Assistenten – beim Anlegen entstehen Korpus und Teileliste im Plattenzuschnitt. Der Zuschnitt ist an das Möbel gekoppelt (`moebelbau-zuschnitt-sync`, je Projekt) und rechnet jede Änderung im Möbelbau automatisch mit; im Möbelbau steht das mit Link und „Kopplung lösen“. „Korpusteile an Zuschnitt übergeben“ koppelt ebenfalls.

## 0.90.0 – 3D auch für Grundrisse und Böden

- Baustein `Plan3D` (eigene Projektion wie die übrigen 3D-Skizzen): Böden, Wände in Raumhöhe, vorn liegende Wände niedrig und durchscheinend (Puppenhaus), drehen per Ziehen oder Knopf; mehrere Räume (Etage) wie im Architektenmodell auf Brüstungshöhe geschnitten. `planShape` nimmt auch zusammengesetzte Grundrisse mit Aussparungen aus dem Bodenplaner.
- Eingesetzt im **Grundriss-Zeichner** (Knopf „3D“: ganze Etage mit Raumnamen), im **Bodenplaner** („In 3D ansehen“: verlegter Belag – Fliesen, Parkett, Dielen, Platten – im Raum, Zuschnitte dunkler), im **Projekt-Assistenten** beim Raum skizzieren („Raum in 3D ansehen“), im **geführten Aufmaß** (Ergebnis in 2D und 3D) und auf der **Raumseite** (gezeichneter Raum).
- Bereits vorhanden: Profil biegen, Möbel/Korpus, Schubkasten, Terrasse, Trockenbau-Wand und -Decke, Unterkonstruktion, Zuschnitt (Platte/Leisten), Bohren, Holzverbindungen, Dübel und Hebel, Bau-Rechner.

## 0.91.0 – Unterkonstruktion individuell: Material, Befestigung, jede Latte

- **Material** (`BATTEN_MATERIALS`): Holz (Latten 24 × 48, 30 × 50, 40 × 60), Aluminium (Maß vom Systemhersteller), Metall/CD-Profil 60 × 27, WPC/Kunststoff (Maß vom Hersteller) – mit Hinweis zur Befestigung an der Wand und der Paneele darauf; Lieferlängen je Material als veränderbare Beispielwerte; Einkaufsliste heißt je Material („CD-Profil …“, „Alu-Profil …“); 3D in Materialfarbe.
- **Befestigung**: Befestigungen je Latte automatisch nach Abstand oder als feste Anzahl mit Plus/Minus (`fixCount`, gleichmäßig zwischen den Randabständen); Schraubendurchmesser wählbar, Schraubenlänge automatisch (Lattendicke + Verankerungstiefe) oder eigene Länge – beides im Einkauf („Holzschrauben 6 × 70 mm“).
- **Je Wand**: eigener Lattenabstand nur für diese Wand; „Latten einzeln setzen“ übernimmt die aktuellen Lagen als Liste (Höhe bzw. Abstand vom Rand) – einzeln ändern, entfernen, „Latte in die größte Lücke“, zurück auf automatisch. Randlatten und Latten an Öffnungen bleiben immer (`manualPositions`).

## 0.92.0 – Frei einstellen überall, Gewicht und Befestigungs-Prüfung

- **Gewicht je m²** (`calc/surfaceWeight.ts`): Verkleidungen (Fichte, Lärche, MDF, Span, OSB, Multiplex, Gipskarton, Fliese, WPC, Alu; Hohlprofile nur per Herstellerangabe) mit Rohdichte-Spannen als Richtwerte → Flächengewicht aus der Dicke. In der Unterkonstruktion: Gesamtgewicht (Verkleidung + Latten), Last je Befestigung und – wenn der Nutzer die zulässige Last je Befestigung aus dem Dübel-Datenblatt einträgt – Ampel „reicht / knapp (ab 80 %) / zu wenig“ mit der nötigen Mindestanzahl. Ohne Datenblattwert nur die Last je Punkt, keine Tragfähigkeitsaussage.
- **Gemeinsamer Baustein „einzeln setzen“** (`calc/positions.ts`, `ui/PositionList.tsx`): automatische Lagen übernehmen, einzeln ändern, löschen, „in die größte Lücke“, zurück auf automatisch; `SizeList` für Teilmaße (leeres Feld teilt sich den Rest).
- Eingesetzt in: **Trockenbau** (Ständerabstand je Wand, Ständer einzeln; Warnung über dem gemeinsamen Höchstabstand), **Terrasse** (Balken einzeln; Warnung bei zu großem Abstand/Überstand; Plan und 3D zeichnen die echten Lagen), **Korpus** (Fachböden einzeln mit lichten Fachhöhen, ungleiche Türbreiten; Zuschnittliste je Breite), **Scharniere** (Bohrlagen einzeln), **Schubkasten** (abgestufte Blendenhöhen).
- Noch offen aus der Durchsicht: Türlage in der Trockenbauwand, ungleiche Schwalbenschwanz-Teilung, Fugenbild der Terrassendielen.

## 0.93.0 – Updates ohne Zugriffsschlüssel (öffentliches Update-Repository)

- Ursache der Update-Fehler: Das Quell-Repository ist privat, ohne (gültigen) Zugriffsschlüssel antwortet GitHub mit „nicht gefunden“.
- Neu: Der automatische Bau legt die fertigen Programmdateien (`werkstatt/`, je Version ein Release mit Exe und Prüfsumme) in das öffentliche Repository `jiuh9uio/workshop-pro-updates` – ohne Quellcode. Braucht einmalig das Secret `UPDATES_TOKEN` im Quell-Repository.
- App: Standard-Quelle und Programmhüllen-Update zeigen dorthin; die alte Adresse wird beim Laden automatisch umgestellt; für die öffentliche Quelle wird nie ein Schlüssel gesendet (ein abgelaufener würde stören), das Schlüsselfeld erscheint nur noch bei eigener GitHub-Quelle.
- Kleine Updates wie bisher: nur geänderte Dateien, jede per SHA-256 geprüft; die Exe nur, wenn sich die Programmhülle ändert.

## 0.94.0 – Elektro als eigenes Modul, Schnelltest i. O. / n. i. O.

- Neues Modul **Elektro** (`/elektro`): Schnelltest, Elektro-Rechner, Leitungsdimensionierung, Klemmen & Crimpen an einem Ort; Verweise auf Messprotokoll und Fehlersuche. Die Haustechnik behält Sanitär, Heizung, Lüftung, Drehmoment, Energie. Alte Links (`/haustechnik?reiter=leitung|verbinden`, `?rechner=<Elektro-Rechner>`) und gespeicherte Elektro-Berechnungen werden automatisch ins neue Modul mitgenommen; Leitungs- und Klemmen-Stände bleiben (eigene Speicher).
- **Schnelltest** (`calc/ioCheck.ts`, `ElektroTest.tsx`): Messwerte eintippen, je Zeile und gesamt „i. O. / n. i. O. / offen“ mit Grenzwert und Quelle.
  - Installation: Schutzleiter (Praxis-Richtwert ≤ 1 Ω, als solcher gekennzeichnet), Isolationswiderstand (≥ 1 MΩ, SELV/PELV ≥ 0,5 MΩ), Schleifenimpedanz (Faktor · U0 / (k · In)), Netzspannung 230 V ± 10 %, Spannungsfall (einstellbar, Vorgabe 3 %), RCD-Zeit ≤ 300 ms, RCD-Strom 50–100 %, Berührungsspannung ≤ 50 V, Erdungswiderstand TT ≤ 50 V / I_Δn.
  - Gerät: Schutzklasse I/II/III, Sichtprüfung, Schutzleiterwiderstand nach Leitungslänge (0,3 Ω bis 5 m, + 0,1 Ω je 7,5 m, höchstens 1 Ω), Isolationswiderstand (1 / 0,3 mit Heizelementen / 2 / 0,25 MΩ), Schutzleiterstrom ≤ 3,5 mA (Heizgeräte über 3,5 kW: 1 mA je kW, höchstens 10 mA), Berührungsstrom ≤ 0,5 mA, Funktionsprüfung.
- Die Grenzwerte sind verbreitete Werte der Prüfpraxis (DIN VDE 0100-600, DIN EN 50678/50699) und **nicht am Normtext geprüft**; die Seite sagt das und beurteilt weder Anlage noch Gerät.

## 0.95.0 – Messprotokoll mit geführter Prüfung je Stromkreis

- Für Prüfer ohne Installationstester mit automatischer Auswertung: Knopf **„Geführt“** je Stromkreis (`guideSteps`, `circuitVerdict` in `calc/inspection.ts`). Sechs Schritte in Prüfreihenfolge – spannungsfrei: Schutzleiter, Isolationswiderstand; unter Spannung: Spannung/Polarität, Schleifenimpedanz (+ Spannungsfall), RCD (Prüftaste, Zeit, Strom, Berührungsspannung; im TT-System Erdungswiderstand), Funktion – jeweils mit kurzer Messanleitung, berechnetem Grenzwert und sofortigem i. O. / n. i. O.
- Dieselbe Grenzwert-Logik wie im Schnelltest (`checkInstall`), mit den im Protokoll eingestellten Grenzwerten. Neue Felder je Stromkreis (Spannung, Spannungsfall, Berührungsspannung, Erdungswiderstand, Polarität, Prüftaste, Funktion); ältere Protokolle bleiben gültig.
- Gesamtergebnis je Stromkreis (i. O. erst, wenn alle Pflichtschritte vorliegen), im Ausdruck als Spalte „Ergebnis“ plus Zeile mit den weiteren Prüfschritten; Vorschlag für die Gesamtbeurteilung zum Übernehmen – das Urteil bleibt beim Prüfer.

## 0.96.0 – Vereinfachtes Prüfprotokoll: nur Multimeter + zweipoliger Spannungsprüfer

- Dritter Reiter im Elektro-Schnelltest (`checkSimple`, `ElektroSimple.tsx`): geführt in sieben Schritten mit Angabe des Geräts je Schritt – Spannungsfreiheit, Schutzleiter-Durchgang (Multimeter, nur orientierend, Richtwert ≤ 1 Ω), Spannungen L–N / L–PE (207–253 V) und N–PE, Polarität, optional Drehstrom (360–440 V, Rechtsdrehfeld), RCD (Prüftaste, Auslösung über Lasttaste des Spannungsprüfers), Spannungsfall aus zwei Spannungsmessungen ohne/mit Last, Funktion.
- Kopfdaten (Objekt, Stromkreis, Datum, Prüfer, Geräte), Ergebnis-Tabelle und Unterschriftszeile zum Drucken.
- Ehrlich über die Grenzen: Liste „Mit diesen Geräten nicht geprüft“ (Isolationswiderstand, Schleifenimpedanz, RCD-Zeit/-Strom, normgerechte Schutzleitermessung, Erdungswiderstand) steht auf der Seite und im Ausdruck; das Protokoll ersetzt keine Prüfung nach DIN VDE 0100-600.

## 0.97.0 – Geführte Messung als Assistent, Fahrzeug-Diagnose (OBD2)

- **Mess-Assistent** (`ui/MeasureWizard.tsx`, `ui/MeasureArt.tsx`): „Messung starten“ → „Messung 1 von 6“ mit Fortschritt, Gerät, Anleitung, Skizze des Messpunkts (Verteiler, Steckdose, Messgerät mit beiden Messleitungen, Kennzeichnung spannungsfrei / unter Spannung), Eingabe, Prüfwert und Ergebnis; Zurück / Nächste Messung / Übersicht, Fortsetzen beim ersten offenen Schritt. Eingesetzt im Messprotokoll je Stromkreis und im vereinfachten Protokoll (Multimeter + Spannungsprüfer).
- **Fahrzeug-Diagnose** (`/fahrzeug`, `calc/obd.ts`, `calc/obdCodes.ts`, `ui/obdLink.ts`, `ObdPage.tsx`): ELM327-Adapter am USB-Anschluss über Web Serial (Geschwindigkeit 38400 / 115200 / 9600 wird ausprobiert). Fahrgestellnummer und Marke (WMI), Motorkontrollleuchte, Bordspannung, Fehlerspeicher (gespeichert / anstehend / dauerhaft) mit Bedeutung und erstem Prüfschritt, Prüfbereitschaft, Live-Werte (nur vom Fahrzeug unterstützte), Löschen mit Warnung, Code nachschlagen ohne Adapter, Druck.
- Datenbank: über 120 verbreitete **genormte** Codes (SAE J2012). Herstellerspezifische Codes werden als solche erkannt und per Websuche mit Marke nachgeschlagen – keine erfundenen Bedeutungen. Nur der genormte Motor-/Abgasteil; ABS, Airbag, Service-Rückstellung, Codierung nicht.
- Windows-Programm: Auswahl des seriellen Anschlusses (`select-serial-port`: gewählter → einziger → bekannter USB-Seriell-Wandler; sonst Liste in der App).
- Startseite: neue Aufgabe „Elektro & Fahrzeug“.
- Getestet gegen einen nachgebauten Adapter; am echten Fahrzeug noch nicht.

## 0.98.0 – Menü nach Gewerken sortiert

- Abschnitte neu: **Haus & Renovierung** (Räume & Mängel, Grundriss, Rundgang, Hausmeister-Plan, Anleitungen, Fehlersuche) · **Holz** (Zuschnitt, Sägen, Bohren, Fräsen, Holzverbindungen, Möbelbau, Werkstückprogramme) · **Boden, Wand & Decke** (Boden & Terrasse, Trockenbau, Unterkonstruktion, Bau & Ausbau) · **Elektro** (Elektro, Elektroprüfung, Internet & Hausnetz) · **Sanitär & Heizung** (Haustechnik, Zählerstände) · **Metall & Fahrzeug** (Metall & Mechanik, Profil biegen, Gewinde & Schrauben, Fahrzeug-Diagnose) · **Geräte, Lager & Betrieb** (Meine Geräte, Festool-Akkus, Inventar, Ausleihe, Lager, Einkauf, Kalkulation, Projekte) · Wissen · System.
- Reihenfolge innerhalb der Abschnitte fest (`MODULE_ORDER`). Adressen, gespeicherte Daten und Favoriten bleiben unverändert; nur die Einordnung im Menü, in der Brotkrumenzeile und auf der Startseite ändert sich.

## 0.99.0 – Neuer Name: FacilityOS

- Sichtbarer Name überall „FacilityOS“ (Fenstertitel, Menü, Einstellungen, Update-Skript, Programmdatei `FacilityOS-x.y.z.exe`, Release-Titel).
- Unverändert bleiben bewusst: der Datenordner (`%APPDATA%\Workshop Pro`, per `app.setPath('userData', …)` festgelegt – sonst wären alle Daten nach der Umbenennung weg), die Speicherschlüssel (`wp.*`), die Dateiformate (`workshop-pro-…`), Ordner- und Repository-Namen. Das Programm-Update erkennt beide Dateinamen.

## 0.100.0 – Fahrzeug-Diagnose ausgebaut (Gesundheits-Check, Abgas, Gebrauchtwagen, Garage)

Orientiert am Funktionsumfang verbreiteter OBD-Apps, soweit er über die **genormten** Dienste erreichbar ist (`calc/obdReport.ts`, `store/garage.ts`):
- **Gesundheits-Check**: ein Knopf verbindet und liest alles – Ampel-Ergebnis mit Befunden (Motorkontrollleuchte, gespeicherte / anstehende Fehler, Bordspannung, Prüfbereitschaft, Strecke mit Leuchte, Anzahl antwortender Steuergeräte), Steuergerätename und Kalibrierkennung (Dienst 09), druckbar.
- **Fehlerspeicher** mit **Umgebungsdaten zum Fehlerzeitpunkt** (Dienst 02).
- **Live-Daten**: Werte wählbar, Verlaufskurve je Wert, Messreihe als CSV.
- **Abgas-Check** vor der HU: bereit / nicht bereit mit Gründen und Prüfbereitschaft.
- **Gebrauchtwagen-Check**: Fehlerspeicher kürzlich gelöscht? (Strecke, Warmläufe, Laufzeit seit dem Löschen), anstehende Fehler, Kilometerstand im Steuergerät (Kennung A6, nur neuere Fahrzeuge) gegen Tachostand.
- **Garage**: Fahrzeuge (über die Fahrgestellnummer wiedererkannt) mit Berichtshistorie.
- Nicht möglich und so benannt: alle Steuergeräte (ABS, Airbag, Komfort), Codieren, Service-Rückstellung, Batterie anlernen, DPF-Regeneration, Kilometerabgleich über alle Steuergeräte – das sind herstellereigene Protokolle, keine genormten. Schwellen der Checks sind Faustwerte und als Hinweise formuliert.

## 0.101.0 – Codierung sichern (VW-Konzern), nur lesen

- Neuer Reiter „Codierung sichern“ in der Fahrzeug-Diagnose (`calc/vagCoding.ts`): sucht die UDS-Steuergeräte (Anfrage-IDs 0x700–0x795 mit Antwort = Anfrage + 0x6A, dazu Motor 0x7E0/0x7E8 und 0x7E1/0x7E9), liest Bezeichnung (F197), Teilenummer (F187), Software (F189), Hardware (F191) und die lange Codierung (0x0600) und legt die Sicherung in der Garage ab; Vergleich mit der vorigen Sicherung, Export als Datei, Druck.
- **Es wird nichts geschrieben**: kein Dienst 0x2E, kein Sitzungswechsel (0x10), keine Freischaltung (0x27) – durch einen Test abgesichert. Nach der Abfrage stellt die App den Adapter wieder auf normales OBD2.
- Risikohinweis auf der Seite und Bestätigung vor dem Start; nur bei 11-Bit-CAN und Marke des VW-Konzerns (oder ausdrücklich bestätigt).
- Quellenlage: Adressregel, Kennung 0x0600 und die ELM327-Befehlsfolge (ATSH/ATCRA/ATFCSH/ATFCSD/ATFCSM) stammen aus den offenen Projekten ecu-werkbank und OBD-Reader; Lesen über ELM327 ist dort am Golf 6 geprüft, Schreiben nicht. Eine vollständige Tabelle der Steuergeräte-Adressen war dort nicht belegt – darum wird abgesucht und der Name vom Steuergerät selbst gelesen. Schreiben braucht bei vielen Steuergeräten Werkstattcode und Freischaltung (nicht offen dokumentiert) und ist deshalb nicht eingebaut.
- Am echten Fahrzeug noch nicht erprobt.

## 0.102.0 – Codierung ändern (VW-Konzern, experimentell) mit Vorab-Tests

- Je Steuergerät „Ändern (experimentell) …“ (`ui/vagWrite.ts`, `VagWritePanel.tsx`). Freigabe erst nach drei Bestätigungen und fünf bestandenen **Vorab-Tests an genau diesem Steuergerät**: Codierung zweimal gleich gelesen und identisch mit der Sicherung · Bordspannung ≥ 12,0 V · Motor aus · erweiterte Sitzung (0x10 0x03) öffnet · Probe: die **unveränderte** Codierung zurückschreiben (0x2E 0x0600) und rücklesen. Scheitert ein Test, bleibt das Ändern gesperrt.
- Schreiben: nur gleiche Länge, Anzeige der geänderten Bytes, Bestätigungswort, danach Rücklesen; Ergebnis „bestätigt / abgelehnt / unverändert / unklar“; „Sicherung zurückschreiben“. Vor dem Schreiben wird geprüft, dass das Fahrzeug noch zur Sicherung passt.
- Lange Codierungen werden nach ISO 15765-2 von Hand in CAN-Rahmen zerlegt (ELM327 kann das nicht selbst), mit Beachtung von Flusskontrolle, Blockgröße und Mindestabstand.
- Grenzen, auf der Seite genannt: kein Werkstattcode, keine Freischaltung (Security Access) – Steuergeräte, die das verlangen, lehnen schon die Probe ab; keine Bedeutung der Bits, keine fertigen Schalter. Über ELM327 an keinem echten Fahrzeug erprobt; getestet gegen ein nachgebautes Steuergerät (auch gesperrt, mit Blockgröße, mit verfälschtem Rücklesen).

## 0.103.0 – Elektro: Bauteile prüfen (i. O. / n. i. O.)

- Neuer Reiter „Bauteile prüfen“ im Elektro-Modul (`calc/partCheck.ts`, `ElektroParts.tsx`): 16 typische Bauteile in fünf Gruppen – Sicherung, Schalter/Taster, Relais/Schütz, Thermostat/Thermosicherung · Heizelement, Glühlampe · Kondensator, Einphasen-Motor, Drehstrommotor, Magnetventil/Spule · NTC, Pt100/Pt1000, Diode, Transformator · Leitung/Netzkabel, Batterie/Akku.
- Je Bauteil: Messanleitung, Felder für Typenschild/Datenblatt und Messwerte (Zahl oder Durchgang ja/nein), Ergebnis je Zeile mit Sollbereich, Quelle und **Hinweis auf die Ursache** (z. B. „Windungsschluss“, „Kontakt klebt“, „Kapazität verloren“).
- Sollwerte gerechnet, wo es die Physik hergibt: Heizelement R = U² / P · Leitung R = L / (56 · A) · NTC nach B-Wert · Pt100/Pt1000 nach IEC 60751 · Gleichstromspule R = U² / P. Sonst Datenblattwert des Nutzers. Toleranzen und Schwellen (z. B. Heizelement ± 10 %, Motor-Symmetrie 5 %, Diodenspannungen, Batteriespannungen) sind einstellbare bzw. benannte Richtwerte der Praxis.

## 0.104.0 – Bauteile prüfen: Lüftermotor, Druckschalter, Zündtrafo, Magnetron

- **Lüftermotor**: Leichtgängigkeit, Wicklung (Datenblattwert ± 15 % oder „messbar“), Körperschluss, optional Spannung am Motor (grenzt ein, ob der Fehler davor liegt).
- **Druckschalter / Niveauschalter**: Öffner und Schließer ohne und mit Druck, Umschalten und Dichtheit (Hinweis auf Schlauch und Luftfalle).
- **Zündtrafo** (Öl-/Gasbrenner): Primär- und Sekundärwicklung, optional Sekundärwiderstand gegen Datenblatt (kΩ, ± 20 %), Primär gegen Gehäuse, Sichtprüfung; Hinweis, dass die Sekundärseite oft am Gehäuse liegt und elektronische Zündgeräte so nicht prüfbar sind.
- **Magnetron**: Heizfaden durchgängig und unter 1 Ω (Richtwert), kein Schluss zum Gehäuse, Sichtprüfung; Hinweis auf Hochspannungsdiode, -kondensator, -sicherung, Türschalter.
- Zündtrafo und Magnetron mit rot hervorgehobenem Hinweis auf Lebensgefahr (Hochspannung, geladener Kondensator) – nur für Fachkräfte.

## 0.105.0 – Bauteile prüfen nach Gerät: Kombidämpfer, Kochfeld, Induktion

- **Geräte-Ansicht** (`DEVICES` in `calc/partCheck.ts`): je Gerät die Liste aller elektrischen Bauteile mit ihrer Rolle, dem typischen Fehlerbild und der passenden Prüfung; die Liste zeigt je Bauteil i. O. / n. i. O. / offen. Enthalten: Kombidämpfer (23 Prüfungen), Kochfeld/Herd, Induktionskochfeld. Typischer Aufbau, keine herstellerspezifischen Sollwerte; nicht messbare Teile (Steuerplatine, Umrichter, Generator) sind benannt.
- **Zwölf neue Prüfungen**, damit jedes Bauteil abgedeckt ist: Netzanschluss Drehstrom (360–440 V / 207–253 V, fehlende Phase) · Stromaufnahme je Phase mit Sollstrom I = P / (√3 · U) · Drehstrom-Heizung mit Soll je Heizkreis (Stern R = U² / P, Dreieck R = 3 · U² / P) · Halbleiterrelais (durchlegiert; Relais oder Steuerung?) · Thermoelement Typ K/J mit Thermospannung nach der Grundwertreihe IEC 60584 (Spitze minus Messstelle) · Pumpe · Niveauelektrode · Netzteil der Steuerung · Induktionsspule · IGBT/Gleichrichter-Kurzschlussprüfung · Potentiometer · Energieregler.
- Messungen unter Spannung (Netzanschluss, Netzteil) sind als solche markiert und Fachkräften vorbehalten.

## 0.106.0 – Elektro: serielle Schnittstelle (RS-232) mitlesen

- Neuer Reiter „Schnittstelle (RS-232)“ (`ui/serialMonitor.ts`, `SerialMonitor.tsx`), z. B. für den COM-Anschluss eines Dell Rugged: Geschwindigkeit, Datenbits, Parität, Stoppbits, Flusskontrolle, DTR/RTS; Mitschnitt mit Zeitstempel als Text oder Hex, Anhalten, Leeren, Speichern als Textdatei.
- **Geschwindigkeit suchen**: hört bei den üblichen Geschwindigkeiten kurz mit und nimmt die mit dem höchsten Anteil lesbarer Zeichen (nur wenn das Gerät von selbst sendet); unterscheidet „keine Daten“ von „Daten, aber kein Klartext“ (Binärprotokoll).
- **Senden** nur nach ausdrücklicher Freigabe: Text mit Zeilenende oder Hex-Bytes.
- Windows-Programm: Anschlussliste in der App (`serial-want '?'` listet nur auf); Hinweise zu Kabel (Nullmodem / 1:1) und Warnung vor RS-485 und Logikpegeln.
- Die Bedeutung der Daten bleibt gerätespezifisch – die Seite zeigt nur, was über die Leitung geht. An echter Hardware noch nicht erprobt.

## 0.107.0 – Internet & Hausnetz: aufräumen und unbefugte Geräte sperren

- **Sperren / Freigeben** je Gerät über die FRITZ!Box (`fritzBlock` in `electron/net-core.cjs`): AVM-Dienst X_AVM-DE_HostFilter, Aktionen `DisallowWANAccessByIP` (NewIPv4Address, NewDisallow) und `GetWANAccessByIP` laut AVMs x_hostfilterSCPD; Steueradresse und Diensttyp werden aus der `tr64desc.xml` der Box gelesen. Nie der eigene Rechner, nie der Router, nur Adressen aus dem Hausnetz. Rückfrage vor dem Sperren mit Erklärung der Grenzen.
- Geräteliste: Filter „Alle / Noch nicht benannt / Gesperrt / Gastnetz“, Sperrstatus je Gerät, Begründung der automatischen Einordnung unter der Art.
- Anleitung „Unbefugte dauerhaft aussperren“ (WLAN-Kennwort ändern, Gastnetz, nur bekannte Geräte zulassen, WPS aus).
- Bewusst nicht enthalten: Mitlesen von Datenverkehr und Angriffstechniken zum „Rauswerfen“ (Deauthentifizierung, ARP-Umleitung) – gesperrt wird ausschließlich an der eigenen FRITZ!Box. Hersteller-Erkennung aus der MAC-Adresse ist nicht hinterlegt (keine belegte Liste).
- Nach AVMs Beschreibung umgesetzt und gegen eine nachgebaute Box getestet; an einer echten FRITZ!Box noch nicht erprobt.

## 0.108.0 – Modul „Messen“, Drucken auf jeder Seite

- **Messen** (`/messen`, `calc/measure.ts`, `MeasurePage.tsx`, `store/measurements.ts`): Wand, Boden oder Raum aufmessen – von Hand, geführt (drei Messstellen je Maß, auch mit Laser) oder als genaue Form Wand für Wand. Türen und Fenster, Diagonalen-Kontrolle der Rechtwinkligkeit, Kennzahlen (Flächen, Umfang, Wand- und Deckenfläche), maßstäbliche Skizze, Speichern als Aufmaß.
- **Werte übertragen in …**: nur passende Rechner – Wand → Unterkonstruktion, Trockenbau-Wand, Farbe, Wandfliesen, Tapete · Boden → Bodenplaner, Terrasse, Trockenbau-Decke, Bodenbeschichtung, Sockel · Raum → alles vom Boden plus Wände/Decke streichen und tapezieren. Eine Wand lässt sich nicht in einen Boden-Rechner übertragen (auch in der Logik gesperrt). Der bisherige Stand des Zielrechners wird gesichert (`replaceDraft`); die Übergabe nutzt `draftsFor` des Projekt-Assistenten.
- **Drucken**: Jede Modulseite hat im Kopf einen Knopf „Seite drucken“ – damit sind alle Pläne druckbar, auch dort, wo es bisher keinen eigenen Knopf gab (Unterkonstruktion, Korpus, Holzverbindungen, Profil biegen, Bohren, Fräsen, Elektro …). Bedienelemente werden beim Druck ausgeblendet.
- Startseite: „Wand, Boden oder Raum messen“ steht jetzt unter „Boden, Wand & Decke“ (ersetzt dort den Verweis auf den Dübel-Berater, der unter „Bohren & Fräsen“ bleibt).

## 0.109.0 – Messen nahtlos: Lage der Öffnungen, „Aus Aufmaß übernehmen“ im Rechner

- **Lage von Türen und Fenstern** im Wand-Aufmaß („von links“, „vom Boden“), auch geführt gemessen (Tür/Fenster mit Laser). Die Skizze zeigt die echte Lage; bei der Übergabe an die Unterkonstruktion sitzen die Öffnungen an der gemessenen Stelle. Öffnungen außerhalb der Wand werden gemeldet.
- **„Aus Aufmaß übernehmen“** (`MeasurePicker`) direkt in Unterkonstruktion (Wand), Trockenbau (Wand als Wand, Boden/Raum als Decke) und Boden & Terrasse (Bodenplaner, Terrasse): zeigt nur passende gespeicherte Aufmaße, trägt sie ohne Seitenwechsel ein, sichert vorher den bisherigen Stand.
- Fahrzeug-Diagnose: Hinweis ergänzt, dass USB-Adapter gemeint sind und klassische Bluetooth-Adapter über den in Windows gekoppelten COM-Anschluss gehen; Bluetooth LE nicht.

## 0.110.0 – Laser-Seite, Kreuzlinienlaser erkunden und anlernen

- Neues Modul **Laser** (`/laser`): Reiter „Entfernungsmesser“ (vorhandene Bosch-GLM-Anbindung mit Einstellungen und Diagnose) und „Kreuzlinienlaser“.
- **Kreuzlinienlaser** (`ui/lineLaser.ts`, `ui/LineLaser.tsx`), gedacht für CIGMAN-Laser mit App-Steuerung: Das Protokoll ist nicht veröffentlicht, darum **keine erfundenen Befehle**. Stattdessen: verbinden, Bluetooth-Dienste und Merkmale auflisten (übliche Modul-Kennungen FFE0, FFF0, Nordic UART u. a., eigene Kennung ergänzbar), mitschneiden, was der Laser meldet, Bytes probeweise senden und Wirksames als benannten Befehl speichern.
- **Knopfleiste in den Modulen** (`LineLaserBar`): Unterkonstruktion, Trockenbau, Boden & Terrasse, Messen, Möbelbau – verbinden und die angelernten Befehle auslösen; ohne angelernte Befehle Verweis zur Einrichtung; abschaltbar.
- Windows-Programm: eigener Suchmodus für den Linienlaser (`bt-mode`), damit nicht der gemerkte Entfernungsmesser gewählt wird; gemerkter Linienlaser in `linienlaser.json`.
- Am echten Laser noch nicht erprobt – ob er eine der üblichen Dienst-Kennungen nutzt und Befehle so annimmt, zeigt erst der Versuch.

## 0.111.0 – Zentrales Druck- und Etikettenmodul

**Bestand vorher:** Schrauben-Etiketten (`LabelsTab`, Bogen/Rolle über den Windows-Dialog), QR-Etikett im Inventar, `window.print()` in der Kopfzeile.
Schrauben-Etiketten bleiben, wo sie sind (eigene Bogenlogik) und sind vom Druckmodul aus verlinkt; der Lager-Knopf führt jetzt ins Druckmodul.

**Aufbau (`src/print/`, ohne Oberfläche testbar):**
- `model.ts` – einheitliche Druckbeschreibung `LabelDoc` in mm (Text, QR, DataMatrix, Code 128, Linie, Rahmen, Bild, Tabelle), Platzhalter `{{feld}}`, `{{datum}}`, `{{nr:4}}`.
- `renderSvg.ts` – SVG in echten Millimetern (Vorschau = Druckbild für Windows-Treiber und PDF). Codes aus `bwip-js`.
- `zpl.ts`, `tspl.ts` – Übersetzung in ZPL II bzw. TSPL; was eine Sprache nicht kann (Bilder), meldet `…Notes`.
- `sources.ts` – Datensätze aus Inventar, Wartung, Lager, Räumen, Messprotokollen. Prüfkennzeichnung nur aus dokumentierten Prüfeinträgen.
- `templates.ts` – 16 eingebaute Vorlagen (unveränderlich) und eigene (`wp.labeltemplates`).
- `printers.ts` – Druckerprofile, Adapterliste, Standard je Dokumentart (`wp.printers`).
- `queue.ts` – Aufträge (`wp.printjobs`): jeder Auftrag wird genau einmal gesendet; „übergeben“ ≠ „bestätigt“; nach Absturz „unklar“ statt Wiederholung.
- `matrix.ts` – Kompatibilitätsmatrix (auch in der Oberfläche).
- `electron/print-core.cjs` – TCP-Versand (nur private Adressen), Suche nach Anschluss 9100, RAW über den Windows-Spooler (PowerShell/winspool).

**Oberfläche:** `/drucken` (Etikett drucken · Vorlagen gestalten · Drucker · Aufträge · Unterstützte Drucker), `ui/PrintDialog.tsx` für Seiten und Pläne (Kopfzeilen-Knopf, nur im Windows-Programm; im Browser weiter der Browserdialog).

**Bewusst nicht enthalten (keine belegte, frei nutzbare Schnittstelle oder nicht prüfbar):** Brother b-PAC, Brady-SDK, Epson LabelWorks-SDK, cab JScript, Zebra CPCL/Link-OS, BLE-Druck, Material-Erkennung per Chip/RFID, fester Planmaßstab (1:n), Dokumentdrucke in der Auftragshistorie. Diese Drucker laufen über den Windows-Treiber.
**Nicht an Hardware erprobt:** alle Druckwege – geprüft sind erzeugte Daten, Abläufe und ein nachgebauter Netzwerkdrucker.

## 0.112.0 – MakeID-Anbindung über den offiziellen Druckdienst

- **Quelle:** offizielles MakeID-SDK (github.com/MakeID-Developer/label-print, Ordner `JS`, Bibliothek `WewinPrintService.js` v2.0.9). Am PC arbeitet das SDK über einen lokalen Druckdienst („label-print-server“), der per HTTP auf `127.0.0.1:18188` Druckdaten annimmt. Lizenz laut SDK: kostenlose Einbindung, nur für MakeID-Drucker.
- **Umsetzung** (`electron/makeid-core.cjs`, Adapter `makeid`): Druckerliste (`handleType 0`), Drucken (`1`, bei voller Warteschlange erneut mit `3`), Vorschau des Dienstes (`2`). Pakete zu 20 Etiketten, Kopien als wiederholte Etiketten – so wie die SDK-Bibliothek es sendet.
- **Nur die Bild-Funktion** des Dienstes wird genutzt (Block-Typ 3): `print/raster.ts` zeichnet das Etikett als Schwarz-Weiß-PNG in Druckerauflösung; das Windows-Programm stellt es kurzzeitig unter `127.0.0.1` bereit, der Dienst holt es ab. Dadurch druckt MakeID genau das Bild aus dem Editor. Es wird **kein MakeID-Code ausgeführt oder mitgeliefert**; der Dienst selbst muss von MakeID installiert werden.
- **Oberfläche:** Drucker › „MakeID-Dienst abfragen“ › Übernehmen; „Vorschau vom Dienst“ zeigt ohne Druck, was der Dienst aus dem Bild macht.
- **Nicht erprobt:** mit echtem Dienst und Drucker. Offen ist vor allem, ob der Dienst Bilder von einer `http://127.0.0.1`-Adresse abholt (im SDK-Beispiel ist es eine Web-Adresse) – genau das zeigt die Dienst-Vorschau. Nicht genutzt: RFID, Text-/Code-Blöcke des Dienstes. Bluetooth vom PC bietet das SDK nicht.

## 0.113.0 – Brother QL direkt (Rasterbefehle, Rollenerkennung)

- **Quelle:** Brothers veröffentlichte Raster-Befehlsreferenz der QL-Reihe; Rollenmaße, Druckbereiche und Modell-Eigenheiten als Zahlen aus dem offenen Projekt brother_ql (labels.py, models.py – kein Code übernommen).
- `print/brotherQl.ts`: Rollen- und Modelltabelle, Plan (passt die Vorlage, muss gedreht werden, welcher Ausschnitt ist druckbar), Datenstrom (ESC i a · Nullbytes · ESC @ · ESC i z · ESC i M/A/K · ESC i d · Zeilen `g` bzw. `w` · 1A), Statusmeldung (32 Byte) lesen.
- Adapter `brother-tcp` (TCP 9100): fragt vor dem Druck den Status ab – **eingelegte Rolle wird erkannt**; bei falscher/fehlender Rolle oder Störung wird nichts gesendet. Nach dem Senden wird zugehört: Fehler → „gestört“, Abschlussmeldung → „bestätigt“.
- Adapter `brother-win` (USB): dieselben Daten als RAW über den Windows-Spooler, ohne Rückmeldung.
- Kern: `sendTcp` kann Binärdaten senden und nach dem Senden zuhören (`listenMs`); IPC `b64`.
- **Nicht erprobt:** an echten Druckern. Nicht enthalten: P-touch/TD (andere Befehlsvariante), b-PAC, 600 dpi, Rot-Druck, Bluetooth.

## 0.114.0 – Lichtplaner für LED-Streifen (12/24 V) im Elektro-Modul

- Neuer Reiter **Lichtplaner** (`/elektro?reiter=licht`, `modules/ElektroLight.tsx`, Rechenkern `calc/lightPlan.ts` mit Tests). Kein neues Modul – gehört zu Elektro.
- **Abstrahlung:** maßstäblicher Schnitt durch Voute/Möbelkante/Sockel mit Lichtkegel; Breite des Lichtbands, Anteil auf der Rückwand, Wirkung der Blende (Strahlengeometrie aus Abstrahlwinkel und Abständen).
- **Elektrik:** Leistung, Strom, Netzteil mit Reserve, Zahl der einzeln einzuspeisenden Abschnitte (aus „größte Länge je Einspeisung“ laut Datenblatt), Spannungsfall der Zuleitung (κ Kupfer 56), kleinster passender Querschnitt, größte Zuleitungslänge; Anschlussplan als Zeichnung und Schritt-für-Schritt-Liste.
- **Helligkeit:** grobe Schätzung (Lichtstrom × Anteil aus der Voute × Reflexionsgrad ÷ Raumfläche), ausdrücklich als Schätzung.
- **Richtwerte, als solche gekennzeichnet und änderbar:** Reserve 20 %, Spannungsfall 3 %, Anteil aus der Voute 60 %, Reflexionsgrade, Faustregel Lichtpunkte, Einordnung in Lux. Streifenwerte (W/m, lm/m, Winkel, Länge je Einspeisung) trägt der Nutzer vom Datenblatt ein; ohne sie wird nichts gerechnet.
- Hinweis im Programm: 230-V-Seite nur durch die Elektrofachkraft.

## 0.115.0 – Lichtplaner: Verlegeplan im Raum

- Schritt 5 „Verlegeplan im Raum“ (`layout` in `calc/lightPlan.ts`): Draufsicht mit Streifen-Abschnitten, Einspeisepunkten, Netzteil und Leitungswegen; Schnittliste und Zuleitungstabelle mit Strom, Spannungsfall und Mindestquerschnitt je Leitung.
- Regeln: Wände im Uhrzeigersinn abgewickelt, zusammenhängende Wände bilden einen Lauf, Teilung in gleich lange Abschnitte ≤ „größte Länge je Einspeisung“, Einspeisung am netzteilnahen Ende, Leitung auf dem kürzeren Weg an der Wand entlang.
- Grenzen: nur rechteckige Räume; Leitungslängen ohne Zugabe; Türen, Fenster und Unterbrechungen werden nicht berücksichtigt; ein Netzteil.

## 0.116.0 – Lichtplaner: Stromplan und Stückliste

- Aus dem Verlegeplan entsteht ein **Stromplan** (`PowerDiagram`): Netz 230 V → Schalter (wahlweise) → Netzteil → Dimmer (wahlweise) → Verteilklemmen → je Einspeisepunkt eine zweiadrige Leitung mit Länge, Querschnitt und Strom → Abschnitte mit Länge und Leistung. Reicht der gewählte Querschnitt nicht, steht der größere im Plan.
- **Stückliste** (`partsList`): Streifen, Netzteil, Dimmer, Leitung je Querschnitt, Verteilklemmen, Anschlüsse, Eckverbinder, Schalter.
- Keine Angaben zur Absicherung der 230-V-Seite und zum Schutzleiter des Netzteils – das hängt von Anlage und Typenschild ab und bleibt bei der Elektrofachkraft.

## 0.117.0 – Elektro: Prüfung des Bestands und Ergänzungen

**Bestand geprüft:** Strombelastbarkeit (A1–C, 2 und 3 belastete Adern), Temperatur- und Häufungsfaktoren, Grenzwerte im Schnelltest und Messprotokoll (Isolation, RCD, Schutzleiter, Geräteprüfung), Abschaltbedingung, Aderendhülsen- und Kabelschuhfarben, Pt100/NTC-Formeln – keine Abweichungen gefunden.
**Korrigiert:**
- κ = 56 war als „Leitfähigkeit bei 20 °C“ bezeichnet; genau sind es bei 20 °C etwa 58. Jetzt als üblicher Rechenwert benannt.
- Elektro-Rechner und Haustechnik zeigten „Im Projekt speichern“ doppelt (Seite und Rechnersammlung). Der zweite Balken ist entfernt; gespeicherte Rechnungen öffnen weiter am richtigen Reiter.

**Neu:**
- Rechner (`calc/elektroPlus.ts`, Tests von Hand nachgerechnet): Spannungsfall bei Kleinspannung/Gleichstrom, LED-Vorwiderstand (E12 aufgerundet, Belastbarkeit), Widerstands-Farbringe (IEC 60062, nur eindeutige Toleranzfarben), Kondensator über Widerstand entladen (τ = R·C), E-Auto laden (Leistung, Dauer, Kosten, Meldepflicht nach NAV § 19), Akku-Laufzeit.
- Reiter **Verteiler planen** (`calc/distribution.ts`, `store/distribution.ts`, `ElektroBoard.tsx`): Stromkreisliste je Verteiler, automatische Lastverteilung auf L1–L3 (größte zuerst auf den am wenigsten belasteten Außenleiter), Unterschied der Außenleiter, Neutralleiterstrom (ohmsch), Warnung bei Betriebsstrom über Nennstrom, RCD-Gruppen, Druck der Liste; die Stromkreise sind Datenquelle für die Etiketten „Sicherung“ und „Stromkreis“.
- Reiter **Nachschlagen** (`ElektroLookup.tsx`): IP-Schutzart entschlüsseln (DIN EN 60529), Schutzklassen (DIN EN 61140), Bereiche im Bad (Kurzfassung DIN VDE 0100-701, ausdrücklich als solche gekennzeichnet).
- Suche findet Verteiler, Lichtplaner und IP-Schutzarten.

**Bewusst nicht enthalten:** Gleichzeitigkeitsfaktoren (DIN 18015-1), zulässige Unsymmetrie (TAB des Netzbetreibers), Selektivität und Schmelzsicherungen – dafür gilt die jeweilige Unterlage.

## 0.118.0 – Update-Pakete und kleinere Online-Updates

- **Update-Paket (`.fosupdate`):** eine Datei mit allen App-Dateien einer Version (rund 2 MB statt 105 MB Exe). Aufbau: Kennung, Kopf mit Version, Prüfliste und Fingerabdruck der Programmhülle, danach alle Dateien – gzip-gepackt (`buildPackage`/`readPackage` in `electron/update-core.cjs`). Vor dem Einspielen wird jede Datei per SHA-256 geprüft; umgeschaltet wird erst, wenn alles stimmt (gleicher Ablauf wie das Online-Update).
- **Einspielen:** Einstellungen › Programm-Update › „Update-Paket öffnen …“ – oder die Datei in den Programmordner bzw. nach „Downloads“ legen: Beim Start bietet FacilityOS ein neueres Paket an (nie ohne Nachfrage).
- **Online-Update lädt nur Geändertes:** Dateien mit gleicher Prüfsumme werden vom eigenen Stand übernommen (`localIndex`), die Meldung nennt geladene und übernommene Dateien.
- **Programmhülle:** `update.json` und Paket tragen einen Fingerabdruck der `electron/*.cjs`. Weicht er vom laufenden Programm ab, sagt FacilityOS, dass für Drucker-/Geräteteile zusätzlich die neue Exe nötig ist. Diese Teile lassen sich bewusst nicht per Paket ersetzen: Das Paket ist nicht signiert, und Programmcode aus einer losen Datei auszuführen wäre ein Einfallstor.
- **Bauen:** `npm run update-paket` (auch in `publish:web`) legt `release/FacilityOS-Update-<Version>.fosupdate` an und prüft es gleich wieder; der GitHub-Workflow hängt es an jedes Release.

## 0.118.1 – Windows-Build repariert

- Seit 0.110.0 schlug der Build auf dem Windows-Rechner von GitHub fehl, deshalb entstand kein Release mehr: `src/ui/LineLaser.tsx` (Knopfleiste) und `src/ui/lineLaser.ts` (Verbindung) unterscheiden sich nur in der Groß-/Kleinschreibung – unter Windows dieselbe Datei. Die Verbindung heißt jetzt `lineLaserLink.ts`.
- Neuer Test `dateinamen.test.ts` meldet solche Namensgleichheiten sofort.
- Zeitgrenze je Test auf 20 s erhöht (der Windows-Build-Rechner ist langsamer).
- Die bisher hier unter Linux gebauten Programmdateien waren davon nicht betroffen.

## 0.119.0 – Vorerst nur Update-Pakete

- Online-Update und Programm-Update (Exe aus dem GitHub-Release) sind ausgeblendet: keine automatische Prüfung beim Start, keine Hinweisleisten dazu, in den Einstellungen nur noch „Update-Paket einspielen“ und „Zur mitgelieferten Version zurückkehren“.
- Schalter: `UPDATE_FLAGS.online` in `src/ui/DesktopUpdate.tsx` – auf `true` gesetzt, ist alles wieder da (Code und Tests bleiben erhalten).
- Releases enthalten Exe und Update-Paket; „Update einrichten.bat“ liegt nicht mehr bei.
- Braucht eine Version eine neue Programmdatei, sagt das Paket es beim Einspielen (Hinweis auf die Exe im GitHub-Release).

## 0.120.0 – MakeID-Druckdienst im Programm enthalten

- Der Windows-Installer des offiziellen MakeID-Druckdienstes („label-print-server“ 2.4.1 aus github.com/MakeID-Developer/label-print, signiert von Chongqing Pinsheng Technology Co., Ltd.) wird beim Bauen geladen (`scripts/fetch-makeid-server.mjs`, fester Stand, Prüfsumme) und als `extraResources` in die Exe gepackt. Die SDK-Lizenz erlaubt die Weitergabe nur als Bestandteil der eigenen Software – deshalb nicht einzeln im Release.
- Drucker › MakeID-Drucker › „MakeID-Druckdienst einrichten“: Prüfsumme prüfen, in einen eigenen Ordner kopieren, mit Windows starten (der Installer fragt selbst nach Rechten). Danach fragt FacilityOS den Dienst alle 4 s ab (bis 10 min) und zeigt die Drucker, sobald er antwortet.
- Die Exe wird dadurch rund 45 MB größer. Nicht per Update-Paket möglich (betrifft die Programmdatei).
- Nicht erprobt: Installation auf einem echten Windows-Gerät und der Dienst mit echtem Drucker.

## 0.121.0 – MakeID: fehlende Microsoft-Laufzeit wird mit eingerichtet

- Rückmeldung vom Gerät: Der installierte Druckdienst (`wwHttpServer.exe`) startet nicht, „VCRUNTIME140.dll nicht gefunden“. Untersucht (Installer mit innoextract entpackt): Der Dienst ist 32-Bit (Qt5, OpenSSL u. a.) und setzt „Microsoft Visual C++ 2015–2022 Redistributable (x86)“ voraus, bringt sie aber nicht mit.
- FacilityOS enthält jetzt den offiziellen Microsoft-Installer (`vc_redist.x86.exe`, beim Bauen von aka.ms geladen; auf dem Build-Server Pflicht, Microsoft-Signatur geprüft). Vor dem Start prüft FacilityOS die Signatur erneut (`Get-AuthenticodeSignature`: gültig, O=Microsoft Corporation) und installiert mit Rechte-Abfrage (`/install /passive /norestart`).
- Erkennung: Laufzeit vorhanden = `vcruntime140.dll` und `msvcp140.dll` im 32-Bit-Systemordner (SysWOW64 bzw. System32). Druckdienst installiert = `wwHttpServer.exe` in den Programmordnern.
- Oberfläche (Drucker › MakeID-Drucker): je nach Lage „MakeID-Druckdienst einrichten“ (Laufzeit wird vorher mit installiert), „Microsoft-Laufzeit installieren und Druckdienst starten“ oder „Druckdienst starten“. Danach wartet FacilityOS, bis der Dienst antwortet.
- Nicht per Update-Paket möglich (Windows-Bestandteil) – neue Exe nötig. Lokal ohne Zugang zu aka.ms gebaute Exe enthält die Laufzeit nicht; maßgeblich ist die Exe aus dem GitHub-Release.

## 0.122.0 – Druckdienst und Laufzeit nicht mehr mitgeliefert

- Auf dem Gerät läuft der MakeID-Druckdienst (x86-Laufzeit selbst nachinstalliert). Mitgelieferter Installer und Microsoft-Laufzeit sind deshalb wieder aus der Exe entfernt (rund 60 MB kleiner).
- Der Einrichtungsbereich erscheint nur, wenn die Installer enthalten sind – er ist damit ausgeblendet. Code und `scripts/fetch-makeid-server.mjs` bleiben für später; zum Wiedereinschalten `dist:win` und `extraResources` ergänzen.

## 0.123.0 – Brother P-touch PT-E560BT (orange, L-BOXX) direkt

- Gerät: Brother P-touch PT-E560BT (Set mit L-BOXX 136, orange/schwarz), TZe-Bänder 3,5–24 mm; PT-E310BT gleich angebunden.
- Quelle: Brothers Entwicklerseiten sind von der Arbeitsumgebung aus nicht erreichbar. Befehlsfolge und Werte stammen aus dem offenen Linux-Werkzeug ptouch-print (Geräteliste: USB 04F9:2203, 128 Punkte, 180 dpi, Kennzeichen P700_INIT, USE_INFO_CMD, D460BT_MAGIC, ohne PackBits) und der Rasterreferenz der PT-Reihe (Status 32 Byte) – neu umgesetzt in `print/ptouch.ts`, kein Code übernommen.
- Ablauf: 100 × 00, ESC @ · je Etikett ESC i a 01 · ESC i z 00 00 Breite 00 Zeilen(4) 02 00 · ESC i d 01 00 4D 00 · Zeilen 47 10 00 + 16 Byte · 1A.
- Druckwege: `ptouch-win` (USB über Windows-Spooler, RAW, ohne Rückmeldung) und `ptouch-serial` (Bluetooth als COM-Anschluss; vorher Statusabfrage: Band und Störungen, Druck nur bei passendem Band; „Band vom Gerät lesen“). Serielle Antwort lesen: `serialExchange`.
- Vorlagen „P-touch-Band“: 24 mm zwei Zeilen, 12 mm eine Zeile, 9 mm Stromkreis – Inhalte im bedruckbaren Mittelstreifen (24 mm: rund 18 mm).
- Nur App-Dateien geändert → per Update-Paket einspielbar.
- Nicht erprobt am Gerät; ob es sich als COM-Anschluss koppeln lässt, ist offen. Nicht enthalten: Halbschnitt, Kettendruck, Bluetooth LE.

## 0.124.0 – Etiketten-Bibliothek (MakeID, Brother, alle Drucker)

- Neuer Reiter „Bibliothek“ im Druckmodul: fertige Etiketten in den Gruppen Schrauben & Befestigung, Elektro, Prüfung & Wartung, Inventar & Geräte, Lager & Ordnung, Räume & Gebäude, Versand & Allgemein – jede Gestaltung in mehreren Formaten von 6-mm-Band bis 100 × 150 mm (4 × 6 Zoll). Erzeugt in `print/library.ts`.
- Formate: TZe-Band 6, 9, 12, 18, 24 mm (Länge je Vorlage) sowie Etiketten 50 × 25, 62 × 29, 100 × 50, 100 × 100, 100 × 150 mm. Auf Band liegt alles im bedruckbaren Mittelstreifen (Werte aus `print/ptouch.ts`); Schrift mindestens 5 pt; QR-Codes auf Band erst ab 12 mm.
- Je Vorlage: Vorschau, benötigtes Material („TZe-Band 12 mm (z. B. TZe-231) oder Endlosrolle 12 mm“ bzw. „Etikett 100 × 50 mm“) und je eingerichtetem Drucker eine Ampel (`print/compat.ts`):
  - P-touch: nur Band; passt, wenn das im Profil eingetragene Band die Breite hat.
  - Brother QL: nach eingelegter Rolle und Modell (QL-Tabelle).
  - MakeID, Windows, Zebra, TSC: nach dem im Profil eingetragenen Material (auch um 90° gedreht). Eine verlässliche Liste aller MakeID-Rollen liegt nicht vor – darum zählt das eingelegte Material.
  - PDF: passt immer.
- Erreichbarkeit („Verbindungen prüfen“, ohne zu drucken): Windows-Drucker über die Windows-Druckerliste (Status-Bits offline 0x80 / nicht verfügbar 0x1000), MakeID über die Geräteliste des Druckdienstes, Netzwerkdrucker über die vorhandenen Statusabfragen; Bluetooth/COM erst beim Druck prüfbar (gelb).
- Grün = passendes Material und Drucker bereit → „Drucken“ öffnet den Schnelldruck mit diesem Drucker. Kein passender oder erreichbarer Drucker → „Drucken“ ausgegraut. „Anpassen“ legt eine eigene Kopie im Vorlagen-Editor an.
- Schnelldruck: Eingabefelder tragen die Beschriftung der Vorlage (z. B. „Größe, z. B. M6 × 20“); passt der gewählte Drucker nicht zum Material, erscheint ein Hinweis.
- Prüf-Vorlagen nutzen ausschließlich dokumentierte Prüfungen aus der Gerätehistorie. Hinweis-Etiketten ersetzen keine genormten Sicherheitszeichen.
- Nicht enthalten: HSe-Schrumpfschlauch und FLe-Fahnenetiketten (Rastergeometrie nicht belegt), Halbschnitt. Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.125.0 – Bibliothek: Vorlagen direkt beschriften

- „Beschriften“ (oder Klick auf die Vorschau) öffnet die Vorlage in der Bibliothek zum Ausfüllen: Eingabefelder mit Beispiel („Größe, z. B. M6 × 20“), Vorschau sofort aktualisiert. Der Text gilt für alle Größen derselben Vorlage – die kleinen Vorschauen zeigen ihn mit.
- Größe wechseln direkt im Bearbeiten-Bereich, je Größe mit Drucker-Ampel.
- Feste Überschrift (z. B. VERTEILER, SORTIMENT, EIGENTUM) änderbar oder weglassbar; die Anordnung wird neu gerechnet. Überschriften aus Daten (z. B. Prüfart) bleiben unverändert.
- Band: Länge frei (15–1000 mm); „an Text anpassen“ sucht die kürzeste Länge in 5-mm-Schritten, bei der kein Text gestaucht wird. Hinweis, wenn Text zu lang ist (Schätzung wie die Darstellung: Zeichenbreite ≈ 0,55 · Schriftgröße).
- Vorlagen mit Daten (Inventar, Lager, Räume, Prüfung, Wartung): Datensatz auswählen, Vorschau mit echten Daten. Prüfkennzeichnungen weiterhin nur aus dokumentierten Prüfungen.
- „Drucken“ übergibt Text, Überschrift, Länge bzw. Datensatz und Drucker an den Schnelldruck (Adresse `?vorlage=…&feld.text=…&kopf=…&laenge=…`). „Im Editor gestalten“ übernimmt Überschrift und Länge in die eigene Kopie.
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.126.0 – Schrumpfschlauch (Brother HSe), Material-Übersicht Brother/MakeID

- Brother HSe-Schrumpfschlauch 2:1 (5,8 · 8,8 · 11,7 · 17,7 · 23,6 mm) für den PT-E560BT. Quellen: Brother-Anleitung PT-E560BT (TZe-Band und HSe-Schlauch), Kompatibilitätstabelle; Druckbereich je Schlauch aus der Brother-Rasterreferenz PT-E550W/P750W/P710BT, Abschnitt „Print Area“ (128-Punkte-Kopf, 180 dpi; Werte zitiert in ptouch-go und nbuchwitz/ptouch): 28 · 48 · 66 · 106 · 128 Punkte, gemeldete Breite 6 · 9 · 12 · 18 · 24, Medienart 11h. 5,8 und 8,8 mm höchstens 500 mm (Brother-Anleitung). Am PT-E560BT selbst nicht erprobt.
- Vorlagen sind als Schlauch gekennzeichnet (`LabelDoc.tube`). Schlauch-Vorlage nur auf Schlauch, Band-Vorlage nur auf Band – auch bei gleicher gemeldeter Breite (Bluetooth: Medienart aus dem Status wird geprüft, sonst wird nichts gesendet). Im Editor als Material „Schrumpfschlauch (Brother HSe)“ wählbar; im Druckerprofil als eingelegtes Material.
- Bibliothek: Leitung/Kabel, Klemme/Ader und Freitext zusätzlich als Schlauch; Kabelfahne auch auf 24-mm-Band.
- Gesicherter Druckbereich: Vorlagen der Bibliothek liegen jetzt im Druckbereich laut Brother-Referenz (TZe 9 mm: 50, 12 mm: 70, 18 mm: 112 Punkte), etwas schmaler als die gesendete Rasterbreite aus ptouch-print – Inhalt wird damit sicher nicht angeschnitten.
- Korrektur: PT-E310BT verarbeitet Band nur bis 18 mm (ptouch-print); 24 mm und Schlauch sind für ihn gesperrt (Profil-Prüfung, Ampel „nein“).
- Material-Übersicht in der Bibliothek: Brother TZe, HSe 2:1 (angebunden), HSe 3:1 (nicht belegt), FLe 45 × 21 mm (nur PT-P900-/E800-Reihe, für PT-E560BT nicht aufgeführt – Fahnen dort mit TZe), MakeID-Etiketten (angebunden über Profilmaterial), MakeID EP53 T-/P-Flag und Wickeletiketten (Maße nur aus Händlerangaben, Druckgeometrie nicht belegt → keine Vorlagen), MakeID P31S Schrumpfschlauch (App-Gerät, keine dokumentierte PC-Schnittstelle).
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.127.0 – Beschriften ganz einfach, Beispiele statt Platzhalter

- Bibliothek: Eine Karte hat nur noch „Beschriften“. Der Bereich führt in drei Schritten: 1 „Was soll draufstehen?“ (große Felder mit kurzem Namen und Beispiel als Vorschlag), 2 „Wie groß?“ (Größen mit Ampel, „Du brauchst: …“), 3 „Drucken auf …“. Ist Drucken nicht möglich, steht in einem Satz, warum (nichts eingetragen, kein Drucker, Drucker aus, anderes Band nötig).
- Überschrift, Länge, Druckerliste und „Frei gestalten“ liegen unter „Mehr Einstellungen“.
- Beispiele statt `{{…}}`: Vorschauen in Bibliothek, Schnelldruck und Vorlagen-Editor zeigen Beispielwerte (`print/examples.ts`: aus den Eingabehinweisen „…, z. B. …“, sonst neutrale Werte), gekennzeichnet als „Beispiel“. Gedruckt wird nur, was eingetragen oder ausgewählt ist; ein freies Etikett ohne Eintrag lässt sich nicht drucken.
- Band wächst automatisch mit dem Text (5-mm-Schritte, bis die Schrift nicht mehr gestaucht wird), solange keine Länge von Hand gesetzt ist.
- Vorlagen-Editor: „Beispiel zeigen“ ist voreingestellt.
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.128.0 – Audit Etappe A: Datensicherheit

Befunde (Ursachen) und Behebung:
- **Speicherfehler wurden verschwiegen** (`writeJson` fing den Fehler ab, die Oberfläche zeigte die Änderung, nach dem Neustart war sie weg). Jetzt: Zustand `healthStore`, Banner „Speichern fehlgeschlagen“ mit Notsicherung; Meldung verschwindet, sobald das Speichern wieder klappt; Eintrag im Fehlerprotokoll.
- **Beschädigte Einträge wurden still überschrieben** (unlesbares JSON → Startwert → nächste Änderung überschreibt die Rohdaten). Jetzt wird der Rohinhalt vorher unter `wp.defekt.<Schlüssel>.<Zeit>` beiseitegelegt und gemeldet.
- **Sicherung enthielt nur Gespeichertes**: `createBackup` nimmt jetzt den Stand im Arbeitsspeicher aller Datenbereiche (auch bei vollem Speicher).
- **Keine automatischen Sicherungen**: neue Sicherungsstände in IndexedDB (`store/snapshots.ts`) – täglich beim Start, vor jedem Update-Paket, vor jeder Wiederherstellung (Datei oder Stand) und vor „Alle Daten löschen“; die neuesten 15 bleiben. Einstellungen › „Automatische Sicherungsstände“: ansehen, herunterladen, zurückholen (vorher wird der jetzige Stand gesichert). Reihenfolge über eindeutige, aufsteigende Kennung (Fehler im Test gefunden: Stände in derselben Millisekunde sortierten zufällig).
- **Ein Seitenfehler leerte das ganze Fenster**: Fehlergrenze je Seite mit verständlicher Meldung; App bleibt bedienbar.
- **Kein Fehlerprotokoll**: `store/diag.ts` schreibt unbehandelte Fehler, Seitenfehler und Speicherprobleme mit (höchstens 100, lokal, nicht in der Sicherung); Einstellungen › „Fehlerprotokoll“ (kopieren, leeren).
- Geprüft ohne Befund: Kennungen (`uid`: Zeit + Zähler + Zufall), Löschen von Projekten (Entwürfe werden entfernt, Einkaufslisten bleiben ohne Projekt), Löschen von Räumen (Fotos werden entfernt), Lagerartikel (Buchungen werden mit entfernt), Datei-Wiederherstellung (bei Fehler bleibt der alte Stand).
- Bekannt, unverändert: Fotos sind nicht Teil der Sicherung (steht in der Oberfläche).
- Tests: `datensicherheit.test.tsx` (Speicher voll, beschädigter Eintrag, Protokoll, Sicherungsstände, Wiederherstellen, Fehlergrenze). Entwicklungs-Abhängigkeit `fake-indexeddb` nur für Tests.
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.129.0 – Audit Etappe B/C: Geräteprofile, Verbrauchsmaterial, Bildausgabe

Geräte (`print/devices.ts`, je Angabe mit Quelle; Reiter „Material & Geräte“):
- **Brother PT-E560BT** – direkt angesteuert (Raster über Windows-Spooler bzw. Bluetooth-COM). 180 dpi, 128 Punkte, max. 18 mm Druckbreite, TZe 3,5–24 mm, HSe 2:1; HSe 3:1 kann das Gerät laut Brother, in FacilityOS noch nicht freigegeben. Vollschnitt/Halbschnitt (Halbschnitt ungenutzt). USB-C, Bluetooth Classic (SPP).
- **MakeID D50** – über Windows-Treiber „wewin D50“ (offiziell im MakeID-SDK auf GitHub; 300 dpi, 576 Punkte = 48 mm laut Treiberdatei) oder über den MakeID-Druckdienst (druckt über den Treiber). Keine dokumentierte Druckersprache → Druck als Grafik.
- **MakeID EP71** – 300 dpi, 105,6 mm. Kein Windows-Treiber gefunden (SDK enthält nur D50, P31, P51, P71) → **nicht direkt ansteuerbar**: neue Ausgabe „Bilddatei (PNG) für die Hersteller-App“ oder PDF.
- „Als Drucker einrichten“ legt ein passendes Profil an (Adapter, Gerät, Auflösung).

Verbrauchsmaterial (`print/consumables.ts`): 101 belegte Einträge – 88 Brother (TZe laminiert in allen Farben, Flexible ID, extra stark klebend, Sicherheitsband TZe-SE4, fluoreszierend, matt, metallic silber, nicht laminiert; HSe 2:1), 8 MakeID D50 (PET, Nylon, Vinyl, PET silber; gestanzt und endlos), 5 MakeID EP71 (4 × 6, 4 × 4, 4 × 3, 3 × 2,25 Zoll; teils mit Warnkopf). Herkunft je Eintrag (Hersteller / nur Händler / eigenes Material). Breite aus dem Brother-Code (auch zweistellige Codes wie TZe-B31 und TZe-SE4). Nicht gefunden und darum nicht enthalten: transparente, Wickel- und Tiefkühletiketten für die MakeID-Geräte, Endlosmaterial für den EP71; Temperatur/Klebkraft nur wo genannt.
- Bestand, Mindestbestand, Einkaufspreis je Material; Kosten je Etikett bzw. je Meter; unter Mindestbestand → „Auf den Einkaufszettel“ (vorhandener Einkaufszettel).
- Eigenes Material anlegen (immer als „eigenes Material“, auch wenn die gespeicherten Daten etwas anderes behaupten).
- Druckerprofil: „Gerät“ und „Kassette / Rolle aus der Liste“ (füllt Band bzw. Etikettenmaße und Auflösung; Handänderung löst die Verknüpfung).
- Verbrauch: Nach jedem angekommenen Auftrag (übergeben/bestätigt/gestört) zählt FacilityOS Etiketten bzw. Etikettenlänge zur eingelegten Kassette. Restmenge ausdrücklich als Schätzung – Vorschub und Verschnitt sind nicht belegt und nicht eingerechnet. „Neue eingelegt“ setzt den Zähler zurück und nimmt eine aus dem Bestand.

Fehlerbehebung:
- **Bilddruck mit falscher Größe**: Druckpunkte je mm wurden gerundet (300 dpi → 12 statt 11,81) – Bilder für den MakeID-Dienst waren 1,6 % zu groß. Jetzt exakt dpi/25,4.
- PNG-Dateien tragen die Auflösung im Block „pHYs“, damit Programme sie in Originalgröße öffnen.

Tests: `druck-material.test.tsx` (Geräte, Codes→Breite, Kosten, Verbrauch, eigenes Material, Profil-Übernahme, Verbrauchszählung im Auftrag, PNG mit Auflösung, Oberfläche). Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.130.0 – Audit Etappe D: Prüfung vor dem Druck

Neu `print/validate.ts`, im Schnelldruck vor jedem Druck („Geprüft: …“ oder Liste). **Fehler sperren den Druck**, Warnungen und Hinweise nicht.
- Passung zu Drucker und Material (P-touch/QL: Fehler, weil das Gerät sonst ablehnt; Treiber-/Bildwege: Warnung).
- Etikettenrand: Elemente darüber hinaus → Fehler (vorher nur Hinweis).
- Druckbereich: P-touch – außerhalb der gesendeten Rasterbreite → Fehler, im Randbereich außerhalb des von Brother angegebenen Druckbereichs → Warnung. Geräte mit bekannter Druckbreite (MakeID D50: 48 mm) → Teile außerhalb der mittleren 48 mm → Fehler.
- Ausrichtung: gleiche Größe, aber gedreht (Treiberwege drehen nicht selbst) → Warnung.
- Codes: werden mit demselben Encoder (bwip-js) erzeugt wie beim Druck; ungültiger oder leerer Inhalt → Fehler. Modulgröße in Druckpunkten bei der echten Auflösung: unter 2 → Fehler, unter 3 → Warnung (Richtwert); QR/DataMatrix-Modul unter 0,25 mm → Warnung (Richtwert Handy-Kamera). Ruhezone nach Norm (QR 4, DataMatrix 1, Code 128 10 Module): zu nah an anderem Aufdruck → Warnung, zu nah am Etikettenrand → Hinweis.
- Kontrast aus der eingelegten Kassette: helle Schrift auf dunkel (umgekehrter Code) und dunkle Schrift auf farbigem Grund → Warnung; transparent → Hinweis.
- Schrift unter 12 Druckpunkten Zeichenhöhe (Richtwert; 180 dpi ≈ 4,8 pt, 300 dpi ≈ 2,9 pt) und Stauchung über 30 % → Warnung.
- Erreichbarkeit des gewählten Druckers (Windows-Liste, MakeID-Dienst, Netzwerkabfrage) → „nicht erreichbar“ sperrt den Druck.
- Regressionstest: Jede der Bibliotheksvorlagen ist mit Beispieldaten auf ihrem passenden Material fehlerfrei.
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.131.0 – Audit Etappe E: QR-Kennungen und Scannen

- **Stabile Kennungen** (`store/ident.ts`): QR-Codes enthalten nur „FOS:<art>:<interne Kennung>“ – `art` (Lagerartikel), `inv` (Inventar), `raum`, `proj` (Projekt), `platz` (Lagerplatz). Umbenennen oder neue Nummern brechen kein Etikett mehr (vorher Gerätenummer, Artikelnummer bzw. Raumname im Code). Ältere Etiketten („inv:…“, „art:…“, „raum:…“, „platz:…“) und reine Artikelnummern (Strichcode) werden weiter erkannt.
- **Scannen** (Kopfzeile und Seitenleiste): Code eintippen oder scannen → Datensatz wird offline gefunden. Lagerartikel: Bestand, **Entnehmen** und **Wareneingang** direkt buchen (Buchungsgrund „… (Scan)“, Bestand kann nicht negativ werden), „Öffnen“ springt zum Artikel (`/lager?artikel=…`, aufgeklappt und markiert). Inventar: nächste Fälligkeit, „Öffnen“ zur Gerätekarte. Raum, Projekt, Lagerplatz (`/lager?platz=…` filtert).
- **Handscanner** (USB/Bluetooth als Tastatur): überall erkannt, wenn kein Eingabefeld aktiv ist – schnelle Zeichenfolge (unter 40 ms je Zeichen) mit FacilityOS-Code und Enter öffnet das Scan-Fenster. Langsames Tippen und fremde Codes lösen nichts aus. Im Scan-Fenster funktioniert jeder Scanner.
- **Kamera**: QR-Erkennung mit jsQR (Apache-2.0; in Chromium unter Windows gibt es keinen eingebauten Barcode-Leser), etwa 6 Bilder/s, nur solange das Kamerabild offen ist. Am Gerät (Dell-Tablet) nicht erprobt.
- **Projekt-QR**: neue Vorlage „Projekt-QR (Raum, Baustelle)“ (Datenquelle Projekte); im Projekt „QR-Etikett fürs Projekt“.
- Bekannt: Die Lagerbuchungs-Historie behält die neuesten 5000 Buchungen (Bestand bleibt richtig, ältere Buchungszeilen entfallen).
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.132.0 – Audit Etappe F: Vorlagen-Editor

- **Rückgängig/Wiederholen** (Knöpfe, Strg+Z, Strg+Y bzw. Strg+Umschalt+Z), bis 100 Schritte; eine Zieh-Bewegung ist ein Schritt.
- **Kopieren/Einfügen/Duplizieren** (Strg+C/V/D, Knöpfe); die Zwischenablage bleibt beim Wechsel der Vorlage erhalten.
- **Mehrfachauswahl** (Umschalt/Strg antippen, auch in der Ebenenliste): gemeinsam ziehen, mit Pfeiltasten rücken, löschen, ausrichten.
- **Größe ziehen**: Anfasser unten rechts (22 px, für Finger geeignet) – Text ändert die Schriftgröße, Codes die Kantenlänge, Formen Breite/Höhe; Raster wird beachtet.
- **Ausrichten**: links, mittig, rechts, oben, mittig, unten – ein Element am Etikett, mehrere aneinander.
- **Ebenen**: Liste aller Elemente (oben = vorn), antippen wählt, Pfeile ändern die Reihenfolge.
- **Zoom** (−/+, Prozentanzeige) zusätzlich zur automatischen Größe und „Originalgröße“.
- **Kreis/Ellipse** (neu, auch gefüllt): Vorschau/Windows/PDF/Rasterdruck; Zebra `^GE` (ZPL-II-Handbuch), TSC `ELLIPSE` (TSPL-Handbuch) – an Zebra/TSC-Hardware nicht erprobt.
- **Schriftart**: Standard (Arial), mit Serifen (Times New Roman), Schreibmaschine (Courier New) – Schriften, die auf jedem Windows vorhanden sind. Zebra/TSC drucken ihre eingebaute Schrift (Hinweis beim Auftrag).
- **Größe vom Drucker übernehmen**: Breite, Höhe und Material (Etikett, Endlos, Band, Schrumpfschlauch) aus einem eingerichteten Drucker samt eingelegtem Material.
- Tastatur wirkt nur, wenn kein Eingabefeld den Fokus hat.
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.133.0 – Audit Etappe G: Vorlagen, Kontextdruck, Abschluss

- **Neue Vorlagenbereiche** (Bibliothek jetzt 235 Vorlagen aus 54 Gestaltungen in 10 Bereichen, dazu 19 Standardvorlagen):
  - Maschinen & Werkstatt: Typenschild (aus dem Inventar, mit QR), QR zur Maschinenakte, Schmierstelle, Ersatzteil.
  - Prüfung & Wartung: Gesperrt/außer Betrieb, Reparatur erforderlich, Gereinigt.
  - Sicherheit & Hinweise: elektrische Spannung, heiße Oberfläche, Quetschgefahr/bewegte Teile, Zutritt nur für Befugte, Schutzausrüstung, Not-Halt-Beschriftung – **nur als Text**, ausdrücklich gekennzeichnet („ersetzt kein Sicherheitszeichen nach ISO 7010 / ASR A1.3“). Genormte Sicherheitszeichen und GHS-Gefahrstoffpiktogramme sind nicht enthalten, weil keine geprüften Vorlagen vorliegen.
  - Gebäudetechnik: Rohrleitung mit Fließrichtung (Hinweis: Kennfarben DIN 2403 einfarbig nicht druckbar → Farbband), Wasserleitung, Absperrventil, Kühlgerät/Kühlraum.
  - Lager: Mindestbestand/Nachbestellen (mit QR zum Buchen), Materialkennzeichnung. Elektro: Netzwerkdose/Patchfeld, Schaltanlage/Betriebsmittel.
- **Bibliothek „für Drucker“**: erster Filter wählt den Drucker, danach nur Vorlagen, die er grundsätzlich kann (geführter Ablauf Drucker → Material → Bereich → Vorlage → Felder → Prüfung → Druck).
- **Kontextdruck mit dem richtigen Datensatz**: Inventar – Wartungsetikett und Prüfkennzeichnung öffnen direkt mit Gerät und Aufgabe bzw. letzter dokumentierter Prüfung (ohne Prüfung: Hinweis statt Knopf). Verteiler – Etikett je Stromkreis.
- **Inventar-QR vereinheitlicht**: Die Geräteseite druckte bisher einen eigenen Code (Web-Adresse bzw. Nummer und Name als Text), den die App beim Scannen nicht zuordnen konnte. Jetzt dieselbe dauerhafte Kennung wie überall; alte Web-Adressen werden beim Scannen weiter erkannt.
- Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.134.0 – Audit aller Fachbereiche (Elektro, Holz/Metall, Bau/Boden/SHK, Haus/Wissen, Betrieb/Fahrzeug)

Fünf getrennte Prüfungen haben jede Rechnung mit Beispielen nachgerechnet; jeder Befund wurde vor der Änderung selbst nachvollzogen. Neuer Rauchtest: alle 46 Bereiche mit allen Reitern öffnen ohne Absturz.

**Fahrzeug (kritisch)**
- Codierung ändern: Code und Oberfläche behaupteten „nur lesen“ bzw. „die Tests ändern nichts“, der letzte Vorab-Test schreibt aber (unverändert) zurück. Texte richtiggestellt. Sicherheits- und Antriebssteuergeräte (Airbag/Rückhaltesysteme, Bremse/ABS/ESP, Lenkung, Motor, Getriebe, Fahrwerk, Assistenz) sind jetzt technisch gesperrt – nach gemeldetem Namen und Adresse (0x7E0/0x7E1, 0x712, 0x713, 0x715); auch die Schreibfunktionen selbst senden dorthin nichts. Lesen und Sichern bleiben.
- Abgasuntersuchungs-Satz relativiert (Prüfbereitschaft nach dem Löschen).

**Elektro**
- Messprotokoll: Kachel, Zeilenmarkierung, Liste und Ausdruck bewerten jetzt gleich (vorher ignorierte die Kachel R_PE, Polarität, Prüftaste, Funktion).
- TT-System mit RCD: Abschaltung über den RCD – Zs ≤ 50 V / IΔn statt LS-Bedingung (vorher fälschlich „n. i. O.“).
- Verteiler: Warnung, wenn die Absicherung für den Querschnitt zu groß ist (In > Iz selbst bei günstigster Verlegeart, Tabellenwert Cu/PVC 30 °C).
- Spannungsfall: Hinweis, wenn der betriebswarme Leiter (× 1,24) die Grenze überschreitet; Text zu κ = 56 korrigiert (kein „sichere Seite“); maximale Leitungslänge mit wählbarem κ (Kupfer/Aluminium).
- Hausnetz: doppelte Begründung entfernt.

**Betrieb**
- Kalkulation: Netto und USt auf den Cent, Netto + USt = Brutto (vorher 1 Cent Abweichung möglich).
- Lager: Löschen eines Artikels nahm die Materialkosten aus der Projekt-Nachkalkulation mit – Projektentnahmen bleiben jetzt mit Name und Preis von damals; beim Kürzen der Buchungshistorie (5000) bleiben Projektbuchungen; Zugang mit negativer Menge abgelehnt.
- Einkauf: Paketzeilen nennen das Produkt („statt der Einzelstücke“); Bereichsauswahl bleibt bedienbar; „Abschließen“ leert nur den gewählten Bereich; Schnelleingabe erkennt „10er Dübel“, „6x60 Schrauben“, „4 mm Bohrer“ als Bezeichnung.
- Projekt kopieren: Angebotsnummer und -datum leer, Status „Anfrage“, kein Auftragswert.
- „Längste Wand“ ist jetzt wirklich die längere Seite; Stoppuhr bucht auf den Starttag; Startseite erinnert auch an nie erledigte Wartungen; Erfolgspunkte je Aufgabe nur einmal.

**Bau, Boden, SHK**
- Dielen/Laminat: neuer Mindest-Stoßversatz (Vorgabe 300 mm, laut Verlegeanleitung) – keine Kreuzfugen mehr; Reste gekürzter Anfangsdielen werden weiterverwendet.
- Musterplaner: Zuschlag nur auf ganze Stücke (Zuschnitte waren schon einzeln gezählt); Reihenverbände verwerten Reste (z. B. Raum 4 × 3 m: 81 → rund 51 Dielen).
- Fischgrät: Zuschlag nicht mehr doppelt.
- Terrasse: Passstücke aus Resten, versetzte Stöße mit der richtigen Zahl Doppelbalken.
- Zähler: Zählerüberlauf (99999 → 0) als eigene Option; rückdatierter Stand größer als ein späterer wird gesperrt.
- Trockenbau: Rasterständer in der Türöffnung entfallen (kurze Ständer über dem Sturz), Schrauben entsprechend.
- Heizlast: U-Wert 0 zulässig.
- Befestigung/Unterkonstruktion: keine Eignungsaussage mehr („rechnerische Auslastung … kein Nachweis“), Produkte nur als Beispiele, Warnung für Hohlraum-/weiche Baustoffe.

**Holz und Metall**
- Leistenzuschnitt: 2000 Teile 24,8 s → 0,25 s (gleiche Teile gebündelt, gleiches Ergebnis).
- Möbelbau: Bodenträger nach tatsächlicher Fachbodenzahl; Anzahl gleicher Korpusse geht in den Plattenzuschnitt.
- Reststücke werden nicht mehr besäumt; „Gesägt – austragen“; Hinweis bei anderem Material.
- Fingerzinken: näherliegende Teilung; Durchgangsloch d + 0,5 mm (Richtwert); Anzugsmoment-Hinweis (Edelstahl), Verweis aus Gewinde; Beispielprogramm im 32er-Raster.

**Haus und Wissen**
- „Als Projekt“ aus der Mängelliste verknüpft jetzt mit dem Raum.
- Raum löschen räumt Verweise in Grundriss, Projekten, Einkauf und Plan auf.
- Grundriss: letzte Ecke „ergibt sich“; überlappende Räume werden gemeldet; Wandfläche als „brutto“ bezeichnet.
- Aufmaß: Hinweis, Ecke A so zu wählen, dass alle Ecken sichtbar sind; Rechtwinkligkeit als Faustwert gekennzeichnet.
- Tapete: nur Türen abziehen (über/unter Fenstern werden Bahnen gebraucht).
- Anleitungen: Brand-/Rauchschutztüren nicht kürzen, Türen mit Schließer nur nach Herstellerangabe.
- Hausmeister-Plan: Rückgängig nach einer Pause holt die Pausentermine nicht zurück. Rundgang setzt beim richtigen Raum fort.

**Bewusst offen (Erweiterungen, keine Fehler)**: Lagerreservierung über mehrere Projekte, Kantenbild je Teil, Riso-Grenzwert je Stromkreis (SELV), IT-System im Protokoll, Rechnungen mit Nummernkreis, Türen/Fenster je Wand im Grundriss, Dachschrägen.
Nur App-Dateien geändert → per Update-Paket einspielbar.

## 0.135.0 – Verlegeplan für Wände

Unter **Boden & Terrasse** gibt es den neuen Reiter **„Wand: Fliesen & Paneele“**. Er ist auch in Projekten mit Grundriss erreichbar, dort neben „Boden (Grundriss)“.

- **Einsatzbereiche:** Fliesenspiegel, Badwand, Küchenrückwand, Holz- und Paneelverkleidung.
- **Die Wand:** Breite, Höhe der Verkleidung und Randfuge. Für einen Fliesenspiegel gibt man nur die gewünschte Höhe ein.
- **Türen, Fenster, Aussparungen:** beliebig viele, gemessen ab der linken Wandecke und ab dem Fußboden. Neue Öffnungen werden in die breiteste freie Lücke gesetzt.
  - Öffnungen über der Belagshöhe werden gekürzt oder weggelassen, mit Hinweis.
  - Überschneidungen werden gemeldet.
- **Muster:** alle Muster des Bodenplaners mit Vorschaubild (Fischgrät, Chevron, Verbände, Würfel, Flecht …).
  - Lange Seite waagrecht oder senkrecht, gerade oder diagonal.
  - Versatzregler wie am Boden.
- **Rechnung:** dieselbe getestete Musterberechnung wie am Boden (`layPattern`). Die Wand wird dafür in Rechtecke ohne Öffnungen zerlegt (`calc/wallLayout.ts`).
  - Bei Fliesen ist das Rastermaß = Fliese + Fuge.
  - Bedarf = aufrunden(ganze · (1 + Zuschlag)) + Zuschnitte. Bei Reihenverbänden werden Reststücke weiterverwendet.
- **Wandansicht:** zeigt ganze Stücke, Zuschnitte, Türen, Fenster und Maßketten. Die Rechenhilfsnähte zwischen den Teilflächen werden nicht als Fugen gezeichnet.
- **Kennzahlen:** Wandfläche, abgezogene Öffnungen, Belagsfläche und Anschlusslänge. Die Anschlusslänge ist der Umfang der Belagsfläche: Boden, Decke, Ecken und Laibungen, unter Türen keine Kante.
- **Einkaufsliste:**
  - Fliesen: Kleber, Fugenmörtel und Kreuze wie am Boden (Verbrauchswerte laut Datenblatt eingeben), Silikon über die Anschlusslänge.
  - Paneele/Holz: Stückzahl je Sorte, Pakete, Abschluss- und Eckleisten über die Anschlusslänge.
  - Nicht enthalten: Unterkonstruktion, Befestigung, Abdichtung. Es gibt keine Aussage zur Tragfähigkeit.
- **Korrigierte Texte im Parkett- und Fliesenplan:** Formel und Hinweis beschreiben jetzt die tatsächliche Rechnung. Der Zuschlag gilt nur für ganze Stücke, Zuschnitte werden einzeln gezählt, und bei Reihenverbänden werden Reste wiederverwendet.
- **Tests:** `src/test/wand-verlegeplan.test.tsx`
  - Flächenbilanz und Randfuge.
  - Anschlusslänge.
  - Alle 12 Muster: Summe der Stücke = Belagsfläche, kein Stück in Tür oder Fenster.
  - Gleichheit mit dem Boden-Fliesenplan.
  - Fliesenspiegel, Fehleingaben, Einkaufslisten.
  - Oberflächentest.
- **Update:** Nur App-Dateien geändert, daher per Update-Paket einspielbar.

## 0.136.0 – P-touch-Einrichtung Schritt für Schritt, Schrauben-Tabellen

**Einrichtungs-Assistent für Brother P-touch PT-E560BT / PT-E310BT** (Drucken › Drucker, ganz oben)

1. **Gerät wählen.**
2. **Verbindung wählen.**
   - **USB (empfohlen):** Hinweis auf den Brother-Treiber von der Brother-Supportseite. „Drucker suchen“ findet das Gerät in der Windows-Druckerliste.
   - **Bluetooth:** Koppeln in Windows mit genauer Menüangabe. Gemeint ist der ausgehende COM-Anschluss. „Anschlüsse suchen“ listet die COM-Anschlüsse, ohne etwas zu öffnen. „Verbindung prüfen“ fragt den Status ab (ESC i S) und stellt dabei das eingelegte Band ein.
3. **Band wählen.**
4. **„Einrichten und Testetikett drucken“:** Das Profil entsteht wie bei „Direkt (P-touch)“ (180 dpi, Endlosband) und wird Standard für Etiketten.
   - Danach fragt die App: **„Ist ein sauberes Etikett herausgekommen?“** „Übergeben“ zählt nicht als Erfolg.
   - Erst „Ja“ speichert `confirmedAt` im Profil. In der Druckerliste steht dann die Plakette „Testdruck bestätigt TT.MM.JJJJ“.
   - Ändert man später Anschluss, Band, Auflösung oder Größe im Profil, verfällt die Bestätigung.
   - „Nein“ zeigt Ursachen je Verbindungsweg.
- **Ehrlich gekennzeichnet:** Der Rasterweg folgt Brothers Referenz für die PT-E550W/P750W-Reihe und ist am PT-E560BT selbst noch nicht erprobt.
- **Ohne Windows-Programm:** Der Ablauf ist sichtbar, der Testdruck aber gesperrt.

**Schrauben-Tabellen in der Bibliothek** (Schrauben & Befestigung)
- **„Sortimentskasten-Fach als Tabelle“:** Art, Größe, Kopf, Bit, Vorbohren. Formate: Band 24 mm, 50 × 25, 62 × 29, 100 × 50.
- **„Schrauben-Tabelle (mehrere Größen, mit Bit und Vorbohrer)“:** Kopfzeile Größe | Kopf | Bit | Vorbohren und bis zu 8 Zeilen. Formate: Band 24 mm (3 Zeilen), 62 × 29 (3), 100 × 50 (8), 100 × 100, 100 × 150.
- **Ausfüllen:** Die Bibliothek zeigt Tabellen als Tabelle zum Ausfüllen, jedes Feld mit Beispiel. Sobald etwas eingetragen ist, zeigt die Vorschau genau den Druck; leere Zeilen bleiben leer, zum Nachtragen von Hand.
- **Bit- und Vorbohrwerte:** Es gibt nur Beispiele, keine Vorgaben. Maßgeblich ist der Schraubenhersteller.
- **Technik:**
  - Tabellen sind ein Bestandteil der Vorlagen (`Design.table`). Passen nicht alle Zeilen, werden die unteren weggelassen (Mindest-Zeilenhöhe 4 mm, auf Band 3,4 mm). Auf dem Band liegt die Tabelle im sicheren Druckbereich.
  - Die Kopfzeile ist fett.
  - Zu lange Zelleninhalte werden schmaler gesetzt, statt in die Nachbarzelle zu laufen. Die Stauchwarnung und die automatische Bandlänge berücksichtigen Tabellenzellen.
- **Tests:** `src/test/schrauben-tabelle-ptouch.test.tsx` (9 Tests).
- **Update:** Nur App-Dateien geändert, daher per Update-Paket einspielbar.

## 0.137.0 – Startbildschirm

- **Startbildschirm beim Hochfahren** (`index.html`, `src/ui/bootScreen.ts`): Logo, Name, Version, Fortschrittsbalken und der gerade laufende Startschritt. Er steht ohne Skript sofort da und verschwindet mit kurzem Ausblenden, sobald die Oberfläche gezeichnet ist (mindestens ~0,7 s sichtbar, damit er nicht nur aufblitzt).
- Die Schritte sind die **tatsächlichen Startschritte** (Fehlerprotokoll → gespeicherte Daten → Darstellung → Programmteile → Oberfläche). Der Balken zeigt den Anteil erledigter Schritte, keine Zeitschätzung. `main.tsx` lädt dafür die Programmteile nacheinander per `import()`.
- Schlägt der Start fehl, bleibt der Startbildschirm mit Fehlermeldung stehen (statt leerer Seite); die Meldung landet zusätzlich im Fehlerprotokoll. Hängt der Start länger als 20 s, erscheint ein Hinweis.
- **Windows-EXE:** `build.portable.splashImage` = `build/splash.bmp` (480 × 280, 24 Bit). Electron-builder zeigt das Bild, während die portable EXE sich entpackt (dokumentierte Option, siehe `nsisOptions.d.ts`). Wird erst mit der neuen EXE aus dem Release wirksam, nicht über das Update-Paket; das Aussehen unter Windows ist noch nicht gesehen.
- Test: `src/test/startbildschirm.test.ts`.

## 0.138.0 – Werkzeuge und Akkus erfassen

- **Verknüpfung auf der Startseite:** „Verwalten“ → „Werkzeug oder Akku hinzufügen“ (`/inventar?neu=werkzeug`) öffnet im Inventar direkt den Assistenten. „Internet & WLAN“ ist dafür zu „Reparieren & Tauschen“ gewandert (max. 5 Ziele je Aufgabe).
- **Assistent** (`src/modules/inventory/ToolWizard.tsx`): Werkzeug, Akku oder Ladegerät wählen; Marke, was es ist, Modell; Stromversorgung (Akku / Kabel / ohne Strom); Akku-System; bei Akkus Spannung, Kapazität und Anzahl gleicher Stück (jedes mit eigener Kennung). Marke und Akku-System bleiben für das nächste Teil stehen. Vorschläge für Marken, Gerätearten und Akku-Systeme, freie Eingabe immer möglich.
- **Akkus nach System:** Übersicht im Reiter Werkzeuge mit Anzahl Akkus, Summe Ah, Ladegeräten und Geräten je System; Hinweise „kein Akku“ / „kein Ladegerät eingetragen“. Gruppiert wird nur nach dem eingetragenen System (Schreibweise wie „18V“/„18 Volt“ egal). Die App macht **keine Aussage, welcher Akku passt** – das sagt der Hersteller. Die Liste der Akku-Systeme sind nur Namensvorschläge.
- Neue optionale Felder am Gerät: `power`, `batterySystem`, `voltage`, `capacityAh` (auch in der Gerätekarte bearbeitbar); bestehende Daten bleiben unverändert.
- Logik: `src/calc/toolBatteries.ts`. Test: `src/test/werkzeug-akku.test.tsx` (8 Tests).
- **Update:** Nur App-Dateien geändert, daher per Update-Paket einspielbar.

## 0.139.0 – Geräteliste importieren (Excel/CSV, z. B. aus PRO360)

- **Import im Inventar** (alle Reiter Anlagen/Werkzeuge/Messgeräte): „Liste importieren“ → Datei wählen → Überschriftenzeile und Spalten prüfen (die App schlägt sie anhand der Überschriften vor, deutsch und englisch) → Vorschau → übernehmen. Danach „Rückgängig“.
- **PRO360:** Bosch veröffentlicht weder eine Schnittstelle noch das Format der Exportdatei. Der Import ist daher nicht auf ein PRO360-Format festgelegt, sondern liest jede Tabelle; die Zuordnung bestätigt der Nutzer. Mit einer echten PRO360-Datei noch **nicht getestet**.
- **Dateien:** `.xlsx` (erstes Blatt, ohne Fremdbibliothek: ZIP + XML, entpackt mit `DecompressionStream('deflate-raw')`), `.csv`/`.txt` mit `;`, `,` oder Tab, UTF-8 oder Windows-1252. Altes `.xls` und andere Formate werden mit Hinweis abgelehnt. Grenze 5 MB / 2000 Zeilen.
- **Übernahme:** Bezeichnung (sonst aus Marke + Art + Modell), Marke, Modell/Sachnummer, Seriennummer, Standort, Kaufdatum (TT.MM.JJJJ, JJJJ-MM-TT, Excel-Tageszahl), Kaufpreis (1.234,56 € u. a.), Akku-System. Inventarnummer, „Zugewiesen an“, Kategorie laut Liste und Bemerkungen landen in den Notizen. Nicht erkannte Werte werden als Hinweis vermerkt, nicht geraten.
- **Werkzeuge:** Akku/Ladegerät am Wort in der Bezeichnung erkannt (Akku mit V/Ah aus dem Text), „Akku-…“ = Elektrowerkzeug mit Akku, sonst „Sonstiges“. Optional ein Akku-System für alle Akku-Teile der Liste.
- **Doppelte:** gleiche Seriennummer beim gleichen Hersteller (im Inventar oder weiter oben in der Liste) wird übersprungen; bestehende Einträge werden nie überschrieben.
- Code: `src/core/tableFile.ts`, `src/calc/inventoryImport.ts`, `src/modules/inventory/ImportList.tsx`. Test: `src/test/inventar-import.test.tsx` (12 Tests, mit einer echten, per openpyxl erzeugten `.xlsx` in `src/test/fixtures`).
- **Update:** Nur App-Dateien geändert, daher per Update-Paket einspielbar.

## 0.140.0 – Scanner nimmt die Rückkamera

- `facingMode: 'environment'` war nur ein Wunsch; Windows-Tablets und manche Handys öffneten trotzdem die Selfie-Kamera. Neu (`src/ui/cameraPick.ts`):
  1. gemerkte Kamera des Nutzers (falls noch vorhanden),
  2. strenge Anfrage `facingMode: { exact: 'environment' }`,
  3. sonst normale Anfrage und Prüfung des gelieferten Bildes; ist es nicht die Rückkamera, Umschalten auf die Kamera, deren Name auf eine Rückkamera hinweist (z. B. „Microsoft Camera Rear“, „facing back“, „Back Camera“, „Rückkamera“).
- Im Scan-Fenster: Name der aktiven Kamera, Knopf **„Andere Kamera“** (bei mehreren Kameras, Wahl wird gemerkt) und ein Hinweis, wenn es wohl die Kamera auf der Bildschirmseite ist.
- Laptop mit nur einer Webcam: wird wie bisher benutzt.
- Test: `src/test/scan-kamera.test.ts` (5 Tests mit nachgebildeten Geräten); im Browser mit Chromium-Testkamera geprüft. Auf einem echten Tablet/Handy **nicht getestet**.
- **Update:** Nur App-Dateien geändert, daher per Update-Paket einspielbar.

## 0.141.0 – Ein Logo überall

- Das Logo des Startbildschirms (dunkles Quadrat mit orangem Grundriss, `public/icon.svg`) ist jetzt überall dasselbe:
  - **Seitenleiste und Kopfzeile** (Handy) vor dem Schriftzug „FacilityOS“ – per Update-Paket.
  - **Programm-Symbol der EXE** (`build/icon.ico` mit 16–256 px, `build/icon.png`, Fenstersymbol `electron/icon.png`) – aus dem SVG gerendert. Kommt nur mit der **neuen EXE**.
  - **Entpack-Bild der portablen EXE** (`build/splash.bmp`) im Stil des App-Startbildschirms – nur mit der neuen EXE.
- Das bisherige grüne Hammer-/Schlüssel-Symbol (`build/icon.svg`) ist ersetzt.
- Hinweis: Windows merkt sich Symbole im Symbol-Zwischenspeicher; eine alte Desktop-Verknüpfung kann noch kurz das alte Symbol zeigen.

## 0.142.0 – Werkzeug anlegen, Etikett mit QR-Code drucken, scannen

- **Neue Felder beim Werkzeug** (wie in den Hersteller-Apps): Inventarnummer, Modell / Teilenummer, Kaufdatum, Garantie bis, Garantienummer – im Assistenten „Werkzeug oder Akku hinzufügen“, in der Gerätekarte und beim Listen-Import.
  - „Nächste freie“ schlägt die nächste Inventarnummer vor (führende Nullen bleiben: 017 → 018); nach dem Hinzufügen steht die nächste Nummer schon im Feld.
  - Mehrere gleiche Akkus bekommen fortlaufende Nummern. Doppelte Inventarnummern werden gemeldet.
  - Prüfung: Garantie darf nicht vor dem Kaufdatum enden.
- **Etikett drucken direkt nach dem Anlegen**: Knopf „Etikett mit QR-Code drucken“ (auch für mehrere Teile auf einmal) öffnet das Druckmodul mit der neuen Vorlage „Werkzeug / Koffer mit QR-Code und Inventarnummer“ und den Teilen schon ausgewählt.
  - Format nach Standard-Etikettendrucker: P-touch mit eingelegter Bandbreite (18/24 mm), sonst 62 × 29 mm; 50 × 25 und 100 × 50 mm in der Bibliothek.
  - Lager: gleicher Knopf beim Artikel (Vorlage „Lagerartikel mit QR-Code“), nach dem Anlegen wird der neue Artikel geöffnet.
  - Datenfeld `{{inventarnr}}` (eigene Nummer, sonst Gerätekennung). `{{nr}}` bleibt die fortlaufende Druck-Nummer.
- **Scannen zeigt die Eckdaten**: Inventarnummer, Kategorie, Hersteller, Teilenummer, Seriennummer, Kaufdatum, Garantie (mit „abgelaufen“), Standort; „Öffnen“ ruft die Werkzeugseite auf.
  - „Vorlesen“ nutzt die Sprachausgabe des Systems (Web Speech API), nur wenn vorhanden. Unter Windows nicht an echter Hardware geprüft.
- Nicht geprüft: Druck auf echtem P-touch (Drucker noch nicht da) und Lesbarkeit des QR-Codes mit der Gerätekamera auf 18-mm-Band.

## 0.143.0 – Designs zum Umschalten

- **Einstellungen → Darstellung → Design**: Kacheln mit kleiner Vorschau. Ein Klick stellt sofort um, die Wahl wird gemerkt. Hell oder dunkel lässt sich bei jedem Design weiter einstellen.
  - **Professionell** – das aktuelle Design und der Standard.
  - **Glas & Verlauf** – das Erscheinungsbild vor 0.69 (Glasflächen, Farbverläufe, bewegter Hintergrund).
  - **Original** – die allererste Farbwelt: warmes Papier, oranger Akzent.
  - **Werkstatt** (neu) – Anthrazit und Signalorange, kantig, kräftige Ränder, Überschriften in Großbuchstaben.
  - **Hoher Kontrast** (neu) – Schwarz/Weiß, größere Schrift, dicke Ränder; dunkel mit gelbem Akzent.
  - **Ozean** (neu) – Blau und Petrol, weich gerundet.
- Technisch: `html[data-look=…]`; das Erscheinungsbild 2.0 ist mit `:where()` an „nicht Glas“ gebunden (Spezifität unverändert, „Professionell“ sieht aus wie bisher). Designs gelten nur am Bildschirm – Druck und PDF bleiben unverändert.
- Ein Test prüft für jedes Design hell und dunkel: Schrift und Akzent ≥ 4,5:1, Feldränder ≥ 3:1, Vorschau-Farben = styles.css.
- Der Bewegte Hintergrund von „Glas & Verlauf“ erscheint nur im Leistungsmodus „Schön“ bzw. auf kräftigen Geräten (im Modus „Lehrbuch“ bleibt er aus).

## 0.144.0 – Eigenes Logo je Design

- Jedes Design hat ein eigenes Logo (`public/logos/<design>.svg`), alle mit dem Grundriss als gemeinsamem Zeichen:
  - **Professionell**: das bisherige (dunkel, oranger Grundriss).
  - **Glas & Verlauf**: grüner Glasverlauf mit Lichtreflex, der langsam darüberzieht.
  - **Original**: Papier mit Rasterlinien und Maßstab, oranger Grundriss.
  - **Werkstatt**: Anthrazit mit Warnstreifen, kräftiger Grundriss in Signalorange.
  - **Hoher Kontrast**: Schwarz mit weißem Grundriss und gelben Innenwänden.
  - **Ozean**: Petrol-Verlauf mit Wellen, die sich langsam bewegen.
- Das Logo wechselt in der Seitenleiste, im Browser-Reiter, auf dem Startbildschirm und in den Design-Kacheln.
- Bewegung (Glas, Ozean) bleibt aus, wenn Windows „Animationen anzeigen“ abgeschaltet hat (`prefers-reduced-motion`).
- Das **Programm-Symbol der EXE** (Desktop, Taskleiste) bleibt das Standardlogo: Windows liest es fest aus der Datei.

## 0.145.0 – Logo je Design auch in Fenster, Taskleiste und Desktop-Verknüpfung (neue EXE nötig)

- **Fenster- und Taskleistensymbol** wechseln mit dem Design: `BrowserWindow.setIcon` mit `electron/icons/<design>.png` (IPC `look-icon`, nur von der App-Seite `app://workshop/`).
- **Desktop-Verknüpfung**: Einstellungen → Design → „Desktop-Verknüpfung mit diesem Logo“ legt `FacilityOS.lnk` auf dem Desktop an (`shell.writeShortcutLink`, Ziel = die portable EXE aus `PORTABLE_EXECUTABLE_FILE`). Danach bekommt diese Verknüpfung bei jedem Designwechsel das neue Logo (`update`).
  - Das Symbol (.ico, 16–256 px) wird nach `%APPDATA%\Workshop Pro\icons` kopiert, weil der Explorer nicht ins Programmarchiv schauen kann.
  - Eine fremde Verknüpfung gleichen Namens (Ziel ist keine FacilityOS-EXE) wird nicht verändert.
- **Nicht änderbar**: das Symbol der EXE-Datei selbst und an die Taskleiste angeheftete Verknüpfungen – Windows liest sie aus der Datei bzw. verwaltet sie selbst.
- Geprüft: echtes Electron unter Linux (Xvfb) – `setIcon` läuft, Verknüpfung meldet „nur unter Windows“. **Unter Windows nicht ausgeführt**: Anlegen/Ändern der Verknüpfung und Aktualisierung des Symbol-Zwischenspeichers des Explorers.
- Ältere EXE kennen die Funktionen nicht; das Update-Paket allein ändert dann nur die Logos in der App.

## 0.146.0 – Festes Programm-Symbol auch im Programm selbst (neue EXE nötig)

- Festes Windows-Logo bleibt „Professionell“ (dunkles Quadrat, oranger Grundriss).
- Fehler behoben: Die portable EXE hatte schon das Grundriss-Symbol, das **Programm darin** (`FacilityOS.exe`, entpackt beim Start) aber noch das Electron-Atom, weil `signAndEditExecutable: false` das Eintragen des Symbols (rcedit) übersprungen hat. Die Einstellung ist entfernt; der Bau läuft auf Windows, ohne Zertifikat wird nur das Signieren übersprungen.
- Geprüft durch Auslesen der Symbol-Ressourcen aus der von GitHub gebauten EXE (äußere EXE und inneres Programm).
- Wer noch Hämmer sieht, startet eine EXE von vor 0.141 – Update-Pakete ändern das Symbol der Datei nicht.

## 0.147.0 – Neuer Bereich „Protokolle“: Kühlprotokoll (Kühlkette) fürs Hygieneamt

- Neuer Abschnitt **Protokolle** in der Seitenleiste und Startseiten-Kachel „Protokolle“; Modul **Kühlprotokoll** (`/kuehlprotokoll`).
- **Heute messen** (fürs Tablet): große Kacheln je Kühlgerät mit den Runden des Tages (1-, 2- oder 3-mal täglich), große Temperatur-Eingabe mit −/+ 0,5 °C, Kürzel wird gemerkt, sofortige Bewertung gegen den eigenen Grenzwert.
  - **Abweichung** (zu warm/zu kalt) nur mit **Maßnahme** speicherbar – Vorschläge zum Antippen oder eigener Text; Maßnahme kann später ergänzt werden (mit Zeitstempel).
  - **Streichen statt Löschen**: falsche Einträge werden mit Grund gestrichen und bleiben sichtbar. Nachgetragene Messungen (> 2 h nach Messzeit gespeichert, eigene Festlegung) werden gekennzeichnet.
  - Hinweis „Heute noch offen“ für Runden, deren Zeit begonnen hat.
- **Kühlgeräte**: Name, Art, Höchst-/Mindestwert, Messungen pro Tag, Standort. Vorschläge als **Richtwerte** (+7 °C gekühlt allgemein, −18 °C Tiefkühl) mit Hinweis, dass empfindliche Ware strengere Werte hat und Herstellerangaben, HACCP-Konzept und Behörde maßgeblich sind. Geräte mit Messungen werden nur stillgelegt.
- **Monatsbogen & Druck**: je Gerät eine A4-Seite (Tag × Runde mit Wert, Uhrzeit, Kürzel; Maßnahmen, Gestrichenes, weitere Messungen; Betriebsname aus den Firmenangaben; Unterschriftszeile). Drucken oder als PDF speichern, CSV für Excel.
- **Tablet ↔ Rechner**: keine Cloud. Übertragungsdatei (JSON) speichern und am anderen Gerät einlesen – Zusammenführung über Kennungen: nichts doppelt, nichts überschrieben, Streichungen setzen sich durch. Gerätename (z. B. „Tablet Küche“) steht an jeder Messung.
- Daten unter `wp.kuehl` → in der normalen Datensicherung enthalten.
- Tests: `src/test/kuehlprotokoll.test.tsx` (11). Im Browser im Tablet-Format geprüft, Probedruck als PDF; auf einem echten Tablet nicht getestet. Keine Rechtsberatung: ob der Bogen den Anforderungen der eigenen Behörde genügt, bitte dort abklären.

## 0.148.0 – Neustart-Timer fürs Internet (aus dem Hotel-PMS, jetzt auch auf dem Tablet)

- Internet → Verbindung: neue Karte „Neustart-Timer“. Knöpfe „Ich starte jetzt: Verbindung neu aufbauen / Router neu starten“ – funktionieren auch auf dem Tablet bzw. im Browser. Am Rechner startet der Timer zusätzlich von selbst über die FRITZ!Box-Knöpfe.
- Während des Timers wird alle 5 Sekunden geprüft (am Rechner über das Windows-Programm, sonst über den Browser). Anzeige: Restzeit, Fortschrittsbalken, „war weg“ / „gerade weg/da“. Läuft auch weiter, wenn man eine andere Seite öffnet (schmale Leiste oben).
- Messwert = Start bis zur ersten erfolgreichen Prüfung nach einer Unterbrechung. Ohne sichtbare Unterbrechung oder nach 30 Minuten: kein Messwert.
- Schätzung = Durchschnitt der letzten 20 eigenen Messungen je Art; ab 5 Messungen ohne schnellsten und langsamsten Wert. Startwerte ohne Messung (45 s / 4 min) sind grobe Schätzungen wie im PMS. Messwerte je Gerät (Schlüssel „wp.neustart“, in der Datensicherung), einzeln löschbar.
- Tablet/Browser: Verbindungsprüfung jede Minute, solange die Seite offen ist.
- Logik: src/calc/net/restart.ts, Speicher: src/store/netRestart.ts, Oberfläche: src/ui/RestartTimer.tsx, Tests: src/test/neustart-timer.test.tsx.
- Nicht getestet: echtes iPad (Safari pausiert Timer im Hintergrund), echte FRITZ!Box-Neustarts.

## 0.149.0 – Kühlprotokoll: Abfrage beim Start der App

- Beim Start der App erscheint „Kühlprotokoll – kurz messen“, wenn bei aktiven Kühlgeräten die aktuelle Messrunde noch offen ist (src/ui/CoolStartDialog.tsx, in Layout).
- Je Gerät: Art und erlaubter Bereich. Fehlt der Bereich, zuerst Art antippen (Kühlschrank, Tiefkühltruhe, Kühlzelle, Kühltheke, Sonstiges) und Bereich antippen oder selbst eintragen; jederzeit über den Stift änderbar.
- Bereiche zum Antippen (rangePresets): nur „höchstens +7 °C“ und „−18 °C oder kälter“ als Richtwert gekennzeichnet; die übrigen (0 bis +7/+4/+2 °C, −25 bis −18 °C, −20 °C oder kälter) sind Auswahlmöglichkeiten für eigene, strengere Vorgaben – keine Norm.
- Temperatur antippen (ganze Grad rund um den Bereich, grün = erlaubt, rot = außerhalb), mit −/+ 0,5 fein, „Bestätigen“ speichert die Messung mit Kürzel. Außerhalb des Bereichs ist eine Maßnahme Pflicht.
- „Später“ = bis zum nächsten Start, „Heute nicht mehr fragen“ = bis morgen (je Gerät, Schlüssel „wp.kuehlStart“); ganz abschalten unter Kühlprotokoll → Kühlgeräte.
- Art „Tiefkühler / Tiefkühlzelle“ heißt jetzt „Tiefkühltruhe / Tiefkühler“.
- Tests: src/test/kuehl-start.test.tsx. Nicht auf einem echten Tablet getestet.

## 0.150.0 – Thermostatventile erkennen (Sanitär & Heizung)

- Neues Modul „Thermostatventile“ (/thermostat): Ventil erkennen in 4 Schritten (Gewinde ja/nein, Durchmesser, Gewindegänge auf 1 cm bzw. Stift, Aufdruck) und Übersicht aller Bauweisen mit Skizze (nicht maßstäblich), Durchmesser, Herstellern, Schließmaß (wo bekannt), nötigem Adapter mit Artikelnummern aus den Quellen.
- Bauweisen: M30 × 1,5, M30 × 1,0 (Oventrop alt), M28 × 1,5 (Herz, Comap), Danfoss RTD, M32 × 1,0 (Ista), Danfoss RA / RAVL / RAV, Giacomini, Caleffi, Vaillant, seltene Gewinde (M38 × 1,5, M34 × 1,3, M33 × 2,0).
- Daten: src/data/thermostatValves.ts mit Quellen je Eintrag; Widersprüche der Quellen sind gekennzeichnet (z. B. Danfoss RA 20–23 mm, Caleffi Klemm oder Gewinde). Vaillant ohne geprüfte Maße – nur über den Aufdruck erkennbar. Die Herstellerlisten (eQ-3, Danfoss) waren beim Erstellen nicht direkt abrufbar, nur über Suchergebnisse; nicht selbst nachgemessen.
- Logik: src/calc/thermostat.ts (classifyValve, pitchFromTurns, nearestPitch), Tests: src/test/thermostat.test.tsx.

## 0.151.0 – Geräte direkt im Etikettendruck anlegen

- Drucken → „Neues Gerät anlegen und Etikett drucken“ (/drucken?geraet=neu): Art, Bezeichnung, Kategorie, Hersteller, Modell, Seriennummer, Inventarnummer („Nächste freie“), Kaufdatum, Garantie bis (Knöpfe +1/+2/+3/+5 Jahre ab Kauf – nur Hochzählen, die Laufzeit steht beim Hersteller), Garantienummer, Standort.
- Live-Vorschau des Etiketts beim Eintippen; auf dem Tablet hochkant bleibt sie oben stehen.
- „Was soll auf das Etikett?“: Angaben antippen (Vorschläge Kurz / Normal / Ausführlich), Auswahl wird gemerkt („wp.geraeteEtikett“). Anordnung automatisch (src/print/deviceLabel.ts): leere Angaben fallen weg, Hersteller + Modell und Kauf + Garantie kommen zusammen, zu lange Zeilen bekommen kleinere Schrift (mind. 6 pt), bei Platzmangel wird der QR-Code kleiner oder Unwichtiges weggelassen – mit Hinweis, was nicht mehr draufpasst. Ruhezone des QR-Codes (4 Module) wird eingehalten; auf Bändern wächst die Länge mit dem Text.
- „Speichern und Etikett drucken“ legt das Gerät im Inventar an und druckt den QR-Code mit seiner echten Kennung; erneutes Drucken legt kein zweites Gerät an, Änderungen gehen gleich ins Inventar. „Nächstes Gerät anlegen“ zählt die Inventarnummer hoch.
- Vorhandenes Gerät wählen (/drucken?geraet=vorhanden) und mit eigener Auswahl drucken.
- QR-Code: FacilityOS-Kennung (Scannen in FacilityOS zeigt Hersteller, Seriennummer, Garantie, Fälligkeiten; „Öffnen“ → Inventar) oder – nur wenn FacilityOS im Browser über eine Internetadresse läuft – die Adresse des Geräts für jede Handy-Kamera (zeigt nur Daten, die in diesem Browser gespeichert sind). Handscanner erkennen jetzt auch diese Adressen.
- Leere Inventar-Vorlagen verweisen nicht mehr ins Inventar, sondern auf „Gerät hier anlegen“.
- Drucker-Teil des Schnelldrucks als gemeinsame Komponente (PrinterPanel), unverändert im Verhalten.
- Tests: src/test/geraete-etikett.test.tsx. Echter Druck und Scannen am Gerät nicht getestet.

## 0.152.0 – Doppelte Gruppen bei Geräten bereinigt

- Etiketten-Bibliothek: „Inventar & Geräte“ und „Maschinen & Werkstatt“ waren zwei Gruppen für dieselben Inventar-Geräte → zusammengelegt zu „Geräte & Maschinen“. Standardvorlagen-Gruppe „Geräte & Inventar“ heißt ebenso. Vorlagen-Kennungen bleiben gleich, gespeicherte Links funktionieren weiter.
- Seitenleiste: „Meine Geräte“ heißt jetzt „Maschinen-Grenzwerte“ – dort stehen nur Sägen, Fräsen und Bohrmaschinen mit ihren Grenzwerten für die Gerätevorschläge. Alle Geräte mit Daten, Garantie, Wartung und QR-Code stehen im „Inventar & Wartung“.

## 0.153.0 – Weitere doppelte Kategorien bereinigt

- Fehlersuche: „Wasser & Heizung“, „Bad & Sanitär“ und „Maschinen & Lüftung“ überschnitten sich (Badlüfter bei Bad, Lüftungsanlage bei Maschinen; Warmwasser und Leck bei Heizung). Jetzt dieselben Gruppen wie im Rundgang: „Bad & Sanitär“ (Abfluss, WC, Geruch, Warmwasser, Wasserdruck, Leck) und „Heizung & Lüftung“ (Heizkörper, Therme, Geräusche, Pumpe, Lüftungsanlage, Badlüfter); „Elektromotor startet nicht“ unter „Elektro & Licht“.
- Ein Name für Sanitär/Heizung: „SHK“ (Haustechnik-Rechner, Normenverzeichnis, eigene Werte) und „Gebäudetechnik“ (Etiketten) heißen jetzt „Sanitär & Heizung“ bzw. „Sanitär, Heizung & Kühlung“ (Etiketten, wegen Kühlgerät). Gespeicherte eigene Werte mit „SHK“ werden beim Laden übernommen.
- Drucken: Die Standardvorlagen hatten eigene Gruppennamen neben denen der Bibliothek („Wartung & Prüfung“/„Prüfung & Wartung“, „Lager“/„Lager & Ordnung“, „Räume“/„Räume & Gebäude“, „Allgemein“/„Versand & Allgemein“, dazu „P-touch-Band“ als Format statt Thema) → überall die Bibliotheksnamen.
- „Materialdatenbank“ (Wissen) heißt „Werkstoffe“ – zur Unterscheidung von „Material & Lager“ (Bestände).

## 0.154.0 – Inventar und Maschinen zusammengelegt, QR-Code am Raum

- „Maschinen-Grenzwerte“ (früher „Meine Geräte“) ist kein eigener Menüpunkt mehr, sondern der Reiter „Maschinen für Zuschnitt“ in „Inventar & Wartung“. Alle Geräte stehen damit an einem Ort; die Grenzwerte für Sägen, Fräsen und Bohren bleiben unverändert erhalten. Alte Links auf /geraete öffnen den Reiter.
- Räume & Mängel: Karte „QR-Code am Raum“ mit Code auf dem Bildschirm und „QR-Etikett drucken“ (Format passend zum Standarddrucker); in der Übersicht „QR-Etiketten für diese Räume“ (gefilterte Liste auf einmal).
- Scannen (Kamera, Handscanner) zeigt beim Raum Zustand, Zahl der offenen Mängel (dringende zuerst, bis 5 einzeln) und zuletzt angesehen; „Öffnen“ zeigt den Raum mit der ganzen Liste.
- Neue Bibliotheks-Etiketten „Raum mit QR-Code“ und – nur in der Browser-Version – „Raum mit QR-Code für die Handy-Kamera“ (Internetadresse des Raums; zeigt, was in diesem Browser gespeichert ist). Handscanner erkennen auch diese Adressen.
- Tests: src/test/raum-qr.test.tsx. Echter Druck und Scannen am Gerät nicht getestet.

## 0.155.0 – Etiketten ohne Überschneidungen, Schrauben-Vorauswahl

- Textbreite wird jetzt mit den Zeichenbreiten von Arial/Helvetica berechnet (statt pauschal 0,55 × Schriftgröße). Die alte Schätzung war für fette Großbuchstaben zu klein; dadurch lief z. B. das „N“ von „NACHBESTELLEN“ in den QR-Code. Gilt für Vorschau, Rasterdruck (gleiche SVG-Darstellung), Druckprüfung, Bibliothek und Geräte-Etikett.
- Die Darstellung gibt jedem Text seine berechnete Breite fest vor (höchstens die Feldbreite). Ist die Schrift auf dem Gerät etwas breiter, wird sie gestaucht statt in den Code zu laufen. Zebra/TSC-Direktdruck nutzt eingebaute Druckerschriften – dort gilt das nicht.
- Standardvorlagen: Felder neben Codes haben jetzt eine Breite (Code, Nächste Prüfung, Fortlaufende Nummer, Wartung); QR-Etikett 25 × 25 mm mit mehr Abstand zwischen Code und Text.
- Neuer Test prüft alle Bibliotheks- und Standardvorlagen sowie das Geräte-Etikett (alle Formate und Feldauswahlen) mit Beispieldaten und mit sehr langen Einträgen: kein Text in Code (1 mm Abstand), kein Text in Text, nichts über den Rand (src/test/etikett-ueberlappung.test.ts). Geometrische Prüfung – am echten Ausdruck nicht getestet.
- Schrauben-Etiketten (Schrauben/Muttern/Scheiben, Sortimentskasten, Sortimentsfach-Tabelle, Schrauben-Tabelle): oben „Welche Schraube?“ antippen (Zylinderkopf ISO 4762, Sechskant ISO 4017, Senkkopf ISO 10642, Spanplattenschraube mit Kopfform, Gewindestange DIN 975, Sechskantmutter ISO 4032, Unterlegscheibe ISO 7089), dann Größen in einer Tabelle antippen. Die Art steht sofort auf dem Etikett.
- Herkunft der Werte: Durchmesser, Schlüsselweiten und Innensechskant aus dem Schrauben-Nachschlagewerk (data/screwData.ts, als „nicht gegen aktuelle Norm geprüft“ gekennzeichnet); Holzschrauben-Durchmesser und -Längen ebenfalls von dort. Längen metrischer Schrauben sind ein Richtwert (übliche Handelslängen) und so angezeigt. Vorbohr-Ø wird nicht vorgegeben.
- Selbst Eingetipptes wird von der Auswahl nie überschrieben. Feld 3 der Schrauben-Vorlage heißt jetzt „Werkstoff oder Schlüssel“.
- Tests: src/test/schrauben-vorauswahl.test.tsx.

## 0.156.0 – Module zusammengelegt, Fahrzeug-Codierung nur noch lesen

- Fahrzeug-Diagnose: Der experimentelle Weg zum Ändern der Codierung (VW-Konzern) ist entfernt (VagWritePanel, ui/vagWrite.ts samt Tests). Es bleibt das Sichern, das nur liest; ein Test stellt sicher, dass keine Schreib-, Freischalt- oder Sitzungsbefehle (2E, 27, 10) gesendet werden.
- Elektroprüfung ist ein Reiter im Modul Elektro („Elektroprüfung (Protokolle)“). /pruefung leitet weiter, auch mit ?id= eines Protokolls.
- Nachschlagen und Normen & Tabellen sind ein Modul „Nachschlagen“ mit den Reitern Gerät & Websuche, Eigene Werte, Normen, Tabellen. /normen leitet weiter.
- „Inventar & Wartung“ heißt jetzt „Werkstatt & Lager“ (Werkstattverwaltung): Werkzeuge, Maschinen, Messgeräte, Anlagen – und Material & Lager als Reiter. /lager leitet weiter, auch mit ?artikel=, ?platz=, ?tab=; Scan von Artikeln und Lagerplätzen öffnet den Reiter.
- Hausmeister-Plan ist die Stelle für alle Hausmeister-Aufgaben: Unter „Heute“ stehen zusätzlich überfällige und bald fällige Wartungen und Prüfungen der Geräte (aus Werkstatt & Lager), jeweils mit Sprung zum Gerät, wo „Erledigt“ eingetragen wird. Die Daten bleiben beim Gerät, nichts wird doppelt gespeichert.
- Gespeicherte Daten sind unverändert; nur Menüpunkte und Adressen ändern sich.
- Tests: src/test/module-zusammengelegt.test.tsx, ergänzt in raum-qr, obd-seite, scannen.

## 0.157.0 – Vorlagen-Editor aufgeräumt, Maschinen zusammengelegt

- Drucken → Vorlagen gestalten ist neu geordnet: ohne eigene Vorlage eine Startseite mit zwei Wegen („Leeres Etikett“ oder „Von fertiger Vorlage ausgehen“). Danach drei Spalten: links „Meine Vorlagen“ mit kleiner Vorschau je Vorlage, in der Mitte Name, Speichern, Einfügen-Leiste (Symbole mit Beschriftung), Bearbeiten-Leiste und die Arbeitsfläche, rechts die Eigenschaften des gewählten Elements bzw. die Etikett-Einstellungen und die Ebenen. Unter 1180 px wandert die Vorlagenliste nach oben, unter 860 px steht alles untereinander.
- Datenfelder erscheinen im Editor mit lesbaren Namen in eckigen Klammern, z. B. [Seriennummer] statt {{seriennummer}} (src/print/fieldNames.ts). Gespeichert wird unverändert im bisherigen Format; unbekannte Klammern bleiben Text.
- Codes: Inhalt wird aus einer Liste der Datenfelder gewählt, „Eigener Inhalt …“ erlaubt freie Eingabe.
- Beispieldaten: Seriennummer ohne doppeltes „SN“.
- Kategorie „Maschine“ gibt es nur noch bei „Werkzeuge & Maschinen“. Vorhandene Anlagen mit Kategorie Maschine werden beim Laden dorthin verschoben; die Kennung (z. B. A-0003) bleibt, gedruckte Etiketten stimmen weiter.
- Tests: src/test/maschine-zusammengelegt.test.ts, src/print/fieldNames.test.ts; Editor-Tests (druck-editor, druck-oberflaeche) unverändert grün. Bedienung am Tablet und Ausdruck nicht am Gerät getestet.

## 0.158.0 – Bibliothek je Vorlage, Schrauben Schritt für Schritt, Hinweise schließbar

- Der Hinweis „Noch kein Drucker eingerichtet“ (Bibliothek und Etikett drucken) hat einen Schließen-Knopf; das bleibt auf dem Gerät gemerkt (localStorage `wp.hint.keinDrucker`). Beim Etikettdruck bleibt danach eine kleine Zeile „Kein Drucker eingerichtet · Drucker einrichten“. Auch „Drucker nicht erreichbar“, Druckfehler und Auftragsstatus lassen sich wegklicken (nur bis zum nächsten Wechsel bzw. Auftrag).
- Bibliothek: eine Karte je Vorlage statt je Band-/Etikettengröße (60 statt 265 Karten). Auf der Karte stehen die verfügbaren Größen mit Punkt (grün/gelb/grau, Grund beim Darüberfahren); gewählt wird die Größe beim Beschriften unter „Wie groß? Band oder Etikett“. Eingetragenes bleibt beim Wechsel der Größe erhalten.
- Schrauben-Vorlagen (Schrauben/Muttern/Scheiben, Sortimentskasten, Sortimentsfach-Tabelle, Schrauben-Tabelle): Auswahl jetzt direkt in der Bibliothek und beim Etikettdruck, in Schritten: Art (Holz-/Spanplattenschraube, Gewindeschraube metrisch, Gewindestange, Mutter, Unterlegscheibe) → bei Gewindeschrauben Kopf und Norm (Zylinderkopf ISO 4762, Sechskant ISO 4017, Senkkopf ISO 10642), bei Spanplattenschrauben die Kopfform → Größe. Holzschrauben zeigen Ø-Reihen in mm, Gewindeschrauben M-Reihen. Werte unverändert aus dem Schrauben-Nachschlagewerk (Längen metrisch: Richtwert).
- Tests: src/test/hinweis-schliessen.test.tsx; erweitert in schrauben-vorauswahl und bibliothek-drucker.

## 0.159.0 – Schraubenkatalog für Etiketten

- Neuer Katalog src/data/screwCatalog.ts: 71 Hauptarten (Holz-, Spanplatten-, Holzbau-, Beton-, Blech-, Bohr-, Maschinen-, Rad-, Verschlussschrauben usw.) plus Muttern und Scheiben, zusammen über 110 Unterarten. Jede Unterart hat Kopf (fest oder zur Wahl), Antrieb(e) und Größenreihe.
- Schrauben-Vorlagen der Bibliothek und des Etikettdrucks: Schraube suchen (Name, Norm, alte DIN-Nummer wie „DIN 912“, „Stoppmutter“) oder Hauptart antippen → Unterart → Kopf → Antrieb (z. B. Betonschraube: Sechskant oder Torx) → Bit bzw. Schlüsselweite → Größe. Die Bibliothekssuche findet die Schrauben-Vorlagen auch über die Schraubenart.
- Datenherkunft: Normnummern nur bei gesicherter Zuordnung (Fachwissen, nicht gegen aktuelle Ausgaben geprüft); Größenreihen sind übliche Handelsgrößen (Richtwert) und in der Oberfläche so bezeichnet. Bit- und Schlüsselgrößen werden nicht geschätzt: automatisch nur aus der Maßtabelle (ISO 4762, ISO 4014/4017, ISO 4032), sonst wählt man selbst. Keine Angaben zu Tragfähigkeit, Anzugsmoment oder Bemessung; bei Ring-, Beton-, Konstruktions- und Gerüstschrauben steht der Hinweis auf Zulassung bzw. Herstellerangabe.
- Fahrzeugteile (Rad-, Zylinderkopf-, Ölablassschrauben) sind fahrzeugabhängig und als solche gekennzeichnet.
- Tests: src/test/schrauben-katalog.test.tsx (alle genannten Hauptarten vorhanden, Suche, Antrieb, Schreibweise, Oberfläche); Überschneidungstest der Schrauben-Etiketten läuft jetzt über alle Unterarten.

## 0.160.0 – Schrauben-Konfigurator, Trockenbau, Vorbohren, QR-Etikett, Dübel

- Trockenbauschrauben (Gipskarton, Gipsfaser) als eigene Hauptart; der Bereich heißt jetzt „Trockenbau, Blech & Dach“.
- Schrauben-Auswahl als Konfigurator: Was für eine Schraube → Kopf → Antrieb (je Schraube eigene Auswahl; Spanplattenschraube: Torx, Pozidriv, Phillips, Sechskant) → Größe. Erledigte Schritte klappen zu einer Zeile mit „ändern“ zusammen, oben steht die ganze Auswahl.
- Vorbohren für jede Schraube (drillText in src/print/screwPresets.ts): Holz = Werkstattregel für Hartholz (ca. 60–70 % des Ø, Richtwert, Herstellerangabe geht vor); metrisch = Durchgangsloch und Gewinde-Kernloch aus den Maßtabellen; selbstbohrende Schrauben „ohne“; Beton-/Ankerschrauben Verweis auf Zulassung bzw. Hersteller.
- Neue Vorlage „Schraube mit QR-Code“: auf dem Etikett nur Größe, Art, Kopf und Antrieb; der QR-Code enthält alle Angaben als Klartext (Art, Größe, Antrieb, Norm, Vorbohren).
- Dübel & Anker als eigener Bereich (Spreiz-, Universal-, Nagel-, Rahmen-, Porenbeton-, Gipskarton-, Hohlraum-, Kippdübel, Bolzen- und Einschlaganker) in der Vorlage „Dübel und Anker“ (Überschrift „Welcher Dübel?“). Kunststoffdübel: Bohrer-Ø = Dübel-Ø, Bohrtiefe ca. Dübellänge + 10 mm (Richtwert, nur im Hinweis), passende Schrauben-Ø aus der Dübel-Tabelle; Anker: Bohrtiefe laut Zulassung. Keine Tragfähigkeitsangaben.
- Bit- und Schlüsselgrößen wählt man selbst (herstellerabhängig), außer wo die Maßtabelle die Schlüsselweite liefert.
- Tests: src/test/schrauben-katalog.test.tsx erweitert (Trockenbau, Vorbohrtexte, QR-Inhalt, Dübel-Felder und -Oberfläche, Zusammenklappen der Schritte).

## 0.161.0 – Schrauben-Oberkategorien als Fenster, Skizzen zu jeder Art

- Schritt „Was für eine Schraube?“ zeigt nur noch die Oberkategorien (Holz, Metall & Maschinenbau, Trockenbau/Blech/Dach, Beton & Mauerwerk, Möbel, Fahrzeug, Elektro/Sanitär/Heizung, Sicherheit, Muttern & Scheiben) als Kacheln mit Bild. Antippen öffnet ein Fenster nur mit den Schraubenarten dieser Kategorie; Wahl schließt es (auch Esc, ✕ oder daneben tippen). Die Suche bleibt darüber. Dübel: nur eine Kategorie, daher ohne Fenster.
- Schemaskizzen für alle Unterarten (Schrauben, Dübel, Anker, Muttern, Scheiben): Seitenansicht mit Kopfform, Schaft, Voll-/Teilgewinde und Spitze (spitz, Bohrspitze, Kegel, Zapfen, Ringschneide), dazu der Antrieb von oben (Torx, TR, PH, PZ, Schlitz, Innensechskant, Sechskant, Zweiloch, Einweg). Der gewählte Kopf ändert die Skizze. Beschriftet „Schemaskizze, nicht maßstäblich“ – keine Maße aus der Zeichnung ablesen.
- Zuordnung getrennt und getestet: src/print/screwSketch.ts (Kopfform aus dem Kopfnamen, Schaft/Spitze je Art), Zeichnung src/ui/ScrewSketch.tsx.
- Tests: src/test/schrauben-skizzen.test.tsx (jede Unterart hat eine Skizze ohne Rechenfehler, jeder wählbare Kopf eine Kopfform, Antriebe von oben, Fenster öffnet nur die Arten der Kategorie und schließt bei Wahl/Esc).

## 0.162.0 – FRITZ!Box vom iPad über den Rechner (auch ohne Internet)

- Problem: Auf dem iPad gab es keine FRITZ!Box-Steuerung (ein Browser darf die Box nicht selbst per TR-064 ansprechen), und ohne Internet half auch kein Umweg.
- Neu im Windows-Programm (Internet → Verbindung): „Fernbedienung im Hausnetz einschalten“. Der Rechner stellt dann im Hausnetz eine kleine Seite bereit (electron/remote-core.cjs, Anschluss 47780): Internet-Status, FRITZ!Box-Modell, „Internetverbindung neu aufbauen“, „FRITZ!Box neu starten“. Der Rechner spricht wie bisher per TR-064 mit der Box – iPad → Rechner → Box, ganz ohne Internet.
- Link und QR-Code am Rechner; auf dem iPad den Code scannen oder den Link in FacilityOS unter Internet → Verbindung speichern (bleibt lokal gespeichert, wp.fritzFern) und die Seite in Safari zum Home-Bildschirm legen.
- Schutz: standardmäßig aus; nur Anfragen aus privaten Adressbereichen; geheimer 128-Bit-Zugangscode im Link (zeitkonstant verglichen, erneuerbar); Aktionen nur per POST mit eigenem Kopf; keine CORS-Freigabe; strenge CSP; höchstens eine Aktion pro Minute; FRITZ!Box-Kennwort bleibt auf dem Rechner. Windows fragt beim ersten Einschalten nach dem Netzwerkzugriff („Private Netzwerke“ erlauben).
- Die zuletzt gelesenen Box-Angaben (Modell, FRITZ!OS, Zeitpunkt) werden in net.json gespeichert und angezeigt, auch wenn Box oder Internet gerade nicht antworten.
- Ohne Rechner: Hinweis auf die Box-eigene Oberfläche http://fritz.box (System → Sicherung → Neustart, je nach FRITZ!OS etwas anders benannt).
- Grenzen: Rechner muss laufen und FacilityOS geöffnet sein; TR-064 nur gegen nachgebaute Box getestet, nicht an einer echten FRITZ!Box.
- Tests: src/test/fritzbox-fernbedienung.test.tsx (Hausnetz/Code-Prüfung, Status mit gespeicherten Werten, POST-Regeln und Sperre, Speichern von Box-Angaben und Code, Link-Prüfung, Oberfläche iPad und Rechner).

## 0.163.0 – Regale und Fächer mit QR-Etikett

- Neu: Werkstatt & Lager → Material & Lager → Reiter „Regale & Fächer“. Ablauf: Lager anlegen (z. B. „Werkstatt“) → Regal einrichten (Name, Ebenen, Fächer je Ebene) → Fach antippen und eintragen, was hineingehört (eine Sache pro Zeile) → Etikett drucken (einzeln oder „Alle Etiketten“ des Regals).
- Fachbezeichnung: eine Ebene 1 … N; mehrere Ebenen A1 … (A = oberste Ebene, von links gezählt). Höchstens 26 Ebenen × 40 Fächer.
- Regal vergrößern/verkleinern: Fächer mit gleicher Bezeichnung behalten Inhalt und Kennung (gedruckte Etiketten bleiben gültig); fallen Fächer mit Inhalt weg, wird vorher nachgefragt.
- Etikett: Bibliotheks-Vorlage „Regalfach mit QR-Code“ (Band 24 mm, 50 × 25, 62 × 29, 100 × 50 mm) mit Fach, Lager › Regal und Inhalt. Der QR-Code enthält Ort und Inhalt als lesbaren Text in einer Zeile (jede Handy-Kamera zeigt ihn an, Stand beim Drucken, Inhalt auf 100 Zeichen gekürzt) und am Ende die Kennung FOS:fach:… .
- „Scannen“ in FacilityOS erkennt den ganzen QR-Text, zeigt Lager, Regal, was hineingehört (aktueller Stand), die zugeordneten Lagerartikel mit Bestand und den Hinweis; „Öffnen“ springt direkt ins Fach.
- Lagerartikel: neues Feld „Fach im Regal“ (setzt auch den Lagerort).
- Daten: lokal (wp.regale), in Sicherungen enthalten; keine Synchronisierung zwischen Geräten.
- Druckprüfung: Bei sehr langem Inhalt wird der QR-Code dichter; auf 24-mm-Band kann die Prüfung dann vor zu kleinen Modulen warnen (Richtwert). Fehler treten im Test auch mit langem Inhalt nicht auf. Nicht mit echtem Drucker oder Scanner getestet.
- Tests: src/test/regale.test.tsx (Fachbezeichnungen, Größe ändern, QR-Text einzeilig/gekürzt/Kennung am Ende, Scan mit aktuellem Inhalt und Artikeln, Druck-Datensätze und Vorlagen, Bedienablauf, Nachfrage beim Verkleinern, Druckprüfung mit langem Inhalt).

## 0.164.0 – Bluetooth-Anschluss des Etikettendruckers (Fehler „No port selected by the user“)

- Problem (gemeldet mit Foto): Beim P-touch über Bluetooth erschien der Anschluss in der Liste, „Verbindung prüfen“ endete aber mit „Failed to execute 'requestPort' on 'Serial': No port selected by the user“. Ursache: Das Windows-Programm nahm den Anschluss nur, wenn er in der Liste der zweiten Abfrage sofort mit derselben Kennung stand. Bluetooth-Anschlüsse meldet Windows aber teils erst einen Moment später (Electron-Ereignis 'serial-port-added'), und die Kennung kann sich zwischen zwei Abfragen ändern. Die genaue Ursache auf dem gemeldeten Gerät ist nicht nachgewiesen; behoben sind beide möglichen Fälle.
- Neu: electron/serial-pick.cjs – wartet bis zu 6 Sekunden auf den gewünschten Anschluss, findet ihn auch über den Namen, und nimmt nie stattdessen einen anderen Anschluss (sonst gingen Druckdaten an ein fremdes Gerät, z. B. den OBD-Adapter). „Automatisch“ (OBD) wählt wie bisher den einzigen oder einen bekannten USB-Seriell-Wandler.
- Verständliche Meldung statt des englischen Fehlertexts, mit den nächsten Schritten (Drucker an, gekoppelt, P-touch Editor schließen).
- Betrifft das Windows-Programm: neue EXE nötig (das Update-Paket enthält nur die Web-Teile).
- Nicht mit dem echten Drucker getestet. Tests: src/test/serial-auswahl.test.ts (Auflisten und Wählen, geänderte Kennung, spät gemeldeter Anschluss, kein fremder Anschluss, Automatik wie bisher, Meldung).

## 0.165.0 – Bluetooth-Drucker: längeres Warten und Diagnose

- Rückmeldung zu 0.164.0 (Foto): weiterhin „Windows hat den Anschluss nicht bereitgestellt“ beim Anschluss „PT-E560BT_8767 (94:DD:F8:A2:A4:CC)“ – das ist ein Bluetooth-Anschluss, den Chromium/Electron direkt über die Bluetooth-Schnittstelle von Windows anbietet (kein klassischer COM-Name). Ursache weiterhin nicht nachgewiesen. Aus dem Electron-Quelltext (v45.4.1, shell/browser/serial/serial_chooser_controller.cc) folgt: Die Auswahl gelingt nur, wenn der Anschluss in der Liste des jeweiligen Auswahlvorgangs steht; Bluetooth-Anschlüsse kommen dort ggf. erst über 'serial-port-added' nach.
- Wartezeit auf den gewählten Anschluss von 6 auf 20 Sekunden erhöht (die Bluetooth-Suche von Windows kann so lange dauern); Hinweis im Assistenten.
- Diagnose: Schlägt die Auswahl fehl, nennt die Meldung, welcher Anschluss gesucht wurde, welche Anschlüsse Windows meldete und was geschah (gewählt / nicht erschienen nach … s / abgebrochen). Läuft noch ein Windows-Programm vor 0.165.0 (nur Update-Paket eingespielt), sagt die Meldung das ausdrücklich.
- Neue EXE nötig. Nicht mit dem echten Drucker getestet.

## 0.166.0 – Gebäudeansicht (Etappe 1 der Gesamtüberarbeitung)

Auftrag: Gesamtüberarbeitung zu einer durchgängigen Facility-Management-Software. Umsetzung in Etappen, jede getestet und veröffentlicht; nichts wird neu gebaut, was es schon gibt.

- Neu: „Räume & Mängel“ → Karte „Gebäude & Räume“ mit Umschalter Gebäude / Karten / Liste (Wahl bleibt gemerkt, wp.roomsView).
- Gebäude: Geschosse übereinander (oberstes oben, mit Dach), je Geschoss Ampel und Kennzahlen: Räume, offene Aufgaben (rot bei dringenden), Störungen an Geräten, fällige Wartungen/Prüfungen (Inventar + Hausmeister-Plan), gesperrte Räume. Alles aus vorhandenen Daten berechnet (calc/building.ts) – keine doppelte Pflege.
- Gewähltes Geschoss: schematischer Grundriss aus dem Grundriss-Zeichner, Räume nach Zustand eingefärbt, mit Fläche, Geräten und offenen Punkten; Antippen öffnet die Raumakte. Noch nicht gezeichnete Räume stehen als Karten darunter. Schnellaktionen: Grundriss bearbeiten/zeichnen, Rundgang, Drucken.
- Liste: Tabelle mit Suche und Zustandsfilter (Raum, Etage, Art, Zustand, Offen, Geräte).
- Bestehende Etagen, Räume und Grundrisse bleiben unverändert (keine Migration nötig).
- Tests: src/calc/building.test.ts, src/test/gebaeudeansicht.test.tsx.

Offen für die nächsten Etappen (noch nicht umgesetzt): Grundriss-Editor (Räume verschieben, Rechteck-Schnellanlage, Türen/Fenster, Geräte-Symbole, Hintergrundbild/PDF, Rückgängig), Druckzentrum neu gliedern („Schnell drucken“ in 5 Schritten, Bibliothek nach Einsatzzweck), Dokumentendruck für Raumakte/Gebäudeübersicht/Listen, weitere Automatik zwischen Modulen, Code-Durchsicht aller Module.

## 0.167.0 – Druckzentrum: Kurzname, gleicher Assistent, keine doppelten Drucker

- Etikett: groß steht nur noch der Kurzname (z. B. „Kantenfräse“) statt Hersteller + Modell. Eigener Kurzname je Gerät (`Asset.labelName`, Feld „Kurzname fürs Etikett“); leer = Bezeichnung ohne Hersteller und Modell (`labelName()` in store/assets.ts). Der volle Name bleibt als `vollname` für Vorlagen verfügbar. Voreinstellung der Angaben: „Kurz“ (Bezeichnung + Inventarnummer + QR).
- Werkzeug hinzufügen sieht überall gleich aus: „Drucken → Geräte-Etikett → Neues Gerät → Werkzeug“ zeigt denselben Assistenten wie „Werkstatt & Lager“ (ToolWizard `embedded`). „Etikett drucken“ im Inventar und im Assistenten führt für ein einzelnes Gerät zu `/drucken?geraet=<id>` (gleiche Ansicht).
- Drucker: `saveProfile` aktualisiert einen vorhandenen Eintrag desselben Geräts statt einen neuen anzulegen (`deviceKey`); vorhandene Doppelte werden beim Laden zusammengelegt (`dedupeProfiles`, Standarddrucker bleibt). „Material & Geräte“ öffnet einen schon eingerichteten Drucker, statt ihn erneut anzulegen.
- Tests: src/test/drucker-doppelt.test.ts, src/test/geraete-etikett.test.tsx, src/test/werkzeug-etikett.test.tsx. Nicht an echter Hardware geprüft.
- Offen: „Schnell drucken“ in 5 Schritten, Bibliothek nach Zweck, Reiter aufräumen, gleicher Assistent auch für Anlage/Messgerät.

## 0.168.0 – Bluetooth-Hilfe für den P-touch („Treiber nicht verfügbar“)

- FacilityOS installiert keine Treiber und kann die Windows-Meldung nicht selbst beheben. Neu ist eine Hilfe im Einrichtungsassistenten (Weg „Bluetooth“): „Jetzt prüfen“ wertet aus, was Windows meldet (Anschlüsse, Druckerliste; `src/print/btDiagnose.ts`) – es wird nichts geöffnet, gesendet oder geändert. Dazu Reparatur-Schritte (entfernen, neu koppeln, ausgehenden COM-Anschluss anlegen) und Wechsel auf USB.
- Windows-Programm: IPC `open-settings` öffnet ausschließlich `ms-settings:bluetooth` und `ms-settings:printers` (feste Liste). Die Knöpfe erscheinen nur, wenn die EXE das kann (ab 0.168.0).
- Tests: src/test/bt-hilfe.test.tsx. Nicht an echter Hardware und nicht unter Windows geprüft.

## 0.169.0 – P-touch über den Brother-Treiber, auch per Bluetooth

- Rückmeldung des Nutzers: Der P-touch Editor druckt per Bluetooth, „Bluetooth direkt“ in FacilityOS scheitert weiter mit „Windows hat den Anschluss nicht bereitgestellt“ (Ursache nicht geklärt, kein Gerät zum Testen).
- Der Weg `ptouch-win` (Rohdaten an den Windows-Drucker, Spooler) hängt nicht am Kabel: Er nutzt die Verbindung, die der Brother-Treiber in Windows eingerichtet hat – auch Bluetooth. Im Assistenten heißt er jetzt „Über den Brother-Treiber (Bluetooth oder Kabel)“ und sucht den Windows-Drucker beim Anwählen von selbst; der serielle Weg heißt „Bluetooth direkt“. Die Bluetooth-Hilfe verweist darauf.
- Nicht erprobt: ob der Brother-Treiber des PT-E560BT Rohdaten über seinen Bluetooth-Anschluss unverändert durchreicht.
- Tests: src/test/bt-hilfe.test.tsx, src/test/schrauben-tabelle-ptouch.test.tsx.

## 0.170.0 – P-touch: alter allgemeiner Windows-Eintrag wird ersetzt

- Befund (Foto des Nutzers): Testetikett quer und abgeschnitten, Aufdruck „62 × 29 mm“ – gedruckt über einen älteren allgemeinen Windows-Eintrag (Seitendruck im Etikettenformat 62 × 29) statt über den P-touch-Eintrag (Rasterdaten, 60 × Bandbreite). Der alte Eintrag war Standard für Etiketten geblieben.
- `deviceKey`: Ein Eintrag mit Anschlussart „Windows“, dessen Name/Modell/Windows-Drucker PT-E560BT oder PT-E310BT nennt, gilt als derselbe Drucker wie der P-touch-Eintrag. Beim Zusammenlegen gewinnt der P-touch-Eintrag und übernimmt die Standardzuweisung; `saveProfile` ersetzt einen eingerichteten P-touch nicht mehr durch einen allgemeinen Eintrag.
- Tests: src/test/drucker-doppelt.test.ts. Nicht am Gerät geprüft.

## 0.171.0 – Nur Formate, die ein eingerichteter Drucker drucken kann

- `canPrint(doc, profiles)` in print/compat.ts: druckbar, wenn kein echter Drucker eingerichtet ist oder irgendein eingerichteter Drucker das Format grundsätzlich kann (auch mit anderem Band / anderer Rolle). „Als PDF/Bild speichern“ zählt nicht als Drucker.
- Bibliothek: nicht druckbare Größen sind ausgeblendet (Karten und Größenauswahl); Häkchen „auch Größen zeigen, die meine Drucker nicht drucken können“. Geräte-Etikett: Formatliste und Vorgabe nur aus druckbaren Formaten (`devFormats`), ein gemerktes nicht druckbares Format wird ersetzt. Schnelldruck (`quickTemplate`): beim P-touch nächstliegendes Band statt 62 × 29 mm.
- Mit nur dem PT-E560BT bleiben also Bänder (und Schrumpfschlauch) übrig; 50 × 25, 62 × 29, 100 × 50 … verschwinden.
- Tests: src/test/formate-drucker.test.tsx.

## 0.172.0 – Bandwechsel direkt beim Drucken

- Über den Brother-Treiber (`ptouch-win`) gibt es keinen Rückkanal: FacilityOS kann das eingelegte Band dort nicht auslesen (nur über „Bluetooth direkt“). Das steht jetzt am Druckknopf.
- Druckfeld (PrinterPanel): Zeile „Eingelegtes Band“ mit einem Knopf je Bandbreite (`setTape` stellt Profil und Materialmaß zusammen um). Passt die Vorlage zu einem anderen Band, bietet ein Hinweis „X mm ist eingelegt – umstellen“ an.
- Geräte-Etikett: Beim P-touch gibt das eingelegte Band das Format vor; die Formatwahl stellt umgekehrt das Band um – eine Einstellung statt zwei.
- Nicht umgesetzt: Bandprüfung durch den Drucker selbst (Kennzeichen in der Druckinformation) – am Gerät nicht erprobt, deshalb nicht in den Datenstrom aufgenommen.
- Tests: src/test/formate-drucker.test.tsx.

## 0.173.0 – Symbole in Etikettentexten

- Knopf „Ω Symbol“ an den Textfeldern freier Vorlagen (Bibliothek und Schnelldruck): fügt Zeichen an der Schreibmarke ein – Elektro (Blitz, Erde, Sicherung, Gleich-/Wechselstrom, Ein/Aus, Ω, µ, Achtung), Elektro-Kürzel (L1 … PE, 230 V, 400 V, 3~, FI, LS, UV, HV), Pfeile, Zeichen & Maße. `src/print/symbols.ts`, `src/ui/SymbolInput.tsx`.
- Das sind allgemeine Unicode-Zeichen, gezeichnet mit den Schriften des Rechners – nicht die Symbolbilder aus Brothers P-touch Editor (die gehören Brother und sind nicht enthalten). Blitz und Achtung mit U+FE0E (einfarbige Textform). Zebra/TSC-Rohdruck kennt diese Zeichen nicht; P-touch, Windows-Druck, PDF und Bild drucken die Vorschau.
- Nicht geprüft: ob jede Windows-Installation alle Zeichen darstellt (die Vorschau zeigt es; Hinweis im Auswahlfeld).
- Noch nicht umgesetzt: gezeichnete Schaltzeichen (Steckdose, Schalter, Leuchte …) als eigene Bildelemente.
- Tests: src/test/symbole.test.tsx.

## 0.174.0 – Schaltzeichen Steckdose, Schalter, Leuchte

- `src/print/icons.ts`: drei selbst gezeichnete Schaltzeichen (SVG) und `withIcon(doc, id)` – setzt das Zeichen links aufs Etikett. Band: Etikett wird um das Zeichen länger, Inhalt rückt nach rechts. Festes Etikett: Inhalt wird in der Breite zusammengeschoben.
- Auswahl „Schaltzeichen links auf dem Etikett“ (`src/ui/IconPicker.tsx`) im Schnelldruck (alle Vorlagen) und in der Bibliothek (alle außer Tabellen); Adresse `zeichen=<id>`.
- Vereinfachte eigene Zeichnungen nach Art der üblichen Installationsplan-Zeichen – nicht gegen eine Norm geprüft, keine Brother-Bilder. Zebra/TSC-Rohdruck druckt keine Bilder (bestehender Hinweis).
- Geprüft im Browser: Das eingebettete Zeichen kommt beim Umsetzen in das Druckbild mit. Nicht am Drucker geprüft.
- Tests: src/test/schaltzeichen.test.tsx.

## 0.175.0 – Etiketten nach Arbeitsbereich (Unterkategorien, „Kabel beschriften“)

- `SUBCATS` in print/library.ts: Unterkategorien je Kategorie. Elektro: Kabel & Leitungen · Verteiler & Stromkreise · Schalter, Steckdosen & Hinweise. Sanitär, Heizung & Kühlung: Rohre & Leitungen · Armaturen & Geräte. Bibliothek zeigt sie als zweite Zeile; Adresse `?reiter=bibliothek&kat=…&unter=…`.
- `LabelShortcuts`: Karte „Etiketten dazu“ im Arbeitsbereich mit Sprung direkt zur Vorlage im Format des Druckers (`designTemplate`, beim P-touch das eingelegte bzw. nächstliegende Band). Eingebaut in Elektro: Reiter Leitung („Kabel beschriften“), Verteiler, Licht und Verbinden.
- Noch nicht: dieselbe Karte in Sanitär/Heizung und den übrigen Bereichen; Unterkategorien für die anderen Kategorien.
- Tests: src/test/etiketten-kategorien.test.tsx.

## 0.176.0 – Etiketten-Unterkategorien für alle Bereiche, „Etiketten dazu“ außerhalb von Elektro

- `SUBCATS` ergänzt: Schrauben & Befestigung, Geräte & Maschinen, Prüfung & Wartung, Lager & Ordnung, Räume & Gebäude (je zwei Unterkategorien). Ohne Unterkategorien bleiben „Sicherheit & Hinweise“ und „Versand & Allgemein“ (zu wenige Vorlagen).
- `LabelShortcuts` mit `only` (nur einzelne Etiketten einer Unterkategorie). Eingebaut in: Haustechnik (Sanitär: Rohre; Heizung: Rohre und Ventile), Thermostatventile, Kühlprotokoll › Geräte, Lager (Bestand: Artikel; Regale & Fächer: Regale und Plätze), Räume & Mängel.
- Gewinde & Schrauben hat bereits den Reiter „Etiketten“ – dort bewusst keine zweite Karte.
- Tests: src/test/etiketten-kategorien.test.tsx (jede Gestaltung hat ein Sprungziel, mit und ohne P-touch).

## 0.177.0 – Windows-Rohdruck schneller (Hilfsprozess bleibt offen)

- Anlass: Etikett über FacilityOS etwa 10 s, über den P-touch Editor 3–4 s (Angabe des Nutzers am PT-E560BT über Bluetooth).
- Bisher je Auftrag: PowerShell starten und die Spooler-Aufrufe (`Add-Type`) neu übersetzen. Neu: `createRawWorker` / `RAW_WORKER_PS` in electron/print-core.cjs – ein PowerShell-Prozess startet einmal, übersetzt einmal und nimmt Aufträge zeilenweise an (Druckername als Base64, Datei als Pfad).
- Vorab-Start über IPC `print-raw-warm` beim Öffnen von „Drucken & Etiketten“, wenn ein Drucker mit Windows-Rohdruck eingerichtet ist.
- Sicherheitsnetz: Startet der Hilfsprozess nicht, läuft der Auftrag auf dem bisherigen Einzelweg (für den Rest der Sitzung). Wurde ein Auftrag gesendet und bleibt die Antwort aus, wird NICHT wiederholt (kein Doppeldruck) – Meldung „Windows hat nicht rechtzeitig geantwortet“.
- Nicht verifiziert: Das PowerShell-Skript wurde unter Windows nicht ausgeführt, die Zeitersparnis ist nicht gemessen. Getestet ist die Verwaltung mit einem nachgebauten Prozess (src/test/druck-kern.test.ts).
- Änderung liegt im Electron-Teil: wirkt nur mit der neuen EXE, nicht über das Update-Paket.

## 0.178.0 – Schrauben-Etikett: Länge eintippen, zweiter Antrieb (Sechskant + Torx)

- Größe: Durchmesser bleibt als feste Auswahl; die Länge wird in ein leeres Feld getippt (Zahlenfeld `ui/NumPad.tsx`, Einheit mm oder cm, wird gemerkt). `snapLength` rundet auf die nächste übliche Länge der Reihe (Mitte rundet auf); „genau … nehmen“ übernimmt den getippten Wert. Die bisherige Liste steht unter „Übliche Längen als Liste zeigen“. Arten ohne Länge (Muttern, Scheiben) behalten die Liste.
- Die Längenreihen bleiben Richtwerte (übliche Handelsgrößen), keine Normwerte.
- Antrieb: `DrivePick.also` – zweiter Antrieb am selben Kopf. `comboDrive` erlaubt nur Außensechskant + Torx und nur bei Arten, die beide führen (z. B. Betonschraube). Etikett: „SW 13 + TX30“.
- Tests: src/test/schrauben-laenge.test.tsx.

## 0.179.0 – Daten aufräumen, Kategorie beim Listen-Import

- Einstellungen › „Daten aufräumen“ (`ui/DataControl.tsx`, `store/dataAreas.ts`): einzelne Bereiche leeren – Werkzeuge/Maschinen/Akkus, Messgeräte, Anlagen, Einkaufszettel, Druckaufträge. Vor dem Löschen Rückfrage und Sicherungsstand; schlägt der fehl, zweite Rückfrage. Kennungen (W-0007 …) werden nicht neu vergeben.
- Bewusst nicht dabei: Räume, Projekte, Lager-Artikel (hängen an Aufgaben, Fotos, Fächern).
- Listen-Import (`calc/inventoryImport.ts`): Steht in der Spalte „Kategorie“ genau eine Kategorie des Programms, wird sie übernommen (alle Gerätearten) statt nur als Notiz.
- Inventar öffnet mit `?reiter=werkzeug|messgeraet|anlage` den Reiter direkt (`&import=1` den Import).
- Gerätelisten des Nutzers werden nicht ins Repository gelegt (Seriennummern), sondern als Datei übergeben.
- Tests: src/test/daten-aufraeumen.test.tsx.

## 0.180.0 – Verlegeplan für Unterverteilungen

Elektro › Verteiler planen wurde erweitert (kein neues Modul):

- **Stromkreise vorschlagen lassen**: Anzahl Steckdosen-, Licht-, Geräte-, Bad- und Außenkreise, Herd, Schlafräume, RCD ja/nein und Anzahl, Verlegeart. Daraus entstehen fertige Stromkreise (Nummer, Name, Sicherung, RCD reihum, Querschnitt).
- Je Stromkreis zusätzlich: „Was hängt dran“, Leitungslänge, AFDD eingeplant, Schlafraum.
- **Zuleitung, Verlegeart, Anzugsmomente**: Leitung, Querschnitt, Vorsicherung, Länge der Zuleitung; Gebäude aus brennbaren Baustoffen; drei Felder für Anzugsmomente.
- **Verlegeplan**: Tabelle (Schutz, RCD, Außenleiter, Leitung, Länge, Strom, Spannungsfall), Liste „Bitte prüfen“ mit Übernehmen-Knöpfen, Materialliste (Schutzgeräte, Leitungsmeter, Platzbedarf in Teilungseinheiten). Wird mit „Plan und Stromkreisliste drucken“ ausgegeben.
- Automatische Außenleiter-Zuordnung: bei gleicher Last (z. B. noch keine Leistung eingetragen) reihum statt alles auf L1.

Grenzen und Herkunft der Werte (`src/calc/boardPlan.ts`):

- Querschnitt aus der vorhandenen Strombelastbarkeitstabelle (Kupfer/PVC, 30 °C, ohne Häufung) für die gewählte Verlegeart.
- Sicherungsgrößen des Assistenten (Steckdosen/Geräte B16, Licht B10, Herd 3 × B16) sind übliche Praxis, **Richtwert**, keine Normvorgabe.
- Spannungsfall wird mit 3 % als **Richtwert** verglichen.
- AFDD: nur Hinweis „prüfen“ mit Verweis auf DIN VDE 0100-420; **nicht gegen die aktuelle Ausgabe geprüft**, keine Aussage „Pflicht“.
- **Anzugsmomente liefert das Programm nicht.** Sie sind je Fabrikat verschieden; der Nutzer trägt sie vom Geräteaufdruck ein, sonst steht im Plan „laut Aufdruck auf dem Gerät“.
- Keine Gleichzeitigkeitsfaktoren, keine Selektivitäts- oder Kurzschlussberechnung. Der Plan ersetzt nicht die Elektrofachkraft und nicht die Prüfung nach DIN VDE 0100-600.

## 0.181.0 – Symbole nur in passenden Kategorien

`src/print/symbolRules.ts` legt je Etiketten-Kategorie fest, was angeboten wird (Bibliothek und „Etikett drucken“):

| Kategorie | Schaltzeichen links | Elektro-Zeichen (⚡ ⏚ Ω) | Elektro-Kürzel (L1, PE, FI) | Pfeile, Maße |
|---|---|---|---|---|
| Elektro, Versand & Allgemein, Eigene Vorlagen | ja | ja | ja | ja |
| Geräte & Maschinen, Prüfung & Wartung, Sicherheit & Hinweise | nein | ja | nein | ja |
| Schrauben, Lager, Räume, Sanitär/Heizung/Kühlung | nein | nein | nein | ja |

Ein früher gespeichertes Schaltzeichen wird in Kategorien ohne Schaltzeichen nicht mehr gedruckt.

## 0.182.0 – Verteiler-Baukasten

Elektro › Verteiler planen hat eine Karte „Baukasten: Verteiler zusammenstecken“ (`src/modules/ElektroBoardBuilder.tsx`, Anordnung in `src/calc/boardLayout.ts`).

- Knöpfe „FI (RCD)“, B10, B16, 3 × B16, C16, B16 3-polig, AFDD + B10/B16 setzen Geräte auf die Hutschiene. Neue Sicherungen kommen hinter den gewählten FI oder „ohne FI“.
- Das Bild (SVG) zeichnet die Verdrahtung selbst: Einspeisung in jeden RCD, Phasenschiene zu den Sicherungen, Neutralleiter jedes RCD auf seine eigene N-Schiene, PE-Schiene, Brücke bei Gruppen über zwei Reihen.
- Gerät antippen: Name, Zuordnung zu einem RCD, Entfernen. RCD entfernen lässt seine Stromkreise ohne RCD zurück.
- „Im Verteiler“: Stückliste und belegte Teilungseinheiten; Reihenbreite 12/14/18/24 TE.
- Der Baukasten arbeitet auf denselben Daten wie Stromkreisliste, Lastverteilung und Verlegeplan (`Board.rcds`, `Board.rowTe` neu, optional).

Grenzen: Schema zum Planen, kein Stromlaufplan nach Norm. Außenleiter je Gerät kommt aus der Lastverteilung, nicht aus dem Platz auf einer Phasenschiene. Lage der N-Klemme am RCD je Hersteller verschieden. AFDD-Breite 2 TE ist eine **Annahme**. RCD immer 4-polig, 30 mA, ohne Bemessungsstrom und Typ.

## 0.183.0 – Etiketten „Netzwerk & IT“, Baukasten-Optik

**Neue Kategorie „Netzwerk & IT“** in der Etiketten-Bibliothek (`src/print/library.ts`), drei Unterkategorien:

- Geräte & Schrank: Server, Switch, Router/Modem, WLAN-Zugangspunkt, Firewall, NAS, USV, Netzwerkgerät, Netzwerkschrank – Überschrift und Symbol sind vorgewählt, jedes Feld zeigt ein Beispiel.
- Dosen, Ports & Kabel: Netzwerkdose/Patchfeld (aus „Elektro“ hierher verschoben), Switch-Port, Patchkabel-Fahne, Glasfaser.
- Netze & Zugang: VLAN, WLAN-Zugang mit QR-Code (`WIFI:T:WPA;S:…;P:…;;`), Geräte-Adresse mit QR-Code.

**17 Netzwerk-Symbole** (`src/print/icons.ts`, Gruppe `netz`): eigene, vereinfachte Zeichnungen – keine Hersteller-Symbole, nicht normgeprüft. Dazu Netzwerk-Kürzel (LAN, WLAN, VLAN, PoE …) im Knopf „Ω Symbol“. `symbolRules.ts`: Netzwerk-Symbole nur bei „Netzwerk & IT“ und bei den freien Etiketten; Schaltzeichen weiter nur bei Elektro und den freien Etiketten. `Design.icon` = vorgewähltes Symbol, abwählbar („ohne“).

Nicht geprüft: Der WLAN-QR-Code wurde nicht mit einem Handy gescannt. Sonderzeichen ; , : \ " in Name oder Passwort werden nicht maskiert (Hinweis an der Vorlage).

**Baukasten**: Gehäuse, Hutschiene, Schalthebel, Klemmschrauben, freie Plätze gestrichelt, Leitungen mit hellem Saum an Kreuzungen, neue Geräte erscheinen mit kurzer Bewegung (aus bei „Bewegung reduzieren“). Keine Änderung an der Logik.

## 0.184.0 – Meister-Baukasten und Meister-Check

**Baukasten in Aufbau-Reihenfolge** (`src/modules/ElektroBoardBuilder.tsx`): 1 · Einspeisung (Hauptschalter, Überspannungsschutz, Löschmodul), 2 · Fehlerstromschutz (RCD mit Typ A/F/B und 25/40/63 A), 3 · Sicherungen (B10, B16, C16, 3-polig B16/B32, FI/LS, AFDD-Kombination, dazu „Andere Sicherung“ mit Charakteristik B/C/D, 6–63 A, 1-/3-polig, wahlweise als FI/LS). Die Einspeise-Bausteine stehen in einer eigenen obersten Reihe; der Hauptschalter liegt in Reihe, der Überspannungsschutz zweigt ab (mit PE), das Löschmodul hat keinen Anschluss.

**Meister-Check** (`src/calc/boardCheck.ts`, getestet in `src/test/verteiler-meister.test.tsx`): acht Risikofragen (neue Anlage, Freileitung, Schlafräume, brennbare Baustoffe, feuergefährdeter Betrieb, unersetzbare Güter, Verteiler unbeaufsichtigt/im Fluchtweg, Wallbox/Solar/Umrichter) und eine Liste: Abschalten, Überspannung, Fehlerstromschutz, Aufteilung, FI-Typ, Brandschutzschalter, Löschmodul, Platzreserve, Beschriftung. Jeder Punkt nennt seine Herkunft (Norm über Fachartikel / Herstellerangabe / übliche Praxis).

**Quellenlage – wichtig:** Kein Normtext wurde eingesehen. Alle Normaussagen stammen aus Fachartikeln und Herstellerunterlagen (Suchergebnis-Zusammenfassungen):

- AFDD: DIN VDE 0100-420, Ausgabe 2022-06 – Risikobewertung und Empfehlung, keine Einbaupflicht. Die Grenze „einphasig bis 16 A“ ist nur für ältere Ausgaben belegt und hier als Annahme übernommen.
- Überspannungsschutz: DIN VDE 0100-443/-534, in neuen Anlagen gefordert (Übergangsfrist bis 14.12.2018), keine Nachrüstforderung; Typ 1 bei Freileitung.
- Aufteilung/Reserve: DIN 18015-2 – ein auslösender RCD darf nicht alles abschalten; rund 20 % Reserve und höchstens 6 Stromkreise je 4-poligem RCD stammen aus Herstellerunterlagen, nicht aus dem Normtext.
- Löschmodul: nur Herstellerangaben (thermischer Auslöser um 175 °C, ohne Strom). Keine Norm fordert es; die App nennt es nie „fehlt“, nur „prüfen“ oder „Hinweis“.
- Breiten in TE (Hauptschalter 3, SPD 4, Löschmodul 2, FI/LS 2) sind Annahmen fürs Bild.

„passt“ bedeutet: Baustein ist eingeplant – nicht: Anlage erfüllt die Norm.

**Fehler behoben:** Ein einzelnes Gerät aus dem Baukasten (ohne Namen) wurde wie die leere Startzeile behandelt und verschwand beim nächsten Knopfdruck. Baukasten-Geräte tragen jetzt das Kennzeichen `built`.

## 0.185.0 – Mess-Vorschau: Hält der Verteiler die Prüfung?

Wunsch: Der geplante Verteiler soll die Messung mit dem Installationstester mit hoher Wahrscheinlichkeit bestehen.

**Umsetzung** (`src/calc/boardPrecheck.ts`, `src/modules/ElektroBoardPrecheck.tsx`, Tests in `src/test/verteiler-messvorschau.test.tsx`): Je Stromkreis rechnet die App die erwartete Anzeige aus – Schutzleiterwiderstand `L/(κ·A)`, Schleifenimpedanz `Zv + 2·L/(κ·A)` (kalter Leiter) – und stellt sie gegen den Grenzwert für Messwerte `2/3 · 230 V / (5|10|20 · In)` (gleiche Vorgabe wie `calc/inspection.ts`). Dazu Spannungsfall gegen 3 %. Ergebnis: im grünen Bereich / knapp (über 80 % des Grenzwerts, Festlegung der App) / reicht nicht / Angabe fehlt. Bei „knapp“ und „reicht nicht“ nennt sie den nächsten Querschnitt, mit dem es passt. Neues Feld `plan.zv` (Schleifenimpedanz am Verteiler); ohne den Wert zeigt die App, wie viel am Verteiler höchstens anliegen darf.

**Bewusst keine Prozentangabe:** Die Rechnung erkennt Auslegungsfehler, keine Montagefehler (lose oder vertauschte Adern, N auf falscher Schiene, beschädigte Isolierung). Eine Zahl wie „99 %“ wäre erfunden. Stattdessen: Liste „Das zeigt nur die Messung – vorher durchgehen“ und Hinweise zu Überspannungsschutz, AFDD/FI-LS und mehreren RCD.

**Nicht geprüft:** Faktor 2/3 und die Abschaltfaktoren sind übliche Prüfwerte aus der Fachliteratur, die Normtexte wurden nicht eingesehen. Kein Vergleich mit echten Messwerten eines Installationstesters.

## 0.186.0 – Sicherung in einen Ordner, Erfassen mit dem Handy

Beide Funktionen laufen im Windows-Programm selbst (neue Dateien unter `electron/`). **Sie brauchen die neue EXE – das Update-Paket (.fosupdate) tauscht nur die App-Dateien und reicht dafür nicht.** Mit alter EXE zeigen die Karten einen Hinweis darauf.

**Sicherung in einen Ordner** (`electron/backup-core.cjs`, `src/store/folderBackup.ts`, Karte in den Einstellungen):

- Ordner frei wählbar (USB-Stick, zweite Festplatte, Netzlaufwerk); Schreibprobe beim Wählen.
- Inhalt: `FacilityOS-Sicherung/Sicherung-JJJJ-MM-TT_HH-MM-SS.json` (gleiches Format wie die Sicherungsdatei, die neuesten 10 bleiben), dazu `Fotos/<id>.jpg` und `Fotos/fotos.json`. Fotos werden nur ergänzt, nie gelöscht.
- Auslöser: 15 s nach dem Start, wenn die letzte Sicherung älter als 20 h ist, danach stündlich geprüft; Knopf „Jetzt sichern“. **Nicht beim Beenden.**
- Zurückholen: „Neueste Sicherung einspielen“ (ersetzt alle Daten, holt fehlende Fotos) und „Nur fehlende Fotos zurückholen“.
- Startseite warnt, wenn ein Ordner gewählt ist und die Sicherung älter als 3 Tage oder der Ordner nicht erreichbar ist (3 Tage: Festlegung der App).

**Erfassen mit dem Handy** (`electron/phone-core.cjs`, `src/store/phone.ts`, Karte in den Einstellungen):

- Das Programm stellt im Hausnetz eine Seite bereit (Vorgabe-Port 47781, Pfad `/h/<Code>`): „Mangel melden“ (Raum, Text, dringend, Foto) und „Zähler ablesen“ (Zähler, Stand, Datum, Notiz, Foto). Link als QR-Code in den Einstellungen.
- Meldungen landen zuerst in einem Eingang auf der Festplatte (`handy-eingang/` im Programmordner) und werden von der App genau einmal übernommen: Mangel als Aufgabe beim Raum, Zählerstand als Ablesung, Foto beim Raum bzw. Zähler. Was nicht passt (Raum gelöscht, Wert kleiner als letzter Stand) wird nicht eingetragen, sondern im Protokoll „Zuletzt vom Handy gekommen“ vermerkt.
- Schutz wie bei der FRITZ!Box-Fernbedienung: aus bis zum Einschalten, nur private Adressbereiche, geheimer Code im Link, Schreiben nur per POST mit eigenem Kopf, keine CORS-Freigabe, höchstens 30 Meldungen je Minute, Eingang höchstens 300, Foto höchstens 6 MB und nur JPEG. Die Seite kann nur anlegen und sieht nur Namen der Räume/Zähler samt letztem Stand.
- Grenzen: unverschlüsselt (http) – nur fürs eigene WLAN; funktioniert nur, solange das Programm läuft; kein Rundgang und kein Abhaken von Mängeln am Handy.

**Geprüft:** Tests in `src/test/sicherung-handy.test.tsx` (Schreiben in echte Ordner, Anfragen an den Handler, Übernahme in die App, Karten). Die Handy-Seite wurde in einem nachgestellten Handy-Browser über echtes HTTP bedient (Mangel mit Foto, Zählerstand). **Nicht geprüft:** das Zusammenspiel in der gebauten EXE unter Windows (Ordner-Dialog, Firewall-Abfrage, Netzlaufwerk), ein echtes Handy im WLAN, sehr große Datenbestände.

## 0.187.0 – Rundgang und „Erledigt“ am Handy

Die Handy-Seite hat einen dritten Reiter **Rundgang**: Räume in Rundgang-Reihenfolge (wie am Rechner), Filter nach Bereich, Zähler „x von y heute angesehen“. Je Raum: offene Mängel mit Knopf „Erledigt“, „Angesehen ✓“ (setzt „zuletzt angesehen“, ohne offene Mängel wird der Raum wieder „in Ordnung“) und „Mangel melden“ mit vorgewähltem Raum.

- Neue Wege `/erledigt` und `/geprueft` in `electron/phone-core.cjs`; nur für Räume und offene Mängel, die die App gemeldet hat. Übernahme in `src/store/phone.ts` (`toggleRoomTask`, `checkRoom`); ein doppeltes „Erledigt“ öffnet den Mangel nicht wieder.
- Die Seite sieht jetzt zusätzlich die Texte der offenen Mängel und das Datum „zuletzt angesehen“. Der Sicherheitshinweis in den Einstellungen nennt das.
- Version 0.186.0 wurde nicht als EXE gebaut (der Bau wurde von diesem Stand abgelöst); Sicherungsordner und Handy-Erfassung gibt es ab der EXE 0.187.0.

Geprüft wie bei 0.186.0 (Tests, nachgestellter Handy-Browser über echtes HTTP: Erledigt und Angesehen). Nicht geprüft: gebaute EXE unter Windows, echtes Handy im WLAN.

## 0.188.0 – Handy sammelt ohne Empfang

Wunsch: Im Keller gibt es kein WLAN. Die Handy-Seite merkt sich Meldungen jetzt auf dem Handy und reicht sie nach.

- Kommt keine Antwort vom Rechner (kein Empfang, Zeitüberschreitung 12 s, „zu viele Meldungen“), legt die Seite die Meldung in eine Warteschlange auf dem Handy (IndexedDB des Browsers, mit Foto). Oben steht dann fest „n Meldungen warten auf Empfang“ mit Knopf „Jetzt senden“.
- Gesendet wird von selbst: sobald das Handy wieder Netz meldet, wenn die Seite wieder in den Vordergrund kommt, alle 20 s und beim nächsten Öffnen der Seite. Die Warteschlange übersteht das Schließen und Neuladen der Seite.
- Der Rundgang zeigt wartende Haken und Erledigt-Meldungen schon als erledigt an. Räume, Zähler und offene Mängel vom letzten Laden bleiben auf dem Handy gemerkt.
- Jede Meldung trägt eine Kennung und die Uhrzeit vom Handy. Der Rechner trägt eine doppelt gesendete Meldung nur einmal ein und übernimmt die Handy-Uhrzeit, wenn sie nicht in der Zukunft liegt und höchstens 14 Tage alt ist.
- Lehnt der Rechner eine nachgereichte Meldung ab (Raum gelöscht, Zählerstand inzwischen kleiner als der letzte), zeigt das Handy sie unter „Nicht übernommen“.
- Mengenbegrenzung auf 60 Meldungen je Minute angehoben, damit eine lange Warteschlange zügig durchgeht.

**Grenzen:** Die Seite selbst lässt sich ohne Empfang nicht neu öffnen – sie muss vorher im WLAN geladen sein und offen bleiben (eine echte Offline-App verlangt eine verschlüsselte Verbindung, die es im Hausnetz ohne Zertifikat nicht gibt). Verwirft das Handy den Browser-Speicher (privater Modus, „Websitedaten löschen“), sind wartende Meldungen weg; im privaten Modus warnt die Anzeige „diese Seite nicht schließen“. Die Liste der bereits angenommenen Kennungen lebt nur, solange das Programm läuft.

**Geprüft:** nachgestellter Handy-Browser über echtes HTTP – Verbindung getrennt, drei Meldungen gesammelt, nach Rückkehr von selbst gesendet; Senden blockiert, Seite neu geöffnet, Meldung nachgereicht. **Nicht geprüft:** echtes iPhone/Android (insbesondere, wie lange Safari eine Seite im Hintergrund hält), gebaute EXE.

## 0.189.0 – Sicherung und Handy-Erfassung Schritt für Schritt

Ziel: Beide Funktionen soll auch jemand einrichten können, der das Programm zum ersten Mal sieht.

- **Daten sichern** (Einstellungen): Ampel-Satz oben („Noch nicht gesichert" / „Alles gesichert" / „Sicherung ist alt" / „Ordner nicht erreichbar"), darunter zwei nummerierte Schritte mit je einem großen Knopf. Zurückholen und Abschalten liegen eingeklappt unter „Daten zurückholen oder abschalten".
- **Mit dem Handy erfassen** (Einstellungen): drei Schritte – Einschalten, Handy-Kamera auf das Bild halten, Ausprobieren. Adresse, Anschluss-Nummer, „Zugang erneuern" und Fehlersuche liegen eingeklappt unter „Es klappt nicht?".
- **Startseite**: Hinweis, solange keine Sicherung eingerichtet ist; er führt direkt zur Karte und lässt sich wegklicken.
- **Räume, Rundgang, Zählerstände**: Knopf „Mit dem Handy erfassen", der direkt zur Karte springt (nur in der Windows-EXE sichtbar).
- Keine Änderung an der Logik; die Bedienung im Electron-Teil ist unverändert.

Geprüft: Typprüfung, 1494 automatische Tests, Bildschirmfotos mit nachgestelltem Windows-Teil im Browser. **Nicht** geprüft: die fertige EXE unter Windows und ein echtes Handy.

## 0.190.0 – Einstellungen als Übersicht, Druck-Reiter aufgeräumt

Ziel: weniger auf einmal zeigen, mehr führen.

- **Einstellungen** beginnen mit der Frage „Was möchtest du einstellen?" und sieben Kacheln (Aussehen, Daten sichern, Handy verbinden, Programm aktualisieren, Meine Firma, Laser-Messgerät, Für Fachleute). Ein Klick zeigt nur diesen Bereich, „Alle Einstellungen" führt zurück. Adresse: `/einstellungen?zeige=<bereich>`; Hinweise aus dem Programm (Update, Sicherung, Handy) springen direkt in den passenden Bereich.
- **Drucken & Etiketten**: vier Hauptreiter in einfachen Worten (Etikett drucken, Fertige Etiketten, Selbst gestalten, Mein Drucker). „Bänder & Rollen", „Druckaufträge" und „Welche Drucker gehen?" stehen als ruhige zweite Zeile darunter. Die Adressen (`?reiter=…`) sind unverändert.
- Keine Änderung an Daten oder Rechenlogik; reine Web-Änderung, das Update-Paket genügt.

Geprüft: Typprüfung, 1496 automatische Tests, Bildschirmfotos im Browser. Nicht geprüft: die fertige EXE unter Windows.

## 0.191.0 – Kachel-Übersicht auf allen Seiten mit Reitern

Das Muster der Einstellungen gilt jetzt programmweit: Eine Seite mit mehreren Bereichen beginnt mit einer Frage und großen Kacheln (Symbol, Name, ein Satz Erklärung). Erst nach der Wahl erscheint der Inhalt, daneben der Knopf „Übersicht" und die Reiter zum schnellen Wechseln.

- Umsetzung im gemeinsamen Bauteil `Tabs` (`src/ui/components.tsx`) über die Angabe `menu="Frage"`; Reiter können `hint` und `icon` tragen. Der Inhalt bleibt eingehängt und wird nur per CSS verborgen (`.area-menu ~ *`), an der Logik der Seiten ändert sich nichts.
- Wer gezielt kommt (Adresse mit Zusatz wie `?reiter=…`, `?geraet=…`), sieht sofort den Inhalt.
- Umgestellt (17 Seiten): Elektro, Zählerstände, Schlüssel & Ausleihe, Inventar, Drucken & Etiketten (wieder sieben Bereiche, jetzt als Kacheln), Haustechnik, Hausmeister-Plan, Internet & Hausnetz, Boden/Wand, Fahrzeug-Diagnose, Gewinde & Schrauben, Nachschlagen, Möbelbau, Kühlprotokoll, Holzverbindungen, Metall & Mechanik, Bau.
- Bewusst unverändert: Umschalter mit nur zwei Reitern, Reiter innerhalb eines Bereichs (Elektro-Schnelltest, Lager im Inventar) und die Projektansicht.
- Noch offen: Seiten ohne Reiter, die nur aus vielen Karten untereinander bestehen (z. B. Räume & Mängel, Rundgang, Trockenbau).

Geprüft: Typprüfung, 1497 automatische Tests, im Browser alle 17 Seiten (Kacheln sichtbar, kein Inhalt darunter, keine Fehler). Nicht geprüft: die fertige EXE unter Windows.

## 0.192.0 – Räume & Mängel als Übersicht, einfachere Namen

- **Räume & Mängel** (Seite ohne Reiter) beginnt jetzt ebenfalls mit Kacheln: Offene Mängel, Alle Räume, Raum anlegen, Etagen, Türschilder. Neues Bauteil `Areas` in `src/ui/components.tsx`: alle Bereiche bleiben eingehängt, die nicht gewählten sind per CSS verborgen (`.area-off`), Eingaben gehen beim Wechsel nicht verloren. Der Sprung „offene Mängel" (`?ansicht=maengel`) öffnet direkt die Mängelliste.
- **Elektro**: Bereichsnamen in einfacher Sprache – „Schnelltest: in Ordnung?", „Prüfprotokolle", „Serielle Geräte", „Kabel auslegen", „LED-Licht planen". Adressen (`?reiter=…`) unverändert.
- Geprüft und bewusst nicht geteilt: Rundgang, Trockenbau, Unterkonstruktion, Bohren, Messen, Profil biegen, Fehlersuche. Diese Seiten führen bereits in nummerierten Schritten von oben nach unten; ein Aufteilen in Kacheln würde den Ablauf zerreißen.

Geprüft: Typprüfung, 1497 automatische Tests, Räume-Seite im Browser (leer, mit einem Raum, Wechsel der Bereiche). Nicht geprüft: die fertige EXE unter Windows.

## 0.193.0 – Grundriss-Planer (Boden/Verlegemuster) Schritt für Schritt

- Der Grundriss-Planer unter „Boden & Terrasse" zeigt statt einer langen Seite immer nur einen von drei Schritten: **1 Raum**, **2 Muster**, **3 Material**. Oben eine Schrittleiste zum Springen, unten „Zurück" und „Weiter: …".
- In Schritt 3 liegen die selten gebrauchten Felder (Paketgröße, Kleber- und Fugenverbrauch, Sockel) eingeklappt unter „Feinheiten einstellen".
- Sichtbare Eingabefelder je Schritt: 10 / 8 / 6 statt vorher 32 auf einmal. Rechenlogik unverändert; alle Schritte bleiben eingehängt, beim Drucken erscheint weiterhin alles.
- Noch nicht umgestellt: die Einzelraum-Rechner (Parkett, Fliesen), Holzterrasse und Wand – dort steht weiterhin alles untereinander.

Geprüft: Typprüfung, 1497 automatische Tests (kein eigener neuer Test für die Schrittleiste), Durchklicken der drei Schritte im Browser. Nicht geprüft: die fertige EXE unter Windows.

## 0.194.0 – Muster-Vergleich im Grundriss-Planer

Anlass: Der Planer soll besser sein als vergleichbare Online-Bodenplaner (Vergleichsmaßstab des Nutzers: floorplanning.app; deren Funktionsumfang nur aus Suchergebnissen bekannt, die Seite selbst wurde nicht geöffnet).

- Schritt 2 „Muster" zeigt alle Muster des gewählten Belags nebeneinander als kleine Pläne im eigenen Grundriss, je mit Stückzahl (inkl. Reserve) und Zahl der Zuschnitte. Bei Fliesen, Dielen und Platten zusätzlich jeweils diagonal. Antippen übernimmt Muster und Verlegerichtung.
- Kennzeichnung „am wenigsten Material" am Muster mit der kleinsten Stückzahl (nur wenn sich die Zahlen unterscheiden).
- Gerechnet mit der vorhandenen, getesteten Funktion `layPattern`, gleiche Maße, Raster mittig; nur solange Schritt 2 offen ist.
- Test: `src/test/boden-schritte.test.tsx` (Schrittwechsel, Vergleich übernimmt Muster und Stückzahl).

Was der Vergleichsmaßstab laut Suchergebnis kann und FacilityOS nicht: Grundriss aus Foto oder DXF übernehmen. Was FacilityOS darüber hinaus hat: Einkaufsliste mit Kleber/Fugenmörtel/Sockel, Übergabe ans Projekt, Laser-Aufmaß, 3D-Ansicht, Betrieb ohne Internet und ohne Konto.

Geprüft: Typprüfung, 1499 automatische Tests, Vergleich im Browser angeklickt. Nicht geprüft: die fertige EXE unter Windows.

## 0.195.0 – Plan-Foto als Zeichenvorlage, Schritt „Raum" aufgeräumt

- **Foto vom Plan hinterlegen** (Grundriss-Planer, Schritt 1): ein Foto oder Bild eines Grundrisses liegt halb durchsichtig unter der Zeichnung. Drei geführte Schritte: (1) Größe festlegen – zwei Punkte mit bekanntem Abstand antippen und die echte Länge eintragen, (2) Foto verschieben und Deckkraft einstellen, (3) Räume darüberlegen.
- Rechnung in `src/calc/underlay.ts` (`calibrate`: skaliert um den ersten Punkt, weist deckungsgleiche Punkte, fehlende Länge und unglaubwürdige Größen zurück), Tests in `src/calc/underlay.test.ts`.
- Das Bild liegt im vorhandenen Foto-Speicher (Besitzer `boden-plan-foto`) und geht damit in die Ordner-Sicherung ein; Lage und Größe stehen im Planer-Stand (`under`). Ein Foto je Planer; ein neues ersetzt das alte.
- Das Foto ist nur eine Zeichenhilfe: Räume werden **nicht** automatisch erkannt, und DXF-Dateien werden nicht gelesen.
- **Aufgeräumt**: „Position X/Y" je Raum eingeklappt unter „Lage genau eintragen", der lange Hinweistext eingeklappt unter „Tipps", kürzerer Einleitungssatz.

Geprüft: Typprüfung, 1505 automatische Tests; im Browser mit einem gezeichneten Testplan (6-m-Wand angetippt → Bild danach 8000 mm breit, Wand 6000 mm; verschieben; nach Neuladen noch da; entfernen). Nicht geprüft: echtes Handyfoto mit Verzerrung, Bedienung mit dem Finger, die fertige EXE unter Windows.

## 0.196.0 – Wand in 3D, Wandplaner Schritt für Schritt

- **Wand in 3D** (`src/ui/Wall3D.tsx`): Die belegte Wand als drehbares Modell – jede Fliese bzw. jedes Paneel aus dem Wandplan, Türen/Fenster/Aussparungen als Öffnungen, davor ein Stück Boden, je nach Blickrichtung die linke oder rechte Nachbarwand. Eigene Projektion wie beim Boden (`Plan3D`), keine Bibliothek. Reine Ansicht: gezeichnet werden genau die Stücke des 2D-Plans.
- **Wandplaner** in vier Schritten mit Leiste und „Weiter"/„Zurück": Wand · Türen & Fenster · Muster · Ansicht & Material.
- Tests: `src/test/wand-3d.test.tsx` (Malreihenfolge, Maße, Nachbarwand je Blickrichtung, gekappte Öffnung, gleiche Stückzahl in 2D und 3D).
- Nicht enthalten: ein ganzer Raum mit mehreren belegten Wänden auf dem Grundriss, Fugenfarbe/Materialbilder, Muster-Vergleich für die Wand.

Geprüft: Typprüfung, 1510 automatische Tests, im Browser angesehen und gedreht. Nicht geprüft: Drehen mit dem Finger, die fertige EXE unter Windows.

## 0.197.0 – 3D-Wand räumlich eindeutig

Rückmeldung: Das Modell wirkte flach und kippte optisch (mal Ecke nach innen, mal nach außen). Ursache: Parallelprojektion ohne Tiefenhinweise.

- **Fluchtpunkt-Perspektive** statt Parallelprojektion: Entferntes wird kleiner.
- **Wanddicke** sichtbar: Oberkante der Wand und der Nachbarwand, Stirnseite der Nachbarwand.
- **Öffnungen mit Tiefe**: Laibungen links/rechts/oben, Fensterbank bzw. durchlaufender Boden, dunkler Durchblick bei Türen, helles Glas bei Fenstern – alles auf die Öffnung beschnitten (`clipPath`).
- **Licht und Schatten**: Schattenstreifen am Wandfuß, leichter Helligkeitsverlauf über die Wand, helle Fugenlinien zwischen den Stücken.
- `wallFaces` liefert jetzt `{ faces, clips }`; Tests in `src/test/wand-3d.test.tsx` angepasst (Perspektive, Dicke, Beschnitt).

Geprüft: Typprüfung, 1510 automatische Tests, im Browser von links und rechts angesehen. Nicht geprüft: Drehen mit dem Finger, die fertige EXE unter Windows.

## 0.198.0 – 3D-Wand wie im CAD

- **Frei drehen und kippen:** Im 3D-Modell der Wand dreht waagerechtes Ziehen, senkrechtes Ziehen kippt die Ansicht (von fast waagerecht bis fast von oben).
- **Feste Ansichten:** Knöpfe „Von vorn", „Schräg links", „Schräg rechts", „Von oben".
- **Zoom:** Größer/Kleiner-Knöpfe; im vergrößerten Bild lässt sich der Ausschnitt mit Pfeilknöpfen verschieben.
- **Maße am Modell:** Breite und Höhe der Wand stehen direkt an der Zeichnung.
- **Farbe und Fuge:** Farbvorschläge für Fliese/Holz und (bei Fliesen) für die Fuge. Reine Darstellung im 3D-Modell – keine Produktfarben, kein Einfluss auf Mengen; der 2D-Plan markiert weiter die Zuschnitte.
- Technik: `wallFaces` nimmt den Kippwinkel entgegen und liefert die Maßbeschriftungen; `WallState.tileColor/groutColor` werden beim Laden geprüft (nur `#rrggbb`).
- Geprüft: Typprüfung, automatische Tests, Bildschirmfotos im Browser (Maus). Nicht geprüft: fertige EXE unter Windows, Bedienung mit dem Finger am Touchscreen.

## 0.199.0 – Ganzer Raum in 3D

- **Grundriss-Planer, Schritt 2:** „Ganzer Raum in 3D" zeigt den Boden mit Belag und alle Wände des Grundrisses in einem Modell (eigene Projektion mit Fluchtpunkt, `src/ui/Room3D.tsx`).
- **Wände mit belegen:** Die Wände übernehmen Muster, Format, Farbe und Fugenfarbe aus „Wand: Fliesen & Paneele"; Raumhöhe = dort eingetragene Wandhöhe. Abschaltbar; bei Terrassenplatten nicht angeboten.
- **Tür und Fenster:** Auswahl, in welcher Wand die Öffnungen aus dem Wand-Planer sitzen (Abstand von links wie von innen gesehen). Öffnungen, die nicht auf die Wand passen, werden weggelassen und das wird dazugeschrieben.
- **Bedienung wie im CAD:** rundum drehen, kippen, Zoom, Ausschnitt schieben, Blick aus vier Ecken und von oben, Wandlängen am Modell. Wände zwischen Betrachter und Raum werden weggelassen (niedriger Sockel bleibt).
- Teilstücke einer geraden Wand (Naht zwischen zwei Raumteilen) werden zu einer Wand zusammengefasst.
- **Nur Ansicht:** keine Mengen für die Wände – die rechnet weiterhin der Wand-Planer je Wand. Gerechnet wird das Modell erst beim Aufklappen.
- Grenzen: Zeichenreihenfolge nach Entfernung – bei stark verwinkelten Räumen können sich Wände im Bild falsch überdecken. Öffnungen sind flach dargestellt (ohne Laibung).
- Geprüft: Typprüfung, automatische Tests, Bildschirmfotos im Browser (Maus). Nicht geprüft: EXE unter Windows, Touch-Bedienung.

## 0.200.0 – Raum: Türen und Fenster je Wand, Material für alle Wände

- **Türen und Fenster je Wand:** Unter dem 3D-Raum hat jede Wand eine eigene Zeile mit „+ Tür" und „+ Fenster" (Abstand von links, Breite, Höhe, bei Fenstern Unterkante über Boden). Die Wandnummern stehen am Modell („Wand 1 · 4,80 m"). Gespeichert in `PlannerState.wallOpenings` (Schlüssel = Wandnummer). Ältere Stände mit „einer Tür-Wand" werden weiter angezeigt.
- Passt eine Öffnung nicht in die Wand, steht der Fehler an dieser Wand; sie wird nicht stillschweigend weggelassen.
- **Material für alle Wände (Schritt 3):** eigene Einkaufsliste „Wände des Raums" mit Tabelle je Wand (Länge, Belagsfläche, Stück inkl. Reserve) und Summe. Fliesen: Kleber, Fugenmörtel, Kreuze, Silikon mit den Formeln und Verbrauchswerten des Wand-Planers; Paneele: Stück, Pakete, Leisten.
- Rechnung in `mergeWallLayouts` (calc/wallLayout.ts, eigener Test): jede Wand wird für sich gelegt, Stückzahlen/Flächen/Anschlusslängen werden addiert; eine gemeinsame Raumecke zählt als eine Fuge (Höhe einmal abgezogen).
- Grenzen: Reststücke werden nicht von Wand zu Wand weiterverwendet (Ergebnis eher zu hoch). Alle Wände haben denselben Belag und dieselbe Höhe. Die Wandnummern hängen am Grundriss – nach Änderungen am Grundriss Öffnungen prüfen.
- Geprüft: Typprüfung, automatische Tests, Bildschirmfotos im Browser. Nicht geprüft: EXE unter Windows, Touch-Bedienung.

## 0.201.0 – Verteiler planen: fünf Schritte, Übersichtsplan, Beschriftungsstreifen

Vergleichsmaßstab war die Verteiler-Software eines Herstellers (laut dessen Angaben: Verteiler bestücken, Stromlaufplan, Aufbauplan, Stückliste, Beschriftung). Übernommen wurde der Funktionsumfang, nicht Aussehen, Namen oder Produktdaten. Grundlage sind nur Suchergebnisse – die Software selbst wurde nicht geöffnet.

- **Fünf Schritte statt einer langen Seite** (`data-board-steps`): 1 Bedarf · 2 Bestücken · 3 Stromkreise · 4 Prüfen · 5 Unterlagen. Ein leerer Verteiler beginnt bei 1, ein bestückter bei 2. Inhalte bleiben eingebaut und werden nur am Bildschirm ausgeblendet (Druck zeigt alles).
- **Übersichtsplan (einpolig)** – neu: Zuleitung, Geräte im Einspeisefeld, je Fehlerstromschutz die Sicherungen mit Nummer, Gerät, Außenleiter, Leitung und Verbraucher. Vereinfachte Kästchen, ausdrücklich **kein Stromlaufplan nach Norm**; N und PE nicht gezeichnet.
- **Beschriftungsstreifen** – neu: je Hutschienenreihe ein Streifen in Originalgröße (mm) passend zu den Plätzen aus dem Baukasten, mit 50-mm-Kontrollmaß. Breite je Platz (Vorgabe 17,5 mm) und Höhe (Beispiel 10 mm) sind Eingaben zum Nachmessen – Abdeckstreifen sind je Hersteller verschieden.
- Rechenlogik getrennt in `calc/boardDocs.ts` (`labelStrips`, `singleLine`, `placeLines`, `deviceText`) mit eigenem Test.
- Vorhanden waren bereits: Bedarfs-Assistent, Baukasten (Aufbau), Meister-Check, Mess-Vorschau, Verlegeplan, Materialliste, Etikettendruck.
- Was die Herstellersoftware hat und FacilityOS nicht: Artikelnummern und Produktdaten eines Herstellers, echte Gehäuse- und Zählerschrankkonfiguration, normgerechter Stromlaufplan.
- Geprüft: Typprüfung, automatische Tests, Bildschirmfotos im Browser. Nicht geprüft: EXE unter Windows; **Ausdruck der Streifen auf Papier (Maßhaltigkeit) nicht nachgemessen**.

## 0.202.0 – Verteiler: Gehäuse-Prüfung, eigene Artikelangaben, Plan mit Schaltzeichen

Die drei Punkte, die im Vergleich mit der Herstellersoftware noch fehlten – jeweils so weit, wie es ohne erfundene Daten geht.

- **Gehäuse (Schritt 2):** Reihen des Verteilerkastens wählen (1–6); `caseFit` (calc/boardDocs.ts) prüft gegen das Schema aus dem Baukasten: passt / zu klein, Plätze gesamt, belegt, frei in Stück und Prozent. Gespeichert als `Board.caseRows`. Keine Gehäusetypen oder -maße eines Herstellers.
- **Hersteller und Artikelnummer (Schritt 5, Material):** Eingabefelder je Materialzeile (`Board.articles`). Das Programm belegt nichts vor und schlägt keine Nummern vor; Eingetragenes steht in Liste und Ausdruck.
- **Übersichtsplan „Mit Schaltzeichen":** umschaltbar neben der Kästchen-Ansicht. Schaltglied mit Kreuz und Auslösern = Leitungsschutzschalter, mit Ring = Fehlerstromschutz (auch FI/LS), Schrägstrich mit Zahl = Pole. An DIN EN 60617 **angelehnt und vereinfacht, nicht normgeprüft** – so steht es auch unter dem Plan.
- Bewusst nicht gebaut: Zählerschrank-Konfiguration (hängt an VDE-AR-N 4100 und den TAB des Netzbetreibers – ohne geprüfte Quelle keine Vorgaben), Produktkatalog mit echten Artikelnummern, allpoliger Stromlaufplan.
- Geprüft: Typprüfung, automatische Tests, Bildschirmfotos im Browser. Nicht geprüft: EXE unter Windows, Ausdruck auf Papier. Die Schaltzeichen wurden nicht gegen den Normtext abgeglichen.

## 0.203.0 – Verteiler: allpoliger Stromlaufplan und 3D-Ansicht

- **Stromlaufplan (allpolig)** in Schritt 5: alle Leiter einzeln. Schienen L1, L2, L3, N oben, PE-Schiene unten (gestrichelt). Hauptschalter dreipolig in der Zuleitung, Überspannungsschutz an allen vier Schienen mit Ableitung nach PE, jeder RCD vierpolig mit Summenstromwandler-Ring und eigenen Abgangsschienen, jeder Stromkreis mit Schutzschalter je Außenleiter, eigenem N (vom N seines RCD) und PE; Klemmen L/N/PE beschriftet. FI/LS mit Ring über L und N. Punkt = Verbindung, Kreuzung ohne Punkt = keine. Lange Pläne brechen in Zeilen um; die Schienen laufen links weiter.
- Rechenlogik getrennt in `calc/boardWiring.ts` (Gruppen, Spuren, Umbruch, Klemmen) mit eigenem Test; Zeichnung in `modules/ElektroBoardWiring.tsx`.
- Warnhinweis, wenn Stromkreise ohne Fehlerstromschutz direkt an den Hauptschienen hängen (Verweis auf den Meister-Check).
- **3D-Ansicht des Verteilers** in Schritt 2 (`ui/Board3D.tsx`, eigene Projektion): Gehäuse, Hutschienen, Geräte als Körper mit Schalthebel je Pol, Prüftaste am RCD, Außenleiter-Punkt, Nummer und Nennstrom; Abdeckung ein-/ausblendbar; drehen, kippen, Zoom, feste Ansichten. Reihenzahl aus dem Baukasten bzw. dem gewählten Gehäuse.
- Ehrliche Grenzen: Schaltzeichen an DIN EN 60617 angelehnt und vereinfacht, **nicht normgeprüft und nicht gegen den Normtext abgeglichen**. Der Plan zeigt Verbindungen, nicht die Leitungsführung im Kasten; Löschmodul, Klemmenbezeichnungen, Hilfskontakte fehlen. Außenleiter = Vorschlag der Lastverteilung. 3D-Geräte sind schematisch (ein Platz 17,5 mm breit gezeichnet), keine Herstellerformen oder -maße.
- Geprüft: Typprüfung, automatische Tests, Bildschirmfotos im Browser. Nicht geprüft: EXE unter Windows, Ausdruck, Durchsicht durch eine Elektrofachkraft.

## 0.204.0 – Verteiler in 3D: Leitungen und realistischere Geräte

- `src/ui/Board3D.tsx`: Leitungen bei abgenommener Abdeckung (Abgang je Pol der Leitungsschutzschalter im rechten Kanal, Zuleitung L1/L2/L3/N je FI-Schalter im linken Kanal, kreuzungsfrei sortiert), abschaltbar über „Leitungen zeigen".
- Geräte: Klemmschrauben je Pol, Hebel in Mulde (mehrpolig mit Brücke), Schaltstellungsanzeige, Beschriftungsfeld, Farbmarke des Außenleiters; FI mit breitem Hebel, gelber Prüftaste „T" und „30 mA"; Überspannungsschutz als Steckmodule mit Sichtfenster; Phasenschiene je Gerätegruppe; Klemmleisten N und PE.
- Grenzen: Veranschaulichung, kein Verdrahtungsplan. N und PE der einzelnen Stromkreise sind nicht einzeln gezeichnet; Geräteform ist keinem Hersteller nachgebildet; Aderfarben nach üblicher Kennzeichnung (braun/schwarz/grau, blau, grün-gelb als grün dargestellt), nicht gegen Normtext geprüft.
- Geprüft: Tests (`verteiler-3d-plan.test.tsx`) und Sichtprüfung im Browser. Nicht geprüft: EXE unter Windows, Touch-Bedienung.

## 0.205.0 – Leitungen im 3D-Verteiler neu verlegt

- `src/ui/Board3D.tsx`: Adern mit ausgerundeten Biegungen, dunklem Rand und Glanzlicht; nebeneinander im Raster (2,7 mm) als Bündel, bei vielen Adern in mehreren Lagen. Außenleiter laufen vom Hauptschalter (falls vorhanden) zu den FI-Schaltern, sonst von oben; Einspeisung von oben in den Hauptschalter, wenn er in der obersten Reihe sitzt.
- Grenzen wie 0.204.0: Veranschaulichung, kein Verdrahtungsplan. Geprüft: Tests und Sichtprüfung im Browser; nicht geprüft: EXE unter Windows.

## 0.206.0 – Katzen-Überraschungen (orange Katze)

- `src/ui/CatLayer.tsx` (+ `katze.test.tsx`), eingebunden in `Layout.tsx`. Reine Zierde, keine Daten, im Druck unsichtbar (`no-print`).
  1. „miau" oder „katze" tippen (nicht in einem Eingabefeld): Katze läuft unten durchs Bild.
  2. Fünfmal schnell aufs Logo: Katze schaut unten rechts hervor („Miau!"), antippen = „Schnurr …".
  3. Zwischen 22 und 5 Uhr schläft sie unten in der Seitenleiste.
- Bei „weniger Bewegung" und im Sparmodus (`data-lite`) steht die Katze still, statt zu laufen.
- Eigene Zeichnung (SVG), keine bekannte Figur.

## 0.207.0 – Die Katze heißt Klops

- `CatLayer.tsx`: Name „Klops" in Sprechblase („Miau! Ich bin Klops." / „Klops schnurrt …"), Beschriftung und Hinweistext; „klops" tippen ruft sie ebenfalls.

## 0.208.0 – Klops-Auftritte je Bereich

- `CatLayer.tsx`: fünfmal schnell auf einen Bereich der Seitenleiste tippen (Überschrift oder Eintrag darunter) → Klops erscheint unten rechts mit passendem Bild und Spruch; antippen schickt ihn weg, sonst verschwindet er nach 8 s.
- Sieben Auftritte (`CAT_SCENES`): Sanitär & Heizung (auf dem Heizkörper), Elektro (statisch aufgeladen), Holz (in der Kiste), Boden/Wand/Decke (Pfotenabdrücke), Metall & Fahrzeug (auf der Motorhaube), Geräte & Lager (schiebt Becher vom Regal), Wissen (liegt auf dem Buch). Reine Zierde, im Druck unsichtbar.

## 0.209.0 – Klops trägt etwas Passendes

- `CatLayer.tsx` (`CAT_WEAR`, `Wear`): Lesebrille bei „Wissen", Sonnenbrille auf der Motorhaube, gelber Bauhelm bei „Boden, Wand & Decke", Schlafmütze auf dem Heizkörper. Reine Zierde.

## 0.210.0 – Design „Handgemacht" (neuer Standard)

- Siebtes Design `hand` in `looks.ts` / `styles.css` (Abschnitt am Dateiende): kariertes Papier, Tinte-Ränder mit leicht ungleichen Ecken, fester versetzter Schatten, Knöpfe wie Stempel, Textmarker für Seitenüberschrift und aktiven Menüpunkt; dunkel als Tafel mit Kreidegelb. Eigenes Logo `public/logos/hand.svg`, Symbole `electron/icons/hand.{png,ico}`.
- Überschriften in einer Handschrift, **die das System mitbringt** (Windows: Segoe Print / Ink Free, Apple: Noteworthy); sonst die normale Schrift. Keine Schriftdatei mitgeliefert.
- Standard: neue Installationen starten mit „Handgemacht"; wer noch beim alten Standard „Professionell" war, wird einmalig umgestellt (`pickLook`, Merker `lookSeen: 2`). Alle anderen Designs bleiben wählbar (Einstellungen → Darstellung).
- Geprüft: Tests (`designs.test.tsx`, Kontrast ≥ 4,5:1) und Sichtprüfung hell/dunkel im Browser unter Linux – dort ohne die Windows-Handschrift. Nicht geprüft: Aussehen mit Segoe Print unter Windows, EXE.

## 0.211.0 – Geheimer Katzenmodus

- `CatLayer.tsx` (`catMode`, `useCatMode`, Schlüssel `wp.katzenmodus`): Ein/Aus durch Tippen von „katzenmodus" (außerhalb von Eingabefeldern) oder zehnmal schnell aufs Logo. Bleibt über Neustarts gemerkt.
- Im Modus: oranger Akzent, Pfotenmuster im Hintergrund, Pfotenabdruck bei jedem Tippen/Klicken, Klops wohnt wach in der Seitenleiste (nachts schlafend) und läuft alle drei Minuten durchs Bild. Reine Zierde, nur Bildschirm, kein Einfluss auf Daten oder Druck.

## 0.212.0 – Mängel per QR-Aufkleber, Verbrauch je Jahr, Notfallkarte

- **QR-Aufkleber je Raum** (Einstellungen → Handy-Erfassung, nur im Windows-Programm): pro Raum ein Aufkleber zum Ausdrucken. Wer ihn scannt, landet auf der vorhandenen Handy-Seite – der Raum ist schon gewählt, die Mängel-Meldung offen. Die Handy-Seite (`electron/phone-core.cjs`) liest dafür `#raum=<id>`. Kein neuer Server, keine neue Schnittstelle. Hinweis im Programm: Der Aufkleber enthält den Zugangs-Schlüssel; „Zugang erneuern“ macht alte Aufkleber ungültig. Funktioniert nur im selben WLAN, solange das Programm läuft.
- **Verbrauch je Jahr** (Zählerstände): Tabelle je Zähler mit Jahresverbrauch, Vergleich zum Vorjahr (nur wenn beide Jahre vollständig abgelesen sind) und Kosten mit dem selbst eingetragenen Preis. Rechenlogik `yearly()` in `src/calc/meters.ts`, getestet. Monatswerte, Vorjahresstrich und „auffällig“ gab es schon.
- **Notfallkarte** (neues Modul `/notfall`, Speicher `wp.notfall`): Adresse, „Wo ist was?“ (Wasser-Haupthahn, Gas, Strom, Heizungs-Notschalter, Feuerlöscher, Verbandskasten, Sammelplatz, Schlüssel, eigene Stellen), „Wen anrufen?“ – als A4-Blatt zum Aushängen. Nichts ist vorausgefüllt; leere Zeilen erscheinen nicht. Fest gedruckt sind nur Notruf 112 und Polizei 110. Die Karte ersetzt keine Brandschutzordnung und keinen Flucht- und Rettungsplan (steht auf der Seite).
- Nicht geprüft: Scan mit einem echten Handy, gedruckter Aufkleberbogen, EXE unter Windows.

## 0.213.0 – Rohrbruch-Melder (Leck-Prüfung am Wasserzähler)

- Bei jedem Wasserzähler (kalt/warm) gibt es die Karte **„Rohrbruch-Melder (Leck-Prüfung)"**: Stand eintippen → Prüfung starten → eine Weile kein Wasser benutzen → Stand wieder eintippen. Hat sich der Zähler bewegt, meldet das Programm „Es ist Wasser geflossen" mit Menge, Hochrechnung auf 24 Stunden, Kosten (nur mit selbst eingetragenem Preis) und was jetzt zu tun ist. Der Haupthahn-Ort kommt aus der Notfallkarte, wenn er dort eingetragen ist.
- Rechenlogik `src/calc/leak.ts` (getestet), Speicher `src/store/leak.ts` (Schlüssel `wp.lecktest`, in der Datensicherung). Laufende Prüfung übersteht einen Neustart.
- **Keine Grenzwerte:** Jede Bewegung des Zählers wird gemeldet. Die Wartezeiten (mindestens 15 Minuten, empfohlen 2 Stunden) sind eine eigene Festlegung, kein Normwert.
- In der Zählerliste: „Leck-Prüfung läuft" bzw. „Leck-Verdacht", wenn die letzte Prüfung Wasserfluss gezeigt hat. Beim Hinweis „auffällig hoch" verweist ein Wasserzähler auf die Leck-Prüfung.
- **Grenze, steht auch im Programm:** Es wird keine Leitung überwacht und kein Sensor angesprochen. Das Programm schlägt nicht von selbst Alarm; es sieht nur, was abgelesen wird.

## 0.214.0 – Gefahrstoff-Etiketten (Gefahrenpiktogramme, Signalwort, H- und P-Sätze)

- Neuer Reiter **„Gefahrstoff-Etikett"** unter Drucken & Etiketten (`/drucken?reiter=gefahr`): in sieben Schritten Name, Zeichen (alle neun GHS01–GHS09), Signalwort, Gefahrenhinweise, Sicherheitshinweise, Zusatzzeilen und Behältergröße eintragen; Vorschau; Druck über die vorhandene Druckstrecke; Speichern zum Wiederdrucken (`wp.gefahrstoffe`).
- **Grundsatz: abschreiben, nicht raten.** Das Programm ordnet keinem Produkt Zeichen oder Sätze zu. Es wird übertragen, was auf dem Originalgebinde bzw. im Sicherheitsdatenblatt steht.
- Aufbau des Etiketts in `src/print/ghs.ts` (getestet): Umbruch mit den Druck-Zeichenbreiten, nichts fällt weg; passt es nicht, wird der Druck gesperrt statt gekürzt. Zeichen kleiner als das Mindestmaß → Warnung.
- Druckprüfung: ZPL/TSPL-Direktdruck wird für diese Etiketten gesperrt, weil dort keine Bilder gedruckt werden und die Zeichen fehlen würden.
- **Quellenlage – ausdrücklich nicht verifiziert** (EUR-Lex, BAuA, Wikimedia waren beim Bau nicht erreichbar):
  - Piktogramme: eigene, vereinfachte Zeichnungen, nicht die amtlichen Bilddateien.
  - H-/EUH-Sätze (90) und eine Auswahl häufiger P-Sätze (45): Wortlaut ohne Abgleich mit CLP-Verordnung (EG) Nr. 1272/2008 Anhang III/IV hinterlegt; unsichere Sätze fehlen bewusst (eigener Text möglich). Jeder Satz ist im Feld änderbar.
  - Etikettengrößen/Mindestmaß der Piktogramme je Fassungsvermögen (Anhang I 1.2.1): Richtwert, nicht abgeglichen.
  - Schwarz-Weiß-Druck: Hinweis, dass ein roter Rand vorgeschrieben ist; ob Schwarz-Weiß innerbetrieblich genügt (TRGS 201), wurde nicht geprüft.
- Offen: amtliche Piktogramm-Dateien und Wortlaut-Abgleich, sobald eine offizielle Quelle erreichbar ist.

## 0.215.0 – Gefahrstoff-Etiketten mit den richtigen Piktogrammen

- Die neun selbst gezeichneten Zeichen sind ersetzt durch die **GHS-Piktogramme der Vereinten Nationen** (GHS01–GHS09), unverändert übernommen von Wikimedia Commons, dort als gemeinfrei (Public domain) ausgewiesen. Dateien und Herkunft: `src/print/ghs-pictograms/` mit `QUELLE.md`.
- Für Schwarz-Weiß-Drucker wird nur das Rot des Rands durch Schwarz ersetzt; das Symbol bleibt unverändert.
- Damit überholt: der Hinweis „eigene, vereinfachte Zeichnungen" aus 0.214.0.
- Weiter nicht verifiziert: Bild-für-Bild-Abgleich mit Anhang V der CLP-Verordnung; Wortlaut der H-/EUH-/P-Sätze; Etikettengrößen (Richtwert); Schwarz-Weiß innerbetrieblich (TRGS 201).

## 0.216.0 – Warnschilder, Brandschutz- und Rettungszeichen (ISO 7010)

- Reiter „Gefahr & Schilder" (vorher „Gefahrstoff-Etikett") mit Umschalter: **Flasche oder Kanister beschriften** (GHS, wie 0.215.0) und **Warnschild, Brandschutz, Rettung** (`/drucken?reiter=gefahr&art=schild`).
- 41 Sicherheitszeichen nach ISO 7010: gelbe Warnzeichen (W), rote Brandschutzzeichen (F), grüne Rettungszeichen (E). Zeichen antippen, Text darunter (vorbelegt, änderbar oder leer), Breite 25–190 mm, Vorschau, Druck über die vorhandene Druckstrecke.
- Bilddateien unverändert von Wikimedia Commons, nur Lizenz „Public domain"/CC0; Liste und Herkunft in `src/print/iso7010/QUELLE.md`. Namen aus den deutschen Commons-Beschreibungen; wo keine stand, eigene Benennung (`own` in `src/print/signs.ts`).
- **Unvollständig:** 18 vorgesehene Zeichen konnten nicht geladen werden (Wikimedia drosselt die Abrufe), u. a. W007, W019, W024, W029, E004, E011, F003 – stehen in QUELLE.md. Verbots- (P) und Gebotszeichen (M) sind nicht enthalten.
- Nicht geprüft: Abgleich mit DIN EN ISO 7010 / ASR A1.3 (Bild, Benennung, Größe, Erkennungsweite, Material). Hinweis im Programm: Für vorgeschriebene Schilder ist ein Papierausdruck kein Ersatz.
- ZPL/TSPL-Direktdruck bleibt für diese Schilder gesperrt (Bild würde fehlen).

## 0.217.0 – Gefahrstoff-Etikett: passende Sätze zum Zeichen vorschlagen

- Sobald ein Gefahrenzeichen angetippt ist, erscheinen bei Schritt 4 die **dazu passenden Gefahrenhinweise** als Vorschläge (z. B. Ätzwirkung → H290, H314, H318) und bei Schritt 5 sieben **Sicherheitshinweise, die häufig auf Reinigern stehen**. Antippen übernimmt den Satz ins Etikett; übernommene Vorschläge verschwinden aus der Liste.
- Es bleibt beim Grundsatz: Das Programm trägt nichts von selbst ein. Übernommen wird, was auch auf dem Original steht.
- Zuordnung Zeichen → Sätze (`PICTO_HAZARDS` in `src/print/ghsData.ts`) nach der Systematik der CLP-Verordnung, aus dem Gedächtnis hinterlegt, nicht mit dem Verordnungstext abgeglichen. Die Auswahl der häufigen Sicherheitshinweise ist eine eigene Auswahl.

## 0.218.0 – Gefahrstoff-Etikett auf Schriftband (Endlosband)

- Schritt 7 heißt jetzt „Worauf druckst du?": Etikett (Bogen oder Rolle) oder Schriftband (z. B. P-touch) mit 24, 18 oder 12 mm.
- Band-Layout (`tapeLayout` in `src/print/ghs.ts`): Zeichen links nebeneinander, Text daneben über die ganze bedruckbare Höhe
  (gesicherter Druckbereich aus `ptouch.ts`), bei viel Text in mehreren Spalten (höchstens 60 mm breit). Die Länge ergibt sich aus dem Inhalt,
  Grenze 1 m.
- Schrift wählbar: 4 pt (Vorgabe), 5 pt, 6 pt. Eigene Auswahl, kein Normwert. 4 pt ist bei 180 dpi etwa 5 Druckpunkte Buchstabenhöhe und
  am Gerät **nicht erprobt** – die Oberfläche sagt das und rät zum Probedruck.
- Zeichen auf Band immer einfarbig (ein Schriftband hat nur eine Druckfarbe) und kleiner als der Richtwert von 16 mm; die Oberfläche
  kennzeichnet das Band als Behelf für den eigenen Betrieb (TRGS 201 nicht geprüft).
- Tests: `src/test/gefahrstoff.test.tsx` (+4). Nur im Browser und in Tests geprüft, kein echter Druck.

## 0.219.0 – Verbots- und Gebotszeichen, fehlende Schilder nachgeladen

- Neue Gruppen im Reiter „Gefahr & Schilder" → „Schild: Warnung, Verbot, Gebot, Rettung": **Verbot (rund, rot)** mit 73 Zeichen
  (P001–P074 ohne P035) und **Gebot (rund, blau)** mit 34 Zeichen (M001, M003–M026, M055–M063).
- Nachgeladen: E004, E008, E009, E011, E013, E019, E020, E022, E023, E057, E058, F003, F007, W007, W019, W022, W024, W029.
  Damit sind es 166 Zeichen (vorher 41).
- **Zwei Arten von Bilddateien** (`src/print/iso7010/`, Liste in `QUELLE.md`): 43 Originaldateien (SVG, unverändert) und
  123 gerasterte Bilder (PNG). Grund: Wikimedia hat den Abruf der Originaldateien stark gedrosselt (HTTP 429). Die PNG stammen aus
  Wikimedias eigener Bildausgabe (`thumb.php`, 1200 Punkte breit) und wurden hier auf 48 Farben reduziert (zusammen 2,7 MB).
  `signs.ts` verpackt sie in eine SVG-Hülle (`wrapPng`, Größe aus dem PNG-Kopf, `pngSize`), damit Vorschau, Druck und Druckprüfung
  unverändert bleiben. Die Vektordatei hat Vorrang, falls später beide vorliegen. Am Schild steht bei diesen Zeichen ein Hinweis
  (scharf bis etwa 10 cm Breite; 1200 Punkte auf 190 mm sind rund 160 dpi).
- Nicht enthalten: P035, M002, W030, W035, W039 (auf Commons nur CC BY-SA); M027–M054 (unter dem üblichen Dateinamen nicht gefunden).
- Deutsche Namen der P- und M-Zeichen stammen aus den Beschreibungen auf Wikimedia Commons; wo dort keiner stand, ist es eine
  eigene Übersetzung (`own`). **Nicht geprüft:** Abgleich von Bildern und Namen mit DIN EN ISO 7010 / ASR A1.3.
- Tests: `schilder.test.tsx` (Verbots-/Gebotszeichen vorhanden, gerasterte Zeichen bestehen aus genau einem PNG-Bild,
  `pngSize`/`wrapPng` lehnen Fehlerseiten und fremde Inhalte ab).
- Nicht geprüft: Start der EXE unter Windows, echter Ausdruck.

## 0.220.0 – Gefahrstoff-Schriftband: gelbes Band und großes Wort

- Schriftband-Etikett (0.218.0) erweitert: **Zeichen – große Zeile – Kleingedrucktes**. Die große Zeile besteht aus dem
  Signalwort und einem frei wählbaren Kurzwort (`HazardInput.headline`, höchstens 30 Zeichen), z. B. „Achtung / Ätzend".
  Beide Zeilen füllen zusammen die bedruckbare Bandhöhe (höchstens 26 pt). Ohne Kurzwort bleibt alles wie in 0.218.0.
- Vorschläge für das Kurzwort je gewähltem Zeichen (`HEADLINE_HINTS`): Explosiv, Entzündbar, Brandfördernd, Gas unter Druck,
  Ätzend, Giftig, Umweltgefährlich. **Eigene, umgangssprachliche Wörter – kein Wortlaut aus der CLP-Verordnung.** Für
  „Ausrufezeichen" und „Gesundheitsgefahr" gibt es bewusst keinen Vorschlag. Der Hinweis steht auch im Programm.
- **Farbe des Bands** (`tapeColor`: Gelb oder Weiß, Vorgabe Gelb): ändert nur die Vorschau (Weiß im Druckbild erscheint
  bandfarben). Gedruckt wird unverändert einfarbig schwarz.
- Tests: `gefahrstoff.test.tsx` (20 Tests). Nicht geprüft: echter Druck auf gelbem Band, Lesbarkeit der 4-pt-Schrift,
  Start der EXE unter Windows, ob das Band als Kennzeichnung nach TRGS 201 genügt.

## 0.221.0 – Schilder auf farbigem Schriftband, Gerät im Raum per Scan anlegen

**Sicherheitszeichen auf Schriftband** (`signTapeDoc` in `print/signs.ts`, Oberfläche in `PrintSigns.tsx`)
- Neuer Schritt „Worauf druckst du?": Blatt/Etikett (farbig, wie bisher) oder **Schriftband** (24/18/12 mm). Auf dem Band steht
  links das Zeichen in Bandhöhe, rechts der Text fett in 1, 2 oder 3 Zeilen (höchstens 40 pt). Länge nach Inhalt.
- **Farbe der Schrift und Farbe des Bands** wählbar (Schwarz, Weiß, Gelb, Grün, Rot, Blau). Das ändert nur die Vorschau
  (SVG-Filter `wp-tape-tint`, gleiche Schwelle wie der Rasterdruck: 150 von 255). Gedruckt wird einfarbig; die Farbe kommt
  von der Kassette. Welche Kassetten es zu kaufen gibt, behauptet das Programm nicht.
- Ist die Schrift heller als das Band (z. B. Gelb auf Schwarz, Weiß auf Grün), wird das Zeichen **umgekehrt** gedruckt
  (`ImageEl.invert`, SVG-Filter `wp-invert` in `renderSvg.ts`), damit die hellen Flächen Farbe bekommen.
- Hinweis im Programm: einfarbige Beschriftung, kein Sicherheitsschild in den vorgeschriebenen Farben.

**Gerät direkt im Raum anlegen** (`modules/rooms/RoomDeviceAdd.tsx`, eingehängt in „Geräte in diesem Raum")
- Name wählen (Vorschläge: Fernseher, Minibar …), Etikett mit dem **Handscanner** in das Scan-Feld scannen oder Nummer abtippen,
  anlegen. Das Gerät wird im Inventar angelegt (`addAsset`, Kategorie „Sonstiges") und dem Raum zugeordnet.
- Zuordnung der gescannten Nummer (`calc/gtin.ts`): gültiger Handels-Strichcode (8/12/13/14 Ziffern, Prüfziffer nach GS1) → EAN
  (wird in den Notizen abgelegt), sonst Seriennummer, dann Modell. Vorschlag, bleibt änderbar.
- **Kein automatisches Nachschlagen:** Es gibt keine eingebaute Gerätedatenbank und keine angebundene Online-Schnittstelle.
  Nach dem Anlegen erscheint die vorhandene Gerätesuche (`DeviceLookup`: Suchknöpfe für den Browser, wahlweise die
  KI-Recherche mit eigenem Schlüssel) und ein Suchknopf für die EAN (`codeSearchUrl`).
- **Nicht umgesetzt:** Strichcodes mit der Kamera lesen. Der eingebaute Kamera-Scanner liest nur QR-Codes; für Strichcodes
  wäre ein zusätzliches Programmpaket nötig.
- Tests: `schilder.test.tsx` (Band, Umkehrung, Farbwahl), `raum-geraet-scan.test.tsx`. Nicht geprüft: echter Druck auf
  farbigem Band (auch die Umkehrung), Handscanner am Gerät, Start der EXE unter Windows.

## 0.222.0 – Schrauben-Etikett: wählbar, was draufsteht (auch auf schmalem Band)

- Bisher fiel auf dem 12-mm-Band die dritte Zeile (Antrieb) stillschweigend weg, weil dort nur zwei Zeilen passen.
- Neu im Schrauben-Etikett („Schrauben, Muttern, Scheiben"), Schritt **„Was soll auf dem Etikett stehen?"**: Größe (immer),
  dazu antippbar **Antrieb (Bit)**, **Art und Kopf**, **Vorbohren**. Gilt für jedes Format; die Wahl wird gemerkt
  (`wp.schraube.angaben`).
- `packScrewLines` (`print/screwPresets.ts`) verteilt die Angaben auf die Zeilen, die das Format hergibt (`bandLines` in
  `print/library.ts`: 6 mm eine, 9/12 mm zwei, sonst drei). Reicht der Platz nicht, rückt der Antrieb neben die Größe
  („4 × 40 · TX20"), der Rest teilt sich die letzte Zeile – es fällt nichts mehr weg. Beim Wechsel der Bandbreite wird neu verteilt.
- Ist der Antrieb gewünscht, aber noch nicht gewählt, weist das Programm darauf hin.
- Selbst eingetippte Felder werden wie bisher nie überschrieben. Andere Vorlagen (Dübel, Tabelle, QR) sind unverändert.
- Tests: `schrauben-angaben.test.tsx`, `schrauben-vorauswahl.test.tsx` angepasst. Nicht geprüft: echter Druck, EXE unter Windows.

## 0.223.0 – Schrauben: mehrere Größen in einem Druckauftrag, Angaben bei jeder Vorlage

- **Mehrere Größen – je ein Etikett.** Im Schritt „Welche Größe?" gibt es die Wahl „Ein Etikett" oder „Mehrere Größen – je ein Etikett". Bei „Mehrere" bleibt jede angetippte Länge gewählt (auch über mehrere Durchmesser hinweg, höchstens 60). Unter „Drucken" stehen dann alle Etiketten als Vorschau und ein Knopf „Alle N Etiketten drucken" – ein Druckauftrag, ohne die Schraube neu auszuwählen. Gilt in „Fertige Etiketten" und in „Etikett drucken".
- Eigene Eingaben in den Textfeldern gelten beim Druck mehrerer Größen nicht; die Texte kommen aus der Auswahl. Das steht als Hinweis dabei.
- **„Was soll auf dem Etikett stehen?" bei jeder Schrauben-Vorlage** (`DESIGN_PARTS` in `src/print/screwPresets.ts`): Schraube, Schraube mit QR-Code, Dübel (Art, Bohrloch) und Sortiment (Längen, Antrieb, Art). Die Vorgabe entspricht dem bisherigen Druckbild; die Wahl wird je Vorlage gemerkt. Tabellen-Vorlagen haben feste Spalten und daher keine Wahl.
- Tests: `src/test/schrauben-angaben.test.tsx` (9).
- Nicht geprüft: Druck mehrerer Etiketten auf einem echten Drucker (Schnitt zwischen den Etiketten beim P-touch).

## 0.224.0 – Schrauben-Sammeldruck: Antrieb je Durchmesser anpassen

- Bei „Mehrere Größen – je ein Etikett" gibt es unter den gewählten Größen den aufklappbaren Punkt „Passt der Antrieb nicht bei jeder Größe? Hier je Durchmesser ändern". Je Durchmesser lässt sich die Bit-Größe bzw. Schlüsselweite abweichend wählen (z. B. Ø 4 mit TX20, Ø 5 mit TX25). Ohne Änderung gilt die Wahl aus Schritt 3.
- Die App schlägt keine Bit-Größe je Durchmesser vor – sie hängt vom Hersteller ab und steht auf der Packung.
- Beim einzelnen Etikett bleibt es bei „ändern" in Schritt 3 und dem frei änderbaren Textfeld.
- Test: `src/test/schrauben-angaben.test.tsx` (10).

## 0.225.0 – Kassette schnell wechseln (Breite und Farbe)

- Im Druckdialog jedes P-touch-Drucks steht „Eingelegte Kassette": Breite, Bandfarbe und Schriftfarbe lassen sich dort antippen (`src/print/cassette.ts`, `PrinterPanel`). Die Wahl wird im Druckerprofil gemerkt (`tapeColor`, `tapeInk`).
- Steht genau diese Breite und Farbkombination in der hinterlegten Brother-TZe-Liste, wird die Kassette zugeordnet und ihre Nummer genannt (z. B. 12 mm Schwarz auf Gelb → TZe-631). Sonst bleibt die Zuordnung leer – es wird keine Bestellnummer erfunden (z. B. Grün auf Weiß steht nicht in der Liste).
- Schrift in der Bandfarbe ist nicht wählbar. Wird noch nie eine Farbe gewählt, bleibt sie offen.
- „Schilder auf Schriftband" übernimmt Breite und Farben der eingelegten Kassette als Vorgabe; das Gefahrstoff-Band nimmt Weiß, wenn ein weißes Band eingelegt ist, sonst Gelb.
- FacilityOS liest die Farbe nicht aus dem Drucker und kann sie nicht steuern; sie kommt immer von der Kassette. Die gewöhnliche Etikett-Vorschau im Druckdialog bleibt schwarz auf weiß.
- Tests: `src/test/kassette-wechsel.test.tsx` (4).

## 0.226.0 – Kabel beschriften: Schrumpfschlauch nach Durchmesser

- Neuer geführter Weg „Kabel beschriften (Schrumpfschlauch)" auf der Startkarte von „Etikett drucken" (`/drucken?kabel=1`, `src/modules/print/PrintTube.tsx`): Außendurchmesser eintragen (oder Umfang, daraus d = U / π) → Skizze von Leitung und Schlauch → passende Schläuche → Text → Vorschau → drucken.
- Zuordnung Durchmesser → Schlauch in `src/print/cableTube.ts`: empfohlene Leitungsdurchmesser je Kassette laut Brother (HSe-211 1,7–3,2 · HSe-221 2,6–5,1 · HSe-231 3,6–7,0 · HSe-241 5,4–10,6 · HSe-251 7,3–14,3 mm). Überlappen sich die Bereiche, werden beide Schläuche angeboten. Außerhalb der Bereiche gibt es einen Hinweis statt einer Empfehlung.
- Gedruckt wird über die vorhandene Vorlage „Leitung / Kabel" in den HSe-Formaten; schmale Schläuche (5,8 und 8,8 mm) haben eine Zeile, breitere zwei. Die Länge wächst mit dem Text.
- Skizze ist schematisch, nicht maßstäblich. Keine Aussage zu Isolation, Zugentlastung oder Temperatur.
- Nicht geprüft: Druck auf HSe-Schlauch am echten PT-E560BT (Druckbereich aus der Referenz der PT-E550W-Reihe) – Hinweis steht auf der Seite.
- Tests: `src/test/kabelschlauch.test.tsx` (3).

## 0.227.0 – Kabel beschriften: Kabelart wählen, Schlauch oder Fahne

- Schritt 1 „Welches Kabel?": NYM-J, H05VV-F, H07V-K, Netzwerk (Cat.7 Verlegekabel) oder „Anderes Kabel – selbst messen". Nach der Größe steht der ungefähre Außendurchmesser dabei.
- **Die Durchmesser sind Richtwerte** (`CABLE_TYPES` in `src/print/cableTube.ts`): „ca."-Angaben aus Datenblättern (Faber, Waskönig, Lapp, Händlerangaben; Netzwerk: mehrere Hersteller), **aus Suchauszügen übernommen – die PDFs selbst waren aus der Entwicklungsumgebung nicht erreichbar und wurden nicht gelesen.** Hersteller weichen ab (NYM-J 3×1,5: 8,2 bzw. 9 mm), darum je Größe ein Bereich. Es stehen nur Größen drin, zu denen ein Wert gefunden wurde. Ein selbst gemessener Wert geht immer vor.
- Schritt 2 „Womit beschriften?": Schrumpfschlauch oder Band als Fahne. Beim Schlauch wird der kleinste vorgeschlagen, dessen Brother-Bereich den ganzen Durchmesserbereich abdeckt, mit Kassettennummer. Passt keiner, wird das Band genommen. Beim Band wird die flexible Kassette (TZe-FX, laut TZe-Liste zum Umwickeln von Kabeln) in der gewählten Breite genannt; gedruckt wird die Vorlage „Kabelfahne (beidseitig lesbar)". Für die Bandbreite gibt es keine belegte Regel – 12 mm ist nur die Vorgabe.
- Schritt 3: Bezeichnung eintippen; die zweite Zeile ist mit der Kabelart vorbelegt und überschreibbar.
- Tests: `src/test/kabelschlauch.test.tsx` (5).
- Offen: Durchmesser gegen die Original-Datenblätter prüfen; weitere Kabelarten (NYY-J, H07RN-F, kleine H07V-K-Querschnitte, Koax, Telefon) fehlen, weil keine Werte vorlagen.

## 0.228.0 – Kabelfahne mit Wickelzone, Kassette schneller wechseln, Vorschau in Bandfarbe

Anlass: Foto eines echten Drucks (Kabelfahne am NYM-Kabel) – ein Teil des Textes verschwand in der Wicklung, die zweite Zeile war winzig.

- **Kabelfahne neu** (`cableFlagDoc` in `src/print/library.ts`): [Text] [leeres Stück fürs Kabel] [Text]. Das Mittelstück ist π · d + 2 mm lang (aufgerundet, d = oberer Wert des Durchmesserbereichs) und zwischen zwei dünnen Strichen leer. Die Fahnen wachsen in 5-mm-Schritten mit dem Text; Zeilenverhältnis 1,3 : 1 statt 2 : 1.
- **Dritter Weg „Längs aufkleben"**: einfaches Etikett entlang des Kabels (Vorlage „Leitung / Kabel"); Vorgabe ist das breiteste Band bis zum halben Kabelumfang (π · d / 2, reine Geometrie), breitere Bänder bekommen einen Hinweis.
- Bandbreite auf der Kabelseite richtet sich nach der eingelegten Kassette, wenn sie für den Weg passt.
- **Kassette wechseln** (`src/modules/print/CassetteBar.tsx`): oben auf der Druckseite steht „Im Drucker eingelegt: … – Kassette wechseln"; im Druckdialog dieselbe Auswahl. Breite antippen, darunter die Farbkombinationen, die es laut TZe-Liste in dieser Breite gibt, als farbige Knöpfe (ein Antippen). Seltene Farben unter „Andere Farbe".
- **Vorschau in Bandfarbe** (`LabelPreview`): Schriftband-Vorschauen (Endlos bis 24 mm, kein Schlauch) zeigen Band- und Schriftfarbe der eingelegten Kassette, sobald eine Farbe gewählt ist – auch in „Fertige Etiketten". Schilder und Gefahrstoff-Band behalten ihre eigene Farbwahl. Gedruckt wird unverändert einfarbig; die Farbe kommt von der Kassette.
- Tests: `kabelschlauch.test.tsx` (6), `kassette-wechsel.test.tsx` (5).
- Nicht geprüft: die neue Fahne an einem echten Kabel.

## 0.229.0 – Kassetten-Knopf mit kleinem Fenster

- Statt der aufklappbaren Zeile und der langen Knopfreihen gibt es einen Kassetten-Knopf (`CassetteButton` in `src/modules/print/CassetteBar.tsx`): Kassetten-Symbol in Band- und Schriftfarbe, daneben Breite und Farbe. Er steht oben rechts auf der Druckseite (Etikett drucken, Fertige Etiketten, Gefahr & Schilder) und im Druckdialog bei „Im Drucker eingelegt".
- Antippen öffnet das Fenster „Welche Kassette ist drin?": Breite, farbige Knöpfe je Farbkombination, „Andere Farbe", Brother-Nummer. Schließen mit „Fertig", dem Kreuz, Esc oder einem Klick daneben.
- Tests angepasst: `kassette-wechsel.test.tsx`, `formate-drucker.test.tsx`.

## 0.230.0 – Epson-Bondrucker und Zettel

- **Anbindung** (`src/print/escpos.ts`): Epson-Bondrucker der TM-Reihe über ESC/POS. Der Zettel wird als Schwarz-Weiß-Bild gesendet; verwendet werden nur `ESC @`, `GS v 0` (Rasterbild, in Blöcken zu 240 Zeilen) und `GS V 66 0` (Teilschnitt) aus Epsons ESC/POS-Befehlsreferenz. `GS v 0` führt Epson als veraltet (empfohlen: `GS ( L`), laut Referenz wird er weiter verstanden.
- **Drei Wege** (`AdapterId` `escpos-win`, `escpos-tcp`, `escpos-serial`): Rohdaten über Windows (USB), Netzwerk Anschluss 9100, Bluetooth als COM-Anschluss. Es werden die vorhandenen Sendewege benutzt – am Windows-Programm (EXE) wurde nichts geändert. Keiner der Wege liefert eine Rückmeldung; der Auftrag endet ehrlich mit „an den Drucker übergeben“.
- **Druckbreiten** (`BON_WIDTHS`): 80 mm/203 dpi = 576 Punkte und 58 mm/203 dpi = 420 Punkte (Epson TM-m30II/III), 80 mm/180 dpi = 512 Punkte (Epson TM-T83II). Für andere Modelle Richtwert. Zu breite Zettel werden abgelehnt, nie beschnitten.
- **Zettel** (`src/print/slips.ts`, Reiter „Zettel (Bondrucker)“ in `PrintSlips.tsx`): Notiz, Einkaufszettel, Aufgaben, Hinweis-Zettel, Übergabe-Zettel. Text wird auf die Papierbreite umbrochen, die Länge ergibt sich aus dem Inhalt; Datum/Uhrzeit wahlweise. Vorschau in Originalgröße; solange nichts eingetragen ist, zeigt sie ein Beispiel und der Druckknopf bleibt gesperrt.
- **Einrichtung**: direkt im Reiter in drei Angaben (Anschluss, Ziel, Papier), außerdem unter „Mein Drucker“. `PrinterPanel` bietet für Zettel nur passende Drucker an (`only`).
- **Prüfstand**: Druckdaten und Zettel durch `bondrucker.test.tsx` (11 Tests) geprüft, Oberfläche im Browser angesehen. An einem Epson-Drucker und unter Windows NICHT erprobt; ob der Epson-Treiber Rohdaten durchreicht, ist offen.

## 0.231.0 – „Zettel drucken" als eigener Bereich

- Die Zettel für den Bondrucker sind kein Reiter mehr unter „Drucken & Etiketten", sondern ein eigener Menüpunkt „Zettel drucken" (`/zettel`, `src/modules/SlipPage.tsx`) unter „Geräte, Lager & Betrieb". Auf der Etikettenseite steht ein Verweis unter „Weitere Druckwege".

## 0.232.0 – Eigene Zettel-Vorlagen mit QR-Code, Bondrucker per IP-Adresse

- **Eigene Vorlagen** (`src/print/slipCustom.ts`, `src/modules/print/SlipEditor.tsx`): unter „Zettel drucken" „＋ Eigene Vorlage bauen". Bausteine Text, QR-Code und Linie; auf dem Zettel mit Finger oder Maus verschieben (auch Pfeiltasten), antippen und Inhalt eintragen. Bausteine bleiben immer auf dem Papier, Text bricht am rechten Rand um, die Zettellänge folgt den Bausteinen. Jede Änderung wird sofort gespeichert (`wp.sliptemplates`).
- **QR-Code**: Inhalt frei eintragbar (Adresse, Telefonnummer, Text) und wird unverändert kodiert; drei Größen. Ein leerer QR-Code sperrt den Druck mit Hinweis. Neue Bausteine halten 5 mm Abstand zum QR-Code (Ruhezone 4 Module, ISO/IEC 18004).
- **Einrichtung**: „Netzwerk – IP-Adresse eingeben" ist jetzt die erste und vorgewählte Anschlussart.
- Geprüft durch `zettel-eigene.test.tsx` (5 Tests) und im Browser (Verschieben mit der Maus, Speichern über Neuladen). Nicht an einem Drucker.

## 0.233.0 – Strichcode auf dem Zettel

- Eigene Zettel-Vorlagen haben einen vierten Baustein „Strichcode" (Code 128). Inhalt frei eintragbar (Buchstaben ohne Umlaute, Ziffern, einfache Zeichen), wahlweise mit Klartext darunter. Leerer Inhalt oder Umlaute sperren den Druck mit Hinweis.
- Größe: Richtwert 0,5 mm je Modul (4 Druckpunkte bei 203 dpi), höchstens die Papierbreite abzüglich 5,5 mm Ruhezone je Seite, Höhe 14 mm. Da der Zettel als Bild gesendet wird, braucht es keinen Strichcode-Befehl des Druckers.
- Bau (GitHub Actions): Gerätelisten entfernt, kein Artefakt mehr, Bau nur bei neuer Versionsnummer.
- Geprüft durch `zettel-eigene.test.tsx` und im Browser; nicht gedruckt, nicht mit einem Scanner gelesen.

## 0.234.0 – Eigene Zettel: Bild, Kästchen, Datum, Rahmen

- **Bild** (`src/print/slipImage.ts`): Foto oder Logo vom Rechner wählen. Das Bild wird verkleinert aufgehoben (höchstens 576 Punkte breit) und für den Druck in Schwarz-Weiß umgerechnet – „Foto" mit Rasterpunkten (Fehlerverteilung nach Floyd–Steinberg), „Logo oder Zeichnung" hart an der Druckschwelle. Drei Breiten (25 mm, 45 mm, ganze Breite). Gerechnet wird mit 8 Punkten je mm (203 dpi); bei 180-dpi-Druckern wird das Raster beim Druck umgerechnet und kann gröber ausfallen.
- **Kästchen**: Abhak-Kästchen mit Text. **Datum**: setzt beim Druck das aktuelle Datum ein, wahlweise mit Uhrzeit. **Rahmen**: reicht bis zum rechten Rand, drei Höhen, liegt hinter den anderen Bausteinen.
- Ein Bild-Baustein ohne Bild sperrt den Druck mit Hinweis.
- Geprüft durch `zettel-eigene.test.tsx` (8 Tests, darunter das Foto-Raster) und im Browser mit einem Testbild. Nicht gedruckt.

## 0.235.0 – Einkaufszettel: Beschreibungen, mehr Artikel, eigene Läden, Schrauben mit Bild

- **Beschreibung zu jedem Artikel.** Jeder allgemeine Artikel hat einen Satz „Was ist das?“ (`src/data/catalog/descA|B|C.ts`). Er steht in den Suchvorschlägen und groß über der Auswahl. Markenprodukte zeigen „Markenprodukt von …“ und die Beschreibung ihrer Gruppe – zu einzelnen Markenprodukten wird nichts behauptet.
- **295 zusätzliche Artikel** (`src/data/catalog/extraA|B|C.ts`): gängige Verbrauchsmaterialien in allen zwölf Abteilungen, ohne Marken, ohne Preise. Größen sind übliche Handelsgrößen (Richtwert) – nicht jede gibt es überall.
- **Läden.** Vorschläge jetzt: OBI, Bauhaus, Hornbach, toom, Leitermann, Würth, FEGA & Schmitt, Großhandel, Internet. Dazu **eigene Läden** anlegen und wieder löschen (`src/store/shops.ts`, Speicher `wp.shops`). Nur Namen – keine Angaben zu Sortiment oder Preisen.
- **Schraube / Dübel mit Bild.** Neuer Knopf am Eingabefeld: dieselbe Auswahl wie bei den Etiketten (Art → Kopf → Antrieb → Größe, mit Skizzen), danach Menge und „Auf die Liste“.
- **Bild am Artikel.** „Bilder im Internet ansehen“ öffnet die Bildersuche im Browser; „Eigenes Foto dazu“ legt ein verkleinertes Foto lokal ab (`wp.shop.bilder`, höchstens 320 Pixel breit).
  **Nicht umgesetzt:** Bilder automatisch aus dem Internet laden und einfügen. Dafür gibt es keine offene, dokumentierte Schnittstelle, und fremde Produktbilder sind urheberrechtlich geschützt.
- **Größere Schrift** in den Listen, Vorschlägen und Auswahlknöpfen; größere Haken zum Abhaken.
- Suche: Ein Artikel, der genau so heißt wie die Eingabe, steht jetzt vorn.

Geprüft: Tests (`src/test/einkauf-katalog.test.tsx`), im Browser (Chromium) Laden anlegen, Artikel mit Beschreibung wählen, Schraube auswählen und auf die Liste legen. Nicht unter Windows ausprobiert.

## 0.236.0 – Einkaufszettel: Bild suchen und am Artikel speichern

- **„Bild suchen“ am Artikel** (`src/data/commonsImages.ts`): sucht freie Bilder bei Wikimedia Commons über die dokumentierte MediaWiki-Schnittstelle (API:Search, API:Imageinfo, Zugriff mit `origin=*`). Treffer als Kacheln; antippen speichert das Bild verkleinert (höchstens 320 Pixel) lokal am Artikel. Urheber und Lizenz stehen danach als Link unter dem Bild (`wp.shop.bildquelle`).
- Das Suchwort lässt sich ändern. Findet Commons nichts, führt ein Knopf zur Bildersuche im Browser.
- Es wird nur von `commons.wikimedia.org` und `upload.wikimedia.org` geladen. Eine Bildersuche von Suchmaschinen wird nicht ausgelesen – dafür gibt es keine dokumentierte Schnittstelle.
- Braucht Internet; ohne Verbindung erscheint ein Hinweis, die App läuft normal weiter.

Geprüft: Tests für Suchadresse, Auswertung der Antwort und Quellenangabe; im Browser der ganze Ablauf mit einer **nachgestellten** Antwort. **Nicht geprüft:** eine echte Abfrage bei Wikimedia – aus der Entwicklungsumgebung hat der Dienst alle Anfragen wegen des Anfragelimits abgelehnt. Wie gut die Treffer zu deutschen Artikelnamen passen, ist deshalb offen.

## 0.237.0 – Zettel: Bewertung mit QR-Code

- Neuer Zettel **„Bewertung (QR-Code)“** unter „Zettel drucken“ (`src/print/slips.ts`): Name des Hauses (Vorschlag „Hotel Schützenhaus“), Frage, Text, QR-Code zum Bewertungs-Link, Dank. Alle Texte lassen sich ändern; bleibt ein Feld leer, gilt der Vorschlag.
- **Der Link wird nie erfunden.** Er kommt aus dem Google-Unternehmensprofil des Hauses und wird eingefügt. Ohne gültigen Link (https, ohne Leerzeichen) gibt es keinen QR-Code, und der Druckknopf bleibt gesperrt.
- Die Eingaben dieses Zettels bleiben gespeichert (`wp.zettel.gemerkt`), damit der Link nur einmal eingetragen werden muss. Kein Datum unten, weil der Zettel für Gäste ist.
- Kein Google-Logo und keine Sterne-Grafik – nur Text und QR-Code.

Geprüft: Tests (kein QR ohne gültigen Link, Inhalt des Codes, Ruhezone, Breite 72 und 52,5 mm) und Vorschau im Browser mit einem Beispiel-Link. Nicht geprüft: Druck auf dem Bondrucker und ob ein Handy den gedruckten Code liest.

## 0.238.0 – Zettel: Tüten-Zettel zum Falten

- Neuer Zettel **„Tüten-Zettel zum Falten“** (`src/print/slips.ts`, Art `umschlag`): wird über den Rand einer Tüte oder Verpackung gefaltet und festgetackert.
  Vorn: „Tisch“ und „Inhalt“ – eingetippt oder als leere Linien zum Reinschreiben. Hinten: die Bewertungs-Seite mit QR-Code.
- **Falzlinie genau in der Mitte**, mit Hinweis „hier falten · darunter tackern“ und 8 mm freiem Rand auf beiden Seiten für die Klammer.
- Die Bewertungs-Seite wird **kopfüber** gedruckt: Die Falz liegt nach dem Falten oben, so hängen beide Seiten richtig herum.
- Hausname, Texte und Link teilt sich der Zettel mit „Bewertung (QR-Code)“ – einmal eintragen genügt. Ohne gültigen Link bleibt der Druck gesperrt.
- Länge bei 80-mm-Papier etwa 25 cm (je Seite rund 12 cm).

Geprüft: Tests (Falz in der Mitte, obere Hälfte um 180° gedreht und vollständig auf dem Papier, QR-Code nur oben, Tackerrand frei) und Vorschau im Browser. Nicht geprüft: Druck auf dem Bondrucker, Falten und Tackern an einer echten Tüte.

## 0.239.0 – Schilder: passender Text, Kassettenfarbe und Schriftgröße von selbst

- **Passender Text zu jedem Zeichen** (`signText` in `src/print/signs.ts`): kurze, alltagsnahe Formulierung, z. B. Gehörschutz-Zeichen → „Gehörschutz tragen“, Strom-Warnung → „Vorsicht, Strom!“. Das sind **eigene Formulierungen, keine Benennungen aus der Norm**; der amtliche Name bleibt als zweiter Knopf wählbar, dazu „Ohne Text“.
- **Kassette passend zur Zeichenart** (`signCassette` in `src/print/cassette.ts`): Gebot → blaues Band, Warnung → gelb, Verbot und Brandschutz → rot, Rettung → grün. Vorgeschlagen wird nur eine Kassette, die für die gewählte Breite in der Materialliste steht, mit ihrer Bestellnummer; sonst sagt das Programm, dass keine hinterlegt ist. Ist am Drucker schon eine Kassette mit Farbe hinterlegt oder ändert jemand die Farben von Hand, bleibt das gültig – der Vorschlag steht dann nur als Hinweis mit Knopf da.
- **Schriftgröße automatisch** (`autoSignLines`): so groß wie möglich, solange das Band nicht länger als 90 mm wird (eigene Festlegung). Beim Wechsel der Bandbreite passen sich Farbvorschlag, Schrift und Länge an. Die festen Größen (1–3 Zeilen) gibt es weiter.
- Unverändert gilt: Die Farbe kommt von der Kassette, die wirklich im Gerät liegt – das Programm kann sie nicht auslesen. Ein einfarbiges Band ist eine Beschriftung, kein Sicherheitsschild in den vorgeschriebenen Farben.

Geprüft: Tests für alle Zeichen und Breiten (Text vorhanden und kurz, Vorschlag nur aus der Materialliste, automatische Größe, nichts ragt über das Band) und der Ablauf im Browser. Nicht geprüft: Druck auf dem P-touch.

## 0.240.0 – Elektrotechnik, Etappe 1: zentrale Bewertung und Normen-Register

Auftrag „Electrical Engineering Module“. Bestandsaufnahme: Verteiler-Planer, Kabel auslegen, Klemmen & Crimpen,
Prüfprotokolle, Bauteile prüfen, Fehlersuche, Rechner und LED-Planung sind vorhanden und bleiben unverändert.

**Neu**
- `calc/bewertung.ts`: eine Skala für alle Elektro-Bereiche – Rechnerisch plausibel, Fachlich geprüft, Warnung,
  Unzulässige Konfiguration, Unvollständige Daten, Prüfung erforderlich, Freigabe erforderlich. Rein deterministisch.
  „Fachlich geprüft“ entsteht nur durch einen Freigabe-Eintrag (Name, Datum) und verfällt bei jeder Änderung der Planung
  (Fingerabdruck). Ohne Befunde oder mit fehlenden Angaben gibt es nie einen guten Zustand.
- `calc/boardBewertung.ts`: stuft die vorhandenen Prüfungen des Verteilers (Lastverteilung, Planungshinweise,
  Mess-Vorschau, Meister-Check) einheitlich ein – ohne neu zu rechnen. Karte „Gesamtbewertung“ in Schritt 4.
- Normen-Register: je Eintrag Art (technische Regel / gesetzliche Verpflichtung / Vorschrift der Unfallversicherung /
  Vorgabe des Netzbetreibers / Herstelleranforderung / Empfehlung), Geltungsbereich, Ausgabestand, Überprüfungsdatum,
  Quelle, Status. 18 neue Elektro-Einträge. **Alle Einträge stehen auf „nicht verifiziert“** – kein Ausgabestand wurde
  gegen die Quelle geprüft, deshalb ist keiner eingetragen.

**Stand der Prüfung:** 20 neue automatische Tests, Gesamtlauf siehe Commit; Anzeige einmal im Browser (Linux) angesehen.
Nicht geprüft: Windows-EXE, Ausdruck. Grenz- und Tabellenwerte sind die bisherigen Richtwerte des Programms.

**Offen (nächste Etappen):** Nachschlagewerk Schutztechnik und Netzsysteme · Kabeltypen-Datenbank · Stromkreis ↔ Raum ·
Bewertungsskala auch in „Kabel auslegen“ und Prüfprotokoll · Klemmenplan · Motor-Typenschilder · Verteiler-Material auf
die Einkaufsliste · Schaltplan-Editor · Geführt/Experte als Umschalter.

## 0.241.0 – Elektro: Lichtschalter anschließen

Neuer Reiter im Elektro-Modul (`/elektro?reiter=schalter`): Aus-, Serien-, Wechsel-, Kreuz- und Tasterschaltung
(Stromstoßschalter) als Schaltbild zum Antippen.

- `calc/switchWiring.ts`: jede Schaltung als Daten (Geräte, Klemmen, Drähte) plus Durchgangsrechnung `simulate`.
  Das Bild und die Lampe folgen derselben Rechnung. Tests prüfen jede Schalterstellung (Wechsel: jeder Schalter
  schaltet um; Kreuz: alle 8 Stellungen; Serie: Wippen unabhängig; nie Kurzschluss; N wird nie geschaltet).
- Je Schaltung: welche Drähte wohin, Farblegende mit Hinweis „Farbe nicht festgelegt“ bei Schaltdrähten, häufige Fehler,
  Sicherheitshinweis.
- Klemmennamen im Bild (L, 1, 2 …) sind Erklärnamen; es gilt der Aufdruck des Herstellers. Gezeichnet ist ein
  Stromstoßschalter mit 230-V-Spule – andere Bauarten nach Herstellerbild.

**Stand der Prüfung:** 13 automatische Tests; Bilder im Browser (Linux) angesehen. Die Rechnung veranschaulicht die
Funktion der gezeichneten Schaltung – sie prüft keine echte Anlage. Noch offen: Bewegungsmelder, Dimmer,
Kontrollschalter, Schaltung mit Steckdose unter dem Schalter.

## 0.242.0 – Durchsicht aller Module: erste Behebungen

Vier Prüfläufe (nur lesend) über alle Module außer Elektro: Haus/Betrieb, Holz/Wissen, Bau/SHK/Metall/Fahrzeug, Drucken.
Zusammen rund 150 Befunde. In dieser Version behoben (mit Tests in `test/audit-module.test.ts`):

- **Projekte:** Ein beschädigter Rechenstand löscht nicht mehr das ganze Projekt. Export/Import nimmt Stunden,
  Stundensatz, Elektro-Auswahl und die Rechner-Stände (`wp.pdraft.*`) mit.
- **Kühlprotokoll:** Jede Messung speichert den Grenzwert von damals (`lim`) – spätere Änderungen werten alte Einträge
  nicht um. Beim Übertragen Tablet → Rechner gehen nachgetragene Maßnahmen nicht mehr verloren.
- **Einstellungen/Sicherung:** Wiederherstellen und „Alle Daten löschen“ fragen nach, wenn der Sicherungsstand nicht
  angelegt werden konnte. Einspielen aus dem Ordner legt vorher einen Sicherungsstand an und lädt auch dann neu, wenn
  die Fotos scheitern.
- **Einkauf:** „Einkauf abschließen“ entfernt nur Abgehaktes, wenn noch nicht alles im Wagen liegt.
- **Messen:** keine stille Obergrenze von 200 Aufmaßen mehr.
- **Räume:** Löschen eines Raums räumt die Verweise auch in Ausleihe, Zählern und Notfallkarte auf.
- **Notfallkarte / Prüfetikett:** Datum in Ortszeit. „Nächste Prüfung“ rechnet ab dem dokumentierten Prüfdatum.
- **Fingerzinken:** Lücke, Finger und Randfinger werden getrennt ausgegeben und ergeben zusammen die Brettbreite.
- **Dübel-Berater:** Zug und Querlast werden addiert (sichere Seite) statt über die Wurzelformel verrechnet.
- **Drucken:** Testetikett ohne `{{datum}}`; „COM1“ trifft nicht mehr „COM10“.
- **Amortisation:** ohne Einsparung keine „0 Jahre“ mehr.

### Noch offen (Rangfolge)

**A – falsches Ergebnis / Datenverlust**
- Kalkulation: Stundensatz-Zeile ist Vollkostensatz, bekommt aber nochmal Gemeinkosten und Gewinn (+26,5 %).
- Schwalbenschwanz: Grundlinie fürs Zinkenbrett (Stärke Schwalbenbrett + Überstand) wird nicht ausgegeben.
- Bohren: ungeeignete Paarungen (Holzbohrer in Stahl) lassen sich nach vc-Eingabe trotzdem rechnen.
- Holzverbindungen: „Belastbarkeit“-Rangworte im Katalog (Lastaussagen).
- Einkauf: erneutes Senden einer Rechnerliste ersetzt von Hand ergänzte Positionen.
- Inventar: „Erledigt“ bucht Prüfaufgaben als Wartung; Prüfetikett ohne Ergebnis bestanden/nicht bestanden.
- Druck: ZPL „bestätigt“ zu früh; TSPL-Schriftgröße und Codepage ungeprüft; QR-Größe in ZPL/TSPL fest angenommen;
  Drehung bei Rechteck/Tabelle in ZPL/TSPL; P-touch-Fehlerbits gegen Brother-Referenz prüfen; Testetikett-Rahmen liegt
  auf 24-mm-Band außerhalb des Druckbereichs; QR im Raster nicht auf ganze Punkte je Modul gerastet.

**B – stilles oder irreführendes Verhalten**
- Alle Sammel-Rechner (Bau, Metall, Haustechnik) und viele Holz-Seiten rechnen mit vorbelegten Beispielwerten, ohne
  Zustand „Angabe fehlt“; Richtwerte (Heizlast-U-Werte, Fließgeschwindigkeit, Kleberverbrauch) nicht als solche markiert.
- Zähler: Gas wird je m³ statt je kWh bepreist; Auffälligkeit ohne Jahreszeit.
- Fräsen/Bohren: Beispiel-Höchstdrehzahl begrenzt das Ergebnis.
- Löschen ohne Rückfrage: Wartungsaufgabe, Mangel, Aufmaß, Rechenstand, Stoppuhr. Mess-Seite: Tür/Fenster und
  Raumhöhe vorbelegt. Grundriss: 4 × 3 m vorbelegt; Etage löschen lässt Zeichnungen verwaist.
- Assistent: füllt fehlende Eingaben mit Vorgaben; Link trägt die Werte nicht; Holz-Rechner nicht erreichbar.
- Druck: Netzwerksuche schickt `~HI` an fremde Drucker; „Geprüft“ behauptet mehr, als geprüft wird; Kopienzahl wird
  still gekappt; Abbrechen wirkungslos bei Windows/Seriell; Bon-Breite nicht vom gewählten Drucker.
- Tür-Rechner erlaubt negative Breiten; Thermostat ignoriert ungültige Eingaben; OBD-Hinweis „gelöscht“ ohne Faustwert-Kennzeichnung.

**C – Bedienung und Tiefe**
- Klartext-Urteil („passt / passt nicht / Angabe fehlt“) für die Sammel-Rechner; zentrale Bewertung wie im Elektro-Teil.
- Zuschnitt → Einkaufszettel; Möbelbau-Lochreihe → Werkstückprogramm; Anleitung → Einkaufszettel.
- Wartung im Hausmeister-Plan abhaken; Inventar zeigt Ausleihe; Fotos am Gerät; Mangel ↔ Projekt verknüpfen.
- Druck: echte 1-Bit-Vorschau in Druckerauflösung mit Druckbereich.

## 0.243.0 – Durchsicht aller Module: zweiter Block

- **Sammel-Rechner (Bau, Metall, Haustechnik, Elektro-Rechner):** Solange kein Wert geändert wurde, steht über dem
  Ergebnis „Das ist ein Beispiel“ (`data-calc-example`).
- **Kalkulation:** Warnung, wenn der eigene Stundensatz (Vollkosten) zusammen mit Gemeinkosten- oder Gewinnaufschlag
  verwendet wird – sonst zählt beides doppelt.
- **Schwalbenschwanz:** zusätzlich die Grundlinie fürs Zinkenbrett (Stärke Schwalbenbrett + Überstand).
- **Bohren:** Holzbohrer in Aluminium, Stahl, Edelstahl wird als ungeeignet gemeldet – auch mit eigener vc.
- **Holzverbindungen:** keine Rangworte „hoch/mittel/gering“ mehr; Überschrift „So hält die Verbindung (Prinzip, keine Lastangabe)“.
- **Rückfrage vor dem Löschen:** Wartungsaufgabe, Mangel, Aufmaß, gespeicherte Berechnung, laufende Stoppuhr.
- **Inventar:** leeres Intervall-Feld setzt die Aufgabe nicht mehr auf „täglich“.

Damit aus der Liste „Noch offen“ erledigt: Kalkulation (als Warnung), Schwalbenschwanz, Bohren, Belastbarkeit-Worte,
Löschen ohne Rückfrage (außer Zeiterfassungs-Aufgabe im Projekt), Intervall = 1.

## 0.244.0 – Durchsicht aller Module: dritter Block

- **Inventar/Prüfetikett:** Prüfung und Kalibrierung verlangen das Ergebnis „bestanden / nicht bestanden“. Für eine
  nicht bestandene Prüfung gibt es kein Prüfetikett. „Erledigt“ bei einer Prüfaufgabe bucht als Prüfung, nicht als Wartung.
- **Einkauf:** Erneutes Senden einer Rechnerliste behält von Hand ergänzte Positionen und gesetzte Haken.
  Anleitungen: Knopf „Material auf den Einkaufszettel“.
- **Zähler:** Hinweis bei Gas (Abrechnung je kWh, Zählung in m³; Preis je m³ = kWh-Preis × Brennwert × Zustandszahl).
- **Tür-Rechner / Geometrie:** keine negativen Durchgangsmaße, kein „1 : 0“.
- **Fahrzeug:** „Fehlerspeicher gelöscht“ als Faustwert gekennzeichnet, Batterietausch als mögliche Ursache genannt;
  Bereichstext nur noch bei P0-Codes.
- **Drucken:** statt „Geprüft: …“ steht „Keine Probleme gefunden … zeigt erst ein Probedruck“; Kopien auf 99 begrenzt
  (wie die Drucker-Anbindungen); Kassetten-Text wird geleert, wenn keine Kassette passt; Hinweistext zu „bestätigt“ korrigiert.
- **Ausleihe:** zu große Unterschrift wird gemeldet statt still verworfen.
- **Räume:** leerer Raumname wird abgefangen; Etage löschen fragt nach, wenn eine Zeichnung daran hängt, und löscht sie mit.
- **Plan:** fällige Wartung zählt wie auf der Startseite (auch noch nie Erledigtes).
- **Werkstückprogramme:** ungültige Stückzahl wird gemeldet. **Assistent:** verwendete Beispielwerte stehen in der Schrittliste.
- **Einstellungen:** Hinweis zum Übertragen nennt die Datensicherung.

Bewusst NICHT geändert: vorbelegte Etagen (sind die des Hauses), Hausname auf dem Bewertungszettel (so bestellt),
Druckerbefehle für Zebra/TSC/P-touch (nur gegen Herstellerhandbuch prüfbar, nicht am Gerät).

## 0.245.0 – Überarbeitung aller Module, Block 4

- **Zuschnitt → Einkaufszettel:** In „Platten" und „Leisten & Balken" gibt es „Auf den Einkaufszettel". Gezählt wird je Sorte, Reststücke aus dem eigenen Lager werden nicht gekauft, ein Preis steht nur dabei, wenn er eingetragen ist (`calc/cutting/shop.ts`).
- **Mangel ↔ Projekt:** Ein Mangel merkt sich das Projekt, das daraus angelegt wurde (`RoomTask.projectId`). Statt ein zweites Projekt anzulegen, heißt der Knopf dann „Projekt öffnen".
- **Inventar ↔ Ausleihe:** In der Geräteliste steht „ausgeliehen", im Gerät selbst an wen und bis wann.
- **Werkstückprogramme:** Speichern fragt nach, bevor ein gleichnamiges Programm ersetzt wird, und speichert nicht, solange der Plan Fehler hat.
- **Fräsen/Sägen:** doppelte Speicherleiste entfernt.
- **Schwalbenschwanz:** die tote Auswahl „eigener Winkel" erscheint nur noch, wenn wirklich ein eigener Winkel eingetragen ist.
- **Thermostatventile:** Buchstaben statt Zahl melden „Bitte eine Zahl eingeben, z. B. 30" statt still ignoriert zu werden.
- **Notfall:** Beispiel im Telefonfeld.

Geprüft: Tests (`audit-module.test.ts`, 18 Fälle), voller Testlauf, Zuschnitt-Knöpfe und Thermostat-Meldung im Browser. Nicht geprüft: unter Windows.

Aus der Liste „Noch offen" damit erledigt: Programme überschreiben, doppelte Speicherleiste, „eigener Winkel", Thermostat-Meldung, Telefon-Beispiel, Zuschnitt → Einkaufszettel, Inventar zeigt Ausleihe, Mangel ↔ Projekt.

## 0.246.0 – Überarbeitung aller Module, Block 5

- **Hausmeister-Plan:** Einfache Wartung an Geräten lässt sich direkt im Plan mit „Erledigt" abhaken (Eintrag in der Gerätehistorie). Prüfungen und Kalibrierungen nicht – sie brauchen ein Ergebnis und führen zum Gerät („Ergebnis eintragen"). Eine Stelle entscheidet das: `needsResult` in `calc/maintenance.ts`.
- **Ausleihe:** Die Zahl der Exemplare lässt sich nicht mehr unter das senken, was gerade ausgegeben oder als verloren gemeldet ist.
- **Netzwerkdrucker suchen:** Die Suche schickt nichts mehr an gefundene Geräte. Die Zebra-Abfrage `~HI` gibt es nur noch auf Knopfdruck je Gerät, mit Hinweis, dass ein Drucker anderer Hersteller die Zeichen ausdrucken kann. Der Satz „Es wird nichts gedruckt" stimmte vorher nicht sicher.
- **Bohren:** Begrenzt die Beispiel-Höchstdrehzahl das Ergebnis, sagt die Seite, dass 3000 1/min nur ein Beispiel sind.

Geprüft: Tests (`audit-module.test.ts`, 20 Fälle), voller Testlauf. Nicht im Browser angesehen; die Netzwerksuche läuft nur im Windows-Programm und ist ungeprüft.

**Weiter offen:** Möbelbau (verworfene Boden-/Bandpositionen melden, Lochreihe → Werkstückprogramm), Notfall (weitere Kontakte), Messen/Grundriss (vorbelegte Maße), Assistent (Werte im Link, Holz-Rechner), Druck (Abbrechen bei Windows/Seriell, Bon-Breite vom Drucker, 1-Bit-Vorschau, Herstellerbefehle gegen Handbuch prüfen), Zähler (Jahreszeit), Kalkulation (Vollkosten sauber trennen), Klartext-Urteil in den Sammel-Rechnern, Fotos am Gerät, Elektro-Etappen (Schutztechnik-Nachschlagewerk, Stromkreis ↔ Raum, Klemmenplan, weitere Schaltungen).

## 0.247.0 – Überarbeitung aller Module, Block 6

- **Möbelbau:** Liegen eingetragene Fachboden- oder Scharnier-Lagen außerhalb oder zu dicht, wurden sie bisher still weggelassen. Jetzt steht in den Hinweisen, wie viele weggelassen wurden – und wenn gar keine brauchbar war, dass stattdessen gleichmäßig verteilt wurde.
- **Notfallkarte:** Unter „Wen anrufen?" lassen sich eigene Kontakte ergänzen (Bezeichnung und Telefonnummer sind Pflicht). Sie stehen auf der gedruckten Karte hinter den festen Zeilen.

Geprüft: Tests (`audit-module.test.ts`, 23 Fälle), voller Testlauf, eigener Kontakt im Browser angelegt. Nicht geprüft: unter Windows, gedruckte Karte.

## 0.248.0 – Überarbeitung aller Module, Block 7

- **Messen:** Eine neue Tür oder ein neues Fenster kam bisher mit festen Maßen (885 × 2010 bzw. 1200 × 1300 mm) und wurde sofort von der Fläche abgezogen – auch wenn niemand gemessen hatte. Jetzt sind Breite und Höhe leer (mit Beispiel im Feld), und bis sie eingetragen sind, bittet die Seite um die Maße statt zu rechnen.
- Bewusst nicht geändert: Im Grundriss legt „Raum" weiter ein Rechteck 3 × 3 m an – das ist eine Zeichenhilfe, die man sofort zieht, kein Messwert.

Geprüft: `messen.test.tsx` angepasst (leere Öffnung → Bitte um Eingabe → Ergebnis nach Eingabe), voller Testlauf. Nicht im Browser angesehen.

## 0.249.0 – Überarbeitung aller Module, Block 8

- **Sammel-Rechner (Bau, Metall, Haustechnik, Elektro …):** Über dem Ergebnis steht jetzt immer in einem Satz, woran man ist: „Beispiel" (noch Beispielwerte), „Gerechnet mit deinen Werten" (mit Verweis auf Hinweise, falls vorhanden) oder „Noch kein Ergebnis – mindestens eine Angabe fehlt oder passt nicht". Eine Stelle entscheidet das: `calcState` in `core/calcdef.ts`. Ein „passt / passt nicht" gibt es bewusst nicht pauschal: Die allermeisten dieser Rechner ermitteln Mengen und vergleichen nichts, ein Urteil wäre erfunden.
- **Lichtschalter anschließen:** zwei neue Schaltungen – **Bewegungsmelder (3-Leiter)** und **Ausschaltung mit Steckdose**. Wie bisher zum Antippen, mit „Welche Drähte müssen wohin?" und „Häufige Fehler". Klemmennamen, Mindestlast und zulässige Leuchtmittel des Bewegungsmelders sind Herstellerangaben und werden als solche benannt, nicht erfunden.

Geprüft: Tests (`lichtschalter.test.tsx` 15 Fälle, `audit-module.test.ts` 24 Fälle), voller Testlauf, beide Schaltbilder im Browser angesehen. Nicht geprüft: unter Windows. Die Zustandszeile der Rechner wurde nicht im Browser angesehen.

## 0.250.0 – Überarbeitung aller Module, Block 9

- **Stromkreis ↔ Raum:** Im Verteiler-Planer lässt sich jedem Stromkreis ein Raum zuordnen (Zeile „Raum" unter dem Stromkreis; erscheint, sobald Räume angelegt sind). Beim Raum steht dann „Stromkreise für diesen Raum" mit Verteiler, Nummer, Sicherung und RCD – mit dem Hinweis, dass das die Planung ist und vor Arbeiten gemessen wird.
- Die Zuordnung ändert die Bewertung nicht und hebt eine Freigabe nicht auf (`boardStamp` lässt `roomId` aus). Wird ein Raum gelöscht, wird die Zuordnung entfernt.

Geprüft: Test in `audit-module.test.ts`, voller Testlauf, im Browser Raum zugeordnet und beim Raum angezeigt. Nicht geprüft: unter Windows.

## 0.251.0 – Überarbeitung aller Module, Block 10

- **Kalkulation – Vollkostensatz sauber getrennt:** Arbeitszeilen haben ein Häkchen „Vollkostensatz (ohne Aufschlag)". Angehakte Zeilen (automatisch bei „+ mit eigenem Stundensatz") gehen nicht in Herstellkosten, Gemeinkosten und Gewinn ein, sondern kommen danach unverändert dazu; nur ein Rabatt wirkt noch. Bisher bekam der eigene Stundensatz Gemeinkosten und Gewinn ein zweites Mal (es gab nur eine Warnung). Die Aufteilung ins Angebot (`offerFromCosting`) rechnet das mit und stimmt weiter auf den Cent. Die „Marge" zieht die Vollkosten-Arbeit ab; der darin steckende Gewinnanteil ist dort nicht enthalten.
- **Zähler – Jahreszeit:** Liegt derselbe Zeitraum im Vorjahr zu mindestens 70 % in Ablesungen vor, wird der letzte Zeitraum damit verglichen statt mit dem Durchschnitt aller früheren Zeiträume. So fällt die Heizperiode nicht mehr als „auffällig hoch" auf. Die Seite sagt, womit verglichen wurde.

Geprüft: Tests (`audit-module.test.ts`), bestehende Kalkulations- und Zählertests, voller Testlauf. Nicht im Browser angesehen, nicht unter Windows.

## 0.252.0 – Elektro: Netzsysteme und Schutzeinrichtungen

- **Elektro → Nachschlagen** hat zwei neue Karten:
  - **Netzsysteme** (TN-C, TN-S, TN-C-S, TT, IT): was die Buchstaben bedeuten, was jedes System ausmacht, wo man es antrifft – und dass das Netzsystem der Netzbetreiber bzw. die Dokumentation sagt, nicht die Aderfarbe.
  - **Schutzeinrichtungen im Verteiler** (LS mit Charakteristik B/C/D, RCD, RCBO, AFDD, SPD Typ 1/2/3) und **RCD-Typen** (AC, A, F, B): wogegen sie schützen.
- Gekennzeichnet als Kurzfassung zum Verstehen, nicht am Normtext geprüft; keine Auswahl- oder Bemessungsempfehlung. Über die Suche auffindbar („TN-C-S", „Brandschutzschalter", „RCD Typ B" …).

Geprüft: Test in `elektro-ergaenzungen.test.tsx`, voller Testlauf, Seite im Browser angesehen. Nicht unter Windows.

## 0.253.0 – Möbelbau → Werkstückprogramm

- **Möbelbau → Beschläge → Lochreihe:** neuer Knopf „Als Werkstückprogramm übernehmen". Er legt ein Programm an: Seite liegend (Länge = Seitenhöhe, Breite = Seitentiefe), vordere und hintere Lochreihe mit erstem Loch, Raster und Anzahl.
- Plattenstärke, Bohrdurchmesser und Bohrtiefe kennt der Lochreihen-Rechner nicht. Sie werden **nicht angenommen**, sondern bleiben leer und rot markiert; die Seite sagt, was noch einzutragen ist. Erst dann lässt sich das Programm speichern oder abarbeiten.

Geprüft: Test in `audit-module.test.ts` (Übergabe und gültiges Programm nach dem Nachtragen), voller Testlauf, im Browser vom Möbelbau ins Programm gewechselt. Nicht unter Windows.

## 0.254.0 – Assistent: Werte im Link, Holz-Rechner erreichbar

- **Werte im Link:** Rechnet der Assistent etwas, öffnet sein Link den Rechner jetzt mit genau diesen Werten (`…?rechner=id&werte={…}`). Übernommen werden nur Eingaben, die der Rechner kennt, und nur echte Zahlen (`linkValues` in `ui/useCalcParam.ts`). Das gilt für alle Rechner-Seiten, auch für alte Haustechnik-Links, die nach Elektro bzw. Bau & Ausbau weiterleiten.
- **Holz-Rechner erreichbar:** Lochreihe, Topfscharniere und Fingerzinken gibt es zusätzlich als deklarative Rechner (`calc/holzAssist.ts`). Sie rufen dieselben geprüften Funktionen wie die Seiten Möbelbau und Holzverbindungen auf, erscheinen in der Suche und können vom Assistenten ausgeführt werden. Ihr Link öffnet die Seite mit den Werten.
- Schon seit 0.2xx: Was der Assistent nicht angegeben bekommt, rechnet er mit dem Standardwert und sagt das ausdrücklich dazu.

Geprüft: Tests (`assistant.test.ts` angepasst, `audit-module.test.ts`), voller Testlauf, im Browser drei Links mit Werten geöffnet (Elektro über alten Haustechnik-Link, Möbelbau, Holzverbindungen). Nicht geprüft: echter Assistent-Dialog (braucht API-Schlüssel), Windows.

## 0.255.0 – Fotos am Gerät

- **Werkstatt & Lager → Gerät:** neue Karte „Fotos" (z. B. Typenschild, Einbausituation, Schaden) – dieselbe Fotoablage wie bei Räumen und Zählern. Wird das Gerät gelöscht, werden seine Fotos mit entfernt.
- **Hinweis unter allen Fotos korrigiert:** Vorher stand dort pauschal „nicht in der Datensicherung enthalten". Richtig ist: Die Sicherungsdatei aus den Einstellungen enthält keine Fotos, die automatische Ordner-Sicherung im Windows-Programm sichert sie mit (`store/folderBackup.ts`).

Geprüft: voller Testlauf, im Browser Gerät geöffnet und ein Foto hinzugefügt. Kein eigener Unit-Test (Fotos liegen in IndexedDB, das die Testumgebung nicht hat). Nicht unter Windows.

## 0.256.0 – Druck: Abbrechen ehrlich, Bonbreite vom gewählten Drucker

- **Abbrechen nur, wo es geht:** Laufende Aufträge zeigen „Abbrechen“ nur noch bei Wegen, für die das Windows-Programm wirklich einen Abbruch kennt (Netzwerk: Zebra/TSC/Brother/Epson über IP, MakeID). Bei Windows-Druckerwarteschlange, PDF und COM/Bluetooth steht stattdessen, dass der Auftrag nur noch im Windows-Druckerfenster oder am Drucker gestoppt werden kann. Kommt ein Abbruch zu spät, wird das vermerkt – der Auftrag wird nicht als „abgebrochen“ vorgetäuscht.
- **Zettelbreite:** Der Zettel bekommt die Papierbreite des Druckers, der unter „3 · Drucken“ gewählt ist (vorher immer vom ersten Bondrucker). PDF hat keine eigene Breite und übernimmt die des Bondruckers.

Geprüft: automatische Tests (Abbruch-Regeln, zu später Abbruch, Breitenwechsel 72 → 52,5 mm beim Druckerwechsel). Nicht geprüft: an echten Druckern unter Windows.

## 0.257.0 – Druckpunkt-Vorschau

- Unter „Drucken“ gibt es bei Druckern, die ein fertiges Bild bekommen (Brother QL, Brother P-touch, Epson-Bondrucker, MakeID, PNG-Ausgabe), den Knopf **„So kommt es aus dem Drucker (Druckpunkte)“**. Er zeigt das Schwarz-Weiß-Bild in genau der Punktgröße und mit derselben Umrechnung (Helligkeitsschwelle), die der Druckweg benutzt – vor dem Drehen/Ausrichten für den Druckkopf.
- Bei ZPL/TSPL und Windows-Druckern rechnet der Drucker bzw. Treiber das Bild selbst; dort gibt es diesen Knopf nicht, statt eine ungenaue Vorschau vorzutäuschen.

Geprüft: automatische Tests (Punktgröße wie Bon-Druckweg, kein Knopf bei ZPL/Windows) und im Browser (Zettel 575 × 184 Punkte gezeichnet, keine Fehler). Nicht geprüft: Vergleich mit einem echten Ausdruck.

## 0.258.0 – Lichtschalter: Kontrollschaltung und Dimmer

- **Kontrollschaltung:** Ausschalter mit Kontrolllampe, die leuchtet, wenn die Lampe an ist. Die Durchgangsrechnung zeigt: ohne Neutralleiter an der Schalterstelle bleibt die Kontrolllampe dunkel. Hinweis auf die Verwechslung mit dem Orientierungslicht (leuchtet bei „aus“, braucht kein N).
- **Dimmer statt Schalter:** Verdrahtung wie die Ausschaltung; im Bild nur Ein/Aus. Hinweise: Leuchtmittel muss dimmbar sein, Mindest-/Höchstlast und Dimm-Art beim Hersteller nachlesen – es werden keine Lastwerte genannt.

Geprüft: automatische Tests (Kontrolllampe nur mit N, kein Kurzschluss in allen Stellungen, keine Wattangaben im Dimmertext) und Bildkontrolle im Browser. Wie immer: Veranschaulichung, keine Prüfung einer echten Anlage.

## 0.259.0 – Verteiler-Material auf den Einkaufszettel

- Im Verteiler-Plan unter „Material“ legt **„Auf den Einkaufszettel“** die Liste als Einkaufszettel „Verteiler <Name>“ an (Gruppe Elektro). Selbst eingetragene Hersteller/Artikelnummern stehen dabei; Leitungen mit dem Vermerk „ohne Verschnittzuschlag“. Preise werden nicht erfunden – sie bleiben leer, bis man sie einträgt. Nochmals drücken ersetzt die Liste, statt sie doppelt anzulegen (Preise und Haken bleiben).

Geprüft: automatische Tests (Mengen, Artikelnummer, Leitungsmeter, Ersetzen statt Verdoppeln). Nicht im Browser angesehen.

## 0.260.0 – Kleine Audit-Reste

- **Erfolge:** Der zweite Zähler `wp.erfolge` wurde nur geschrieben, nie angezeigt, und konnte vom Fortschritt abweichen. Er ist entfernt; Punkte, Serie und Zähler stehen nur noch im Fortschritt. Der alte Eintrag wird beim Start gelöscht.
- **Festool:** Der zuletzt gesendete Ladestand je Akku wird mit Zeitpunkt gemerkt und unter „Zuletzt bekannte Ladestände“ gezeigt, solange der Akku nicht neu gefunden wurde – ausdrücklich als alter Stand gekennzeichnet; löschbar.
- **Stangen-Zuschnitt:** Reststücke aus dem Lager wie bei Platten: „im Plan“ (kein doppeltes Verwenden), „Gesägt – austragen“, Markierung bei anderem Material.
- **Nachschlagen:** „Geprüft am“ ist jetzt ein eigenes Datum (leer = heute, nicht in der Zukunft); je Eintrag „Heute geprüft“.
- **Testetikett:** Passt sich bei P-touch in den von Brother angegebenen Druckbereich ein (vorher lief der Text auf 3,5- und 6-mm-Band über den Rand, auf 12 mm lag der Rahmen im Randbereich) und wird bei kurzen Etiketten schmaler gesetzt.
- **Grundriss:** Ein Raum der Raumliste lässt sich nur noch einem gezeichneten Raum zuordnen (sonst fand „Projekt im Raum“ nur einen davon). Neue Vorlage **L-Form**.
- Textbreite: war bereits geprüft (Überstand über den Rand, mehr als 30 % gestaucht) – keine Änderung nötig.

Geprüft: automatische Tests zu jedem Punkt (Testetikett für 3,5–24 mm ohne Rand-/Druckbereichsmeldung). Nicht geprüft: Festool-Anzeige mit echten Akkus unter Windows, echter P-touch-Ausdruck.

## 0.261.0 – Elektro: Klartext-Bewertung, Typenschild, Einfach-Ansicht

- **Kabel auslegen:** Oben steht eine Bewertung in drei Stufen – „Rechnerisch erfüllt“, „… mit Vorbehalt“, „Nicht erfüllt“ – mit den drei Bedingungen in Zahlen. Vorbehalte werden benannt: Tabellenzeile oder Faktoren nicht gegen den Normtext geprüft, Vorimpedanz noch der Beispielwert 0,3 Ω. Nie „sicher“ oder „freigegeben“; immer der Hinweis, dass erst die Messung nach dem Errichten nachweist.
- **Prüfprotokoll:** Der Vorschlag für die Gesamtbeurteilung berücksichtigt jetzt die Sichtprüfung (offen → kein Vorschlag, „nicht i. O.“ → „mit Mängeln“). Wählt der Prüfer „ohne Mängel“, obwohl Messwerte fehlen oder die Sichtprüfung offen bzw. bemängelt ist, erscheint ein Hinweis. Die Entscheidung bleibt beim Prüfer.
- **Neuer Rechner „Motor-Typenschild auswerten“:** Aus abgeschriebenen Schildwerten (P, U, I, cos φ, n, f) folgen Wirkungsgrad, aufgenommene Leistung, Nennmoment, Polzahl und Schlupf; passen die Werte nicht zusammen (η über 100 % oder unter 50 %, unüblicher Schlupf), sagt der Rechner das. Hinweis zu Stern/Dreieck-Angaben.
- **Ansicht „Einfach / Alle Werkzeuge (Fachkraft)“:** Einfach zeigt Schnelltest, Rechner, Licht, Klemmen, Lichtschalter, Nachschlagen; Fachkraft-Reiter (Prüfprotokolle, Bauteile, Seriell, Kabel, Verteiler) erst unter „Alle Werkzeuge“. Direkte Links auf einen Fachkraft-Reiter funktionieren in beiden Ansichten.

Geprüft: automatische Tests (Bewertungsstufen, Prüfprotokoll-Widersprüche, Typenschild 4 kW/1440 1/min, Ansicht-Umschaltung) und im Browser (Bewertung, Einfach-Ansicht, keine Fehler).

## 0.262.0 – Klemmenplan und Schaltplan zeichnen

- **Klemmenplan im Verteiler (Schritt „Unterlagen“):** Aus dem Verteilerplan entsteht eine Klemmenleiste X1 mit Klemme, Stromkreis, Leiter (L/L1–L3, N, PE), Anschluss innen (Schutzorgan bzw. FI) und Ziel außen. Keine Aderfarben; fehlende Angaben (Nummer, Bereich, Phase) werden als Hinweis gezeigt. Druckbar mit Abhak-Spalte.
- **Neuer Elektro-Reiter „Schaltplan zeichnen“:** Eigene Lichtschaltungen aus Bausteinen (Schalter, Taster, Stromstoßschalter, Melder, Kontrollschalter, Dimmer, Steckdose, Lampe) zusammenstellen, Geräte verschieben, Klemmen per Antippen verbinden, Drähte ändern oder löschen. „Ausprobieren“ schaltet die Zeichnung wie bei den Lichtschaltern. Hinweise bei fehlendem PE/N, PE als Stromleiter, Schalterausgang auf N, offenen Drähten und Kurzschluss. Vorlagen aus den fertigen Lichtschaltungen; dort gibt es „Als eigene Schaltung bearbeiten“.
- Die Zeichnung zeigt nur die Funktion und prüft keine echte Anlage.

Geprüft: automatische Tests (Klemmenplan 1- und 3-phasig, Editor: Verbinden, Verschieben, Hinweise, Vorlage) und im Browser (Vorlage laden, Lampe hinzufügen, Ziehen, Verdrahten, Ausprobieren, keine Fehler). Nicht geprüft: Bedienung per Finger auf Tablet/Touchscreen, Windows-EXE.

## 0.263.0 – Eigene Positionen in den Projektkosten

- **Projekt → Kosten & Nachkalkulation → Projektkosten (Plan):** Neben Material und Arbeit gibt es jetzt „Sonstige Kosten“ als freie Positionen (z. B. Entsorgung, Container, Gerätemiete, Anfahrt) mit Bezeichnung und Betrag. Sie zählen in die Projektkosten und in den Ablaufschritt „Projektkosten berechnen“. Leere oder negative Beträge zählen nicht. Damit gibt es freie Positionen in Kalkulation, Angebot, Einkauf und Projektkosten.

Geprüft: automatische Tests (Summe, ungültige Beträge, Hinzufügen/Ändern/Löschen im Projekt, Speichern). Nicht geprüft: Windows-EXE.

## 0.264.0 – FRITZ!Box: mehr steuern (nur dokumentierte Schnittstellen)

Alles läuft über die TR-064-Schnittstelle der FRITZ!Box (nur im Windows-Programm, `electron/fritz-extra.cjs`). Diensttyp und
Steueradresse liest das Programm jedes Mal aus der Beschreibung der Box selbst (`tr64desc.xml`). Aktionen und Argumentnamen
stammen aus AVMs Dienstbeschreibungen (wlanconfigSCPD, x_homeautoSCPD, hostsSCPD, userifSCPD). Abgeglichen wurden sie mit
Beschreibungsdateien einer FRITZ!Box 7690 mit FRITZ!OS 8.25 aus einem öffentlichen Testdaten-Satz und mit den quelloffenen
Bibliotheken fritzconnection und fritz_tr64. avm.de war aus der Entwicklungsumgebung nicht erreichbar.

- **Internet → Gäste-WLAN → „WLAN der FRITZ!Box“:**
  - Zeigt alle WLAN-Netze mit Name, Art (Heimnetz 2,4/5 GHz, Gastnetz), an/aus und Zahl der verbundenen Geräte.
  - Das Gastnetz lässt sich ein- und ausschalten. Vor dem Ausschalten kommt eine Rückfrage.
  - Das Gastnetz wird nur erkannt, wenn die Box es mit der Kennung „guest“ meldet (`X_AVM-DE_GetWLANExtInfo`). Ohne diese Kennung wird nichts geschaltet und nicht nach Reihenfolge geraten.
  - „Name und Passwort für den Aushang übernehmen“ liest nur das Kennwort des Gastnetzes.
  - Das Heim-WLAN schaltet das Programm absichtlich nicht ab.
- **Neuer Reiter „Steckdosen & Smart Home“:**
  - Zeigt die Smart-Home-Geräte der Box (z. B. FRITZ!Smart Energy 200/210, Thermostate, Sensoren) mit an/aus, aktueller Leistung, bisher verbrauchter Energie und Temperatur. Einheiten laut AVM: 1/100 W, Wh, 1/10 °C.
  - Steckdosen lassen sich ein- und ausschalten, immer mit ausdrücklichem ON/OFF, nie „umschalten“. Ausschalten nur nach Rückfrage. Nicht verbundene Geräte werden nicht geschaltet.
  - „Automatik“ heißt: Die Box schaltet nach Zeitplan und kann wieder umschalten. Die Werte sind kein geeichter Zähler.
  - Der Box-Benutzer braucht das Recht „Smart Home“. Fehlt es, sagt das Programm genau das.
- **Geräte im Netz → „Aufwecken“** (Wake on LAN über die Box) für nicht erreichbare Geräte. Die Meldung sagt nur „Weckruf gesendet“; ob das Gerät startet, hängt vom Gerät ab.
- **Verbindung testen** zeigt zusätzlich, ob ein neues FRITZ!OS bereitsteht. Eingespielt wird es nicht; das geht in der Box unter System → Update.
- **Nicht möglich, weil AVM dafür keine Schnittstelle beschreibt:** DNS-Filterlisten, Smart Check, Smart-Home-Routinen, Überlastschaltung, „Einfacher Modus“ am FRITZ!Fon. Das gilt für die Box-Beschreibung von FRITZ!OS 8.25. Im Programm steht das unter „Was nur in der FRITZ!Box selbst geht“.
- **Bewusst nicht eingebaut:** Heim-WLAN abschalten, WLAN-Kennwörter ändern, FRITZ!OS-Update starten.
- Werte in Aktionen werden jetzt für XML maskiert (z. B. „&“ im Namen).

Geprüft: automatische Tests gegen eine nachgebaute Box. Geprüft wurden:
- Gastnetz nur mit Kennung „guest“, Heim-WLAN bleibt unangetastet
- Kennwort nur vom Gastnetz
- Smart-Home-Liste bis Listenende, Einheiten
- ON/OFF ohne TOGGLE, Schutz bei unbekannten und getrennten Geräten
- fehlendes Recht
- Weckruf, Update-Hinweis
- Oberfläche: Rückfragen, Aushang übernehmen, Aufwecken

Außerdem im Browser mit nachgestellten Antworten angesehen (keine Fehler).

Nicht geprüft: an einer echten FRITZ!Box und mit echten FRITZ!Smart-Energy-Steckdosen sowie unter Windows.

## 0.265.0 – Räume: QR auf 12-mm-Band, Raumarten selbst bearbeiten

- **QR-Etikett auf 12-mm-Band:** Die Vorlage „Raum mit QR-Code“ gibt es jetzt auch für 12-mm-Band (P-touch). Am Raum gibt es den Knopf „Auf 12-mm-Band“, in der Raumliste „QR-Etiketten auf 12-mm-Band“ für alle gezeigten Räume. Ist am Standarddrucker 12-mm-Band eingelegt, wählt „QR-Etikett drucken“ das 12-mm-Format von selbst (bisher das nächstliegende 18-mm-Band).
  - **Ehrlicher Hinweis:** Auf 12 mm wird der Code etwa 9,6 mm groß. Bei der Raum-Kennung (25 × 25 Module) sind das rechnerisch 2,7 Druckpunkte je Modul. Der Richtwert ist 3. Die eingebaute Druckprüfung meldet das als Warnung, nicht als Fehler. Am Knopf steht: aus der Nähe scannen (etwa 5–10 cm), 18 oder 24 mm lesen sich sicherer. Nicht mit echtem Band und echter Kamera erprobt.
- **Raumarten selbst bearbeiten** (Räume → „Raumarten“):
  - Die Auswahl bei „Art“ (bisher fest, z. B. „Gästezimmer“) lässt sich umbenennen, ergänzen und entfernen.
  - Umbenennen ändert die Art gleich bei allen Räumen mit, z. B. „Gästezimmer“ → „Hotelzimmer“. Sie steht dann auch so auf Türschildern und QR-Etiketten.
  - Entfernen geht nur, wenn kein Raum die Art mehr hat. Doppelte Namen werden abgefangen.
  - Die oberste Art ist die Vorgabe für neue Räume („Als Vorgabe“). Gespeichert wird unter `wp.raumarten`; die Liste ist in der Datensicherung enthalten.

Geprüft: automatische Tests (Vorlage 12 mm ohne Fehler in der Druckprüfung, Formatwahl bei eingelegtem 12-mm-Band, Umbenennen samt Räumen, Entfernen-Schutz, Doppel, Vorgabe, kaputte gespeicherte Liste, Oberfläche). Im Browser: Umbenennen, Knopf am Raum, Druckseite mit 12-mm-Vorschau (keine Fehler). Nicht geprüft: echter Druck auf 12-mm-Band und Scannen des gedruckten Codes.

## 0.266.0 – Zimmer-QR auf 12-mm-Band: nur Name und Code

- Neue Vorlage **„Zimmernummer mit QR-Code (nur Name und Code)“** für 12-, 18- und 24-mm-Band sowie 50 × 25 mm. Darauf stehen nur der QR-Code und der Name groß, z. B. „Zimmer 111“, ohne Art und Etage. Auf 12 mm ist das Etikett 50 × 12 mm groß.
- „Auf 12-mm-Band“ am Zimmer und in der Raumliste nimmt jetzt diese Vorlage. Liegt im P-touch Band bis 12 mm, nimmt auch „QR-Etikett drucken“ sie von selbst. Die ausführliche Vorlage „Raum mit QR-Code“ gibt es wieder nur ab 18 mm.
- Der Code bleibt auf 12 mm knapp 1 cm groß (Warnung der Druckprüfung: 2,7 statt 3 Druckpunkte je Modul). Aus der Nähe scannen.

Geprüft: automatische Tests (nur Text „Zimmer 111“ und QR-Code, kein Fehler in der Druckprüfung, Formatwahl, Knopf-Adressen) und die Vorschau im Browser. Nicht geprüft: echter Druck und Scan.

## 0.267.0 – Zimmer-QR auf 12-mm-Band: kurzer Code (21 Module)

- Das 12-mm-Zimmeretikett trägt jetzt einen kurzen Code `FOS:R:XXXXXXX` (7 Zeichen, fest aus der Raum-ID berechnet). Damit nutzt der QR-Code die kleinste Größe (21 statt 25 Module, ca. 3,2 statt 2,7 Druckpunkte je Modul).
- „Scannen“ in FacilityOS erkennt den kurzen Code (auch klein geschrieben) und öffnet das Zimmer. Umbenennen ändert den Code nicht. Ein unbekannter oder doppelt passender Code führt zu einer verständlichen Meldung, nie zu einem falschen Raum.
- Alte 12-mm-Etiketten und alle 24-mm-Etiketten funktionieren weiter. Für die normale Handy-Kamera (ohne FacilityOS) bleibt das 24-mm-Etikett „Für die Handy-Kamera drucken“, weil der Web-Link für 12 mm zu lang ist.

Geprüft: tsc, alle Tests (1777), bwip-js liefert 21 Module ohne Druckwarnung, Vorschau im Browser.
Nicht geprüft: echter Druck auf 12-mm-Band, echtes Scannen mit dem Handy.

## 0.268.0 – Schlüsselbrett-Bogen

- Räume & Mängel → „Schlüsselbrett“: A4-Bogen für den normalen Drucker. Oben steht ein großer Code (5,5 cm) für die Zimmerliste, darunter je Zimmer ein Code (2,5 / 3 / 4 cm) mit der Zimmernummer zum Aufhängen über den Haken. Auf Wunsch nur eine Etage.
- Der Listen-Code `FOS:R:ZIMMER` ergibt die kleinste QR-Größe. „Scannen“ in FacilityOS zeigt „Alle Zimmer“, und „Öffnen“ springt direkt in „Alle Räume“ (`/raeume?ansicht=alle`). In der Browser-Version kann man stattdessen Internetadressen für die Handy-Kamera drucken.
- Gedruckt wird nur der Bogen, ohne Menü und Bedienelemente. FacilityOS öffnet das Zimmer in der App, Türen schließt es nicht auf.

Geprüft: tsc, alle Tests (1780), Bildschirm- und Druckansicht im Browser (eine A4-Seite bei 12 Zimmern).
Nicht geprüft: echter Druck, Scannen mit echten Handys am Schlüsselbrett, Windows-Druckdialog.

## 0.269.0 – Aushang „Reparatur melden“ und Name der meldenden Person

- Einstellungen → Handy verbinden → „Aushang ‚Reparatur melden‘“: Druckt ein A4-Blatt mit „Etwas kaputt?“, einem großen QR-Code (11 cm) zur Handy-Seite, drei Schritten und einem freien Zusatz (z. B. Notfallnummer). Gedruckt wird nur das Blatt. Ein Hinweis beim Schlüsselbrett-Bogen führt dorthin.
- Auf der Handy-Seite gibt es beim Mangel jetzt „Dein Name“. Das Feld muss ausgefüllt sein und wird auf dem Handy gemerkt. Der Rechner nimmt höchstens 40 Zeichen ohne Steuerzeichen an. Der Name steht am Mangel („gemeldet von …“) und im Protokoll („· von …“).
- Der Name ist keine Anmeldung mit Passwort. Zugang hat, wer den Code hat und im Haus-WLAN ist, wie bisher. Die Seite läuft auf dem Windows-Rechner mit FacilityOS, ein eigener Server ist nicht nötig.

Geprüft: tsc, alle Tests (1783). Handy-Seite im Browser mit echtem lokalem Server: Name fehlt → Hinweis; mit Name → Meldung kommt im Eingang an; Name bleibt nach Neuladen. Aushang in Bildschirm- und Druckansicht (eine A4-Seite).
Nicht geprüft: echtes Handy im WLAN, echter Ausdruck, Windows-Druckdialog und Windows-Firewall.

## 0.270.0 – Gewinde und Schrauben geführt, Bilder statt Zahlenwand

- Gewinde: Statt eines Formulars mit zehn Messwerten gibt es jetzt große Knöpfe M3–M12 („6 mm dick“). Danach folgt „So schneidest du M8“ mit Schemabild (Loch im Werkstück und Schraube mit Steigung) und den Schritten Vorbohren, Gewinde schneiden und Steigung. Dazu kommt das passende Werkzeug: Schlüsselweite, Inbus und Durchgangsloch aus der vorhandenen Tabelle für metrische Schrauben. Feingewinde und eigene Maße stehen unter „Andere Größe“. Die Fachwerte (d2, D1, d3, h3, As, Überdeckung, Gänge, Rechenweg) sind unter „Mehr Maße für Fachleute“, die ganze Tabelle unter „Alle Gewinde als Tabelle“. Werte und Rechnung sind unverändert.
- Schrauben: Holzschraube mit Schemabild (Anbauteil, Grundholz, Schraube) und drei Schritten: Länge, Vorbohren, Durchgangsloch. Abstände sind unter „Abstände und mehr Werte“, die Tabelle für metrische Schrauben ist zugeklappt.
- Metall, Bau und weitere Fachseiten: Jede Kachel hat ein eigenes Bild (Flamme, Tropfen, Zahnrad …) statt überall dem Taschenrechner.
- Hydraulikpumpe: Das Vorschaubild zeigt jetzt eine Zahnradpumpe statt eines Speichensterns, der an ein Markenzeichen erinnern konnte.

Geprüft: tsc, alle Tests (1786), Ansicht im Browser hell, dunkel und am Handy.
Nicht geprüft: Windows-EXE.

## 0.271.0 – Leitung auslegen: Schemabild, weniger Zahlen auf einmal

- Elektro → Kabel auslegen: Unter dem Urteil steht ein Schemabild Sicherung → Leitung → Verbraucher mit den eingegebenen und berechneten Werten, zum Beispiel B16 A, 2,5 mm² über 20 m, 16 A. Sofort sichtbar sind nur Mindestquerschnitt und Schutzeinrichtung. Belastbarkeit, Spannungsfall, Schleifenimpedanz, maximale Länge und die Vergleichstabelle aller Querschnitte stehen unter „Prüfwerte und alle Querschnitte im Vergleich“.
- Das Urteil, alle Warnungen und die Hinweise „Bemessungsvorschlag, kein Nachweis“ und „Nicht berücksichtigt“ bleiben unverändert sichtbar. An der Rechnung hat sich nichts geändert.

Geprüft: tsc, alle Tests (1787), Ansicht im Browser.
Nicht geprüft: Windows-EXE.

## 0.272.0 – Fachbegriffe mit Erklärung („?“)

- Neues Verzeichnis `src/data/glossary.ts` mit 109 Fachbegriffen in Alltagssprache (Gewinde, Zerspanung, Schweißen,
  Mechanik, Elektro, Bau/SHK, Holz, Kalkulation), teils mit Beispiel. Erklärungen sind allgemein verständliche
  Beschreibungen, keine Grenz- oder Normwerte.
- `src/ui/TermHelp.tsx`: kleines „?“ hinter jeder Feld- und Ergebnisbeschriftung (`Field`, `Stat`), in der ein Begriff
  vorkommt – damit automatisch in allen Rechnern. Antippen öffnet die Erklärung; erneut antippen, daneben tippen oder Esc
  schließt. Die Erklärung wird am Bildschirmrand ausgerichtet (Portal, `position: fixed`) und klappt bei Platzmangel nach oben.
- Kein `<button>` im `<label>` (würde dem Eingabefeld die Beschriftung wegnehmen): `span role="button"`, per Tastatur
  mit Enter/Leertaste bedienbar; das „?“ kommt per CSS und steht nicht im Beschriftungstext. Nicht im Druck.
- Mehrdeutige Wörter werden ausgeschlossen (`not`): Treppen-Steigung, PE-X-Rohr, Rohrreibungszahl λ, Feder (Mechanik),
  Schnittbreite, Widerstands-Belastbarkeit, Beton netto, Material-Zuschlag vs. Kalkulations-Zuschlag u. a. Geprüft an
  allen rund 3.800 Beschriftungen des Programms (314 Treffer gesichtet, Fehlzuordnungen korrigiert).
- Zusätzlich „?“ in den geführten Schritten von Gewinde (Kernloch, Steigung, Schlüsselweite) und Holzschraube
  (Grundholz, Vorbohren).

Geprüft: `tsc`, gesamte Testreihe, neuer Test `fachbegriffe.test.tsx` (Zuordnung, Ausschlüsse, Öffnen/Schließen,
Beschriftung gehört weiter zum Eingabefeld). Browser (Chromium) hell, dunkel und 390 px: Erklärung bleibt im Bild,
keine Seitenfehler.
Nicht geprüft: Bildschirmleser, Windows-EXE, echtes Touch-Gerät.

## 0.273.0 – Name „f.os“

- Angezeigter Name überall „f.os“ statt „FacilityOS“: Seitenleiste (`f<b>.os</b>`), Startbildschirm, Fenstertitel,
  Web-App-Name, Handy- und iPad-Seite, Hinweise, Fehlermeldungen, Assistent.
- Bewusst unverändert (technische Namen, sonst gingen Updates, Sicherungen oder Verknüpfungen verloren):
  Programmdatei `FacilityOS-x.y.z.exe` (`productName`, Update-Erkennung), Update-Pakete `FacilityOS-Update-….fosupdate`,
  Sicherungsordner `FacilityOS-Sicherung`, Desktop-Verknüpfung `FacilityOS.lnk`, Datenordner.
- Logo noch unverändert; Dreieck-Entwürfe liegen dem Nutzer zur Auswahl vor (fremde Markenlogos werden nicht nachgebaut).

Geprüft: `tsc`, gesamte Testreihe (Testtexte angepasst).
Nicht geprüft: Windows-EXE (Fenstertitel, Taskleiste).

## 0.274.0 – Logo: unmögliches Dreieck

- Neues f.os-Logo: eigenes „unmögliches Dreieck“ (Penrose-Dreieck, frei verwendbare geometrische Figur) aus drei
  Flächentönen, in der Öffnung ein Punkt (der „.“ aus f.os). Kein Schriftzug auf den Balken, keine Übernahme
  fremder Markengestaltung.
- In allen sieben Designs in deren Farben, Hintergründe der Designs (Glas-Glanz, Wellen, Warnstreifen, Papier) bleiben.
- Neu erzeugt mit `scripts/make-logos.mjs`: `public/logos/*.svg`, `public/icon.svg`, `build/icon.{svg,png,ico}`,
  `build/splash.bmp` (Entpack-Bild mit „f.os“), `electron/icons/*.{png,ico}` (ICO mit 16–256 px als PNG-Einträge).

Geprüft: Testreihe, `tsc`, Sichtprüfung aller Logos groß und in 16/32 px, Startbild, Seitenleiste im Browser.
Nicht geprüft: EXE-Symbol, Taskleiste und Desktop-Verknüpfung unter Windows.

## 0.275.0 – Name „S.OS“

- Angezeigter Name jetzt „S.OS“ (statt „f.os“): Seitenleiste (`S<b>.OS</b>`), Startbildschirm, Fenstertitel,
  Web-App-Name, Handy-/iPad-Seite, Hinweise, Entpack-Bild (`scripts/make-logos.mjs` neu ausgeführt).
- Logo (unmögliches Dreieck mit Punkt) unverändert; der Punkt steht jetzt für den „.“ in S.OS.
- Technische Namen weiter unverändert (`FacilityOS-x.y.z.exe`, `FacilityOS-Update-….fosupdate`,
  `FacilityOS-Sicherung`, `FacilityOS.lnk`), damit Updates, Sicherungen und Verknüpfung weiter funktionieren.

Geprüft: `tsc`, gesamte Testreihe, Seitenleiste und Entpack-Bild im Browser.
Nicht geprüft: Windows-EXE.

## 0.276.0 – Digitales Maßband SOLA CITO und „Teile messen“ im Zuschnitt

- Quellenlage: SOLA beschreibt den CITO als digitales Maßband (bis 5 m, ±1,0 mm), das per Bluetooth mit der
  eigenen App „SOLA Measures“ (bzw. SOLAFLEX) verbunden wird. Ein Protokoll/SDK für fremde Programme wurde nicht
  gefunden (sola.at war aus der Arbeitsumgebung nicht erreichbar; nur Suchergebnisse/App-Store-Eintrag gesichtet).
  Darum wird **kein Format behauptet**:
  - `src/calc/measureDecode.ts`: Anlernen aus zwei Messungen mit verschiedenen Längen (≥ 5 cm Unterschied).
    Geprüft werden Ganzzahlen (16/32 Bit, beide Byte-Reihenfolgen), Kommazahlen (32 Bit) und Textzahlen in mm,
    0,1 mm, 0,01 mm, cm, m, Zoll; übrig bleibt nur, was bei beiden Messungen auf 0,5 mm den Display-Wert ergibt.
    Binärlesart zusätzlich an Meldungslänge und erstes Byte gebunden. Unplausibles (≤ 0, > 100 m) wird verworfen.
  - `src/ui/citoLink.ts`: Web Bluetooth (wie Kreuzlinienlaser: übliche Dienst-Kennungen + selbst eingetragene),
    hört auf alle meldenden Merkmale, sendet nichts. Ohne Anlernen werden keine Werte übernommen.
  - Windows-Programm: eigener Suchmodus „cito“ (wählt nur ein gemerktes Maßband oder ein Gerät mit „CITO“/„SOLA“
    im Namen automatisch), gemerkte Kennung in `massband.json`.
- Laser-Seite: neuer Reiter „Maßband“ (Bild, 3 Schritte, Anlernen, Mitschnitt, Dienst-Kennung).
- Übernahme über `applyMeasurement` wie beim Bosch-Laser (angeklicktes Längenfeld). Neu `setMeasureCapture`:
  Zuschnitt „Teile messen“ – Leisten: jede Messung ein neues Teil; Platten: erst Länge, dann Breite. Gilt für
  Maßband und Bosch-Laser.

Geprüft: `tsc`, gesamte Testreihe, neuer Test `massband-cito.test.tsx` (mit erfundenen Beispielmeldungen, nicht
dem echten CITO-Format), Browser: Reiter Maßband (hell, dunkel, 390 px), Zuschnitt mit „Teile messen“.
Nicht geprüft: echter SOLA CITO (ob er sich ohne SOLA-App verbinden und so auslesen lässt), Windows-EXE.

## 0.277.0 – Mess-Assistent im Plattenzuschnitt

- Plattenzuschnitt, Schritt 3: „Mit Maßband messen“ öffnet einen geführten Ablauf mit Schrittleiste
  (`src/modules/cutting/PanelMeasureWizard.tsx`):
  1. **Platte** – Werkstoff, Stärke und Rohplatten aus Schritt 1/2 anzeigen und bestätigen (ohne Werkstoff/Stärke kein Weiter).
  2. **Maßband** – verbinden (SOLA CITO); verbunden + angelernt oder Bosch-Laser verbunden → wird übersprungen;
     nicht angelernt → Hinweis mit Link; Ausweg „Ohne Maßband weiter – Maße eintippen“.
  3. **Breite** und 4. **Länge** – Messwert kommt über `setMeasureCapture` und schaltet von allein weiter; eintippen geht immer.
  5. **Wofür?** – Zweck (Seitenwand, Boden/Deckel, Fachboden, Tür/Front, Rückwand, Blende/Sockel, Sonstiges) als
     Bezeichnung, Faserrichtung als Vorschlag (rohe MDF/Span/HDF/OSB: egal; beschichtet/Dekor/Furnier: nach Zweck),
     Anzahl, Prüfung „passt auf Platte …“ (abzüglich Besäumzugabe, Drehung nur bei „Richtung egal“).
  Danach „Teil übernehmen – nächstes messen“ oder „Übernehmen und fertig“; der Schnittplan rechnet sofort neu.
- Faserrichtung je Zweck ist ein Gestaltungsvorschlag, keine Norm- oder Festigkeitsangabe.
- Rechenteil `src/calc/cutting/measureWizard.ts` (`fitsOnStock`, `suggestGrain`) mit Tests.

Geprüft: `tsc`, gesamte Testreihe (u. a. kompletter Assistent-Durchlauf mit simulierten Messwerten), Browser 390 px dunkel.
Nicht geprüft: mit echtem SOLA CITO, Windows-EXE.

## 0.278.0 – Gipskarton im Plattenzuschnitt, „Platte ausmessen“

- **Gipskartonplatten als Werkstoff** (GKB, GKBI, GKF, GKFI). Beim Wechsel auf Gipskarton: Schnittfuge 0 und Randzugabe 0
  (Messerschnitt; eine Randzugabe würde die gefasste Werkskante abschneiden), Stärke 12,5 mm – alles änderbar.
- **Formate zum Antippen:** Einmannplatte 2000 × 600 und 2500 × 625 (HRK), Zweimannplatte 2000/2600/2750/3000 × 1250 (HRAK).
  Quellen: Knauf-Produktseiten (DE/CH) und Händlerangaben; 2600 × 1250 nur bei Händlern gefunden → in der App gekennzeichnet.
  „Übliche Formate – beim Händler prüfen“. Einmann-/Zweimannplatte als Umgangssprache erklärt (Glossar).
- **Gefasst / ungefasst:** Bei gefassten Platten sind die Längskanten im Plan grün. Neue Karte „Kanten anfasen“: je Teil,
  welche Kanten ab Werk gefasst sind und wie viel Meter selbst mit dem Kantenhobel anzufasen sind (Schnittkanten und kurze
  Plattenenden). Keine Angabe zu Fasenwinkel/-tiefe (keine belastbare Quelle) – Herstellerangaben beachten.
  Rechenlogik: `src/calc/cutting/gipskarton.ts`.
- **Mess-Assistent:** neuer Weg „Erst die Platte ausmessen“ – Reststück oder vorhandene Platte mit dem Maßband messen, sie wird
  als Reststück (zuerst verplant) übernommen, danach geht es mit den Teilen weiter. Bei Gipskarton passende Zwecke
  (Wandstück, Deckenstück, Laibung, Verkleidung).
- Der Zuschnitt-Optimierer legt Teile nicht gezielt an die Werkskanten; er zeigt nur, wo sie liegen.

Geprüft: `tsc`, gesamte Testreihe (neu: `gipskarton-zuschnitt.test.tsx`), Browser (1100 px hell, 390 px dunkel, keine
Seitenfehler, kein Querscrollen, grüne Werkskanten sichtbar).
Nicht geprüft: echter Zuschnitt einer Gipskartonplatte nach dem Plan, echtes CITO-Maßband, Windows-EXE, echtes Handy.
Formate nicht mit einem Händler bestätigt.

## 0.279.0 – Zuschnitt als eigener Bereich

- Zuschnitt steht nicht mehr unter „Holz“, sondern als eigener Bereich „Zuschnitt“ (Übersicht, Seitenleiste, direkt nach
  „Haus & Renovierung“). Doppelte Brotkrume „Zuschnitt › Zuschnitt“ vermieden.
- Einstieg „Was schneidest du zu?“ mit drei Bildkarten: **Holzplatten**, **Gipskarton**, **Leisten & Latten**
  (`/zuschnitt`, `?art=gipskarton`, `?art=leiste`). Alte Links bleiben gültig.
- Gipskarton hat einen **eigenen Stand** (`zuschnitt-gipskarton`): Messer-Einstellungen, Zweimannplatte 2000 × 1250
  (Knauf GKB 12,5, HRAK) und Beispielteile (Wandstücke, Laibung) – der Holzplatten-Plan bleibt unberührt. Speichern im
  Projekt, Materialliste und Projektablauf kennen den neuen Stand.
- Trockenbau: Link „Platten genau zuschneiden planen“ führt direkt in den Gipskarton-Zuschnitt.

Geprüft: `tsc`, gesamte Testreihe, Browser (1100 px hell, 390 px dunkel, keine Seitenfehler, kein Querscrollen).
Nicht geprüft: Windows-EXE, echtes Handy.

## 0.280.0 – Reststück ausmessen: „Was passt drauf?“

- Mess-Assistent: Nach „Erst die Platte ausmessen“ kommt ein neuer Schritt **„Was passt auf dein Reststück?“**. Die
  aktuelle Teileliste wird mit demselben Optimierer auf genau dieses Stück verteilt: „Es passen X von Y Teilen“,
  kleiner Schnittplan, Liste je Teil, genutzter Anteil. Danach „Teile dazu messen“ oder „Fertig – zum Schnittplan“.
  Rechenlogik: `remnantFit()` in `src/calc/cutting/measureWizard.ts`. Als Heuristik gekennzeichnet (nicht garantiert optimal).
- Reststücklager: Jedes Lagerstück zeigt „passt: n Teile“ bzw. „passt nichts“ für die aktuelle Teileliste.

Geprüft: `tsc`, gesamte Testreihe, Browser (390 px dunkel, keine Seitenfehler, kein Querscrollen).
Nicht geprüft: echtes Maßband, Windows-EXE, echtes Handy.

## 0.281.0 – Verkofferung: erst planen, dann Einkauf und Zuschnitt

- Neues Modul **Verkofferung** (`/verkofferung`, Bereich „Boden, Wand & Decke“): Rohr oder Schacht mit Gipskarton verkleiden.
  1. Form als Bild wählen: Rohr in der Ecke (2 Seiten), Rohr an der Wand (3 Seiten), unter der Decke in der Ecke / frei.
  2. Gerüst: **Holzlatten** oder **Metallprofile** (UW an Wand/Decke/Boden, CW an Ecken und Querstücken).
  3. Außenmaße (Laser/Maßband nutzbar), Plattenformat zum Antippen (Formate aus 0.278.0), Lagen 1/2.
  4. Ergebnis: Plattenzahl, Zuschnittteile (Vorderseite läuft über die Seitenkanten, Seiten um die Plattendicke schmaler,
     innere Lage kleiner, zu lange Seiten gestoßen), Gerüst zum Ablängen, Stangenzahl (Leisten-Optimierer),
     Einkaufsliste (Platten, Latten bzw. UW/CW, Verbindungsstellen, Befestigung, Schnellbauschrauben, Kantenschutz,
     Fugendeckstreifen, Spachtel). Knopf **„Im Gipskarton-Zuschnitt aufteilen“** übergibt die Teile (alter Stand wird gesichert).
- Abstände sind Eingaben mit Vorgaben aus `DRYWALL_DEFAULTS` (625/250 mm aus Herstellerunterlagen mit Verweis DIN 18181;
  Befestigungsabstand und Spachtelverbrauch übliche Werte). Für Holzlatten als Richtwert gekennzeichnet. Kein Nachweis für
  Brand-, Schall-, Feuchteschutz, keine Aussage zur Tragfähigkeit; Hinweis auf Revisionsöffnung.
- Zuschnitt: Zeile „Lieber erst das Projekt planen …“ mit Korpus · Verkofferung · Wand/Decke. Trockenbau verlinkt die Verkofferung.
- Glossar: UW-Profil, CW-Profil, Revisionsöffnung. Rechenlogik `src/calc/boxing.ts`, Tests `verkofferung.test.tsx`.

Geprüft: `tsc`, gesamte Testreihe, Browser (1100 px hell, 390 px dunkel, keine Fehler, kein Querscrollen, Übergabe in den
Gipskarton-Zuschnitt). Nicht geprüft: Bau eines echten Koffers nach der Liste, Windows-EXE, echtes Handy.
Die Verbindungs-/Schraubenzahlen sind Zählungen aus der Geometrie, keine Herstellervorgabe.

## 0.282.0 – Projektplaner aufgeräumt: eine Schrittliste, Ergebnis, Verkofferung

- Projektseite: Vorher standen dieselben Schritte dreimal untereinander („Ablauf“, „So geht es weiter“, Aufgaben).
  Jetzt bei geführten Projekten: **So geht es weiter** (großer Weiter-Knopf) → **Dein Ergebnis: Zuschnitt und Einkauf**
  → Einkauf → eingeklappt „Überblick: Stand der Arbeit, Einkauf und Kosten“ → Reiter. Status, Kunde, Notizen sind
  eingeklappt (Status als Abzeichen sichtbar). Projekte ohne geführte Schritte sehen den Ablauf wie bisher.
- Neue Karte **Dein Ergebnis**: liest die Stände dieses Projekts (Holzplatten-Zuschnitt, Gipskarton-Zuschnitt,
  Verkofferung) – Teile, Plattenzahl, Ausnutzung, Gerüst – und legt mit einem Knopf alles auf den Einkaufszettel des
  Projekts (Reststücke werden nicht gekauft). `src/modules/ProjectResult.tsx`.
- Projekt-Assistent: unter „Raum & Ausbau“ neu **Rohr verkleiden** (Form, Gerüst, Maße direkt im Assistenten; beim
  Anlegen stehen Verkofferung und Gipskarton-Zuschnitt schon fertig im Projekt) und **Gipskarton zuschneiden**.
  Eigene Schrittlisten dafür (planen → zuschneiden → einkaufen → bauen → anfasen und spachteln).

Geprüft: `tsc`, gesamte Testreihe (neu: `projekt-ergebnis.test.tsx`), Browser 390 px dunkel (Assistent bis Projektseite,
keine Fehler, kein Querscrollen). Nicht geprüft: Windows-EXE, echtes Handy.

## 0.283.0 – Neues Projekt: einfach hinschreiben, was man vorhat

- Erster Schritt im Projekt-Assistenten heißt jetzt „Was hast du vor?“ mit einem großen Textfeld. Beispiel:
  „Im Bad das Abwasserrohr verkleiden, 30 × 25 cm, 2,5 m hoch“.
- `src/calc/projectIntent.ts`: Erkennung über Stichwörter, nur lokal, ohne Internet und ohne KI. Sie schlägt bis zu
  drei passende Projektarten mit dem Grund vor („erkannt an: …“), z. B. Rohr verkleiden, Möbelstück, Regal, Raum renovieren (mit den
  erkannten Arbeiten wie Laminat, Streichen, Tapezieren), Steckdosen, Sanitär, Terrasse. Sie liest auch Maße
  („80 × 200 × 60 cm“, „2,5 m hoch“, „80 breit“, „4 Böden“, „zwei Türen“) und vorhandene Räume aus der Raumliste.
- Antippen übernimmt die Auswahl. Erkannte Maße füllen den Schritt für Möbel- bzw. Koffermaße vor, der Raum wird
  zugeordnet, und der Text wird zur Notiz (bei kurzem Text auch zum Namen). Die Gewerk-Kacheln stehen weiter darunter.
- Ehrlich: Wird nichts erkannt, kommt ein Hinweis, und die Beschreibung wird trotzdem als Notiz gespeichert. Fehlende Maße bleiben beim
  Startwert und müssen gemessen werden. Zahlen ohne Einheit werden gedeutet (< 10 m, < 400 cm, sonst mm); das steht im
  aufklappbaren Bereich „Wie funktioniert das Erkennen?“.

Geprüft: `tsc`, die gesamte Testsuite inkl. der neuen Tests `projekt-erkennung` (Erkennung, Maße, Räume, „nichts erfinden“) und
`projekt-erkennung-ui` (Text → Vorschlag → Koffermaße im Entwurf, Notiz). Im Browser geprüft bei 390 px dunkel und 1100 px hell:
keine Fehler, kein seitliches Scrollen.
Nicht geprüft: Windows-EXE, echtes Handy. Die Erkennung ist eine Stichwortliste; ungewöhnliche Formulierungen
oder Tippfehler erkennt sie nicht. Bei echten Nutzertexten nicht erprobt.

## 0.284.0 – Schrauben-Etiketten: Sechskant, schneller Mehrfachdruck, Holzdübel, Winkel, Längenmessung

- **Sechskant wählbar:** Hat eine Schraubenart nur einen Antrieb (z. B. Sechskant-Holzschraube DIN 571), ist er gleich
  vorgewählt, und die Schlüsselweiten (SW) stehen sofort zur Wahl. Bisher musste man erst „Außensechskant“ antippen.
  Wählt man den Kopf „Sechskant“ (z. B. Spanplattenschraube), wird Außensechskant vorgewählt. Durchgesehen
  wurden alle Arten: Konstruktionsschraube Teilgewinde und Dübelschraube hatten einen Sechskantkopf ohne SW-Antrieb; SW ist
  dort ergänzt. Ein Test prüft jetzt jede Art mit Sechskantkopf. Ein zweites Antippen des gewählten Antriebs hebt ihn nicht mehr auf.
- **Fehler „Schraube ändert sich nicht“ behoben:** Auf der Druckseite galten die vom vorigen Etikett übernommenen Texte
  als selbst eingetippt und wurden beim Wechsel nicht ersetzt („bleibt Holz-Sechskantschraube“). Jetzt gelten sie als
  eingesetzt und werden beim Wechsel ersetzt.
- **Schneller mehrere Schrauben drucken:** In der Bibliothek wird ein Schrauben- oder Dübel-Etikett jetzt gleich auf der Seite
  gedruckt. Danach wählt man oben einfach die nächste Schraube oder Größe und druckt wieder. Die eigene Druckseite
  gibt es weiter als Link. Mehrere Größen auf einmal (je ein Etikett) gingen schon vorher.
- **Holzdübel im Dübel-Etikett:** Holzdübel geriffelt, mit Spiralnut, glatt (Rundstab) und Flachdübel (Größe 0, 10, 20; Maße als
  „ca.“ / Richtwert). Vorbohren: Bohrer = Dübel-Ø, in jedes Teil etwa halbe Dübellänge + 1 mm (Werkstattregel, Richtwert);
  Flachdübel: Nut mit der Flachdübelfräse in der Dübelgröße.
- **Neue Kategorie „Winkel & Verbinder“** beim Schrauben-Etikett: Winkelverbinder, verstärkt mit Rippe, Stuhlwinkel, Flachverbinder,
  Lochband, T-Verbinder, Balkenschuh, jeweils mit Skizze. Größen sind übliche Handelsgrößen (Richtwert); wo es keine feste Reihe gibt, wird die Größe nach Packung
  eingetragen. Ausdrücklich ohne Belastungsangaben: Befestigungsmittel und Anzahl laut Hersteller.
- **„Wie wird die Länge gemessen?“** (aufklappbar mit Bild beim Eintippen der Länge): Senk- und Trompetenkopf mit der ganzen
  Länge; Linsensenkkopf bis zur Senkkante (die Wölbung zählt nicht); alle anderen Köpfe ab der Unterseite des Kopfes; ohne Kopf
  die ganze Länge. Das ist die übliche Regel der Schraubennormen (aus Fachwissen, nicht gegen die Normausgaben geprüft); bei Sonderschrauben gilt die Packung.
- Alter Fehler gefunden: „Linsenkopf“ wurde als Senkkopf gezeichnet (das Wort enthält „senk“). Behoben.
- Handy: Lange Schraubennamen ragten über den Rand; sie brechen jetzt um.

Geprüft: `tsc`, die gesamte Testsuite inkl. des neuen Tests `schrauben-sechskant` (Sechskant überall, Druckseite übernimmt den Wechsel,
Holzdübel, Winkel, Längenmessung). Angepasst wurden `bibliothek-drucker` (jetzt Druck auf der Seite statt Link),
`schrauben-katalog` (Arten ohne feste Größenreihe nur mit Hinweis „laut Packung eintragen“) und `schrauben-skizzen` (Antrieb „kein Antrieb“, Linsenkopf).
Im Browser bei 390 px dunkel und 1100 px hell geprüft (Schlüsselschraube → SW 13 → Ø 8 → Messbild): keine Fehler, kein seitliches Scrollen.
Nicht geprüft: echter Druck auf P-touch/MakeID (nicht in der Sitzung verfügbar), Windows-EXE, echtes Handy.

## 0.285.0 – Mini-Etikett für Kleinteilmagazine

- Neue Bibliotheks-Vorlage **„Kleinteilmagazin (Mini-Etikett fürs Schubfach)“** unter Schrauben & Befestigung › Fächer &
  Sortimentskästen. Bänder: 12 mm (Vorgabe), 9, 18 und 24 mm. Die Schrauben-Auswahl füllt sie wie das normale Schrauben-Etikett
  (auch „Mehrere Größen – je ein Etikett“).
- **Feste Länge = Breite des Schildfelds:** In Schritt 2 fragt die Vorlage „Wie breit ist das Schildfeld am Fach?“ (Vorgabe 35 mm).
  Das Band wächst bei langem Text nicht mit.
- **Kleiner statt gequetscht:** Passt ein Text nicht in die Breite, wird die Schrift kleiner gesetzt (neue Eigenschaft
  `shrink` an Textfeldern, in `resolve`; kleinste Schrift 3,5 pt, darunter wird wie bisher schmaler gedruckt). Auf 12 mm Band
  gibt es drei statt zwei Zeilen. Wird die kleinste Schrift kleiner als 5 pt, kommt ein Hinweis (weniger Angaben, breiter
  messen oder breiteres Band). Auf 24 mm dieselben Angaben gut lesbar.

Geprüft: `tsc`, die gesamte Testsuite inkl. des neuen Tests `kleinteilmagazin` (12 mm: drei Zeilen, feste Länge, kein Stauchen, alles im Band;
24 mm größer; Auswahl füllt drei Zeilen; Feld für die Schildfeld-Breite). Im Browser bei 390 px dunkel und 1100 px hell (Vorschau 35 × 12 mm,
drei Zeilen) geprüft: keine Fehler, kein seitliches Scrollen.
Nicht geprüft: **echter Druck auf der P-touch** – wie lesbar 4–5 pt auf 12 mm Band wirklich sind, muss am Gerät ausprobiert werden. Windows-EXE.

## 0.286.0 – Verkofferung: Kanten immer anfasen

- Die Verkofferung führt das Anfasen jetzt immer mit: eigener Schritt in der Schrittliste und die Karte „Kanten anfasen – immer“ auf der Seite
  (alle selbst geschnittenen Kanten leicht anfasen, auch Stöße und Ecken; die ab Werk gefasste Längskante der Platte bleibt).
- Dazu die Gesamtlänge der Schnittkante aus dem Schnittplan (`chamferLength`; bei ungefasster Platte `chamferLengthAll`).
  Maß der Fase und der Spachtelfuge: laut Plattenhersteller (keine eigenen Herstellerwerte erfunden; „etwa 45°“ ist eine übliche Werkstattangabe).
- Der Gipskarton-Zuschnitt zeigte die Kanten schon seit 0.278; der Projekt-Ablauf hatte den Schritt „Kanten anfasen und spachteln“.

Geprüft: `tsc`, Tests (Schritt und Kantenlänge, Karte auf der Seite). Nicht geprüft: echter Bau eines Koffers, Windows-EXE, echtes Handy.

## 0.287.0 – Etiketten: automatische Länge und eigene Beschriftung

- **Automatische Länge** im Schnelldruck: Bandetiketten (P-touch) sind nur so lang, wie der Text es braucht – kürzer als die Vorlage bei kurzem Text, länger bei langem. Bibliotheks-Vorlagen nutzen `fitBandLength`, einfache Standardvorlagen `autoLength` (`src/print/autoLength.ts`). Bei mehreren Etiketten in einem Auftrag bekommt jedes seine eigene Länge. Schalter „Länge automatisch anpassen“ (aus = feste Länge der Vorlage; eine Länge aus der Bibliothek-Adresse bleibt fest).
- **Bleibt fest:** Sicherungsbeschriftung (18 mm = Teilungseinheit), Kabelfahne, Etiketten mit QR-/Strichcode oder Tabelle, Schlauch, Kleinteilmagazin (feste Länge = Schildfeld).
- **Eigene Beschriftung** (`/drucken?frei=1`, Kachel auf der Startseite des Druckens): Bandbreite 6–24 mm, ein-/zwei-/dreizeilig (zwei Zeilen ab 12 mm, drei ab 18 mm – nach vorhandenen Vorlagen), Sonderzeichen und Symbole, mehrere Etiketten mit Anzahl in einem Druckauftrag.
- Nicht umgestellt: Geräte-Etikett, Kabel-Schlauch, Gefahr & Schilder (eigene Längenlogik).
- Geprüft: Tests (Länge kürzer/länger, nichts gestaucht, feste Vorlagen unverändert, freier Modus mit mehreren Etiketten), Browser 390/1100 px ohne Seitenüberlauf.
- Nicht geprüft: echter Druck auf P-touch (Lesbarkeit, tatsächlicher Bandverbrauch), Windows-EXE, Handy.

## 0.288.0 – Gang-Berater für Akkuschrauber mit Gängen (Metall)

- Neue Karte oben in „Bohren“ (`src/modules/GearAdvisor.tsx`, Rechnung in `src/calc/gearAdvisor.ts`): Arbeit (Loch bohren, Stufenbohrer, Bohrkrone/Lochsäge, Gewinde schneiden), Metall (Stahl, Edelstahl, Aluminium) und Durchmesser bzw. Gewinde wählen → Soll-Drehzahlbereich und Gangvorschlag.
- Beim Gewinde zwei Schritte: Kernloch bohren (Tabellenwert aus `threadData.ts`) und Gewinde schneiden, mit Hinweis auf Abreißgefahr.
- **Keine erfundenen Gerätewerte:** Wie schnell jeder Gang dreht, trägt der Nutzer aus der Betriebsanleitung ein (4 Felder, bleibt gespeichert, `wp.gears`). Ohne Eintrag gibt es die Soll-Drehzahl, aber keinen Gang. Vorschlag = niedrigster Gang, dessen Höchstdrehzahl die Mitte des Soll-Bereichs erreicht; Hinweise bei „Maschine zu langsam“ und „kleinster Gang schon zu schnell“.
- Schnittgeschwindigkeiten: vorhandene Richtwerte (`drillingData.ts`); neu für Gewindebohren Stahl 5–10, Edelstahl 2–5, Aluminium 8–15 m/min – allgemeine Werkstatt-Richtwerte, **nicht normativ, nicht herstellergeprüft**, Herstellerangaben gehen vor. Bohrkrone nutzt die Lochsägen-Werte.
- Geprüft: Tests (Rechnung, Gangwahl unabhängig von der Eingabereihenfolge, Speichern, Gewinde-Ablauf), Browser 390/1100 px ohne Seitenüberlauf.
- Nicht geprüft: echte Maschine (Gangdrehzahlen, Drehmoment), echtes Gewindeschneiden, Windows-EXE, Handy.

## 0.289.0 – Etiketten: nur TZe-Band, weniger Kategorien, mehr QR-Möglichkeiten

- **Nur TZe-Band** (Brother P-touch): Bibliothek und Kacheln „Etikett drucken“ zeigen nur noch Endlosband in TZe-Breite (`printableOnTze` in `src/print/tze.ts`). Ausgeblendet sind Stanzetiketten (50 × 25, 62 × 29, 100 × …), Schlauch (HSe) und Gestaltungen ohne TZe-Format (Gerät ausführlich, Typenschild, Kiste, Versand/Paket). Entfernt aus der Bibliothek: Filter „Art“ und Material-Übersicht Brother/MakeID. **Im Code bleiben** die Formate und Drucker-Anbindungen (gespeicherte Aufträge, Bon-/Zettel-Modul, Kabel-Schlauch-Seite) – sie werden nur nirgends mehr angeboten. Ohne eingerichteten Drucker schlagen die Kurzwege jetzt ein TZe-Band vor (12 mm zuerst, sonst 24 mm) statt 62 × 29 mm. Neue eigene Vorlagen starten als Band 60 × 12 mm. Fortlaufende Nummer und Werkzeugkennzeichnung (40 × 12) sind jetzt Band.
- **Kategorien:** „Versand & Allgemein“ → „Freitext & QR-Code“ (Versand/Paket gibt es nicht mehr); „Sicherheit & Hinweise“ und „Prüfung & Wartung“ → eine Kategorie „Warnung, Prüfung & Wartung“ mit Unterbereich „Warnen & Hinweisen“. 10 → 9 Kategorien.
- **QR-Codes** in „Eigene Beschriftung“ (`/drucken?frei=1`): Modus „Mit QR-Code“ ab 12 mm Band, Art Internetseite, Text, WLAN (WIFI:-Format), Telefon (tel:), E-Mail (mailto:), ein bis zwei Zeilen neben dem Code, mehrere Etiketten je Auftrag. Inhalte in `src/print/qrContent.ts`. Neue Bibliotheks-Gestaltung „QR-Code mit ein bis zwei Zeilen“. Die Seite zeigt die Feinheit des Codes (Druckpunkte je Feld, Richtwert ≥ 3, unter 2 nicht verlässlich); die Druckprüfung vor dem Druck bleibt zusätzlich.
- **Fehler behoben:** Bei Etiketten mit Code verkürzte die automatische Länge das Band so weit, dass der Text neben dem Code wegfiel. `fitBandLength` verlangt jetzt, dass alles Eingetragene mit Platz und der Code in voller Größe drauf sind.
- Oberfläche: „Eigene Beschriftung“ in vier nummerierten Schritten (Art, Band und Zeilen, Inhalt, Ansehen und drucken), Untertitel nennt TZe-Band.
- Geprüft: Tests (nur TZe, Kategorien, QR-Inhalte inkl. WLAN-Sonderzeichen, QR-Modus, Länge bei QR-Etiketten), Browser 390/1100 px ohne Seitenüberlauf.
- Nicht geprüft: echter Druck auf P-touch, **echter Scan** der QR-Codes mit Handys (besonders 12-mm-Band), Windows-EXE.

## 0.290.0 – Etiketten: Länge selbst bestimmen, Symbol und QR-Code links oder rechts

- **Länge:** Neben „automatisch“ lässt sich eine **feste Länge** (mm) eintragen. Bei fester Länge wird zu langer Text **kleiner gedruckt statt gequetscht** (Schrift passt sich an, Mindestgröße 3,5 pt wie beim Kleinteilmagazin); ein Symbol zählt dabei zur gewählten Gesamtlänge. Gemeinsame Bedienelemente: `LayoutControls`.
- **Seite:** Symbol (Text-Etikett) bzw. QR-Code (QR-Modus) steht **links oder rechts** vom Text (`mirrorDoc` in `src/print/autoLength.ts`; Rahmen bleiben). „In der Mitte“ gibt es bewusst nicht.
- Gilt in „Eigene Beschriftung“ (neuer Schritt „Länge und Anordnung“) und im Schnelldruck für Vorlagen, deren Länge sich anpassen lässt (nicht: QR-/Strichcode-Vorlagen mit festem Layout, Tabellen, Sicherungsbeschriftung, Kabelfahne).
- Geprüft: Tests (Seite links/rechts für QR und Symbol, feste Länge mit/ohne Symbol, kleinere Schrift statt Stauchung, Bedienung), Browser 390/1100 px ohne Seitenüberlauf.
- Nicht geprüft: echter Druck (Lesbarkeit kleiner Schrift auf Band), echter QR-Scan, Windows-EXE.

## 0.291.0 – Ein Knopf „Nach Updates suchen“

- Das Online-Update (seit 0.119 ausgeblendet) ist wieder an: `UPDATE_FLAGS.online = true`. Einstellungen › Programm aktualisieren zeigt jetzt oben **einen** großen Knopf „Nach Updates suchen“ (`EasyUpdate`): prüft App-Dateien **und** Programmdatei (Exe), meldet in einfachen Worten „Alles auf dem neuesten Stand“ / „Neue Version … ist bereit“ → „Jetzt neu laden und verwenden“ / „Programmdatei … installieren“. Vor dem Umschalten wird ein Sicherungsstand angelegt (`safeSnapshot`).
- Quelle, Zugriffsschlüssel und Einzelschritte stehen in „Für Fachleute“ (zugeklappt); Update-Paket (.fosupdate) bleibt darunter.
- Automatische Prüfung beim Start/alle 4 h wie zuvor (abschaltbar). „Im Update-Repository liegt noch nichts“ ist kein Fehler mehr und löst keinen Hinweis beim Start aus.
- Die Programmdatei-Aktualisierung lädt nur aus dem öffentlichen Update-Repository, mit Prüfsumme (unverändert, `electron/shell-update.cjs`); keine Installer, keine Systembefehle.
- **Voraussetzung:** Das öffentliche Update-Repository (`jiuh9uio/workshop-pro-updates`) muss von der Actions-Pipeline befüllt werden (Secret `UPDATES_TOKEN`). Solange der Windows-Build wegen der GitHub-Abrechnung nicht läuft, findet der Knopf nichts Neues. Von hier aus war die Adresse nicht prüfbar (404 über den Zugangsfilter).
- Geprüft: Tests (Knopf, aktuell/neu/Fehler/„noch nichts“, Programmdatei-Angebot, Paket-Modus per Schalter), Browser mit nachgebildeter Desktop-Schnittstelle.
- Nicht geprüft: echtes Update in der Windows-EXE (alte EXE ohne den neuen Knopf kann ihn nicht erhalten – einmal manuell die neue EXE holen), echtes Update-Repository, Neustart nach Programm-Update.

## 0.292.0 – „Etikett drucken“ und „Fertige Etiketten“ zusammengelegt, mehr Vorlagen

- Der Reiter „Fertige Etiketten“ ist weg. Unter „Etikett drucken“ gibt es oben einen Umschalter **Vorlagen | Fertige Etiketten (nach Bereich)**; die Bibliothek erscheint dort unverändert (Suche, Bereiche, Direktdruck). Die alte Adresse `?reiter=bibliothek` (auch `&kat=…&unter=…`, z. B. von den Schnellwegen in den Modulen) zeigt dieselbe Ansicht. Der Umschalter erscheint nur auf der Startansicht, nicht innerhalb einer geöffneten Vorlage. Die Kachel „Bibliothek mit … öffnen“ entfällt (der Umschalter ersetzt sie). Reiter 8 → 7.
- **Fünf neue Vorlagen** auf TZe-Band (Schnelldruck, mit Länge automatisch/fest und Symbol-/Code-Seite): Lagerplatz (18 mm), Raumschild (18 mm), Ersatzteil (12 mm), Inventar mit QR-Code (18 mm), Prüfplakette schmal (12 mm; nur aus dokumentierter Prüfung). Inhalte liegen im bedruckbaren Mittelstreifen (12 mm ≈ 9,9 mm, 18 mm ≈ 15,8 mm, aus `ptouch.ts`); ein Test prüft das.
- Geprüft: Tests (Umschalter, alte Adresse, neue Vorlagen TZe-tauglich und im Streifen), Browser 1000 px ohne Seitenüberlauf.
- Nicht geprüft: echter Druck der neuen Vorlagen (Textgrößen auf Band), Windows-EXE.

## 0.293.0 – Prüfplakette mit QR-Code, eigene Angaben am Gerät

- Die Geräteverwaltung gibt es schon (Werkstatt & Lager › Geräte: Stammdaten, Historie mit Wartung/Prüfung/Kalibrierung/Störung/Reparatur/Diagnose/Notiz, Aufgaben, Kosten, Fotos, QR-Code). Erweitert, nicht neu gebaut:
- **Neue Etiketten „Prüfplakette mit QR-Code“** auf TZe-Band **18 mm** und **24 mm (groß)**: links QR-Code, rechts „Geprüft/Kalibriert am …“, „Nächste: …“ (24 mm: auch „durch …“) und Kennung · Name. Der QR-Code trägt die dauerhafte Gerätekennung; „Scannen“ in S.OS öffnet damit das Gerät samt Historie. Quelle bleibt „Dokumentierte Prüfungen“: Es gibt sie nur zu einem Prüf- oder Kalibriereintrag in der Historie, und **nie bei „nicht bestanden“**. Knopf „Prüfplakette mit QR-Code (18 mm Band)“ auf der Geräteseite, sobald eine Prüfung eingetragen ist. Ob das Gerät sicher ist, sagt die Plakette nicht – sie zeigt nur, was dokumentiert wurde (keine Prüfbescheinigung).
- **Eigene Angaben** je Gerät (`Asset.extra`, Name + Wert frei, z. B. „Nennleistung – 1400 W“): hinzufügen, ändern, entfernen; Namensvorschläge sind nur Namen, keine Werte. Wird mit den Geräten gespeichert und gesichert; ältere Daten bleiben unverändert gültig.
- Geprüft: Tests (Angaben speichern/entfernen, Historie sichtbar, Link erst nach Prüfung, Plakette nur bei bestandener Prüfung, QR = Kennung, TZe-tauglich), tsc.
- Nicht geprüft: echter Druck der Plakette (Lesbarkeit auf 18-mm-Band), echter Scan mit Handy, Windows-EXE.

## 0.294.0 – Updates direkt aus dem Programm-Repository (ein Repository, kein Schlüssel)

- Das Repository `jiuh9uio/Fos` ist öffentlich. Deshalb holt S.OS Updates jetzt **direkt dort** – das zweite „Update-Repository“ (`workshop-pro-updates`) und das Secret `UPDATES_TOKEN` werden nicht mehr gebraucht:
  - **App-Dateien:** `https://raw.githubusercontent.com/jiuh9uio/Fos/claude/workshop-pro-app-lozgih/werkstatt/` (`GITHUB_UPDATE_URL`). Sie sind sofort nach dem Push abrufbar, ohne auf den Windows-Build zu warten. Eine gespeicherte Quelle aus dem zweiten Repository wird beim Start automatisch auf die neue umgestellt.
  - **Programmdatei (Exe):** Veröffentlichungen von `jiuh9uio/Fos`. Gewählt wird die neueste **mit fertiger Programmdatei** (`pickFromList`) – während der Build läuft und die allerneueste Veröffentlichung noch ohne Dateien ist, meldet der Knopf keinen Fehler mehr, sondern nimmt die vorherige.
  - Öffentliche Quellen bekommen nie einen Zugriffsschlüssel (`isPublicBase`).
- Der Workflow-Schritt „Öffentliches Update-Repository füllen“ bleibt unverändert bestehen (schadet nicht, wird aber nicht mehr gelesen).
- **Einmalig nötig:** Die Exe aus 0.291–0.293 liest die Programmdatei noch aus dem alten zweiten Repository. Diese Version (0.294.0) einmal von Hand aus dem Release holen; danach reicht der Knopf „Nach Updates suchen“ für alles.
- Geprüft: Tests (neue Quelle, Umstellung der gespeicherten Quelle, Veröffentlichung ohne Dateien wird übersprungen), tsc; `update.json` der Quelle von hier aus abgerufen und gegen `validateManifest` geprüft (224 Dateien, Version 0.293.0).
- Nicht geprüft: echtes Update in der Windows-EXE, Programm-Update mit Neustart.

## 0.295.0 – Kühlgeräte: QR-Etikett und Scan

- Kühlprotokoll › Meine Kühlgeräte: je Gerät „QR-Etikett drucken“ → Druckmodul mit fertig ausgefülltem QR-Etikett (18 mm TZe-Band: QR-Code, Gerätename, „Kühlprotokoll“; Länge und Seite einstellbar). Der Code trägt die Kennung `FOS:kuehl:<id>`.
- „Scannen“ in S.OS erkennt die Kennung: zeigt Gerät, Grenzwerte und die letzte tatsächliche Messung und öffnet `/kuehlprotokoll?geraet=<id>` – die Temperatur-Eingabe für dieses Gerät ist gleich offen.
- **Bewusst nicht gebaut: erzeugte („gerandomisierte“) Werte für die Vergangenheit.** Das Kühlprotokoll dient der Lebensmittelüberwachung; Messwerte, die nie gemessen wurden, wären gefälscht (und widersprechen „Nichts erfinden“ und „fehlende Eingaben nicht durch erfundene Werte ersetzen“). Echte, vergessene Messungen lassen sich weiter **mit Datum und Uhrzeit nachtragen** (Haken „nachtragen“ in der Eingabe); Einträge werden nur mit Grund gestrichen, nie gelöscht.
- Geprüft: Tests (Scan-Auflösung, Link zum Etikett, Eingabe öffnet per Adresse). Nicht geprüft: echter Druck, echter Scan mit Handy/Tablet, Windows-EXE.

## 0.296.0 – Kühlprotokoll: echte Messungen schnell nachtragen

- Neuer Reiter „Nachtragen“: Monatstabelle je Gerät (Tag × Runde), Monat für Monat zurückblättern („Eintragen und zum Vormonat“). Nur eintragen, was auf den Papierbögen steht; leere Felder bleiben leer. Aus Excel lässt sich eine Spalte oder ein Block (Tab/Zeilenumbruch) direkt in ein Feld einfügen. Bereits vorhandene Messungen erscheinen als „schon da“ und werden nie überschrieben.
- Alle so gespeicherten Werte gelten als „nachgetragen“ (Speicherzeit ≠ Messzeit) und tragen den Vermerk „nachgetragen aus Papierbogen (Uhrzeit pauschal …)“. Die Uhrzeit je Runde ist ein änderbarer Platzhalter (07:30 / 12:00 / 17:30), wenn der Bogen keine hat. Pflicht: Kürzel; Zukunft und unlesbare Werte werden abgelehnt; Werte außerhalb der Grenzwerte werden vor dem Speichern gezählt und zum Gegenprüfen angezeigt.
- Weiterhin **keine erzeugten oder gerandomisierten Werte**: Das Programm trägt nur ein, was der Nutzer eingibt (`addBackfill` in `store/coolLog.ts`).
- Geprüft: Tests (Speichern, Kennzeichnung, Zukunft/Unsinn, Einfügen aus Tabelle, vorhandene Werte unverändert). Nicht geprüft: Bedienung am echten Tablet, Windows-EXE.

## 0.297.0 – Internet & Hausnetz: Ausfall-Auswertung, Verwaltungs-QR, WLAN-Etikett

- **Ausfallprotokoll:** Kennzahlen für 7/30/90 Tage (Anzahl, zusammen ohne Internet, längster Ausfall, Erreichbarkeit – nur für die Zeit, in der das Programm lief), Balkenbild „Ausfallminuten je Woche“ (8 Wochen) und ein sachlicher **Text für den Anbieter** zum Kopieren (nur aufgezeichnete Ausfälle, mit Messmethode und Hinweis auf ungenaue Enden). Rechnung getrennt in `src/calc/net/outageStats.ts`, mit Tests; nichts wird geschätzt oder ergänzt.
- **Geräte im Netz:** je Gerät (außer dem eigenen Rechner) „Verwaltungs-QR“ → fertig ausgefülltes QR-Etikett (18 mm Band) mit `http://<IP>`; der Code öffnet die Seite des Geräts (z. B. Drucker, Router) im Browser. Hinweis: Wechselt die Adresse (DHCP), stimmt der Code nicht mehr – für Drucker und Router in der FRITZ!Box eine feste Adresse vergeben.
- **Gäste-WLAN:** neben dem A4-Aushang „Als Etikett drucken (24 mm Band)“: QR-Code im Standardformat `WIFI:T:…;S:…;P:…;;`, daneben Netzname und Passwort. (Der Code wurde nicht mit echten Handys gelesen.)
- **Ruhiger:** FRITZ!Box-Verbindung und Fernzugriff stehen jetzt zugeklappt unter „Für Fachleute“; oben bleiben Ampel „Internet ist da / Kein Internet“, Neustart-Zeitschalter und Ausfallprotokoll.
- **Bewusst nicht gebaut:** das WLAN eines Druckers per Programm einstellen. Dafür gibt es keine dokumentierte Schnittstelle (PT-E560BT: Bluetooth; Epson-Bondrucker: Einrichtung am Gerät bzw. dessen Seite). Hilfsmittel: Verwaltungs-QR öffnet die Geräteseite, das WLAN-Etikett liefert Name und Passwort zum Abtippen.
- Geprüft: Tests (Auswertung, Wochenbalken, Anbieter-Text, Karte, Verwaltungs-QR, WLAN-Etikett). Nicht geprüft: an echter FRITZ!Box, echter QR-Scan, Optik im Browser, Windows-EXE.

## 0.298.0 – WLAN-Etikett für ein Gerät (z. B. WiFi Direct am Drucker)

- Internet & Hausnetz › Gäste-WLAN: neue Karte „WLAN-Etikett für ein Gerät“. Name und Passwort des Geräte-WLANs (bei WiFi Direct im Handbuch oder im Gerätemenü zu finden) werden eingetragen; daraus entsteht ein QR-Etikett (18 oder 24 mm TZe-Band) im Standardformat `WIFI:T:…;S:…;P:…;;` mit Beschriftung und Zugangsdaten zum Abtippen. Prüfung wie beim Aushang (Name ≤ 32 Byte, Passwort 8–63 Zeichen).
- Das Programm stellt am Drucker selbst nichts ein (keine dokumentierte Schnittstelle). Hinweis im Programm: Bei WiFi Direct druckt das Handy meist direkt, hat dann aber kein Internet.
- Geprüft: Test (Etikett-Link mit WIFI-Code, zu kurzes Passwort sperrt den Knopf). Nicht geprüft: echter QR-Scan am Handy, echter Drucker, Windows-EXE.

## 0.299.0 – Fertige Etiketten für Elektro-Kleinteile (Hülsen, Kabelschuhe, Klemmen)

- Drucken › Etiketten › Elektro › „Hülsen, Kabelschuhe & Klemmen“: drei Vorlagen zur Wahl – **nur Kürzel** (3 cm lang, höchstens 4 cm; zu langer Text wird kleiner statt breiter), **nur lange Beschriftung** (wächst mit dem Text) oder **Kürzel und lange Beschriftung**. Bänder 12/18/24 mm (Beides: 18/24 mm).
- Auswahl wie bei den Schrauben: Teil → Größe/Farbe → Zusatz. Teile: Aderendhülse (Farbe nach DIN-Farbreihe), Zwillings-Aderendhülse, Ring-/Gabelkabelschuh (optional Schraube M3–M10), Flachsteckhülse (optional Steckbreite), Stoßverbinder, Stiftkabelschuh, WAGO 221, WAGO 2273, „Anderes Teil“ zum Selbsteintragen. Farben und Bereiche kommen nur aus `calc/connectors.ts` (mit Quellenvorbehalt); die Kürzel (AEH, RKS, …) sind Vorschläge und ließen sich im Etikett ändern. Eigene Eingaben werden nie überschrieben.
- Neu: `Design.maxLen` (größte Länge je Gestaltung) – gilt für Auto-Länge, feste Länge und die Längen-Eingabe.
- Nicht enthalten: „Vakuumklemmen“ – dazu gibt es im Programm keine belegten Angaben; über „Anderes Teil“ beschriftbar.
- Geprüft: Tests (Texte, Längen 3/4 cm, drei Etikett-Arten, Auswahl-Oberfläche), Browser-Ansicht 390/1100 px. Nicht geprüft: echter Druck, Windows-EXE.

## 0.300.0 – Farbpunkte bei den Elektro-Kleinteilen

- In der Auswahl (Elektro › Hülsen, Kabelschuhe & Klemmen) steht vor jeder Farbe ein Farbpunkt: Aderendhülsen (DIN-Farbreihe), Kabelschuhe (rot/blau/gelb), WAGO 2273 (Deckelfarbe), WAGO 221 (orange). Zwillings-Aderendhülsen haben keinen Punkt, weil die Farbe je Hersteller verschieden ist. Die Farbwerte stammen aus `calc/connectors.ts`; der Farbname steht weiter im Text – Farbe ist nie die einzige Angabe.
- Das gedruckte Etikett bleibt einfarbig (TZe schwarz auf Band); die Farbe steht als Wort darauf.
- Geprüft: Test (Punkte je Teil), Browser-Ansicht. Nicht geprüft: echter Druck, Windows-EXE.

## 0.301.0 – Verwaltungs-QR auf 24-mm-Band

- Internet & Hausnetz › Geräte: „Verwaltungs-QR“ öffnet jetzt das QR-Etikett auf **24 mm** TZe-Band (vorher 18 mm), größerer Code. Sonst unverändert (Code = `http://<IP>`).
- Geprüft: Test (Link zeigt auf `lib-qr-frei-band24`). Nicht geprüft: echter Druck, echter QR-Scan, Windows-EXE.

## 0.302.0 – Etikett-Größe wechseln und mehrere Größen in einem Auftrag

- Drucken › Etikett drucken, sobald eine Bibliotheks-Vorlage offen ist: Reihe „Welche Größe?“ mit allen Bändern der Vorlage (z. B. 12 / 18 / 24 mm). Antippen wechselt die Größe, Eingaben bleiben, das Etikett wird automatisch neu angeordnet.
- „Gleich mitdrucken“: weitere Größen ankreuzen – dasselbe Etikett kommt in jeder gewählten Größe in denselben Druckauftrag (Vorschau darunter, Knopf „Alle N Etiketten drucken“). Gilt für eigene Eingaben und für ausgewählte Datensätze; beim Schrauben-Sammeldruck (je Größe eine andere Schraube) nicht.
- Die Bibliothek (Karten mit Größen-Punkten) kannte das Wechseln schon; jetzt geht es auch direkt im Druckfenster.
- Geprüft: Tests (Größenreihe, Umschalten, Mitdrucken). Nicht geprüft: echter Druck mit mehreren Größen, Windows-EXE.

## 0.303.0 – Siri-Kurzbefehle fürs iPhone (Anleitung mit echten Angaben)

- Einstellungen › Handy verbinden: neuer Bereich „Siri-Kurzbefehle fürs iPhone“ (sobald die Handy-Seite läuft). Je Raum/Zähler (Auswahl) eine Anleitung für die Kurzbefehle-App: **Zählerstand melden**, **Mangel melden**, **Raum als angesehen melden**, **Handy-Seite öffnen** – mit der echten Adresse, Kopfzeile `X-FOS: 1` und dem JSON-Inhalt (Kopieren-Knöpfe). Grundlage sind die vorhandenen Endpunkte der Handy-Seite (`mangel`, `zaehler`, `geprueft`); am Rechner-Teil ändert sich nichts. Rechnung/Text getrennt in `src/calc/phoneShortcuts.ts`.
- Bewusst keine fertige Kurzbefehl-Datei: Apple verlangt dafür eine Signatur und das Dateiformat ist nicht öffentlich dokumentiert – es wird nichts nachgebaut. Aktionsnamen in der Anleitung können je iOS-Version abweichen.
- Sicherheit unverändert: nur Haus-WLAN, http unverschlüsselt, Adresse enthält den Zugangscode (Hinweis steht dabei; „Neues Bild erzeugen“ macht alte Kurzbefehle ungültig).
- Geprüft: Tests (Adressen/Inhalte passen zu den Endpunkten, Auswahl Raum/Zähler). Nicht geprüft: echtes iPhone, echte Kurzbefehle-App, Siri-Sprachbefehl, Windows-EXE.

## 0.304.0 – Handy: Geräte und Prüfungen ansehen (nur lesen)

- Handy-Seite: neuer Reiter **Geräte**. Suche nach Name, Nummer oder dem Text eines gescannten Codes (z. B. `FOS:…`); je Gerät: Name, Nummer, Art, Raum, **letzte dokumentierte Prüfung/Kalibrierung** (Datum, wer, Ergebnis „bestanden“ / „NICHT bestanden“ / „Ergebnis nicht angegeben“, Messwerte-Text) und **nächste Prüfung** (überfällig wird rot). Ohne dokumentierte Prüfung steht „Keine dokumentierte Prüfung am Rechner.“ – nichts wird ergänzt, nichts als geprüft ausgegeben.
- Nur ansehen, bewusst: Das Handy kann Geräte und Prüfungen **nicht ändern**. Es gibt dafür keinen Schreibweg in `phone-core.cjs`; Prüfungen und Plaketten bleiben am Rechner (Entscheidung: „Nur ansehen“). Keine Seriennummern im Handy-Kontext.
- Link `…/#geraet=<Kennung>` öffnet die Seite direkt beim Gerät; in der Kurzbefehl-Anleitung gibt es dazu „Gerät ansehen (mit Prüfung)“.
- Datenfluss: `store/phone.ts` (`phoneAssets`) → Preload `phone-context` → `main.cjs` (gekürzt/bereinigt) → `/ctx`. Braucht die neue Windows-EXE.
- Kopplung: unverändert Einschalten + QR-Code (ein Schritt am Rechner, ein Scan am Handy); sie koppelt Handy-Seite und Kurzbefehle gemeinsam, da beide denselben Zugangscode nutzen.
- Geprüft: Tests (Daten, Seite/Skript gültig, Ausgabe über `/ctx`, Kurzbefehl). Nicht geprüft: echtes iPhone/iPad, QR-Scan mit der Kamera, Windows-EXE.

## 0.305.0 – Programm-Update (Exe) wird automatisch im Hintergrund geladen

- Findet die tägliche Prüfung (beim Start nach 15 s, höchstens alle 20 Stunden, nur bei „Automatisch nach Updates suchen“) eine neuere Exe, lädt S.OS sie **von selbst im Hintergrund** aus der neuesten GitHub-Veröffentlichung und prüft die Prüfsumme (neuer IPC `shell-update-prepare`). Oben läuft dazu der Fortschrittsbalken.
- Danach erscheint „Version X ist geladen und geprüft – bereit zum Einspielen“ mit **einem** Knopf „Jetzt neu starten und einspielen“ (vorher wird ein Sicherungsstand angelegt). Der Neustart passiert bewusst nur auf Klick, damit keine Eingabe verloren geht. Ist die Datei schon geladen, entfällt das erneute Herunterladen (Marker `ready.version`).
- Unverändert: Fehlt die Prüfsumme oder stimmt sie nicht, bricht das Update ab. Die **Update-Datei (.fosupdate)** bzw. die App-Dateien (ohne Neustart der Exe) werden weiter automatisch über die Online-Prüfung geholt; ein Paket im Download-Ordner wird beim Start angeboten.
- Geprüft: Test (Laden beginnt ohne Klick, Einspielen erst auf Klick, „bereit“-Hinweis), `node --check` der Electron-Dateien. Nicht geprüft: echter Download und Einspielen in der Windows-Exe, GitHub-Build.

## 0.306.0 – Name wieder „F.O.S“; Maß vom Handy eintragen

- **Angezeigter Name:** überall „F.O.S“ statt „S.OS“ (Fenstertitel, Texte, Installationsname der Web-App, `CLAUDE.md`). Technische Datei-/Ordnernamen bleiben „FacilityOS…“. Ältere Abschnitte in dieser Datei nennen weiter „S.OS“ – sie beschreiben frühere Versionen.
- **iPhone-AR:** Safari erlaubt Webseiten keinen Zugriff auf ARKit/LiDAR (aus meinem Wissen, nicht mit echtem Gerät geprüft) – eine echte Verknüpfung gibt es nicht. Stattdessen: Handy-Seite, Reiter **Maß**: Raum, „Was wurde gemessen?“, Zahl, Einheit (mm/cm/m), optional Foto. Das Maß wird **von Hand eingetippt**; die Seite misst nicht selbst. Am Rechner steht es als Zeile in der Notiz des Raums („Maß 2026-12-25: Türbreite 88,5 cm (vom Handy, von Hand eingetippt)“), das Foto hängt am Raum. Gleiche Schutzmaßnahmen wie die anderen Meldungen (nur POST mit Kopf, Zugangscode, Eingang, doppelt gesendet = einmal eingetragen, ohne Empfang wird nachgereicht).
- Nicht gebaut: Einlesen von Raumscan-Dateien (kein belegtes Format, keine Scan-App genannt).
- Geprüft: Tests (Maß im Eingang, Ablehnung von Unsinn, Notiz am Raum, Seite/Skript gültig), `tsc`, alle Tests nach der Umbenennung. Nicht geprüft: echtes iPhone, Windows-EXE.

## 0.307.0 – NFC-Sticker-Hilfe, Tafel-Ansicht, Kamera-Tipp beim Zähler

- **NFC-Sticker** (Einstellungen › Handy verbinden › „NFC-Sticker und Tafel fürs iPad“): je Raum und Gerät ein fertiger Link zum Kopieren; mit einer NFC-Schreib-App am **iPhone** („Link/URL“ schreiben) wird daraus ein Sticker. Antippen öffnet die Handy-Seite beim Raum (Mangel melden) bzw. beim Gerät (Prüfung ansehen). F.O.S selbst schreibt keine Sticker: Für Windows und das iPad gibt es dafür keine dokumentierte Schnittstelle, und ein iPad kann NFC-Sticker weder lesen noch beschreiben (so im Programm benannt). Warnhinweis: Der Link enthält den Zugangscode wie der QR-Aufkleber.
- **Tafel-Ansicht** (`…/#tafel`, z. B. altes iPad an der Wand): nur lesen, aktualisiert sich jede Minute: offene Mängel (dringende zuerst), Prüfungen überfällig oder nicht bestanden, Prüfungen in den nächsten 30 Tagen. Kühlprotokoll und Internet-Ausfälle sind **nicht** dabei (stehen nicht im Handy-Kontext).
- **Zähler:** Tipp, dass das iPhone im Feld „Text aus Kamera“ anbieten kann (iOS-abhängig, nicht geprüft); Hinweis, den Wert vor dem Senden mit dem Zähler zu vergleichen. Es gibt keine eigene Texterkennung; die bisherigen Prüfungen des Wertes bleiben.
- `.ipa`-Datei: **nicht gebaut** – siehe Antwort; ein iOS-Programm bräuchte Mac/Xcode und ein Apple-Entwicklerkonto zum Signieren. Der Weg „Zum Home-Bildschirm“ bleibt.
- Geprüft: Tests (Links passen zu den Verstehern der Handy-Seite, Tafel/Tipp im Skript, Anleitung, gültiges Skript). Nicht geprüft: echtes iPhone/iPad, echter NFC-Sticker, Windows-EXE.

## 0.308.0 – Große Ansicht fürs Tablet (Latitude 7212 Rugged)

- Neue Einstellung **„Große Ansicht fürs Tablet“** (Einstellungen › Aussehen, oder der Knopf oben auf der Startseite): größere Schrift (118 %), Knöpfe, Eingabefelder und Reiter mit mindestens ca. 3 rem Höhe, größere Häkchen – per Attribut `data-touch` am Wurzelelement (Stylesheet), gilt in allen Modulen.
- **Startseite mit Kacheln für unterwegs** (nur bei eingeschalteter Großer Ansicht): Rundgang, Mängel (Zahl offen), Zähler ablesen (Zahl fällig), Scannen (öffnet den vorhandenen Scan-Dialog), Kühlprotokoll, Etikett drucken. Nichts davon ist neu gebaut – die Kacheln führen in vorhandene Module.
- **FRITZ!Box neu starten** als große Kachel (nur im Windows-Programm, wenn die Verbindung zur FRITZ!Box eingerichtet ist): mit Rückfrage, dann der vorhandene Aufruf `fritzAction('reboot')`. Erfolg wird erst gemeldet, wenn die Box den Auftrag bestätigt hat; sonst steht die Fehlermeldung da. Auf dem Tablet läuft F.O.S selbst – die Fernbedienungs-Seite im Hausnetz ist dort nicht nötig. Es gibt weiterhin kein WLAN-Abschalten, keine Passwortänderung, kein FRITZ!OS-Update.
- Behoben: Das Logo oben links (Seitenleiste, Kopfzeile) zeigte noch „S.OS“; jetzt „F.O.S“.
- Geprüft: Tests (Ein-/Ausschalten, Kacheln mit Zahlen, Neustart nur nach Rückfrage, Fehlerfall), Browser-Ansicht bei 1280 × 800 px. Nicht geprüft: echtes Tablet mit Touch/Handschuhen, echte FRITZ!Box, Windows-EXE.

## 0.309.0 – Sicherheits-Check für Heimnetz und FRITZ!Box

Neuer Reiter **Internet & Hausnetz › Sicherheit** (nur Windows-Programm). Ein Check, kein Angriff: gelesen und angeklopft, nichts verändert.

- **FRITZ!Box prüfen** (`electron/fritz-security.cjs`, Bewertung getrennt und getestet in `src/calc/net/securityCheck.ts`): FRITZ!OS-Update bereit, Anmeldung im Heimnetz ohne Kennwort, MyFRITZ!, UPnP, Portfreigaben (nur IPv4, inkl. UPnP-Freigaben), WLAN-Verschlüsselung je Netz, WPS (nur Rohwert, keine erfundene Bewertung). Aktionen werden nur aufgerufen, wenn die Box sie in ihrer eigenen Dienstbeschreibung (SCPD) nennt. Feld- und Aktionsnamen stammen aus freien Bibliotheken, die AVMs Beschreibungen wiedergeben (fritzsoap, FBoxAPI u. a.); AVMs eigene PDFs waren nicht abrufbar. Quellenkonflikt: MyFRITZ!-Feld heißt dort `NewEnabled` bzw. `NewEnable` – beide werden gelesen.
- Ergebnis je Punkt: **in Ordnung / ansehen / nicht prüfbar** (Farbe immer mit Wort). Fehlendes Recht (606), fehlender Dienst, Fehler, fehlendes Feld = nie grün. Portfreigaben: nur der dokumentierte Fehler 713 beendet die Liste, jeder andere Fehler = nicht prüfbar. Kein Gesamturteil „sicher“. Nacheinander gelesen; bei abgelehnter Anmeldung sofort Abbruch (keine Serie von Fehlversuchen).
- **Offene Anschlüsse im Hausnetz** (`electron/net-check.cjs`): nur TCP-Anklopfen (Verbindung auf, sofort zu – es werden keine Daten gesendet), feste Liste 21, 22, 23, 80, 139, 443, 445, 554, 1883, 3389, 5900, 8080, 9100, höchstens 64 Geräte, 16 parallel, abbrechbar, nur nach Bestätigung „mein eigenes Netz“. Ziele kommen aus einer frischen Suche im Hauptprozess (nie vom Bildschirm); eigener Rechner, Gastgeräte und Adressen außerhalb der eigenen Netze werden übersprungen. Offen heißt „brauchst du das?“, nicht „Schwachstelle“. Bewusst NICHT enthalten: Kennwörter probieren, Standardzugänge testen, Schwachstellen ausnutzen, Mitschneiden von Datenverkehr, WLAN-Angriffe.
- **Eigene Webseite prüfen:** Zertifikat (gültig/Ablauf), Weiterleitung http→https, HSTS. Nur öffentliche Internetadressen (Hausnetz/Loopback abgelehnt), eine normale Abfrage je Art. Aussage „von außen dicht“ wird nicht gemacht (aus dem eigenen Netz nicht beweisbar).
- **WLAN-Kennwort bewerten** (rein lokal, nichts gespeichert, keine Zeitangaben zum „Knacken“), **Bericht** (kopieren / als Textdatei), **Verlauf** (nur Zeitpunkt und Zahlen, keine Geräte oder Adressen).
- Korrektur zu 0.308.0: Die FRITZ!Box-Kachel der Großen Ansicht erscheint jetzt wirklich nur, wenn die Box eingerichtet ist (vorher immer im Windows-Programm).
- Glossar: Portfreigabe, UPnP, WPS, MyFRITZ!, DynDNS, HSTS.
- Geprüft: Tests mit nachgebauter FRITZ!Box (SCPD, 606, fehlender Dienst, 713 vs. anderer Fehler, 401 bricht ab, nur lesende Aufrufe), Portprüfung (Zielfilter, keine gesendeten Daten über echte lokale Verbindung, Abbruch, Bestätigungspflicht), Webseiten-Check (Adressfilter, Zertifikat-/Weiterleitungs-Auswertung), Oberfläche mit Windows-Programm-Attrappe und alter Exe.
- Nicht geprüft: echte FRITZ!Box (Aktions- und Feldnamen nur aus Fremdbibliotheken belegt), echtes Netz mit echten Geräten, echte Webseite (TLS/HTTP-Abfrage nur mit Attrappen getestet), Windows-EXE, Firewall-Rückfrage von Windows.
- Nicht gebaut (nicht belegbar): Fernzugang der Box (Feldnamen nicht bestätigt), Speicher/FTP-Freigabe, DHCP/DNS, WPS-Bewertung, Prüfung „von außen“ (bräuchte einen fremden Server), Anruflisten.

## 0.310.0 – WLAN-Analyse, neue Geräte, Diagnose, Trennungs-Test

Neuer Reiter **Internet & Hausnetz › WLAN & Diagnose** (nur Windows-Programm). Passiv und lesend; kein Mitschneiden fremden Datenverkehrs, keine WLAN-Angriffe.

- **WLAN in Reichweite** (`electron/net-tools.cjs`, Auswertung `src/calc/net/wifiScan.ts`): liest `netsh wlan show networks mode=bssid` und `netsh wlan show interfaces` (Windows-Bordmittel; deutsche und englische Beschriftung). Zeigt Name, Zugangspunkt-Adresse (BSSID), Signal (so wie Windows es meldet, in Prozent – nicht in dBm umgerechnet), Kanal, Funktyp, Verschlüsselung. Band (2,4/5/6 GHz) nur, wenn Windows es meldet oder der Funktyp es sicher festlegt; bei WLAN 6 (802.11ax) ohne Bandangabe steht „unbekannt“ statt Raten. Kanalbelegung als Balken; Empfehlung nur aus 1/6/11 bei 2,4 GHz (Richtwert: Kanäle mit weniger als 5 Nummern Abstand überlappen bei 20 MHz).
- **„Meine Netze“:** Der Nutzer bestätigt, welche Netze ihm gehören (inkl. Repeater/Mesh unter gleichem Namen); gemerkt werden Name, Zugangspunkte, Verschlüsselung (lokal, `wp.netKnown`). Daraus: Hinweis auf **unbekannte Zugangspunkte mit demselben Namen** und auf **schwächere Verschlüsselung als gemerkt** – beides ausdrücklich als Verdacht, nicht als Beweis. Fremde Netze werden nur gezählt (Eigentümer ist nicht feststellbar; Hersteller-Zuordnung wird nicht geraten).
- **Neue und unbekannte Geräte:** nutzt die vorhandene Gerätesuche; Vergleich mit gemerkter Liste „bekannt“. Erste Liste „prüfen“, danach „neu“. Hinweis auf zufällige Handy-Adressen (dasselbe Gerät kann als neu erscheinen).
- **Verbindung testen:** Ping (Antwortzeit, Verlust – nur Zahlen aus der Ausgabe), Weg verfolgen (`tracert`), Namensauflösung (DNS über Node, zeigt die DNS-Server dieses Rechners), DHCP/DNS/Gateway je Adapter aus `ipconfig /all`. Das Ziel wird streng geprüft (nur Name oder IPv4, nie etwas, das als Programm-Schalter gelten könnte) und als eigenes Argument übergeben, nie als Befehlszeile.
- **Trennung der Netze prüfen (Gastnetz/VLAN):** Nutzer verbindet den Rechner mit dem Gast-WLAN und trägt 1–5 Adressen von Geräten im Heimnetz ein; es wird an 22, 80, 443, 445 angeklopft (keine Daten gesendet), nur nach Bestätigung „mein eigenes Netz“, nur Hausnetz-Adressen. „Antwortet“ = nicht getrennt; „keine Antwort“ = ausdrücklich kein Beweis.
- Hinweis zur Windows-Version: Auf neueren Windows-Ständen liefert `netsh wlan show networks` evtl. nichts, wenn dem Programm der Standortzugriff fehlt – dann steht eine entsprechende Meldung da.
- Geprüft: Tests mit deutschen und englischen Beispielausgaben, Verdachtsregeln, Kanalbelegung, Ping-/ipconfig-Auswertung, Eingabeprüfung der Ziele, Oberfläche mit Windows-Programm-Attrappe.
- Nicht geprüft: echte `netsh`-Ausgabe des Dell-Tablets (Treiber, Sprache, Standortfreigabe), echtes WLAN mit Repeatern, echtes Gastnetz, echtes `tracert`, Windows-EXE.
- Bewusst nicht gebaut: Nmap/Wireshark/Kismet-Einbindung (nicht entschieden, keine Installation durch das Programm), WLAN-Angriffe, Mitschneiden, Hersteller-Erkennung der Zugangspunkte (keine belegte Quelle eingebaut).

## 0.311.0 – Mobilfunk, Fernüberwachung, Sicherheits-Übersicht, Prüfprotokoll

Drei neue Reiter unter Internet & Hausnetz (nur Windows-Programm): **Mobilfunk**, **Überwachung**, **Sicherheits-Übersicht**.

- **Mobilfunk** (`electron/net-mobile.cjs`, Anzeige `src/calc/net/mobile.ts`):
  - Verbindungen dieses Rechners (Adresse je Netz; Art der Adresse: CGNAT-Bereich 100.64.0.0/10 nach RFC 6598, privat, Notadresse, öffentlich). Hinweis, dass Mobilfunkanbieter eingehende Verbindungen oft nicht durchlassen; für den Zugriff aufs Firmennetz von unterwegs muss das Gerät die Verbindung nach außen aufbauen (z. B. VPN der FRITZ!Box).
  - Mobilfunk-Modem laut Windows: `netsh mbn show interfaces` sowie je Schnittstelle `show connection`, `show signal`, `show registerstate` (Befehle laut Microsoft-Dokumentation zu netsh mbn); Ausgabe wird unverändert gezeigt, nur eine Prozentzahl wird herausgezogen, wenn eine dasteht. `show readyinfo` (SIM-Nummer, Kennungen) wird bewusst nicht abgefragt. Meldet Windows nichts, steht das so da („kein Mobilfunk-Modem / Treiber / SIM“) – es wird nichts vorgespielt und keine Treiber installiert.
  - Verbindungstest zu einem öffentlichen Ziel des Nutzers (Name oder öffentliche IPv4, nie Hausnetz oder dieser Rechner): mehrere TCP-Verbindungsaufbauten, Zeit und Ausfallquote (kein echter Ping). Optional mit fest gewählter eigener Absenderadresse. **Angezeigt wird immer die Adresse, über die der Test wirklich lief.** Windows wählt den Weg nach seiner Routingtabelle; das Programm ändert keine Netzwerkeinstellungen. Für einen Test „nur über SIM“ wird dem Nutzer gesagt: WLAN ausschalten. Scheitert ein Test mit fest gewählter Adresse, heißt das ausdrücklich nicht, dass diese Verbindung kein Internet hat.
- **Fernüberwachung** (`electron/net-watch.cjs`): nur ausgehend. Höchstens 10 Ziele (Name, Adresse, Anschluss), jede Minute TCP-Anklopfen im vorhandenen Takt; Ausfall erst nach zwei Fehlschlägen, Wiederkehr mit Dauer im Protokoll (letzte 300 Einträge, in der net.json). Es wird nichts geöffnet und nichts eingehend bereitgestellt; Ansehen von unterwegs nur über das VPN der FRITZ!Box (AVM), das dort eingerichtet wird. Die Überwachung läuft nur, solange F.O.S auf dem Rechner läuft.
- **Sicherheits-Übersicht:** Internet jetzt, Überwachung (Ausfälle), letzte Prüfung je Art (FRITZ!Box, WLAN, Geräte, Anschlüsse, Trennung, Mobilfunk, Webseite) mit Alter und Hinweis ab 30 Tagen (Richtwert), Verlauf der FRITZ!Box-Prüfungen. Ausdrücklich kein Gesamturteil; fehlende Prüfungen stehen als „Noch nie“.
- **Prüfprotokoll** (`src/store/auditLog.ts`): jede Prüfung dieser Reiter (Box, Anschlüsse, Webseite, WLAN, Geräte, Trennung, Mobilfunk, Verbindungstest, Überwachungsziele) wird mit Zeit und Zahlen protokolliert (letzte 500), als Textdatei speicherbar. Keine Gerätelisten, keine Kennwörter.
- Zum „Berechtigungssystem“: F.O.S hat keine Benutzerkonten. Stattdessen verlangen aktive Prüfungen (Anschlüsse, Trennung, Verbindungstest) eine ausdrückliche Bestätigung „mein eigenes Netz / mein eigenes Ziel“, die Ziele werden im Hauptprozess geprüft, und alles steht im Prüfprotokoll. Ein echtes Rechtesystem (mehrere Nutzer) ist nicht gebaut.
- Geprüft: Tests (Adressarten, Auswertung der Windows-Ausgaben, Modem-Abfrage ohne SIM-Kennungen, Eingabeprüfung und Absenderadressen, Überwachungslogik mit Zeitverlauf, Oberfläche mit Windows-Programm-Attrappe).
- Nicht geprüft: das echte Mobilfunk-Modem des Dell-Tablets (welche Werte Treiber und Windows melden, Beschriftung der `netsh mbn`-Ausgabe), echte SIM, echter Test über SIM, echtes CGNAT, Windows-EXE. Der Ausfall-Takt wurde nicht über Stunden am echten Rechner beobachtet.
- Nicht gebaut: Mobilfunk-Funkdaten (Zellen-ID, Bänder) über die Standard-Abfragen hinaus, Ubiquiti-UniFi/TP-Link-Omada-Anbindung (keine belegten Schnittstellen eingebaut), Abfrage der eigenen öffentlichen IP (bräuchte einen fremden Dienst).

## 0.312.0 – Hardware-Labor: Flipper Zero (Stufe 1, nur lesen)

Neuer Reiter **Internet & Hausnetz › Hardware-Labor** (nur Windows-Programm). Eigener Hardware-Dienst im Hauptprozess (`electron/flipper-core.cjs`), die Oberfläche (`src/modules/HardwareTab.tsx`) spricht nur über IPC (`hw-flipper-detect`, `hw-flipper-query`) mit ihm.

- **Verbindung:** USB-Seriell über die Bordmittel von Windows (PowerShell/.NET `SerialPort`, 230400 Baud, DTR an) – keine Zusatzinstallation, kein Treiber. Erkennung über Windows-Geräteliste mit der USB-Kennung 0483:5740 (nur aus Fremdcode belegt, **nicht** aus offizieller Dokumentation); wird der Flipper so nicht erkannt, darf der Nutzer nach ausdrücklicher Bestätigung einen anderen vorhandenen Anschluss wählen. Anschluss alle 4 Sekunden neu geprüft: verbunden/getrennt wird angezeigt und im Prüfprotokoll vermerkt.
- **Befehle:** nur feste Abfragen, nie Text vom Bildschirm: `device_info`, `info power`, `uptime`, `storage info /ext`, `storage list <Ordner>` (nur /ext, /ext/nfc, /ext/lfrfid, /ext/subghz, /ext/infrared). Belegt im offiziellen Firmware-Quelltext (flipperdevices/flipperzero-firmware): `device_info`, `info device|power`, `uptime`; die Storage-Befehle nutzt die offizielle Python-Hilfe `scripts/storage.py`. Die Eingabeaufforderung (CLI_PROMPT, hier „>: “ angenommen) ist ohne echtes Gerät nicht bestätigt – wird sie nicht gesehen, steht „Unvollständig“ da und der Übersicht gilt das als „nicht geprüft“.
- **Sicherheit:** Port nur aus erkannten Flippern (oder bestätigter Ausnahme), strenge Form `COM<Zahl>`; eine Abfrage zugleich; Bestätigung „mein eigener Flipper / meine eigenen Testmedien“ vor jeder Abfrage; jede Abfrage steht im Prüfprotokoll und (als letzter Stand) in der Sicherheits-Übersicht.
- **Bewusst NICHT gebaut:** Senden oder Nachspielen von Funk-, Infrarot- oder Kartensignalen, Emulieren, Schreiben/Löschen/Umbenennen von Dateien, Lesen von Dateiinhalten (Kartenschlüssel, mitgeschnittene Signale), Starten von Apps, freie Befehlseingabe, BadUSB, GPIO/UART-Schalten, Wi-Fi-Developer-Board-Funktionen. Zutritts-, Zugangskarten- oder Funksteuerungs-Versuche gegen fremde Anlagen sind ausgeschlossen. Sub-GHz-/NFC-/Infrarot-Analyse und GPIO/UART-Diagnose sind daher **nicht** enthalten – nur die Dateinamen und Zahlen der eigenen Testdateien.
- Geprüft: Tests mit Attrappe für PowerShell (Erkennung, Antwortaufbereitung, Befehls- und Ordnerliste, Anschlussprüfung, belegter Anschluss, eine Abfrage zugleich, keine Schreib-/Sende-Befehle in den Skripten), Oberfläche mit Windows-Programm-Attrappe.
- Nicht geprüft: **echter Flipper** (Erkennung, Antwortformat, ob „>: “ stimmt, ob `storage list` die erwartete Form liefert), echte USB-Verbindung am Dell-Tablet, PowerShell-Skript unter echtem Windows, Windows-EXE. Das Skript wurde nie ausgeführt.

## 0.313.0 – PMF-Anzeige, weitere Flipper-Lesebefehle

Keine neuen Angriffsfunktionen (dazu bleibt es bei der Ablehnung aus diesem Gespräch), nur zwei kleine, rein lesende Ergänzungen.

- **PMF-Fähigkeit des eigenen Adapters:** Reiter „WLAN & Diagnose“ liest jetzt zusätzlich `netsh wlan show drivers` und zeigt das dort dokumentierte Feld „802.11w Management Frame Protection wird unterstützt“ (deutsch) bzw. „802.11 Management Frame Protection supported“ (englisch, aus `businessbaum/AirDrop-Windows`-Beispielausgabe bzw. OpenWrt-Anleitung belegt). Das betrifft ausdrücklich nur den WLAN-Adapter/Treiber dieses Rechners – nicht, ob die FRITZ!Box selbst PMF verlangt (dafür gibt es keine dokumentierte `netsh`-Abfrage; steht in der Oberfläche der Box).
- **Hardware-Labor (Flipper):** drei weitere Lese-Befehle, alle im offiziellen Firmware-Quelltext belegt (`cli_main_commands.c`): `date` (nur ohne Argument gelesen – mit Argument würde die Uhrzeit gesetzt, das schickt das Programm nie), `top 0` (ein einzelner Schnappschuss Programme/Auslastung statt Dauerlauf), `free` (Arbeitsspeicher). Keine GPIO-, Sub-GHz-, NFC- oder Infrarot-Funktionen – das bleibt bei der in 0.312.0 gezogenen Grenze.
- Geprüft: Tests (PMF-Erkennung deutsch/englisch/fehlend, feste Befehlsliste inkl. der drei neuen Abfragen, `date` nie mit Argument).
- Nicht geprüft: echte `netsh wlan show drivers`-Ausgabe auf dem Dell-Tablet, echter Flipper mit `date`/`top 0`/`free`.

## 0.314.0 – Hardware-Labor (Flipper Zero) wieder entfernt

Auf Wunsch rückgängig gemacht: das Hardware-Labor (Reiter „Internet & Hausnetz › Hardware-Labor“, aus 0.312.0/0.313.0) ist komplett raus – Erkennung, Geräteinfo/Akku/Uptime/Datum/Programme/Arbeitsspeicher, Dateinamen der SD-Karte. Grund: Angriffsfunktionen (Senden/Nachspielen von Signalen, Emulieren, Cracking) wurden mehrfach angefragt und abgelehnt; ohne die war der nur lesende Zugriff aus Nutzersicht unnötiger Ballast.

Entfernt: `electron/flipper-core.cjs`, `src/calc/net/flipper.ts`, `src/modules/HardwareTab.tsx`, `src/test/hardware-labor.test.tsx`, die IPC-Anbindung (`hw-flipper-detect`, `hw-flipper-query`) in `main.cjs`/`preload.cjs`, der `HwApi`/`hwApi`-Teil in `src/store/net.ts`, der Reiter samt Route in `InternetPage.tsx`, der `hardware`-Schlüssel in `src/store/secLatest.ts` und `NetCenterTabs.tsx`.

Unverändert bleibt der restliche Netzwerk-Sicherheits-Teil (0.309.0–0.311.0, 0.313.0: Sicherheits-Check, WLAN-Analyse inkl. PMF-Anzeige, Mobilfunk, Überwachung, Sicherheits-Übersicht, Prüfprotokoll) – der war ausdrücklich nicht Teil dieser Anfrage.

- Geprüft: `tsc` und die volle Testsuite nach dem Entfernen (keine toten Importe/Verweise mehr).
- Nicht geprüft: unverändert gegenüber 0.313.0 für die verbliebenen Module (siehe dortige Abschnitte).

## 0.315.0 – „Vorlagen“ und „Fertige Etiketten“ zusammengelegt, jede Vorlage mit Bild

Beim Drucken gab es bisher zwei getrennte Ansichten: „Vorlagen“ (eigene und ältere eingebaute Vorlagen, nur als Text-Kachel) und „Fertige Etiketten (nach Bereich)“ (die große Bibliothek mit Bild je Kachel). Auf Wunsch zu einer einzigen Übersicht zusammengelegt – der Umschalter ist weg, „Etikett drucken“ zeigt direkt alles zusammen, jede Kachel mit der echten, aus der Vorlage berechneten Vorschau (derselben, die auch beim Drucken entsteht – kein hochgeladenes oder gezeichnetes Bild, damit nichts Erfundenes gezeigt wird).

- **`PrintPage.tsx`:** Umschalter „Vorlagen“/„Fertige Etiketten (nach Bereich)“ entfernt. Der Blank-Start von „Etikett drucken“ zeigt jetzt den Schnellstart (neues Gerät, eigene Beschriftung, vorhandenes Gerät, Kabel) und direkt darunter die eine gemeinsame Vorlagenübersicht. Die alte Adresse `reiter=bibliothek` zeigt weiterhin dieselbe Übersicht (keine Sackgasse für alte Lesezeichen/Verweise). Vorlagen-Deeplinks (`vorlage=`, `satz=`, `saetze=`) sind unverändert – sie gehen weiter direkt in den Schnelldruck, ohne die Übersicht zu zeigen.
- **`PrintLibrary.tsx`:** zeigt zusätzlich zur Bibliothek jetzt auch eigene Vorlagen und die zwei eingebauten Vorlagen ohne Bibliotheks-Entsprechung („QR-Code Betriebsmittelverwaltung“, „Fortlaufende Nummer“) als Bildkacheln – mit echter Vorschau, Drucker-Passung (grün/gelb/grau wie gehabt) und eigenem Kategorie-Knopf „Eigene Vorlagen“. Eigene Vorlagen stehen in der Liste vorn, damit sie in der großen Bibliothek (gut 100 Gestaltungen) nicht untergehen. Von dort aus: „Ausfüllen & drucken“ (führt zum bestehenden Schnelldruck), bei eigenen Vorlagen zusätzlich „Bearbeiten“ (öffnet den Vorlagen-Editor direkt mit dieser Vorlage), bei den beiden eingebauten „Frei gestalten“ (legt wie bisher eine eigene Kopie an).
- **Mein Entscheid beim Zusammenlegen** (Grundsatz „keine doppelten Kategorien“): Die übrigen rund 23 älteren eingebauten Vorlagen (`src/print/templates.ts`, z. B. Stromkreis, Prüfung, Wartung, Lagerplatz, Raum, Ersatzteil, Sicherung, Kabel, alle Bandbreiten-Varianten davon) sind in der Übersicht jetzt ausgeblendet, weil es für jede davon eine gleichwertige oder reichhaltigere Vorlage in der Bibliothek gibt (mehr Formate, Bild, Drucker-Passung) – sonst gäbe es für dieselbe Sache zwei sichtbare Kacheln. Die IDs selbst bleiben vollständig erhalten (`hidden`-Kennzeichen in `templates.ts`, nur für die Anzeige in der Übersicht), weil Räume, Inventar, Prüfungen, Stromkreise und Lager noch direkt per `vorlage=std-…` darauf verlinken – diese Verweise wurden geprüft und funktionieren unverändert.
- **`LabelEditor.tsx`:** nimmt jetzt optional `openId` entgegen und öffnet damit gezielt eine bestehende eigene Vorlage (für den neuen „Bearbeiten“-Knopf in der Übersicht); ohne `openId` unverändert wie bisher.
- **`LabelShortcuts.tsx`:** der Link „Alle anzeigen“ verweist nicht mehr auf die nicht mehr existierende Adresse `reiter=bibliothek`, sondern direkt auf die (jetzt einzige) Übersicht mit Kategorie/Unterkategorie.
- Die Anfrage nach Text-/PDF-Listenimport fürs Etikettendrucken (mehrere Etiketten aus einer eingefügten Liste) ist ein eigenes, noch offenes Vorhaben und nicht Teil dieser Version.
- Geprüft: `tsc --noEmit` und die volle Testsuite (2000+ Tests, alle Dateien) grün; bestehende Tests zur alten Umschalter-Oberfläche und zu Seitenzahlen in der Bibliothek auf die neue, zusammengelegte Ansicht angepasst.
- Nicht geprüft: echter Druck, echtes Gerät/Windows-EXE, echtes Handy, echter Scan, echte FRITZ!Box – wie in jeder Version bisher nur Code/Tests/Browser-Verhalten geprüft.

## 0.316.0 – Auswahlkacheln: Label lief ohne Abstand in die Beschreibung

Per Foto gemeldet: in „Verkofferung“ (Schritt „Womit baust du das Gerüst?“) standen „Holzlatten“ und „Metallprofile“ ohne sichtbaren Zwischenraum nebeneinander und lasen sich wie ein Wort; in „Unterkonstruktion“ liefen bei den vier Material-Kacheln (Holz, Aluminium, Metall (CD-Profil), WPC/Kunststoff) der fette Name und sein Beschreibungstext ohne Abstand ineinander. Zwei verschiedene Ursachen, beide in gemeinsam genutzten CSS-Klassen behoben:

- **`.thread-pick`/`.thread-chip`** (`src/ui/styles.css`, u. a. Verkofferung, Projekt-Assistent, Gewinde, Zuschnitt): Das Gitter legte bei `auto-fill` leere Spalten neben wenigen Kacheln an, wodurch die belegten Spalten schmaler wurden als das Wort „Metallprofile“ bei 1,35 rem – der Text lief aus seiner eigenen Kachel in die Lücke zur nächsten. Jetzt `auto-fit` (leere Spalten fallen weg, vorhandene Kacheln teilen sich den Platz), dazu `min-width: 0` und `overflow-wrap: anywhere` als Netz für sehr schmale Bildschirme. Zusätzlich eine neue Modifizierklasse `.thread-pick.words` (breitere Mindestspalte 8 rem, kleinere Schrift) für Gruppen mit mehreren langen Einzelwort-Labels ohne Leerzeichen (Holzlatten/Metallprofile in Verkofferung und Projekt-Assistent, die Zweck-Liste im Zuschnitt-Mess-Assistent, die Kanten-Auswahl im Gipskarton-Zuschnitt) – verhindert Umbruch mitten im Wort bei sehr schmalen Fenstern.
- **`.cn-tiles`/`.cn-tile`** (Material-Kacheln in Unterkonstruktion, Elektro-Konfigurator, Anschluss-Berater): Die Regeln dafür standen nur in `connectors.css`, das ausschließlich der Anschluss-Berater lädt – auf Seiten, die diese Datei nie laden (`BattenPage.tsx`/Unterkonstruktion, teils `ElektroConfigurator.tsx`), blieben die Kacheln vollständig unformatiert (kein Gitter, kein Abstand, keine Box), sodass Name und Beschreibung ohne jede Trennung aneinanderklebten – sichtbar wurde es bisher nur zufällig, wenn vorher eine Seite mit geladenem `connectors.css` besucht wurde. Die Regeln stehen jetzt global in `src/ui/styles.css`, unabhängig davon, welches Modul zuerst geöffnet wird; `connectors.css` enthält sie nicht mehr doppelt.
- Geprüft: `tsc --noEmit` und die volle Testsuite grün. Im Chromium-Browser (Playwright) bei 360/375/700/900 px geprüft: Verkofferung (Holzlatten/Metallprofile), Unterkonstruktion (alle vier Material-Kacheln, aus einem frischen Seitenaufruf ohne vorherigen Besuch des Anschluss-Beraters), Zuschnitt-Mess-Assistent (Zweck-Liste) – überall sauber getrennt, kein Zusammenlaufen, kein Umbruch mitten im Wort. Gewinde-Größen und die Platten-/Zuschnittformate (kurze Zahlen-Labels) unverändert geprüft, keine Regression.
- Nicht geprüft: echtes Handy, echter Druck, echter Scan, echte FRITZ!Box, Windows-EXE.
