import { useMemo, useState } from 'react';
import { Copy, Share2 } from 'lucide-react';
import type { CabinetInput, CabinetResult } from '../calc/cabinet';
import { CABINET_SHOP_DEFAULTS, cabinetShopping, shopText, type CabinetShopOptions } from '../calc/cabinetShopping';
import { CalcError, fmt } from '../core/num';
import { readJson, writeJson } from '../store/storage';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField } from '../ui/components';

const CHECK_KEY = 'wp.draft.korpus-haken';

/** Einkaufsliste zum Korpus: Rohplatten, Kantenband, Beschläge – abhakbar, kopier- und teilbar. */
export function CabinetShop({ input, result, material, backMaterial }: { input: CabinetInput; result: CabinetResult; material: string; backMaterial: string }) {
  const { state: o, patch } = useModuleState<CabinetShopOptions>('moebelbau-einkauf', CABINET_SHOP_DEFAULTS);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(readJson<string[]>(CHECK_KEY, [])));
  const [msg, setMsg] = useState('');
  const res = useMemo(() => {
    try {
      return { value: cabinetShopping(input, result, o, material, backMaterial), error: '' };
    } catch (e) {
      if (e instanceof CalcError) return { value: null, error: e.message };
      throw e;
    }
  }, [input, result, o, material, backMaterial]);
  const toggle = (k: string) => setChecked((c) => {
    const n = new Set(c);
    if (!n.delete(k)) n.add(k);
    writeJson(CHECK_KEY, [...n]);
    return n;
  });
  const title = `${o.qty > 1 ? `${o.qty} × ` : ''}Korpus ${fmt(input.width, 0)} × ${fmt(input.height, 0)} × ${fmt(input.depth, 0)} mm`;
  const text = res.value ? shopText(title, res.value.items) : '';
  const groups = res.value ? [...new Set(res.value.items.map((i) => i.group))] : [];
  return (
    <Card title="Einkaufsliste" className="shop-card" actions={res.value && <span className="no-print row-actions">
      <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setMsg('Liste kopiert.'); } catch { setMsg('Kopieren nicht möglich.'); } }}><Copy size={16} /> Kopieren</button>
      {typeof navigator.share === 'function' && <button className="btn" onClick={() => { navigator.share({ title, text }).catch(() => {}); }}><Share2 size={16} /> Teilen</button>}
    </span>}>
      <div className="form-grid no-print">
        <NumField label="Anzahl gleicher Korpusse" value={o.qty} onChange={(v) => patch({ qty: v })} />
        <NumField label={`Rohplatte ${material}: Länge`} length value={o.boardLength} onChange={(v) => patch({ boardLength: v })} />
        <NumField label="Breite" length value={o.boardWidth} onChange={(v) => patch({ boardWidth: v })} />
        {input.backType !== 'ohne' && <>
          <NumField label={`Rohplatte ${backMaterial}: Länge`} length value={o.backLength} onChange={(v) => patch({ backLength: v })} />
          <NumField label="Breite" length value={o.backWidth} onChange={(v) => patch({ backWidth: v })} />
        </>}
      </div>
      <details className="advanced no-print">
        <summary>Säge, Kantenzuschlag, Beschläge</summary>
        <div className="form-grid">
          <NumField label="Schnittfuge" length value={o.kerf} onChange={(v) => patch({ kerf: v })} />
          <NumField label="Besäumzugabe je Kante" length value={o.trim} onChange={(v) => patch({ trim: v })} />
          <NumField label="Zuschlag Kantenband" unit="%" value={o.edgeWastePercent} onChange={(v) => patch({ edgeWastePercent: v })} />
          <NumField label="Verbinder je Eckverbindung" value={o.connectorsPerJoint} onChange={(v) => patch({ connectorsPerJoint: v })} />
          <NumField label="Scharniere je Tür" value={o.hingesPerDoor} onChange={(v) => patch({ hingesPerDoor: v })} help="0 = Vorschlag nach Türhöhe" />
        </div>
      </details>
      {res.error && <Errors errors={[res.error]} />}
      {res.value && (
        <>
          <p className="print-only"><strong>{title}</strong></p>
          {msg && <Notice kind="ok">{msg}</Notice>}
          {groups.map((g) => (
            <div key={g} className="shop-group">
              <h4>{g}</h4>
              <ul className="shop-list">
                {res.value!.items.filter((i) => i.group === g).map((i) => (
                  <li key={i.key} data-item={i.key} className={checked.has(i.key) ? 'got' : ''} onClick={() => toggle(i.key)}>
                    <input type="checkbox" className="no-print" checked={checked.has(i.key)} aria-label={`${i.name} besorgt`} onChange={() => toggle(i.key)} onClick={(e) => e.stopPropagation()} />
                    <span className="shop-qty">{fmt(i.qty, 2)} <small>{i.unit}</small></span>
                    <span className="grow"><strong>{i.name}</strong><span className="muted small">{i.detail}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {res.value.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
          <p className="muted small">Die Plattenzahl stammt aus dem Zuschnittoptimierer (durchgehende Sägeschnitte, Faserrichtung beachtet). Nicht enthalten: Leim, Schrauben für Beschläge, Sockelfüße, Schubkästen und Kleinteile.</p>
        </>
      )}
    </Card>
  );
}
