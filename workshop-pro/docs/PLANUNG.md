# Workshop Pro – Technische Planung

Stand: Phase 1–3 umgesetzt, Phase 4 geplant. Dieses Dokument ist die verbindliche Arbeitsgrundlage
und wird mit jeder Phase fortgeschrieben.

## 1. Funktionsübersicht und Umsetzungsstand

| Modul | Stand | Umgesetzt | Offen |
|---|---|---|---|
| Grundsystem | fertig | Navigation, Dashboard, Designsystem (hell/dunkel), Einstellungen, Favoriten, PWA/Offline | – |
| Projektverwaltung | fertig | Anlegen, Umbenennen, Notizen, Speichern/Öffnen von Berechnungen, Duplizieren, JSON-Export/-Import, Materialliste aus Zuschnitten | Zeichnungen als Datei speichern |
| A Plattenzuschnitt | fertig | mehrere Formate, Stückzahlgrenzen, Fuge, Besäumung, Faserrichtung, Guillotine-Optimierung mit Variantenvergleich, Schnittfolge, Verschnitt/Kosten, Reststücklager, Druck | freies Nesting, direkter PDF-Export |
| A Leistenzuschnitt | fertig | mehrere Ausgangslängen, Fuge, Anschnitt, Mindestrest, Preise, Reststücke | – |
| B Bohren | fertig | Drehzahl, vc, Vorschub, Hauptzeit, Senktiefe, Volumen, Richtwertbereiche | Vorschub-Richtwerte (nur mit belastbarer Quelle) |
| E Gewinde | fertig | ISO-Regel-/Feingewinde, Kernloch, Profilgeometrie, As, Überdeckung | Toleranzen |
| G Geometrie | fertig | 16 Rechner inkl. Gehrung, Schifter, Gewicht; Einheitenumrechnung | – |
| D Holzverbindungen | teilweise | Schwalbenschwanz- und Fingerzinkenrechner mit maßstäblicher Zeichnung, Katalog mit 16 Verbindungen | Zeichnungen/Rechner der übrigen Verbindungen |
| F Möbelbau | fertig | Korpusrechner (2 Konstruktionsarten, Rückwand genutet/aufgesetzt, Sockel, Türen, Kanten), Vorschau, Zuschnittliste, Übergabe an den Zuschnitt; Schubkasten mit Frontteilung; Lochreihe im Raster mit Bohrbild; Topfscharnier-Positionen | Korpusverbinder, Systemzargen |
| Boden & Terrasse | fertig | Raumaufmaß (Rechteck/L-Form, Dehnfuge); Fischgrät-Verlegeplan mit Ausrichtungsempfehlung und Stückzahl je Stabsorte; Reihenverlegung mit Reststückverwertung; Terrasse mit Unterkonstruktion, Auflagern, Schrauben | weitere Raumformen (Nischen, Schrägen), Doppelfischgrät/Chevron |
| Haustechnik | fertig | SHK (Rohrinhalt, Fließgeschwindigkeit, Heizleistung, Längenausdehnung, Gefälle, Druck); Anzugsmoment nach VDI-2230-Ansatz, Hebel, Verlängerung, Einheiten; Elektro (Leistung, Spannungsfall, Querschnitt, Motorstrom, Kompensation, Abschaltbedingung, Erdungswiderstand, Kosten) mit Sicherheitsregeln und Aderfarben; Leitungsdimensionierung (Ib ≤ In ≤ Iz mit Verlegeart, Temperatur, Häufung; Spannungsfall; Abschaltbedingung); Ausbau (Farbe, Wandfläche, Fliesen, Beton) | Kurzschlussfestigkeit, Selektivität, Schmelzsicherungen, Verlegearten E/F/Erde; Rohrdimensionierung |
| Nachschlagen | fertig | Websuche (öffnet Google im Browser, Web/Bilder/PDF, Themen-Vorlagen) und eigene Werte-Datenbank mit Quelle und Prüfdatum, Export/Import | automatisches Auslesen von Suchergebnissen (ohne Server nicht möglich) |
| C Fräsen | fertig | Drehzahl mit harter Begrenzung auf n max, Vorschub ↔ Zahnvorschub, Zustellungen und Zeit, Fräsertypen, Werkstoffhinweise | Richtwerttabellen je Fräserhersteller |
| H Sägen | fertig | Schnittgeschwindigkeit, Zahnteilung, Zähne im Eingriff (Geometrie), Bandsäge, Fugenverlust, Gehrungslänge, Zahnformen | – |
| I Materialdatenbank | fertig | 23 Werkstoffe inkl. Siebdruckplatte: Kennwerte (Richtwerte), Feuchte, Sägen, Fräsen, Oberfläche, Besonderheiten; Suche | Datenblatt-Abgleich je Produkt |
| J Normen & Tabellen | fertig | Normenverzeichnis als Wegweiser (ohne Norminhalte, ohne Ausgabestände), Tabellen: Schrauben-Kopfmaße, Zahnformen, Körnungen, Papierformate | Ausgabestände, Passungstabellen |
| E Schrauben & Etiketten | fertig | 9 Schraubenarten, Holzschrauben-Rechner (Vorbohren, Länge, Abstände), Maßtabellen; Etikettendruck im exakten Etikettenformat, Direktdruck im Windows-Programm | Senkkopfmaße, Gewindetoleranzen |
| K Kalkulation | geplant | – | vollständig |

