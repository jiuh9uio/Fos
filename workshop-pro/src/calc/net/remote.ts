/**
 * Link zur FRITZ!Box-Fernbedienung des Rechners (iPad/Handy im selben Hausnetz).
 * Nur Adressen im Hausnetz werden angenommen – der Link enthält den Zugangscode und soll nie ins Internet zeigen.
 */
const privateV4 = (h: string) => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!m || m.slice(1).some((x) => Number(x) > 255)) return false;
  const a = Number(m[1]), b = Number(m[2]);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
};
/** Liefert den bereinigten Link oder null, wenn er nicht wie ein Fernbedienungs-Link im Hausnetz aussieht. */
export function parseRemoteLink(text: string): string | null {
  let u: URL;
  try { u = new URL(text.trim()); } catch { return null; }
  if (u.protocol !== 'http:' || !privateV4(u.hostname) || u.username || u.password) return null;
  const port = Number(u.port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
  const m = /^\/f\/([0-9a-f]{32})\/?$/.exec(u.pathname);
  return m ? `http://${u.hostname}:${port}/f/${m[1]}` : null;
}
/** Adresse ohne Zugangscode (zum Anzeigen) */
export const remoteHost = (link: string) => { try { const u = new URL(link); return `${u.hostname}:${u.port}`; } catch { return ''; } };
