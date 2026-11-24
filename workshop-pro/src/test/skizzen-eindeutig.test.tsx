import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { GEOMETRY_CALCS } from '../calc/geometry';
import { MILL_CALCS, SAW_CALCS } from '../calc/machining';
import { defaultValues, type CalcDef } from '../core/calcdef';
import { TECH_SETS } from '../modules/TechnikPage';
import { BAU_TABS, METALL_TABS } from '../modules/TradePage';
import { CalcArt } from '../ui/CalcArt';
import { CalcDiagram, hasCalcDiagram } from '../ui/Diagrams';
import { Calc3D, hasCalc3D } from '../ui/Scenes3D';

afterEach(cleanup);

/** Bild eines Rechners ohne Beschriftung – so, wie es in der Auswahlkarte zu sehen ist. */
function picture(c: CalcDef): string {
  const { container } = render(hasCalc3D(c.id) ? <Calc3D thumb def={c} values={defaultValues(c)} /> : hasCalcDiagram(c.id) ? <CalcDiagram id={c.id} /> : <CalcArt def={c} values={defaultValues(c)} />);
  container.querySelectorAll('text').forEach((t) => t.remove());
  const s = container.innerHTML.replace(/aria-label="[^"]*"/g, '').replace(/data-art3d="[^"]*"/g, '').replace(/data-(box|poly)="[^"]*"/g, '');
  cleanup();
  return s;
}

describe('Skizzen unterscheiden sich', () => {
  const tabs: [string, CalcDef[]][] = [...BAU_TABS.map((t) => [`Bau/${t.label}`, t.calcs] as [string, CalcDef[]]), ...METALL_TABS.map((t) => [`Metall/${t.label}`, t.calcs] as [string, CalcDef[]]), ...Object.entries(TECH_SETS).map(([k, v]) => [`Haustechnik/${k}`, v] as [string, CalcDef[]]), ['Geometrie', GEOMETRY_CALCS], ['Fräsen', MILL_CALCS], ['Sägen', SAW_CALCS]];
  it.each(tabs)('%s: keine zwei Rechner einer Auswahl haben dasselbe Bild', (_name, calcs) => {
    const seen = new Map<string, string>();
    for (const c of calcs) {
      const pic = picture(c);
      expect(pic.length, c.id).toBeGreaterThan(50);
      expect(seen.get(pic), `${c.id} sieht aus wie ${seen.get(pic)}`).toBeUndefined();
      seen.set(pic, c.id);
    }
  });
});
