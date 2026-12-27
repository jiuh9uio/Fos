/**
 * WLAN-Analyse: Ausgabe von `netsh wlan show networks mode=bssid` und `… show interfaces` auswerten (deutsche und englische Windows-Beschriftung)
 * und einordnen. Passiv: gelesen wird nur, was die Netze selbst aussenden. Signalstärke wird so gezeigt, wie Windows sie meldet (Prozent, nicht dBm).
 * „Verdächtig“ ist immer ein Verdacht, nie ein Beweis.
 */
import type { Finding } from './securityCheck';

export interface Bss { bssid: string; signal: number | null; radio: string; band: string; channel: number | null }
export interface WifiNet { ssid: string; auth: string; encryption: string; bssids: Bss[] }
export interface WifiLink { ssid: string; bssid: string; signal: number | null; channel: number | null }

const mac = (v: string) => (/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(v.trim()) ? v.trim().toLowerCase().replace(/-/g, ':') : '');
const pct = (v: string) => { const m = /(\d{1,3})\s*%/.exec(v); return m ? Number(m[1]) : null; };
const chan = (v: string) => { const n = Number(v.trim()); return Number.isInteger(n) && n > 0 && n < 300 ? n : null; };

export function parseWlanNetworks(text: string): WifiNet[] {
  const nets: WifiNet[] = [];
  let net: WifiNet | null = null, bss: Bss | null = null;
  for (const line of text.split(/\r?\n/)) {
    let m = /^\s*SSID\s+\d+\s*:\s?(.*)$/.exec(line);
    if (m) { net = { ssid: m[1].trim(), auth: '', encryption: '', bssids: [] }; nets.push(net); bss = null; continue; }
    if (!net) continue;
    m = /^\s*BSSID\s+\d+\s*:\s*(\S+)/.exec(line);
    if (m) { bss = { bssid: mac(m[1]), signal: null, radio: '', band: '', channel: null }; if (bss.bssid) net.bssids.push(bss); continue; }
    m = /^\s*([^:]+?)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1], val = m[2].trim();
    if (!bss) { if (/^(Authentication|Authentifizierung)/i.test(key)) net.auth = val; else if (/^(Encryption|Verschl.{1,3}sselung)/i.test(key)) net.encryption = val; continue; }
    if (/^Signal/i.test(key)) bss.signal = pct(val);
    else if (/^(Radio type|Funktyp)/i.test(key)) bss.radio = val;
    else if (/^Band$/i.test(key)) bss.band = val;
    else if (/^(Channel|Kanal)$/i.test(key)) bss.channel = chan(val);
  }
  return nets;
}

export function parseWlanLink(text: string): WifiLink | null {
  const g = (re: RegExp) => (re.exec(text) || [])[1]?.trim() ?? '';
  const bssid = mac(g(/^\s*BSSID\s*:\s*(\S+)/m));
  if (!bssid) return null;
  return { ssid: g(/^\s*SSID\s*:\s*(.*)$/m), bssid, signal: pct(g(/^\s*Signal\s*:\s*(.*)$/m)), channel: chan(g(/^\s*(?:Channel|Kanal)\s*:\s*(\d+)/m)) };
}

/** Frequenzband: nur, wenn Windows es meldet oder der Funktyp es sicher festlegt. Kanalnummern allein sind bei 6 GHz mehrdeutig. */
export function bandOf(b: Bss): { text: string; sure: boolean; ghz: 2.4 | 5 | 6 | null } {
  const rep = /(\d(?:[.,]\d)?)\s*GHz/i.exec(b.band);
  if (rep) { const g = Number(rep[1].replace(',', '.')); return { text: `${rep[1]} GHz`, sure: true, ghz: g < 3 ? 2.4 : g < 5.9 ? 5 : 6 }; }
  const r = b.radio.toLowerCase();
  if (/802\.11(b|g)\b/.test(r) || /802\.11b\/g/.test(r)) return { text: '2,4 GHz', sure: true, ghz: 2.4 };
  if (/802\.11(a|ac)\b/.test(r)) return { text: '5 GHz', sure: true, ghz: 5 };
  if (b.channel !== null && b.channel <= 14 && !/ax|be/.test(r)) return { text: '2,4 GHz', sure: true, ghz: 2.4 };
  if (b.channel !== null && b.channel >= 36 && b.channel <= 177 && !/ax|be/.test(r)) return { text: '5 GHz', sure: true, ghz: 5 };
  return { text: 'Band unbekannt (Treiber meldet es nicht)', sure: false, ghz: null };
}

