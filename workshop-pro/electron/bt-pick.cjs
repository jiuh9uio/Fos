// Bluetooth-Geräteauswahl für den Laser (reine Logik, ohne Electron – getestet).
// Wichtig: der Bosch GLM 50-27 C(G) sendet beim Suchen KEINEN Namen. Darum zeigt das Programm die Geräteliste selbst an,
// merkt sich den einmal gefundenen Laser und wählt ihn beim nächsten Mal automatisch.
const BOSCH_NAME = /(GLM|PLR|Bosch|AD ?50)/i;

/** Gerät automatisch wählen: zuerst der gemerkte Laser, sonst ein Gerät mit Bosch-Namen. Sonst null (Nutzer wählt). */
function autoPick(devices, preferred, excluded) {
  const skip = new Set(excluded || []);
  if (preferred && !skip.has(preferred) && devices.some((d) => d.deviceId === preferred)) return preferred;
  const b = devices.find((d) => !skip.has(d.deviceId) && BOSCH_NAME.test(d.deviceName || ''));
  return b ? b.deviceId : null;
}

/** Liste für die Anzeige: Bosch-Namen zuerst, dann neu aufgetauchte (z. B. Laser gerade eingeschaltet),
 *  dann Geräte ohne Namen (so meldet sich der GLM 50-27 C), zuletzt benannte fremde Geräte. */
function describeDevices(devices, seen, startedAt, now, freshAfterMs = 3000) {
  const out = devices.slice(0, 40).map((d) => {
    const first = seen.get(d.deviceId) ?? now;
    if (!seen.has(d.deviceId)) seen.set(d.deviceId, first);
    const name = String(d.deviceName || '');
    return { id: String(d.deviceId), name, bosch: BOSCH_NAME.test(name), fresh: first - startedAt >= freshAfterMs, first };
  });
  out.sort((a, b) => Number(b.bosch) - Number(a.bosch) || Number(b.fresh) - Number(a.fresh) || Number(!!a.name) - Number(!!b.name) || a.first - b.first);
  return out.map(({ first, ...rest }) => rest);
}

module.exports = { BOSCH_NAME, autoPick, describeDevices };
