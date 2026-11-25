import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Check, Hammer, Plus } from 'lucide-react';
import { advise, type AdvisorInput, type Mount } from '../calc/anchorAdvisor';
import { LOAD_LABEL } from '../data/anchorData';
import { CATALOG, searchCatalog, type CatalogItem } from '../data/bauCatalog';
import { WALLS, type FischerProduct, type WallId } from '../data/fischerAnchors';
import { CalcError, fmt } from '../core/num';
import { Notice, NumInput } from '../ui/components';

/** Was soll befestigt werden? Startwerte sind Beispiele – Gewicht und Punkte immer anpassen. */
export const FIX_PRESETS: { id: string; label: string; weight: number; points: number; mount: Mount; depth: number; height: number; front: boolean }[] = [
  { id: 'bild', label: 'Bild / Uhr', weight: 3, points: 1, mount: 'flach', depth: 0, height: 1, front: false },
  { id: 'spiegel', label: 'Spiegel', weight: 10, points: 2, mount: 'flach', depth: 0, height: 1, front: false },
  { id: 'handtuch', label: 'Handtuch- oder Papierhalter', weight: 3, points: 2, mount: 'flach', depth: 0, height: 1, front: false },
  { id: 'garderobe', label: 'Garderobe / Hakenleiste', weight: 15, points: 3, mount: 'ragt', depth: 80, height: 60, front: true },
  { id: 'regal', label: 'Wandregal mit Inhalt', weight: 25, points: 2, mount: 'ragt', depth: 250, height: 150, front: false },
  { id: 'schrank', label: 'Hängeschrank mit Inhalt', weight: 40, points: 2, mount: 'ragt', depth: 350, height: 600, front: false },
  { id: 'tv', label: 'TV-Wandhalter', weight: 20, points: 4, mount: 'ragt', depth: 300, height: 200, front: true },
  { id: 'gardine', label: 'Gardinenstange', weight: 6, points: 2, mount: 'ragt', depth: 120, height: 60, front: true },
  { id: 'kanal', label: 'Kabelkanal / Leiste', weight: 1, points: 4, mount: 'flach', depth: 0, height: 1, front: false },
  { id: 'lampe', label: 'Lampe an der Decke', weight: 4, points: 1, mount: 'decke', depth: 0, height: 1, front: false },
];

/** Empfehlung → Artikel in der Datenbank (Name dort, ggf. leicht anders geschrieben). */
const MAP: Record<string, string> = {
  duopower: 'fischer DuoPower', 'duopower-lang': 'fischer DuoPower', 'sx-plus': 'fischer SX Plus', ux: 'fischer UX Universaldübel', duoblade: 'fischer DuoBlade',
  duotec: 'fischer DuoTec', gb: 'fischer GB Porenbetondübel', sxrl: 'fischer SXRL Langschaftdübel', fbs: 'fischer Ultracut FBS II Betonschraube', faz: 'fischer FAZ II Bolzenanker',
  fis: 'fischer FIS V 360 S Injektionsmörtel', 'fis-sieb': 'fischer FIS H Siebhülse', thermax: 'fischer Thermax', n: 'fischer N Nageldübel', fur: 'fischer FUR Rahmendübel',
  duoxpand: 'fischer DuoXpand', gk: 'fischer GK Gipskartondübel', kd: 'fischer KD Kippdübel', hm: 'fischer HM Hohlraum-Metalldübel', duohm: 'fischer HM Hohlraum-Metalldübel',
  fh: 'fischer FH II Schwerlastanker', 'fis-em': 'fischer FIS EM Plus Injektionsmörtel', blindniet: 'Blindniet', nietmutter: 'Blindnietmutter', bohrschraube: 'Bohrschraube', holzschraube: 'fischer Power-Fast II Spanplattenschraube',
};
/** Gleiche Art von anderen Herstellern (für „Auch von …“). */
const ALT: Record<string, string> = { fbs: 'betonschraube', faz: 'bolzenanker', fis: 'injektionsmörtel', 'fis-em': 'injektionsmörtel', duopower: 'universaldübel', ux: 'universaldübel', 'sx-plus': 'spreizdübel', kd: 'kippdübel', hm: 'hohlraumdübel', duohm: 'hohlraumdübel', fur: 'rahmendübel', sxrl: 'rahmendübel', gk: 'gipskartondübel', duoblade: 'gipskartondübel', n: 'nageldübel' };
export function alternativesFor(p: FischerProduct): CatalogItem[] {
  const q = ALT[p.id];
  if (!q) return [];
  const own = catalogFor(p)?.id;
  return searchCatalog(q, 25).filter((c) => c.id !== own && c.brand && c.brand.toLowerCase() !== 'fischer').filter((c, i, a) => a.findIndex((x) => x.brand === c.brand) === i).slice(0, 5);
}

export function catalogFor(p: FischerProduct): CatalogItem | null {
  const name = MAP[p.id] ?? p.name.replace(/\s*\(.*\)$/, '');
  return CATALOG.find((c) => c.name === name) ?? searchCatalog(name, 3).find((c) => c.name.toLowerCase().startsWith(name.toLowerCase())) ?? null;
}

