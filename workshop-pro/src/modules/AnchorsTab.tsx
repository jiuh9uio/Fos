import { useState } from 'react';
import { suitableAnchors } from '../calc/anchors';
import { ANCHOR_CHECKED, ANCHOR_NOTE, ANCHOR_TYPES, LOAD_LABEL, type LoadClass } from '../data/anchorData';
import { WALLS } from '../data/fischerAnchors';
import { Card, Notice } from '../ui/components';
import { WebLookup } from '../ui/WebLookup';
import { AnchorAdvisor } from './AnchorAdvisor';

const LOADS: LoadClass[] = ['leicht', 'mittel', 'schwer'];
const wallTitle = (id: string) => WALLS.find((w) => w.id === id)?.title ?? id;

/** Tab „Dübel & Anker“: der ausführliche Dübel-Berater, dazu Nachschlagen (herstellerneutral) und der Katalog. */
export function AnchorsTab() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = ANCHOR_TYPES.filter((a) => !needle || [a.name, a.principle, ...a.notes, ...a.products.map((p) => `${p.brand} ${p.name}`)].join(' ').toLowerCase().includes(needle));
  return (
    <>
      <AnchorAdvisor />
      <Notice kind="warn">{ANCHOR_NOTE}</Notice>
      <Card>
        <details className="anchor-ref" data-anchor-ref>
          <summary><strong>Nachschlagen: Dübelarten je Wandart (herstellerneutral)</strong></summary>
          <p className="muted small">Dieselben Wandarten wie im Berater oben. Die Lastklassen sind eine grobe Einteilung der App ({LOADS.map((l) => LOAD_LABEL[l]).join('; ')}) – keine Tragfähigkeit.</p>
          <div className="table-wrap">
            <table className="list">
              <thead><tr><th>Wand</th>{LOADS.map((l) => <th key={l}>{l}</th>)}</tr></thead>
              <tbody>
                {WALLS.map((w) => {
                  const cells = LOADS.map((l) => suitableAnchors(w.id, l));
                  const none = cells.every((c) => c.length === 0);
                  return (
                    <tr key={w.id} data-ref-wall={w.id}>
                      <th scope="row">{w.title}</th>
                      {none
                        ? <td colSpan={LOADS.length} className="small">{w.drill}</td>
                        : cells.map((c, k) => <td key={LOADS[k]} className="small">{c.length ? c.map((a) => a.name).join(' · ') : <span className="muted">nicht in dieser Wand – tragende Konstruktion dahinter</span>}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small">Schwere oder sicherheitsrelevante Befestigungen nur mit zugelassenem System nach dessen Zulassung montieren und bemessen (Herstellersoftware bzw. Fachplaner).</p>
        </details>
      </Card>

      <Card title={`Katalog (${ANCHOR_TYPES.length} Befestigungsarten)`}>
        <input type="search" value={q} placeholder="Art, Hersteller oder Produkt suchen, z. B. Bolzenanker, fischer, HUS …" aria-label="Dübelkatalog durchsuchen" onChange={(e) => setQ(e.target.value)} />
        {list.map((a) => (
          <details key={a.id} className="joint" open={list.length === 1}>
            <summary><strong>{a.name}</strong>{a.loads.map((l) => <span key={l} className="tag">{l}</span>)}</summary>
            <p>{a.principle}</p>
            <div className="joint-grid">
              <div><h4>Wandarten</h4><ul>{a.substrates.map((x) => <li key={x}>{wallTitle(x)}</li>)}</ul></div>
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
