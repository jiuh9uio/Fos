# F.O.S (früher S.OS, davor FacilityOS) – Arbeitsregeln für Claude

App: `workshop-pro/` (Vite + React 19 + TypeScript strict, HashRouter, Tests mit vitest/jsdom).
Angezeigter Name „F.O.S“; technische Datei-/Ordnernamen heißen weiter „FacilityOS…“ (nicht ändern).
Läuft lokal als Windows-EXE (Electron, gebaut per GitHub Actions) – keine Pflicht-Cloud.
Stand und Entscheidungen je Version: `workshop-pro/docs/ERWEITERUNG.md` (vor größeren Änderungen lesen).

## Grundsätze (immer)

- **Erweitern, nicht neu bauen.** Bestehende Struktur und Komponenten weiterverwenden.
- **Ein Laie muss es bedienen können:** einfaches Deutsch, geführte Schritte, Bilder statt Zahlenwände,
  Details in aufklappbare Bereiche. Immer echte Beispiele zeigen, nie `{{…}}`. Keine doppelten Kategorien.
- **Keine Attrappen:** jeder Knopf tut etwas Echtes.
- **Nichts erfinden:** keine Norm-, Produkt- oder Herstellerwerte, keine API-Endpunkte, SDK-Funktionen,
  Druckerbefehle oder Fahrzeug-/Laser-Befehle. Richtwerte und Quellenkonflikte kennzeichnen.
- **Keine Aussagen zur Tragfähigkeit/Belastbarkeit** von Befestigungen.
- Fachbegriffe bekommen eine Erklärung in `src/data/glossary.ts` (erscheint als „?“ an `Field`/`Stat`).

## Elektro

- Die Software ersetzt keine fachliche Qualifikation, Prüfung oder Freigabe.
- Keine pauschalen Zuordnungen (z. B. „1,5 mm² = immer B16“). Farben nie alleinige Auswahlgrundlage.
- Fehlen Messwerte oder sind Grenzwerte unklar: **nicht** als sicher/i. O. freigeben.
- Funktionssimulation ≠ Sicherheitsvalidierung. Fehlende Eingaben nicht durch erfundene Werte ersetzen.
- Normen nicht erfinden und nicht vollständig wiedergeben. Rechenlogik getrennt in `src/calc/…` mit Tests.

## Hardware, Drucken, Netzwerk

- Nur dokumentierte Schnittstellen; nicht verifizierte ausdrücklich kennzeichnen.
- Keine simulierte erfolgreiche Hardwarekommunikation. Prüfkennzeichnungen nur aus dokumentierten Prüfungen.
- PT-E560BT über Bluetooth; Epson-Bondrucker über vom Nutzer eingegebene IP.
- Keine Treiber installieren; IPC `open-settings` nur `ms-settings:bluetooth` und `ms-settings:printers`.
- Update-Pakete führen keine Installer oder Systembefehle aus.
- FRITZ!Box-Modul: WLAN nie abschalten, keine WLAN-Passwörter ändern, kein FRITZ!OS-Update auslösen.
- Handy-Seite (`electron/phone-core.cjs`) ist nur fürs Heim-WLAN, unverschlüsselt – nicht ins Internet stellen.
- Gerätelisten mit Seriennummern nie ins öffentliche Update-Repo, die EXE oder ein Update-Paket.
- Kein Sägeblatt o. Ä. fernsteuern. Kein Mitschneiden fremden Datenverkehrs.

## Ehrlich berichten

- Nie behaupten, etwas sei vollständig getestet, wenn nur Code/Tests/Browser geprüft wurden.
- Jede Version in `docs/ERWEITERUNG.md` mit „Geprüft:“ und „Nicht geprüft:“ (echtes Handy, echter Druck,
  echter Scan, Windows-EXE, echte FRITZ!Box wurden bisher nie in der Sitzung geprüft).

## Ablauf einer Version (aus `workshop-pro/`)

1. Version in `package.json` (Zeile 4) und Kopfzeile von `docs/ERWEITERUNG.md` (Zeile 3) erhöhen,
   Abschnitt „## X.Y.Z – …“ am Ende anhängen.
2. `npx tsc --noEmit` und `npx vitest run --maxWorkers=2` – alles grün. Tests nie abschalten oder aus CI entfernen.
3. `npm run publish:web`
4. Aus dem Repo-Wurzelordner: `git add -A workshop-pro werkstatt`, committen, auf
   `claude/workshop-pro-app-lozgih` pushen (nur diesen Zweig; keinen PR ohne Auftrag).
5. Actions-Lauf abwarten (Windows-Build dauert oft 20–30 min), danach müssen am Release `vX.Y.Z` 3 Dateien hängen.
   Releases nie per API anlegen, ändern oder löschen.

## Datenschutz

Keine persönlichen Daten des Nutzers (Name, E-Mail, Projekt) in Anfragen an fremde Dienste.
Keine Marken, Logos oder Nachbauten fremder Produkte. Nur gemeinfreie/CC0-Bilder von Wikimedia einbinden.
