import { useState } from 'react';
import { MILL_CALCS, SAW_CALCS } from '../calc/machining';
import { MATERIALS } from '../data/materialsDb';
import { TOOTH_FORMS } from '../data/normsData';
import { useModuleState } from '../store/useModuleState';
import { CalcCollection, type CollectionState } from '../ui/CalcCollection';
import { Card, Field, Notice, PageHeader, SaveBar } from '../ui/components';
import { useCalcParam } from '../ui/useCalcParam';
import { MeshPortrait } from '../ui/BitPortrait';
import { buildCutter, buildSawBlade, CUTTER_LABEL, type CutterKind } from '../ui/parts';

const CUTTER_PICS = Object.fromEntries((Object.keys(CUTTER_LABEL) as CutterKind[]).map((k) => [k, buildCutter(k)])) as Record<CutterKind, ReturnType<typeof buildCutter>>;

const CUTTERS: [string, string, string][] = [
  ['Nutfräser', 'Nuten, Falze, Schlitze, Ausfräsungen', 'in mehreren Zustellungen arbeiten; Grundschneide nötig zum Eintauchen'],
  ['Bündigfräser', 'Kanten bündig zu Schablone oder Trägerplatte fräsen', 'Anlaufring oben oder unten; mit dem Faserverlauf bergab fräsen, sonst Ausriss'],
  ['Abrundfräser', 'Kanten runden (Viertelstab)', 'Radius in ein bis zwei Durchgängen; Hirnholz zuerst fräsen'],
  ['Fasenfräser', 'Fasen, meist 45°', 'Fasenbreite über die Frästiefe einstellen'],
  ['Falzfräser', 'Falze mit Anlaufring; Falztiefe über Ringdurchmesser', 'tiefe Falze in mehreren Durchgängen'],
  ['Profilfräser', 'Zierprofile, Konterprofile', 'großer Durchmesser – nur im Frästisch, Drehzahl reduzieren'],
  ['Scheibennutfräser', 'Nuten in Kanten, z. B. für Federn oder Dichtungen', 'Nuttiefe über den Anlaufring; Werkstück sicher führen'],
];

/** Verbreitete Drehzahlempfehlung für Oberfräsen nach Fräserdurchmesser – Herstellerangaben weichen ab. */
const ROUTER_RPM: [string, string][] = [['bis 25 mm', 'bis 24 000 1/min'], ['25–50 mm', 'bis 18 000 1/min'], ['50–65 mm', 'bis 16 000 1/min'], ['65–90 mm', 'bis 12 000 1/min']];

