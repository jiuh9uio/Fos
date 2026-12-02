import { useMemo, useRef, useState } from 'react';
import { FileUp, Undo2 } from 'lucide-react';
import { buildImport, findHeaderRow, guessMapping, IMPORT_FIELDS, type Mapping } from '../../calc/inventoryImport';
import { readTableFile } from '../../core/tableFile';
import { addAsset, KIND_LABEL, removeAsset, useAssetDb, type AssetKind } from '../../store/assets';
import { Card, Field, Notice } from '../../ui/components';

const MAX_ROWS = 2000;

/** Geräteliste aus Excel/CSV übernehmen (z. B. aus PRO360 gespeichert): Datei wählen → Spalten prüfen → Vorschau → übernehmen. */
export function ImportList({ kind, onClose, onOpen }: { kind: AssetKind; onClose: () => void; onOpen: (id: string) => void }) {
  const db = useAssetDb();
  const file = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState('');
  const [header, setHeader] = useState(0);
  const [map, setMap] = useState<Mapping>({});
  const [err, setErr] = useState<string | null>(null);
  const [allSystem, setAllSystem] = useState('');
  const [done, setDone] = useState<{ ids: string[]; first: string } | null>(null);

  const load = async (f: File) => {
    setErr(null); setDone(null);
    try {
      const r = await readTableFile(f.name, new Uint8Array(await f.arrayBuffer()));
      if (r.length < 2) throw new Error('In der Datei stehen keine Zeilen mit Geräten.');
      if (r.length > MAX_ROWS + 10) throw new Error(`Die Liste hat mehr als ${MAX_ROWS} Zeilen. Bitte aufteilen.`);
      const h = findHeaderRow(r);
      setRows(r); setFileName(f.name); setHeader(h); setMap(guessMapping(r[h]));
    } catch (e) {
      setRows(null);
      setErr(e instanceof Error ? e.message : 'Die Datei konnte nicht gelesen werden.');
    }
  };

  const items = useMemo(() => (rows ? buildImport(rows, header, map, db.assets, kind) : []), [rows, header, map, db.assets, kind]);
  const take = items.filter((i) => !i.skip);
  const skipped = items.filter((i) => i.skip && i.skip !== 'leere Zeile');
  const cols = rows ? Math.max(...rows.slice(header, header + 20).map((r) => r.length)) : 0;
  const head = rows?.[header] ?? [];
  const sample = (i: number) => rows?.slice(header + 1).find((r) => (r[i] ?? '').trim())?.[i] ?? '';
  const nothingMapped = map.name === undefined && map.model === undefined && map.type === undefined;

  const run = () => {
    const sys = allSystem.trim();
    const cordless = (e: (typeof take)[number]['extra']) => e.category === 'Akku' || e.category === 'Ladegerät' || e.power === 'akku';
    const ids = take.map((i) => addAsset(kind, i.name, null, sys && !i.extra.batterySystem && cordless(i.extra) ? { ...i.extra, batterySystem: sys } : i.extra).id);
    setDone({ ids, first: ids[0] });
    setRows(null);
  };

  return (
    <Card title="Liste importieren (Excel oder CSV)" actions={<button className="btn ghost" onClick={onClose}>Schließen</button>}>
      <div data-import-list>
        {!rows && !done && (
          <>
            <p>Eine Geräteliste übernehmen – zum Beispiel aus <strong>PRO360</strong> (dort als Excel- oder CSV-Datei speichern), aus Excel oder einem anderen Programm.</p>
            <p className="row-actions">
              <button className="btn primary" data-import-pick onClick={() => file.current?.click()}><FileUp size={16} /> Datei wählen (.xlsx oder .csv)</button>
            </p>
            <input ref={file} type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden data-import-file onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void load(f); }} />
            <p className="muted small">Das Dateiformat von PRO360 ist nicht öffentlich beschrieben. Deshalb schlägt die App vor, welche Spalte was ist – du prüfst es vor dem Übernehmen. Nichts wird überschrieben; Geräte mit gleicher Seriennummer werden übersprungen.</p>
          </>
        )}
        {err && <Notice kind="error">{err}</Notice>}

        {rows && (
          <>
            <p className="small">Datei: <strong>{fileName}</strong> · {rows.length - header - 1} Zeilen unter der Überschrift</p>
            <Field label="Überschriften stehen in Zeile">
              <select value={header} aria-label="Zeile mit Überschriften" onChange={(e) => { const h = Number(e.target.value); setHeader(h); setMap(guessMapping(rows[h])); }}>
                {rows.slice(0, 10).map((r, i) => <option key={i} value={i}>Zeile {i + 1}: {r.filter(Boolean).slice(0, 4).join(' | ').slice(0, 60)}</option>)}
              </select>
            </Field>
            <p className="field-label">Welche Spalte ist was? (Vorschlag der App – bitte prüfen)</p>
            <div className="form-grid" data-import-mapping>
              {IMPORT_FIELDS.map((f) => (
                <Field key={f.id} label={f.label} help={map[f.id] !== undefined && sample(map[f.id]!) ? `z. B. „${sample(map[f.id]!).slice(0, 40)}“` : undefined}>
                  <select value={map[f.id] ?? ''} aria-label={`Spalte für ${f.label}`} data-map={f.id} onChange={(e) => setMap({ ...map, [f.id]: e.target.value === '' ? undefined : Number(e.target.value) } as Mapping)}>
                    <option value="">– nicht übernehmen –</option>
                    {Array.from({ length: cols }, (_, i) => <option key={i} value={i}>{head[i]?.trim() || `Spalte ${i + 1}`}</option>)}
                  </select>
                </Field>
              ))}
            </div>
            {nothingMapped && <Notice kind="warn">Bitte mindestens die Spalte für „Bezeichnung“ oder „Modell“ wählen – sonst haben die Geräte keinen Namen.</Notice>}

            <p className="field-label">Vorschau</p>
            <div className="table-wrap">
              <table className="list" data-import-preview>
                <thead><tr><th>Zeile</th><th>Bezeichnung</th><th>Marke</th><th>Modell</th><th>Seriennr.</th>{kind === 'werkzeug' && <th>Art</th>}<th>Hinweis</th></tr></thead>
                <tbody>
                  {items.filter((i) => i.skip !== 'leere Zeile').slice(0, 12).map((i) => (
                    <tr key={i.line} className={i.skip ? 'muted' : ''}>
                      <td>{i.line}</td><td>{i.name}</td><td>{i.extra.manufacturer}</td><td>{i.extra.model}</td><td>{i.extra.serial}</td>
                      {kind === 'werkzeug' && <td>{i.skip ? '' : i.extra.category}</td>}
                      <td className="small">{i.skip ? `wird übersprungen: ${i.skip}` : i.notes.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {items.filter((i) => i.skip !== 'leere Zeile').length > 12 && <p className="muted small">… und {items.filter((i) => i.skip !== 'leere Zeile').length - 12} weitere Zeilen.</p>}
            {kind === 'werkzeug' && <p className="muted small">Akku oder Ladegerät erkennt die App am Wort in der Bezeichnung („Akku 18 V 5,0 Ah“, „Ladegerät“); „Akku-…“ wird Elektrowerkzeug mit Akku, alles andere „Sonstiges“. Kategorie und Akku-System lassen sich danach beim Gerät ändern.</p>}
            {kind === 'werkzeug' && map.batterySystem === undefined && (
              <Field label="Akku-System für alle Akkus, Ladegeräte und Akku-Werkzeuge dieser Liste (optional)" help="Nur ausfüllen, wenn alles zum selben System gehört, z. B. „Bosch Professional 18 V“.">
                <input type="text" value={allSystem} data-import-system placeholder="z. B. Bosch Professional 18 V" onChange={(e) => setAllSystem(e.target.value)} />
              </Field>
            )}
            <div className="row-actions">
              <button className="btn primary" data-import-run disabled={take.length === 0 || nothingMapped} onClick={run}>{take.length === 1 ? '1 Eintrag' : `${take.length} Einträge`} als {KIND_LABEL[kind]} übernehmen</button>
              <button className="btn ghost" onClick={() => setRows(null)}>Andere Datei</button>
            </div>
            {skipped.length > 0 && <p className="small" data-import-skipped>{skipped.length} Zeile(n) werden übersprungen (schon im Inventar oder doppelt in der Liste).</p>}
          </>
        )}

        {done && (
          <Notice kind="ok">
            <span data-import-done>{done.ids.length === 1 ? '1 Eintrag' : `${done.ids.length} Einträge`} übernommen.</span>{' '}
            {done.first && <button className="linklike" onClick={() => onOpen(done.first)}>Ersten ansehen</button>}{' '}
            <button className="btn small" data-import-undo onClick={() => { if (confirm(`Die ${done.ids.length} eben übernommenen Einträge wieder löschen?`)) { done.ids.forEach(removeAsset); setDone(null); } }}><Undo2 size={14} /> Rückgängig</button>
          </Notice>
        )}
      </div>
    </Card>
  );
}
