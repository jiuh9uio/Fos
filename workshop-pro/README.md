# Workshop Pro

Werkstattrechner und Nachschlagewerk für Holz- und Metallbearbeitung als installierbare, offlinefähige Web-App (PWA).

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Unit- und Integrationstests
npm run build      # Produktionsbuild nach dist/ (statisch hostbar, beliebiger Unterordner)
npm run preview    # Build lokal ansehen
npm run desktop    # als Desktop-Programm starten (Electron)
npm run publish:web  # Build nach ../werkstatt kopieren (ausgelieferte Web-App fürs iPad)
npm run dist:win   # Windows-Programm nach release/WorkshopPro-<Version>.exe
```

Verfügbar: Platten- und Leistenzuschnitt, Bohr-, Fräs- und Sägetechnik, metrische Gewinde, Schrauben-Nachschlagewerk mit Etikettendruck, Materialdatenbank, Normenverzeichnis, Geometrie und Einheiten,
Werkstückprogramme (Bohrungen, Lochreihen, Nuten, Falze, Taschen mit Programmbibliothek und Schritt-für-Schritt-Führung), Sägeführung im Plattenzuschnitt, Grundriss-Planer für Böden und Terrassenplatten (mehrere Räume, schräge Wände, Aussparungen, Stelzlager), Räume des Betriebs mit Aufgaben, Mängeln, Fotos und Kosten, Arbeitsanleitungen (26 Tausch- und Renovierungsarbeiten Schritt für Schritt), Einkaufszettel über alle Module, Fliesen-Verlegeplan, Trockenbau (Einkaufsliste für Wände und Decken), Meine Geräte mit Gerätevorschlägen, Zinkenrechner mit Verbindungskatalog, Möbelbau (Korpus, Schubkasten, Lochreihe, Scharniere), Boden & Terrasse (Parkett-Verlegepläne in 13 Mustern, Terrassenplanung), Haustechnik (SHK, Anzugsmomente, Elektro mit Leitungsdimensionierung, Ausbau), Nachschlagen (Websuche und eigene Werte-Datenbank), Projektverwaltung mit Export/Import.
Dazu Bau & Ausbau, Metall & Mechanik, Inventar mit Wartungsplanung und QR-Codes, Lager, Kalkulation, Diagnoseassistent, globale Suche und Datensicherung, Dübel- und Ankerkatalog, Elektro-Messprotokolle sowie ein optionaler KI-Assistent (eigener Anthropic-API-Schlüssel nötig).

Architektur, Datenmodelle, Algorithmen und Teststrategie: [docs/PLANUNG.md](docs/PLANUNG.md).
Lückenanalyse, Zielarchitektur und Entwicklungsplan der Erweiterung: [docs/ERWEITERUNG.md](docs/ERWEITERUNG.md).
