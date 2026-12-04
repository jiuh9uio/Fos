import { beforeEach, describe, expect, it } from 'vitest';
import { dedupeProfiles, emptyProfile, printerStore, saveProfile } from '../print/printers';
import { ptouchProfile } from '../modules/print/PtouchSetup';

beforeEach(() => { localStorage.clear(); printerStore.set(() => ({ profiles: [], defaults: {} })); });

describe('Drucker nicht doppelt anlegen', () => {
  it('denselben P-touch mehrmals einrichten ergibt einen Eintrag – auch bei anderem Weg oder Band', () => {
    const a = saveProfile(ptouchProfile({ model: 'PT-E560BT', way: 'usb', deviceName: 'Brother PT-E560BT', tape: 24 }));
    const b = saveProfile(ptouchProfile({ model: 'PT-E560BT', way: 'bt', deviceName: '', tape: 12 }));
    expect(printerStore.get().profiles).toHaveLength(1);
    expect(b.id).toBe(a.id);
  });
  it('gleicher Windows-Drucker: aktualisieren statt hinzufügen; anderer Drucker kommt dazu', () => {
    saveProfile(emptyProfile({ name: 'Büro', adapter: 'windows', deviceName: 'Brother QL-820NWB' }));
    saveProfile(emptyProfile({ name: 'Büro neu', adapter: 'windows', deviceName: 'brother ql-820nwb' }));
    saveProfile(emptyProfile({ name: 'Lager', adapter: 'windows', deviceName: 'Zebra ZD421' }));
    expect(printerStore.get().profiles.map((p) => p.name)).toEqual(['Büro neu', 'Lager']);
  });
  it('vorhandene Doppelte werden beim Laden zusammengelegt, der Standarddrucker bleibt', () => {
    const p1 = { ...emptyProfile({ name: 'A', adapter: 'windows', deviceName: 'X' }), id: 'p1' };
    const p2 = { ...emptyProfile({ name: 'B', adapter: 'windows', deviceName: 'X' }), id: 'p2' };
    const p3 = { ...emptyProfile({ name: 'C', adapter: 'windows', deviceName: 'Y' }), id: 'p3' };
    const out = dedupeProfiles({ profiles: [p1, p2, p3], defaults: { etikett: 'p1' } } as never);
    expect(out.profiles.map((p) => p.id)).toEqual(['p1', 'p3']);
    expect(Object.values(out.defaults)).toEqual(['p1']);
  });
});
