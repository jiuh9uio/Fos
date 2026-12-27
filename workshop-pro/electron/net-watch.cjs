'use strict';
/**
 * Fernüberwachung – nur AUSGEHEND: Dieser Rechner prüft jede Minute per TCP-Anklopfen, ob eigene Ziele (Router, Server) erreichbar sind,
 * und protokolliert Ausfälle und Wiederkehr. Es wird KEIN Anschluss geöffnet und nichts eingehend bereitgestellt. Wer die Ergebnisse
 * unterwegs ansehen will, nutzt das VPN der FRITZ!Box (AVM) – das wird dort eingerichtet, nicht in diesem Programm.
 * Ein Ausfall zählt erst nach zwei Fehlschlägen hintereinander. Höchstens 10 Ziele; je Ziel ein Anschluss.
 */
const nodeNet = require('node:net');
const { tcpKnock } = require('./net-check.cjs');

const HOST = /^(?!-)[A-Za-z0-9.-]{1,253}$/;
const MAX = 10, LOG_MAX = 300;
function cleanTarget(t) {
  const name = String((t && t.name) || '').trim().slice(0, 40);
  const host = String((t && t.host) || '').trim();
  const port = Number(t && t.port);
  if (!name) throw new Error('Bitte einen Namen eintragen (z. B. „Router Büro“).');
  if (!HOST.test(host) || host.includes('..')) throw new Error('Bitte einen Namen oder eine Adresse eintragen.');
  if (/^[\d.]+$/.test(host)) {
    if (!nodeNet.isIPv4(host)) throw new Error('Das ist keine gültige Adresse.');
    const [a] = host.split('.').map(Number);
    if (a === 0 || a === 127 || a >= 224) throw new Error('Diese Adresse kann nicht überwacht werden.');
  } else if (/^localhost$/i.test(host)) throw new Error('Diese Adresse kann nicht überwacht werden.');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Bitte einen Anschluss zwischen 1 und 65535 angeben (z. B. 443).');
  return { name, host, port };
}

function createWatch({ store, knock = tcpKnock, now = () => new Date() }) {
  const load = () => { const w = store.get().watch || {}; return { targets: Array.isArray(w.targets) ? w.targets : [], state: w.state && typeof w.state === 'object' ? w.state : {}, log: Array.isArray(w.log) ? w.log : [] }; };
  const save = (w) => store.patch({ watch: w });
  let running = false;
  const view = () => { const w = load(); return { targets: w.targets.map((t) => ({ ...t, ...(w.state[t.id] || {}) })), log: w.log.slice(0, 100) }; };
  return {
    get: view,
    add(t) {
      const w = load();
      if (w.targets.length >= MAX) throw new Error(`Höchstens ${MAX} Ziele.`);
      const c = cleanTarget(t);
      if (w.targets.some((x) => x.host === c.host && x.port === c.port)) throw new Error('Dieses Ziel gibt es schon.');
      w.targets.push({ id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`, ...c });
      save(w); return view();
    },
    remove(id) { const w = load(); w.targets = w.targets.filter((t) => t.id !== id); delete w.state[id]; save(w); return view(); },
    /** Alle Ziele einmal prüfen (jede Minute aus dem vorhandenen Takt). */
    async tick() {
      if (running) return 'busy';
      const w = load();
      if (!w.targets.length) return 'skip';
      running = true;
      try {
        const t = now().toISOString();
        for (const tg of w.targets) {
          const up = (await knock(tg.host, tg.port, 3000)) === 'offen';
          const s = w.state[tg.id] || { up: null, fails: 0, since: t, lastCheck: t };
          s.lastCheck = t;
          if (up) {
            if (s.up === false) w.log.unshift({ at: t, id: tg.id, name: tg.name, kind: 'up', afterSec: Math.round((Date.parse(t) - Date.parse(s.downAt || s.since)) / 1000) });
            if (s.up !== true) { s.since = t; }
            s.up = true; s.fails = 0; delete s.downAt;
          } else {
            s.fails = (s.fails || 0) + 1;
            if (s.fails >= 2 && s.up !== false) { s.up = false; s.since = t; s.downAt = t; w.log.unshift({ at: t, id: tg.id, name: tg.name, kind: 'down' }); }
            else if (s.up === null) s.up = null;
          }
          w.state[tg.id] = s;
        }
        w.log = w.log.slice(0, LOG_MAX);
        save(w);
        return 'ok';
      } finally { running = false; }
    },
  };
}
module.exports = { createWatch, cleanTarget };