Nicht implementierte Funktionen sind in der Oberfläche ausdrücklich gekennzeichnet; es gibt keine Schein-Schaltflächen.

## 2. Technologiekonzept

| Entscheidung | Begründung |
|---|---|
| TypeScript (strict) + React 19 + Vite | Verbreitet, schnell, gute Typsicherheit |
| `HashRouter` + `base: './'` | Die gebaute App läuft unverändert in jedem Unterordner eines statischen Hosters |
| Kein State-Framework | Eigener 40-Zeilen-Store auf `useSyncExternalStore` + `localStorage` genügt; weniger Abhängigkeiten |
| Reines CSS mit Custom Properties | Designtokens an einer Stelle, Hell/Dunkel/Druck über Variablen, kein CSS-Framework |
| SVG für alle Zeichnungen | 1 SVG-Einheit = 1 mm; Zeichnung nutzt direkt die Ergebniskoordinaten |
| `vite-plugin-pwa` (Workbox) | Precache aller Assets → vollständig offline nutzbar, installierbar |
| Vitest + Testing Library | Unit-Tests der Rechenkerne, Integrationstests Zeichnung ↔ Ergebnis |
| PDF über Druckstylesheet | „Drucken → Als PDF speichern“ ohne PDF-Bibliothek; direkter Export bleibt offener Punkt |

Laufzeitabhängigkeiten: `react`, `react-dom`, `react-router-dom`, `lucide-react` (Icons).

## 3. Modularchitektur

```
src/
  core/      num.ts (Rundung, Validierung, sichere Division), units.ts (zentrale Einheiten),
             calcdef.ts (deklarative Rechnerdefinition + runCalc)
  calc/      reine Berechnungslogik, ohne React:  cutting/panel.ts, cutting/linear.ts,
             drilling.ts, threads.ts, geometry.ts, dovetail.ts
  data/      Datensätze mit Quellen-/Richtwertkennzeichnung: drillingData, threadData,
             materials, jointsData
  store/     storage.ts, settings.ts, projects.ts (Projekte, Entwürfe, Reststücklager),
             useModuleState.ts
  ui/        Designsystem: components.tsx, CalcRunner.tsx, Layout.tsx, styles.css
  modules/   Seiten je Modul + registry.tsx (zentrale Modulregistrierung)
  test/      Integrationstests
```

Abhängigkeitsrichtung: `modules → ui/store → calc → data/core`. `calc` und `core` kennen weder React noch Browser-APIs.

**Erweiterung um einen Rechner**
- Einfacher Formelrechner: ein `CalcDef`-Objekt (Eingaben, Formeln, `compute`) – Formular, Validierung, Ergebnis und Rechenweg rendert `CalcRunner` automatisch.
- Eigenes Modul: Seitenkomponente + ein Eintrag in `modules/registry.tsx`; Navigation, Dashboard, Favoriten und Routing folgen daraus.

## 4. Datenmodelle

```ts
Project   { id, name, notes, createdAt, updatedAt, items: SavedItem[] }
SavedItem { id, moduleId, title, savedAt, input }      // nur Eingaben, keine Ergebnisse
Settings  { theme, lengthUnit, activeProjectId, favorites[], showSteps }
RemnantEntry { id, kind: 'platte'|'leiste', name, length, width, material, addedAt }

// Zuschnitt
PartSpec  { id, name, length, width, qty, grain: 'egal'|'laengs'|'quer' }
StockSpec { id, name, length, width, qty|null, price?, remnant? }
PanelResult { strategy, sheets[{ placements[], cuts[], free[], remnants[] }], unplaced[], stats }
```

