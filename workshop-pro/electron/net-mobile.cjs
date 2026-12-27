'use strict';
/**
 * Mobilfunk und Erreichbarkeit – nur lesen und einfache Verbindungstests.
 *   netsh mbn show interfaces / connection / signal / registerstate   (Windows-Mobilfunk-Schnittstelle; was das Modem meldet, hängt vom Treiber ab)
 *   os.networkInterfaces()                                              (Adressen der Verbindungen dieses Rechners)
 * Ausgaben werden unverändert weitergereicht und in src/calc/net/mobile.ts angezeigt; es werden keine Werte erfunden. SIM-Kartendaten
 * (Nummer, Kennungen: `show readyinfo`) werden bewusst NICHT abgefragt.
 *
 * Verbindungstest: TCP-Verbindungsaufbau zu einem öffentlichen Ziel des Nutzers (Zeit und Fehlschläge). Das ist kein echter Ping.
 * Gemeldet wird die Adresse, über die der Test tatsächlich lief. Der Weg richtet sich nach der Routingtabelle von Windows – dieses Programm
 * ändert keine Netzwerkeinstellungen. Die Zieladresse darf nie im Hausnetz oder auf diesem Rechner liegen.
 */
const os = require('node:os');
const nodeNet = require('node:net');
const dns = require('node:dns').promises;
const { cleanHost, publicIp } = require('./net-check.cjs');

const IFNAME = /^[\p{L}\p{N} _.()-]{1,60}$/u;

function ownAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push({ name, address: a.address });
  }
  return out;
}

function createMobile({ exec, platform = process.platform, addresses = ownAddresses, connect = tcpTime } = {}) {
  return {
    nics: () => addresses(),
    /** Mobilfunk-Modem laut Windows: Schnittstellennamen, dann je Schnittstelle Verbindung, Signal, Anmeldung am Netz. */
    async modem() {
      if (platform !== 'win32') throw new Error('Die Mobilfunk-Abfrage gibt es nur im Windows-Programm.');
      const list = await exec('netsh', ['mbn', 'show', 'interfaces'], 10_000);
      if (list.missing) throw new Error('Das Windows-Programm „netsh“ wurde nicht gefunden.');
      const names = [...list.text.matchAll(/^\s*(?:Name|Schnittstellenname)\s*:\s*(.+?)\s*$/gim)].map((m) => m[1]).filter((n) => IFNAME.test(n));
      const items = [];
      for (const name of names.slice(0, 3)) {
        const one = {};
        for (const what of ['connection', 'signal', 'registerstate']) {
          const r = await exec('netsh', ['mbn', 'show', what, `interface=${name}`], 10_000);
          one[what] = r.text;
        }
        items.push({ name, ...one });
      }
      return { interfacesText: list.text, items, readAt: new Date().toISOString() };
    },
    /**
     * Verbindungstest zu host:port. via: 'auto' (Windows entscheidet) oder eine der eigenen Adressen dieses Rechners.
     * count Versuche nacheinander; Zeitlimit je Versuch 4 s.
     */
    async path({ host, port, via = 'auto', count = 6 }) {
      const h = nodeNet.isIPv4(String(host || '').trim()) ? String(host).trim() : cleanHost(host);
      const p = Number(port);
      if (!Number.isInteger(p) || p < 1 || p > 65535) throw new Error('Bitte einen Anschluss zwischen 1 und 65535 angeben (z. B. 443).');
      let addrs;
      try { addrs = (await dns.lookup(h, { all: true })).map((a) => a.address); } catch { throw new Error('Dieser Name wurde nicht gefunden (Namensauflösung).'); }
      if (!addrs.length || !addrs.every(publicIp)) throw new Error('Das ist keine Adresse im öffentlichen Internet. Dieser Test ist für deinen Server oder Router von außen gedacht, nicht für Geräte im Hausnetz.');
      let local;
      if (via !== 'auto') {
        const mine = addresses().find((a) => a.address === via);
        if (!mine) throw new Error('Diese Adresse gehört nicht zu diesem Rechner.');
        local = mine.address;
      }
      const n = Math.max(1, Math.min(10, Number(count) || 6));
      const tries = [];
      for (let i = 0; i < n; i++) tries.push(await connect(addrs[0], p, local, 4000));
      const ok = tries.filter((t) => t.ok), used = [...new Set(tries.map((t) => t.localAddress).filter(Boolean))];
      return {
        host: h, port: p, via, target: addrs[0], tries: tries.length, ok: ok.length, lossPct: Math.round(((tries.length - ok.length) / tries.length) * 100),
        minMs: ok.length ? Math.min(...ok.map((t) => t.ms)) : null, maxMs: ok.length ? Math.max(...ok.map((t) => t.ms)) : null, avgMs: ok.length ? Math.round(ok.reduce((a, t) => a + t.ms, 0) / ok.length) : null,
        usedAddresses: used, nics: addresses(), checkedAt: new Date().toISOString(),
        error: ok.length ? '' : (tries.find((t) => t.error) || {}).error || 'keine Antwort',
      };
    },
  };
}

/** Ein TCP-Verbindungsaufbau: Zeit, benutzte eigene Adresse. Es werden keine Daten gesendet. */
function tcpTime(ip, port, localAddress, ms) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const s = nodeNet.createConnection({ host: ip, port, ...(localAddress ? { localAddress } : {}) });
    let done = false;
    const end = (v) => { if (done) return; done = true; s.destroy(); resolve(v); };
    s.setTimeout(ms, () => end({ ok: false, ms: null, localAddress: s.localAddress || '', error: 'keine Antwort innerhalb von 4 Sekunden' }));
    s.once('connect', () => end({ ok: true, ms: Date.now() - t0, localAddress: s.localAddress || '' }));
    s.once('error', (e) => end({ ok: false, ms: null, localAddress: s.localAddress || '', error: e && e.code === 'ECONNREFUSED' ? 'abgewiesen (Anschluss geschlossen)' : e && e.code === 'ENETUNREACH' ? 'Netz nicht erreichbar' : 'keine Verbindung' }));
  });
}

module.exports = { createMobile, tcpTime };
