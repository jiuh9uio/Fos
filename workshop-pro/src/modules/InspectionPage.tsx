import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, ClipboardCheck, Copy, Plus, Printer, Save, Trash2, Zap, ZapOff } from 'lucide-react';
import { circuitVerdict, evaluateCircuit, guideSteps, summary, type CircuitRow, type InspectionLimits, type Verdict, type YesNo } from '../calc/inspection';
import { Badge } from './ElektroTest';
import { fmt, uid } from '../core/num';
import { addLog, useAssetDb } from '../store/assets';
import { addInspection, duplicateInspection, KIND_LABELS, newCircuit, removeInspection, updateInspection, useInspections, type Inspection, type InspectionKind, type VisualItem } from '../store/inspections';
import { Card, Field, Notice, NumInput, PageHeader, Stat } from '../ui/components';
import { stepTitle } from '../ui/CalcPicker';
import { fmtDate } from '../core/date';

const day = (iso: string) => (iso ? fmtDate(iso) : '–');
const RESULT: Record<Inspection['result'], string> = { '': '– noch nicht beurteilt –', ohne: 'ohne Mängel', mit: 'mit Mängeln (siehe Bemerkungen)', nicht: 'nicht bestanden – Anlage nicht in Betrieb nehmen' };
const Mark = ({ v }: { v: Verdict }) => (v === 'none' ? null : <span className={v === 'ok' ? 'ok-mark' : 'bad-mark'} title={v === 'ok' ? 'innerhalb des Grenzwerts' : 'außerhalb des Grenzwerts'}> {v === 'ok' ? '✓' : '✗'}</span>);
const num = (v: number, d = 2) => (Number.isFinite(v) ? fmt(v, d) : '–');

const UNIT: Record<string, string> = { rpe: 'Ω', riso: 'MΩ', voltage: 'V', zs: 'Ω', drop: '%', rcdTime: 'ms', rcdCurrent: 'mA', touch: 'V', ra: 'Ω' };
const YESNO = ['polarity', 'rcdButton', 'funktion'];

