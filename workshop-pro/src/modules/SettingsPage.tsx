import { useEffect, useState } from 'react';
import { applyTheme, updateSettings, useSettings, type Theme } from '../store/settings';
import type { LengthUnit } from '../core/units';
import { Card, Notice, PageHeader, SelectField } from '../ui/components';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Installation auf dem Home-Bildschirm: Android/Chrome per Knopf, iPhone/iPad über das Teilen-Menü. */
function InstallCard() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const desktopApp = location.protocol === 'app:';
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  if (desktopApp) return null;
  return (
    <Card title="Auf Handy oder Tablet installieren">
      {standalone ? (
        <Notice kind="ok">Die App läuft bereits als installierte App vom Home-Bildschirm.</Notice>
      ) : (
        <>
          {prompt && <p><button className="btn primary" onClick={async () => { await prompt.prompt(); setPrompt(null); }}>App installieren</button></p>}
          <ul>
            <li><strong>iPhone / iPad (Safari):</strong> Teilen-Symbol antippen → „Zum Home-Bildschirm“ → „Hinzufügen“.</li>
            <li><strong>Android (Chrome):</strong> Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.</li>
          </ul>
          <p className="muted small">Danach startet Workshop Pro wie eine App im Vollbild und funktioniert ohne Internet. Auf dem iPhone muss dafür Safari verwendet werden. Die Daten bleiben auf dem jeweiligen Gerät; zum Übertragen den Projektexport nutzen.</p>
        </>
      )}
    </Card>
  );
}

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
      <InstallCard />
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
