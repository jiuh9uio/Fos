import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';
import { GEOMETRY_CALCS } from '../calc/geometry';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';

afterEach(cleanup);

function Host() {
  const [state, setState] = useState<CollectionState>({ calcId: GEOMETRY_CALCS[0].id, values: {} });
  return <CalcCollection moduleId="geometrie" calcs={GEOMETRY_CALCS} state={state} patch={(p) => setState((s) => ({ ...s, ...p }))} />;
}

describe('Rechner als Konfigurator', () => {
  it('zeigt zuerst nur die Auswahl, danach Werte und Ergebnis, „Ändern“ führt zurück', () => {
    const { container, getByRole, getByText } = render(<MemoryRouter><Host /></MemoryRouter>);
    expect(getByText('Was willst du berechnen?')).toBeTruthy();
    expect(container.querySelectorAll('.pick')).toHaveLength(GEOMETRY_CALCS.length);
    expect(container.querySelector('.calc')).toBeNull();
    fireEvent.click(getByRole('button', { name: 'Trapez' }));
    expect(container.querySelector('.pick')).toBeNull();
    expect(getByText('Werte eintragen')).toBeTruthy();
    expect(getByText('Ergebnis')).toBeTruthy();
    expect(container.querySelector('.wizard-step.picked')!.textContent).toContain('Trapez');
    fireEvent.click(getByRole('button', { name: /Ändern/ }));
    expect(container.querySelectorAll('.pick')).toHaveLength(GEOMETRY_CALCS.length);
  });
});
