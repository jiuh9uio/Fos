'use strict';
/**
 * Diagnose-Werkzeuge am Rechner – nur dokumentierte Windows-Programme, nur lesend:
 *   netsh wlan show networks mode=bssid   (WLAN-Netze in Reichweite – hört nur, was die Netze selbst aussenden)
 *   netsh wlan show interfaces            (mit welchem WLAN dieser Rechner verbunden ist)
 *   ping, tracert, ipconfig /all          (Standard-Windows-Programme)
 *   DNS-Auflösung über Node (dns.lookup)
 * Die Ausgaben sind je nach Windows-Sprache unterschiedlich beschriftet; das Auslesen geschieht in src/calc/net/ (getestet, deutsch und englisch).
 * Es wird kein Datenverkehr mitgeschnitten, nichts gesendet außer den normalen Ping-/Traceroute-Paketen an das Ziel, das der Nutzer nennt.
 * Hier steckt bewusst nichts, was Netze stört oder angreift.
 */
const { execFile } = require('node:child_process');
const dns = require('node:dns').promises;
const nodeNet = require('node:net');

/** Ausgabe lesen: UTF-8, sonst Windows-Codepage (Umlaute sind dann verfälscht – die Auswertung ist darauf vorbereitet). */
function decode(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return Buffer.from(buf).toString('latin1'); }
}
const run = (cmd, args, ms) => new Promise((resolve) => execFile(cmd, args, { windowsHide: true, timeout: ms, encoding: 'buffer', maxBuffer: 2_000_000 }, (e, out, err) => {
  resolve({ ok: !e, missing: !!(e && e.code === 'ENOENT'), text: decode(out || Buffer.alloc(0)) + (out && out.length ? '' : decode(err || Buffer.alloc(0))) });
}));

const HOST = /^(?!-)[A-Za-z0-9.-]{1,253}$/;
/** Ziel für Ping/Traceroute/DNS: Name oder IPv4. Nichts, was als Schalter für das Programm gelten könnte. */
function cleanTarget(t) {
  const v = String(t || '').trim();
  if (!HOST.test(v) || v.includes('..') || v.startsWith('.') || v.endsWith('.-')) throw new Error('Bitte einen Namen (z. B. fritz.box) oder eine Adresse (z. B. 192.168.178.1) eintragen.');
  if (/^[\d.]+$/.test(v) && !nodeNet.isIPv4(v)) throw new Error('Das ist keine gültige Adresse.');
  return v;
}
const isWin = () => process.platform === 'win32';

function createTools({ exec = run } = {}) {
  return {
    cleanTarget,
    async wifiRaw() {
      if (!isWin()) throw new Error('Die WLAN-Analyse gibt es nur im Windows-Programm.');
      const nets = await exec('netsh', ['wlan', 'show', 'networks', 'mode=bssid'], 15_000);
      if (nets.missing) throw new Error('Das Windows-Programm „netsh“ wurde nicht gefunden.');
      const itf = await exec('netsh', ['wlan', 'show', 'interfaces'], 10_000);
      const drv = await exec('netsh', ['wlan', 'show', 'drivers'], 10_000);
      return { networks: nets.text, interfaces: itf.text, drivers: drv.ok ? drv.text : '', readAt: new Date().toISOString() };
    },
    /** kind: 'ping' | 'trace' | 'dns' | 'ipconfig' */
    async diag(kind, target) {
      if (kind === 'ipconfig') {
        if (!isWin()) throw new Error('Das gibt es nur im Windows-Programm.');
        return { kind, text: (await exec('ipconfig', ['/all'], 10_000)).text };
      }
      const t = cleanTarget(target);
      if (kind === 'dns') {
        const t0 = Date.now();
        try {
          const a = await dns.lookup(t, { all: true });
          return { kind, target: t, ms: Date.now() - t0, addresses: a.map((x) => x.address), servers: dns.getServers() };
        } catch (e) { return { kind, target: t, ms: Date.now() - t0, addresses: [], error: e && e.code === 'ENOTFOUND' ? 'Der Name wurde nicht gefunden.' : 'Die Namensauflösung hat nicht geklappt.', servers: dns.getServers() }; }
      }
      if (kind === 'ping') {
        const r = await exec('ping', isWin() ? ['-n', '4', '-w', '2000', t] : ['-c', '4', '-W', '2', t], 20_000);
        if (r.missing) throw new Error('Das Programm „ping“ wurde nicht gefunden.');
        return { kind, target: t, text: r.text };
      }
      if (kind === 'trace') {
        const r = await exec(isWin() ? 'tracert' : 'traceroute', isWin() ? ['-d', '-h', '20', '-w', '1500', t] : ['-n', '-m', '20', '-w', '2', t], 90_000);
        if (r.missing) throw new Error('Das Programm für die Wegverfolgung wurde nicht gefunden.');
        return { kind, target: t, text: r.text };
      }
      throw new Error('Unbekannte Prüfung.');
    },
  };
}

module.exports = { createTools, cleanTarget, decode, run };