/** Geführte Prüfung eines Stromkreises: Schritt für Schritt in Prüfreihenfolge, mit Anleitung, Grenzwert und sofortigem Ergebnis. */
function Guided({ c, lim, tt, setRow, onClose }: { c: CircuitRow; lim: InspectionLimits; tt: boolean; setRow: (x: Partial<CircuitRow>) => void; onClose: () => void }) {
  const steps = guideSteps(c, lim, tt);
  const v = circuitVerdict(c, lim, tt);
  return (
    <div className="guided-check no-print" data-guided-check={c.id}>
      <div className="io-total"><Badge v={v.verdict} big /><span><strong>{c.name || 'Stromkreis'}</strong> · {c.characteristic}{num(c.rated, 0)} A{Number.isFinite(c.rcdRated) && c.rcdRated > 0 ? ` · RCD ${num(c.rcdRated, 0)} mA` : ''} – {v.verdict === 'nio' ? `außerhalb: ${v.fail.join(', ')}` : v.verdict === 'io' ? 'alle Prüfschritte im Grenzwert' : `noch ${v.open} Prüfschritt${v.open === 1 ? '' : 'e'} offen`}</span><button type="button" className="btn small ghost" onClick={onClose}>Schließen</button></div>
      <ol className="guided-steps">
        {steps.map((s, k) => (
          <li key={s.key} data-step={s.key}>
            <h4>{k + 1}. {s.title} <span className={`live-tag ${s.live ? 'on' : 'off'}`}>{s.live ? <><Zap size={13} /> unter Spannung</> : <><ZapOff size={13} /> spannungsfrei</>}</span></h4>
            <p className="small">{s.how}</p>
            {s.rows.map((r) => (
              <div key={r.key} className="guided-row" data-check={r.key}>
                <label className="field"><span className="field-label">{r.label}</span>
                  {YESNO.includes(r.key)
                    ? <select aria-label={`${r.label} ${c.name}`} value={(c[r.key as keyof CircuitRow] as YesNo | undefined) ?? ''} onChange={(e) => setRow({ [r.key]: e.target.value as YesNo } as Partial<CircuitRow>)}><option value="">– offen –</option><option value="io">in Ordnung</option><option value="nio">nicht in Ordnung</option></select>
                    : <NumInput allowEmpty unit={UNIT[r.key]} placeholder="Messwert" ariaLabel={`${r.label} geführt ${c.name}`} value={(c[r.key as keyof CircuitRow] as number | undefined) ?? NaN} onChange={(x) => setRow({ [r.key]: Number.isFinite(x) ? x : NaN } as Partial<CircuitRow>)} />}
                </label>
                <span className="small"><span className="muted">Grenzwert</span><br /><strong className="mono">{r.limit}</strong></span>
                <Badge v={r.verdict} />
                {r.note && <span className="small muted guided-note">{r.note}</span>}
              </div>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Detail({ p, onBack }: { p: Inspection; onBack: () => void }) {
  const db = useAssetDb();
  const [saved, setSaved] = useState(false);
  const [guided, setGuided] = useState<string | null>(null);
  const tt = p.network === 'TT';
  const verdicts = p.circuits.map((c) => circuitVerdict(c, p.limits, tt));
  const gCircuit = p.circuits.find((c) => c.id === guided);
  const set = (x: Partial<Inspection>) => updateInspection(p.id, x);
  const setRow = (id: string, x: Partial<CircuitRow>) => set({ circuits: p.circuits.map((c) => (c.id === id ? { ...c, ...x } : c)) });
  const setVis = (id: string, x: Partial<VisualItem>) => set({ visual: p.visual.map((v) => (v.id === id ? { ...v, ...x } : v)) });
  const sum = summary(p.circuits, p.limits);
  const meters = db.assets.filter((a) => a.kind === 'messgeraet');
  const plants = db.assets.filter((a) => a.kind === 'anlage');
  const deviceText = meters.find((m) => m.id === p.deviceAssetId);
  return (
    <>
      <p className="no-print row-actions"><button className="btn ghost" onClick={onBack}><ArrowLeft size={16} /> Alle Protokolle</button><button className="btn" onClick={() => window.print()}><Printer size={16} /> Drucken / PDF</button></p>
      <Notice kind="warn">Dokumentationshilfe für Elektrofachkräfte. Die App vergleicht eingetragene Messwerte mit den unten stehenden Grenzwerten und zeigt einen Vorschlag – die Beurteilung der Anlage, die Auswahl der Prüfschritte nach DIN VDE 0100-600 bzw. 0105-100 und die Unterschrift liegen bei der prüfenden Person. Das Dokument ist keine automatisch erzeugte Prüfbescheinigung.</Notice>
      <Card title={stepTitle(1, 'Kopfdaten')} className="no-print">
        <div className="form-grid">
          <Field label="Bezeichnung"><input type="text" value={p.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          <Field label="Art der Prüfung"><select value={p.kind} onChange={(e) => set({ kind: e.target.value as InspectionKind })}>{(Object.keys(KIND_LABELS) as InspectionKind[]).map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}</select></Field>
          <Field label="Datum"><input type="date" value={p.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label="Netzsystem"><select value={p.network} onChange={(e) => set({ network: e.target.value })}>{['TN-S', 'TN-C-S', 'TN-C', 'TT', 'IT'].map((n) => <option key={n}>{n}</option>)}</select></Field>
          <Field label="Anlage / Objekt"><input type="text" value={p.object} placeholder="z. B. UV Küche, Musterstraße 1" onChange={(e) => set({ object: e.target.value })} /></Field>
          <Field label="Auftraggeber"><input type="text" value={p.client} onChange={(e) => set({ client: e.target.value })} /></Field>
          <Field label="Prüfer"><input type="text" value={p.inspector} onChange={(e) => set({ inspector: e.target.value })} /></Field>
          <Field label="Messgerät" help={meters.length ? undefined : 'Messgeräte aus dem Inventar erscheinen hier zur Auswahl'}>
            {meters.length > 0 ? <select value={p.deviceAssetId} onChange={(e) => set({ deviceAssetId: e.target.value })}><option value="">– Freitext –</option>{meters.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}</select> : null}
            {!p.deviceAssetId && <input type="text" value={p.device} placeholder="Hersteller, Typ, Seriennummer, kalibriert bis" onChange={(e) => set({ device: e.target.value })} />}
          </Field>
        </div>
        <details className="advanced">
          <summary>Grenzwerte der Auswertung (vom Prüfer zu bestätigen)</summary>
          <div className="form-grid">
            <Field label="Spannung gegen Erde U0"><NumInput value={p.limits.u0} unit="V" onChange={(v) => set({ limits: { ...p.limits, u0: v } })} ariaLabel="U0" /></Field>
            <Field label="Faktor für gemessene Zs" help="2/3 ≈ 0,667 berücksichtigt Leitererwärmung und Messabweichung"><NumInput value={Math.round(p.limits.zsFactor * 1000) / 1000} onChange={(v) => set({ limits: { ...p.limits, zsFactor: v } })} ariaLabel="Faktor Zs" /></Field>
            <Field label="Isolationswiderstand mindestens"><NumInput value={p.limits.risoMin} unit="MΩ" onChange={(v) => set({ limits: { ...p.limits, risoMin: v } })} ariaLabel="Riso min" /></Field>
            <Field label="RCD-Auslösezeit höchstens"><NumInput value={p.limits.rcdTimeMax} unit="ms" onChange={(v) => set({ limits: { ...p.limits, rcdTimeMax: v } })} ariaLabel="RCD Zeit max" /></Field>
          </div>
          <p className="muted small">Die Vorgaben sind verbreitete Werte der Prüfpraxis und nicht am Normtext geprüft. Selektive RCD, andere Schutzeinrichtungen und besondere Anlagen haben abweichende Werte – hier anpassen.</p>
        </details>
      </Card>

      <section className="protocol">
        <header className="print-only">
          <h2>Messprotokoll – {KIND_LABELS[p.kind]}</h2>
          <table className="list"><tbody>
            <tr><td>Anlage / Objekt</td><td>{p.object || '–'}</td><td>Datum</td><td>{day(p.date)}</td></tr>
            <tr><td>Auftraggeber</td><td>{p.client || '–'}</td><td>Netzsystem</td><td>{p.network}</td></tr>
            <tr><td>Prüfer</td><td>{p.inspector || '–'}</td><td>Messgerät</td><td>{deviceText ? `${deviceText.code} ${deviceText.name} ${deviceText.manufacturer} ${deviceText.model} ${deviceText.serial}` : p.device || '–'}</td></tr>
          </tbody></table>
        </header>

        <Card title={stepTitle(2, 'Sichtprüfung')} actions={<button className="btn no-print" onClick={() => set({ visual: [...p.visual, { id: uid('sp'), text: '', state: '' }] })}><Plus size={16} /> Prüfpunkt</button>}>
          <div className="table-wrap"><table className="list">
            <thead><tr><th>Prüfpunkt</th><th>Ergebnis</th><th className="no-print" /></tr></thead>
            <tbody>{p.visual.map((v) => (
              <tr key={v.id}>
                <td><input type="text" className="no-print" value={v.text} aria-label="Prüfpunkt" onChange={(e) => setVis(v.id, { text: e.target.value })} /><span className="print-only">{v.text}</span></td>
                <td><select className="no-print" value={v.state} aria-label="Ergebnis Sichtprüfung" style={{ width: 'auto' }} onChange={(e) => setVis(v.id, { state: e.target.value as VisualItem['state'] })}><option value="">–</option><option value="io">i. O.</option><option value="nio">n. i. O.</option><option value="na">entfällt</option></select><span className="print-only">{{ '': '–', io: 'i. O.', nio: 'n. i. O.', na: 'entfällt' }[v.state]}</span></td>
                <td className="no-print"><button className="btn icon ghost" aria-label="Prüfpunkt entfernen" onClick={() => set({ visual: p.visual.filter((x) => x.id !== v.id) })}><Trash2 size={16} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
          <p className="muted small no-print">Editierbare Vorlage mit üblichen Punkten – keine vollständige Checkliste nach Norm. Punkte ergänzen oder streichen, wie es die Anlage erfordert.</p>
        </Card>

        <Card title={stepTitle(3, 'Messungen je Stromkreis')} actions={<button className="btn no-print" onClick={() => set({ circuits: [...p.circuits, newCircuit(`Stromkreis ${p.circuits.length + 1}`)] })}><Plus size={16} /> Stromkreis</button>}>
          <div className="stats no-print">
            <Stat label="Innerhalb der Grenzwerte" value={sum.ok} />
            <Stat label="Außerhalb" value={sum.fail} primary={sum.fail > 0} />
            <Stat label="Unvollständig" value={sum.incomplete} />
          </div>
          <div className="table-wrap no-print"><table className="grid circuits">
            <thead><tr><th>Stromkreis</th><th>Schutz</th><th>In (A)</th><th>mm²</th><th>Länge (m)</th><th>R PE (Ω)</th><th>R iso (MΩ)</th><th>Zs (Ω)</th><th>RCD IΔn (mA)</th><th>t (ms)</th><th>IΔ (mA)</th><th /><th /></tr></thead>
            <tbody>{p.circuits.map((c) => {
              const e = evaluateCircuit(c, p.limits);
              const n = (key: keyof CircuitRow, label: string) => <NumInput value={c[key] as number} allowEmpty onChange={(v) => setRow(c.id, { [key]: v } as Partial<CircuitRow>)} ariaLabel={`${label} ${c.name}`} />;
              return (
                <tr key={c.id} className={e.overall === 'fail' ? 'row-bad' : ''}>
                  <td><input type="text" value={c.name} aria-label="Stromkreis" onChange={(ev) => setRow(c.id, { name: ev.target.value })} /></td>
                  <td><select value={c.characteristic} aria-label={`Charakteristik ${c.name}`} onChange={(ev) => setRow(c.id, { characteristic: ev.target.value as CircuitRow['characteristic'] })}><option>B</option><option>C</option><option>D</option></select></td>
                  <td>{n('rated', 'Nennstrom')}</td><td>{n('area', 'Querschnitt')}</td><td>{n('length', 'Länge')}</td>
                  <td>{n('rpe', 'Schutzleiterwiderstand')}{e.rpeExpected !== null && <span className="muted small"> ≈ {fmt(e.rpeExpected, 2)}</span>}</td>
                  <td>{n('riso', 'Isolationswiderstand')}<Mark v={e.riso} /></td>
                  <td>{n('zs', 'Schleifenimpedanz')}<Mark v={e.zs} />{e.zsLimit !== null && <span className="muted small"> ≤ {fmt(e.zsLimit, 2)}</span>}</td>
                  <td>{n('rcdRated', 'RCD Bemessungsdifferenzstrom')}</td>
                  <td>{n('rcdTime', 'RCD Auslösezeit')}<Mark v={e.rcdTime} /></td>
                  <td>{n('rcdCurrent', 'RCD Auslösestrom')}<Mark v={e.rcdCurrent} /></td>
                  <td><button className="btn small" data-guided-start aria-label={`${c.name} geführt prüfen`} title="Schritt für Schritt prüfen – mit Anleitung und Grenzwert" onClick={() => setGuided(guided === c.id ? null : c.id)}><ClipboardCheck size={15} /> Geführt</button></td>
                  <td><button className="btn icon ghost" aria-label="Stromkreis entfernen" onClick={() => set({ circuits: p.circuits.filter((x) => x.id !== c.id) })}><Trash2 size={16} /></button></td>
                </tr>
              );
            })}</tbody>
          </table></div>
          {gCircuit ? <Guided c={gCircuit} lim={p.limits} tt={tt} setRow={(x) => setRow(gCircuit.id, x)} onClose={() => setGuided(null)} />
            : <p className="small muted no-print">Kein Prüfgerät mit automatischer Auswertung? „Geführt“ führt Schritt für Schritt durch die Prüfung eines Stromkreises – erst spannungsfrei, dann unter Spannung – und zeigt zu jedem Messwert sofort Grenzwert und Ergebnis.</p>}
          <table className="list print-only">
            <thead><tr><th>Stromkreis</th><th>Schutz</th><th>mm² / m</th><th>R PE Ω</th><th>R iso MΩ</th><th>Zs Ω (Grenze)</th><th>Ik A</th><th>RCD mA</th><th>t ms</th><th>IΔ mA</th><th>Ergebnis</th></tr></thead>
            <tbody>{p.circuits.map((c) => { const e = evaluateCircuit(c, p.limits); return <tr key={c.id}><td>{c.name}</td><td>{c.characteristic}{num(c.rated, 0)}</td><td>{num(c.area, 1)} / {num(c.length, 0)}</td><td>{num(c.rpe)}</td><td>{num(c.riso, 1)}</td><td>{num(c.zs)}{e.zsLimit !== null ? ` (${fmt(e.zsLimit, 2)})` : ''}</td><td>{e.ik !== null ? fmt(e.ik, 0) : '–'}</td><td>{num(c.rcdRated, 0)}</td><td>{num(c.rcdTime, 0)}</td><td>{num(c.rcdCurrent, 0)}</td><td><strong>{{ io: 'i. O.', nio: 'n. i. O.', offen: 'unvollständig' }[circuitVerdict(c, p.limits, tt).verdict]}</strong></td></tr>; })}</tbody>
          </table>
          <table className="list print-only">
            <thead><tr><th>Stromkreis</th><th>Weitere Prüfschritte (Messwert · Grenzwert · Ergebnis)</th></tr></thead>
            <tbody>{p.circuits.map((c) => { const extra = guideSteps(c, p.limits, tt).flatMap((st) => st.rows).filter((r) => ['voltage', 'polarity', 'drop', 'rcdButton', 'touch', 'ra', 'funktion'].includes(r.key) && r.verdict !== 'offen'); return extra.length ? <tr key={c.id}><td>{c.name}</td><td>{extra.map((r) => `${r.label}: ${r.measured} (${r.limit}) ${r.verdict === 'io' ? 'i. O.' : 'n. i. O.'}`).join(' · ')}</td></tr> : null; })}</tbody>
          </table>
          <p className="muted small">✓ / ✗ = Messwert innerhalb bzw. außerhalb des eingestellten Grenzwerts. Zs-Grenze = {fmt(p.limits.zsFactor, 3)} · {fmt(p.limits.u0, 0)} V / (k · In) mit k = 5 / 10 / 20 für B / C / D; „≈“ bei R PE ist der rechnerische Leiterwiderstand L / (56 · A) als Plausibilitätshilfe. Leere Felder = nicht gemessen.</p>
        </Card>

        <Card title={stepTitle(4, 'Beurteilung')}>
          <Field label="Bemerkungen und Mängel"><textarea className="no-print" rows={3} value={p.notes} onChange={(e) => set({ notes: e.target.value })} /><span className="print-only pre">{p.notes || '–'}</span></Field>
          <Field label="Gesamtbeurteilung durch den Prüfer">
            <select className="no-print" value={p.result} onChange={(e) => set({ result: e.target.value as Inspection['result'] })}>{(Object.keys(RESULT) as Inspection['result'][]).map((k) => <option key={k} value={k}>{RESULT[k]}</option>)}</select>
            <strong className="print-only">{RESULT[p.result]}</strong>
          </Field>
          {(() => { const bad = verdicts.filter((x) => x.verdict === 'nio').length, open = verdicts.filter((x) => x.verdict === 'offen').length; const sug: Inspection['result'] = bad ? 'mit' : open ? '' : 'ohne'; return (
            <p className="small no-print" data-suggestion>Aus den Messwerten: {verdicts.length - bad - open} Stromkreis(e) i. O., {bad} n. i. O., {open} unvollständig.{sug && p.result !== sug ? <> <button type="button" className="btn small" onClick={() => set({ result: sug })}>Vorschlag „{RESULT[sug].split(' (')[0]}“ übernehmen</button></> : null} Die Sichtprüfung und das Gesamturteil bleiben Sache des Prüfers.</p>
          ); })()}
          {p.result === 'ohne' && sum.fail > 0 && <Notice kind="warn">Es gibt {sum.fail} Stromkreis(e) mit Messwerten außerhalb der eingestellten Grenzwerte – bitte prüfen, ob „ohne Mängel“ zutrifft.</Notice>}
          <div className="signature print-only"><span>Ort, Datum</span><span>Unterschrift Prüfer</span></div>
          <div className="row-actions no-print">
            <select value={p.assetId} aria-label="Anlage im Inventar" style={{ width: 'auto' }} onChange={(e) => { set({ assetId: e.target.value }); setSaved(false); }}><option value="">– Anlage im Inventar wählen –</option>{plants.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select>
            <button className="btn" disabled={!p.assetId || saved} onClick={() => {
              // Verknüpfung Prüfung → Anlagenhistorie
              addLog(p.assetId, { date: p.date, type: 'pruefung', text: `${KIND_LABELS[p.kind]}: ${p.title} – ${RESULT[p.result]}`, measurements: `${p.circuits.length} Stromkreise: ${sum.ok} innerhalb, ${sum.fail} außerhalb, ${sum.incomplete} unvollständig`, cost: 0, by: p.inspector, open: p.result === 'mit' || p.result === 'nicht' || undefined });
              setSaved(true);
            }}><Save size={16} /> {saved ? 'In der Historie vermerkt' : 'In der Anlagenhistorie vermerken'}</button>
          </div>
        </Card>
      </section>
    </>
  );
}

export default function InspectionPage() {
  const list = useInspections();
  const [params, setParams] = useSearchParams();
  const [title, setTitle] = useState('');
  const sel = list.find((p) => p.id === params.get('id'));
  if (sel) return (<><div className="no-print"><PageHeader moduleId="pruefung" title={sel.title} subtitle="Elektro-Messprotokoll" /></div><Detail p={sel} onBack={() => setParams({})} /></>);
  return (
    <>
      <PageHeader moduleId="pruefung" title="Elektroprüfung" subtitle="Sichtprüfung und Messwerte je Stromkreis dokumentieren, auswerten und drucken" />
      <Notice kind="warn">Für Elektrofachkräfte. Die App dokumentiert und rechnet nach – sie prüft nicht und stellt keine Bescheinigung aus.</Notice>
      <Card>
        <form className="savebar" onSubmit={(e) => { e.preventDefault(); const p = addInspection(title); setTitle(''); setParams({ id: p.id }); }}>
          <input type="text" value={title} placeholder="Neues Messprotokoll – Bezeichnung, z. B. UV Wohnung 3" aria-label="Bezeichnung des neuen Protokolls" onChange={(e) => setTitle(e.target.value)} />
          <button className="btn primary" type="submit"><Plus size={16} /> Protokoll</button>
        </form>
        {list.length === 0 && <p className="muted">Noch keine Protokolle.</p>}
        <ul className="plain-list">
          {list.map((p) => { const s = summary(p.circuits, p.limits); return (
            <li key={p.id}>
              <button className="linklike grow" onClick={() => setParams({ id: p.id })}><strong>{p.title}</strong><span className="small muted">{KIND_LABELS[p.kind]} · {day(p.date)} · {p.circuits.length} Stromkreise{p.object ? ` · ${p.object}` : ''}</span></button>
              {s.fail > 0 && <span className="badge bad">{s.fail} außerhalb</span>}
              <span className={`badge ${p.result === 'ohne' ? 'good' : p.result ? 'bad' : ''}`}>{p.result ? RESULT[p.result].split(' (')[0].split(' –')[0] : 'offen'}</span>
              <span className="row-actions">
                <button className="btn icon ghost" title="Als Vorlage für die nächste Prüfung kopieren (ohne Messwerte)" aria-label="Als Vorlage kopieren" onClick={() => duplicateInspection(p.id)}><Copy size={16} /></button>
                <button className="btn icon ghost" aria-label="Protokoll löschen" onClick={() => { if (confirm(`Protokoll „${p.title}“ löschen?`)) removeInspection(p.id); }}><Trash2 size={16} /></button>
              </span>
            </li>
          ); })}
        </ul>
      </Card>
    </>
  );
}
