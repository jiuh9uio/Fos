/** Hausnetz: selbst vergebene Gerätenamen, eigene Regeln zur Einordnung und das Gäste-WLAN (lokal, im Backup enthalten). */
import { WIFI_DEFAULT, type WifiSettings } from '../calc/net/wifi';
import { isDeviceKind, type DeviceRule } from '../calc/net/devicekind';
import { createStore, useStore } from './storage';

export interface NetNames { names: Record<string, { name: string; kind: string; room?: string }>; rules: DeviceRule[]; wifi: WifiSettings }
export const netStore = createStore<NetNames>('wp.net', { names: {}, rules: [], wifi: WIFI_DEFAULT }, (raw) => {
  const r = (raw ?? {}) as Partial<NetNames>;
  return {
    names: r.names && typeof r.names === 'object' ? r.names : {},
    rules: Array.isArray(r.rules) ? r.rules.filter((x) => x && typeof x.contains === 'string' && isDeviceKind(x.kind)) : [],
    wifi: { ...WIFI_DEFAULT, ...(r.wifi ?? {}) },
  };
});
export const useNet = () => useStore(netStore);
export function nameDevice(mac: string, name: string, kind: string, room?: string) {
  netStore.set((s) => {
    const names = { ...s.names };
    if (name || kind || room) names[mac] = { name, kind, room }; else delete names[mac];
    return { ...s, names };
  });
}
export const setRules = (rules: DeviceRule[]) => netStore.set((s) => ({ ...s, rules }));
export const setWifi = (wifi: WifiSettings) => netStore.set((s) => ({ ...s, wifi }));

