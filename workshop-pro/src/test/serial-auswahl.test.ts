import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import { openError } from '../print/serialSend';

type Port = { portId: string; portName?: string; displayName?: string; vendorId?: string };
interface Picker { ports: () => { id: string; name: string }[]; setWant: (id: string) => boolean; select: (l: Port[], cb: (id: string) => void) => void; added: (p: Port) => void; cancelled: () => void }
const { createSerialPicker } = createRequire(import.meta.url)('../../electron/serial-pick.cjs') as { createSerialPicker: (o?: Record<string, unknown>) => Picker };

const bt: Port = { portId: 'p7', displayName: 'Standardmäßige serielle Verbindung über Bluetooth', portName: '94:DD:F8:A2:A4:CC' };
const obd: Port = { portId: 'p2', displayName: 'USB-SERIAL CH340', portName: 'COM3', vendorId: '1a86' };

describe('Anschlusswahl im Windows-Programm (select-serial-port)', () => {
  it('erst auflisten, dann genau den gewählten Anschluss nehmen', () => {
    const s = createSerialPicker(), cb = vi.fn();
    s.setWant('?'); s.select([obd, bt], cb);
    expect(cb).toHaveBeenLastCalledWith('');
    const hit = s.ports().find((p) => p.name.includes('94:DD:F8:A2:A4:CC'))!;
    s.setWant(hit.id); s.select([obd, bt], cb);
    expect(cb).toHaveBeenLastCalledWith('p7');
  });
  it('Kennung geändert: Treffer über den Namen', () => {
    const s = createSerialPicker(), cb = vi.fn();
    s.setWant('?'); s.select([bt], cb);
    s.setWant('p7'); s.select([{ ...bt, portId: 'p9' }], cb);
    expect(cb).toHaveBeenLastCalledWith('p9');
  });
  it('Bluetooth-Anschluss kommt erst später: wartet darauf; nie ein fremder Anschluss', () => {
    let fire: () => void = () => undefined;
    const s = createSerialPicker({ setTimer: (f: () => void) => { fire = f; return 1; }, clearTimer: () => undefined }), cb = vi.fn();
    s.setWant('?'); s.select([obd, bt], () => undefined);
    s.setWant('p7'); s.select([obd], cb);
    expect(cb).not.toHaveBeenCalled();
    s.added(bt);
    expect(cb).toHaveBeenCalledWith('p7');
    const cb2 = vi.fn();
    s.select([obd], cb2); fire();
    expect(cb2).toHaveBeenCalledWith('');
  });
  it('automatisch (OBD): einziger oder bekannter USB-Seriell-Wandler wie bisher', () => {
    const s = createSerialPicker(), cb = vi.fn();
    s.setWant(''); s.select([bt, obd], cb);
    expect(cb).toHaveBeenLastCalledWith('p2');
  });
  it('verständliche Meldung statt „No port selected by the user“', () => {
    expect(openError(new Error("Failed to execute 'requestPort' on 'Serial': No port selected by the user."))).toContain('nicht bereitgestellt');
  });
});
