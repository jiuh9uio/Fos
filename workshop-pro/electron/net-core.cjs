// Hausnetz und Internet – übernommen aus dem Schützenhaus-PMS (src/server/modules/network.ts, src/server/lib/tr064.ts)
// und an die Desktop-Hülle angepasst: Daten liegen als JSON-Datei im Benutzerprofil statt in der Datenbank.
// Es wird kein Datenverkehr mitgelesen; gespeichert werden nur selbst vergebene Gerätenamen, Regeln, FRITZ!Box-Zugang und Ausfälle.
const { execFile } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const { createSocket } = require('node:dgram');
const { reverse } = require('node:dns/promises');
const fs = require('node:fs');
const { networkInterfaces } = require('node:os');
const { createFritzExtra } = require('./fritz-extra.cjs');
const { createFritzSecurity } = require('./fritz-security.cjs');
const { createPortCheck, siteCheck, reachCheck } = require('./net-check.cjs');
const { createTools, run: runTool } = require('./net-tools.cjs');
const { createMobile } = require('./net-mobile.cjs');
const { createWatch } = require('./net-watch.cjs');

const MAX_HOSTS = 1024;
const ipToInt = (ip) => ip.split('.').reduce((n, p) => n * 256 + Number(p), 0);
const intToIp = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
const normMac = (m) => m.toLowerCase().replace(/-/g, ':').split(':').map((p) => p.padStart(2, '0')).join(':');

/** IP- und Geräteadressen aus „arp -a“ (Windows, beliebige Sprache) oder /proc/net/arp (Linux). */
function parseNeighbors(text) {
  const out = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const m = /(\d{1,3}(?:\.\d{1,3}){3})\D.*?\b((?:[0-9a-f]{1,2}[:-]){5}[0-9a-f]{1,2})\b/i.exec(line);
    if (!m) continue;
    const ip = m[1], mac = normMac(m[2]), first = Number(ip.split('.')[0]);
    if (mac === '00:00:00:00:00:00' || mac === 'ff:ff:ff:ff:ff:ff' || mac.startsWith('01:00:5e') || first >= 224 || ip.endsWith('.255')) continue;
    out.set(mac, { ip, mac });
  }
  return [...out.values()];
}

/** Adresse des Routers aus der Routentabelle („route print“ bzw. /proc/net/route). */
function parseGateway(text, linux) {
  for (const line of String(text).split(/\r?\n/)) {
    const c = line.trim().split(/\s+/);
    if (linux) {
      if (c[1] === '00000000' && c[2] && c[2] !== '00000000') return c[2].match(/../g).reverse().map((h) => parseInt(h, 16)).join('.');
    } else if (c[0] === '0.0.0.0' && c[1] === '0.0.0.0' && /^\d+(\.\d+){3}$/.test(c[2] || '')) return c[2];
  }
  return null;
}

const isPrivateIp = (v) => { const ip = String(v).trim(); if (/^fritz\.box$/i.test(ip)) return true; const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip); if (!m || m.slice(1).some((x) => Number(x) > 255)) return false; const a = Number(m[1]), b = Number(m[2]); return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254); };
const isPort = (p) => Number.isInteger(p) && p >= 1 && p <= 65535;

function localNets() {
  return Object.values(networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))
    .map((i) => {
      const mask = ipToInt(i.netmask), addr = ipToInt(i.address), size = 2 ** 32 - mask, net = addr - (addr % size);
      return { address: i.address, mac: normMac(i.mac), net, size, cidr: `${intToIp(net)}/${32 - Math.log2(size)}` };
    });
}

