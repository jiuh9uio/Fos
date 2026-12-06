import { useState } from 'react';
import { Check, CircleAlert, Info, Plus, Search, Trash2 } from 'lucide-react';
import { EXTRAS, afddApplies, boardMaterial } from '../calc/boardPlan';
import { RISKS, masterCheck, type CheckState } from '../calc/boardCheck';
import { BUILD_PARTS, LS_RATED, ROW_CHOICES, boardLayout, customPart, isBlankBoard, nextRcdName, partCircuits, removeRcd, type BuildPart, type LayDev } from '../calc/boardLayout';
import { EXTRA_IDS, type Board, type BoardRisk, type ExtraId, type Phase, type RcdType } from '../calc/distribution';
import { uid } from '../core/num';
import { updateBoard } from '../store/distribution';
import { Card, Field, Notice } from '../ui/components';

/** Leiterfarben nach der üblichen Aderkennzeichnung: L1 braun, L2 schwarz, L3 grau, N blau, PE grün-gelb */
const COL = { L1: '#7a4a1e', L2: '#16181d', L3: '#8a9099', N: '#2563eb', PE: '#2e9e3e' };
const PH: Phase[] = ['L1', 'L2', 'L3'];
const TE = 26, X0 = 52, DEVH = 64, TOP = 30, PITCH = 140, Y0 = 30, XB = 43;
const tx = (k: number) => 8 + 6 * k, XPE = 33;

/** Ein neuer Verteiler beginnt mit einer leeren Zeile F1 – die fliegt raus, sobald im Baukasten das erste Gerät kommt. */
const tidy = (b: Board): Board => (isBlankBoard(b) ? { ...b, circuits: [] } : b);
export function addRcdTo(board: Board): string { const name = nextRcdName(board); updateBoard(board.id, (b0) => { const b = tidy(b0); return { ...b, rcds: [...(b.rcds ?? []), name] }; }); return name; }
export const addExtra = (id: string, e: ExtraId) => updateBoard(id, (b0) => { const b = tidy(b0); return { ...b, extras: EXTRA_IDS.filter((x) => x === e || (b.extras ?? []).includes(x)) }; });
const removeExtra = (id: string, e: ExtraId) => updateBoard(id, (b) => ({ ...b, extras: (b.extras ?? []).filter((x) => x !== e) }));

