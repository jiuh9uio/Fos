# FacilityOS – Audit- und Entwicklungsbericht (0.128.0 bis 0.134.0)

Stand: 02.12.2026. Alle Änderungen sind additiv. Es wurden keine bestehenden Funktionen entfernt, und Nutzerdaten bleiben erhalten. Jede Etappe wurde als eigenes Update-Paket und GitHub-Release ausgeliefert.

**Wie geprüft wurde:**
- **Automatisierte Tests:** Vitest mit jsdom, Oberflächentests mit Testing Library.
- **Typprüfung:** TypeScript strict.
- **Selbsttest der Desktop-App:** Electron unter Linux/Xvfb.
- **Sichtprüfung:** Bildschirmfotos mit Chromium in PC- und Handy-Größe.
- **Nicht geprüft:** echte Hardware (Drucker, Scanner, Kamera, Dell-Tablet) und die Windows-Exe auf einem Windows-Gerät.

## 1. Gefundene und behobene Fehler

| # | Bereich | Fehler (Ursache) | Behebung | Version |
|---|---|---|---|---|
| 1 | Speicherung | Speicherfehler wurden verschwiegen. Bei vollem Speicher zeigte die App die Änderung an, nach dem Neustart war sie weg. | Fehler wird erkannt, ein Banner erscheint mit Notsicherung, der Fehler steht im Protokoll | 0.128 |
| 2 | Speicherung | Ein beschädigter Datenbereich startete leer, und die nächste Änderung überschrieb die Rohdaten endgültig | Rohdaten werden vorher unter `wp.defekt.*` beiseitegelegt, mit Meldung | 0.128 |
| 3 | Sicherung | Die Sicherungsdatei enthielt nur Gespeichertes | Sicherung nimmt den Stand im Arbeitsspeicher | 0.128 |
| 4 | Sicherung | Sicherungsstände in derselben Millisekunde sortierten zufällig, sodass ausgerechnet der neueste gelöscht werden konnte (durch einen Test gefunden) | Eindeutige, aufsteigende Kennung | 0.128 |
| 5 | Stabilität | Ein Fehler in einer Seite leerte das ganze Fenster | Fehlergrenze je Seite mit verständlicher Meldung | 0.128 |
| 6 | Druck | Druckpunkte je mm wurden gerundet (300 dpi = 12 statt 11,81). Bilder für den MakeID-Druckdienst waren dadurch 1,6 % zu groß. | Rechnung exakt mit dpi/25,4 | 0.129 |
| 7 | Druck | PNG-Dateien hatten keine Auflösungsangabe, Programme öffnen sie in falscher Größe | pHYs-Block nach PNG-Spezifikation | 0.129 |
| 8 | Druck | Der PT-E310BT durfte 24-mm-Band und Schrumpfschlauch wählen, obwohl er nur Band bis 18 mm kann | Gesperrt in Profilprüfung und Ampel | 0.126 |
| 9 | Druck | Elemente über den Etikettenrand ergaben nur einen Hinweis | Fehler, der Druck wird gesperrt | 0.130 |
| 10 | QR-Codes | Codes enthielten veränderliche Werte (Gerätenummer, Artikelnummer, Raumname). Nach dem Umbenennen passte das Etikett nicht mehr. | Dauerhafte Kennung `FOS:<art>:<id>`; alte Codes werden weiter erkannt | 0.131 |
| 11 | QR-Codes | Das Inventar druckte einen eigenen Code (Webadresse bzw. Klartext), den die App nicht zuordnen konnte | Einheitliche Kennung; alte Webadressen werden erkannt | 0.133 |
| 12 | Bibliothek | Kleine Vorschauen waren zu groß gezoomt und abgeschnitten, die große Vorschau ragte auf dem Handy über den Rand | Zoom angepasst, Seitenverhältnis bleibt erhalten | 0.127 |

Ohne Befund geprüft:
- Erzeugung der Kennungen (Zeit, Zähler, Zufall).
- Löschen von Projekten: Entwürfe werden entfernt, Einkaufslisten bleiben bestehen.
- Löschen von Räumen: Fotos werden entfernt.
- Löschen von Lagerartikeln: Buchungen werden entfernt.
- Wiederherstellung aus Datei: Bei einem Fehler bleibt der alte Stand erhalten.
- Unterbrochene Druckaufträge: werden nach dem Neustart „unklar“ statt erneut gesendet.

## 2. Ergänzte Funktionen

- **Datensicherheit:**
  - Automatische Sicherungsstände: täglich, vor Update-Paketen, vor Wiederherstellung und vor „Alle Daten löschen“. Die neuesten 15 bleiben erhalten.
  - Ansicht in den Einstellungen mit Zurückholen und Herunterladen.
  - Fehlerprotokoll.