async function probe(nets) {
  const sock = createSocket('udp4');
  sock.on('error', () => {});
  await new Promise((r) => sock.bind(0, () => r()));
  for (const n of nets) {
    const hosts = Math.min(n.size - 2, MAX_HOSTS);
    for (let i = 1; i <= hosts; i++) {
      sock.send(Buffer.alloc(0), 9, intToIp(n.net + i), () => {});
      if (i % 64 === 0) await new Promise((r) => setTimeout(r, 30));
    }
  }
  await new Promise((r) => setTimeout(r, 1800));
  sock.close();
}
const run = (cmd, args) => new Promise((resolve) => execFile(cmd, args, { windowsHide: true, timeout: 10_000 }, (_e, out) => resolve(String(out || ''))));
const neighborTable = () => (process.platform === 'linux' ? fs.promises.readFile('/proc/net/arp', 'utf8').catch(() => '') : run('arp', ['-a']));
const gateway = async () => (process.platform === 'linux' ? parseGateway(await fs.promises.readFile('/proc/net/route', 'utf8').catch(() => ''), true) : parseGateway(await run('route', ['print', '-4', '0.0.0.0']), false));
const withTimeout = (p, ms, fallback) => Promise.race([p.catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);

/* ---------- gespeicherte Daten ---------- */
function makeStore(file, crypt) {
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
  const write = (v) => { try { fs.writeFileSync(file, JSON.stringify(v)); } catch { /* nur Anzeige */ } };
  return {
    get: read,
    patch: (p) => { const v = { ...read(), ...p }; write(v); return v; },
    enc: (s) => (crypt && crypt.ok() ? `s:${crypt.enc(s)}` : `p:${Buffer.from(s, 'utf8').toString('base64')}`),
    dec: (s) => (typeof s !== 'string' ? '' : s.startsWith('s:') && crypt && crypt.ok() ? crypt.dec(s.slice(2)) : s.startsWith('p:') ? Buffer.from(s.slice(2), 'base64').toString('utf8') : ''),
  };
}

/* ---------- TR-064 (FRITZ!Box) ---------- */
class Tr064Error extends Error { constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; } }
const md5 = (s) => createHash('md5').update(s).digest('hex');
const param = (h, k) => (new RegExp(`${k}="?([^",]+)"?`, 'i').exec(h) || [])[1] || '';
function digestHeader(www, method, path, user, password, cnonce = randomBytes(8).toString('hex')) {
  const realm = param(www, 'realm'), nonce = param(www, 'nonce'), qop = /qop="?[^",]*auth/i.test(www) ? 'auth' : '', opaque = param(www, 'opaque');
  const ha1 = md5(`${user}:${realm}:${password}`), ha2 = md5(`${method}:${path}`), nc = '00000001';
  const response = qop ? md5(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`) : md5(`${ha1}:${nonce}:${ha2}`);
  return `Digest username="${user}", realm="${realm}", nonce="${nonce}", uri="${path}", response="${response}"${qop ? `, qop=${qop}, nc=${nc}, cnonce="${cnonce}"` : ''}${opaque ? `, opaque="${opaque}"` : ''}`;
}
async function tr064(fetchFn, c, path, service, action, timeoutMs = 10_000, args = {}) {
  const url = `http://${c.host}:${c.port}${path}`;
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inner = Object.keys(args).length ? `<u:${action} xmlns:u="${service}">${Object.entries(args).map(([k, v]) => `<${k}>${esc(v)}</${k}>`).join('')}</u:${action}>` : `<u:${action} xmlns:u="${service}"/>`;
  const body = `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body>${inner}</s:Body></s:Envelope>`;
  const headers = { 'Content-Type': 'text/xml; charset="utf-8"', SOAPACTION: `"${service}#${action}"` };
  const post = (extra = {}) => fetchFn(url, { method: 'POST', headers: { ...headers, ...extra }, body, signal: AbortSignal.timeout(timeoutMs) });
  let res;
  try {
    res = await post();
    if (res.status === 401) {
      const www = res.headers.get('www-authenticate') || '';
      await res.arrayBuffer().catch(() => {});
      if (!/digest/i.test(www)) throw new Tr064Error('Die FRITZ!Box verlangt eine Anmeldung, die das Programm nicht kennt.', 401);
      res = await post({ Authorization: digestHeader(www, 'POST', path, c.user, c.password) });
    }
  } catch (e) {
    if (e instanceof Tr064Error) throw e;
    throw new Tr064Error(e && e.name === 'TimeoutError' ? `Die FRITZ!Box unter ${c.host} antwortet nicht.` : `Die FRITZ!Box unter ${c.host} ist nicht erreichbar.`);
  }
  const text = await res.text();
  if (res.status === 401) throw new Tr064Error('Anmeldung an der FRITZ!Box abgelehnt. Bitte Benutzername und Kennwort prüfen; der Benutzer braucht das Recht „FRITZ!Box Einstellungen“.', 401);
  if (!res.ok) {
    const code = (/<errorCode>(\d+)<\/errorCode>/.exec(text) || [])[1] || '';
    const desc = (/<errorDescription>([^<]*)<\/errorDescription>/.exec(text) || [])[1] || '';
    throw new Tr064Error(res.status === 404 ? 'Die FRITZ!Box kennt diese Funktion nicht. Ist unter Heimnetz → Netzwerk → Netzwerkeinstellungen „Zugriff für Anwendungen zulassen“ eingeschaltet?' : `Die FRITZ!Box hat die Aktion abgelehnt (${[res.status, code, desc].filter(Boolean).join(' ')}).`, res.status, code);
  }
  const out = {};
  for (const m of text.matchAll(/<(New[A-Za-z0-9_-]+)>([^<]*)<\/\1>/g)) out[m[1]] = m[2];
  return out;
}
const WAN = [
  { path: '/upnp/control/wanpppconn1', service: 'urn:dslforum-org:service:WANPPPConnection:1' },
  { path: '/upnp/control/wanipconnection1', service: 'urn:dslforum-org:service:WANIPConnection:1' },
];