/* ---------- Brücke zum Windows-Programm ---------- */
export interface Res<T> { value?: T; error?: string }
export interface NetDevice { ip: string; mac: string; hostname: string; online: boolean; self: boolean; randomMac: boolean; gateway: boolean; /** Internetzugang an der FRITZ!Box gesperrt? null = nicht bekannt */ blocked?: boolean | null; box: { name: string; link: string; guest: boolean; speedMbit: number | null } | null }
export interface NetScan { scannedAt: string; networks: string[]; devices: NetDevice[]; note: string | null; boxNote: string | null; gateway: string | null; /** die FRITZ!Box kann einzelne Geräte sperren */ canBlock?: boolean }
export interface NetStatus { online: boolean; ms: number | null; checkedAt: string; addresses: string[]; error: string | null }
export interface NetOutage { id: string; startedAt: string; endedAt: string | null; uncertain: boolean }
export interface FritzSettings { enabled: boolean; host: string; port: number; user: string; hasPassword: boolean; auto: boolean; autoAfterMin: number }
export interface FritzInfo { model: string; version: string; uptimeSec: number | null; externalIp: string; connection: string }
export interface NetUsage { downBps: number; upBps: number; maxDownBps: number | null; maxUpBps: number | null; downSeries: number[]; upSeries: number[]; readAt: string }
export type BoxEventKind = 'stoerung' | 'neustart' | 'anmeldung' | 'info';
/** Eintrag aus dem Ereignisprotokoll der FRITZ!Box; `seenAt` = wann das Programm ihn zuerst gelesen hat (leer beim ersten Lesen). */
export interface BoxEvent { at: string | null; stamp: string; text: string; kind: BoxEventKind; seenAt?: string }
export interface BoxLog { events: BoxEvent[]; readAt: string | null; error?: string | null; added?: number }
export interface LineInfo { access: string; linkUp: boolean | null; dsl: boolean; downKbit: number | null; upKbit: number | null; maxDownKbit: number | null; maxUpKbit: number | null; snrDown: number | null; snrUp: number | null; attDown: number | null; attUp: number | null; crc: number | null; fec: number | null }
export interface LineSample { at: string; downKbit: number | null; upKbit: number | null; snrDown: number | null; snrUp: number | null; crc: number | null; fec: number | null }
export interface LineData { line: LineInfo; history: LineSample[]; readAt: string }
export interface NetAlert { offline: boolean; since: string | null; steps: string[]; events?: BoxEvent[] }
export interface NetApi {
  status: () => Promise<Res<NetStatus>>; outages: () => Promise<Res<{ monitoring: boolean; outages: NetOutage[] }>>; alert: () => Promise<Res<NetAlert>>;
  scan: () => Promise<Res<NetScan>>; fritzGet: () => Promise<Res<FritzSettings>>;
  fritzSave: (v: Omit<FritzSettings, 'hasPassword'> & { password: string }) => Promise<Res<FritzSettings>>;
  fritzInfo: () => Promise<Res<FritzInfo>>; fritzUsage: () => Promise<Res<NetUsage>>; fritzAction: (a: 'reconnect' | 'reboot') => Promise<Res<{ ok: boolean }>>;
  fritzBlock?: (ip: string, block: boolean) => Promise<Res<{ ip: string; blocked: boolean; access: string }>>;
  /** fresh = jetzt an der Box lesen; sonst gespeichertes Protokoll */
  fritzLog: (fresh?: boolean) => Promise<Res<BoxLog>>; fritzLine: () => Promise<Res<LineData>>;
  /** zuletzt gelesene Box-Angaben (bleiben gespeichert) */
  fritzLast?: () => Promise<Res<FritzLast | null>>;
  /** WLAN-Netze der Box; Gastnetz schalten und für den Aushang übernehmen */
  fritzWlan?: () => Promise<Res<{ nets: FritzWlanNet[] }>>; fritzGuest?: (on: boolean) => Promise<Res<{ nets: FritzWlanNet[] }>>;
  fritzGuestKey?: () => Promise<Res<{ ssid: string; password: string; open: boolean }>>;
  /** Smart Home: Steckdosen, Thermostate, Sensoren */
  fritzSmart?: () => Promise<Res<{ devices: SmartDevice[]; readAt: string }>>; fritzSwitch?: (ain: string, on: boolean) => Promise<Res<SmartDevice>>;
  fritzWake?: (mac: string) => Promise<Res<{ sent: boolean; mac: string }>>;
  fritzUpdate?: () => Promise<Res<{ available: boolean; version: string }>>;
  /** Sicherheits-Check (nur lesen), Portprüfung im eigenen Netz (nur nach Bestätigung), Webseiten-Check */
  fritzSecurity?: () => Promise<Res<import('../calc/net/securityCheck').BoxSecurityRaw>>;
  portCheck?: (confirmed: boolean) => Promise<Res<import('../calc/net/securityCheck').PortResult>>; portCancel?: () => Promise<Res<{ ok: boolean }>>;
  /** WLAN-Analyse (netsh), Ping/Traceroute/DNS, Trennungs-Test zwischen Netzen */
  wifiRaw?: () => Promise<Res<{ networks: string; interfaces: string; drivers: string; readAt: string }>>;
  diag?: (kind: 'ping' | 'trace' | 'dns' | 'ipconfig', target?: string) => Promise<Res<{ kind: string; target?: string; text?: string; ms?: number; addresses?: string[]; servers?: string[]; error?: string }>>;
  reachCheck?: (ips: string[], confirmed: boolean) => Promise<Res<{ checkedAt: string; ports: number[]; results: { ip: string; open: number[] }[] }>>;
  /** Mobilfunk, Verbindungstest über den gewählten Weg, Fernüberwachung (nur ausgehend) */
  mobileModem?: () => Promise<Res<{ interfacesText: string; items: { name: string; connection: string; signal: string; registerstate: string }[]; readAt: string }>>;
  mobileNics?: () => Promise<Res<{ name: string; address: string }[]>>;
  pathTest?: (o: { host: string; port: number; via: string; count?: number }) => Promise<Res<PathResult>>;
  watchGet?: () => Promise<Res<WatchView>>; watchAdd?: (t: { name: string; host: string; port: number }) => Promise<Res<WatchView>>; watchRemove?: (id: string) => Promise<Res<WatchView>>;
  siteCheck?: (host: string) => Promise<Res<import('../calc/net/securityCheck').SiteResult>>;
  /** Fernbedienung im Hausnetz für iPad/Handy */
  remoteGet?: () => Promise<Res<RemoteView>>; remoteSave?: (v: { enabled: boolean; port?: number; newToken?: boolean }) => Promise<Res<RemoteView>>;
}
/** WLAN-Netz der FRITZ!Box; guest = null, wenn die Box die Art nicht meldet */
export interface FritzWlanNet { index: number; ssid: string; enabled: boolean; status: string; channel: number | null; standard: string; guest: boolean | null; clients: number | null }
/** Smart-Home-Gerät der FRITZ!Box; null = Wert nicht vorhanden oder nicht gültig */
export interface SmartDevice { ain: string; name: string; product: string; maker: string; present: boolean; switchable: boolean; on: boolean | null; locked: boolean; auto: boolean; powerW: number | null; energyKwh: number | null; tempC: number | null }
export interface PathResult { host: string; port: number; via: string; target: string; tries: number; ok: number; lossPct: number; minMs: number | null; maxMs: number | null; avgMs: number | null; usedAddresses: string[]; nics: { name: string; address: string }[]; checkedAt: string; error: string }
export interface WatchTarget { id: string; name: string; host: string; port: number; up?: boolean | null; since?: string; lastCheck?: string }
export interface WatchView { targets: WatchTarget[]; log: { at: string; id: string; name: string; kind: 'up' | 'down'; afterSec?: number }[] }
export interface FritzLast { model: string; version: string; uptimeSec: number | null; connection: string; readAt: string }
export interface RemoteView { enabled: boolean; port: number; running: boolean; error: string; urls: string[] }
/** Auf dem iPad/Handy: Link zur Fernbedienung des Rechners – bleibt gespeichert, auch ohne Internet */
export const fritzLinkStore = createStore<{ url: string }>('wp.fritzFern', { url: '' }, (raw) => ({ url: typeof (raw as { url?: unknown })?.url === 'string' ? (raw as { url: string }).url : '' }));
export const netApi = (): NetApi | undefined => (window as unknown as { workshopDesktop?: { net?: NetApi } }).workshopDesktop?.net;

