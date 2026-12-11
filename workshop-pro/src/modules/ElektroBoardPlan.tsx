import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Wand2 } from 'lucide-react';
import { EMPTY_SPEC, USES, afddApplies, boardMaterial, boardShopItems, cableText, dropPercent, generateCircuits, planHints, useOf, type WizardSpec } from '../calc/boardPlan';
import { balance, circuitCurrent, type Board, type BoardPlan, type DbCircuit } from '../calc/distribution';
import { uid } from '../core/num';
import { CROSS_SECTIONS, LAYING_METHODS, type LayingMethod } from '../data/cableData';
import { EMPTY_PLAN, updateBoard } from '../store/distribution';
import { putOnShoppingList } from '../store/shopping';
import { Card, Field, Notice, NumInput } from '../ui/components';

const de = (v: number, d = 1) => (Number.isFinite(v) ? String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',') : '–');
const COUNTS: { key: 'sockets' | 'lights' | 'devices' | 'bath' | 'outdoor'; label: string; hint: string }[] = [
  { key: 'sockets', label: 'Steckdosen-Stromkreise', hint: 'z. B. je Raum oder Raumgruppe einer' },
  { key: 'lights', label: 'Licht-Stromkreise', hint: 'getrennt von den Steckdosen' },
  { key: 'devices', label: 'Einzelne Geräte', hint: 'Waschmaschine, Trockner, Geschirrspüler – je Gerät einer' },
  { key: 'bath', label: 'Bad', hint: 'Steckdosen und Geräte im Bad' },
  { key: 'outdoor', label: 'Außenbereich', hint: 'Außensteckdosen, Gartenlicht' },
];