/** Kompakter Dübel-Berater im Einkaufszettel: Was? → Welche Wand? → Empfehlung auf die Liste. */
export function FixingAdvisor({ onPick, onFree, onClose }: { onPick: (it: CatalogItem) => void; onFree: (name: string) => void; onClose: () => void }) {
  const [preset, setPreset] = useState<string | null>(null);
  const [weight, setWeight] = useState(10);
  const [points, setPoints] = useState(2);
  const [wall, setWall] = useState<WallId | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const pr = FIX_PRESETS.find((x) => x.id === preset);
  const res = useMemo(() => {
    if (!pr || !wall) return null;
    const input: AdvisorInput = { wall, weight, points, mount: pr.mount, depth: pr.depth, height: pr.height, front: pr.front };
    try { return { value: advise(input) }; } catch (e) { return { error: e instanceof CalcError ? e.message : 'Eingaben prüfen.' }; }
  }, [pr, wall, weight, points]);
  const step = !pr ? 1 : !wall ? 2 : 3;
  const take = (p: FischerProduct) => {
    const c = catalogFor(p);
    if (c) onPick(c); else onFree(p.name);
    setAdded((a) => [...a, p.id]);
  };

  return (
    <div className="fx" data-fx-step={step}>
      <div className="fx-head">
        <strong><Hammer size={18} /> Befestigung beraten</strong>
        <span className="muted small">Schritt {step} von 3</span>
        <button type="button" className="btn small ghost" onClick={onClose}>Schließen</button>
      </div>

      <div className="fx-sec">
        <span className="field-label">1. Was soll an die Wand?</span>
        <div className="fx-tiles" role="group" aria-label="Was befestigen">
          {FIX_PRESETS.map((x) => <button key={x.id} type="button" className={`choice-btn ${preset === x.id ? 'on' : ''}`} aria-pressed={preset === x.id} data-fx={x.id} onClick={() => { setPreset(x.id); setWeight(x.weight); setPoints(x.points); }}>{x.label}</button>)}
        </div>
        {pr && (
          <div className="fx-nums">
            <label><span className="small muted">Gewicht samt Inhalt</span><NumInput value={weight} unit="kg" ariaLabel="Gewicht" onChange={setWeight} /></label>
            <label><span className="small muted">Befestigungspunkte</span><NumInput value={points} ariaLabel="Befestigungspunkte" onChange={setPoints} /></label>
            <span className="small muted">Beispielwerte – bitte auf euer Teil anpassen.</span>
          </div>
        )}
      </div>

      {pr && (
        <div className="fx-sec">
          <span className="field-label">2. Welche Wand?</span>
          <div className="fx-tiles" role="group" aria-label="Wandart">
            {WALLS.map((w) => <button key={w.id} type="button" className={`choice-btn ${wall === w.id ? 'on' : ''}`} aria-pressed={wall === w.id} data-wall={w.id} title={w.text} onClick={() => setWall(w.id)}>{w.title}</button>)}
          </div>
          {wall && <p className="small muted">{WALLS.find((w) => w.id === wall)!.text} {WALLS.find((w) => w.id === wall)!.drill}</p>}
        </div>
      )}

      {res?.error && <Notice kind="error">{res.error}</Notice>}
      {res?.value && (
        <div className="fx-sec">
          <span className="field-label">3. Das passt</span>
          <p className="small">Last je Punkt etwa <strong>{fmt(res.value.perPointKg, 1)} kg</strong> – {LOAD_LABEL[res.value.cls]}.</p>
          <div className="fx-recs">
            {[...res.value.products, ...res.value.glue].map((p) => {
              const c = catalogFor(p), done = added.includes(p.id);
              return (
                <div key={p.id} className="fx-rec" data-rec={p.id}>
                  <div className="grow"><strong>{p.name}</strong><span className="small muted"> · {p.kind}</span><p className="small">{p.how}</p>
                    {alternativesFor(p).length > 0 && <div className="fx-alt"><span className="small muted">Auch von:</span>{alternativesFor(p).map((a) => <button key={a.id} type="button" className="sl-brand" data-alt={a.id} onClick={() => onPick(a)}>{a.name}</button>)}</div>}
                  </div>
                  <button type="button" className={`btn ${done ? '' : 'primary'}`} onClick={() => take(p)}>{done ? <><Check size={16} /> Auf der Liste</> : <><Plus size={16} /> {c?.sizes?.length ? 'Größe wählen' : 'Auf die Liste'}</>}</button>
                </div>
              );
            })}
          </div>
          {res.value.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
          <p className="small muted">Ob der Dübel die Last trägt, steht in der Montageanleitung bzw. Zulassung des Herstellers – die Empfehlung ist eine Auswahlhilfe, kein Nachweis. Schraube passend zum Dübel laut Packung.</p>
          <p className="small"><Link to="/gewinde?teil=duebel"><BookOpen size={14} /> Ausführlich im Dübel-Berater (mit 3D-Skizze und Datenblatt-Vergleich)</Link></p>
        </div>
      )}
      {step > 1 && <button type="button" className="btn ghost small" onClick={() => { if (wall) setWall(null); else setPreset(null); }}><ArrowLeft size={14} /> Zurück</button>}
    </div>
  );
}