/** Ohne Windows-Programm (Tablet, Browser): grobe Prüfung, ob das Internet erreichbar ist. */
export async function browserOnline(): Promise<NetStatus> {
  const start = Date.now();
  if (!navigator.onLine) return { online: false, ms: null, checkedAt: new Date().toISOString(), addresses: [], error: 'Das Gerät meldet: keine Netzwerkverbindung.' };
  try {
    await fetch(`https://www.cloudflare.com/cdn-cgi/trace?${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return { online: true, ms: Date.now() - start, checkedAt: new Date().toISOString(), addresses: [], error: null };
  } catch {
    return { online: false, ms: null, checkedAt: new Date().toISOString(), addresses: [], error: 'Keine Antwort aus dem Internet innerhalb von 8 Sekunden.' };
  }
}

/** Hardware-Labor (Flipper Zero, nur lesen) – nur im Windows-Programm */
export interface FlipperDetect { flippers: { port: string; name: string; status: string }[]; ports: string[]; checkedAt: string }
export interface FlipperAnswer { kind: string; port: string; command: string; complete: boolean; text: string; at: string }
export interface HwApi {
  flipperDetect?: () => Promise<Res<FlipperDetect>>;
  flipperQuery?: (o: { kind: 'info' | 'power' | 'uptime' | 'date' | 'top' | 'free' | 'sd' | 'list'; port: string; dir?: string; other?: boolean }) => Promise<Res<FlipperAnswer>>;
}
export const hwApi = (): HwApi | undefined => (window as unknown as { workshopDesktop?: { hw?: HwApi } }).workshopDesktop?.hw;
