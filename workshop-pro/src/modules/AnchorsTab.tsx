import { useState } from 'react';
import { plugMounting, suitableAnchors } from '../calc/anchors';
import { CalcError, fmt } from '../core/num';
import { ANCHOR_CHECKED, ANCHOR_NOTE, ANCHOR_TYPES, LOAD_LABEL, PLUG_SCREW, SUBSTRATES, type LoadClass, type Substrate } from '../data/anchorData';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField, SelectField, Stat, Steps } from '../ui/components';
import { WebLookup } from '../ui/WebLookup';
import { AnchorAdvisor } from './AnchorAdvisor';

interface AnchorState { substrate: Substrate; load: LoadClass; plug: number; plugLength: number; screw: number; fixture: number; nonBearing: number }
const DEFAULTS: AnchorState = { substrate: 'beton', load: 'mittel', plug: 8, plugLength: 40, screw: 5, fixture: 19, nonBearing: 0 };

export function AnchorsTab() {
  const { state: s, patch } = useModuleState<AnchorState>('duebel', DEFAULTS);
  const [q, setQ] = useState('');
  const sub = SUBSTRATES.find((x) => x.id === s.substrate)!;
  const hits = suitableAnchors(s.substrate, s.load);
  let r: ReturnType<typeof plugMounting> | null = null;
  let error: string | null = null;
  try { r = plugMounting(s); } catch (e) { if (e instanceof CalcError) error = e.message; else throw e; }
  const needle = q.trim().toLowerCase();
  const list = ANCHOR_TYPES.filter((a) => !needle || [a.name, a.principle, ...a.notes, ...a.products.map((p) => `${p.brand} ${p.name}`)].join(' ').toLowerCase().includes(needle));
  return (
    <>
      <AnchorAdvisor />
      <Notice kind="warn">{ANCHOR_NOTE}</Notice>
      <Card title="Alle Dübelarten nach Untergrund (herstellerneutral)">
        <div className="form-grid">
          <SelectField<Substrate> label="Untergrund" value={s.substrate} onChange={(v) => patch({ substrate: v })} options={SUBSTRATES.map((x) => ({ value: x.id, label: x.label }))} />
          <SelectField<LoadClass> label="Last" value={s.load} onChange={(v) => patch({ load: v })} options={(Object.keys(LOAD_LABEL) as LoadClass[]).map((l) => ({ value: l, label: LOAD_LABEL[l] }))} />
        </div>
        <p className="muted small">Untergrund erkennen: {sub.hint}</p>
        {hits.length === 0 ? (
          <Notice kind="warn">Für diese Kombination ist keine Dübelart hinterlegt. {s.load === 'schwer' ? 'Schwere Lasten gehören nicht in diesen Untergrund – in der tragenden Konstruktion dahinter verankern oder durchgehend befestigen.' : 'Befestigung im tragenden Untergrund dahinter prüfen.'}</Notice>
        ) : (
          <ul className="plain-list">{hits.map((a) => <li key={a.id}><div className="grow"><strong>{a.name}</strong><span className="small">{a.principle}</span><span className="small muted">Beispiele: {a.products.map((p) => `${p.brand} ${p.name}`).join(' · ')}</span></div></li>)}</ul>
        )}
        {s.load === 'schwer' && <Notice kind="warn">Sicherheitsrelevante Befestigungen nur mit zugelassenem System nach dessen Zulassung montieren und bemessen (Herstellersoftware bzw. Fachplaner).</Notice>}
      </Card>

      <Card title="Bohrloch und Schraubenlänge beim Kunststoffdübel">
        <div className="form-grid">
          <SelectField label="Dübeldurchmesser" value={s.plug} onChange={(v) => patch({ plug: v })} options={PLUG_SCREW.map((p) => ({ value: p.plug, label: `${p.plug} mm` }))} />
          <NumField label="Dübellänge" unit="mm" value={s.plugLength} onChange={(v) => patch({ plugLength: v })} />
          <NumField label="Schraubendurchmesser" unit="mm" value={s.screw} onChange={(v) => patch({ screw: v })} />
          <NumField label="Dicke des Anbauteils" unit="mm" value={s.fixture} onChange={(v) => patch({ fixture: v })} />
          <NumField label="Putz / Fliesen / Dämmung" unit="mm" value={s.nonBearing} onChange={(v) => patch({ nonBearing: v })} help="nichttragende Schicht vor dem Untergrund" />
        </div>
        {error && <Errors errors={[error]} />}
        {r && (
          <>
            <div className="stats">
              <Stat primary label="Bohrer" value={`${fmt(r.drill, 1)} mm`} sub="= Dübeldurchmesser" />
              <Stat primary label="Bohrlochtiefe" value={`${fmt(r.drillDepth, 0)} mm`} sub={s.nonBearing > 0 ? 'ab Wandoberfläche, inkl. Putz' : 'Dübellänge + 10 mm'} />
              <Stat primary label="Schraubenlänge" value={r.screwLength ? `${r.screwLength} mm` : '–'} sub={`mindestens ${fmt(r.minScrew, 0)} mm`} />
              {r.screwRange && <Stat label="Übliche Schrauben" value={`${fmt(r.screwRange.min, 1)}–${fmt(r.screwRange.max, 1)} mm`} sub={r.screwFits ? 'passt' : 'außerhalb'} />}
            </div>
            {r.warnings.map((w, i) => <Notice key={i} kind="warn">{w}</Notice>)}
            <Steps formula={['Bohrlochtiefe = Dübellänge + 10 mm (+ nichttragende Schicht)', 'Schraubenlänge ≥ Dübellänge + Anbauteil + nichttragende Schicht + 1 × Schraubendurchmesser']} steps={[`Bohrlochtiefe = ${fmt(s.plugLength, 0)} + 10 + ${fmt(s.nonBearing, 0)} = ${fmt(r.drillDepth, 0)} mm`, `Schraubenlänge ≥ ${fmt(s.plugLength, 0)} + ${fmt(s.fixture, 0)} + ${fmt(s.nonBearing, 0)} + ${fmt(s.screw, 1)} = ${fmt(r.minScrew, 0)} mm`]} source="Verbreitete Herstellerregeln für Kunststoffdübel; die Angaben auf der Packung haben Vorrang." />
          </>
        )}
      </Card>

      <Card title={`Katalog (${ANCHOR_TYPES.length} Befestigungsarten)`}>
        <input type="search" value={q} placeholder="Art, Hersteller oder Produkt suchen, z. B. Bolzenanker, fischer, HUS …" aria-label="Dübelkatalog durchsuchen" onChange={(e) => setQ(e.target.value)} />
        {list.map((a) => (
          <details key={a.id} className="joint" open={list.length === 1}>
            <summary><strong>{a.name}</strong>{a.loads.map((l) => <span key={l} className="tag">{l}</span>)}</summary>
            <p>{a.principle}</p>
            <div className="joint-grid">
              <div><h4>Untergründe</h4><ul>{a.substrates.map((x) => <li key={x}>{SUBSTRATES.find((y) => y.id === x)!.label}</li>)}</ul></div>
              <div><h4>Montage</h4><ul>{a.mounting.map((m) => <li key={m}>{m}</li>)}</ul></div>
              <div><h4>Hinweise</h4><ul>{a.notes.map((m) => <li key={m}>{m}</li>)}</ul></div>
              <div><h4>Produktbeispiele</h4><ul>{a.products.map((p) => <li key={p.brand + p.name}>{p.brand} <strong>{p.name}</strong>{!p.verified && <span className="muted small"> *</span>}</li>)}</ul></div>
            </div>
          </details>
        ))}
        {list.length === 0 && <p className="muted">Nichts gefunden.</p>}
        <p className="muted small">Produktbezeichnungen der Hersteller zur Orientierung, Stand {ANCHOR_CHECKED}. Ohne Stern: in Hersteller- oder Händlerunterlagen wiedergefunden; mit *: aus Fachwissen, nicht nachgeprüft. Sortimente und Zulassungen ändern sich – vor dem Kauf den aktuellen Katalog des Herstellers prüfen.</p>
      </Card>
      <WebLookup title="Zulassung und Lastwerte beim Hersteller suchen" placeholder="Produkt, z. B. fischer FAZ II Plus 10, Hilti HST3 M12" suffix="ETA Zulassung Lastwerte Montageanleitung" presets={[{ label: 'fischer Katalog', query: 'fischer Befestigungssysteme Katalog Hauptkatalog', mode: 'pdf' }, { label: 'Hilti Technisches Handbuch', query: 'Hilti Technisches Handbuch Befestigungstechnik', mode: 'pdf' }, { label: 'Untergrund bestimmen', query: 'Baustoff erkennen Bohrprobe Bohrmehl Dübel Untergrund', mode: 'web' }]} />
    </>
  );
}
