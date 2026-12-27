'use strict';
/**
 * Weitere FRITZ!Box-Funktionen über TR-064 (nur im Windows-Programm).
 *
 * Verwendet werden ausschließlich Aktionen, die AVM in den TR-064-Dienstbeschreibungen der Box dokumentiert und die die Box
 * selbst in ihrer Beschreibung (tr64desc.xml) meldet – Diensttyp und Steueradresse kommen immer von der Box:
 *   WLANConfiguration:N    GetInfo, X_AVM-DE_GetWLANExtInfo (Kennung „guest“ für das Gastnetz), GetTotalAssociations,
 *                          SetEnable (nur am Gastnetz), GetSecurityKeys (nur am Gastnetz, für den Aushang)
 *   X_AVM-DE_Homeauto:1    GetGenericDeviceInfos (Liste), SetSwitch (nur ON/OFF, nie TOGGLE)
 *   Hosts:1                X_AVM-DE_WakeOnLANByMACAddress
 *   UserInterface:1        GetInfo (ob ein neues FRITZ!OS bereitsteht – das Update selbst startet das Programm nicht)
 * Einheiten laut AVM-Beschreibung x_homeauto: Leistung in 1/100 W, Energie in Wh, Temperatur in 1/10 °C.
 *
 * Bewusst NICHT: das Heim-WLAN abschalten (man sperrt sich und alle Geräte aus), WLAN-Kennwörter ändern, Updates einspielen,
 * Einstellungen, für die AVM keine Schnittstelle beschreibt (DNS-Filterlisten, Smart Check, Routinen, Überlastschaltung,
 * Einfacher Modus am FRITZ!Fon). Nur gegen eine nachgebaute Box getestet, nicht an einer echten FRITZ!Box.
 */
