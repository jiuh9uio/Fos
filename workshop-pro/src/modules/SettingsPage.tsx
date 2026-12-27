import { today } from '../calc/maintenance';
import { useEffect, useState } from 'react';
import { applyTheme, applyTouch, updateSettings, useSettings, type Theme } from '../store/settings';
import type { LengthUnit } from '../core/units';
import { useRef } from 'react';
import { createBackup, restoreBackup } from '../store/backup';
import { Card, Field, Notice, PageHeader, SelectField } from '../ui/components';
import { UpdateCard } from '../ui/DesktopUpdate';
import { ErrorLogCard, SnapshotCard } from '../ui/BackupCenter';
import { FolderBackupCard, PhoneCaptureCard } from '../ui/DesktopCards';
import { DataControl } from '../ui/DataControl';
import { safeSnapshot } from '../store/snapshots';
import { applyPerformance, weakDevice, type Performance } from '../ui/renderMode';
import { LaserDiagnose } from '../ui/LaserControl';
import { ArrowLeft, Building2, Check, Palette, RefreshCw, Ruler, Save, Smartphone, Wrench, type LucideIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { LOOKS, applyLook, logoUrl, lookDesktop, lookShortcut, type ShortcutResult } from '../ui/looks';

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
          <p className="muted small">Danach startet F.O.S wie eine App im Vollbild und funktioniert ohne Internet. Auf dem iPhone muss dafür Safari verwendet werden. Die Daten bleiben auf dem jeweiligen Gerät; zum Übertragen auf ein anderes Gerät die Datensicherung weiter unten nutzen (der Projektexport nimmt nur ein einzelnes Projekt mit).</p>
        </>
      )}
    </Card>
  );
}