Grundsätze:
- Gespeichert werden **Eingaben**. Ergebnisse werden beim Öffnen neu berechnet und passen damit immer zur aktuellen Logik.
- Intern ausschließlich Basiseinheiten (mm, mm², mm³, kg, Grad); Umrechnung nur an der Oberfläche.
- Exportformat: `{ format: 'workshop-pro-projekt', version: 1, project }`; Import validiert Format, Version und Struktur.
- Modulübergabe: „Öffnen“ schreibt die gespeicherten Eingaben in den Arbeitsstand (`wp.draft.<modul>`) des Zielmoduls. Auf demselben Weg wird der Möbelbau-Rechner seine Zuschnittliste an den Zuschnitt übergeben.

## 5. Algorithmen Zuschnitt

**Platten (2D):** Freirechteck-Heuristik mit Guillotine-Teilung. Jedes Teil liegt in der Ecke eines freien
Rechtecks; der Rest wird mit zwei durchgehenden Schnitten geteilt. Dadurch ist jeder Plan mit Format-/Plattensäge
ausführbar und die Schnittfolge ergibt sich direkt. Zwischen Teil und Nachbarrechteck liegt genau eine Fugenbreite.
24 Strategien (4 Sortierungen × 3 Teilungsregeln × 2 Platzwahlregeln) werden gerechnet; Rangfolge: alles platziert →
Kosten/Plattenfläche → Plattenzahl → verwertbare Reste. Bis zu drei unterschiedliche Varianten werden angeboten.

**Theorie vs. Praxis:** Angezeigt wird zusätzlich die reine Flächen-Untergrenze der Plattenzahl. Liegt das Ergebnis
darüber, erklärt die App den Grund (Formate, Faser, Fugen, Guillotine-Beschränkung).

**Leisten (1D):** Fugenmodell Σ(Länge + Fuge) ≤ Nutzlänge + Fuge. Muster-Greedy mit Teilsummen-DP je Stange
(Gewichte auf-, Kapazität abgerundet → immer ausführbar) sowie First Fit Decreasing; die bessere Lösung gewinnt.

Beides sind Heuristiken: gute, nicht garantiert optimale Pläne. Das steht so auch in der Oberfläche.

## 6. Umgang mit technischen Daten

| Kategorie | Behandlung |
|---|---|
| Mathematik | Formel + eingesetzte Rechenschritte einblendbar |
| Normgeometrie (ISO 68-1) | aus der Formel berechnet, nicht aus Tabellen abgeschrieben |
| Tabellenwerte (Gewindereihen, Kernlochbohrer) | als gebräuchliche Tabellenwerte mit Prüfstand gekennzeichnet; Test prüft Konsistenz zu d − P |
| Richtwerte (Schnittgeschwindigkeit, Rohdichte) | als „nicht normativ, nicht herstellergeprüft“ gekennzeichnet, als Bereich angegeben, überschreibbar |
| Anzugsmomente | nicht aus Tabellen, sondern nach dem VDI-2230-Ansatz aus Festigkeitsklasse und Reibungszahl berechnet; Test gegen verbreitete Tabellenwerte (8.8, μ = 0,12: M8 24,6 Nm, M10 48 Nm, M12 84 Nm); Gültigkeitsgrenzen in der Oberfläche |
| Elektro | Physik plus Leitungsbemessung für Elektrofachkräfte. Strombelastbarkeit (`data/cableData.ts`): Zeilen 1,5/2,5/4 mm² gegen veröffentlichte Herstellerunterlagen abgeglichen, übrige Zeilen und Umrechnungsfaktoren nicht gegen Normtext geprüft – in der Oberfläche markiert und überschreibbar. Keine eigenen Anschlussanleitungen; Schaltpläne über die Websuche |
| Nachgeschlagene Werte | Die App liefert keine vorbefüllte Wertesammlung; Einträge der eigenen Datenbank stammen vom Nutzer und tragen Quelle und Datum |
| Beschlagmaße (Einbauluft, Raster, Topfabstand) | Eingabewerte mit verbreiteten Vorgaben, als herstellerabhängig gekennzeichnet |
| Fehlende belastbare Grundlage | **keine Zahl**: Vorschübe, Tragfähigkeiten, Toleranzen, herstellerspezifische Anzugsmomente, Mindestgefälle, Rohrdimensionierung |

