// @vitest-environment node
// Electron-Brücke: FRITZ!Box-Zugang nur im Hausnetz, Eingaben werden geprüft.
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Net = {
  isPrivateIp: (ip: string) => boolean;
  createNet: (o: { file: string; fetchFn: (u: string, o?: unknown) => Promise<Response> }) => {
    fritzSave: (v: unknown) => unknown; fritzAction: (a: string) => Promise<unknown>; fritzInfo: () => Promise<unknown>;
  };
};
const net = createRequire(import.meta.url)('../../electron/net-core.cjs') as Net;
const file = () => join(mkdtempSync(join(tmpdir(), 'wp-sec-')), 'net.json');

describe('FRITZ!Box nur im Hausnetz', () => {
  it('Adressen mit unmöglichen Zahlen sind keine Hausnetz-Adressen', () => {
    expect(net.isPrivateIp('192.168.178.1')).toBe(true);
    expect(net.isPrivateIp('192.168.178.300')).toBe(false);
    expect(net.isPrivateIp('10.0.0.256')).toBe(false);
    expect(net.isPrivateIp('172.16.0.1')).toBe(true);
  });

  it('ungültiger Anschluss wird abgelehnt', () => {
    const svc = net.createNet({ file: file(), fetchFn: async () => new Response('') });
    expect(() => svc.fritzSave({ enabled: true, host: '192.168.178.1', port: 70000, user: 'u', password: 'p' })).toThrow(/Anschluss|Port/);
    expect(() => svc.fritzSave({ enabled: true, host: '192.168.178.1', port: 1.5, user: 'u', password: 'p' })).toThrow(/Anschluss|Port/);
    expect(svc.fritzSave({ enabled: true, host: '192.168.178.1', port: 49000, user: 'u', password: 'p' })).toMatchObject({ port: 49000 });
  });

  it('Kennwort geht nie an eine gespeicherte Adresse außerhalb des Hausnetzes', async () => {
    const f = file();
    writeFileSync(f, JSON.stringify({ fritz: { enabled: true, host: '203.0.113.5', port: 49000, user: 'admin', passEnc: `p:${Buffer.from('geheim').toString('base64')}` } }));
    const calls: string[] = [];
    const svc = net.createNet({ file: f, fetchFn: async (u) => { calls.push(u); return new Response(''); } });
    await expect(svc.fritzAction('reboot')).rejects.toThrow(/Hausnetz/);
    await expect(svc.fritzInfo()).rejects.toThrow(/Hausnetz/);
    expect(calls).toEqual([]);
  });
});