function MaterialHint({ mode }: { mode: 'milling' | 'sawing' }) {
  const [id, setId] = useState('siebdruck');
  const m = MATERIALS.find((x) => x.id === id) ?? MATERIALS[0];
  return (
    <Card title={mode === 'milling' ? 'Werkstoffhinweise zum Fräsen' : 'Werkstoffhinweise zum Sägen'}>
      <div className="form-grid">
        <Field label="Werkstoff">
          <select value={m.id} onChange={(e) => setId(e.target.value)}>
            {MATERIALS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
      </div>
      <p><strong>{m.name}:</strong> {m[mode]}</p>
      {m.notes.length > 0 && <ul>{m.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      <p className="muted small">Werkstattempfehlungen aus der Materialdatenbank – Angaben von Werkzeug- und Plattenhersteller haben Vorrang.</p>
    </Card>
  );
}

function Machining({ moduleId, mode }: { moduleId: string; mode: 'milling' | 'sawing' }) {
  const calcs = mode === 'milling' ? MILL_CALCS : SAW_CALCS;
  const { state, patch } = useModuleState<CollectionState>(moduleId, { calcId: calcs[0].id, values: {} });
  useCalcParam(calcs, (calcId) => patch({ calcId }));
  return (
    <>
      {mode === 'milling' ? (
        <PageHeader moduleId={moduleId} title="Frästechnik" subtitle="Drehzahl, Zahnvorschub, Zustellung und Bearbeitungszeit für Oberfräse und Tischfräse" />
      ) : (
        <PageHeader moduleId={moduleId} title="Sägetechnik" subtitle="Schnittgeschwindigkeit, Zahnteilung, Zähne im Eingriff, Fugenverlust und Gehrungslängen" />
      )}
      <Notice kind="warn">
        {mode === 'milling'
          ? 'Die auf dem Werkzeug angegebene Höchstdrehzahl (n max) darf nie überschritten werden. Herstellerangaben und Werkzeugkennzeichnung (z. B. MAN für Handvorschub) haben Vorrang vor allen Richtwerten.'
          : 'Höchstdrehzahl des Sägeblatts und Maschinenangaben haben Vorrang. Spaltkeil, Schutzhaube und Schiebestock verwenden.'}
      </Notice>
      <CalcCollection moduleId={moduleId} calcs={calcs} state={state} patch={patch} />
      <SaveBar moduleId={moduleId} defaultTitle={calcs.find((c) => c.id === state.calcId)?.title ?? (mode === 'milling' ? 'Fräsen' : 'Sägen')} input={state} />
      <MaterialHint mode={mode} />
      {mode === 'milling' ? (
        <>
          <Card title="Drehzahl an der Oberfräse nach Fräserdurchmesser">
            <table className="list"><thead><tr><th>Fräserdurchmesser</th><th>Drehzahl</th></tr></thead><tbody>{ROUTER_RPM.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td></tr>)}</tbody></table>
            <p className="muted small">Verbreitete Empfehlung von Fräserherstellern, hier nicht verifiziert. Maßgeblich ist die Tabelle des jeweiligen Herstellers; große Fräser nur im Frästisch.</p>
          </Card>
          <Card title="Fräsertypen">
            <div className="part-grid cutters">{(Object.keys(CUTTER_LABEL) as CutterKind[]).map((k) => <figure key={k} className="part-card" data-cutter={k}><div className="part-pic"><MeshPortrait sweeps={CUTTER_PICS[k]} label={`Bild: ${CUTTER_LABEL[k]}`} kind={k} /></div><figcaption><strong>{CUTTER_LABEL[k]}</strong></figcaption></figure>)}</div>
            <div className="table-wrap"><table className="list"><thead><tr><th>Fräser</th><th>Einsatz</th><th>Hinweis</th></tr></thead><tbody>{CUTTERS.map((c) => <tr key={c[0]}><td><strong>{c[0]}</strong></td><td>{c[1]}</td><td className="muted small">{c[2]}</td></tr>)}</tbody></table></div>
            <p className="muted small">Im Gegenlauf fräsen (Vorschub gegen die Drehrichtung der Schneide). Gleichlauf nur mit maschinellem Vorschub – von Hand reißt die Fräse das Werkstück mit.</p>
          </Card>
        </>
      ) : (
        <>
          <Card title="Zahnformen – Auswahlhilfe">
            <div className="part-grid cutters">{[[24, 'Wenige Zähne', 'Längsschnitt in Massivholz'], [48, 'Mittlere Zähnezahl', 'Universal, Quer- und Plattenschnitt'], [60, 'Viele Zähne', 'Feine Schnitte, beschichtete Platten']].map(([z, t, u]) => <figure key={z} className="part-card" data-blade={z}><div className="part-pic"><MeshPortrait sweeps={buildSawBlade(z as number)} label={`Bild: Sägeblatt mit ${z} Zähnen`} kind="saegeblatt" /></div><figcaption><strong>{t}</strong><span className="muted small">{z} Zähne – {u}</span></figcaption></figure>)}</div>
            <div className="table-wrap"><table className="list"><thead><tr><th>Zahnform</th><th>Merkmal</th><th>Einsatz</th></tr></thead><tbody>{TOOTH_FORMS.map((t) => <tr key={t[0]}><td><strong>{t[0]}</strong></td><td>{t[1]}</td><td>{t[2]}</td></tr>)}</tbody></table></div>
            <p className="muted small">Faustregel Zähnezahl: wenige Zähne für Längsschnitte in dickem Massivholz, viele Zähne für Querschnitte, Platten und dünnes Material. Kontrolle mit dem Rechner „Zähne im Eingriff“.</p>
          </Card>
          <Card title="Maschinen im Überblick">
            <ul>
              <li><strong>Tisch- und Formatkreissäge:</strong> Blatt nur wenig über das Werkstück stellen; Sichtseite nach oben.</li>
              <li><strong>Hand- und Tauchkreissäge:</strong> Zähne schneiden von unten nach oben – Sichtseite nach unten, Führungsschiene mit Splitterschutz.</li>
              <li><strong>Kapp- und Zugsäge:</strong> Blatt mit negativem Spanwinkel; Werkstück fest am Anschlag.</li>
              <li><strong>Bandsäge:</strong> Bandbreite nach Kurvenradius, Zahnteilung nach Werkstückdicke; Bandführung dicht über dem Werkstück.</li>
              <li><strong>Stichsäge:</strong> Standardblätter schneiden im Aufwärtshub – Sichtseite nach unten oder Blatt mit umgekehrter Verzahnung; Pendelhub für schnelle, grobe Schnitte.</li>
            </ul>
            <p className="muted small">Gehrungs- und Schifterwinkel: Modul „Geometrie“.</p>
          </Card>
        </>
      )}
    </>
  );
}

export function MillingPage() { return <Machining moduleId="fraesen" mode="milling" />; }
export function SawingPage() { return <Machining moduleId="saegen" mode="sawing" />; }