- **Geräteprofile:** PT-E560BT, MakeID D50 und MakeID EP71. Jede Angabe mit Quelle, Art der Anbindung und dem, was noch nicht erprobt ist.
- **Verbrauchsmaterial:** 101 belegte Materialien mit Herkunftsangabe sowie eigene Materialien.
  - Bestand, Mindestbestand und Preis; Kosten je Etikett bzw. je Meter.
  - Bei Unterschreitung des Mindestbestands „Auf den Einkaufszettel“.
  - Eingelegte Kassette im Druckerprofil; Verbrauchszählung mit Restmenge, ausdrücklich als Schätzung.
- **PNG-Ausgabe** für Geräte ohne Windows-Treiber, etwa den EP71 über die MakeID-App.
- **Prüfung vor dem Druck:**
  - Passung zu Drucker und Material, Etikettenrand, Druckbereich je Gerät, Ausrichtung.
  - Codes: Gültigkeit, Druckpunkte je Modul, Ruhezone nach ISO/IEC 18004, 16022 und 15417.
  - Kontrast aus der eingelegten Kassette, Schriftgröße je Auflösung, Stauchung, Erreichbarkeit des Druckers.
  - Fehler sperren den Druck.
- **Scannen** (offline):
  - Handscanner als Tastatur, Eintippen oder Kamera (jsQR).
  - Öffnet Lagerartikel, Inventar, Raum, Projekt und Lagerplatz.
  - Entnahme und Wareneingang direkt aus dem Scan.
  - Projekt-QR als Vorlage, Knopf dafür im Projekt.
- **Editor:**
  - Rückgängig/Wiederholen, Kopieren/Einfügen/Duplizieren, Mehrfachauswahl.
  - Größe per Anfasser ziehen (touch-tauglich), Ausrichten, Ebenenliste, Zoom.
  - Kreis/Ellipse (auch für Zebra `^GE` und TSC `ELLIPSE`), drei Schriftarten.
  - Größe vom Drucker übernehmen.
- **Bibliothek:**
  - Direkt beschriften in drei Schritten, Beispiele statt Platzhalter, Band wächst mit dem Text.
  - Filter „für Drucker“, Material-Übersicht.
  - 235 Vorlagen aus 54 Gestaltungen in 10 Bereichen, dazu 19 Standardvorlagen.
- **Kontextdruck mit dem richtigen Datensatz:**
  - Bisher schon vorhanden: Lager (Artikel, Lagerplatz), Räume, Prüfprotokoll.
  - Neu: Projekt (QR), Inventar (Wartungs- und Prüfetikett mit Aufgabe bzw. letzter Prüfung), Verteiler (je Stromkreis).

## 3. Änderungen an der Datenbank (lokaler Speicher)

| Bereich | Änderung | Verträglichkeit |
|---|---|---|
| `wp.verbrauch` (neu) | Bestand, eigene Materialien, Verbrauch | neu, leer beim ersten Start |
| `wp.printers` | Profile erhalten die optionalen Felder `device` und `consumable` | alte Profile laden unverändert |
| Etikettenvorlagen | Optionale Felder `tube` (Schlauch) und `font`, neuer Elementtyp `ellipse` | alte Vorlagen laden unverändert |
| `wp.defekt.*` (neu) | Unverändert beiseitegelegte, beschädigte Einträge | nur im Fehlerfall |
| IndexedDB `workshop-pro-sicherungen` (neu) | Sicherungsstände | getrennt vom übrigen Speicher |
| `wpdiag.log` (neu) | Fehlerprotokoll | nicht Teil der Sicherung |

Vor jeder Wiederherstellung und jedem Update-Paket wird automatisch ein Sicherungsstand angelegt.

## 4. Testergebnisse

- 137 Testdateien mit 1140 Tests, alle bestanden.
- TypeScript strict ohne Fehler.
- Electron-Selbsttest (Linux, Xvfb) bestanden: Start, Navigation, Speicher, Desktop-Schnittstellen, Druckerliste.
- Neue Testdateien:
  - `datensicherheit.test.tsx`
  - `druck-material.test.tsx`
  - `druck-pruefung.test.ts`: enthält den Regressionstest, dass jede Bibliotheksvorlage auf ihrem passenden Material fehlerfrei ist.
  - `scannen.test.tsx`
  - `druck-editor.test.tsx`
  - `kontextdruck.test.tsx`
- Belastung:
  - Leere Daten: in allen neuen Oberflächentests abgedeckt.
  - Voller Speicher, beschädigte Einträge, Druckerausfall und abgebrochene Aufträge: getestet.
  - Große Datenmengen: nur punktuell (Codes-Cache, Sicherungsgrenze), kein Lasttest.

## 5. Druckerschnittstellen