/** Assistent: aus „wie viele Stromkreise wofür“ eine Stromkreisliste vorschlagen. */
export function BoardWizard({ board }: { board: Board }) {
  const [s, setS] = useState<WizardSpec>({ ...EMPTY_SPEC, method: board.plan?.method ?? 'C' });
  const [open, setOpen] = useState(board.circuits.length <= 1 && !board.circuits[0]?.name);
  const total = s.sockets + s.lights + s.devices + s.bath + s.outdoor + (s.herd ? 1 : 0);
  const blank = board.circuits.length === 1 && !board.circuits[0].name && !Number.isFinite(board.circuits[0].power);
  const run = () => {
    const start = blank ? 1 : board.circuits.length + 1;
    const made = generateCircuits(s, () => uid('sk'), start);
    updateBoard(board.id, (b) => ({ ...b, circuits: blank ? made : [...b.circuits, ...made], plan: { ...(b.plan ?? EMPTY_PLAN), method: s.method } }));
    setOpen(false);
  };
  if (!open) return <p className="row-actions no-print"><button type="button" className="btn" data-wizard-open onClick={() => setOpen(true)}><Wand2 size={16} /> Stromkreise vorschlagen lassen</button></p>;
  return (
    <Card title="Unterverteilung planen: Was soll dran?" className="no-print">
      <div data-board-wizard>
        <p className="small muted">Anzahl eintragen – das Programm legt die Stromkreise an, schlägt Sicherung, Querschnitt und FI-Zuordnung vor. Alles lässt sich danach in der Liste ändern.</p>
        <ul className="plain-list">
          {COUNTS.map((c) => (
            <li key={c.key} data-wizard-row={c.key}>
              <span className="grow"><strong>{c.label}</strong><br /><span className="small muted">{c.hint}</span></span>
              <span className="row-actions">
                <button type="button" className="btn icon small" aria-label={`${c.label} weniger`} disabled={!s[c.key]} onClick={() => setS({ ...s, [c.key]: s[c.key] - 1 })}><Minus size={16} /></button>
                <b aria-label={`Anzahl ${c.label}`} data-wizard-count={c.key}>{s[c.key]}</b>
                <button type="button" className="btn icon small" aria-label={`${c.label} mehr`} disabled={s[c.key] >= 40} onClick={() => setS({ ...s, [c.key]: s[c.key] + 1 })}><Plus size={16} /></button>
              </span>
            </li>
          ))}
        </ul>
        <label className="check"><input type="checkbox" checked={s.herd} data-wizard-herd onChange={(e) => setS({ ...s, herd: e.target.checked })} /> Herd oder Kochfeld mit Drehstrom-Anschluss</label>
        <label className="check"><input type="checkbox" checked={s.sleep} data-wizard-sleep onChange={(e) => setS({ ...s, sleep: e.target.checked })} /> Die Stromkreise versorgen Schlafräume (Hotelzimmer, Schlafzimmer) – AFDD für Steckdosen und Licht vormerken</label>
        <label className="check"><input type="checkbox" checked={s.rcd} data-wizard-rcd onChange={(e) => setS({ ...s, rcd: e.target.checked })} /> Mit FI-Schutzschalter (RCD 30 mA)</label>
        <div className="form-grid">
          {s.rcd && <Field label="Wie viele FI?" help="Auf mindestens zwei verteilt bleibt bei einer Auslösung ein Teil in Betrieb."><select aria-label="Anzahl FI" value={s.rcdCount} data-wizard-rcds onChange={(e) => setS({ ...s, rcdCount: Number(e.target.value) })}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>}
          <Field label="Wie werden die Leitungen verlegt?" help="Bestimmt, wie viel Strom ein Querschnitt tragen darf."><select aria-label="Verlegeart" value={s.method} data-wizard-method onChange={(e) => setS({ ...s, method: e.target.value as LayingMethod })}>{LAYING_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
        </div>
        <p className="row-actions">
          <button type="button" className="btn primary" data-wizard-run disabled={!total} onClick={run}><Wand2 size={16} /> {total} {total === 1 ? 'Stromkreis' : 'Stromkreise'} {blank ? 'anlegen' : 'dazu anlegen'}</button>
          <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Schließen</button>
        </p>
        <p className="small muted">Sicherungsgrößen der Vorschläge sind übliche Praxis (Richtwert): Steckdosen und Geräte B16, Licht B10, Herd 3 × B16. Die Leistung trägst du selbst ein.</p>
      </div>
    </Card>
  );
}

/** Zuleitung, Verlegeart und Anzugsmomente (vom Aufdruck der Geräte) – Angaben zum ganzen Verteiler. */
export function BoardSupply({ board }: { board: Board }) {
  const p = board.plan ?? EMPTY_PLAN;
  const set = (x: Partial<BoardPlan>) => updateBoard(board.id, (b) => ({ ...b, plan: { ...(b.plan ?? EMPTY_PLAN), ...x } }));
  return (
    <Card title="Zuleitung, Verlegeart, Anzugsmomente">
      <div className="form-grid" data-board-supply>
        <Field label="Zuleitung (Leitung)"><input type="text" aria-label="Zuleitung" placeholder="z. B. NYM-J 5 × 10" value={p.supplyCable} onChange={(e) => set({ supplyCable: e.target.value })} /></Field>
        <Field label="Querschnitt der Zuleitung"><select aria-label="Querschnitt der Zuleitung" value={Number.isFinite(p.supplyArea) ? p.supplyArea : ''} onChange={(e) => set({ supplyArea: e.target.value ? Number(e.target.value) : NaN })}><option value="">–</option>{CROSS_SECTIONS.map((a) => <option key={a} value={a}>{de(a)} mm²</option>)}</select></Field>
        <Field label="Vorsicherung"><NumInput ariaLabel="Vorsicherung" unit="A" allowEmpty value={p.supplyFuse} onChange={(v) => set({ supplyFuse: v })} /></Field>
        <Field label="Länge der Zuleitung"><NumInput ariaLabel="Länge der Zuleitung" unit="m" allowEmpty value={p.supplyLength} onChange={(v) => set({ supplyLength: v })} /></Field>
        <Field label="Verlegeart der abgehenden Leitungen"><select aria-label="Verlegeart der abgehenden Leitungen" value={p.method} data-plan-method onChange={(e) => set({ method: e.target.value as LayingMethod })}>{LAYING_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
      </div>
      <label className="check"><input type="checkbox" checked={p.wood} data-plan-wood onChange={(e) => set({ wood: e.target.checked })} /> Gebäude überwiegend aus brennbaren Baustoffen (z. B. Holzbau)</label>
      <h3 className="sub-h">Anzugsmomente der Klemmen</h3>
      <p className="small muted">Das Anzugsmoment steht auf dem Gerät oder im Datenblatt des Herstellers und ist je Fabrikat verschieden. Das Programm gibt keinen Wert vor – trag ihn hier ein, dann steht er im Plan.</p>
      <div className="form-grid" data-board-torque>
        <Field label="Leitungsschutzschalter"><input type="text" aria-label="Anzugsmoment Leitungsschutzschalter" placeholder="laut Aufdruck, in Nm" value={p.torqueLs} onChange={(e) => set({ torqueLs: e.target.value })} /></Field>
        <Field label="FI-Schutzschalter (RCD)"><input type="text" aria-label="Anzugsmoment RCD" placeholder="laut Aufdruck, in Nm" value={p.torqueRcd} onChange={(e) => set({ torqueRcd: e.target.value })} /></Field>
        <Field label="Reihen- und Hauptklemmen"><input type="text" aria-label="Anzugsmoment Klemmen" placeholder="laut Aufdruck, in Nm" value={p.torqueClamp} onChange={(e) => set({ torqueClamp: e.target.value })} /></Field>
      </div>
    </Card>
  );
}

/** Verlegeplan: je Stromkreis Schutz, Leitung, Länge, Strom, Spannungsfall – dazu Prüfhinweise und Materialliste. */
export function BoardPlanCard({ board }: { board: Board }) {
  const p = board.plan ?? EMPTY_PLAN, hints = planHints(board), mat = boardMaterial(board), b = balance(board.circuits);
  const apply = (id: string, fix: Partial<DbCircuit>) => updateBoard(board.id, (x) => ({ ...x, circuits: x.circuits.map((c) => (c.id === id ? { ...c, ...fix } : c)) }));
  const fixable = hints.filter((h) => h.fix && 'area' in h.fix);
  const [shopMsg, setShopMsg] = useState('');
  const torque = (v: string) => (v.trim() ? (/nm/i.test(v) ? v.trim() : `${v.trim()} Nm`) : 'laut Aufdruck auf dem Gerät');
  return (
    <Card title={`Verlegeplan ${board.name}`}>
      <div data-board-plan>
        <p className="small"><strong>Zuleitung:</strong> {[p.supplyCable.trim(), Number.isFinite(p.supplyArea) ? `${de(p.supplyArea)} mm²` : '', Number.isFinite(p.supplyFuse) ? `Vorsicherung ${de(p.supplyFuse, 0)} A` : '', Number.isFinite(p.supplyLength) ? `${de(p.supplyLength)} m` : ''].filter(Boolean).join(' · ') || 'noch nicht eingetragen'} · <strong>Verlegeart:</strong> {p.method}</p>
        <div className="table-wrap">
          <table className="grid" data-plan-table>
            <thead><tr><th>Nr.</th><th>Versorgt</th><th>Schutz</th><th>RCD</th><th>Außenleiter</th><th>Leitung</th><th>Länge</th><th>Strom</th><th>Spannungsfall</th></tr></thead>
            <tbody>{board.circuits.map((c) => { const du = dropPercent(c), i = circuitCurrent(c); return (
              <tr key={c.id} data-plan-row={c.id}>
                <td>{c.nr}</td>
                <td>{c.name || useOf(c.use)?.label || '–'}{c.sleep ? ' (Schlafraum)' : ''}</td>
                <td className="nowrap">{c.afdd && afddApplies(c) ? 'AFDD + ' : ''}{c.characteristic}{Number.isFinite(c.rated) ? c.rated : '?'}{c.kind === '3' ? ', 3-polig' : ''}</td>
                <td>{c.rcd.trim() || '–'}</td>
                <td>{c.kind === '3' ? 'L1 L2 L3' : c.phase === 'auto' ? b.assigned[c.id] ?? '–' : c.phase}</td>
                <td className="nowrap">{cableText(c)}</td>
                <td className="nowrap">{Number.isFinite(c.length) ? `${de(c.length!)} m` : '–'}</td>
                <td className="nowrap">{Number.isFinite(i) ? `${de(i)} A` : '–'}</td>
                <td className="nowrap">{Number.isFinite(du) ? `${de(du)} %` : '–'}</td>
              </tr>); })}</tbody>
          </table>
        </div>
        <p className="small"><strong>Anzugsmomente:</strong> Leitungsschutzschalter {torque(p.torqueLs)} · RCD {torque(p.torqueRcd)} · Klemmen {torque(p.torqueClamp)}</p>
        {hints.length > 0 && <>
          <h3 className="sub-h">Bitte prüfen ({hints.length})</h3>
          {fixable.length > 1 && <p className="row-actions no-print"><button type="button" className="btn small" data-plan-fix-all onClick={() => fixable.forEach((h) => apply(h.id, h.fix!))}>Alle {fixable.length} Querschnitt-Vorschläge übernehmen</button></p>}
          <div data-plan-hints>{hints.map((h, k) => <Notice key={h.id + k} kind={h.kind === 'warn' ? 'warn' : undefined}>{h.text}{h.fix && <> <button type="button" className="btn small no-print" data-plan-fix={h.id} onClick={() => apply(h.id, h.fix!)}>{'afdd' in h.fix ? 'AFDD einplanen' : 'übernehmen'}</button></>}</Notice>)}</div>
        </>}
        <h3 className="sub-h">Material</h3>
        {mat.lines.length ? <ul className="plain-list" data-plan-material>{mat.lines.map((l) => { const a = board.articles?.[l.name]; return <li key={l.name}><span><b>{l.qty} {l.unit}</b> {l.name}{(a?.maker || a?.nr) && <strong data-plan-article> · {[a.maker, a.nr].filter(Boolean).join(' ')}</strong>}{l.note && <span className="small muted"> – {l.note}</span>}</span></li>; })}</ul> : <p className="muted">Noch keine Stromkreise.</p>}
        {mat.lines.length > 0 && <p className="row-actions no-print"><button type="button" className="btn" data-board-shop onClick={() => { const items = boardShopItems(board); putOnShoppingList(`Verteiler ${board.name}`, 'verteiler', items); setShopMsg(`${items.length} ${items.length === 1 ? 'Position steht' : 'Positionen stehen'} auf dem Einkaufszettel „Verteiler ${board.name}“.`); }}>Auf den Einkaufszettel</button></p>}
        {shopMsg && <Notice kind="ok" onClose={() => setShopMsg('')}><span data-board-shop-msg>{shopMsg}</span> <Link to="/einkauf">Zum Einkaufszettel</Link></Notice>}
        {mat.lines.length > 0 && (
          <details className="advanced no-print" data-plan-articles>
            <summary>Hersteller und Artikelnummer eintragen</summary>
            <p className="small muted">Das Programm kennt keine Artikelnummern und schlägt keine vor. Trage ein, was du beim Großhandel oder im Katalog ausgesucht hast – es steht dann in der Liste und im Ausdruck.</p>
            <div className="table-wrap"><table className="list"><thead><tr><th>Teil</th><th>Hersteller</th><th>Artikelnummer</th></tr></thead><tbody>
              {mat.lines.map((l) => { const a = board.articles?.[l.name] ?? {}; const setA = (p: { maker?: string; nr?: string }) => updateBoard(board.id, (x) => ({ ...x, articles: { ...(x.articles ?? {}), [l.name]: { ...(x.articles?.[l.name] ?? {}), ...p } } })); return (
                <tr key={l.name}><td>{l.qty} {l.unit} {l.name}</td>
                  <td><input type="text" maxLength={40} aria-label={`Hersteller für ${l.name}`} placeholder="z. B. Marke" value={a.maker ?? ''} onChange={(e) => setA({ maker: e.target.value })} /></td>
                  <td><input type="text" maxLength={40} aria-label={`Artikelnummer für ${l.name}`} placeholder="vom Katalog abschreiben" value={a.nr ?? ''} onChange={(e) => setA({ nr: e.target.value })} /></td></tr>); })}
            </tbody></table></div>
          </details>
        )}
        <p className="small muted">Platz im Verteiler: mindestens {mat.units} Teilungseinheiten für Leitungsschutzschalter (1 je Pol) und RCD (4 je Gerät, 4-polig gerechnet) – dazu AFDD, Klemmen und Reserve.{mat.cableMissing > 0 && ` Bei ${mat.cableMissing} ${mat.cableMissing === 1 ? 'Stromkreis fehlt' : 'Stromkreisen fehlt'} die Länge – die Leitung dafür steht nicht in der Liste.`} Leitungslängen ohne Zuschlag für Verschnitt und Anschluss.</p>
        <Notice>Der Plan ist ein Vorschlag zum Vorbereiten. Querschnitte kommen aus der Tabelle für Kupfer/PVC bei 30 °C ohne Häufung; Häufung, Temperatur und Abschaltbedingung prüfst du mit dem Rechner <Link to="/elektro?reiter=leitung">Leitung</Link>. Errichten, Prüfen und Inbetriebnehmen ist Sache der Elektrofachkraft (Messung nach DIN VDE 0100-600).</Notice>
      </div>
    </Card>
  );
}

/** Zellen der Stromkreisliste: was dranhängt, Länge, AFDD/Schlafraum */
export function UseCell({ c, set }: { c: DbCircuit; set: (p: Partial<DbCircuit>) => void }) {
  return <select aria-label="Was hängt dran" value={c.use ?? ''} data-circuit-use onChange={(e) => set({ use: (e.target.value || undefined) as DbCircuit['use'] })}><option value="">–</option>{USES.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select>;
}
export function ExtraCell({ c, set }: { c: DbCircuit; set: (p: Partial<DbCircuit>) => void }) {
  return <span className="nowrap"><label className="check small" title="Fehlerlichtbogen-Schutzeinrichtung eingeplant"><input type="checkbox" checked={!!c.afdd} aria-label="AFDD" data-circuit-afdd onChange={(e) => set({ afdd: e.target.checked || undefined })} /> AFDD</label> <label className="check small" title="versorgt Schlafräume"><input type="checkbox" checked={!!c.sleep} aria-label="Schlafraum" data-circuit-sleep onChange={(e) => set({ sleep: e.target.checked || undefined })} /> Schlafraum</label></span>;
}