export type AuthKind = 'offen' | 'wep' | 'wpa1' | 'wpa2' | 'wpa3' | 'owe' | 'unbekannt';
/** Anmeldeverfahren einordnen (Windows-Beschriftung). Übergang „WPA2 + WPA3“ zählt als wpa3-fähig. */
export function authKind(auth: string): AuthKind {
  const a = auth.toLowerCase();
  if (!a) return 'unbekannt';
  if (/^(open|offen)/.test(a)) return 'offen';
  if (/wep/.test(a)) return 'wep';
  if (/owe|enhanced open/.test(a)) return 'owe';
  if (/wpa3|sae/.test(a)) return 'wpa3';
  if (/wpa2/.test(a)) return 'wpa2';
  if (/wpa/.test(a)) return 'wpa1';
  return 'unbekannt';
}
const AUTH_TEXT: Record<AuthKind, string> = { offen: 'offen (ohne Kennwort)', wep: 'WEP (veraltet)', wpa1: 'WPA 1 (veraltet)', wpa2: 'WPA2', wpa3: 'WPA3', owe: 'verschlüsselt ohne Kennwort (OWE)', unbekannt: 'unbekannt' };
export const authText = (a: string) => AUTH_TEXT[authKind(a)] + (authKind(a) === 'unbekannt' && a ? ` („${a}“)` : '');
const RANK: Record<AuthKind, number> = { offen: 0, wep: 1, wpa1: 2, owe: 3, unbekannt: 3, wpa2: 4, wpa3: 5 };

/** Von dir als „meins“ bestätigte Netze: Name, bekannte Zugangspunkte (BSSID) und deren Anmeldeverfahren zum Zeitpunkt des Merkens. */
export interface MineNet { bssids: string[]; auth: AuthKind }
export type MineMap = Record<string, MineNet>;

export function evaluateWifi(nets: WifiNet[], mine: MineMap, link: WifiLink | null): Finding[] {
  const out: Finding[] = [];
  const visible = nets.filter((n) => n.bssids.length);
  const mineNames = Object.keys(mine);
  for (const name of mineNames) {
    const seen = nets.filter((n) => n.ssid === name);
    if (!seen.length) { out.push({ id: `mine-${name}`, title: `Dein Netz „${name}“`, level: 'info', text: 'Gerade nicht in Reichweite.' }); continue; }
    for (const n of seen) {
      const k = authKind(n.auth);
      const unknown = n.bssids.filter((b) => !mine[name].bssids.includes(b.bssid));
      if (RANK[k] < RANK[mine[name].auth] && mine[name].auth !== 'unbekannt') out.push({ id: `down-${name}`, title: `Dein Netz „${name}“: schwächere Verschlüsselung als gemerkt`, level: 'achtung', text: `Gemerkt war ${AUTH_TEXT[mine[name].auth]}, jetzt gemeldet: ${authText(n.auth)}. Das kann eine Einstellung sein, die sich geändert hat – oder ein Zugangspunkt, der sich nur so nennt.`, todo: 'In der Box nachsehen, ob du die Verschlüsselung geändert hast. Wenn nicht: nicht mit diesem Netz verbinden und die Zugangspunkte unten ansehen.' });
      else if (RANK[k] <= 2) out.push({ id: `weak-${name}`, title: `Dein Netz „${name}“`, level: 'achtung', text: `Verschlüsselung: ${authText(n.auth)}.`, todo: 'In der Box unter WLAN → Sicherheit auf WPA2 oder WPA3 stellen.' });
      else out.push({ id: `ok-${name}`, title: `Dein Netz „${name}“`, level: 'ok', text: `Verschlüsselung laut Windows: ${authText(n.auth)}.` });
      if (unknown.length) out.push({ id: `rogue-${name}`, title: `Unbekannter Zugangspunkt für „${name}“`, level: 'achtung', text: `${unknown.length} Zugangspunkt(e) senden den Namen deines Netzes, sind aber nicht in deiner Liste (${unknown.map((b) => b.bssid).join(', ')}). Das kann ein neuer Repeater oder Mesh-Punkt von dir sein – oder ein fremdes Gerät, das sich so nennt (Verdacht, kein Beweis).`, todo: 'Gehört es zu dir (Repeater, Mesh, neue Box)? Dann bei „Meine Netze“ neu merken. Wenn nicht: nicht damit verbinden; die Adresse notieren und in der Box unter Heimnetz → Mesh nachsehen.' });
    }
  }
  const foreign = visible.filter((n) => !mineNames.includes(n.ssid));
  const open = foreign.filter((n) => authKind(n.auth) === 'offen').length, hidden = foreign.filter((n) => !n.ssid).length;
  out.push({ id: 'foreign', title: 'Fremde Netze in Reichweite', level: 'info', text: `${foreign.length} fremde Netz(e)${open ? `, davon ${open} offen` : ''}${hidden ? `, ${hidden} mit verstecktem Namen` : ''}. Sie gehören vermutlich Nachbarn oder Geschäften – ihre Einstellungen sind nicht deine Sache. Wem ein Zugangspunkt gehört, kann dieses Programm nicht feststellen.`, detail: foreign.flatMap((n) => n.bssids.map((b) => `${n.ssid || '(versteckt)'} · ${b.bssid} · ${authText(n.auth)} · Kanal ${b.channel ?? '?'} · Signal ${b.signal ?? '?'} %`)) });
  if (link) {
    const m = mine[link.ssid];
    out.push({ id: 'link', title: 'Dieser Rechner ist verbunden mit', level: m && !m.bssids.includes(link.bssid) ? 'achtung' : 'info', text: `„${link.ssid || '?'}“ über ${link.bssid}${link.signal !== null ? `, Signal ${link.signal} %` : ''}${m && !m.bssids.includes(link.bssid) ? ' – diese Adresse steht nicht in deiner Liste „Meine Netze“.' : '.'}` });
  }
  if (!visible.length) out.push({ id: 'none', title: 'Keine Netze gefunden', level: 'unbekannt', text: 'Windows hat keine Netze gemeldet. Mögliche Gründe: WLAN ist aus, der Rechner hat keinen WLAN-Adapter oder Windows erlaubt dem Programm den Standortzugriff nicht (Einstellungen → Datenschutz → Standort).' });
  return out;
}

