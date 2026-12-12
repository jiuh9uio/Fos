/** Anzeige-Helfer für WLAN und Smart Home der FRITZ!Box (reine Formatierung, keine Bewertung). */
import type { FritzWlanNet, SmartDevice } from '../../store/net';

const de = (v: number, d: number) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Messwerte eines Smart-Home-Geräts als kurze Texte – nur, was die Box als gültig meldet. */
export function smartValues(d: SmartDevice): string[] {
  const out: string[] = [];
  if (d.powerW !== null) out.push(`${de(d.powerW, d.powerW < 10 ? 2 : 1)} W gerade`);
  if (d.energyKwh !== null) out.push(`${de(d.energyKwh, 2)} kWh bisher`);
  if (d.tempC !== null) out.push(`${de(d.tempC, 1)} °C`);
  return out;
}

/** Schaltzustand in Worten */
export function smartState(d: SmartDevice): { text: string; tone: 'ok' | 'off' | 'muted' } {
  if (!d.present) return { text: 'nicht verbunden', tone: 'muted' };
  if (!d.switchable) return { text: 'Messgerät / Sensor', tone: 'muted' };
  if (d.on === true) return { text: 'an', tone: 'ok' };
  if (d.on === false) return { text: 'aus', tone: 'off' };
  return { text: 'Zustand unbekannt', tone: 'muted' };
}

/** Art des WLAN-Netzes in Worten (Frequenz meldet die Box nicht eindeutig – deshalb nur Nummer und Kanal). */
export function wlanKind(n: FritzWlanNet): string {
  if (n.guest === true) return 'Gastnetz';
  const ch = n.channel ?? 0;
  const band = ch >= 1 && ch <= 14 ? '2,4 GHz' : ch >= 32 && ch <= 177 ? '5 GHz' : '';
  return band ? `Heimnetz ${band}` : 'Heimnetz';
}

/** Das Gastnetz – nur, wenn die Box es als solches kennzeichnet. */
export const guestNet = (nets: FritzWlanNet[]) => { const g = nets.filter((n) => n.guest === true); return g.length === 1 ? g[0] : null; };