Maschinen- und Werkzeuggrenzen: Die Drehzahl wird hart auf die eingegebene Höchstdrehzahl begrenzt.

## 7. Teststrategie

- **Unit-Tests** je Rechenkern mit unabhängigen Referenzfällen (z. B. M10: d2 9,026 / As 58,0 mm²; Kranzprofil 52°/38°: 31,62°/33,86°; 3-4-5-Dreieck).
- **Invariantentests** Zuschnitt: keine Überlappung, Mindestabstand = Fuge, innerhalb der Besäumung, Faserrichtung eingehalten, Stückzahl- und Flächenbilanz – auch über 40 Zufallsaufträge.
- **Integrationstests**: SVG-Rechtecke = berechnete Platzierungen; Projekt speichern/duplizieren/exportieren/importieren; Fehleranzeige statt NaN.
- **Validierung**: ungültige Eingaben, Division durch null, unmögliche Geometrie.
- Manuell/Browser: Responsive (390 px / 1280 px), Hell/Dunkel, Offline-Neuladen, Einheitenumschaltung.

`npm test` · `npm run typecheck` · `npm run build`

## 8. Entwicklungsreihenfolge

1. ✅ Planung, Grundsystem, Rechenbibliothek
2. ✅ Platten- und Leistenzuschnitt, Bohren, Gewinde, Geometrie, Holzverbindungen (Zinken)
3. ✅ Möbelbau/Korpusrechner mit Übergabe an den Zuschnitt; Windows-Programm
4. ⏳ Fräsen, Sägen
4a. ✅ Möbelbau-Details, Boden & Terrasse, Haustechnik (SHK, Drehmoment, Elektro, Ausbau)
5. ⏳ Materialdatenbank, Normenverzeichnis (nur verifizierte Einträge mit Quelle und Prüfdatum)
6. ⏳ Werkstatt- und Kalkulationsrechner (Netto/Brutto getrennt)
7. ⏳ Schrauben-Nachschlagewerk, übrige Verbindungsrechner, direkter PDF-Export, freies Nesting

## 9. Auslieferung

| Gerät | Weg | Hinweis |
|---|---|---|
| Windows-PC | `npm run dist:win` → `release/WorkshopPro-<Version>.exe` (portable, ohne Installation) | Electron-Hülle (`electron/main.cjs`), lädt die App über das interne Schema `app://`, kein Internet nötig. Unsigniert → Windows SmartScreen fragt beim ersten Start nach. |
| iPad / iPhone / Android | Web-App im Unterordner `/werkstatt/` über HTTPS aufrufen → „Zum Home-Bildschirm“ (`npm run publish:web` aktualisiert den Ordner) | Danach offline nutzbar (Service Worker). Eine frei installierbare Datei gibt es für iPadOS nicht; eine echte App-Store-App erfordert Apple-Entwicklerkonto und Mac. |
| Beliebiger Browser | `dist/` auf einen Webserver legen | läuft in jedem Unterordner |

Die GitHub-Action `.github/workflows/workshop-pro.yml` testet die App und baut Exe und Web-Paket als Artefakte.
Daten liegen je Gerät getrennt (PC-Programm und iPad teilen keine Daten); Austausch über den Projektexport.

### Etikettendruck

Die Etiketten werden als eigene Druckseiten im Etikettenformat ausgegeben (`@page { size: B mm H mm; margin: 0 }`, ein Etikett je Seite).
Damit funktioniert jeder im Betriebssystem installierte Etikettendrucker über den Druckdialog. Im Windows-Programm stellt
`electron/preload.cjs` zusätzlich Druckerliste und Direktdruck (ohne Dialog) bereit; die Hülle prüft Absender und Maße.
Ein Test rendert die Druckausgabe als PDF und kontrolliert Seitenzahl und Seitenformat.

## 10. Bekannte Grenzen

- Zeichnungsbeschriftungen der Zuschnittpläne sind immer in mm.
- Daten liegen nur lokal im Browser; Sicherung über Projektexport.
- Die Sicherheitsabstände beim Plattenzuschnitt werden über die Besäumzugabe abgebildet (rundum gleich).