| Gerät | Weg | Belegt durch | Am Gerät erprobt |
|---|---|---|---|
| Brother PT-E560BT | **Direkt:** Raster über Windows-Spooler (USB) oder Bluetooth-COM | ptouch-print und Brother-Rasterreferenz der PT-E550W-Reihe | nein |
| MakeID D50 | **Über Treiber:** Windows-Treiber „wewin D50“ oder MakeID-Druckdienst | MakeID-SDK auf GitHub (Treiberdatei: 300 dpi, 576 Punkte) | nein |
| MakeID EP71 | **Nur Export:** PNG (300 dpi, mit Auflösungsangabe) oder PDF, Druck über die MakeID-App | Kein Windows-Treiber im MakeID-SDK gefunden | nein |

Es gibt keine simulierte Rückmeldung. Wo das Gerät nichts meldet (USB-Spooler, Treiber), steht genau das beim Auftrag.

## 6. Verbleibende Einschränkungen

- **HSe 3:1:** Der PT-E560BT kann ihn laut Brother. Der Druckbereich ist nur aus der Referenz der Vorgängerreihe bekannt, darum ist er nicht freigegeben.
- **Brother FLe-Fahnen:** nicht für den PT-E560BT. Halbschnitt wird nicht genutzt.
- **MakeID:** Für Fahnen- und Wickeletiketten des EP53 ist die Druckgeometrie nicht belegt. Für transparente, Wickel- und Tiefkühletiketten zu D50/EP71 und für EP71-Endlosmaterial wurden keine Angaben gefunden.
- **Sicherheitszeichen:** Genormte Zeichen (ISO 7010) und Gefahrstoffpiktogramme (GHS/CLP) sind nicht enthalten. Es gibt nur Textetiketten, ausdrücklich gekennzeichnet.
- **Restmenge** der Kassetten: Schätzung ohne Vorschub und Verschnitt (nicht belegt).
- **Fotos** sind nicht Teil der Datensicherung.
- **Lagerbuchungen:** Die Historie behält die neuesten 5000 Buchungen. Der Bestand bleibt richtig.
- **Sicherungsstände** liegen auf demselben Gerät. Gegen Geräteverlust hilft nur die Sicherungsdatei an einem anderen Ort.
- **Kamera:** nur QR-Codes. Strichcodes liest der Handscanner.

## 7. Noch erforderliche Hardwaretests

1. PT-E560BT über USB (Spooler, RAW): 12-mm- und 24-mm-Band, dann HSe 5,8 mm. Druckbereich und Lage prüfen.
2. PT-E560BT über Bluetooth: Lässt er sich als COM-Anschluss koppeln? Statusabfrage (Band, Deckel), dann Druck.
3. MakeID D50: Windows-Treiber installieren, Druck über „Windows-Druckertreiber“ und über den MakeID-Druckdienst. Maßhaltigkeit bei 300 dpi prüfen.
4. MakeID EP71: PNG in der MakeID-App öffnen und prüfen, ob es in Originalgröße erscheint.
5. Handscanner (USB und Bluetooth): Erkennung außerhalb von Eingabefeldern, Tastaturlayout (Doppelpunkt).
6. Kamera am Dell-Rugged-Tablet: Zugriff in der Exe, Lesbarkeit kleiner QR-Codes.
7. Touch-Bedienung des Editors am Tablet: Anfasser, Ziehen, Mehrfachauswahl.

## 8. Bekannte offene Punkte

- Der Abgleich zwischen Geräten (z. B. Handy als Scanner mit denselben Daten) ist nicht umgesetzt. Bisher geht das über die Sicherungsdatei.
- Für Brother gibt es seit 27.08.2026 eine eigene Raster Command Reference zum PT-E560BT. Ihr Inhalt wurde noch nicht eingesehen, weil die Brother-Seiten aus der Arbeitsumgebung nicht erreichbar sind. Sobald sie vorliegt, die Druckbereiche gegenprüfen und HSe 3:1 freigeben.
- Ob der P71-Treiber den EP71 bedient, ist offen. Anfrage beim Hersteller: soft_developer@makeid.com.


## 9. Nachtrag 0.134.0 – Prüfung aller Fachbereiche

Im ersten Durchgang waren nur Datenschicht und Druck geprüft. In 0.134.0 kamen alle Fachbereiche dazu: Elektro, Holz/Metall, Bau/Boden/SHK, Haus/Wissen und Betrieb/Fahrzeug, rund 16.000 Zeilen Rechenlogik.

- Gefunden und behoben: 1 kritischer Fehler (Fahrzeugcodierung), dazu mehrere hoch und mittel eingestufte. Die Einzelheiten stehen in docs/ERWEITERUNG.md unter 0.134.0.
- Rauchtest: Alle 46 Bereiche und ihre Reiter öffnen ohne Absturz.
- Tests: 139 Testdateien mit 1203 Tests, alle bestanden.
