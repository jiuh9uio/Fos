/** Gäste-WLAN: Zugangsdaten als QR-Code im üblichen WIFI:-Format (aus dem Schützenhaus-PMS übernommen). */
export interface WifiSettings { ssid: string; password: string; open: boolean; note: string }
export const WIFI_DEFAULT: WifiSettings = { ssid: '', password: '', open: false, note: '' };
// Sonderzeichen im WIFI:-Format: \ ; , : " – der Rückstrich selbst muss ebenfalls maskiert werden
const wifiEscape = (v: string) => v.replace(/([\\;,:"])/g, '\\$1');
/** Inhalt des WLAN-QR-Codes, wie ihn Handy-Kameras verstehen. */
export const wifiQrText = (w: WifiSettings) => `WIFI:T:${w.open ? 'nopass' : 'WPA'};S:${wifiEscape(w.ssid)};${w.open ? '' : `P:${wifiEscape(w.password)};`};`;
/** Fehlermeldung oder null, wenn die Angaben für einen Aushang taugen. */
export function wifiProblem(w: WifiSettings): string | null {
  if (!w.ssid.trim()) return 'Bitte den WLAN-Namen eintragen.';
  // Grenze ist 32 Byte (UTF-8): Umlaute und Sonderzeichen belegen mehr als ein Byte
  if (new TextEncoder().encode(w.ssid).length > 32) return 'Der WLAN-Name hat höchstens 32 Byte (Umlaute zählen doppelt).';
  if (!w.open && w.password.length < 8) return 'WLAN-Passwörter haben mindestens 8 Zeichen.';
  if (!w.open && w.password.length > 63) return 'Höchstens 63 Zeichen beim Passwort.';
  return null;
}
/** Dauer eines Ausfalls lesbar. */
export const outageDuration = (a: string, b: string) => {
  const min = Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000));
  return min < 60 ? `${min} Min.` : `${Math.floor(min / 60)} Std. ${min % 60} Min.`;
};
export const uptimeText = (sec: number) => { const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60); return d ? `${d} Tg. ${h} Std.` : h ? `${h} Std. ${m} Min.` : `${m} Min.`; };
export const mbit = (bps: number) => `${(bps / 1e6).toLocaleString('de-DE', { maximumFractionDigits: bps < 1e7 ? 1 : 0 })} Mbit/s`;