/** Baukasten: Bild des Verteilers mit Hutschienen; Geräte per Knopf einbauen, die Verdrahtung zeichnet sich selbst. */
export function BoardBuilder({ board }: { board: Board }) {
  const lay = boardLayout(board);
  const [target, setTarget] = useState<string>(lay.rcds[lay.rcds.length - 1] ?? '');
  const [sel, setSel] = useState('');
  const tgt = target && lay.rcds.includes(target) ? target : '';
  const mat = boardMaterial(board);
  const addRcd = () => { const name = addRcdTo(board); setTarget(name); setSel(`rcd:${name}`); };
  const put = (part: BuildPart) => updateBoard(board.id, (b0) => { const b = tidy(b0); return { ...b, circuits: [...b.circuits, ...partCircuits(b, part, tgt, () => uid('sk'))] }; });
  const addPart = (id: string) => { const part = BUILD_PARTS.find((p) => p.id === id); if (part) put(part); };
  const [own, setOwn] = useState<{ ch: 'B' | 'C' | 'D'; rated: number; kind: '1' | '3'; rcbo: boolean }>({ ch: 'B', rated: 20, kind: '1', rcbo: false });
  const extras = new Set(board.extras ?? []);
  const setCircuit = (id: string, patch: Partial<Board['circuits'][number]>) => updateBoard(board.id, (b) => ({ ...b, circuits: b.circuits.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const picked = lay.devices.find((d) => d.key === sel);

  // Geometrie
  const XR = X0 + lay.perRow * TE + 8, nR = lay.rcds.length, W = XR + Math.max(nR, 1) * 6 + 12;
  const devY = (r: number) => Y0 + r * PITCH + TOP, barY = (r: number) => devY(r) + DEVH + 8;
  const px = (col: number) => X0 + (col + 0.5) * TE;
  const base = Y0 + lay.rows * PITCH + 4;
  const hasNone = board.circuits.some((c) => !c.rcbo && !c.rcd.trim());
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
  // Einspeisefeld (Reihe 0): Hauptschalter sitzt in Reihe vor allem anderen, Überspannungsschutz hängt parallel dahinter
  const hs = lay.devices.find((d) => d.extra === 'haupt'), spd = lay.devices.find((d) => d.extra === 'spd');
  if (hs || spd) for (let k = 0; k < 3; k++) {
    const y = barY(0) + 6 * k, c = COL[PH[k]];
    if (hs) { L([[tx(k), Y0 - 8], [tx(k), Y0 + 5 + 5 * k], [px(hs.col + k), Y0 + 5 + 5 * k], [px(hs.col + k), devY(0)]], c); L([[px(hs.col + k), devY(0) + DEVH], [px(hs.col + k), y], [tx(k), y]], c); }
    if (spd) { L([[hs ? px(hs.col + k) : tx(k), y], [px(spd.col + k), y], [px(spd.col + k), devY(0) + DEVH]], c); dot(hs ? px(hs.col + k) : tx(k), y, c); }
    endL = Math.max(endL, y);
  }
  if (spd) {
    const yn = barY(0) + 18; L([[tx(3), yn], [px(spd.col + 3), yn], [px(spd.col + 3), devY(0) + DEVH]], COL.N); dot(tx(3), yn, COL.N); endN = Math.max(endN, yn);
    const xp = X0 + (spd.col + spd.te / 2) * TE, yp = Y0 + 25;
    L([[xp, devY(0)], [xp, yp], [XPE, yp]], COL.PE); L([[xp, devY(0)], [xp, yp], [XPE, yp]], '#f2d21b', { strokeDasharray: '4 4', strokeLinecap: 'butt' }); dot(XPE, yp, COL.PE);
  }
  const trunkFrom = lines.length; // Stammleitungen zuunterst zeichnen, damit die Abzweige darüber liegen
  for (let k = 0; k < 3; k++) L([[tx(k), hs ? barY(0) + 6 * k : Y0 - 8], [tx(k), Math.max(endL, hs ? barY(0) + 6 * k : Y0)]], COL[PH[k]]);
  L([[tx(3), Y0 - 8], [tx(3), endN]], COL.N);
  L([[XPE, Y0 - 8], [XPE, peBarY + 5], [X0, peBarY + 5]], COL.PE);
  L([[XPE, Y0 - 8], [XPE, peBarY + 5], [X0, peBarY + 5]], '#f2d21b', { strokeDasharray: '4 4', strokeLinecap: 'butt' });
  lines.unshift(...lines.splice(trunkFrom));

  const extraFace = (d: LayDev) => {
    const x = X0 + d.col * TE, y = devY(d.row), w = d.te * TE, on = sel === d.key, e = d.extra!, cx = x + w / 2;
    const title = `${EXTRAS[e].material} – ${EXTRAS[e].note}`;
    return (
      <g key={d.key} className="bb-dev" data-dev="extra" data-dev-key={d.key} role="button" tabIndex={0} aria-label={title} aria-pressed={on} style={{ cursor: 'pointer', outline: 'none' }} onClick={() => setSel(on ? '' : d.key)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSel(on ? '' : d.key); } }}>
        <title>{title}</title>
        <rect x={x + 1} y={y} width={w - 2} height={DEVH} rx={3.5} fill={e === 'loesch' ? '#fdecec' : e === 'spd' ? '#eefaf0' : 'url(#bb-ls)'} stroke={on ? '#1f7a3d' : e === 'loesch' ? '#c0392b' : '#7b8494'} strokeWidth={on ? 2.4 : 0.9} filter="url(#bb-shadow)" />
        {e === 'haupt' && <>
          {[0, 1, 2].map((k) => <g key={k}><circle cx={px(d.col + k)} cy={y + 3.6} r={1.9} fill="#c9ced8" stroke="#7b8494" strokeWidth={0.5} /><circle cx={px(d.col + k)} cy={y + DEVH - 13.5} r={1.9} fill="#c9ced8" stroke="#7b8494" strokeWidth={0.5} /><text x={px(d.col + k)} y={y + DEVH - 3.5} textAnchor="middle" fontSize={6} fontWeight={600} fill={COL[PH[k]]}>{PH[k]}</text></g>)}
          <text x={cx} y={y + 16} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#16181d">Hauptschalter</text>
          <rect x={cx - 22} y={y + 22} width={44} height={20} rx={3} fill="#2b313c" /><rect x={cx - 19} y={y + 24} width={38} height={10} rx={2} fill="#d93025" /><rect x={cx - 19} y={y + 24} width={38} height={3} rx={1.5} fill="#f28b82" />
          <text x={cx} y={y + 40.5} textAnchor="middle" fontSize={4.6} fill="#e5e8ee">0 · AUS / I · EIN</text>
        </>}
        {e === 'spd' && <>
          <circle cx={cx} cy={y + 3.6} r={1.9} fill="#c9ced8" stroke="#7b8494" strokeWidth={0.5} /><text x={cx + 7} y={y + 6} fontSize={5.5} fontWeight={600} fill={COL.PE}>PE</text>
          <text x={cx} y={y + 17} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#16181d">Überspannungsschutz</text>
          <text x={cx} y={y + 25} textAnchor="middle" fontSize={6} fill="#4b5563">SPD</text>
          {[0, 1, 2, 3].map((k) => <g key={k}><rect x={px(d.col + k) - 7} y={y + 29} width={14} height={15} rx={1.5} fill="#f8fafc" stroke="#7b8494" strokeWidth={0.5} /><rect x={px(d.col + k) - 4} y={y + 32} width={8} height={5} rx={1} fill="#34a853" /><circle cx={px(d.col + k)} cy={y + DEVH - 13.5} r={1.9} fill="#c9ced8" stroke="#7b8494" strokeWidth={0.5} /><text x={px(d.col + k)} y={y + DEVH - 3.5} textAnchor="middle" fontSize={6} fontWeight={600} fill={k < 3 ? COL[PH[k]] : COL.N}>{k < 3 ? PH[k] : 'N'}</text></g>)}
        </>}
        {e === 'loesch' && <>
          <text x={cx} y={y + 14} textAnchor="middle" fontSize={7} fontWeight={700} fill="#8a1c12">Lösch-</text><text x={cx} y={y + 22} textAnchor="middle" fontSize={7} fontWeight={700} fill="#8a1c12">modul</text>
          <path d={`M${cx} ${y + 28} c5 5 7 9 7 13 a7 7 0 0 1 -14 0 c0 -3 1.5 -5 3.5 -7 c.5 2.5 1.5 3.5 2.5 3.5 c1 -2 1.5 -5 1 -9.5 z`} fill="#d93025" />
          <text x={cx} y={y + DEVH - 5} textAnchor="middle" fontSize={5} fill="#8a1c12">ohne Anschluss</text>
        </>}
      </g>
    );
  };
  const face = (d: LayDev) => {
    const x = X0 + d.col * TE, y = devY(d.row), w = d.te * TE, on = sel === d.key, c = d.circuit;
    const info = d.kind === 'rcd' ? board.rcdInfo?.[d.rcd] : undefined;
    if (d.kind === 'extra') return extraFace(d);
    const title = d.kind === 'rcd' ? `${d.rcd} – RCD (FI-Schutzschalter)${info?.type ? ` Typ ${info.type}` : ''}${info?.rated ? ` ${info.rated} A` : ''}` : `${c!.nr} ${c!.name} – ${c!.characteristic}${c!.rated}${d.afdd ? ' mit AFDD' : ''}, ${d.phases.join(' ')}${c!.rcbo ? ', FI/LS-Schalter mit eigenem Fehlerstromschutz' : d.rcd ? `, hinter ${d.rcd}` : ', ohne RCD'}`;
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
          <text x={x + w / 2} y={y + 27} textAnchor="middle" fontSize={6.5} fill="#4b5563">{info?.type ? `Typ ${info.type}` : 'RCD'}{info?.rated ? ` · ${info.rated} A` : ''} · 30 mA</text>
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
          {(d.afdd || c!.rcbo) && <text x={x + w / 2} y={y + 49.5} textAnchor="middle" fontSize={5.6} fontWeight={700} fill={c!.rcbo ? '#1d4ed8' : '#b45309'}>{[c!.rcbo && 'FI/LS', d.afdd && 'AFDD'].filter(Boolean).join(' ')}</text>}
          {d.phases.map((p, i) => <text key={p} x={px(d.col + i)} y={y + DEVH - 3.5} textAnchor="middle" fontSize={6} fontWeight={600} fill={COL[p]}>{p}</text>)}
        </>}
      </g>
    );
  };
  const nCount = (r: string) => board.circuits.filter((c) => !c.rcbo && c.rcd.trim() === r).length;
  return (
    <Card title="Baukasten: Verteiler zusammenstecken">
      <p className="small muted">Von links oben nach rechts unten, wie beim Aufbau: Einspeisung, dann FI, dann die Sicherungen dahinter. Jeder Knopf setzt ein Gerät auf die Hutschiene – die Verdrahtung zeichnet sich selbst. Ein Gerät im Bild antippen, um es zu ändern oder zu entfernen.</p>
      <div className="bb-groups no-print" data-build-palette>
        <div className="bb-group"><span className="bb-group-title">1 · Einspeisung</span><div className="bb-palette">
          {EXTRA_IDS.map((e) => <button key={e} type="button" className={`btn bb-part ${extras.has(e) ? 'active' : ''}`} aria-pressed={extras.has(e)} data-build={e} title={EXTRAS[e].note} onClick={() => (extras.has(e) ? removeExtra(board.id, e) : addExtra(board.id, e))}>{extras.has(e) ? <Check size={15} /> : <Plus size={15} />} <span><strong>{EXTRAS[e].label}</strong><small>{EXTRAS[e].hint}</small></span></button>)}
        </div></div>
        <div className="bb-group"><span className="bb-group-title">2 · Fehlerstromschutz</span><div className="bb-palette">
          <button type="button" className="btn primary" data-build="fi" onClick={addRcd}><Plus size={16} /> FI (RCD)</button>
        </div></div>
        <div className="bb-group"><span className="bb-group-title">3 · Sicherungen</span><div className="bb-palette">
          {BUILD_PARTS.map((p) => <button key={p.id} type="button" className="btn bb-part" data-build={p.id} title={p.hint} onClick={() => addPart(p.id)}><Plus size={15} /> <span><strong>{p.label}</strong><small>{p.hint}</small></span></button>)}
        </div>
        <div className="bb-own" data-build-own>
          <span className="small strong">Andere Sicherung:</span>
          <select aria-label="Charakteristik (Baukasten)" value={own.ch} onChange={(e) => setOwn({ ...own, ch: e.target.value as 'B' | 'C' | 'D' })}>{['B', 'C', 'D'].map((x) => <option key={x}>{x}</option>)}</select>
          <select aria-label="Nennstrom (Baukasten)" value={own.rated} onChange={(e) => setOwn({ ...own, rated: Number(e.target.value) })}>{LS_RATED.map((x) => <option key={x} value={x}>{x} A</option>)}</select>
          <select aria-label="Pole (Baukasten)" value={own.kind} onChange={(e) => setOwn({ ...own, kind: e.target.value as '1' | '3' })}><option value="1">1-polig</option><option value="3">3-polig</option></select>
          <label className="check small"><input type="checkbox" checked={own.rcbo} onChange={(e) => setOwn({ ...own, rcbo: e.target.checked })} /> als FI/LS</label>
          <button type="button" className="btn small" data-build="eigen" onClick={() => put(customPart(own.ch, own.rated, own.kind, own.rcbo))}><Plus size={15} /> {own.ch}{own.rated}{own.kind === '3' ? ' 3-polig' : ''} einbauen</button>
        </div></div>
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
        {picked.kind === 'extra' ? <>
          <strong>{EXTRAS[picked.extra!].material}</strong> <span className="small muted">{EXTRAS[picked.extra!].note}</span>
          <button type="button" className="btn small" data-build-remove onClick={() => { removeExtra(board.id, picked.extra!); setSel(''); }}><Trash2 size={15} /> Entfernen</button>
        </> : picked.kind === 'rcd' ? <>
          <strong>{picked.rcd}</strong> <span className="small muted">RCD mit {nCount(picked.rcd)} Stromkreis(en) dahinter</span>
          <Field label="Typ" help="A: üblich · F: Geräte mit Umrichter · B: glatte Gleichfehlerströme"><select aria-label="RCD-Typ" data-rcd-type value={board.rcdInfo?.[picked.rcd]?.type ?? ''} onChange={(e) => updateBoard(board.id, (b) => ({ ...b, rcdInfo: { ...(b.rcdInfo ?? {}), [picked.rcd]: { ...(b.rcdInfo?.[picked.rcd] ?? {}), type: (e.target.value || undefined) as RcdType | undefined } } }))}><option value="">noch offen</option><option value="A">Typ A</option><option value="F">Typ F</option><option value="B">Typ B</option></select></Field>
          <Field label="Bemessungsstrom"><select aria-label="RCD-Bemessungsstrom" data-rcd-rated value={board.rcdInfo?.[picked.rcd]?.rated ?? ''} onChange={(e) => updateBoard(board.id, (b) => ({ ...b, rcdInfo: { ...(b.rcdInfo ?? {}), [picked.rcd]: { ...(b.rcdInfo?.[picked.rcd] ?? {}), rated: Number(e.target.value) || undefined } } }))}><option value="">noch offen</option>{[25, 40, 63].map((x) => <option key={x} value={x}>{x} A</option>)}</select></Field>
          <button type="button" className="btn small" data-build-remove onClick={() => { if (nCount(picked.rcd) && !confirm(`${picked.rcd} entfernen? Seine Stromkreise bleiben erhalten und stehen danach ohne FI da.`)) return; updateBoard(board.id, (b) => removeRcd(b, picked.rcd)); setSel(''); }}><Trash2 size={15} /> FI entfernen</button>
        </> : <>
          <strong>{picked.circuit!.nr}</strong>
          <Field label="Versorgt"><input type="text" aria-label="Versorgt (Baukasten)" placeholder="z. B. Küche Steckdosen" value={picked.circuit!.name} onChange={(e) => updateBoard(board.id, (b) => ({ ...b, circuits: b.circuits.map((c) => (c.id === picked.key ? { ...c, name: e.target.value } : c)) }))} /></Field>
          <Field label="Fehlerstromschutz"><select aria-label="Hängt hinter" value={picked.circuit!.rcbo ? '#rcbo' : picked.rcd} data-build-move onChange={(e) => setCircuit(picked.key, e.target.value === '#rcbo' ? { rcbo: true, rcd: '' } : { rcbo: undefined, rcd: e.target.value })}><option value="">ohne FI</option>{lay.rcds.map((r) => <option key={r} value={r}>hinter {r}</option>)}<option value="#rcbo">eigener FI/LS-Schalter</option></select></Field>
          {afddApplies(picked.circuit!) && <label className="check"><input type="checkbox" data-build-afdd checked={!!picked.circuit!.afdd} onChange={(e) => setCircuit(picked.key, { afdd: e.target.checked || undefined })} /> mit Brandschutzschalter (AFDD)</label>}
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
      <Notice>Das Bild ist ein Schema zum Planen, kein Stromlaufplan nach Norm. Auf einer echten Phasenschiene ergibt sich der Außenleiter aus dem Platz des Geräts, und die Lage der N-Klemme am RCD ist je Hersteller verschieden. Breiten sind Annahmen fürs Bild (1 TE je Pol, RCD 4 TE, FI/LS und AFDD 2 TE, Hauptschalter 3 TE, Überspannungsschutz 4 TE, Löschmodul 2 TE) – je Hersteller verschieden. Der Hauptschalter ist 3-polig gezeichnet, der Neutralleiter läuft durch. Jeder RCD braucht seine eigene N-Schiene. Anschließen und Prüfen ist Sache der Elektrofachkraft.</Notice>
    </Card>
  );
}

