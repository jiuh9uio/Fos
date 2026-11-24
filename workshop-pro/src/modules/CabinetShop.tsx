import { useMemo } from 'react';
import type { CabinetInput, CabinetResult } from '../calc/cabinet';
import { CABINET_SHOP_DEFAULTS, cabinetShopping, type CabinetShopOptions } from '../calc/cabinetShopping';
import { CalcError, fmt } from '../core/num';
import { useModuleState } from '../store/useModuleState';
import { Card, Errors, Notice, NumField } from '../ui/components';
import { ShopActions, ShopItems, useChecked } from '../ui/ShoppingList';
import { stepTitle } from '../ui/CalcPicker';

const CHECK_KEY = 'wp.draft.korpus-haken';

/** Einkaufsliste zum Korpus: Rohplatten, Kantenband, Beschläge – abhakbar, kopier- und teilbar. */
export function CabinetShop({ input, result, material, backMaterial }: { input: CabinetInput; result: CabinetResult; material: string; backMaterial: string }) {
  const { state: o, patch } = useModuleState<CabinetShopOptions>('moebelbau-einkauf', CABINET_SHOP_DEFAULTS);
  const [checked, toggle] = useChecked(CHECK_KEY);
  const res = useMemo(() => {
    try {
      return { value: cabinetShopping(input, result, o, material, backMaterial), error: '' };
    } catch (e) {
      if (e instanceof CalcError) return { value: null, error: e.message };
      throw e;
    }
  }, [input, result, o, material, backMaterial]);
  const title = `${o.qty > 1 ? `${o.qty} × ` : ''}Korpus ${fmt(input.width, 0)} × ${fmt(input.height, 0)} × ${fmt(input.depth, 0)} mm`;
  return (
    <Card title={stepTitle(4, 'Einkaufsliste')} className="shop-card" actions={res.value && <ShopActions title={title} source="Möbelbau" items={res.value.items} />}>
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
          <ShopItems items={res.value.items} checked={checked} onToggle={toggle} />
          {res.value.warnings.map((w, k) => <Notice key={k} kind="warn">{w}</Notice>)}
          <p className="muted small">Die Plattenzahl stammt aus dem Zuschnittoptimierer (durchgehende Sägeschnitte, Faserrichtung beachtet). Nicht enthalten: Leim, Schrauben für Beschläge, Sockelfüße, Schubkästen und Kleinteile.</p>
        </>
      )}
    </Card>
  );
}
