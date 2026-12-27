/**
 * Sicherheits-Check für Heimnetz und FRITZ!Box: Bewertung der gelesenen Angaben.
 * Nur Lesen und Einordnen – nichts wird verändert. Kein Gesamturteil „sicher“: es gibt „in Ordnung“, „ansehen“ und „nicht prüfbar“.
 * „Nicht prüfbar“ gilt immer, wenn die Box etwas nicht gemeldet hat (fehlendes Recht, fehlender Dienst, Fehler) – nie als grün.
 * Die Hinweise sind allgemeine Orientierung, keine Norm-Prüfung und keine Freigabe.
 */

export type Level = 'ok' | 'achtung' | 'unbekannt' | 'info';
export interface Finding { id: string; title: string; level: Level; text: string; todo?: string; detail?: string[] }

export interface RawCheck<T> { id: string; state: 'gelesen' | 'unbekannt'; reason?: string; data?: T }
export interface PortEntry { via: 'IP' | 'PPP'; protocol: string; externalPort: number | null; internalPort: number | null; client: string; enabled: boolean | null; description: string; remoteHost: string }
export interface WlanRaw { index: number; ssid: string; enabled: boolean; guest: boolean | null; beacon: string; wps: { mode: string; status: string } | null }
export interface BoxSecurityRaw { readAt: string; checks: RawCheck<unknown>[] }

const MENU = 'Menünamen können je nach FRITZ!OS leicht abweichen.';
const get = <T,>(raw: BoxSecurityRaw, id: string) => raw.checks.find((c) => c.id === id) as RawCheck<T> | undefined;
const unknown = (id: string, title: string, c: RawCheck<unknown> | undefined): Finding => ({ id, title, level: 'unbekannt', text: `Das konnte nicht geprüft werden: ${c?.reason || 'Die Box hat dazu nichts gemeldet.'}`, todo: 'Das in der Oberfläche der Box (fritz.box) selbst nachsehen.' });

/** Verschlüsselungsart (NewBeaconType der Box) einordnen. „None“, „OWE“: offen bzw. ohne Kennwort; „Basic“ (WEP), „WPA“, „WPAand11i“: ältere Verfahren möglich. */
export function beaconLevel(beacon: string): { level: Level; text: string } {
  const b = beacon.trim();
  if (/^(None|OWE|OWETrans)$/i.test(b)) return { level: 'achtung', text: 'ohne Kennwort (offen) – jeder in Reichweite kann mitnutzen' };
  if (/^(Basic|WPA|WPAand11i)$/i.test(b)) return { level: 'achtung', text: `Die Box meldet „${b}“. Das bedeutet nach der Standardbeschreibung: ein älteres Verfahren (WEP oder WPA 1) ist noch erlaubt` };
  if (/^11i$/i.test(b) || /WPA3|SAE/i.test(b)) return { level: 'ok', text: `Die Box meldet „${b}“ – ein aktuelles Verfahren (WPA2 oder neuer)` };
  return { level: 'unbekannt', text: b ? `Die Box meldet „${b}“ – diese Angabe kann dieses Programm nicht einordnen` : 'Die Box meldet keine Verschlüsselungsart' };
}

