/** Auswertung von ping und ipconfig (deutsche und englische Windows-Ausgabe). Nur Zahlen, die in der Ausgabe stehen. */
export interface PingStats { sent: number | null; received: number | null; lossPct: number | null; minMs: number | null; avgMs: number | null; maxMs: number | null; times: number[] }
export function parsePing(text: string): PingStats {
  const times = [...text.matchAll(/(?:Zeit|time)\s*[=<]\s*(\d+(?:[.,]\d+)?)\s*ms/gi)].map((m) => Number(m[1].replace(',', '.')));
  const sent = /(?:Gesendet|Sent|transmitted)\s*[=:]?\s*(\d+)/i.exec(text) ?? /(\d+)\s*packets transmitted/i.exec(text);
  const recv = /(?:Empfangen|Received)\s*[=:]?\s*(\d+)/i.exec(text) ?? /(\d+)\s*(?:packets )?received/i.exec(text);
  const loss = /\((\d+)\s*%\s*(?:Verlust|loss)\)/i.exec(text) ?? /(\d+(?:\.\d+)?)%\s*packet loss/i.exec(text);
  const sum = /(?:Minimum|Min)\s*=\s*(\d+)\s*ms.*?(?:Maximum|Max)\s*=\s*(\d+)\s*ms.*?(?:Mittelwert|Average)\s*=\s*(\d+)\s*ms/is.exec(text);
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  return {
    sent: sent ? Number(sent[1]) : null, received: recv ? Number(recv[1]) : null, lossPct: loss ? Number(loss[1]) : null, times,
    minMs: sum ? Number(sum[1]) : times.length ? Math.min(...times) : null, maxMs: sum ? Number(sum[2]) : times.length ? Math.max(...times) : null, avgMs: sum ? Number(sum[3]) : avg,
  };
}
export function pingSummary(s: PingStats): { level: 'ok' | 'achtung' | 'unbekannt'; text: string } {
  if (s.sent === null || s.received === null) return { level: 'unbekannt', text: 'Die Ausgabe von „ping“ konnte nicht ausgewertet werden – siehe Einzelheiten.' };
  if (s.received === 0) return { level: 'achtung', text: 'Keine Antwort. Das Ziel ist nicht erreichbar oder antwortet nicht auf Ping (manche Geräte tun das absichtlich nicht).' };
  const loss = s.lossPct ?? Math.round(((s.sent - s.received) / s.sent) * 100);
  const t = `${s.received} von ${s.sent} Antworten (${loss} % Verlust)${s.avgMs !== null ? `, im Mittel ${s.avgMs} ms` : ''}${s.maxMs !== null ? `, längste ${s.maxMs} ms` : ''}.`;
  return { level: loss > 0 ? 'achtung' : 'ok', text: t + (loss > 0 ? ' Verlorene Pakete deuten auf eine unruhige Verbindung hin; vier Pakete sind nur eine kurze Stichprobe.' : ' Vier Pakete sind nur eine kurze Stichprobe.') };
}

/** Aus „ipconfig /all“: ob DHCP genutzt wird, vom wem, und die DNS-Server – je Adapter. Nur, was dasteht. */
export interface AdapterInfo { name: string; dhcp: boolean | null; dhcpServer: string; dns: string[]; gateway: string }
export function parseIpconfig(text: string): AdapterInfo[] {
  const out: AdapterInfo[] = [];
  let cur: AdapterInfo | null = null, dnsOpen = false;
  for (const line of text.split(/\r?\n/)) {
    const head = /^(\S.*?):\s*$/.exec(line);
    if (head && !/^\s/.test(line)) { cur = { name: head[1].replace(/^(Ethernet-Adapter|Drahtlos-LAN-Adapter|Ethernet adapter|Wireless LAN adapter)\s*/i, ''), dhcp: null, dhcpServer: '', dns: [], gateway: '' }; out.push(cur); dnsOpen = false; continue; }
    if (!cur) continue;
    const kv = /^\s+([^:]+?)[ .]*:\s*(.*)$/.exec(line);
    if (kv) {
      dnsOpen = false; const k = kv[1], v = kv[2].trim();
      if (/^(DHCP aktiviert|DHCP Enabled)/i.test(k)) cur.dhcp = /^(ja|yes)/i.test(v);
      else if (/^DHCP-Server|^DHCP Server/i.test(k)) cur.dhcpServer = v;
      else if (/^(DNS-Server|DNS Servers)/i.test(k)) { dnsOpen = true; if (v) cur.dns.push(v.replace(/%.*$/, '')); }
      else if (/^(Standardgateway|Default Gateway)/i.test(k) && v) cur.gateway = v.replace(/%.*$/, '');
    } else if (dnsOpen && /^\s+\S/.test(line)) cur.dns.push(line.trim().replace(/%.*$/, ''));
    else dnsOpen = false;
  }
  return out.filter((a) => a.dhcp !== null || a.dns.length || a.gateway);
}
