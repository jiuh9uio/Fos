'use strict';
/**
 * Sicherheits-Prüfungen im eigenen Netz und für die eigene Webseite – ohne Angriffe.
 *
 * Portprüfung (Hausnetz): Es wird nur geprüft, ob ein Gerät an einem Anschluss „anklopft“ (TCP-Verbindung aufbauen und sofort wieder
 * schließen). Es werden KEINE Daten gesendet, keine Kennwörter probiert, keine Schwachstellen ausgenutzt, nichts mitgeschnitten.
 * Die Ziele kommen nie vom Bildschirm, sondern aus einer frischen Suche im eigenen Netz; Gastgeräte und Adressen außerhalb der
 * eigenen Netze werden übersprungen. Feste, kurze Anschlussliste, kleine Zeitlimits, begrenzte Parallelität, abbrechbar.
 *
 * Webseiten-Prüfung: ein TLS-Aufbau auf Anschluss 443 und je eine einfache Anfrage – Zertifikat, Weiterleitung auf https, HSTS.
 * Nur öffentliche Internetadressen (nie Adressen im Hausnetz oder auf diesem Rechner).
 */
const nodeNet = require('node:net');
const tls = require('node:tls');
const http = require('node:http');
const https = require('node:https');
const dns = require('node:dns').promises;

/** Feste Liste: Nummer, Kurzname. Bewertet wird in src/calc/net/securityCheck.ts. */
const PORTS = [
  [21, 'FTP'], [22, 'SSH'], [23, 'Telnet'], [80, 'Webseite (http)'], [139, 'Windows-Freigabe (alt)'], [443, 'Webseite (https)'], [445, 'Windows-Freigabe'],
  [554, 'Kamerabild (RTSP)'], [1883, 'MQTT (Smart Home)'], [3389, 'Fernwartung Windows (RDP)'], [5900, 'Fernwartung VNC'], [8080, 'Webseite (8080)'], [9100, 'Drucker (Rohdaten)'],
];
const MAX_TARGETS = 64, WORKERS = 16, CONNECT_MS = 900;
const PRIVATE_V4 = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d{1,3}\.\d{1,3}(\.\d{1,3})?$/;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const validV4 = (ip) => { const m = IPV4.exec(ip); return !!m && m.slice(1).every((x) => Number(x) <= 255); };
const ipToInt = (ip) => ip.split('.').reduce((n, p) => n * 256 + Number(p), 0);

/** Anklopfen: 'offen' (Verbindung kam zustande), 'zu' (abgewiesen) oder 'keine Antwort'. Es wird nichts gesendet. */
function tcpKnock(ip, port, ms = CONNECT_MS) {
  return new Promise((resolve) => {
    const s = nodeNet.createConnection({ host: ip, port });
    let done = false;
    const end = (v) => { if (done) return; done = true; s.destroy(); resolve(v); };
    s.setTimeout(ms, () => end('keine Antwort'));
    s.once('connect', () => end('offen'));
    s.once('error', (e) => end(e && e.code === 'ECONNREFUSED' ? 'zu' : 'keine Antwort'));
  });
}

function createPortCheck({ knock = tcpKnock, now = () => new Date() } = {}) {
  let token = null;
  return {
    ports: PORTS.map(([port, label]) => ({ port, label })),
    cancel() { if (token) token.cancelled = true; },
    get running() { return !!token; },
    /**
     * targets: Geräte aus der frischen Suche ({ ip, name, self, gateway, guest }); nets: eigene Netze ({ net, size }).
     * Übersprungen: der eigene Rechner, Gastgeräte, Adressen außerhalb der eigenen Netze oder keine Hausnetz-Adresse.
     */
    async run(targets, nets) {
      if (token) throw new Error('Eine Prüfung läuft schon.');
      token = { cancelled: false };
      const mine = token;
      try {
        const inNets = (ip) => nets.some((n) => { const a = ipToInt(ip); return a > n.net && a < n.net + n.size - 1; });
        let skipped = 0;
        const ok = [];
        for (const t of targets) {
          const ip = String(t && t.ip || '');
          if (!validV4(ip) || !PRIVATE_V4.test(ip) || !inNets(ip) || t.self || t.guest === true) { skipped++; continue; }
          ok.push({ ip, name: String(t.name || '').slice(0, 80), gateway: !!t.gateway });
        }
        const list = ok.slice(0, MAX_TARGETS), cut = ok.length - list.length;
        const startedAt = now().toISOString();
        const jobs = list.flatMap((d) => PORTS.map(([port]) => ({ d, port })));
        const open = new Map(list.map((d) => [d.ip, []]));
        let i = 0;
        const worker = async () => {
          while (!mine.cancelled) {
            const j = jobs[i++]; if (!j) return;
            if ((await knock(j.d.ip, j.port)) === 'offen') open.get(j.d.ip).push(j.port);
          }
        };
        await Promise.all(Array.from({ length: WORKERS }, worker));
        return {
          startedAt, finishedAt: now().toISOString(), cancelled: mine.cancelled, skipped, cut,
          devices: list.map((d) => ({ ...d, open: (open.get(d.ip) || []).sort((a, b) => a - b) })),
        };
      } finally { token = null; }
    },
  };
}

