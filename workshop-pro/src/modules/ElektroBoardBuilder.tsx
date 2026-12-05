import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { boardMaterial } from '../calc/boardPlan';
import { BUILD_PARTS, ROW_CHOICES, boardLayout, isBlankBoard, nextRcdName, partCircuits, removeRcd, type LayDev } from '../calc/boardLayout';
import type { Board, Phase } from '../calc/distribution';
import { uid } from '../core/num';
import { updateBoard } from '../store/distribution';
import { Card, Field, Notice } from '../ui/components';

/** Leiterfarben nach der üblichen Aderkennzeichnung: L1 braun, L2 schwarz, L3 grau, N blau, PE grün-gelb */
const COL = { L1: '#7a4a1e', L2: '#16181d', L3: '#8a9099', N: '#2563eb', PE: '#2e9e3e' };
const PH: Phase[] = ['L1', 'L2', 'L3'];
const TE = 26, X0 = 52, DEVH = 64, TOP = 30, PITCH = 140, Y0 = 30, XB = 43;
const tx = (k: number) => 8 + 6 * k, XPE = 33;

/** Baukasten: Bild des Verteilers mit Hutschienen; Geräte per Knopf einbauen, die Verdrahtung zeichnet sich selbst. */
export function BoardBuilder({ board }: { board: Board }) {
  const lay = boardLayout(board);
  const [target, setTarget] = useState<string>(lay.rcds[lay.rcds.length - 1] ?? '');
  const [sel, setSel] = useState('');
  const tgt = target && lay.rcds.includes(target) ? target : '';
  const mat = boardMaterial(board);
  /** Ein neuer Verteiler beginnt mit einer leeren Zeile F1 – die fliegt raus, sobald im Baukasten das erste Gerät kommt. */
  const tidy = (b: Board): Board => (isBlankBoard(b) ? { ...b, circuits: [] } : b);
  const addRcd = () => { const name = nextRcdName(board); updateBoard(board.id, (b0) => { const b = tidy(b0); return { ...b, rcds: [...(b.rcds ?? []), name] }; }); setTarget(name); setSel(`rcd:${name}`); };
  const addPart = (id: string) => { const part = BUILD_PARTS.find((p) => p.id === id); if (!part) return; updateBoard(board.id, (b0) => { const b = tidy(b0); return { ...b, circuits: [...b.circuits, ...partCircuits(b, part, tgt, () => uid('sk'))] }; }); };
  const picked = lay.devices.find((d) => d.key === sel);

  // Geometrie
  const XR = X0 + lay.perRow * TE + 8, nR = lay.rcds.length, W = XR + Math.max(nR, 1) * 6 + 12;
  const devY = (r: number) => Y0 + r * PITCH + TOP, barY = (r: number) => devY(r) + DEVH + 8;
  const px = (col: number) => X0 + (col + 0.5) * TE;
  const base = Y0 + lay.rows * PITCH + 4;
  const hasNone = lay.segs.some((s) => !s.rcd);
  const nBarY = (i: number) => base + i * 16, noneBarY = base + nR * 16, peBarY = noneBarY + (hasNone ? 16 : 0);
  const H = peBarY + 22;
  const lines: React.ReactNode[] = [], dots: React.ReactNode[] = [];
  let n = 0;
  const L = (pts: [number, number][], color: string, extra: React.SVGProps<SVGPolylineElement> = {}) => {
    const d = pts.map((p) => p.join(',')).join(' ');
    if (!extra.strokeDasharray || color !== '#f2d21b') lines.push(<polyline key={`h${n++}`} points={d} fill="none" stroke="#fbfcfd" strokeWidth={4.2} strokeLinejoin="round" strokeLinecap="round" />);
    lines.push(<polyline key={`l${n++}`} points={d} fill="none" stroke={color} strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" {...extra} />);
  };
  const dot = (x: number, y: number, color: string) => dots.push(<circle key={`d${n++}`} cx={x} cy={y} r={2.6} fill={color} stroke="#fbfcfd" strokeWidth={0.8} />);
  let endL = Y0, endN = Y0;
  for (let r = 0; r < lay.rows; r++) {
    const rcdsHere = lay.devices.filter((d) => d.kind === 'rcd' && d.row === r);
    // Einspeisung von der Stammleitung oben in jeden RCD
    if (rcdsHere.length) for (let k = 0; k < 4; k++) {
      const y = Y0 + r * PITCH + 5 + 5 * k, color = k < 3 ? COL[PH[k]] : COL.N, far = Math.max(...rcdsHere.map((d) => px(d.col + k)));
      L([[tx(k), y], [far, y]], color); dot(tx(k), y, color);
      rcdsHere.forEach((d) => { L([[px(d.col + k), y], [px(d.col + k), devY(r)]], color); if (px(d.col + k) < far) dot(px(d.col + k), y, color); });
      if (k < 3) endL = Math.max(endL, y); else endN = Math.max(endN, y);
    }
    // RCD unten: Außenleiter auf die Schiene, N über den Kanal rechts auf seine eigene N-Schiene
    rcdsHere.forEach((d, j) => {
      for (let k = 0; k < 3; k++) L([[px(d.col + k), devY(r) + DEVH], [px(d.col + k), barY(r) + 6 * k]], COL[PH[k]]);
      const i = lay.rcds.indexOf(d.rcd), lv = barY(r) + 20 + 5 * j, cx = XR + 6 * i;
      L([[px(d.col + 3), devY(r) + DEVH], [px(d.col + 3), lv], [cx, lv], [cx, nBarY(i) + 5], [XR - 12, nBarY(i) + 5]], COL.N);
    });
  }
  lay.segs.forEach((s, si) => {
    const y = barY(s.row), xs = X0 + s.col * TE + (s.rcd && s.first ? TE / 2 : 3), xe = X0 + (s.col + s.te) * TE - 5;
    for (let k = 0; k < 3; k++) {
      if (!s.rcd) { L([[tx(k), y + 6 * k], [xe, y + 6 * k]], COL[PH[k]]); dot(tx(k), y + 6 * k, COL[PH[k]]); endL = Math.max(endL, y + 6 * k); }
      else L([[xs, y + 6 * k], [xe, y + 6 * k]], COL[PH[k]]);
    }
    if (s.rcd && !s.first) { // Brücke vom vorherigen Abschnitt derselben Gruppe
      const p = lay.segs.slice(0, si).reverse().find((q) => q.rcd === s.rcd);
      if (p) { const x = X0 + p.col * TE + 8; L([[x, barY(p.row) + 6], [x, barY(p.row) + 34], [XB, barY(p.row) + 34], [XB, y + 6], [X0 + 3, y + 6]], '#555b66', { strokeDasharray: '4 3', strokeWidth: 2.2 }); }
    }
  });
  lay.devices.filter((d) => d.kind === 'ls').forEach((d) => d.phases.forEach((p, i) => { const k = PH.indexOf(p), x = px(d.col + i), y = barY(d.row) + 6 * k; L([[x, devY(d.row) + DEVH], [x, y]], COL[p]); dot(x, y, COL[p]); }));
  if (hasNone) { L([[tx(3), noneBarY + 5], [X0, noneBarY + 5]], COL.N); dot(tx(3), noneBarY + 5, COL.N); endN = Math.max(endN, noneBarY + 5); }
  const trunkFrom = lines.length; // Stammleitungen zuunterst zeichnen, damit die Abzweige darüber liegen
  for (let k = 0; k < 3; k++) L([[tx(k), Y0 - 8], [tx(k), endL]], COL[PH[k]]);
  L([[tx(3), Y0 - 8], [tx(3), endN]], COL.N);
  L([[XPE, Y0 - 8], [XPE, peBarY + 5], [X0, peBarY + 5]], COL.PE);
  L([[XPE, Y0 - 8], [XPE, peBarY + 5], [X0, peBarY + 5]], '#f2d21b', { strokeDasharray: '4 4', strokeLinecap: 'butt' });
  lines.unshift(...lines.splice(trunkFrom));

  const face = (d: LayDev) => {
    const x = X0 + d.col * TE, y = devY(d.row), w = d.te * TE, on = sel === d.key, c = d.circuit;
    const title = d.kind === 'rcd' ? `${d.rcd} – RCD (FI-Schutzschalter)` : `${c!.nr} ${c!.name} – ${c!.characteristic}${c!.rated}${d.afdd ? ' mit AFDD' : ''}, ${d.phases.join(' ')}${d.rcd ? `, hinter ${d.rcd}` : ', ohne RCD'}`;
    return (
      <g key={d.key} className="bb-dev" data-dev={d.kind} data-dev-key={d.key} role="button" tabIndex={0} aria-label={title} aria-pressed={on} style={{ cursor: 'pointer', outline: 'none' }} onClick={() => { setSel(on ? '' : d.key); if (d.kind === 'rcd') setTarget(d.rcd); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(on ? '' : d.key); } }}>
        <title>{title}</title>
        <rect x={x + 1} y={y} width={w - 2} height={DEVH} rx={3.5} fill={d.kind === 'rcd' ? 'url(#bb-rcd)' : 'url(#bb-ls)'} stroke={on ? '#1f7a3d' : '#7b8494'} strokeWidth={on ? 2.4 : 0.9} filter="url(#bb-shadow)" />
        {on && <rect x={x - 1.5} y={y - 2.5} width={w + 3} height={DEVH + 5} rx={5} fill="none" stroke="#1f7a3d" strokeOpacity={0.3} strokeWidth={3} />}
        {Array.from({ length: d.kind === 'rcd' ? 4 : d.phases.length }, (_, i) => <g key={i}>
          <circle cx={px(d.col + i)} cy={y + 3.6} r={1.9} fill="#c9ced8" stroke="#7b8494" strokeWidth={0.5} /><path d={`M${px(d.col + i) - 1.2} ${y + 3.6} h2.4`} stroke="#5b6472" strokeWidth={0.5} />
          <circle cx={px(d.col + i)} cy={y + DEVH - 13.5} r={1.9} fill="#c9ced8" stroke="#7b8494" strokeWidth={0.5} /><path d={`M${px(d.col + i) - 1.2} ${y + DEVH - 13.5} h2.4`} stroke="#5b6472" strokeWidth={0.5} />
        </g>)}
        {d.kind === 'rcd' ? <>
          <text x={x + w / 2} y={y + 18} textAnchor="middle" fontSize={10} fontWeight={700} fill="#16181d">{d.rcd.slice(0, 12)}</text>
          <text x={x + w / 2} y={y + 27} textAnchor="middle" fontSize={6.5} fill="#4b5563">RCD · 30 mA</text>
          <rect x={x + w / 2 - 17} y={y + 31} width={34} height={15} rx={2.5} fill="#2b313c" />
          <rect x={x + w / 2 - 14} y={y + 32.5} width={28} height={7} rx={1.8} fill="#3f7fdd" /><rect x={x + w / 2 - 14} y={y + 32.5} width={28} height={2.4} rx={1.2} fill="#7fb0f2" />
          <circle cx={x + w - 11} cy={y + 38.5} r={4.2} fill="#f4c542" stroke="#a37b12" strokeWidth={0.6} /><text x={x + w - 11} y={y + 40.6} textAnchor="middle" fontSize={5.5} fontWeight={700} fill="#16181d">T</text>
          {['L1', 'L2', 'L3', 'N'].map((t, k) => <text key={t} x={px(d.col + k)} y={y + DEVH - 3.5} textAnchor="middle" fontSize={6} fontWeight={600} fill={k < 3 ? COL[PH[k]] : COL.N}>{t}</text>)}
        </> : <>
          <path d={`M${x + w / 2 - 3.2} ${y - 2.5} L${x + w / 2} ${y - 8.5} L${x + w / 2 + 3.2} ${y - 2.5} Z`} fill="#5b6472" />
          <text x={x + w / 2} y={y + 15.5} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#16181d">{c!.nr.slice(0, 5)}</text>
          <text x={x + w / 2} y={y + 24} textAnchor="middle" fontSize={6.8} fill="#374151">{c!.characteristic}{Number.isFinite(c!.rated) ? c!.rated : '?'}</text>
          <rect x={x + w / 2 - Math.min(w / 2 - 5, 15)} y={y + 28} width={Math.min(w - 10, 30)} height={15} rx={2.5} fill="#2b313c" />
          <rect x={x + w / 2 - Math.min(w / 2 - 7, 12)} y={y + 29.5} width={Math.min(w - 14, 24)} height={7} rx={1.8} fill={d.afdd ? '#e08a1e' : '#e5e8ee'} /><rect x={x + w / 2 - Math.min(w / 2 - 7, 12)} y={y + 29.5} width={Math.min(w - 14, 24)} height={2.4} rx={1.2} fill={d.afdd ? '#f3b562' : '#ffffff'} />
          {d.afdd && <text x={x + w / 2} y={y + 49.5} textAnchor="middle" fontSize={5.8} fontWeight={700} fill="#b45309">AFDD</text>}
          {d.phases.map((p, i) => <text key={p} x={px(d.col + i)} y={y + DEVH - 3.5} textAnchor="middle" fontSize={6} fontWeight={600} fill={COL[p]}>{p}</text>)}
        </>}
      </g>
    );
  };
  const nCount = (r: string) => board.circuits.filter((c) => c.rcd.trim() === r).length;
  return (
    <Card title="Baukasten: Verteiler zusammenstecken">
      <p className="small muted">Erst einen FI einbauen, dann die Sicherungen dahinter. Jeder Knopf setzt ein Gerät auf die Hutschiene – die Verdrahtung zeichnet sich selbst. Ein Gerät im Bild antippen, um es zu ändern oder zu entfernen.</p>
      <div className="bb-palette no-print" data-build-palette>
        <button type="button" className="btn primary" data-build="fi" onClick={addRcd}><Plus size={16} /> FI (RCD)</button>
        {BUILD_PARTS.map((p) => <button key={p.id} type="button" className="btn bb-part" data-build={p.id} title={p.hint} onClick={() => addPart(p.id)}><Plus size={15} /> <span><strong>{p.label}</strong><small>{p.hint}</small></span></button>)}
      </div>
      <div className="bb-target no-print" data-build-target>
        <span className="small strong">Neue Sicherungen kommen hinter:</span>
        {lay.rcds.map((r) => <button key={r} type="button" className={`btn small ${tgt === r ? 'active' : ''}`} aria-pressed={tgt === r} data-target={r} onClick={() => setTarget(r)}>{r}</button>)}
        <button type="button" className={`btn small ${tgt === '' ? 'active' : ''}`} aria-pressed={tgt === ''} data-target="" onClick={() => setTarget('')}>ohne FI</button>
      </div>
      <div className="bb-stage">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Bild des Verteilers ${board.name}`} data-build-svg style={{ width: '100%', maxWidth: Math.round(W * 2.1), height: 'auto' }}>
          <defs>
            <linearGradient id="bb-ls" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#eceff4" /></linearGradient>
            <linearGradient id="bb-rcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6f9ff" /><stop offset="1" stopColor="#dfe8f7" /></linearGradient>
            <linearGradient id="bb-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eef0f4" /><stop offset="0.5" stopColor="#c3c9d3" /><stop offset="1" stopColor="#e3e6ec" /></linearGradient>
            <linearGradient id="bb-case" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fdfdfe" /><stop offset="1" stopColor="#f1f3f6" /></linearGradient>
            <filter id="bb-shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#1f2937" floodOpacity="0.22" /></filter>
          </defs>
          <rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={9} fill="#d9dde4" stroke="#aeb5c1" />
          <rect x={3} y={3} width={W - 6} height={H - 6} rx={7} fill="url(#bb-case)" stroke="#c9ced8" strokeWidth={0.6} />
          {['L1', 'L2', 'L3', 'N'].map((t, k) => <text key={t} x={tx(k)} y={Y0 - 12 - (k % 2 ? 6 : 0)} textAnchor="middle" fontSize={5.5} fontWeight={600} fill={k < 3 ? COL[PH[k]] : COL.N}>{t}</text>)}
          <text x={XPE} y={Y0 - 12} textAnchor="middle" fontSize={5.5} fontWeight={600} fill={COL.PE}>PE</text>
          <text x={X0} y={Y0 - 13} fontSize={6.8} fill="#4b5563">Einspeisung von links · Abgänge oben ▲</text>
          {Array.from({ length: lay.rows }, (_, r) => <g key={r}>
            <rect x={X0 - 4} y={devY(r) - 3} width={lay.perRow * TE + 8} height={DEVH + 6} rx={5} fill="#e7eaef" stroke="#cdd2da" strokeWidth={0.6} />
            <rect x={X0 - 2} y={devY(r) + DEVH / 2 - 8} width={lay.perRow * TE + 4} height={16} rx={1.5} fill="url(#bb-rail)" stroke="#aab0bb" strokeWidth={0.5} />
            {Array.from({ length: lay.perRow }, (_, c) => (lay.devices.some((d) => d.row === r && c >= d.col && c < d.col + d.te) ? null : <rect key={c} x={X0 + c * TE + 2} y={devY(r) + 2} width={TE - 4} height={DEVH - 4} rx={3} fill="none" stroke="#b9c0cb" strokeWidth={0.6} strokeDasharray="2 2.5" />))}
          </g>)}
          {lines}{dots}
          {lay.devices.map(face)}
          {lay.rcds.map((r, i) => <g key={r} data-n-bar={r}><rect x={X0} y={nBarY(i)} width={XR - 12 - X0} height={10} rx={2.5} fill="#dbe7fd" stroke={COL.N} filter="url(#bb-shadow)" /><text x={X0 + 5} y={nBarY(i) + 7.4} fontSize={6.5} fill="#1e3a8a">N-Schiene {r} – {nCount(r)} Neutralleiter (nur von {r})</text></g>)}
          {hasNone && <g data-n-bar=""><rect x={X0} y={noneBarY} width={XR - 12 - X0} height={10} rx={2.5} fill="#dbe7fd" stroke={COL.N} filter="url(#bb-shadow)" /><text x={X0 + 5} y={noneBarY + 7.4} fontSize={6.5} fill="#1e3a8a">N-Schiene ohne FI – {nCount('')} Neutralleiter</text></g>}
          <g data-pe-bar><rect x={X0} y={peBarY} width={XR - 12 - X0} height={10} rx={2.5} fill="#dff3e2" stroke={COL.PE} filter="url(#bb-shadow)" /><text x={X0 + 5} y={peBarY + 7.4} fontSize={6.5} fill="#14532d">PE-Schiene – alle Schutzleiter ({board.circuits.length})</text></g>
        </svg>
      </div>
      {lay.devices.length === 0 && <Notice>Noch leer. Tippe oben auf „FI (RCD)“ und danach auf die Sicherungen, die du brauchst.</Notice>}
      {picked && <div className="bb-edit no-print" data-build-edit>
        {picked.kind === 'rcd' ? <>
          <strong>{picked.rcd}</strong> <span className="small muted">RCD mit {nCount(picked.rcd)} Stromkreis(en) dahinter</span>
          <button type="button" className="btn small" data-build-remove onClick={() => { if (nCount(picked.rcd) && !confirm(`${picked.rcd} entfernen? Seine Stromkreise bleiben erhalten und stehen danach ohne FI da.`)) return; updateBoard(board.id, (b) => removeRcd(b, picked.rcd)); setSel(''); }}><Trash2 size={15} /> FI entfernen</button>
        </> : <>
          <strong>{picked.circuit!.nr}</strong>
          <Field label="Versorgt"><input type="text" aria-label="Versorgt (Baukasten)" placeholder="z. B. Küche Steckdosen" value={picked.circuit!.name} onChange={(e) => updateBoard(board.id, (b) => ({ ...b, circuits: b.circuits.map((c) => (c.id === picked.key ? { ...c, name: e.target.value } : c)) }))} /></Field>
          <Field label="Hängt hinter"><select aria-label="Hängt hinter" value={picked.rcd} data-build-move onChange={(e) => updateBoard(board.id, (b) => ({ ...b, circuits: b.circuits.map((c) => (c.id === picked.key ? { ...c, rcd: e.target.value } : c)) }))}><option value="">ohne FI</option>{lay.rcds.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <button type="button" className="btn small" data-build-remove onClick={() => { updateBoard(board.id, (b) => ({ ...b, circuits: b.circuits.filter((c) => c.id !== picked.key) })); setSel(''); }}><Trash2 size={15} /> Entfernen</button>
        </>}
      </div>}
      <div className="bb-cart" data-build-cart>
        <h4>Im Verteiler</h4>
        {mat.lines.filter((l) => l.unit === 'Stück').length === 0 ? <p className="small muted">Noch nichts eingebaut.</p> : <ul className="bb-list">{mat.lines.filter((l) => l.unit === 'Stück').map((l) => <li key={l.name}><strong>{l.qty} ×</strong> {l.name}</li>)}</ul>}
        <p className="small" data-build-space>Belegt: <strong>{lay.used} TE</strong> in {lay.rows} {lay.rows === 1 ? 'Reihe' : 'Reihen'} ({lay.rows * lay.perRow} TE Platz).{' '}
          <label className="bb-rows no-print">Reihe mit <select aria-label="Teilungseinheiten je Reihe" value={lay.perRow} data-build-rowte onChange={(e) => updateBoard(board.id, (b) => ({ ...b, rowTe: Number(e.target.value) }))}>{ROW_CHOICES.map((x) => <option key={x} value={x}>{x} TE</option>)}</select></label></p>
      </div>
      <p className="bb-legend small">{(['L1', 'L2', 'L3', 'N', 'PE'] as const).map((k) => <span key={k}><i style={{ background: COL[k] }} /> {k}</span>)}<span><i className="bb-bridge" /> Brücke zur nächsten Reihe</span></p>
      <Notice>Das Bild ist ein Schema zum Planen, kein Stromlaufplan nach Norm. Auf einer echten Phasenschiene ergibt sich der Außenleiter aus dem Platz des Geräts, und die Lage der N-Klemme am RCD ist je Hersteller verschieden. Breite: 1 TE je Pol, RCD 4 TE; AFDD ist mit 2 TE angenommen (je Hersteller verschieden). Jeder RCD braucht seine eigene N-Schiene. Anschließen und Prüfen ist Sache der Elektrofachkraft.</Notice>
    </Card>
  );
}
