'use strict';
/**
 * Auswahl des COM-/Bluetooth-Anschlusses für navigator.serial.requestPort() im Windows-Programm (Electron 'select-serial-port').
 * Bluetooth-Anschlüsse meldet Windows teils erst nach einem Moment; fehlt der gewünschte Anschluss, wird auf
 * 'serial-port-added' gewartet (höchstens waitMs). Gesucht wird über die Kennung, sonst über den Namen aus der letzten Liste.
 * Ein gezielt gewünschter Anschluss wird nie durch einen anderen ersetzt (sonst gingen Druckdaten an ein fremdes Gerät).
 */
const USB_SERIAL = new Set(['1027', '0403', '6790', '1a86', '4292', '10c4', '1659', '067b']);
const portLabel = (p) => String(p.displayName || p.portName || 'Anschluss') + (p.portName && p.displayName ? ` (${p.portName})` : '');

function createSerialPicker({ waitMs = 6000, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let ports = [], want = '', pending = null;
  const finish = (id) => { if (!pending) return; const { callback, timer } = pending; pending = null; clearTimer(timer); callback(id); };
  return {
    ports: () => ports,
    setWant: (id) => { want = String(id || ''); return true; },
    /** Electron 'select-serial-port' */
    select(portList, callback) {
      finish('');
      const wantName = (ports.find((x) => x.id === want) || {}).name || '';
      ports = portList.map((p) => ({ id: String(p.portId), name: portLabel(p) }));
      if (want === '?') { callback(''); return; } // nur auflisten – die App zeigt die Auswahl
      const match = (p) => p.portId === want || (!!wantName && portLabel(p) === wantName);
      const pick = portList.find(match) || (!want && (portList.length === 1 ? portList[0] : portList.find((p) => USB_SERIAL.has(String(p.vendorId || '').toLowerCase()))));
      if (pick) { callback(pick.portId); return; }
      if (!want) { callback(''); return; }
      pending = { callback, match, timer: setTimer(() => finish(''), waitMs) };
    },
    /** Electron 'serial-port-added' */
    added(port) {
      if (!ports.some((x) => x.id === String(port.portId))) ports.push({ id: String(port.portId), name: portLabel(port) });
      if (pending && pending.match(port)) finish(port.portId);
    },
    /** Electron 'serial-selection-cancelled' */
    cancelled: () => finish(''),
  };
}
module.exports = { createSerialPicker, portLabel };