export function evaluateBox(raw: BoxSecurityRaw): Finding[] {
  const out: Finding[] = [];

  const up = get<{ available: boolean; version: string }>(raw, 'update');
  if (up?.state !== 'gelesen' || !up.data) out.push(unknown('update', 'FRITZ!OS (Software der Box)', up));
  else if (up.data.available) out.push({ id: 'update', title: 'FRITZ!OS (Software der Box)', level: 'achtung', text: `Die Box meldet, dass ein neues FRITZ!OS bereitsteht${up.data.version ? ` (${up.data.version})` : ''}.`, todo: `In der Oberfläche der Box unter System → Update nachsehen und einspielen. Dieses Programm spielt keine Updates ein. ${MENU}` });
  else out.push({ id: 'update', title: 'FRITZ!OS (Software der Box)', level: 'ok', text: 'Die Box meldet: Es ist kein neues FRITZ!OS bereit (laut Angabe der Box selbst).' });

  const an = get<{ anonymous: boolean; button: boolean | null }>(raw, 'anon');
  if (an?.state !== 'gelesen' || !an.data) out.push(unknown('anon', 'Anmeldung im Heimnetz', an));
  else if (an.data.anonymous) out.push({ id: 'anon', title: 'Anmeldung im Heimnetz', level: 'achtung', text: 'Die Box lässt im Heimnetz die Anmeldung ohne Kennwort zu. Jedes Gerät und jeder Gast im Netz kommt an die Oberfläche der Box.', todo: `In der Oberfläche der Box unter System → FRITZ!Box-Benutzer → Anmeldung im Heimnetz ein Kennwort verlangen. ${MENU}` });
  else out.push({ id: 'anon', title: 'Anmeldung im Heimnetz', level: 'ok', text: 'Die Box verlangt im Heimnetz eine Anmeldung.' });

  const mf = get<{ enabled: boolean; registered: boolean | null; name: string }>(raw, 'myfritz');
  if (mf?.state !== 'gelesen' || !mf.data) out.push(unknown('myfritz', 'MyFRITZ! (Zugang aus dem Internet)', mf));
  else if (mf.data.enabled) out.push({ id: 'myfritz', title: 'MyFRITZ! (Zugang aus dem Internet)', level: 'achtung', text: `MyFRITZ! ist eingeschaltet${mf.data.name ? ` (Internetadresse: ${mf.data.name})` : ''}. Damit ist die Box aus dem Internet erreichbar.`, todo: `Nur eingeschaltet lassen, wenn du es nutzt. Sonst in der Box unter Internet → MyFRITZ!-Konto ausschalten. Wenn ja: starkes Kennwort und, wenn angeboten, Zwei-Faktor-Anmeldung nutzen. ${MENU}` });
  else out.push({ id: 'myfritz', title: 'MyFRITZ! (Zugang aus dem Internet)', level: 'ok', text: 'MyFRITZ! ist ausgeschaltet.' });

  const up2 = get<{ enabled: boolean; mediaServer: boolean | null }>(raw, 'upnp');
  if (up2?.state !== 'gelesen' || !up2.data) out.push(unknown('upnp', 'UPnP', up2));
  else if (up2.data.enabled) out.push({ id: 'upnp', title: 'UPnP', level: 'achtung', text: 'UPnP ist an: Geräte im Netz dürfen sich selbst Ports zum Internet öffnen lassen, ohne dass du es merkst.', todo: `Nur nötig, wenn ein Gerät oder Spiel es braucht. Sonst in der Box unter Heimnetz → Netzwerk → Netzwerkeinstellungen ausschalten. ${MENU}` });
  else out.push({ id: 'upnp', title: 'UPnP', level: 'ok', text: 'UPnP ist aus.' });

  const po = get<{ entries: PortEntry[]; readable: number; failed: { via: string; reason: string }[]; truncated: boolean; scope: string }>(raw, 'ports');
  const title = 'Portfreigaben (IPv4)';
  if (po?.state !== 'gelesen' || !po.data) out.push(unknown('ports', title, po));
  else if (po.data.readable === 0) out.push({ id: 'ports', title, level: 'unbekannt', text: `Die Portfreigaben ließen sich nicht lesen: ${po.data.failed.map((f) => f.reason).join(' ') || 'keine Angabe'}`, todo: 'In der Box unter Internet → Freigaben nachsehen.' });
  else if (po.data.truncated || po.data.failed.length) out.push({ id: 'ports', title, level: 'unbekannt', text: `Die Liste war nicht vollständig lesbar (${po.data.truncated ? 'zu viele Einträge' : po.data.failed.map((f) => f.reason).join(' ')}). Gefunden bis dahin: ${po.data.entries.length}.`, todo: 'In der Box unter Internet → Freigaben die ganze Liste ansehen.', detail: po.data.entries.map(portLine) });
  else if (po.data.entries.length === 0) out.push({ id: 'ports', title, level: 'ok', text: `Keine Portfreigaben eingetragen. Geprüft wurden: ${po.data.scope}. IPv6-Freigaben und Einstellungen der Firewall sind darin nicht enthalten.` });
  else out.push({ id: 'ports', title, level: 'achtung', text: `${po.data.entries.length} Portfreigabe(n) gefunden – hinter jeder ist ein Gerät aus dem Internet erreichbar. Brauchst du jede davon?`, todo: `Nicht mehr benötigte Freigaben in der Box unter Internet → Freigaben löschen. Freigaben, die Geräte per UPnP selbst angelegt haben, stehen auch in der Liste. ${MENU}`, detail: po.data.entries.map(portLine) });

  const wl = get<{ nets: WlanRaw[] }>(raw, 'wlan');
  if (wl?.state !== 'gelesen' || !wl.data) out.push(unknown('wlan', 'WLAN-Verschlüsselung', wl));
  else for (const n of wl.data.nets) {
    const name = `WLAN „${n.ssid || `Netz ${n.index}`}“${n.guest === true ? ' (Gastnetz)' : ''}`;
    if (!n.enabled) { out.push({ id: `wlan-${n.index}`, title: name, level: 'info', text: 'Ist ausgeschaltet.' }); continue; }
    const b = beaconLevel(n.beacon);
    out.push({ id: `wlan-${n.index}`, title: name, level: b.level, text: b.text.charAt(0).toUpperCase() + b.text.slice(1) + '.', todo: b.level === 'achtung' ? `In der Box unter WLAN → Sicherheit die Verschlüsselung auf WPA2 oder WPA3 stellen und ein langes Kennwort verwenden. Ein offenes Gastnetz ist gewollt nur sinnvoll, wenn du weißt, warum. ${MENU}` : undefined });
    if (n.wps) out.push({ id: `wps-${n.index}`, title: `WPS bei ${name}`, level: 'info', text: `Die Box meldet für WPS: Modus „${n.wps.mode || '?'}“, Status „${n.wps.status || '?'}“. Welche Werte „aus“ bedeuten, ist hier nicht belegt – bitte in der Box unter WLAN → Sicherheit nachsehen.` });
  }
  return out;
}
const portLine = (e: PortEntry) => `${e.description || 'ohne Namen'}: ${e.protocol || '?'} Port ${e.externalPort ?? '?'} → ${e.client || '?'}:${e.internalPort ?? '?'}${e.enabled === false ? ' (ausgeschaltet)' : ''}${e.remoteHost ? ` (nur von ${e.remoteHost})` : ''}`;

