import { describe, expect, it } from 'vitest';
import { FIELD_NAMES, fromFriendly, toFriendly } from './fieldNames';
import { SOURCE_FIELDS } from './sources';

describe('Datenfelder mit lesbaren Namen', () => {
  it('jedes Feld hat einen eigenen Namen', () => {
    for (const fs of Object.values(SOURCE_FIELDS)) for (const f of fs) expect(FIELD_NAMES[f]).toBeTruthy();
    const names = Object.values(FIELD_NAMES).map((n) => n.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  it('hin und zurück ohne Verlust', () => {
    for (const s of ['SN {{seriennummer}}', '{{hersteller}} {{modell}}', 'Nr. {{nr:4}} am {{datum}}', 'Fach [3] bleibt', 'Text ohne Feld']) expect(fromFriendly(toFriendly(s))).toBe(s);
    expect(toFriendly('SN {{seriennummer}}')).toBe('SN [Seriennummer]');
    expect(fromFriendly('[name] · [Lagerplatz]')).toBe('{{name}} · {{lagerplatz}}');
  });
});