const STATE: Record<CheckState, { label: string; cls: string }> = { ok: { label: 'passt', cls: 'ok' }, todo: { label: 'fehlt', cls: 'todo' }, check: { label: 'prüfen', cls: 'pruef' }, info: { label: 'Hinweis', cls: 'info' } };
const ADD_LABEL: Record<ExtraId | 'fi', string> = { haupt: 'Hauptschalter einbauen', spd: 'Überspannungsschutz einbauen', loesch: 'Löschmodul einbauen', fi: 'FI einbauen' };
/** Meister-Check: Risikofragen und eine Prüfliste in der Reihenfolge des Aufbaus. */
export function BoardCheckCard({ board }: { board: Board }) {
  const items = masterCheck(board), risk = board.risk ?? {};
  const open = items.filter((i) => i.state === 'todo').length, toCheck = items.filter((i) => i.state === 'check').length;
  const setRisk = (k: keyof BoardRisk, v: boolean) => updateBoard(board.id, (b) => ({ ...b, risk: { ...(b.risk ?? {}), [k]: v || undefined } }));
  return (
    <Card title="Meister-Check: Ist der Verteiler rund?">
      <p className="small muted">Kreuze an, was auf das Gebäude zutrifft. Die Liste darunter geht den Verteiler in der Reihenfolge durch, in der man ihn aufbaut.</p>
      <div className="bc-risks no-print" data-check-risks>
        {RISKS.map((r) => <label key={r.id} className={`bc-risk ${risk[r.id] ? 'on' : ''}`} title={r.help}><input type="checkbox" checked={!!risk[r.id]} data-risk={r.id} onChange={(e) => setRisk(r.id, e.target.checked)} /><span><strong>{r.label}</strong><small>{r.help}</small></span></label>)}
      </div>
      <p className="bc-sum" data-check-sum><strong>{open}</strong> fehlt · <strong>{toCheck}</strong> prüfen · <strong>{items.filter((i) => i.state === 'ok').length}</strong> passt</p>
      <ol className="bc-list" data-check-list>
        {items.map((i) => (
          <li key={i.id} className={`bc-item ${STATE[i.state].cls}`} data-check={i.id} data-check-state={i.state}>
            <span className="bc-icon" aria-hidden>{i.state === 'ok' ? <Check size={16} /> : i.state === 'todo' ? <CircleAlert size={16} /> : i.state === 'check' ? <Search size={16} /> : <Info size={16} />}</span>
            <div>
              <p className="bc-head"><strong>{i.title}</strong> <span className={`bc-badge ${STATE[i.state].cls}`}>{STATE[i.state].label}</span> <span className="bc-src">{i.source === 'Norm' ? 'Norm (über Fachartikel)' : i.source === 'Hersteller' ? 'Herstellerangabe' : 'übliche Praxis'}</span></p>
              <p className="bc-text">{i.text}</p>
              {i.add && <button type="button" className="btn small no-print" data-check-add={i.add} onClick={() => (i.add === 'fi' ? addRcdTo(board) : addExtra(board.id, i.add as ExtraId))}><Plus size={15} /> {ADD_LABEL[i.add]}</button>}
            </div>
          </li>
        ))}
      </ol>
      <Notice>Die Liste ist eine Gedächtnisstütze, kein Nachweis. Die Aussagen zu Normen stammen aus Fachartikeln und Herstellerunterlagen; die Normtexte selbst hat das Programm nicht. „passt“ heißt: Das Bauteil ist eingeplant – nicht: Die Anlage erfüllt die Norm. Planung, Risikobewertung, Errichten und Prüfen gehören zur Elektrofachkraft.</Notice>
    </Card>
  );
}
