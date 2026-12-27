/** Mobilfunk und Verbindungswege: Anzeige-Helfer. Werte des Modems werden so gezeigt, wie Windows sie meldet – nichts wird dazuerfunden. */
import type { PathResult } from '../../store/net';
import type { Level } from './securityCheck';

export interface Nic { name: string; address: string }
export const isMobileName = (n: string) => /cellular|mobilfunk|mobile|wwan|\blte\b|\b5g\b|broadband/i.test(n);

/** Art einer eigenen Adresse. 100.64.0.0/10 ist laut RFC 6598 der Bereich für Provider-NAT (CGNAT). */
export function addressClass(ip: string): { kind: 'cgnat' | 'privat' | 'link' | 'oeffentlich'; text: string } {
  const [a, b] = ip.split('.').map(Number);
  if (a === 100 && b >= 64 && b <= 127) return { kind: 'cgnat', text: 'Adresse aus dem Bereich für Provider-NAT (CGNAT). Von außen kommt man darüber nicht direkt an dieses Gerät heran.' };
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return { kind: 'privat', text: 'Private Adresse: hinter einem Router oder dem NAT des Anbieters. Von außen ist dieses Gerät nicht direkt erreichbar.' };
  if (a === 169 && b === 254) return { kind: 'link', text: 'Notadresse – die Verbindung hat keine richtige Adresse bekommen.' };
  return { kind: 'oeffentlich', text: 'Öffentliche Adresse. Ob Verbindungen von außen ankommen, entscheidet auch die Firewall des Anbieters – das kann dieses Programm nicht sehen.' };
}

/** Zeilen „Name : Wert“ der Windows-Ausgabe (für die Anzeige). */
export function kvLines(text: string): { key: string; value: string }[] {
  return text.split(/\r?\n/).map((l) => /^\s*([^:]{2,60}?)\s*:\s*(.+?)\s*$/.exec(l)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ key: m[1], value: m[2] }));
}
/** Nur, wenn in der Signal-Ausgabe eine Prozentzahl steht. */
export const signalPct = (text: string): number | null => { const m = /(\d{1,3})\s*%/.exec(text); return m && Number(m[1]) <= 100 ? Number(m[1]) : null; };

export const nicName = (nics: Nic[], address: string) => nics.find((n) => n.address === address)?.name ?? address;

export function summarizePath(r: PathResult): { level: Level; title: string; text: string } {
  const used = r.usedAddresses.map((a) => `${nicName(r.nics, a)} (${a})`).join(', ') || 'unbekannt';
  const where = `Der Test lief über: ${used}.`;
  if (r.ok === 0) return { level: 'achtung', title: `${r.host}:${r.port} nicht erreichbar`, text: `Keine Verbindung (${r.error}). ${where}${r.via !== 'auto' ? ' Bei einer festgelegten Absenderadresse entscheidet Windows trotzdem nach seiner Routingtabelle über den Weg – das Scheitern beweist nicht, dass diese Verbindung kein Internet hat.' : ''}` };
  const t = `${r.ok} von ${r.tries} Verbindungen kamen zustande (${r.lossPct} % ohne Antwort), im Mittel ${r.avgMs} ms (schnellste ${r.minMs}, langsamste ${r.maxMs}). ${where} Gemessen wird der Verbindungsaufbau, das ist kein echter Ping.`;
  return { level: r.lossPct > 0 ? 'achtung' : 'ok', title: `${r.host}:${r.port} erreichbar`, text: t };
}