/** Zusammenfassung ohne Gesamturteil „sicher“. */
export function summarize(f: Finding[]) {
  const n = (l: Level) => f.filter((x) => x.level === l).length;
  const ok = n('ok'), achtung = n('achtung'), unbekannt = n('unbekannt');
  return { ok, achtung, unbekannt, text: `${ok} in Ordnung, ${achtung} ansehen, ${unbekannt} nicht prüfbar` };
}

/* ---------- Portprüfung im Hausnetz ---------- */
export interface PortDevice { ip: string; name: string; gateway: boolean; open: number[] }
export interface PortResult { startedAt: string; finishedAt: string; cancelled: boolean; skipped: number; cut: number; devices: PortDevice[]; ports: { port: number; label: string }[] }
const WATCH: Record<number, string> = {
  21: 'Dateiübertragung (FTP) ohne Verschlüsselung – heute meist unnötig.',
  23: 'Fernzugang (Telnet) ohne Verschlüsselung – heute meist unnötig.',
  139: 'Alte Windows-Freigabe – im Heimnetz oft gewollt, nach außen nie.',
  445: 'Windows-Freigabe von Ordnern oder Druckern – im Heimnetz oft gewollt.',
  1883: 'Nachrichten für Smart Home (MQTT). Ob eine Anmeldung nötig ist, kann dieser Test nicht sehen.',
  3389: 'Fernwartung für Windows (RDP) – nur gewollt, wenn du sie nutzt.',
  5900: 'Fernsteuerung des Bildschirms (VNC) – nur gewollt, wenn du sie nutzt.',
};
const NORMAL: Record<number, string> = {
  22: 'Fernzugang mit Verschlüsselung (SSH) – bei Geräten wie NAS oder Raspberry Pi üblich.',
  80: 'Weboberfläche ohne Verschlüsselung – bei Routern, Druckern und Kameras üblich.',
  443: 'Weboberfläche mit Verschlüsselung.',
  554: 'Kamerabild (RTSP) – bei Überwachungskameras üblich.',
  8080: 'Weitere Weboberfläche.',
  9100: 'Drucker nimmt Druckaufträge an – bei Netzwerkdruckern üblich.',
};
export function portLevel(port: number): Level { return port in WATCH ? 'achtung' : 'info'; }
export function portHint(port: number): string { return WATCH[port] ?? NORMAL[port] ?? 'Dienst ohne Beschreibung.'; }

