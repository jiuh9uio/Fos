import { today } from '../calc/maintenance';
import { useEffect, useState } from 'react';
import { applyTheme, updateSettings, useSettings, type Theme } from '../store/settings';
import type { LengthUnit } from '../core/units';
import { useRef } from 'react';
import { createBackup, restoreBackup } from '../store/backup';
import { Card, Field, Notice, PageHeader, SelectField } from '../ui/components';
import { UpdateCard } from '../ui/DesktopUpdate';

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
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <>
      <PageHeader title="Einstellungen" />
      <Card title="Darstellung">
        <div className="form-grid">
          <SelectField<Theme> label="Farbschema" value={s.theme} onChange={(theme) => { updateSettings({ theme }); applyTheme(theme); }} options={[{ value: 'system', label: 'Wie System' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
          <SelectField<LengthUnit> label="Längeneinheit für Ein- und Ausgabe" value={s.lengthUnit} onChange={(lengthUnit) => updateSettings({ lengthUnit })} options={[{ value: 'mm', label: 'Millimeter (mm)' }, { value: 'cm', label: 'Zentimeter (cm)' }, { value: 'm', label: 'Meter (m)' }, { value: 'in', label: 'Zoll (in)' }]} help="Intern wird immer in mm gerechnet; gespeicherte Werte bleiben unverändert." />
        </div>
        <label className="check"><input type="checkbox" checked={s.showSteps} onChange={(e) => updateSettings({ showSteps: e.target.checked })} /> Formeln und Rechenweg standardmäßig aufklappen</label>
        <label className="check"><input type="checkbox" checked={s.effects} onChange={(e) => updateSettings({ effects: e.target.checked })} /> Erfolgsmeldungen, Konfetti und Vibration</label>
        <label className="check"><input type="checkbox" checked={s.sounds} onChange={(e) => updateSettings({ sounds: e.target.checked })} /> Leise Töne beim Abhaken und Fertigwerden</label>
        <p className="muted small">Gewinde-, Schnittgeschwindigkeits- und Drehzahlangaben bleiben unabhängig von dieser Einstellung metrisch. Zeichnungsbeschriftungen der Zuschnittpläne sind immer in mm.</p>
      </Card>
      <Card title="Firmenangaben für Angebote">
        <div className="form-grid">
          <Field label="Firmenname"><input type="text" value={s.company.name} onChange={(e) => updateSettings({ company: { ...s.company, name: e.target.value } })} /></Field>
          <Field label="Steuernummer / USt-IdNr."><input type="text" value={s.company.taxId} onChange={(e) => updateSettings({ company: { ...s.company, taxId: e.target.value } })} /></Field>
        </div>
        <Field label="Anschrift"><textarea rows={2} value={s.company.address} onChange={(e) => updateSettings({ company: { ...s.company, address: e.target.value } })} /></Field>
        <Field label="Kontakt (Telefon, E-Mail)"><textarea rows={2} value={s.company.contact} onChange={(e) => updateSettings({ company: { ...s.company, contact: e.target.value } })} /></Field>
        <Field label="Fußzeile (Bankverbindung, Hinweise)" help="Erscheint unter jedem Angebot. Rechtliche Hinweise wie die Kleinunternehmerregelung trägst du hier selbst ein."><textarea rows={2} value={s.company.footer} onChange={(e) => updateSettings({ company: { ...s.company, footer: e.target.value } })} /></Field>
      </Card>
      <UpdateCard />
      <InstallCard />
      <Card title="Daten und Offline-Betrieb">
        <Notice>Alle Projekte, Entwürfe und das Reststücklager werden ausschließlich lokal im Browser dieses Geräts gespeichert (localStorage). Für Sicherungen und Gerätewechsel den Projektexport in der Projektverwaltung verwenden.</Notice>
        <div className="row-actions">
          <button className="btn primary" onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(__APP_VERSION__))], { type: 'application/json' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `workshop-pro-sicherung-${today()}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
          }}>Datensicherung erstellen</button>
          <button className="btn" onClick={() => file.current?.click()}>Sicherung wiederherstellen …</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            if (!confirm('Die Wiederherstellung ERSETZT alle Daten auf diesem Gerät durch den Stand der Sicherung. Fortfahren?')) return;
            try {
              const r = restoreBackup(await f.text());
              alert(`Sicherung vom ${new Date(r.createdAt).toLocaleString('de-DE')} wiederhergestellt. Die App wird neu geladen.`);
              location.reload();
            } catch (err) {
              setMsg(err instanceof Error ? err.message : 'Wiederherstellung fehlgeschlagen.');
            }
          }} />
        </div>
        {msg && <Notice kind="error">{msg}</Notice>}
        <p className="muted small">Die Datensicherung enthält alle Einträge: Projekte, Räume und Mängel, Plan, Zähler, Ausleihe, Inventar mit Wartungshistorie, Lager, eigene Werte, Reststücke und Einstellungen. Fotos sind nicht enthalten – sie bleiben auf dem jeweiligen Gerät. Sie ist auch der Weg, den Datenstand auf ein anderes Gerät zu übertragen (z. B. vom PC aufs Handy).</p>
        <Field label="Web-Adresse der App (für QR-Codes)" help="Nur nötig im Windows-Programm: die Adresse, unter der die Web-App erreichbar ist. Leer = aktuelle Adresse.">
          <input type="text" value={s.appUrl} placeholder="https://…/werkstatt/" onChange={(e) => updateSettings({ appUrl: e.target.value })} />
        </Field>
        <p className="muted small">Nach dem ersten Laden funktioniert die App ohne Internetverbindung (Progressive Web App) und kann über das Browsermenü auf dem Startbildschirm installiert werden.</p>
        <button
          className="btn danger"
          onClick={() => {
            if (!confirm('Wirklich ALLE lokalen Daten (Projekte, Entwürfe, Reststücklager, Einstellungen) löschen?')) return;
            Object.keys(localStorage).filter((k) => k.startsWith('wp.') || k.startsWith('wpsecret.')).forEach((k) => localStorage.removeItem(k));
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