/** Design wählen: Kacheln mit kleiner Vorschau in den Farben des Designs (hell bzw. dunkel, wie gerade eingestellt). */
function LookPicker() {
  const s = useSettings();
  const canShortcut = !!lookDesktop()?.lookShortcut;
  const [sc, setSc] = useState<ShortcutResult | null>(null);
  const pick = (id: typeof s.look) => {
    updateSettings({ look: id }); applyLook(id); setSc(null);
    // vorhandene Desktop-Verknüpfung „FacilityOS“ bekommt das neue Logo; anlegen nur über den Knopf
    if (canShortcut) void lookShortcut(id, false).then((r) => { if (r?.ok) setSc(r); });
  };
  const dark = s.theme === 'dark' || (s.theme === 'system' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return (
    <>
      <p className="field-label">Design</p>
      <div className="look-grid" role="radiogroup" aria-label="Design">
        {LOOKS.map((l) => {
          const c = dark ? l.dark : l.light;
          const on = s.look === l.id;
          return (
            <button key={l.id} type="button" role="radio" aria-checked={on} className={`look-tile ${on ? 'on' : ''}`} data-look-pick={l.id} onClick={() => pick(l.id)}>
              <span className="look-prev" aria-hidden style={{ background: c.bg, borderColor: c.border }}>
                <span className="lp-side" style={{ background: c.surface, borderRight: `1px solid ${c.border}` }}><i className="on" style={{ background: c.accent }} /><i style={{ background: c.muted }} /><i style={{ background: c.muted }} /><i style={{ background: c.muted }} /></span>
                <span className="lp-main">
                  <span className="lp-line" style={{ background: c.text, width: '55%' }} />
                  <span className="lp-card" style={{ background: c.surface, borderColor: c.border, borderRadius: l.id === 'werkstatt' ? 2 : l.id === 'ozean' ? 10 : 6, ...(l.id === 'werkstatt' ? { borderTop: `3px solid ${c.accent}` } : {}), ...(l.id === 'kontrast' ? { borderWidth: 2 } : {}) }}>
                    <span className="lp-line" style={{ background: c.muted, width: '80%' }} />
                    <span className="lp-btn" style={{ background: l.id === 'glas' ? `linear-gradient(120deg, ${c.accent}, #8ccf2d)` : c.accent, color: c.accentText, borderRadius: l.id === 'ozean' ? 99 : l.id === 'werkstatt' ? 2 : 4 }}>Los</span>
                  </span>
                </span>
              </span>
              <span className="look-name"><img className="look-logo" src={logoUrl(l.id)} alt="" />{l.name}{on && <Check size={15} aria-hidden />}</span>
              <span className="look-text">{l.text}</span>
            </button>
          );
        })}
      </div>
      {canShortcut && (
        <p className="row-actions" data-look-desktop>
          <button type="button" className="btn small" data-look-shortcut onClick={() => void lookShortcut(s.look, true).then(setSc)}>Desktop-Verknüpfung mit diesem Logo</button>
          <span className="small muted">Fenster und Taskleiste zeigen das Logo sofort. Die Verknüpfung „FacilityOS“ auf dem Desktop wechselt danach bei jedem Design mit.</span>
        </p>
      )}
      {sc && (sc.ok ? <Notice kind="ok"><span data-look-shortcut-ok>{sc.created ? 'Verknüpfung „FacilityOS“ auf dem Desktop angelegt.' : 'Desktop-Verknüpfung hat das neue Logo.'} Falls Windows noch das alte Bild zeigt: kurz warten oder den Desktop mit F5 aktualisieren.</span></Notice> : <Notice kind="warn">{sc.reason}</Notice>)}
    </>
  );
}

type Area = 'aussehen' | 'sicherung' | 'handy' | 'update' | 'firma' | 'messen' | 'fach';
const AREAS: { id: Area; title: string; hint: string; icon: LucideIcon; tone: string }[] = [
  { id: 'aussehen', title: 'Aussehen', hint: 'Farben, hell oder dunkel, Töne', icon: Palette, tone: 'wissen' },
  { id: 'sicherung', title: 'Daten sichern', hint: 'Damit nichts verloren geht', icon: Save, tone: 'betrieb' },
  { id: 'handy', title: 'Handy verbinden', hint: 'Mängel und Zähler unterwegs erfassen', icon: Smartphone, tone: 'bau' },
  { id: 'update', title: 'Programm aktualisieren', hint: 'Neue Version holen', icon: RefreshCw, tone: 'betrieb' },
  { id: 'firma', title: 'Meine Firma', hint: 'Name und Anschrift für Angebote', icon: Building2, tone: 'holz' },
  { id: 'messen', title: 'Laser-Messgerät', hint: 'Verbinden und prüfen', icon: Ruler, tone: 'bau' },
  { id: 'fach', title: 'Für Fachleute', hint: 'Fehlerliste und Datenübersicht', icon: Wrench, tone: 'wissen' },
];

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const area = AREAS.find((x) => x.id === params.get('zeige')) ?? null;
  useEffect(() => { window.scrollTo?.(0, 0); }, [area?.id]);
  const s = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (!area) return (
    <>
      <PageHeader title="Einstellungen" />
      <h2 className="start-h2">Was möchtest du einstellen?</h2>
      <div className="task-grid" data-settings-menu>
        {AREAS.map((x) => (
          <button key={x.id} type="button" className={`task tone-${x.tone}`} data-settings-area={x.id} onClick={() => setParams({ zeige: x.id })}>
            <span className="task-icon"><x.icon size={30} aria-hidden /></span>
            <strong>{x.title}</strong>
            <span className="muted small">{x.hint}</span>
          </button>
        ))}
      </div>
      <p className="muted small">F.O.S {__APP_VERSION__}</p>
    </>
  );
  return (
    <>
      <PageHeader title={area.title} />
      <p className="no-print"><button type="button" className="btn" data-settings-back onClick={() => setParams({})}><ArrowLeft size={18} aria-hidden /> Alle Einstellungen</button></p>
      {area.id === 'aussehen' && (<>
      <Card title="Darstellung">
        <LookPicker />
        <div className="form-grid">
          <SelectField<Theme> label="Hell oder dunkel" value={s.theme} onChange={(theme) => { updateSettings({ theme }); applyTheme(theme); }} options={[{ value: 'system', label: 'Wie System' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
          <SelectField<LengthUnit> label="Längeneinheit für Ein- und Ausgabe" value={s.lengthUnit} onChange={(lengthUnit) => updateSettings({ lengthUnit })} options={[{ value: 'mm', label: 'Millimeter (mm)' }, { value: 'cm', label: 'Zentimeter (cm)' }, { value: 'm', label: 'Meter (m)' }, { value: 'in', label: 'Zoll (in)' }]} help="Intern wird immer in mm gerechnet; gespeicherte Werte bleiben unverändert." />
        </div>
        <label className="check"><input type="checkbox" checked={s.showSteps} onChange={(e) => updateSettings({ showSteps: e.target.checked })} /> Formeln und Rechenweg standardmäßig aufklappen</label>
        <label className="check"><input type="checkbox" checked={s.effects} onChange={(e) => updateSettings({ effects: e.target.checked })} /> Erfolgsmeldungen, Konfetti und Vibration</label>
        <label className="check"><input type="checkbox" checked={s.sounds} onChange={(e) => updateSettings({ sounds: e.target.checked })} /> Leise Töne beim Abhaken und Fertigwerden</label>
        <label className="check" data-touch-toggle><input type="checkbox" checked={s.touch} onChange={(e) => { updateSettings({ touch: e.target.checked }); applyTouch(e.target.checked); }} /> Große Ansicht fürs Tablet (größere Schrift und Knöpfe, Kacheln für unterwegs auf der Startseite)</label>
        <PerformancePicker />
        <p className="muted small">Gewinde-, Schnittgeschwindigkeits- und Drehzahlangaben bleiben unabhängig von dieser Einstellung metrisch. Zeichnungsbeschriftungen der Zuschnittpläne sind immer in mm.</p>
      </Card>
      </>)}
      {area.id === 'sicherung' && (<>
      <FolderBackupCard />
      <SnapshotCard />
      <Card title="Daten und Offline-Betrieb">
        <Notice>Alle Projekte, Entwürfe und das Reststücklager werden ausschließlich lokal im Browser dieses Geräts gespeichert (localStorage). Für Sicherungen und Gerätewechsel die Datensicherung unten verwenden; zusätzlich legt F.O.S automatische Sicherungsstände an (oben).</Notice>
        <div className="row-actions">
          <button className="btn primary" onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(__APP_VERSION__))], { type: 'application/json' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = `facilityos-sicherung-${today()}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
          }}>Datensicherung erstellen</button>
          <button className="btn" onClick={() => file.current?.click()}>Sicherung wiederherstellen …</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            if (!confirm('Die Wiederherstellung ERSETZT alle Daten auf diesem Gerät durch den Stand der Sicherung. Der jetzige Stand wird vorher als Sicherungsstand abgelegt. Fortfahren?')) return;
            if (!(await safeSnapshot('vor Wiederherstellung aus Datei', __APP_VERSION__)) && !confirm('Der Sicherungsstand konnte NICHT angelegt werden. Trotzdem fortfahren? Der jetzige Stand lässt sich dann nicht zurückholen.')) return;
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
        <button
          className="btn danger"
          onClick={async () => {
            if (!confirm('Wirklich ALLE lokalen Daten (Projekte, Entwürfe, Reststücklager, Einstellungen) löschen? Fotos und Sicherungsstände bleiben auf dem Gerät. Vorher wird ein Sicherungsstand angelegt, über den sich alles zurückholen lässt.')) return;
            if (!(await safeSnapshot('vor „Alle Daten löschen“', __APP_VERSION__)) && !confirm('Der Sicherungsstand konnte NICHT angelegt werden. Trotzdem fortfahren? Der jetzige Stand lässt sich dann nicht zurückholen.')) return;
            Object.keys(localStorage).filter((k) => k.startsWith('wp.') || k.startsWith('wpsecret.')).forEach((k) => localStorage.removeItem(k));
            location.reload();
          }}
        >
          Alle lokalen Daten löschen
        </button>
      </Card>
      </>)}
      {area.id === 'handy' && (<>
      <PhoneCaptureCard />
      <InstallCard />
      </>)}
      {area.id === 'update' && (<>
      <UpdateCard />
      <Card title="Über">
        <p className="muted small">F.O.S {__APP_VERSION__}. Rechenergebnisse ersetzen nicht die fachliche Prüfung. Richtwerte sind gekennzeichnet; Herstellerangaben, Maschinen- und Werkzeuggrenzen sowie gültige Normen haben Vorrang.</p>
      </Card>
      </>)}
      {area.id === 'firma' && (<>
      <Card title="Firmenangaben für Angebote">
        <div className="form-grid">
          <Field label="Firmenname"><input type="text" value={s.company.name} onChange={(e) => updateSettings({ company: { ...s.company, name: e.target.value } })} /></Field>
          <Field label="Steuernummer / USt-IdNr."><input type="text" value={s.company.taxId} onChange={(e) => updateSettings({ company: { ...s.company, taxId: e.target.value } })} /></Field>
        </div>
        <Field label="Anschrift"><textarea rows={2} value={s.company.address} onChange={(e) => updateSettings({ company: { ...s.company, address: e.target.value } })} /></Field>
        <Field label="Kontakt (Telefon, E-Mail)"><textarea rows={2} value={s.company.contact} onChange={(e) => updateSettings({ company: { ...s.company, contact: e.target.value } })} /></Field>
        <Field label="Fußzeile (Bankverbindung, Hinweise)" help="Erscheint unter jedem Angebot. Rechtliche Hinweise wie die Kleinunternehmerregelung trägst du hier selbst ein."><textarea rows={2} value={s.company.footer} onChange={(e) => updateSettings({ company: { ...s.company, footer: e.target.value } })} /></Field>
      </Card>
      </>)}
      {area.id === 'messen' && <LaserDiagnose />}
      {area.id === 'fach' && (<>
      <ErrorLogCard />
      <DataControl />
      </>)}
    </>
  );
}

const PERF: { id: Performance; title: string; text: string }[] = [
  { id: 'auto', title: 'Automatisch', text: '' },
  { id: 'schoen', title: 'Schöne 3D-Bilder', text: 'Beleuchtete Körper, Verläufe, Animationen.' },
  { id: 'lehrbuch', title: 'Lehrbuch-Zeichnungen (schnell)', text: 'Strichzeichnungen in Schwarz-Weiß wie im Fachbuch, keine Animationen – für ältere oder schwache Geräte.' },
];
/** Leistungsmodus: Darstellung der Skizzen. Wechsel lädt die App neu, damit alle Skizzen neu gezeichnet werden. */
function PerformancePicker() {
  const s = useSettings();
  const weak = weakDevice();
  return (
    <div className="field" data-performance style={{ marginTop: "0.8rem" }}>
      <span className="field-label">Darstellung der Skizzen (Leistung)</span>
      <div className="choice-row" role="group" aria-label="Darstellung der Skizzen">
        {PERF.map((p) => (
          <button key={p.id} type="button" className={`choice-btn ${s.performance === p.id ? 'on' : ''}`} aria-pressed={s.performance === p.id} data-perf={p.id}
            onClick={() => { if (s.performance === p.id) return; updateSettings({ performance: p.id }); applyPerformance(p.id); window.setTimeout(() => location.reload(), 150); }}>
            {p.title}
          </button>
        ))}
      </div>
      <span className="small muted">
        {s.performance === 'auto' ? `Dieses Gerät wirkt ${weak ? 'eher schwach – es werden Lehrbuch-Zeichnungen verwendet' : 'leistungsstark – es werden 3D-Bilder verwendet'}.` : PERF.find((p) => p.id === s.performance)!.text}
        {' '}Beim Umschalten lädt die App kurz neu.
      </span>
    </div>
  );
}

