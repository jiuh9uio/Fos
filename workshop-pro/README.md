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
Zinkenrechner mit Verbindungskatalog, Möbelbau (Korpus, Schubkasten, Lochreihe, Scharniere), Boden & Terrasse (Fischgrät-/Dielenverlegeplan, Terrassenplanung), Haustechnik (SHK, Anzugsmomente, Elektro mit Leitungsdimensionierung, Ausbau), Nachschlagen (Websuche und eigene Werte-Datenbank), Projektverwaltung mit Export/Import.
Noch offen: Kalkulation (Stundensatz, Projektkosten).

Architektur, Datenmodelle, Algorithmen und Teststrategie: [docs/PLANUNG.md](docs/PLANUNG.md).