/* ---------- Webseite ---------- */
const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
/** Nur eine einfache Webadresse ohne Zeichen, die woanders hinführen könnten. */
function cleanHost(input) {
  let h = String(input || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!HOST.test(h)) throw new Error('Bitte nur den Namen der Webseite eintragen, z. B. meine-firma.de');
  return h;
}
function publicIp(ip) {
  if (nodeNet.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || a >= 224);
  }
  const x = String(ip).toLowerCase();
  return nodeNet.isIPv6(x) && !(x === '::1' || x === '::' || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^::ffff:/.test(x));
}

function defaultTls(addr, host) {
  return new Promise((resolve) => {
    const s = tls.connect({ host: addr, port: 443, servername: host, rejectUnauthorized: false, timeout: 8000 });
    const fin = (v) => { s.destroy(); resolve(v); };
    s.once('secureConnect', () => {
      const c = s.getPeerCertificate();
      fin({ reachable: true, authorized: s.authorized, error: s.authorizationError ? String(s.authorizationError) : '', validTo: c && c.valid_to ? new Date(c.valid_to).toISOString() : null, protocol: s.getProtocol() || '' });
    });
    s.once('timeout', () => fin({ reachable: false }));
    s.once('error', () => fin({ reachable: false }));
  });
}
function defaultGet(lib, addr, host, headers = {}) {
  return new Promise((resolve) => {
    const opt = { host: addr, port: lib === https ? 443 : 80, path: '/', method: 'GET', timeout: 8000, headers: { Host: host, 'User-Agent': 'Mozilla/5.0 (compatible; SeitenCheck)', ...headers }, ...(lib === https ? { servername: host, rejectUnauthorized: false } : {}) };
    const r = lib.request(opt, (res) => { res.destroy(); resolve({ status: res.statusCode || 0, location: String(res.headers.location || ''), hsts: String(res.headers['strict-transport-security'] || '') }); });
    r.once('timeout', () => { r.destroy(); resolve(null); });
    r.once('error', () => resolve(null));
    r.end();
  });
}

async function siteCheck(input, { lookup = (h) => dns.lookup(h, { all: true }), tlsFn = defaultTls, getFn = defaultGet, now = () => new Date() } = {}) {
  const host = cleanHost(input);
  let addrs;
  try { addrs = (await lookup(host)).map((a) => a.address); } catch { throw new Error('Diese Webseite wurde nicht gefunden (Name nicht auflösbar).'); }
  if (!addrs.length || !addrs.every(publicIp)) throw new Error('Das ist keine Adresse im öffentlichen Internet. Geprüft werden nur Webseiten im Internet, nie Geräte im Hausnetz.');
  const addr = addrs[0];
  const t = await tlsFn(addr, host);
  const plain = await getFn(http, addr, host);
  const secure = t.reachable ? await getFn(https, addr, host) : null;
  const daysLeft = t.validTo ? Math.floor((new Date(t.validTo).getTime() - now().getTime()) / 86_400_000) : null;
  const toHttps = plain && plain.status >= 300 && plain.status < 400 ? /^https:\/\//i.test(plain.location) : null;
  const maxAge = secure && /max-age=(\d+)/i.exec(secure.hsts) ? Number(/max-age=(\d+)/i.exec(secure.hsts)[1]) : null;
  return {
    host, checkedAt: now().toISOString(),
    tls: t.reachable ? { ok: !!t.authorized, error: t.error || '', validTo: t.validTo, daysLeft, protocol: t.protocol } : null,
    http: plain ? { status: plain.status, toHttps } : null,
    hsts: secure ? { present: !!secure.hsts, maxAge } : null,
  };
}

/** Erreichbarkeits-Test für die Trennung von Netzen (Gastnetz, VLAN): höchstens 5 Hausnetz-Adressen, 4 Anschlüsse, nur Anklopfen. */
const REACH_PORTS = [22, 80, 443, 445];
async function reachCheck(ips, { knock = tcpKnock } = {}) {
  const list = [...new Set((Array.isArray(ips) ? ips : []).map((x) => String(x || '').trim()))];
  if (!list.length) throw new Error('Bitte mindestens eine Adresse eintragen.');
  if (list.length > 5) throw new Error('Höchstens 5 Adressen auf einmal.');
  for (const ip of list) {
    if (!validV4(ip) || !PRIVATE_V4.test(ip)) throw new Error(`„${ip}“ ist keine Adresse aus dem Hausnetz (z. B. 192.168.178.20).`);
  }
  const out = [];
  for (const ip of list) {
    const open = [];
    for (const p of REACH_PORTS) if ((await knock(ip, p)) === 'offen') open.push(p);
    out.push({ ip, open });
  }
  return { checkedAt: new Date().toISOString(), ports: REACH_PORTS, results: out };
}

module.exports = { reachCheck, createPortCheck, tcpKnock, siteCheck, cleanHost, publicIp, PORTS };
