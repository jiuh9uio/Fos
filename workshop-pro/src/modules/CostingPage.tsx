import { useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { costing, hourlyRate, type CostingInput, type CostLine, type HourlyInput } from '../calc/costing';
import { CalcError, fmt, uid, money } from '../core/num';
import { useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { useStock } from '../store/stock';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, NumInput, PageHeader, SaveBar, Stat, Steps, Tabs } from '../ui/components';
import { materialList } from './ProjectsPage';
import { stepTitle } from '../ui/CalcPicker';

export const COSTING_MODULE = 'kalkulation';
interface CostingState extends CostingInput { title: string; hourly: HourlyInput }
const DEFAULTS: CostingState = {
  title: '',
  materials: [{ id: 'm1', name: 'Plattenmaterial', qty: 3, price: 80 }],
  labor: [{ id: 'a1', name: 'Werkstatt', qty: 10, price: 55 }],
  machines: [], external: [],
  materialOverheadPercent: 10, overheadPercent: 15, profitPercent: 10, discountPercent: 0, vatPercent: 19, laborVariable: false,
  hourly: { yearlyCosts: 90000, ownerSalary: 40000, workDays: 220, hoursPerDay: 8, productivePercent: 70, staff: 1 },
};
type Group = 'materials' | 'labor' | 'machines' | 'external';
const GROUPS: { key: Group; title: string; qty: string; price: string; add: string }[] = [
  { key: 'materials', title: 'Material', qty: 'Menge', price: 'Einzelpreis netto', add: 'Material' },
  { key: 'labor', title: 'Arbeitszeit', qty: 'Stunden', price: 'Stundensatz netto', add: 'Tätigkeit' },
  { key: 'machines', title: 'Maschinen', qty: 'Stunden', price: 'Maschinenstundensatz', add: 'Maschine' },
  { key: 'external', title: 'Fremdleistungen', qty: 'Anzahl', price: 'Betrag netto', add: 'Fremdleistung' },
];

export default function CostingPage() {
  const { state: s, patch, setState } = useModuleState<CostingState>(COSTING_MODULE, DEFAULTS, (raw, d) => {
    const r = raw as Partial<CostingState>;
    const arr = (v: unknown, f: CostLine[]) => (Array.isArray(v) ? (v as CostLine[]).filter((l) => l && typeof l.id === 'string') : f);
    return { ...d, ...r, materials: arr(r.materials, d.materials), labor: arr(r.labor, d.labor), machines: arr(r.machines, d.machines), external: arr(r.external, d.external), hourly: { ...d.hourly, ...(r.hourly ?? {}) } };
  });
  const [tab, setTab] = useState<'projekt' | 'stundensatz'>('projekt');
  const stock = useStock();
  const projects = useProjects();
  const { activeProjectId } = useSettings();
  const active = projects.find((p) => p.id === activeProjectId);
  const setLine = (g: Group, id: string, p: Partial<CostLine>) => setState((st) => ({ ...st, [g]: st[g].map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const addLine = (g: Group, line: Omit<CostLine, 'id'>) => setState((st) => ({ ...st, [g]: [...st[g], { ...line, id: uid('pos') }] }));

  let r: ReturnType<typeof costing> | null = null;
  let error: string | null = null;
  try { r = costing(s); } catch (e) { if (e instanceof CalcError) error = e.message; else throw e; }
  let h: ReturnType<typeof hourlyRate> | null = null;
  let hError: string | null = null;
  try { h = hourlyRate(s.hourly); } catch (e) { if (e instanceof CalcError) hError = e.message; else throw e; }
  const projectMaterials = active ? materialList(active.items) : [];

  return (
    <>
      <PageHeader moduleId={COSTING_MODULE} title="Kalkulation" subtitle="Projektkosten, Angebotspreis netto und brutto, Deckungsbeitrag, Stundenverrechnungssatz" />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'projekt', label: 'Projektkalkulation' }, { id: 'stundensatz', label: 'Stundensatz' }]} />
      {tab === 'projekt' && (
        <>
          <div className="no-print">{stepTitle(1, 'Kosten eintragen')}</div>
          {GROUPS.map((g) => (
            <Card key={g.key} title={g.title} className="no-print" actions={
              <>
                {g.key === 'materials' && stock.articles.length > 0 && (
                  <select aria-label="Artikel aus dem Lager übernehmen" value="" style={{ width: 'auto' }} onChange={(e) => { const a = stock.articles.find((x) => x.id === e.target.value); if (a) addLine('materials', { name: a.name, qty: 1, price: a.price ?? 0 }); }}>
                    <option value="">+ aus Lager …</option>{stock.articles.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                )}
                {g.key === 'labor' && h && <button className="btn small" title="Stundensatz aus dem Reiter „Stundensatz“" onClick={() => addLine('labor', { name: 'Arbeitszeit', qty: 1, price: Math.round(h!.rate * 100) / 100, full: true })}>+ mit eigenem Stundensatz</button>}
                <button className="btn" onClick={() => addLine(g.key, { name: '', qty: 1, price: 0 })}><Plus size={16} /> {g.add}</button>
              </>
            }>
              {s[g.key].length === 0 ? <p className="muted">Keine Positionen.</p> : (
                <div className="table-wrap"><table className="grid"><thead><tr><th>Bezeichnung</th><th>{g.qty}</th><th>{g.price}</th><th>Summe</th><th /></tr></thead>
                  <tbody>{s[g.key].map((l) => (
                    <tr key={l.id}>
                      <td><input type="text" value={l.name} aria-label={`${g.title} Bezeichnung`} onChange={(e) => setLine(g.key, l.id, { name: e.target.value })} />{g.key === 'labor' && <label className="check small" title="Der Satz enthält schon Gemeinkosten und Gewinn – dann kommt kein weiterer Aufschlag dazu"><input type="checkbox" data-cost-full checked={!!l.full} onChange={(e) => setLine('labor', l.id, { full: e.target.checked || undefined })} /> Vollkostensatz (ohne Aufschlag)</label>}</td>
                      <td><NumInput value={l.qty} ariaLabel={`${g.title} ${g.qty}`} onChange={(v) => setLine(g.key, l.id, { qty: v })} /></td>
                      <td><NumInput value={l.price} unit="€" ariaLabel={`${g.title} ${g.price}`} onChange={(v) => setLine(g.key, l.id, { price: v })} /></td>
                      <td className="small">{Number.isFinite(l.qty * l.price) ? money(l.qty * l.price) : '–'}</td>
                      <td><button className="btn icon ghost" aria-label="Position entfernen" onClick={() => setState((st) => ({ ...st, [g.key]: st[g.key].filter((x) => x.id !== l.id) }))}><Trash2 size={16} /></button></td>
                    </tr>
                  ))}</tbody></table></div>
              )}
              {g.key === 'materials' && projectMaterials.length > 0 && (
                <p className="small">Aus den Zuschnitten im aktiven Projekt „{active!.name}“: {projectMaterials.map((m) => `${m.qty} × ${m.label}`).join(' · ')} <button className="btn small" onClick={() => projectMaterials.forEach((m) => addLine('materials', { name: m.label, qty: m.qty, price: 0 }))}>übernehmen (Preise ergänzen)</button></p>
              )}
            </Card>
          ))}
          <Card title={stepTitle(2, 'Zuschläge')} className="no-print">
            <div className="form-grid">
              <NumField label="Materialgemeinkosten" unit="%" value={s.materialOverheadPercent} onChange={(v) => patch({ materialOverheadPercent: v })} help="auf die Materialkosten" />
              <NumField label="Verwaltungs- und Vertriebsgemeinkosten" unit="%" value={s.overheadPercent} onChange={(v) => patch({ overheadPercent: v })} help="auf die Herstellkosten" />
              <NumField label="Gewinnaufschlag" unit="%" value={s.profitPercent} onChange={(v) => patch({ profitPercent: v })} help="auf die Selbstkosten" />
              <NumField label="Rabatt" unit="%" value={s.discountPercent} onChange={(v) => patch({ discountPercent: v })} />
              <NumField label="Umsatzsteuer" unit="%" value={s.vatPercent} onChange={(v) => patch({ vatPercent: v })} help="Regelsatz 19 %, ermäßigt 7 %; Kleinunternehmer 0 %" />
            </div>
            <label className="check"><input type="checkbox" checked={s.laborVariable} onChange={(e) => patch({ laborVariable: e.target.checked })} /> Arbeitskosten beim Deckungsbeitrag als variable Kosten behandeln</label>
          </Card>
          {error && <Errors errors={[error]} />}
          {h && s.labor.some((l) => !l.full && Math.abs(l.price - Math.round(h!.rate * 100) / 100) < 0.005) && (s.overheadPercent > 0 || s.profitPercent > 0) && <Notice kind="warn"><span data-cost-double>Achtung, doppelt gerechnet: Dein eigener Stundensatz enthält schon alle Jahreskosten, deinen Lohn und den Gewinn. Gemeinkosten und Gewinnaufschlag kommen hier noch einmal obendrauf. Entweder beide Aufschläge auf 0 setzen, oder bei der Zeile „Vollkostensatz (ohne Aufschlag)“ anhaken, oder für die Arbeitszeit nur den reinen Lohn je Stunde eintragen.</span></Notice>}
          {r && (
            <Card title={stepTitle(3, 'Ergebnis')} actions={<button className="btn no-print" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button>}>
              <div className="stats">
                <Stat primary label="Angebotspreis netto" value={money(r.net)} sub={r.discount > 0 ? `nach ${fmt(s.discountPercent, 1)} % Rabatt` : undefined} />
                <Stat primary label="Angebotspreis brutto" value={money(r.gross)} sub={`inkl. ${money(r.vat)} USt (${fmt(s.vatPercent, 1)} %)`} />
                <Stat label="Selbstkosten" value={money(r.cost)} sub={`Gewinn ${money(r.profit)}`} />
                <Stat label="Deckungsbeitrag" value={money(r.contribution)} sub={`${fmt(r.contributionPercent, 1)} % vom Nettoerlös`} />
                <Stat label="Marge" value={`${fmt(r.marginPercent, 1)} %`} sub={r.laborFull > 0 ? '(Netto − Selbstkosten − Vollkosten-Arbeit) / Netto' : '(Netto − Selbstkosten) / Netto'} />
                <Stat label="Arbeitsstunden" value={fmt(r.laborHours, 1)} />
              </div>
              <div className="table-wrap"><table className="list sums">
                <tbody>
                  <tr><td>Materialkosten</td><td>{money(r.material)}</td></tr>
                  <tr><td>+ Materialgemeinkosten ({fmt(s.materialOverheadPercent, 1)} %)</td><td>{money(r.materialOverhead)}</td></tr>
                  <tr><td>+ Arbeitskosten</td><td>{money(r.labor)}</td></tr>
                  <tr><td>+ Maschinenkosten</td><td>{money(r.machines)}</td></tr>
                  <tr><td>+ Fremdleistungen</td><td>{money(r.external)}</td></tr>
                  <tr><td><strong>= Herstellkosten</strong></td><td><strong>{money(r.production)}</strong></td></tr>
                  <tr><td>+ Verwaltungs-/Vertriebsgemeinkosten ({fmt(s.overheadPercent, 1)} %)</td><td>{money(r.overhead)}</td></tr>
                  <tr><td><strong>= Selbstkosten</strong></td><td><strong>{money(r.cost)}</strong></td></tr>
                  <tr><td>+ Gewinn ({fmt(s.profitPercent, 1)} %)</td><td>{money(r.profit)}</td></tr>
                  {r.laborFull > 0 && <tr data-cost-fullrow><td>+ Arbeit zum Vollkostensatz (enthält Gemeinkosten und Gewinn, kein Aufschlag)</td><td>{money(r.laborFull)}</td></tr>}
                  {r.discount > 0 && <tr><td>− Rabatt ({fmt(s.discountPercent, 1)} %)</td><td>{money(r.discount)}</td></tr>}
                  <tr><td><strong>= Angebotspreis netto</strong></td><td><strong>{money(r.net)}</strong></td></tr>
                  <tr><td>+ Umsatzsteuer ({fmt(s.vatPercent, 1)} %)</td><td>{money(r.vat)}</td></tr>
                  <tr><td><strong>= Angebotspreis brutto</strong></td><td><strong>{money(r.gross)}</strong></td></tr>
                </tbody>
              </table></div>
              <Notice>Rechenhilfe für die Zuschlagskalkulation. Alle Eingaben sind Nettowerte; die Umsatzsteuer kommt erst am Ende dazu. Die Zuschlagssätze müssen aus der eigenen Buchhaltung stammen – die Vorgaben sind nur Startwerte. Keine Steuer- oder Rechtsberatung; das Ergebnis ist kein Angebot im rechtlichen Sinn.</Notice>
              <Steps formula={['Herstellkosten = Material + MGK + Arbeit + Maschinen + Fremdleistungen', 'Selbstkosten = Herstellkosten · (1 + VwGK)', 'Netto = Selbstkosten · (1 + Gewinn) · (1 − Rabatt)', 'Brutto = Netto · (1 + USt)', 'Deckungsbeitrag = Netto − variable Kosten']} steps={[`Herstellkosten = ${fmt(r.material)} + ${fmt(r.materialOverhead)} + ${fmt(r.labor)} + ${fmt(r.machines)} + ${fmt(r.external)} = ${fmt(r.production)} €`, `Selbstkosten = ${fmt(r.production)} + ${fmt(r.overhead)} = ${fmt(r.cost)} €`, `Netto = ${fmt(r.cost)} + ${fmt(r.profit)} − ${fmt(r.discount)} = ${fmt(r.net)} €`, `Brutto = ${fmt(r.net)} + ${fmt(r.vat)} = ${fmt(r.gross)} €`]} />
            </Card>
          )}
          <SaveBar moduleId={COSTING_MODULE} defaultTitle={s.title || 'Kalkulation'} input={s} />
        </>
      )}
      {tab === 'stundensatz' && (
        <Card title="Stundenverrechnungssatz">
          <div className="form-grid">
            <NumField label="Betriebskosten je Jahr (netto)" unit="€" value={s.hourly.yearlyCosts} onChange={(v) => patch({ hourly: { ...s.hourly, yearlyCosts: v } })} help="Löhne, Miete, Fahrzeuge, Versicherungen, Abschreibungen …" />
            <NumField label="Unternehmerlohn / Gewinn je Jahr" unit="€" value={s.hourly.ownerSalary} onChange={(v) => patch({ hourly: { ...s.hourly, ownerSalary: v } })} />
            <NumField label="Arbeitstage je Jahr" value={s.hourly.workDays} onChange={(v) => patch({ hourly: { ...s.hourly, workDays: v } })} help="nach Urlaub, Feiertagen, Krankheit" />
            <NumField label="Stunden je Tag" value={s.hourly.hoursPerDay} onChange={(v) => patch({ hourly: { ...s.hourly, hoursPerDay: v } })} />
            <NumField label="Produktiver Anteil" unit="%" value={s.hourly.productivePercent} onChange={(v) => patch({ hourly: { ...s.hourly, productivePercent: v } })} help="verrechenbare Zeit ohne Büro, Fahrten, Rüsten" />
            <NumField label="Produktive Personen" value={s.hourly.staff} onChange={(v) => patch({ hourly: { ...s.hourly, staff: v } })} />
          </div>
          {hError && <Errors errors={[hError]} />}
          {h && (
            <>
              <div className="stats">
                <Stat primary label="Stundenverrechnungssatz netto" value={money(h.rate)} sub={`brutto ${money(h.rate * (1 + s.vatPercent / 100))}`} />
                <Stat label="Kostendeckender Satz" value={money(h.costRate)} sub="ohne Unternehmerlohn / Gewinn" />
                <Stat label="Verrechenbare Stunden je Jahr" value={fmt(h.productiveHours, 0)} />
              </div>
              <Steps formula={['Verrechenbare Stunden = Tage · Stunden · Produktivität · Personen', 'Stundensatz = (Kosten + Unternehmerlohn) / verrechenbare Stunden']} steps={[`${fmt(s.hourly.workDays, 0)} · ${fmt(s.hourly.hoursPerDay, 1)} · ${fmt(s.hourly.productivePercent, 0)} % · ${fmt(s.hourly.staff, 1)} = ${fmt(h.productiveHours, 0)} h`, `(${fmt(s.hourly.yearlyCosts, 0)} + ${fmt(s.hourly.ownerSalary, 0)}) / ${fmt(h.productiveHours, 0)} = ${fmt(h.rate, 2)} €/h`]} />
            </>
          )}
        </Card>
      )}
    </>
  );
}
