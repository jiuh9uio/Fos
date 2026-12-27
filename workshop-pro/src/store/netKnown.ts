import { createStore } from './storage';
import type { AuthKind, MineMap } from '../calc/net/wifiScan';

/** Was du als „meins“ bestätigt hast: WLAN-Netze mit ihren Zugangspunkten und Geräte im Netz. Bleibt auf diesem Rechner; gehört nicht in Update-Pakete. */
export interface KnownState { mine: MineMap; devices: Record<string, { name: string; first: string }> }
const AUTHS: AuthKind[] = ['offen', 'wep', 'wpa1', 'wpa2', 'wpa3', 'owe', 'unbekannt'];
export const netKnown = createStore<KnownState>('wp.netKnown', { mine: {}, devices: {} }, (raw) => {
  const r = (raw ?? {}) as Partial<KnownState>;
  const mine: MineMap = {};
  for (const [k, v] of Object.entries(r.mine && typeof r.mine === 'object' ? r.mine : {})) {
    const x = v as { bssids?: unknown; auth?: unknown };
    mine[k] = { bssids: Array.isArray(x.bssids) ? x.bssids.filter((b): b is string => typeof b === 'string') : [], auth: AUTHS.includes(x.auth as AuthKind) ? (x.auth as AuthKind) : 'unbekannt' };
  }
  const devices: KnownState['devices'] = {};
  for (const [k, v] of Object.entries(r.devices && typeof r.devices === 'object' ? r.devices : {})) {
    const x = v as { name?: unknown; first?: unknown };
    if (/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(k)) devices[k] = { name: typeof x.name === 'string' ? x.name : '', first: typeof x.first === 'string' ? x.first : '' };
  }
  return { mine, devices };
});
/** Ausdrücklich bestätigt: Das gemeldete Verfahren gilt ab jetzt als „so soll es sein“. */
export const rememberMine = (ssid: string, bssids: string[], auth: AuthKind) => {
  const s = netKnown.get(), old = s.mine[ssid];
  netKnown.set({ ...s, mine: { ...s.mine, [ssid]: { bssids: [...new Set([...(old?.bssids ?? []), ...bssids])], auth } } });
};
export const forgetMine = (ssid: string) => { const s = netKnown.get(), m = { ...s.mine }; delete m[ssid]; netKnown.set({ ...s, mine: m }); };
export const rememberDevices = (list: { mac: string; name: string }[], at: string) => {
  const s = netKnown.get(), d = { ...s.devices };
  for (const x of list) if (!d[x.mac]) d[x.mac] = { name: x.name, first: at };
  netKnown.set({ ...s, devices: d });
};