export function evaluatePorts(r: PortResult): Finding[] {
  const label = (p: number) => r.ports.find((x) => x.port === p)?.label ?? String(p);
  const out: Finding[] = r.devices.filter((d) => d.open.length).map((d) => {
    const watch = d.open.some((p) => portLevel(p) === 'achtung');
    return {
      id: `ip-${d.ip}`, title: `${d.name || 'Gerät'} (${d.ip})${d.gateway ? ' – Router' : ''}`, level: watch ? 'achtung' as Level : 'info' as Level,
      text: `Offen: ${d.open.map((p) => `${p} (${label(p)})`).join(', ')}. Offen heißt nur „das Gerät antwortet“ – brauchst du den Dienst?`,
      todo: watch ? 'Wenn du den Dienst nicht brauchst: am Gerät ausschalten. Dieses Programm ändert nichts an fremden Geräten.' : undefined,
      detail: d.open.map((p) => `${p}: ${portHint(p)}`),
    };
  });
  if (r.cancelled) out.push({ id: 'ip-cancel', title: 'Prüfung abgebrochen', level: 'unbekannt', text: 'Die Prüfung wurde abgebrochen – die Liste ist unvollständig.' });
  if (r.cut) out.push({ id: 'ip-cut', title: 'Zu viele Geräte', level: 'unbekannt', text: `Es wurden die ersten 64 Geräte geprüft, ${r.cut} weitere nicht.` });
  if (!out.length) out.push({ id: 'ip-none', title: 'Geprüfte Anschlüsse', level: 'ok', text: `Bei ${r.devices.length} Gerät(en) war keiner der ${r.ports.length} geprüften Anschlüsse offen. Andere Anschlüsse wurden nicht geprüft.` });
  return out;
}

