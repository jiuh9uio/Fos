# Plan: Network & Cybersecurity Center und Hardware Security Lab

**Stand 0.314.0:** Stufen 1–6 sind in der beschriebenen (eingeschränkten) Form umgesetzt: 0.309 Sicherheits-Check, 0.310 WLAN-Analyse/neue Geräte/Diagnose/Trennungs-Test, 0.311 Mobilfunk/Überwachung/Übersicht/Prüfprotokoll, 0.313 PMF-Anzeige. Genaue Grenzen und „Nicht geprüft“ je Version in `ERWEITERUNG.md`. Nmap/Wireshark/Kismet, UniFi/Omada, Mehrbenutzer-Rechte und alles Angreifende sind nicht gebaut.
Das Hardware-Labor (Flipper Zero, Stufe 1 „nur lesen“ aus 0.312.0/0.313.0) wurde auf Wunsch mit 0.314.0 wieder ausgebaut (siehe `ERWEITERUNG.md`), weil ohne Angriffsfunktionen kein Bedarf mehr dafür gesehen wurde. Dieser Plan beschreibt es trotzdem weiter als Referenz, falls das Thema erneut aufkommt.

Stand: Version 0.309.0. Grundsatz: das vorhandene Internet-&-Hausnetz-Modul erweitern, nicht neu bauen (Electron-Hauptprozess `electron/*.cjs` ↔ IPC ↔ React-Oberfläche; Rechenlogik getrennt in `src/calc/net/`).

## Schon vorhanden und wiederverwendet
FRITZ!Box-Anbindung (TR-064, `net-core.cjs`, `fritz-extra.cjs`), Geräteliste/Suche (`scan`), Ausfallprotokoll, Gäste-WLAN, Smart Home, Fernbedienung im Hausnetz, verschlüsselte Zugangsdaten (safeStorage), Reiter-/Karten-Oberfläche, Große Ansicht fürs Tablet (0.308.0), Sicherheits-Check, Portprüfung, Bericht, Verlauf (0.309.0).

## Stufen (je Stufe eine Version, vorher Tests grün, jeweils „Geprüft/Nicht geprüft“)
1. **0.309.0 (fertig):** Sicherheits-Check FRITZ!Box, Portprüfung eigenes Netz, Webseiten-Check, Kennwort-Bewertung, Bericht, Verlauf.
2. **WLAN-Analyse:** WLAN-Netze in Reichweite über das Windows-Werkzeug `netsh wlan show networks mode=bssid` (SSID, BSSID, Signal, Kanal, Verschlüsselung, Band soweit der Treiber es meldet). Unbekannte/auffällige Zugangspunkte: Vergleich mit einer vom Nutzer bestätigten Liste (BSSID gleicher SSID, die nicht bekannt ist). Passiv – es wird nur mitgelesen, was die Netze selbst aussenden.
3. **Neue/unbekannte Geräte** im Netz (Vergleich mit gemerkter Liste), Ping/Traceroute (`ping`, `tracert`), DNS-Auflösung, Gastnetz-Isolation (aus dem Gastnetz heraus: erreicht man Geräte im Heimnetz?) – nur nach Bestätigung, nur in den eigenen Netzen.
4. **Mobilfunk-Monitor:** Windows meldet Mobilfunk-Modems über `netsh mbn …` bzw. die Mobile-Broadband-Schnittstellen; welche Werte das Modem des Dell liefert (Netz, Technik, Signal), hängt vom Treiber und ist erst am echten Gerät feststellbar. Unterscheidung „Weg über WLAN/Ethernet“ und „Weg über SIM“ per Test über die jeweilige Schnittstelle. CGNAT: eingehende Verbindungen über SIM sind meist nicht möglich – das wird so angezeigt, nicht verschleiert.
5. **Fernüberwachung:** nur ausgehend (dieser Rechner prüft Erreichbarkeit von Router/Servern und protokolliert Ausfälle). Kein Öffnen von Ports; Fernzugriff nur über das VPN der FRITZ!Box (WireGuard/IPsec, AVM-Funktion) – dort einzurichten, nicht in F.O.S.
6. **Dashboard** (Gesamtstand, unbekannte Geräte, offene Anschlüsse, WLAN, Mobilfunk, Verlauf) und **Berichte** (die Berichtsfunktion aus 0.309.0 wird um die neuen Prüfungen erweitert).
7. **Hardware Security Lab (Flipper Zero)** – siehe unten.

## Bewusst nicht gebaut (Arbeitsregeln)
- Kein Mitschneiden fremden Datenverkehrs, keine WLAN-Angriffe (Deauthentifizierung, Handshake-Mitschnitt, Kennwort-Knacken), kein Kennwort-Raten, keine Schwachstellen-Ausnutzung, keine Denial-of-Service-Tests.
- Keine Treiber installieren; Nmap/Wireshark/Kismet nicht mitliefern oder automatisch installieren. Einbindung nur, wenn der Nutzer sie selbst installiert hat und nur mit Bestätigung und festem Prüfbereich – noch nicht entschieden (siehe offene Fragen).
- Keine Hardwarefähigkeit vorspielen: Was Dell-Modem/WLAN-Treiber nicht melden, wird als „nicht verfügbar“ angezeigt.

## Hardware Security Lab (Flipper Zero)
Belegt (aus dem offiziellen Firmware-Quelltext): die Kommandozeile des Flipper kennt u. a. `device_info`, `info`, `uptime`. Die USB-Kennung 0483:5740 und die Übertragungsrate sind nur aus Fremdcode bekannt, **nicht aus offizieller Dokumentation** – vor dem Einbau an echtem Gerät und gegen docs.flipper.net zu prüfen (diese Adresse ist aus dieser Sitzung nicht erreichbar).
- **Architektur:** eigener „Hardware-Dienst“ im Hauptprozess (`electron/flipper-core.cjs`): Gerät erkennen/trennen, serielle Verbindung (Web-Serial von Chromium, keine zusätzliche Installation; alternativ `serialport` – braucht npm-Installation und Neubau, nur mit Freigabe), Befehl senden, Antwort lesen, Zeitlimit, Fehler/Abbruch. Oberfläche spricht nur über IPC mit dem Dienst. Jede Aktion kommt ins Prüfprotokoll.
- **Stufe 1 (lesend):** Gerät erkennen, Verbindungsstatus, `device_info` anzeigen, Dateien auf der SD-Karte auflisten/sichern (Befehle vor dem Bau gegen die Dokumentation prüfen), Protokoll.
- **Eigene Testmedien verwalten** (NFC/RFID/Sub-GHz/IR-Dateien ansehen, sichern, benennen).
- **Nicht gebaut:** Senden/Nachspielen von Funk- oder Karten-Signalen gegen fremde Anlagen, Zutritts- oder Zugangskarten-Nachbau, Funksteuerungs-Angriffe. Aussenden eigener Infrarot-Signale für die eigene Fernbedienung wäre später möglich, nur auf ausdrücklichen Wunsch.

## Offene Fragen an den Nutzer
- Sollen Nmap/Wireshark einbindbar sein (nur wenn von dir selbst installiert), oder reicht das eigene Anklopfen?
- Welches Mobilfunk-Modem (Modellname im Geräte-Manager)?
- Flipper: nur lesend (Stufe 1) oder zusätzlich eigene IR-Fernbedienungen auslösen?
