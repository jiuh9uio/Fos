import { TermHelp } from './TermHelp';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PrintDialog, pageApi } from './PrintDialog';
import { AlertTriangle, ArrowLeft, Check, ChevronDown, History, Info, Printer, Save, Star, X, type LucideIcon } from 'lucide-react';
import type { ValueKind } from '../core/calcdef';
import { fmt, parseNum, round } from '../core/num';
import { fmtArea, fmtLength, fmtVolume, fromMm, toMm, type LengthUnit } from '../core/units';
import { DRAFT_EVENT, draftBackups, restoreDraft, saveItem, useProjects, type DraftBackup } from '../store/projects';
import { useRooms } from '../store/rooms';
import { toggleFavorite, updateSettings, useSettings } from '../store/settings';
import { MODULES } from '../modules/registry';
import { reward } from './reward';
import { Link } from 'react-router-dom';

export function Card({ title, children, actions, className = '' }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Kurzname je Navigationsabschnitt für die Farbgebung */
export const SECTION_CLASS: Record<string, string> = { 'Haus & Renovierung': 'betrieb', Zuschnitt: 'holz', Holz: 'holz', 'Boden, Wand & Decke': 'bau', Elektro: 'bau', 'Sanitär & Heizung': 'bau', 'Metall & Fahrzeug': 'bau', 'Geräte, Lager & Betrieb': 'betrieb', Protokolle: 'betrieb', Wissen: 'wissen', System: 'system', Start: 'system' };

/** Rechner-Abschnitte: dort zeigt der Kopf, zu welchem Projekt (und Raum) die Werte gehören. */
const CALC_SECTIONS = ['Zuschnitt', 'Holz', 'Boden, Wand & Decke', 'Elektro', 'Sanitär & Heizung', 'Metall & Fahrzeug'];
const NOT_PROJECT = ['festool', 'programme', 'geraete', 'material', 'pruefung', 'internet', 'zaehler', 'obd'];
/** „Gehört zu: Projekt · Raum“ – Rechner-Stände sind je Projekt getrennt; „frei rechnen“ löst die Verbindung. */
export function ProjectChip() {
  const { activeProjectId } = useSettings();
  const p = useProjects().find((x) => x.id === activeProjectId);
  const room = useRooms().find((r) => r.id === p?.hotelRoomId);
  if (!p) return <p className="project-chip free no-print" data-project-chip="frei">Frei rechnen – die Werte gehören zu keinem Projekt. <Link to="/projekte">Projekt wählen</Link></p>;
  return (
    <p className="project-chip no-print" data-project-chip={p.id}>
      Werte gehören zu: <Link to={`/projekte?id=${p.id}`}><strong>{p.name}</strong></Link>{room ? <> · {room.name}{room.area ? ` (${room.area})` : ''}</> : p.zone?.name ? <> · {p.zone.name}</> : null}
      {' '}<button type="button" className="btn small ghost" onClick={() => updateSettings({ activeProjectId: null })}>Frei rechnen</button>
    </p>
  );
}

export function PageHeader({ moduleId, title, subtitle, children }: { moduleId?: string; title: string; subtitle?: string; children?: ReactNode }) {
  const { favorites } = useSettings();
  const fav = moduleId ? favorites.includes(moduleId) : false;
  const [printing, setPrinting] = useState(false);
  const mod = moduleId ? MODULES.find((m) => m.id === moduleId) : undefined;
  return (
    <div className="page-head">
      {mod && <span className={`head-icon sec-${SECTION_CLASS[mod.section] ?? 'x'}`} aria-hidden><mod.icon size={24} /></span>}
      <div className="page-title">
        {mod && mod.section !== 'Start' && <nav className="crumbs no-print" aria-label="Du bist hier"><Link to="/">Start</Link><span aria-hidden>›</span>{mod.section !== mod.title && <><span>{mod.section}</span><span aria-hidden>›</span></>}<span aria-current="page">{mod.title}</span></nav>}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
        {mod && CALC_SECTIONS.includes(mod.section) && !NOT_PROJECT.includes(mod.id) && <ProjectChip />}
      </div>
      <div className="page-head-actions no-print">
        {children}
        {moduleId && <button className="btn icon" data-print-page onClick={() => (pageApi()?.page ? setPrinting(true) : window.print())} title="Diese Seite drucken oder als PDF speichern" aria-label="Seite drucken"><Printer size={18} /></button>}
        {printing && <PrintDialog title={title} onClose={() => setPrinting(false)} />}
        {moduleId && (
          <button className={`btn icon ${fav ? 'active' : ''}`} onClick={() => toggleFavorite(moduleId)} aria-pressed={fav} title={fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}>
            <Star size={18} fill={fav ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    </div>
  );
}

interface NumProps {
  value: number;
  onChange: (v: number) => void;
  /** Länge: Wert in mm, Anzeige in der eingestellten Einheit */
  length?: boolean;
  unit?: string;
  placeholder?: string;
  ariaLabel?: string;
  allowEmpty?: boolean;
  id?: string;
}

/** Zahleneingabe mit deutschem Dezimalkomma. Liefert NaN bei ungültiger/leerer Eingabe. */
export function NumInput({ value, onChange, length, unit, placeholder, ariaLabel, allowEmpty, id }: NumProps) {
  const { lengthUnit } = useSettings();
  const lu: LengthUnit = length ? lengthUnit : 'mm';
  const toDisplay = (v: number) => (Number.isFinite(v) ? String(round(length ? fromMm(v, lu) : v, 6)).replace('.', ',') : '');
  const [text, setText] = useState(() => toDisplay(value));
  const last = useRef(value);
  useEffect(() => {
    // Nur von außen geänderte Werte übernehmen (nicht die eigene Eingabe überschreiben)
    if (!Object.is(last.current, value)) {
      last.current = value;
      setText(toDisplay(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  useEffect(() => {
    setText(toDisplay(last.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lu]);
  // Laser-Entfernungsmesser: Messwert (mm) kommt als Ereignis „wp-laser“ am Längenfeld an
  const ref = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    const el = ref.current;
    if (!el || !length) return;
    const h = (e: Event) => {
      const mm = (e as CustomEvent<number>).detail; if (!Number.isFinite(mm)) return;
      last.current = mm; setText(toDisplay(mm)); onChangeRef.current(mm);
      // kurz grün aufleuchten: Wert vom Laser übernommen
      const box = el.parentElement; box?.classList.add('laser-got'); window.setTimeout(() => box?.classList.remove('laser-got'), 1400);
    };
    el.addEventListener('wp-laser', h);
    return () => el.removeEventListener('wp-laser', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length, lu]);
  // Winkelfelder (°): Neigung vom Laser
  const isAngle = !length && unit === '°';
  useEffect(() => {
    const el = ref.current;
    if (!el || !isAngle) return;
    const h = (e: Event) => {
      const deg = (e as CustomEvent<number>).detail; if (!Number.isFinite(deg)) return;
      last.current = deg; setText(toDisplay(deg)); onChangeRef.current(deg);
      const box = el.parentElement; box?.classList.add('laser-got'); window.setTimeout(() => box?.classList.remove('laser-got'), 1400);
    };
    el.addEventListener('wp-laser-angle', h);
    return () => el.removeEventListener('wp-laser-angle', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAngle]);
  const invalid = !Number.isFinite(value) && !(allowEmpty && text.trim() === '');
  const suffix = length ? lu : unit;
  return (
    <span className={`num ${invalid ? 'invalid' : ''}`}>
      <input
        ref={ref}
        data-length={length ? '' : undefined}
        data-angle={isAngle ? '' : undefined}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseNum(e.target.value);
          const v = length && Number.isFinite(n) ? toMm(n, lu) : n;
          last.current = v;
          onChange(v);
        }}
        onFocus={(e) => e.target.select()}
      />
      {suffix && <span className="suffix">{suffix}</span>}
    </span>
  );
}

export function Field({ label, help, children, htmlFor }: { label: string; help?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <label className="field" htmlFor={htmlFor}>
      <span className="field-label">{label}<TermHelp label={label} /></span>
      {children}
      {help && <span className="field-help">{help}</span>}
    </label>
  );
}

export function NumField(props: NumProps & { label: string; help?: string }) {
  const { label, help, ...rest } = props;
  return (
    <Field label={label} help={help}>
      <NumInput {...rest} ariaLabel={label} />
    </Field>
  );
}

export function SelectField<T extends string | number>({ label, value, onChange, options, help }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; help?: string }) {
  return (
    <Field label={label} help={help}>
      <select
        value={String(value)}
        onChange={(e) => {
          const o = options.find((x) => String(x.value) === e.target.value);
          if (o) onChange(o.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>{o.label}</option>
        ))}
      </select>
    </Field>
  );
}

/** Hinweis; mit `onClose` erscheint rechts ein Schließen-Knopf. */
export function Notice({ kind = 'info', children, onClose }: { kind?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode; onClose?: () => void }) {
  const Icon = kind === 'info' ? Info : kind === 'ok' ? Check : AlertTriangle;
  return (
    <div className={`notice ${kind}${onClose ? ' closable' : ''}`} role={kind === 'error' ? 'alert' : undefined}>
      <Icon size={18} aria-hidden />
      <div>{children}</div>
      {onClose && <button type="button" className="notice-close" aria-label="Hinweis schließen" title="Schließen" data-notice-close onClick={onClose}><X size={16} /></button>}
    </div>
  );
}

export function Errors({ errors }: { errors: string[] }) {
  if (!errors.length) return null;
  return (
    <Notice kind="error">
      {errors.length === 1 ? errors[0] : <ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
    </Notice>
  );
}

/** Wert passend zur Größenart formatieren. */
export function formatValue(value: number, kind: ValueKind, lu: LengthUnit, unit?: string, decimals?: number): string {
  switch (kind) {
    case 'length': return fmtLength(value, lu);
    case 'area': return fmtArea(value, lu);
    case 'volume': return fmtVolume(value, lu);
    case 'angle': return `${fmt(value, decimals ?? 2)}°`;
    case 'mass': return `${fmt(value, decimals ?? 2)} kg`;
    case 'percent': return `${fmt(value, decimals ?? 2)} %`;
    case 'money': return `${value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
    case 'count': return fmt(value, 0);
    default: return `${fmt(value, decimals ?? 3)}${unit ? ` ${unit}` : ''}`;
  }
}

export function Stat({ label, value, sub, primary }: { label: string; value: ReactNode; sub?: ReactNode; primary?: boolean }) {
  return (
    <div className={`stat ${primary ? 'primary' : ''}`}>
      <div className="stat-label">{label}<TermHelp label={label} /></div>
      <div key={typeof value === 'string' || typeof value === 'number' ? String(value) : undefined} className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

/** Einklappbarer Rechenweg: allgemeine Formeln und Schritte mit eingesetzten Zahlen. */
export function Steps({ formula, steps, source }: { formula?: string[]; steps?: string[]; source?: string }) {
  const { showSteps } = useSettings();
  return (
    <details className="steps" open={showSteps}>
      <summary><ChevronDown size={16} aria-hidden /> Formeln und Rechenweg</summary>
      {formula && formula.length > 0 && (
        <>
          <h4>Formeln</h4>
          <ul className="mono">{formula.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </>
      )}
      {steps && steps.length > 0 && (
        <>
          <h4>Rechenschritte</h4>
          <ol className="mono">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </>
      )}
      {source && <p className="muted small">{source}</p>}
    </details>
  );
}

/** Speichert die aktuellen Eingaben eines Moduls im aktiven Projekt. */
export function SaveBar({ moduleId, defaultTitle, input, disabled }: { moduleId: string; defaultTitle: string; input: unknown; disabled?: boolean }) {
  const [title, setTitle] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 4000);
    return () => clearTimeout(t);
  }, [saved]);
  return (
    <div className="savebar no-print">
      <input type="text" value={title} placeholder={`Bezeichnung (z. B. ${defaultTitle})`} aria-label="Bezeichnung der Berechnung" onChange={(e) => setTitle(e.target.value)} />
      <button
        className="btn primary"
        disabled={disabled}
        onClick={() => {
          const { project } = saveItem(moduleId, title || defaultTitle, input);
          setSaved(project.name);
          setTitle('');
          reward('done', `Gespeichert in „${project.name}“`);
        }}
      >
        <Save size={16} /> Im Projekt speichern
      </button>
      {saved && <span className="saved" role="status"><Check size={16} /> Gespeichert in „{saved}“</span>}
      <DraftRestore moduleId={moduleId} />
    </div>
  );
}

const fmtWhen = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
/** Hinweis „wird automatisch gesichert“ und – falls der Stand von außen ersetzt wurde – frühere Stände zurückholen. */
export function DraftRestore({ moduleId }: { moduleId: string }) {
  const [list, setList] = useState<DraftBackup[]>(() => draftBackups(moduleId));
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent<string>).detail === moduleId) setList(draftBackups(moduleId)); };
    window.addEventListener(DRAFT_EVENT, h);
    return () => window.removeEventListener(DRAFT_EVENT, h);
  }, [moduleId]);
  return (
    <div className="draft-restore" data-draft-restore>
      <span className="small muted">Eingaben werden automatisch gesichert{list.length ? '' : '.'}</span>
      {list.length > 0 && <button type="button" className="btn small ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}><History size={14} aria-hidden /> Früheren Stand wiederherstellen ({list.length})</button>}
      {done && <span className="saved" role="status"><Check size={14} /> Wiederhergestellt – der vorherige Stand liegt jetzt ebenfalls in der Liste</span>}
      {open && list.length > 0 && (
        <ul className="draft-list">
          {list.map((b, i) => (
            <li key={b.at + i}>
              <span className="small">{fmtWhen(b.at)} · vor: {b.reason}</span>
              <button type="button" className="btn small" onClick={() => { restoreDraft(moduleId, i); setOpen(false); setDone(true); window.setTimeout(() => setDone(false), 4000); }}>Diesen Stand laden</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface TabDef<T extends string> { id: T; label: string; hint?: string; icon?: LucideIcon }
/** Hat die Adresse Zusätze (?reiter=…, ?geraet=…), kam man gezielt – dann gleich den Inhalt zeigen. */
function arrivedPlain(): boolean { return !location.hash.includes('?'); }
/**
 * Reiter. Mit `menu` beginnt die Seite wie die Einstellungen: eine Frage und große Kacheln; erst nach der Wahl
 * erscheint der Inhalt mit dem Rückweg „Übersicht“. Die Knöpfe behalten in beiden Ansichten die Rolle „tab“.
 */
export function Tabs<T extends string>({ value, onChange, tabs, menu, tone = 'betrieb' }: { value: T; onChange: (v: T) => void; tabs: TabDef<T>[]; menu?: string; tone?: string }) {
  const [open, setOpen] = useState(() => !!menu && tabs.length > 2 && arrivedPlain());
  const prev = useRef(value);
  useEffect(() => { if (prev.current !== value) { prev.current = value; setOpen(false); } }, [value]);
  if (menu && open) return (
    <div className="area-menu no-print" data-area-menu>
      <h2 className="start-h2">{menu}</h2>
      <div className="task-grid" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={false} aria-label={t.label} title={t.hint} className={`task tone-${tone}`} data-area={t.id} onClick={() => { setOpen(false); onChange(t.id); }}>
            {t.icon && <span className="task-icon"><t.icon size={30} aria-hidden /></span>}
            <strong>{t.label}</strong>
            {t.hint && <span className="muted small">{t.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
  const strip = (
    <div className="tabs no-print" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'active' : ''} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
  if (!menu || tabs.length <= 2) return strip;
  return (
    <div className="tabs-row no-print">
      <button type="button" className="btn tabs-back" data-area-back onClick={() => setOpen(true)}><ArrowLeft size={18} aria-hidden /> Übersicht</button>
      {strip}
    </div>
  );
}

/** Ob ein schließbarer Hinweis weggeklickt wurde – bleibt auf diesem Gerät gemerkt. */
export function useHiddenHint(key: string): [boolean, () => void] {
  const k = `wp.hint.${key}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(k) === '1'; } catch { return false; } });
  return [hidden, () => { setHidden(true); try { localStorage.setItem(k, '1'); } catch { /* ohne Speicher nur für diese Sitzung */ } }];
}

/**
 * Seite ohne Reiter in Bereiche teilen: erst Frage und Kacheln, dann genau ein Bereich.
 * Alle Bereiche bleiben eingehängt (Eingaben gehen beim Wechsel nicht verloren); die übrigen sind nur verborgen.
 */
export function Areas<T extends string>({ ask, tone, areas, initial }: { ask: string; tone?: string; initial?: T; areas: (TabDef<T> & { content: ReactNode })[] }) {
  const [picked, setPicked] = useState<T | undefined>(initial);
  const value = areas.some((a) => a.id === picked) ? picked! : areas[0].id;
  return (
    <>
      {areas.length > 1 && <Tabs menu={ask} tone={tone} value={value} onChange={setPicked} tabs={areas.map(({ id, label, hint, icon }) => ({ id, label, hint, icon }))} />}
      {areas.map((a) => <div key={a.id} className={a.id === value ? 'area-on' : 'area-off'} data-area-content={a.id}>{a.content}</div>)}
    </>
  );
}
