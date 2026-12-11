import { cleanup, render } from '@testing-library/react';
import { HOLZ_ASSIST_CALCS } from '../calc/holzAssist';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultValues } from '../core/calcdef';
import { allCalcs } from '../modules/searchIndex';
import { CalcArt, hasCalcArt } from '../ui/CalcArt';
import { hasCalcDiagram } from '../ui/Diagrams';

afterEach(cleanup);

describe('Rechnerskizzen', () => {
  it('jeder Rechner hat eine Skizze', () => {
    // Lochreihe, Scharniere, Fingerzinken (calc/holzAssist) laufen nur für Suche und Assistent als Rechner;
    // angezeigt werden sie auf Möbelbau bzw. Holzverbindungen mit deren eigener Zeichnung, nie im allgemeinen Rechnerformular.
    const ownPage = new Set(HOLZ_ASSIST_CALCS.map((c) => c.def.id));
    const none = allCalcs().filter((c) => !ownPage.has(c.def.id) && !hasCalcDiagram(c.def.id) && !hasCalcArt(c.def)).map((c) => `${c.module}: ${c.def.id} (${c.def.group})`);
    expect(none).toEqual([]);
  });
  it('alle Skizzen zeichnen ohne Fehler und ohne ungültige Zahlen – mit Standardwerten und mit leeren Eingaben', () => {
    for (const c of allCalcs().filter((x) => hasCalcArt(x.def))) {
      for (const values of [defaultValues(c.def), Object.fromEntries(c.def.inputs.map((i) => [i.key, NaN]))]) {
        const { container, unmount } = render(<CalcArt def={c.def} values={values} />);
        const svg = container.querySelector('svg')!;
        expect(svg, c.def.id).toBeTruthy();
        expect(svg.innerHTML, c.def.id).not.toMatch(/NaN|undefined|Infinity/);
        unmount();
      }
    }
  });
  it('Werte aus den Eingaben stehen in der Skizze', () => {
    const def = allCalcs().find((c) => c.def.id === 'rundrohr')!.def;
    const { container } = render(<CalcArt def={def} values={{ ...defaultValues(def), da: 48.3, t: 3.2, l: 6000, n: 4 }} />);
    const text = container.textContent ?? '';
    expect(text).toContain('Ø 48,3 mm');
    expect(text).toContain('t 3,2 mm');
    expect(text).toContain('6000 mm');
    expect(text).toContain('4 ×');
  });
});
