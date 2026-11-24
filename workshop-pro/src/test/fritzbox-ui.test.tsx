import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BoxTab } from '../modules/InternetPage';
import { NetAlertBanner } from '../ui/NetAlert';
import type { BoxEvent, LineData } from '../store/net';

const w = window as unknown as { workshopDesktop?: unknown };
afterEach(() => { cleanup(); delete w.workshopDesktop; localStorage.clear(); });
const events: BoxEvent[] = [
  { at: '2026-11-24T10:05:00Z', stamp: '24.11.26 11:05:00', text: 'Internetverbindung wurde getrennt.', kind: 'stoerung', seenAt: new Date().toISOString() },
  { at: '2026-11-24T08:00:00Z', stamp: '24.11.26 09:00:00', text: 'Internetverbindung wurde erfolgreich hergestellt.', kind: 'info' },
];
const line: LineData = { readAt: '2026-11-24T10:00:00Z', line: { access: 'DSL', linkUp: true, dsl: true, downKbit: 116800, upKbit: 40000, maxDownKbit: 132000, maxUpKbit: 42000, snrDown: 8.5, snrUp: 11, attDown: 14, attUp: 12, crc: 12, fec: 3400 }, history: [] };
const api = { fritzLog: async () => ({ value: { events, readAt: '2026-11-24T10:06:00Z' } }), fritzLine: async () => ({ value: line }), alert: async () => ({ value: { offline: false, since: null, steps: [], events: [events[0]] } }) };

describe('FRITZ!Box-Meldungen in der Oberfläche', () => {
  it('zeigt wichtige Meldungen, auf Wunsch alle, und die Leitungswerte', async () => {
    w.workshopDesktop = { net: api };
    const { container, getByRole, findByText } = render(<MemoryRouter><BoxTab /></MemoryRouter>);
    await findByText('116,8 Mbit/s');
    expect(container.querySelectorAll('[data-kind]')).toHaveLength(1);
    fireEvent.click(getByRole('button', { name: 'Alle Einträge' }));
    expect(container.querySelectorAll('[data-kind]')).toHaveLength(2);
    expect(container.textContent).toContain('8,5 dB / 11 dB');
  });

  it('Warnband bei neuer Störung, lässt sich bis zur nächsten Meldung ausblenden', async () => {
    w.workshopDesktop = { net: api };
    const { container, getByLabelText } = render(<MemoryRouter><NetAlertBanner /></MemoryRouter>);
    await waitFor(() => expect(container.querySelector('[data-box-alert]')).not.toBeNull());
    expect(container.textContent).toContain('Internetverbindung wurde getrennt.');
    fireEvent.click(getByLabelText('Hinweis ausblenden'));
    expect(container.querySelector('[data-box-alert]')).toBeNull();
  });
});