export interface ChannelLoad { ghz: 2.4 | 5 | 6; rows: { channel: number; own: number; overlap: number }[]; best: number | null; skipped: number }
/** Belegung je Kanal. 2,4 GHz: Kanäle mit weniger als 5 Nummern Abstand überlappen (20-MHz-Breite, Richtwert); 5/6 GHz: nur gleicher Kanal gezählt. */
export function channelLoad(nets: WifiNet[]): ChannelLoad[] {
  const all = nets.flatMap((n) => n.bssids);
  const out: ChannelLoad[] = [];
  const skipped = all.filter((b) => !bandOf(b).sure || b.channel === null).length;
  for (const ghz of [2.4, 5, 6] as const) {
    const ch = all.filter((b) => b.channel !== null && bandOf(b).ghz === ghz).map((b) => b.channel as number);
    if (!ch.length) continue;
    const used = [...new Set(ch)].sort((a, b) => a - b);
    const rows = used.map((c) => ({ channel: c, own: ch.filter((x) => x === c).length, overlap: ghz === 2.4 ? ch.filter((x) => Math.abs(x - c) < 5).length : ch.filter((x) => x === c).length }));
    let best: number | null = null;
    if (ghz === 2.4) { const cand = [1, 6, 11].map((c) => ({ c, n: ch.filter((x) => Math.abs(x - c) < 5).length })); best = cand.sort((a, b) => a.n - b.n || a.c - b.c)[0].c; }
    out.push({ ghz, rows, best, skipped });
  }
  return out;
}

/** Fähigkeit DIESES Adapters/Treibers laut `netsh wlan show drivers` – nicht die Eigenschaft eines gefundenen Netzes. Windows nennt dort
 * explizit „802.11w Management Frame Protection wird unterstützt“ (deutsch) bzw. „802.11 Management Frame Protection supported“ (englisch). */
export function pmfSupport(driversText: string): boolean | null {
  const m = /802\.11w?\s*Management Frame Protection\s*(?:wird unterst[uü]tzt|supported)?\s*:\s*(Ja|Yes|Nein|No)/i.exec(driversText);
  return m ? /^(Ja|Yes)$/i.test(m[1]) : null;
}