/* ---------- eigene Webseite ---------- */
export interface SiteResult { host: string; checkedAt: string; tls: { ok: boolean; error: string; validTo: string | null; daysLeft: number | null; protocol: string } | null; http: { status: number; toHttps: boolean | null } | null; hsts: { present: boolean; maxAge: number | null } | null }
const SIX_MONTHS = 15_552_000; // Richtwert: etwa 180 Tage
export function evaluateSite(r: SiteResult): Finding[] {
  const out: Finding[] = [];
  if (!r.tls) out.push({ id: 'site-tls', title: 'Verschlüsselung (https)', level: 'achtung', text: 'Auf Anschluss 443 kam keine verschlüsselte Verbindung zustande.', todo: 'Beim Anbieter der Webseite ein Zertifikat einrichten lassen (viele bieten es kostenlos an).' });
  else if (!r.tls.ok) out.push({ id: 'site-tls', title: 'Zertifikat', level: 'achtung', text: `Das Zertifikat wird nicht als gültig erkannt${r.tls.error ? ` (${r.tls.error})` : ''}. Besucher bekommen vermutlich eine Warnung.`, todo: 'Zertifikat beim Anbieter erneuern oder korrigieren lassen.' });
  else if (r.tls.daysLeft !== null && r.tls.daysLeft < 0) out.push({ id: 'site-tls', title: 'Zertifikat', level: 'achtung', text: 'Das Zertifikat ist abgelaufen.', todo: 'Zertifikat sofort erneuern lassen.' });
  else if (r.tls.daysLeft !== null && r.tls.daysLeft < 21) out.push({ id: 'site-tls', title: 'Zertifikat', level: 'achtung', text: `Das Zertifikat läuft in ${r.tls.daysLeft} Tag(en) ab.`, todo: 'Erneuerung beim Anbieter prüfen.' });
  else out.push({ id: 'site-tls', title: 'Zertifikat', level: 'ok', text: `Gültig${r.tls.daysLeft !== null ? `, noch ${r.tls.daysLeft} Tage` : ''}${r.tls.protocol ? ` (${r.tls.protocol})` : ''}.` });
  if (!r.http) out.push({ id: 'site-http', title: 'Aufruf ohne https', level: 'unbekannt', text: 'Auf Anschluss 80 kam keine Antwort – nicht prüfbar.' });
  else if (r.http.toHttps === true) out.push({ id: 'site-http', title: 'Aufruf ohne https', level: 'ok', text: 'Wer http eintippt, wird auf https weitergeleitet.' });
  else if (r.http.toHttps === false) out.push({ id: 'site-http', title: 'Aufruf ohne https', level: 'achtung', text: 'Die Seite leitet zwar weiter, aber nicht auf https.', todo: 'Beim Anbieter eine Weiterleitung auf https einstellen.' });
  else out.push({ id: 'site-http', title: 'Aufruf ohne https', level: 'achtung', text: `Die Seite antwortet unverschlüsselt direkt (Status ${r.http.status}) ohne Weiterleitung auf https.`, todo: 'Beim Anbieter eine Weiterleitung auf https einstellen.' });
  if (r.hsts) {
    if (r.hsts.present && (r.hsts.maxAge ?? 0) >= SIX_MONTHS) out.push({ id: 'site-hsts', title: 'HSTS', level: 'ok', text: 'Die Seite verlangt von Browsern dauerhaft https (HSTS gesetzt).' });
    else out.push({ id: 'site-hsts', title: 'HSTS', level: 'info', text: r.hsts.present ? 'HSTS ist gesetzt, aber nur für kurze Zeit (Richtwert: etwa ein halbes Jahr).' : 'HSTS ist nicht gesetzt. Das ist eine zusätzliche Absicherung, keine Pflicht.' });
  }
  out.push({ id: 'site-note', title: 'Wichtig', level: 'info', text: 'Geprüft wurden nur Verschlüsselung und Weiterleitung. Ob deine Seite sonst sicher ist (Software-Stand, Zugänge), sagt dieser Test nicht.' });
  return out;
}

/* ---------- Bericht ---------- */
export interface ReportPart { heading: string; method: string; findings: Finding[] }
const LEVEL_TEXT: Record<Level, string> = { achtung: 'ANSEHEN', unbekannt: 'NICHT PRÜFBAR', ok: 'in Ordnung', info: 'Hinweis' };
export function reportText(parts: ReportPart[], at: string, network: string): string {
  const all = parts.flatMap((p) => p.findings);
  const lines = ['Sicherheitsprüfung – Bericht', `Zeitpunkt: ${new Date(at).toLocaleString('de-DE')}`, `Geprüftes Netz: ${network}`, `Ergebnis: ${summarize(all).text}`,
    'Hinweis: Das ist eine Einschätzung aus gelesenen Angaben und einfachen Tests, keine Freigabe und kein Ersatz für eine fachliche Prüfung. Nicht geprüft werden z. B. IPv6-Freigaben, Firewall-Regeln und die Sicherheit einzelner Geräte.', ''];
  for (const p of parts) {
    lines.push(`## ${p.heading}`, `Methode: ${p.method}`);
    const sorted = [...p.findings].sort((a, b) => ['achtung', 'unbekannt', 'info', 'ok'].indexOf(a.level) - ['achtung', 'unbekannt', 'info', 'ok'].indexOf(b.level));
    for (const f of sorted) {
      lines.push(`- [${LEVEL_TEXT[f.level]}] ${f.title}: ${f.text}`);
      if (f.todo) lines.push(`    Was tun? ${f.todo}`);
      for (const d of f.detail ?? []) lines.push(`    · ${d}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