/* ---------- Ereignisprotokoll und Leitungswerte der FRITZ!Box ---------- */
const decodeXml = (t) => String(t || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&');

/** Einordnung eines Protokolleintrags nach Stichworten. Die Wortlaute hängen vom FRITZ!OS ab – daher bewusst breit. */
function classifyEvent(text) {
  const t = String(text).toLowerCase();
  if (/internetanbieter|provider|pppoe/.test(t) && /fehl|abgelehnt|zeitüberschreitung|timeout|nicht/.test(t)) return 'stoerung';
  if (/(anmeldung|login).*(fritz!box|benutzeroberfläche|oberfläche).*(fehlgeschlagen|ungültig|failed)|(fritz!box|benutzeroberfläche).*(anmeldung|login).*(fehlgeschlagen|ungültig)|ungültige[rn]? (kennwort|anmeld)|anmeldung.*gesperrt/.test(t)) return 'anmeldung';
  if (/neustart|neu gestartet|wurde gestartet|reboot|stromausfall|firmware|fritz!os.*(aktualisiert|update)/.test(t)) return 'neustart';
  if (/zwangstrennung/.test(t)) return 'info';
  if (/getrennt|abgebrochen|unterbrochen|fehler|fehlgeschlagen|zeitüberschreitung|timeout|nicht erreichbar|keine verbindung|antwortet nicht|synchronisation.*verloren|ohne synchronisation|resync|training|lcp|pppoe-fehler|ausgefallen|störung|nicht möglich|kein signal|verloren/.test(t)) return 'stoerung';
  return 'info';
}
/** Zeilen wie „24.11.26 10:12:33 Internetverbindung wurde getrennt.“ (Zeit der Box = Ortszeit). */
function parseDeviceLog(text) {
  const out = [];
  for (const raw of decodeXml(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d{2})\.(\d{2})\.(\d{2}|\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s+(.+)$/.exec(line);
    if (m) {
      const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      const d = new Date(y, Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6]));
      out.push({ at: Number.isNaN(d.getTime()) ? null : d.toISOString(), stamp: `${m[1]}.${m[2]}.${m[3]} ${m[4]}:${m[5]}:${m[6]}`, text: m[7].trim(), kind: classifyEvent(m[7]) });
    } else if (out.length && !/^\d{2}\.\d{2}\./.test(line)) out[out.length - 1].text += ` ${line}`; // Fortsetzungszeile
    else out.push({ at: null, stamp: '', text: line, kind: classifyEvent(line) });
  }
  return out;
}
const num = (v) => { if (v === undefined || v === null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
/** Leitungswerte aus GetCommonLinkProperties, ggf. DSL-GetInfo und DSL-GetStatisticsTotal. DSL-Störabstand/Dämpfung liefert die Box in Zehntel dB. */
function lineFrom(common = {}, dsl = null, stats = null) {
  const tenth = (v) => (num(v) === null ? null : Math.round(num(v)) / 10);
  const kbit = (v) => (num(v) === null ? null : Math.round(num(v) / 1000));
  const isDsl = !!dsl && (num(dsl.NewDownstreamCurrRate) !== null);
  return {
    access: common.NewWANAccessType || (isDsl ? 'DSL' : ''),
    linkUp: common.NewPhysicalLinkStatus ? common.NewPhysicalLinkStatus === 'Up' : dsl && dsl.NewStatus ? dsl.NewStatus === 'Up' : null,
    dsl: isDsl,
    downKbit: isDsl ? num(dsl.NewDownstreamCurrRate) : kbit(common.NewLayer1DownstreamMaxBitRate),
    upKbit: isDsl ? num(dsl.NewUpstreamCurrRate) : kbit(common.NewLayer1UpstreamMaxBitRate),
    maxDownKbit: isDsl ? num(dsl.NewDownstreamMaxRate) : null,
    maxUpKbit: isDsl ? num(dsl.NewUpstreamMaxRate) : null,
    snrDown: isDsl ? tenth(dsl.NewDownstreamNoiseMargin) : null, snrUp: isDsl ? tenth(dsl.NewUpstreamNoiseMargin) : null,
    attDown: isDsl ? tenth(dsl.NewDownstreamAttenuation) : null, attUp: isDsl ? tenth(dsl.NewUpstreamAttenuation) : null,
    crc: stats ? num(stats.NewCRCErrors) : null, fec: stats ? num(stats.NewFECErrors) : null,
  };
}
/**
 * Zusammengefasste Meldungen tragen einen mitlaufenden Zähler am Ende („… [3 Meldungen seit 12.11.26 10:00:01]“,
 * englische Oberfläche „… [3 messages since …]“). Der Zähler ändert sich bei jedem Lesen – für den Abgleich wird er
 * abgeschnitten, damit derselbe Eintrag nicht erneut als „neu“ erscheint.
 */
const COUNTER_SUFFIX = /\s*\[\s*\d+\s+(?:Meldungen|messages)\s+(?:seit|since)\b[^\]]*\]\s*$/i;
const eventText = (text) => String(text || '').replace(COUNTER_SUFFIX, '').trim();
const eventKey = (e) => `${e.stamp}|${eventText(e.text)}`;

/* ---------- Dienst ---------- */
const CHECK_URLS = ['https://api.github.com/zen', 'https://www.cloudflare.com/cdn-cgi/trace'];
const REMOTE_PORT = 47780;
const FRITZ0 = { enabled: false, host: '', port: 49000, user: '', passEnc: '', auto: false, autoAfterMin: 5 };
const MAX_AUTO_REBOOTS = 2;
const clock = (d) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

function createNet({ file, fetchFn = fetch, crypt, now = () => new Date() }) {
  const store = makeStore(file, crypt);
  const reachable = (url) => fetchFn(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'workshop-pro' } }).then(() => true, () => false);
  const online = async () => (await Promise.all(CHECK_URLS.map(reachable))).some(Boolean);
  const fritzLoad = () => ({ ...FRITZ0, ...(store.get().fritz || {}) });
  const fritzConfig = () => {
    const s = fritzLoad();
    if (!s.enabled || !s.host || !s.passEnc) throw new Tr064Error('Die FRITZ!Box ist noch nicht eingerichtet (Internet → Verbindung).');
    // auch ältere oder von Hand geänderte net.json: Zugangsdaten nur an eine Adresse im Hausnetz senden
    if (!isPrivateIp(s.host) || !isPort(Number(s.port))) throw new Tr064Error('Die gespeicherte FRITZ!Box-Adresse liegt nicht im Hausnetz. Bitte unter Internet → Verbindung neu eintragen.');
    return { host: s.host, port: s.port, user: s.user, password: store.dec(s.passEnc) };
  };
  const remoteGet = () => { const r = store.get().remote || {}; return { enabled: !!r.enabled, port: isPort(Number(r.port)) ? Number(r.port) : REMOTE_PORT, token: typeof r.token === 'string' && /^[0-9a-f]{32}$/.test(r.token) ? r.token : '' }; };
  let current = null; // laufender Ausfall
  let firstFail = null;

  async function fritzHosts(c) {
    const r = await tr064(fetchFn, c, '/upnp/control/hosts', 'urn:dslforum-org:service:Hosts:1', 'X_AVM-DE_GetHostListPath', 6000);
    const path = r['NewX_AVM-DE_HostListPath'];
    if (!path || !path.startsWith('/')) throw new Tr064Error('Die FRITZ!Box hat keine Geräteliste geliefert.');
    const res = await fetchFn(`http://${c.host}:${c.port}${path.replace(/&amp;/g, '&')}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Tr064Error(`Die Geräteliste der FRITZ!Box war nicht abrufbar (${res.status}).`);
    const xml = await res.text(), out = new Map();
    for (const m of xml.matchAll(/<Item>([\s\S]*?)<\/Item>/g)) {
      const tag = (k) => ((new RegExp(`<${k}>([^<]*)</${k}>`).exec(m[1]) || [])[1] || '').trim();
      const mac = tag('MACAddress');
      if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(mac)) continue;
      const type = tag('InterfaceType'), speed = Number(tag('X_AVM-DE_Speed'));
      out.set(normMac(mac), { name: tag('HostName').replace(/&amp;/g, '&'), ip: tag('IPAddress'), active: tag('Active') === '1', link: /802\.11|wlan/i.test(type) ? 'WLAN' : /ethernet/i.test(type) ? 'LAN' : '', guest: tag('X_AVM-DE_Guest') === '1', speedMbit: Number.isFinite(speed) && speed > 0 ? speed : null });
    }
    return out;
  }

  // Internetzugang einzelner Geräte sperren/freigeben: AVM-Dienst X_AVM-DE_HostFilter (Aktionen DisallowWANAccessByIP / GetWANAccessByIP,
  // siehe x_hostfilterSCPD von AVM). Steueradresse und Diensttyp kommen aus der Beschreibung der Box selbst (tr64desc.xml), nicht aus dem Gedächtnis.
  /** Dienste, die die Box selbst in ihrer Beschreibung (tr64desc.xml) meldet: Diensttyp und Steueradresse. */
  let svcCache = null;
  async function boxServices(c) {
    if (svcCache && svcCache.host === c.host && svcCache.list.length) return svcCache.list;
    const res = await fetchFn(`http://${c.host}:${c.port}/tr64desc.xml`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    const xml = res && res.ok ? await res.text() : '';
    const list = [...xml.matchAll(/<service>([\s\S]*?)<\/service>/g)].map((x) => {
      const tag = (k) => ((new RegExp(`<${k}>([^<]*)</${k}>`).exec(x[1])) || [])[1] || '';
      return { service: tag('serviceType').trim(), path: tag('controlURL').trim(), scpd: tag('SCPDURL').trim() };
    }).filter((s) => s.service && s.path.startsWith('/'));
    svcCache = { host: c.host, list };
    return list;
  }
  async function hostFilterService(c) {
    const hf = (await boxServices(c)).find((s) => /X_AVM-DE_HostFilter/.test(s.service));
    if (!hf) throw new Tr064Error('Diese FRITZ!Box bietet das Sperren einzelner Geräte über die Schnittstelle nicht an (Dienst „HostFilter“ fehlt). Sperren geht dann nur in der Oberfläche der Box unter Internet → Filter.');
    return hf;
  }
  const extra = createFritzExtra({ call: (c, s, action, args, ms) => tr064(fetchFn, c, s.path, s.service, action, ms, args), config: () => fritzConfig(), services: boxServices, Tr064Error, decodeXml });
  const secure = createFritzSecurity({ call: (c, s, action, args, ms) => tr064(fetchFn, c, s.path, s.service, action, ms, args), config: () => fritzConfig(), services: boxServices, fetchFn, Tr064Error, decodeXml, wlanBeacons: (c) => extra.wlanBeacons(c), now });
  const portChk = createPortCheck();
  const tools = createTools();
  const mobile = createMobile({ exec: runTool });
  const watch = createWatch({ store, now });
  const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  async function fritzAccess(ip) {
    const c = fritzConfig(), hf = await hostFilterService(c);
    const r = await tr064(fetchFn, c, hf.path, hf.service, 'GetWANAccessByIP', 6000, { NewIPv4Address: ip });
    return { blocked: r.NewDisallow === '1', access: r.NewWANAccess || '' };
  }
  /** Sperrt oder gibt frei – nie den eigenen Rechner und nie den Router (sonst sperrt man sich selbst aus). */
  async function fritzBlock(ip, block) {
    ip = String(ip || '').trim();
    if (!IPV4.test(ip) || !isPrivateIp(ip)) throw new Error('Das ist keine Adresse aus dem Hausnetz.');
    const c = fritzConfig();
    if (block) {
      if (localNets().some((n) => n.address === ip)) throw new Error('Das ist dieser Rechner – er wird nicht gesperrt.');
      const gw = await gateway().catch(() => null);
      if (ip === gw || ip === c.host) throw new Error('Das ist der Router – er wird nicht gesperrt.');
    }
    const hf = await hostFilterService(c);
    await tr064(fetchFn, c, hf.path, hf.service, 'DisallowWANAccessByIP', 8000, { NewIPv4Address: ip, NewDisallow: block ? 1 : 0 });
    return { ip, ...(await fritzAccess(ip).catch(() => ({ blocked: !!block, access: '' }))) };
  }

  async function fritzAction(action) {
    const c = fritzConfig();
    if (action === 'reboot') { await tr064(fetchFn, c, '/upnp/control/deviceconfig', 'urn:dslforum-org:service:DeviceConfig:1', 'Reboot'); return { ok: true }; }
    let last = null;
    for (const w of WAN) {
      try { await tr064(fetchFn, c, w.path, w.service, 'ForceTermination'); return { ok: true }; }
      catch (e) {
        if (e instanceof Tr064Error && e.code === '707') return { ok: true }; // trennt bereits
        if (e instanceof Tr064Error && e.status === 401) throw e;
        last = e;
      }
    }
    throw last || new Tr064Error('Die FRITZ!Box bietet das Trennen der Verbindung nicht an.');
  }


  /** Ereignisprotokoll lesen und mit dem gespeicherten zusammenführen (die Box hält nur eine begrenzte Zahl Einträge). */
  async function fritzLog() {
    const c = fritzConfig();
    const r = await tr064(fetchFn, c, '/upnp/control/deviceinfo', 'urn:dslforum-org:service:DeviceInfo:1', 'GetDeviceLog', 10_000);
    if (r.NewDeviceLog === undefined) throw new Tr064Error('Die FRITZ!Box hat kein Ereignisprotokoll geliefert. Hat der Benutzer das Recht „FRITZ!Box Einstellungen“?');
    const fresh = parseDeviceLog(r.NewDeviceLog);
    const t = now().toISOString();
    // gleicher Eintrag (Zähler „[N Meldungen seit …]“ ignoriert): gespeicherten behalten, Text aber auf den neuesten Stand bringen
    const latest = new Map();
    for (const e of fresh) if (!latest.has(eventKey(e))) latest.set(eventKey(e), e);
    const keys = new Set(), known = [];
    for (const e of store.get().boxEvents || []) {
      const k = eventKey(e);
      if (keys.has(k)) continue; // früher doppelt gespeicherte Zählerstände zusammenfassen
      keys.add(k);
      const f = latest.get(k);
      known.push(f && f.text !== e.text ? { ...e, text: f.text, kind: f.kind } : e);
    }
    const added = [];
    for (const [k, e] of latest) if (!keys.has(k)) added.push({ ...e, seenAt: t });
    const first = known.length === 0; // beim ersten Lesen ist nichts „neu“
    const all = [...added.map((e) => (first ? { ...e, seenAt: '' } : e)), ...known]
      .sort((a, b) => (b.at || '').localeCompare(a.at || ''))
      .slice(0, 1000);
    store.patch({ boxEvents: all, boxReadAt: t, boxError: null });
    return { events: all.slice(0, 300), readAt: t, added: first ? 0 : added.length };
  }

  async function fritzLineNow() {
    const c = fritzConfig();
    const common = await tr064(fetchFn, c, '/upnp/control/wancommonifconfig1', 'urn:dslforum-org:service:WANCommonInterfaceConfig:1', 'GetCommonLinkProperties', 8000).catch((e) => { if (e instanceof Tr064Error && e.status === 401) throw e; return {}; });
    let dsl = null, stats = null;
    try { dsl = await tr064(fetchFn, c, '/upnp/control/wandslifconfig1', 'urn:dslforum-org:service:WANDSLInterfaceConfig:1', 'GetInfo', 8000); } catch { /* kein DSL */ }
    if (dsl) { try { stats = await tr064(fetchFn, c, '/upnp/control/wandslifconfig1', 'urn:dslforum-org:service:WANDSLInterfaceConfig:1', 'GetStatisticsTotal', 8000); } catch { /* ohne Zähler */ } }
    if (!Object.keys(common).length && !dsl) throw new Tr064Error('Die FRITZ!Box hat keine Leitungswerte geliefert.');
    return lineFrom(common, dsl, stats);
  }
  /** Leitungswerte; höchstens alle 15 Minuten wird ein Messpunkt in den Verlauf (7 Tage) übernommen. */
  async function fritzLine(force = false) {
    const line = await fritzLineNow(), t = now();
    const hist = store.get().lineHistory || [];
    const last = hist[hist.length - 1];
    if (force || !last || t.getTime() - Date.parse(last.at) >= 15 * 60_000) {
      hist.push({ at: t.toISOString(), downKbit: line.downKbit, upKbit: line.upKbit, snrDown: line.snrDown, snrUp: line.snrUp, crc: line.crc, fec: line.fec });
      store.patch({ lineHistory: hist.filter((h) => t.getTime() - Date.parse(h.at) < 7 * 86_400_000) });
    }
    return { line, history: store.get().lineHistory || [], readAt: t.toISOString() };
  }
  /** Hintergrund (alle 5 Minuten): Protokoll und Leitung lesen, damit Meldungen auch ohne offenes Fenster ankommen. */
  let lastBox = 0;
  async function boxTick() {
    const s = fritzLoad(), t = now().getTime();
    if (!s.enabled || !s.host || !s.passEnc || t - lastBox < 5 * 60_000) return 'skip';
    lastBox = t;
    try { await fritzLog(); await fritzLine().catch(() => {}); return 'ok'; }
    catch (e) { store.patch({ boxError: e instanceof Error ? e.message : 'Fehler' }); return 'error'; }
  }
  /** Wichtige, neu hinzugekommene Box-Meldungen der letzten Stunde (für das Warnband). */
  function recentBoxEvents() {
    const t = now().getTime();
    return (store.get().boxEvents || []).filter((e) => e.kind !== 'info' && e.seenAt && t - Date.parse(e.seenAt) < 3_600_000).slice(0, 5);
  }

  /** Je Ausfall höchstens: Verbindung neu aufbauen, danach einmal neu starten; höchstens zwei Neustarts in 24 Stunden. */
  async function autoTick(outage, t = now()) {
    const s = fritzLoad();
    if (!s.enabled || !s.auto || !s.host || !s.passEnc) return 'none';
    const prev = store.get().fritzAuto || { outageId: '', steps: [], reboots: [] };
    const st = prev.outageId === outage.id ? prev : { outageId: outage.id, steps: [], reboots: prev.reboots || [] };
    const wait = s.autoAfterMin * 60_000;
    const save = () => store.patch({ fritzAuto: st });
    const attempt = async (action, label) => {
      try { await fritzAction(action); st.steps.push(`${clock(t)} Uhr: ${label}`); }
      catch (e) { st.steps.push(`${clock(t)} Uhr: ${label} – fehlgeschlagen (${e instanceof Error ? e.message : 'Fehler'})`); }
    };
    if (!st.reconnectAt) {
      if (t.getTime() - Date.parse(outage.startedAt) < wait) return 'none';
      st.reconnectAt = t.toISOString(); save();
      await attempt('reconnect', 'Internetverbindung automatisch neu aufgebaut'); save();
      return 'reconnect';
    }
    if (!st.rebootAt && t.getTime() - Date.parse(st.reconnectAt) >= wait) {
      st.rebootAt = t.toISOString();
      st.reboots = (st.reboots || []).filter((x) => t.getTime() - Date.parse(x) < 86_400_000);
      if (st.reboots.length >= MAX_AUTO_REBOOTS) { st.steps.push(`${clock(t)} Uhr: kein weiterer automatischer Neustart (schon ${MAX_AUTO_REBOOTS} in 24 Stunden) – bitte den Anbieter prüfen`); save(); return 'none'; }
      st.reboots.push(t.toISOString()); save();
      await attempt('reboot', 'FRITZ!Box automatisch neu gestartet'); save();
      return 'reboot';
    }
    return 'none';
  }

  /** Eine Prüfung: Ausfall ab der zweiten fehlgeschlagenen Prüfung in Folge (Beginn = erste). */
  async function tick(check = online) {
    const t = now();
    const outages = store.get().outages || [];
    if (await check()) {
      const open = outages.find((o) => !o.endedAt);
      if (open) { open.endedAt = t.toISOString(); store.patch({ outages }); }
      current = null; firstFail = null;
      return 'online';
    }
    if (!firstFail) { firstFail = t; return 'first-fail'; }
    let open = outages.find((o) => !o.endedAt);
    if (!open) { open = { id: `aus-${t.getTime()}`, startedAt: firstFail.toISOString(), endedAt: null, uncertain: false }; outages.unshift(open); store.patch({ outages: outages.slice(0, 500) }); }
    current = open;
    await autoTick(open, t).catch(() => {});
    return 'offline';
  }

  /** Beim Start: offene Einträge aus einem früheren Lauf schließen (Ende unbekannt), alte (> 400 Tage) löschen. */
  function init() {
    const t = now().getTime();
    const outages = (store.get().outages || []).filter((o) => t - Date.parse(o.startedAt) < 400 * 86_400_000).map((o) => (o.endedAt ? o : { ...o, endedAt: new Date(t).toISOString(), uncertain: true }));
    store.patch({ outages });
  }

  return {
    online, tick, init, boxTick, fritzLog, fritzLine,
    boxEvents: () => ({ events: (store.get().boxEvents || []).slice(0, 300), readAt: store.get().boxReadAt || null, error: store.get().boxError || null }),
    async status() {
      const addresses = localNets().map((n) => n.address), start = Date.now();
      if (await online()) return { online: true, ms: Date.now() - start, checkedAt: now().toISOString(), addresses, error: null };
      return { online: false, ms: null, checkedAt: now().toISOString(), addresses, error: 'Keine Antwort aus dem Internet innerhalb von 8 Sekunden' };
    },
    outages: () => ({ monitoring: true, outages: (store.get().outages || []).slice(0, 50) }),
    alert: () => ({ ...(current ? { offline: true, since: current.startedAt, steps: ((store.get().fritzAuto || {}).outageId === current.id ? store.get().fritzAuto.steps : []) || [] } : { offline: false, since: null, steps: [] }), events: recentBoxEvents() }),
    async scan() {
      const nets = localNets();
      if (nets.length === 0) return { scannedAt: now().toISOString(), networks: [], devices: [], note: 'Dieser Rechner hat gerade keine Netzwerkverbindung.', boxNote: null, gateway: null };
      await probe(nets);
      const inNet = (ip) => nets.some((n) => { const a = ipToInt(ip); return a > n.net && a < n.net + n.size - 1; });
      const found = parseNeighbors(await neighborTable()).filter((d) => inNet(d.ip));
      for (const n of nets) if (!found.some((d) => d.mac === n.mac)) found.push({ ip: n.address, mac: n.mac });
      const gw = await gateway(), gwIp = gw && inNet(gw) ? gw : null;
      let box = new Map(), boxNote = null;
      if (fritzLoad().enabled) { try { box = await fritzHosts(fritzConfig()); } catch (e) { boxNote = `Die Geräteliste der FRITZ!Box ließ sich nicht lesen: ${e instanceof Error ? e.message : 'Fehler'}`; } }
      for (const [mac, h] of box) if (h.active && h.ip && !found.some((d) => d.mac === mac)) found.push({ ip: h.ip, mac });
      // Sperrstatus der Geräte an der Box mitlesen (nur wenn die Box den Dienst hat; jeder Abruf mit kurzem Zeitlimit)
      const blockedByIp = new Map(); let canBlock = false;
      if (box.size) { try { await hostFilterService(fritzConfig()); canBlock = true; await Promise.all(found.map(async (d) => { const a = await withTimeout(fritzAccess(d.ip), 4000, null); if (a) blockedByIp.set(d.ip, a.blocked); })); } catch { canBlock = false; } }
      const devices = await Promise.all(found.map(async (d) => ({
        ...d, hostname: (await withTimeout(reverse(d.ip), 1500, []))[0] || '', online: true,
        self: nets.some((n) => n.mac === d.mac), randomMac: (parseInt(d.mac.slice(0, 2), 16) & 2) === 2, gateway: !!gwIp && d.ip === gwIp,
        blocked: blockedByIp.has(d.ip) ? blockedByIp.get(d.ip) : null,
        box: box.get(d.mac) ? { name: box.get(d.mac).name, link: box.get(d.mac).link, guest: box.get(d.mac).guest, speedMbit: box.get(d.mac).speedMbit } : null,
      })));
      devices.sort((a, b) => ipToInt(a.ip) - ipToInt(b.ip));
      const big = nets.some((n) => n.size - 2 > MAX_HOSTS);
      return { scannedAt: now().toISOString(), networks: nets.map((n) => n.cidr), devices, note: big ? `Das Netz ist sehr groß – geprüft wurden je Netz die ersten ${MAX_HOSTS} Adressen.` : null, boxNote, gateway: gwIp, canBlock };
    },
    async fritzGet() { const s = fritzLoad(); return { enabled: s.enabled, host: s.host || (await gateway().catch(() => null)) || '', port: s.port, user: s.user, hasPassword: !!s.passEnc, auto: s.auto, autoAfterMin: s.autoAfterMin }; },
    fritzSave(v) {
      const host = String(v.host || '').trim();
      if (host && !isPrivateIp(host)) throw new Error('Bitte die Adresse der FRITZ!Box im Hausnetz eintragen, z. B. 192.168.178.1');
      const port = v.port === undefined || v.port === null || v.port === '' ? 49000 : Number(v.port);
      if (!isPort(port)) throw new Error('Der Anschluss (Port) muss eine ganze Zahl von 1 bis 65535 sein – üblich ist 49000.');
      const cur = fritzLoad();
      const next = { enabled: !!v.enabled, host, port, user: String(v.user || ''), passEnc: v.password ? store.enc(String(v.password)) : cur.passEnc, auto: !!v.auto, autoAfterMin: Math.min(60, Math.max(2, Number(v.autoAfterMin) || 5)) };
      store.patch({ fritz: next });
      return { ...next, passEnc: undefined, hasPassword: !!next.passEnc };
    },
    async fritzInfo() {
      const c = fritzConfig();
      const d = await tr064(fetchFn, c, '/upnp/control/deviceinfo', 'urn:dslforum-org:service:DeviceInfo:1', 'GetInfo');
      let externalIp = '', connection = '';
      for (const w of WAN) {
        try { const i = await tr064(fetchFn, c, w.path, w.service, 'GetInfo'); if (i.NewConnectionStatus) { connection = i.NewConnectionStatus; externalIp = i.NewExternalIPAddress || ''; if (connection === 'Connected') break; } } catch { /* Anschlussart nicht vorhanden */ }
      }
      const info = { model: d.NewModelName || '', version: d.NewSoftwareVersion || '', uptimeSec: d.NewUpTime ? Number(d.NewUpTime) : null, externalIp, connection };
      store.patch({ fritzLast: { model: info.model, version: info.version, uptimeSec: info.uptimeSec, connection: info.connection, readAt: now().toISOString() } });
      return info;
    },
    /** zuletzt gelesene Angaben der Box – bleiben gespeichert, auch wenn Box oder Internet gerade weg sind */
    fritzLast() { const v = store.get().fritzLast; return v && typeof v === 'object' ? v : null; },
    /** Fernbedienung im Hausnetz (iPad/Handy über diesen Rechner): aus, bis man sie einschaltet */
    remoteGet,
    remoteSave(v) {
      const cur = remoteGet();
      const port = v.port === undefined || v.port === null || v.port === '' ? cur.port : Number(v.port);
      if (!isPort(port) || port < 1024) throw new Error('Der Anschluss (Port) muss eine ganze Zahl von 1024 bis 65535 sein.');
      const token = v.newToken || !cur.token ? randomBytes(16).toString('hex') : cur.token;
      const next = { enabled: !!v.enabled, port, token };
      store.patch({ remote: next });
      return next;
    },
    fritzAction,
    fritzBlock,
    ...extra,
    ...secure,
    /** Portprüfung im eigenen Netz: nur nach ausdrücklicher Bestätigung; Ziele kommen aus einer frischen Suche, nie vom Bildschirm. */
    async portCheck(confirmed) {
      if (confirmed !== true) throw new Error('Bitte zuerst bestätigen, dass das dein eigenes Netz ist (oder du die Erlaubnis dazu hast).');
      if (portChk.running) throw new Error('Eine Prüfung läuft schon.');
      const scan = await this.scan();
      const targets = scan.devices.map((d) => ({ ip: d.ip, name: (d.box && d.box.name) || d.hostname || '', self: d.self, gateway: d.gateway, guest: d.box ? d.box.guest : null }));
      return { ...(await portChk.run(targets, localNets())), ports: portChk.ports };
    },
    portCancel() { portChk.cancel(); return { ok: true }; },
    siteCheck: (host) => siteCheck(host),
    wifiRaw: () => tools.wifiRaw(),
    mobileModem: () => mobile.modem(),
    mobileNics: () => mobile.nics(),
    pathTest: (o) => mobile.path(o && typeof o === 'object' ? o : {}),
    watchGet: () => watch.get(),
    watchAdd: (t) => watch.add(t),
    watchRemove: (id) => watch.remove(String(id || '')),
    watchTick: () => watch.tick(),
    diag: (kind, target) => tools.diag(String(kind || ''), target),
    reachCheck(ips, confirmed) {
      if (confirmed !== true) throw new Error('Bitte zuerst bestätigen, dass das dein eigenes Netz ist (oder du die Erlaubnis dazu hast).');
      return reachCheck(ips);
    },
    async fritzUsage() {
      const r = await tr064(fetchFn, fritzConfig(), '/upnp/control/wancommonifconfig1', 'urn:dslforum-org:service:WANCommonInterfaceConfig:1', 'X_AVM-DE_GetOnlineMonitor', 8000, { NewSyncGroupIndex: 0 });
      const list = (k) => (r[k] || '').split(',').map(Number).filter((n) => Number.isFinite(n)).map((n) => n * 8);
      const down = list('Newds_current_bps'), up = list('Newus_current_bps');
      if (!down.length && !up.length) throw new Tr064Error('Die FRITZ!Box hat keine Durchsatzwerte geliefert.');
      const max = (k) => { const n = Number(r[k]); return Number.isFinite(n) && n > 0 ? n * 8 : null; };
      return { downBps: down[0] || 0, upBps: up[0] || 0, maxDownBps: max('Newmax_ds'), maxUpBps: max('Newmax_us'), downSeries: [...down].reverse(), upSeries: [...up].reverse(), readAt: now().toISOString() };
    },
  };
}

module.exports = { createNet, parseDeviceLog, classifyEvent, eventKey, lineFrom, decodeXml, parseNeighbors, parseGateway, digestHeader, isPrivateIp, normMac, Tr064Error, tr064 };
