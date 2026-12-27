'use strict';
/**
 * Sicherheits-Check der FRITZ!Box – nur LESEN. Es wird nichts an der Box verändert.
 *
 * Verwendet werden ausschließlich Aktionen, die die Box in ihrer eigenen Dienstbeschreibung (SCPD) meldet. Die Namen stammen aus den
 * AVM-Dienstbeschreibungen, wie sie freie Bibliotheken (fritzsoap, FBoxAPI u. a.) wiedergeben; an einer echten FRITZ!Box wurde das
 * noch nicht ausprobiert:
 *   UserInterface:1            GetInfo                      (FRITZ!OS-Update bereit?)
 *   LANConfigSecurity:1        X_AVM-DE_GetAnonymousLogin   (Anmeldung ohne Kennwort im Heimnetz)
 *   X_AVM-DE_MyFritz:1         GetInfo                      (MyFRITZ!-Zugang, Internetadresse der Box)
 *   X_AVM-DE_UPnP:1            GetInfo                      (UPnP: Geräte dürfen selbst Ports öffnen)
 *   WANIPConnection:1 / WANPPPConnection:1
 *                              GetPortMappingNumberOfEntries, GetGenericPortMappingEntry (Portfreigaben, nur IPv4)
 *   WLANConfiguration:N        GetInfo (Verschlüsselungsart), X_AVM-DE_GetWPSInfo (Rohwert)
 *
 * Jede Prüfung liefert nur, was die Box meldet („gelesen“) oder den Grund, warum es nicht ging („unbekannt“). Die Bewertung
 * (in Ordnung / ansehen) steckt getrennt und getestet in src/calc/net/securityCheck.ts. Fehlende Rechte (606), fehlende Dienste,
 * Zeitüberschreitung oder fehlende Felder sind nie „in Ordnung“.
 *
 * Reihenfolge: nacheinander, nicht parallel. Lehnt die Box die Anmeldung ab (401), bricht alles sofort ab – kein Dutzend
 * Fehlversuche, die die Box sperren könnten.
 */
const MAX_ENTRIES = 200;
const bool = (v) => (v === '1' || v === 'true' ? true : v === '0' || v === 'false' ? false : null);
const int = (v) => { const n = Number(v); return v !== undefined && v !== '' && Number.isFinite(n) ? n : null; };