const MAC = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i;
const AIN = /^[0-9A-Za-z:\- ]{1,40}$/;
const num = (v) => { if (v === undefined || v === null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const OPEN_BEACON = /^(None|OWE|OWETrans)$/i;

function createFritzExtra({ call, config, services, Tr064Error, decodeXml }) {
  const find = async (c, re) => (await services(c)).filter((s) => re.test(s.service));
  const one = async (c, re, what) => {
    const s = (await find(c, re))[0];
    if (!s) throw new Tr064Error(`Diese FRITZ!Box bietet ${what} über die Schnittstelle nicht an.`);
    return s;
  };
  /** Fehler 606 = „Action Not Authorized“: dem Benutzer fehlt ein Recht. */
  const rights = (right) => (e) => {
    if (e instanceof Tr064Error && e.code === '606') throw new Tr064Error(`Der FRITZ!Box-Benutzer hat dafür kein Recht. In der Box unter System → FRITZ!Box-Benutzer beim Benutzer das Recht „${right}“ erlauben.`, e.status, e.code);
    throw e;
  };

  async function wlanList(c) {
    const svcs = (await find(c, /:WLANConfiguration:\d+$/)).map((s) => ({ ...s, index: Number(/(\d+)$/.exec(s.service)[1]) })).sort((a, b) => a.index - b.index);
    if (!svcs.length) throw new Tr064Error('Diese FRITZ!Box meldet kein WLAN über die Schnittstelle.');
    const out = [];
    for (const s of svcs) {
      const i = await call(c, s, 'GetInfo', {}, 8000).catch(rights('FRITZ!Box Einstellungen'));
      let type = null, clients = null;
      try { type = (await call(c, s, 'X_AVM-DE_GetWLANExtInfo', {}, 6000))['NewX_AVM-DE_APType'] || null; } catch { /* älteres FRITZ!OS */ }
      try { clients = num((await call(c, s, 'GetTotalAssociations', {}, 6000)).NewTotalAssociations); } catch { /* nicht gemeldet */ }
      out.push({ index: s.index, ssid: decodeXml(i.NewSSID || ''), enabled: i.NewEnable === '1', status: i.NewStatus || '', channel: num(i.NewChannel), standard: i.NewStandard || '', guest: type === null ? null : type === 'guest', clients, beacon: i.NewBeaconType || '', svc: s });
    }
    return out;
  }
  const wlanView = (list) => ({ nets: list.map(({ svc, beacon, ...w }) => w) });
  /** Das Gastnetz nur, wenn die Box es ausdrücklich als „guest“ kennzeichnet – nie nach Reihenfolge raten. */
  async function guestOf(c) {
    const list = await wlanList(c);
    const g = list.filter((w) => w.guest === true);
    if (g.length !== 1) throw new Tr064Error(g.length ? 'Die FRITZ!Box meldet mehrere Gastnetze – bitte in der Oberfläche der Box schalten.' : 'Die FRITZ!Box kennzeichnet kein Gast-WLAN über die Schnittstelle. Das Gast-WLAN lässt sich dann nur in der Oberfläche der Box unter WLAN → Gastzugang schalten.');
    return { list, g: g[0] };
  }

  function smartDevice(r) {
    const en = (k) => r[k] === 'ENABLED', valid = (k) => r[k] === 'VALID';
    const switchable = en('NewSwitchIsEnabled');
    const meter = en('NewMultimeterIsEnabled') && valid('NewMultimeterIsValid');
    const temp = en('NewTemperatureIsEnabled') && valid('NewTemperatureIsValid');
    const p = num(r.NewMultimeterPower), e = num(r.NewMultimeterEnergy), t = num(r.NewTemperatureCelsius);
    return {
      ain: String(r.NewAIN || '').trim(), name: decodeXml(r.NewDeviceName || ''), product: decodeXml(r.NewProductName || ''), maker: decodeXml(r.NewManufacturer || ''),
      present: r.NewPresent === 'CONNECTED',
      switchable, on: switchable && valid('NewSwitchIsValid') ? (r.NewSwitchState === 'ON' ? true : r.NewSwitchState === 'OFF' ? false : null) : null,
      locked: r.NewSwitchLock === '1', auto: r.NewSwitchMode === 'AUTO',
      powerW: meter && p !== null ? p / 100 : null, energyKwh: meter && e !== null ? e / 1000 : null, tempC: temp && t !== null ? t / 10 : null,
    };
  }
  async function smartList(c) {
    const s = await one(c, /:X_AVM-DE_Homeauto:1$/, 'Smart Home (Steckdosen, Heizkörperregler)');
    const list = [];
    for (let i = 0; i < 100; i++) {
      let r;
      try { r = await call(c, s, 'GetGenericDeviceInfos', { NewIndex: i }, 8000); }
      catch (e) {
        if (e instanceof Tr064Error && e.code === '713') break; // Index gibt es nicht mehr = Ende der Liste
        if (i === 0 || (e instanceof Tr064Error && e.code === '606')) rights('Smart Home')(e);
        break;
      }
      list.push(smartDevice(r));
    }
    return { s, list: list.filter((d) => d.ain) };
  }

  return {
    /** Für den Sicherheits-Check: WLAN-Netze mit Verschlüsselungsart, wie die Box sie meldet (ohne Kennwörter). */
    async wlanBeacons(c) { return (await wlanList(c)).map(({ svc, ...w }) => w); },
    async fritzWlan() { return wlanView(await wlanList(config())); },
    async fritzGuestWlan(enable) {
      const c = config(), { g } = await guestOf(c);
      await call(c, g.svc, 'SetEnable', { NewEnable: enable ? 1 : 0 }, 10_000).catch(rights('FRITZ!Box Einstellungen'));
      return wlanView(await wlanList(c));
    },
    /** Name und Kennwort des Gastnetzes – nur für den Aushang; das Heim-WLAN-Kennwort wird nie gelesen. */
    async fritzGuestKey() {
      const c = config(), { g } = await guestOf(c);
      const open = OPEN_BEACON.test(g.beacon);
      const k = open ? {} : await call(c, g.svc, 'GetSecurityKeys', {}, 8000).catch(rights('FRITZ!Box Einstellungen'));
      return { ssid: g.ssid, password: open ? '' : decodeXml(k.NewKeyPassphrase || ''), open };
    },
    async fritzSmart() { return { devices: (await smartList(config())).list, readAt: new Date().toISOString() }; },
    async fritzSwitch(ain, on) {
      ain = String(ain || '').trim();
      if (!AIN.test(ain)) throw new Error('Unbekanntes Gerät.');
      const c = config(), { s, list } = await smartList(c);
      const d = list.find((x) => x.ain === ain);
      if (!d) throw new Error('Dieses Gerät meldet die FRITZ!Box nicht (mehr).');
      if (!d.switchable) throw new Error(`„${d.name || ain}“ lässt sich nicht schalten.`);
      if (!d.present) throw new Error(`„${d.name || ain}“ ist gerade nicht mit der FRITZ!Box verbunden.`);
      await call(c, s, 'SetSwitch', { NewAIN: ain, NewSwitchState: on ? 'ON' : 'OFF' }, 10_000).catch(rights('Smart Home'));
      return (await smartList(c)).list.find((x) => x.ain === ain) || d;
    },
    /** Weckruf (Wake on LAN) über die Box. Ob das Gerät aufwacht, hängt vom Gerät ab – gemeldet wird nur „gesendet“. */
    async fritzWake(mac) {
      mac = String(mac || '').trim().toLowerCase().replace(/-/g, ':');
      if (!MAC.test(mac)) throw new Error('Das ist keine gültige Geräteadresse (MAC).');
      const c = config(), s = await one(c, /:Hosts:1$/, 'das Aufwecken von Geräten');
      await call(c, s, 'X_AVM-DE_WakeOnLANByMACAddress', { NewMACAddress: mac.toUpperCase() }, 8000).catch(rights('FRITZ!Box Einstellungen'));
      return { sent: true, mac };
    },
    async fritzUpdate() {
      const c = config(), s = await one(c, /:UserInterface:1$/, 'die Abfrage nach neuem FRITZ!OS');
      const r = await call(c, s, 'GetInfo', {}, 8000).catch(rights('FRITZ!Box Einstellungen'));
      return { available: r.NewUpgradeAvailable === '1', version: decodeXml(r['NewX_AVM-DE_Version'] || '') };
    },
  };
}

module.exports = { createFritzExtra };
