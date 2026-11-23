import { applyTheme, updateSettings, useSettings, type Theme } from '../store/settings';
import type { LengthUnit } from '../core/units';
import { Card, Notice, PageHeader, SelectField } from '../ui/components';

export default function SettingsPage() {
  const s = useSettings();
  return (
    <>
      <PageHeader title="Einstellungen" />
      <Card title="Darstellung">
        <div className="form-grid">
          <SelectField<Theme> label="Farbschema" value={s.theme} onChange={(theme) => { updateSettings({ theme }); applyTheme(theme); }} options={[{ value: 'system', label: 'Wie System' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
          <SelectField<LengthUnit> label="Längeneinheit für Ein- und Ausgabe" value={s.lengthUnit} onChange={(lengthUnit) => updateSettings({ lengthUnit })} options={[{ value: 'mm', label: 'Millimeter (mm)' }, { value: 'cm', label: 'Zentimeter (cm)' }, { value: 'm', label: 'Meter (m)' }, { value: 'in', label: 'Zoll (in)' }]} help="Intern wird immer in mm gerechnet; gespeicherte Werte bleiben unverändert." />
        </div>
        <label className="check"><input type="checkbox" checked={s.showSteps} onChange={(e) => updateSettings({ showSteps: e.target.checked })} /> Formeln und Rechenweg standardmäßig aufklappen</label>
        <p className="muted small">Gewinde-, Schnittgeschwindigkeits- und Drehzahlangaben bleiben unabhängig von dieser Einstellung metrisch. Zeichnungsbeschriftungen der Zuschnittpläne sind immer in mm.</p>
      </Card>
      <Card title="Daten und Offline-Betrieb">
        <Notice>Alle Projekte, Entwürfe und das Reststücklager werden ausschließlich lokal im Browser dieses Geräts gespeichert (localStorage). Für Sicherungen und Gerätewechsel den Projektexport in der Projektverwaltung verwenden.</Notice>
        <p className="muted small">Nach dem ersten Laden funktioniert die App ohne Internetverbindung (Progressive Web App) und kann über das Browsermenü auf dem Startbildschirm installiert werden.</p>
        <button
          className="btn danger"
          onClick={() => {
            if (!confirm('Wirklich ALLE lokalen Daten (Projekte, Entwürfe, Reststücklager, Einstellungen) löschen?')) return;
            Object.keys(localStorage).filter((k) => k.startsWith('wp.')).forEach((k) => localStorage.removeItem(k));
            location.reload();
          }}
        >
          Alle lokalen Daten löschen
        </button>
      </Card>
      <Card title="Über">
        <p className="muted small">Workshop Pro {__APP_VERSION__}. Rechenergebnisse ersetzen nicht die fachliche Prüfung. Richtwerte sind gekennzeichnet; Herstellerangaben, Maschinen- und Werkzeuggrenzen sowie gültige Normen haben Vorrang.</p>
      </Card>
    </>
  );
}