function createFritzSecurity({ call, config, services, fetchFn, Tr064Error, decodeXml, wlanBeacons, now = () => new Date() }) {
  const scpdActions = new Map();
  /** Aktionen, die die Box zu diesem Dienst selbst meldet (aus der SCPD-Datei der Box). null = Beschreibung nicht lesbar. */
  async function actionsOf(c, s) {
    const key = `${c.host}${s.path}`;
    if (scpdActions.has(key)) return scpdActions.get(key);
    let list = null;
    if (s.scpd && s.scpd.startsWith('/')) {
      const res = await fetchFn(`http://${c.host}:${c.port}${s.scpd}`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
      if (res && res.ok) { const xml = await res.text(); list = new Set([...xml.matchAll(/<action>\s*<name>([^<]+)<\/name>/g)].map((m) => m[1].trim())); }
    }
    if (list) scpdActions.set(key, list);
    return list;
  }
  const svcOf = async (c, re, what) => {
    const s = (await services(c)).find((x) => re.test(x.service));
    if (!s) throw new Tr064Error(`Diese FRITZ!Box bietet ${what} über die Schnittstelle nicht an.`);
    return s;
  };
  /** Dienst finden und Aktion nur aufrufen, wenn die Box sie in ihrer Beschreibung nennt. */
  async function act(c, re, what, action, args = {}, ms = 8000) {
    const s = await svcOf(c, re, what);
    const names = await actionsOf(c, s);
    if (!names) throw new Tr064Error(`Die Beschreibung des Dienstes „${what}“ ließ sich von der Box nicht lesen.`);
    if (!names.has(action)) throw new Tr064Error(`Diese FRITZ!Box meldet die Abfrage „${action}“ nicht.`);
    return call(c, s, action, args, ms);
  }
  const reasonOf = (e) => {
    if (e instanceof Tr064Error && e.code === '606') return 'Dem FRITZ!Box-Benutzer fehlt dafür ein Recht (System → FRITZ!Box-Benutzer).';
    return e instanceof Error ? e.message : 'Unbekannter Fehler';
  };
  /** Eine Prüfung ausführen; „Anmeldung abgelehnt“ bricht alles ab, jeder andere Fehler wird zu „unbekannt“. */
  async function read(id, fn) {
    try { return { id, state: 'gelesen', data: await fn() }; }
    catch (e) {
      if (e instanceof Tr064Error && e.status === 401) throw e;
      return { id, state: 'unbekannt', reason: reasonOf(e) };
    }
  }

  async function ports(c) {
    const wans = (await services(c)).filter((s) => /:(WANIPConnection|WANPPPConnection):1$/.test(s.service));
    if (!wans.length) throw new Tr064Error('Diese FRITZ!Box bietet Portfreigaben über die Schnittstelle nicht an.');
    const entries = [], failed = [];
    let readable = 0, truncated = false;
    for (const s of wans) {
      const kind = /WANPPP/.test(s.service) ? 'PPP' : 'IP';
      try {
        const names = await actionsOf(c, s);
        if (!names || !names.has('GetGenericPortMappingEntry')) throw new Tr064Error('Die Box meldet die Abfrage der Portfreigaben für diesen Dienst nicht.');
        const count = names.has('GetPortMappingNumberOfEntries') ? int((await call(c, s, 'GetPortMappingNumberOfEntries', {}, 8000)).NewPortMappingNumberOfEntries) : null;
        const mine = [];
        let ended = false;
        for (let i = 0; i < MAX_ENTRIES; i++) {
          if (count !== null && i >= count) { ended = true; break; }
          let r;
          try { r = await call(c, s, 'GetGenericPortMappingEntry', { NewPortMappingIndex: i }, 8000); }
          catch (e) { if (e instanceof Tr064Error && e.code === '713') { ended = true; break; } throw e; } // 713 = Eintrag gibt es nicht = Ende der Liste
          mine.push({ via: kind, protocol: String(r.NewProtocol || '').toUpperCase(), externalPort: int(r.NewExternalPort), internalPort: int(r.NewInternalPort), client: decodeXml(r.NewInternalClient || ''), enabled: bool(r.NewEnabled), description: decodeXml(r.NewPortMappingDescription || ''), remoteHost: decodeXml(r.NewRemoteHost || '') });
        }
        if (!ended) truncated = true;
        entries.push(...mine); readable++;
      } catch (e) {
        if (e instanceof Tr064Error && e.status === 401) throw e;
        failed.push({ via: kind, reason: reasonOf(e) });
      }
    }
    return { entries, readable, failed, truncated, scope: 'IPv4-Portfreigaben (auch die, die Geräte per UPnP selbst angelegt haben)' };
  }

  return {
    /** Liest die Sicherheitsangaben der Box nacheinander. Wirft bei abgelehnter Anmeldung oder wenn die Box nicht antwortet. */
    async fritzSecurity() {
      const c = config(), checks = [];
      // 1. Aufruf entscheidet: Anmeldung/Erreichbarkeit. Scheitert er, wird nichts weiter versucht.
      const first = await act(c, /:UserInterface:1$/, 'die Abfrage nach neuem FRITZ!OS', 'GetInfo').catch((e) => {
        if (e instanceof Tr064Error && (e.status === 401 || /antwortet nicht|nicht erreichbar/.test(e.message))) throw e;
        return e;
      });
      if (first instanceof Error) checks.push({ id: 'update', state: 'unbekannt', reason: reasonOf(first) });
      else checks.push({ id: 'update', state: 'gelesen', data: { available: first.NewUpgradeAvailable === '1', version: decodeXml(first['NewX_AVM-DE_Version'] || '') } });
      checks.push(await read('anon', async () => {
        const r = await act(c, /:LANConfigSecurity:1$/, 'die Abfrage der Anmeldung im Heimnetz', 'X_AVM-DE_GetAnonymousLogin');
        const a = bool(r['NewX_AVM-DE_AnonymousLoginEnabled']);
        if (a === null) throw new Tr064Error('Die Box hat keine Angabe zur Anmeldung ohne Kennwort geliefert.');
        return { anonymous: a, button: bool(r['NewX_AVM-DE_ButtonLoginEnabled']) };
      }));
      checks.push(await read('myfritz', async () => {
        const r = await act(c, /:X_AVM-DE_MyFritz:1$/, 'die Abfrage von MyFRITZ!', 'GetInfo');
        const en = bool(r.NewEnabled !== undefined ? r.NewEnabled : r.NewEnable); // AVM-Bibliotheken nennen das Feld unterschiedlich
        if (en === null) throw new Tr064Error('Die Box hat keine Angabe zu MyFRITZ! geliefert.');
        return { enabled: en, registered: bool(r.NewDeviceRegistered), name: decodeXml(r.NewDynDNSName || '') };
      }));
      checks.push(await read('upnp', async () => {
        const r = await act(c, /:X_AVM-DE_UPnP:1$/, 'die Abfrage von UPnP', 'GetInfo');
        const en = bool(r.NewEnable);
        if (en === null) throw new Tr064Error('Die Box hat keine Angabe zu UPnP geliefert.');
        return { enabled: en, mediaServer: bool(r.NewUPnPMediaServer) };
      }));
      checks.push(await read('ports', () => ports(c)));
      checks.push(await read('wlan', async () => {
        const list = await wlanBeacons(c), nets = [];
        for (const w of list) {
          let wps = null;
          if (w.guest !== true) {
            try { const r = await act(c, new RegExp(`:WLANConfiguration:${w.index}$`), 'die WPS-Abfrage', 'X_AVM-DE_GetWPSInfo'); wps = { mode: String(r['NewX_AVM-DE_WPSMode'] || ''), status: String(r['NewX_AVM-DE_WPSStatus'] || '') }; }
            catch (e) { if (e instanceof Tr064Error && e.status === 401) throw e; wps = null; }
          }
          nets.push({ index: w.index, ssid: w.ssid, enabled: w.enabled, guest: w.guest, beacon: w.beacon, wps });
        }
        return { nets };
      }));
      return { checks, readAt: now().toISOString() };
    },
  };
}

module.exports = { createFritzSecurity };
