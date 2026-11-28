import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Play, Printer, RotateCcw } from 'lucide-react';
import { bendCorner, profileBend, profileFaces, type BendInput, type Face, type FlangeSide, type ProfileKind } from '../calc/profileBend';
import { fmt } from '../core/num';
import { useModuleState } from '../store/useModuleState';
import { Card, NumField, Notice, PageHeader, SaveBar, Stat } from '../ui/components';
import { reward } from '../ui/reward';
import { printPlan } from './JointTemplate';
import './profilebend.css';

export const PROFILE_MODULE = 'profilbiegen';
interface State extends BendInput { sharp: boolean; useLengths: boolean; L1v: number; L2v: number; sameT: boolean }
const DEFAULTS: State = { kind: 'L', a: 20, b: 20, tA: 2, tB: 2, angle: 90, r: 0, k: 0.5, side: 'innen', sharp: true, useLengths: false, L1v: 300, L2v: 300, sameT: true };
const ANGLES = [{ v: 90, label: '90°', sub: 'rechtwinklige Ecke' }, { v: 45, label: '45°', sub: 'halbe Ecke' }, { v: 60, label: '60°', sub: 'Sechseck-Ecke' }, { v: 30, label: '30°', sub: 'leichter Knick' }];
const sanitize = (raw: unknown, d: State): State => {
  const r = { ...d, ...(raw as Partial<State>) };
  for (const k of ['a', 'b', 'tA', 'tB', 'angle', 'r', 'k', 'L1v', 'L2v'] as const) if (typeof r[k] !== 'number' || !Number.isFinite(r[k])) r[k] = d[k];
  if (r.kind !== 'L' && r.kind !== 'U') r.kind = 'L';
  if (r.side !== 'innen' && r.side !== 'aussen') r.side = 'innen';
  return r;
};

/* ---------- kleine Piktogramme für die Auswahl ---------- */
const ProfileIcon = ({ kind }: { kind: ProfileKind }) => (
  <svg viewBox="0 0 40 30" className="pb-ico" aria-hidden>
    {kind === 'L' ? <path d="M8 4 h5 v19 h20 v4 h-25 z" /> : <path d="M6 4 h5 v19 h18 v-19 h5 v23 h-28 z" />}
  </svg>
);
const AngleIcon = ({ deg }: { deg: number }) => {
  const a = (deg * Math.PI) / 180;
  return (
    <svg viewBox="0 0 40 30" className="pb-ico line" aria-hidden>
      <path d={`M4 24 H20 L${20 + 16 * Math.cos(a)} ${24 - 16 * Math.sin(a)}`} />
    </svg>
  );
};
const SideIcon = ({ side }: { side: FlangeSide }) => (
  <svg viewBox="0 0 48 30" className="pb-ico line" aria-hidden>
    {side === 'innen'
      ? <><path d="M4 26 H24 V4" /><path d="M4 26 V18 M24 4 H16" className="acc" /></>
      : <><path d="M4 6 H24 V26" /><path d="M4 6 V14 M24 26 H32" className="acc" /></>}
  </svg>
);

/* ---------- 3D-Ansicht ---------- */
function Bend3D({ input, phi }: { input: BendInput; phi: number }) {
  const size = Math.max(input.a, input.b);
  const L = Math.max(size * 2.2, 40);
  const faces = useMemo(() => profileFaces(input, phi, L, L), [input, phi, L]);
  // Schrägbild (Kavalierperspektive): Die Biegeebene liegt unverzerrt vorn, nur die Tiefe läuft schräg nach hinten.
  // So erscheinen Knickwinkel und Gehrung in wahrer Größe – keine optische Täuschung durch Verdrehen.
  const k = 0.5, ang = (35 * Math.PI) / 180, back = (y: number) => input.b - y;
  const proj = (p: [number, number, number]) => ({ sx: p[0] + back(p[1]) * k * Math.cos(ang), sy: -p[2] - back(p[1]) * k * Math.sin(ang), d: back(p[1]) });
  const drawn = faces.map((f: Face) => {
    const pp = f.pts.map(proj);
    return { f, pp, d: pp.reduce((s, p) => s + p.d, 0) / pp.length };
  }).sort((a, b) => a.f.layer - b.f.layer || b.d - a.d);
  const corner = bendCorner(input, phi);
  const all = drawn.flatMap((x) => x.pp);
  const minX = Math.min(...all.map((p) => p.sx)), maxX = Math.max(...all.map((p) => p.sx)), minY = Math.min(...all.map((p) => p.sy)), maxY = Math.max(...all.map((p) => p.sy));
  const pad = size * 0.45, fs = Math.max(size, 12) / 6;
  let arc: ReactNode = null;
  if (corner) {
    const R = size * 1.25, cx = corner.x, cy = -corner.z; // vorn (y = b): keine Verschiebung
    const [dx, dz] = corner.dir;
    const ex = cx + R * dx, ey = cy - R * dz;
    const sweep = dz > 0 ? 0 : 1;
    const mid = Math.atan2(dz, dx) / 2;
    arc = (
      <g className="pb-angle-mark" data-angle={fmt(phi, 1)}>
        <line x1={cx - L * 0.15} y1={cy} x2={cx + R * 1.25} y2={cy} className="pb-ext" />
        <line x1={cx} y1={cy} x2={cx + R * 1.25 * dx} y2={cy - R * 1.25 * dz} className="pb-ext" />
        <path d={`M ${cx + R} ${cy} A ${R} ${R} 0 0 ${sweep} ${ex} ${ey}`} className="pb-arc" />
        <text x={cx + (R + fs * 1.4) * Math.cos(mid)} y={cy - (R + fs * 1.4) * Math.sin(mid)} fontSize={fs} textAnchor="middle" dominantBaseline="central" className="pb-arc-text">{fmt(phi, phi % 1 ? 1 : 0)}°</text>
      </g>
    );
  }
  return (
    <svg className="pb-3d" viewBox={`${minX - pad} ${minY - pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}`} role="img" aria-label={`Profil, um ${fmt(phi, 0)}° gebogen`}>
      {drawn.map(({ f, pp }, i) => <polygon key={i} className={`pb-f ${f.part}`} points={pp.map((p) => `${p.sx.toFixed(2)},${p.sy.toFixed(2)}`).join(' ')} />)}
      {arc}
    </svg>
  );
}

/* ---------- Abwicklung (gerades Profil, Seitenansicht auf Schenkel A) ---------- */
function FlatView({ input, res }: { input: BendInput; res: ReturnType<typeof profileBend> }) {
  const h = res.depth, tB = input.tB;
  const span = Math.max(res.topWidth, res.bottomWidth) / 2 + Math.max(input.a * 1.5, 25);
  const W = span * 2;
  const fs = Math.max(input.a, 12) / 9;
  const notch = res.outline.map((p) => `${p.x},${-p.z}`).join(' ');
  return (
    <svg className="pb-flat" viewBox={`${-span - 2} ${-h - fs * 4.5} ${W + 4} ${h + tB + fs * 10.5}`} role="img" aria-label="Abwicklung mit Ausschnitt">
      <defs>
        <pattern id="pb-hatch" width={fs} height={fs} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2={fs} className="pb-hatch" /></pattern>
      </defs>
      {/* Schenkel A (Ansicht) und Schenkel B (Kante) */}
      <rect x={-span} y={-h} width={W} height={h} className="pb-legA" />
      <rect x={-span} y={0} width={W} height={tB} className="pb-legB" />
      {/* Biegezone auf Schenkel B */}
      <rect x={-res.bottomWidth / 2} y={0} width={Math.max(res.bottomWidth, 0.4)} height={tB} className="pb-zone" />
      {/* Ausschnitt */}
      <polygon points={notch} className="pb-notch" />
      <polygon points={notch} fill="url(#pb-hatch)" />
      <line x1={0} y1={-h - fs} x2={0} y2={tB + fs} className="pb-center" />
      {/* Maße */}
      <g className="pb-dim">
        <line x1={-res.topWidth / 2} y1={-h - fs * 2} x2={res.topWidth / 2} y2={-h - fs * 2} />
        <text x={0} y={-h - fs * 2.6} fontSize={fs * 1.3} textAnchor="middle">{fmt(res.topWidth, 1)} mm</text>
        <line x1={span - fs} y1={-h} x2={span - fs} y2={0} />
        <text x={span - fs * 1.6} y={-h / 2} fontSize={fs * 1.3} textAnchor="end" dominantBaseline="central">{fmt(h, 1)} mm tief</text>
        <text x={0} y={tB + fs * 4.4} fontSize={fs * 1.2} textAnchor="middle" className="acc-zone">▲ hier biegen: Biegezone {fmt(res.bottomWidth, 1)} mm</text>
        {res.flankAngle > 0 && <text x={res.topWidth / 4 + fs} y={-h * 0.45} fontSize={fs * 1.1} className="acc-text">je {fmt(res.flankAngle, 1)}°</text>}
      </g>
      <text x={-span + fs * 0.6} y={-h + fs * 1.6} fontSize={fs * 1.1} className="pb-label">Schenkel A</text>
      <text x={-span + fs * 0.6} y={tB + fs * 2.4} fontSize={fs * 1.1} className="pb-label">Schenkel B (bleibt ganz)</text>
    </svg>
  );
}

/* ---------- 1:1-Schablone zum Ausdrucken ---------- */
function PrintTemplate({ input, res }: { input: BendInput; res: ReturnType<typeof profileBend> }) {
  const h = res.depth, margin = 25;
  const w = Math.max(res.topWidth, res.bottomWidth) + 2 * margin;
  const pts = res.outline.map((p) => `${p.x},${-p.z}`).join(' ');
  return createPortal(
    <div className="plan-sheet" aria-hidden>
      <section className="plan-page">
        <header><strong>Ausklinkschablone {input.kind}-Profil {fmt(input.a, 1)} × {fmt(input.b, 1)} × {fmt(input.tB, 1)} mm, Knick {fmt(input.angle, 1)}°</strong>
          <div>Ausschnitt oben {fmt(res.topWidth, 1)} mm, unten {fmt(res.bottomWidth, 1)} mm, Tiefe {fmt(h, 1)} mm{res.flankAngle ? `, Flanken je ${fmt(res.flankAngle, 1)}°` : ''}</div></header>
        <svg width={`${w}mm`} height={`${h + 14}mm`} viewBox={`${-w / 2} ${-h - 7} ${w} ${h + 14}`} data-template>
          <rect x={-w / 2} y={-h} width={w} height={h} fill="#fff" stroke="#000" strokeWidth={0.25} />
          <polygon points={pts} fill="#d0d0d0" stroke="#000" strokeWidth={0.3} />
          <text x={0} y={-h / 2} fontSize={3} textAnchor="middle" dominantBaseline="central">× weg</text>
          <line x1={0} y1={-h - 6} x2={0} y2={6} stroke="#000" strokeWidth={0.2} strokeDasharray="1.5 1" />
          <text x={1} y={-h - 3.5} fontSize={2.6}>Mitte Biegestelle</text>
          <text x={-w / 2 + 1} y={4.5} fontSize={2.6} fontWeight="700">Unterkante = Innenfläche von Schenkel B</text>
        </svg>
        <div className="plan-ruler">
          <svg width="100mm" height="6mm" viewBox="0 0 100 6" data-ruler>
            <rect x={0} y={2} width={100} height={0.6} fill="#000" />
            {Array.from({ length: 11 }, (_, k) => <rect key={k} x={k * 10 - (k === 10 ? 0.3 : 0)} y={0.5} width={0.3} height={3.6} fill="#000" />)}
          </svg>
          <span>Kontrollmaß: Diese Linie muss genau 100 mm lang sein. Sonst im Druckdialog „Tatsächliche Größe“ bzw. 100 % wählen.</span>
        </div>
        <footer>Schablone ausschneiden, mit der Unterkante an die Innenseite von Schenkel B anlegen, Mittellinie auf die angezeichnete Biegestelle. Grau = wegschneiden – bis an Schenkel B heran, aber nicht hinein.</footer>
      </section>
    </div>,
    document.body,
  );
}

export default function ProfileBendPage() {
  const { state: s, patch, reset } = useModuleState<State>(PROFILE_MODULE, DEFAULTS, sanitize);
  const input: BendInput = { ...s, tA: s.sameT ? s.tB : s.tA, r: s.sharp ? 0 : s.r, side: s.kind === 'U' ? 'innen' : s.side, L1: s.useLengths ? s.L1v : undefined, L2: s.useLengths ? s.L2v : undefined };
  const res = profileBend(input);
  const custom = !ANGLES.some((a) => a.v === s.angle);
  const [phi, setPhi] = useState(s.angle);
  const anim = useRef<number | null>(null);
  useEffect(() => { setPhi(s.angle); }, [s.angle]);
  useEffect(() => () => { if (anim.current) cancelAnimationFrame(anim.current); }, []);
  const play = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    const t0 = performance.now(), dur = 1600;
    const step = (t: number) => {
      const f = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - f, 3);
      setPhi(e * s.angle);
      if (f < 1) anim.current = requestAnimationFrame(step); else { anim.current = null; reward('tick', 'Sitzt!'); }
    };
    setPhi(0);
    anim.current = requestAnimationFrame(step);
  };

  return (
    <>
      <PageHeader moduleId={PROFILE_MODULE} title="Profil um die Ecke biegen" subtitle="L- oder U-Profil ausklinken und biegen – wie viel wegkommt, wo gebogen wird, mit 1:1-Schablone" />

      <Card title="1. Welches Profil?">
        <div className="choice-row" role="group" aria-label="Profil">
          {(['L', 'U'] as const).map((k) => <button key={k} type="button" className={`choice-btn pb-choice ${s.kind === k ? 'on' : ''}`} aria-pressed={s.kind === k} onClick={() => patch({ kind: k })}><ProfileIcon kind={k} /> {k}-Profil</button>)}
        </div>
        <div className="form-grid">
          <NumField label={s.kind === 'L' ? 'Schenkel A – wird ausgeklinkt (Höhe außen)' : 'Seitenwände – werden ausgeklinkt (Höhe außen)'} value={s.a} length unit="mm" onChange={(v) => patch({ a: v })} />
          <NumField label={s.kind === 'L' ? 'Schenkel B – wird gebogen (Breite)' : 'Steg – wird gebogen (Breite außen)'} value={s.b} length unit="mm" onChange={(v) => patch({ b: v })} />
          <NumField label="Wandstärke" value={s.tB} length unit="mm" onChange={(v) => patch({ tB: v })} />
          {!s.sameT && <NumField label="Wandstärke Schenkel A" value={s.tA} length unit="mm" onChange={(v) => patch({ tA: v })} />}
        </div>
        <label className="check"><input type="checkbox" checked={!s.sameT} onChange={(e) => patch({ sameT: !e.target.checked, tA: s.tB })} /> Schenkel unterschiedlich dick</label>
      </Card>

      <Card title="2. Um wie viel Grad knicken?">
        <div className="pb-angles" role="group" aria-label="Knickwinkel">
          {ANGLES.map((a) => <button key={a.v} type="button" className={`choice-btn pb-angle ${s.angle === a.v ? 'on' : ''}`} aria-pressed={s.angle === a.v} onClick={() => patch({ angle: a.v })}><AngleIcon deg={a.v} /><strong>{a.label}</strong><span className="small muted">{a.sub}</span></button>)}
          <button type="button" className={`choice-btn pb-angle ${custom ? 'on' : ''}`} aria-pressed={custom} onClick={() => { if (!custom) patch({ angle: 22.5 }); }}><AngleIcon deg={custom ? s.angle : 22.5} /><strong>Eigener</strong><span className="small muted">Winkel eingeben</span></button>
        </div>
        {custom && <div className="form-grid"><NumField label="Knickwinkel" value={s.angle} unit="°" onChange={(v) => patch({ angle: v })} /></div>}
        <p className="muted small">Knickwinkel = um wie viel die Richtung abknickt. 90° ergibt eine rechtwinklige Ecke; die Ecke hat dann innen {fmt(res.cornerAngle, 1)}°.</p>
      </Card>

      <Card title="3. Wie soll gebogen werden?">
        {s.kind === 'L' && (
          <div className="choice-row" role="group" aria-label="Richtung">
            <button type="button" className={`choice-btn pb-choice ${s.side === 'innen' ? 'on' : ''}`} aria-pressed={s.side === 'innen'} onClick={() => patch({ side: 'innen' })}><SideIcon side="innen" /> Schenkel A innen <span className="small">– Gehrung schließt sich (sauber)</span></button>
            <button type="button" className={`choice-btn pb-choice ${s.side === 'aussen' ? 'on' : ''}`} aria-pressed={s.side === 'aussen'} onClick={() => patch({ side: 'aussen' })}><SideIcon side="aussen" /> Schenkel A außen <span className="small">– Spalt öffnet sich</span></button>
          </div>
        )}
        <div className="choice-row" role="group" aria-label="Kante">
          <button type="button" className={`choice-btn ${s.sharp ? 'on' : ''}`} aria-pressed={s.sharp} onClick={() => patch({ sharp: true })}>Scharfe Kante</button>
          <button type="button" className={`choice-btn ${!s.sharp ? 'on' : ''}`} aria-pressed={!s.sharp} onClick={() => patch({ sharp: false, r: s.r > 0 ? s.r : 5 })}>Mit Rundung (Radius)</button>
        </div>
        {!s.sharp && <div className="form-grid"><NumField label="Innenradius" value={s.r} length unit="mm" help="Radius der Biegeform, z. B. Rohr oder gerundete Kante, um die gebogen wird" onChange={(v) => patch({ r: v })} /></div>}
        <label className="check"><input type="checkbox" checked={s.useLengths} onChange={(e) => patch({ useLengths: e.target.checked })} /> Länge bis zur Ecke vorgeben (für Zuschnitt und Lage der Biegestelle)</label>
        {s.useLengths && (
          <div className="form-grid">
            <NumField label="Länge Seite 1 bis zur Außenecke" value={s.L1v} length unit="mm" onChange={(v) => patch({ L1v: v })} />
            <NumField label="Länge Seite 2 bis zur Außenecke" value={s.L2v} length unit="mm" onChange={(v) => patch({ L2v: v })} />
          </div>
        )}
        <details className="pb-more">
          <summary>Feineinstellung</summary>
          <div className="form-grid"><NumField label="Neutrale Faser (Anteil der Wandstärke von innen)" value={s.k} onChange={(v) => patch({ k: v })} help="Annahme: Mitte (0,5). Wo die Länge beim Biegen gleich bleibt, hängt von Werkstoff und Verfahren ab – bei engen Toleranzen ein Probestück biegen und nachmessen." /></div>
        </details>
      </Card>

      {!res.ok ? <Notice kind="error">{res.errors.join(' ')}</Notice> : (
        <>
          <Card title="So wird geschnitten" actions={<button className="btn" onClick={() => { printPlan(); reward('tick'); }}><Printer size={16} /> Schablone 1:1</button>}>
            <div className="stats">
              <Stat primary label={input.side === 'innen' ? 'Ausschnitt oben' : 'Schlitz'} value={`${fmt(res.topWidth, 1)} mm`} sub={input.side === 'innen' ? 'an der Schenkelkante' : 'quer durch Schenkel A'} />
              <Stat label="Ausschnitt unten" value={`${fmt(res.bottomWidth, 1)} mm`} sub="an Schenkel B = Biegezone" />
              <Stat label="Tiefe" value={`${fmt(res.depth, 1)} mm`} sub="bis an Schenkel B" />
              {res.flankAngle > 0 && <Stat label="Schnittwinkel" value={`je ${fmt(res.flankAngle, 1)}°`} sub="gegen die Senkrechte" />}
            </div>
            <FlatView input={input} res={res} />
            {input.side === 'aussen' && <Notice kind="warn">Schenkel A außen: Nach dem Biegen klafft oben ein Spalt von etwa {fmt(res.gapTop, 1)} mm. Für eine saubere Ecke lieber „Schenkel A innen“ wählen – oder ein Eckstück aufsetzen.</Notice>}
            {res.warnings.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
            {res.cutLength !== null && (
              <div className="stats">
                <Stat primary label="Zuschnitt gesamt" value={`${fmt(res.cutLength, 1)} mm`} />
                <Stat label="Mitte Biegestelle" value={`${fmt(res.bendCenter!, 1)} mm`} sub="ab Profilanfang" />
                <Stat label="Gerade Stücke" value={`${fmt(res.straight1!, 1)} + ${fmt(res.straight2!, 1)} mm`} />
              </div>
            )}
          </Card>

          <Card title="So sieht es gebogen aus" actions={<button className="btn" onClick={play}><Play size={16} /> Biegen zeigen</button>}>
            <Bend3D input={input} phi={phi} />
            <label className="pb-slider"><span className="small muted">Biegung {fmt(phi, 0)}° von {fmt(s.angle, 1)}°</span>
              <input type="range" min={0} max={s.angle} step={0.5} value={phi} aria-label="Biegung" onChange={(e) => setPhi(Number(e.target.value))} />
            </label>
            <p className="muted small">Hellgrün: Fläche von Schenkel B, die gebogen wird. Die Ansicht zeigt die Biegeebene unverzerrt – der eingezeichnete Winkel ist der echte Knickwinkel. Die Schnittkanten von Schenkel A treffen sich nach dem Biegen{input.side === 'innen' ? ' zur Gehrung' : ' nicht – es bleibt ein Spalt'}.</p>
          </Card>

          <Card title="Schritt für Schritt">
            <ol className="pb-steps">
              <li><strong>Anzeichnen:</strong> Biegestelle mittig auf Schenkel B markieren{res.bendCenter !== null ? ` (${fmt(res.bendCenter, 1)} mm ab Anfang)` : ''} und die Linie auf Schenkel A übertragen.</li>
              <li><strong>Ausklinken:</strong> Schablone 1:1 drucken oder Maße übertragen: oben {fmt(res.topWidth, 1)} mm, unten {fmt(res.bottomWidth, 1)} mm{res.flankAngle ? `, Flanken je ${fmt(res.flankAngle, 1)}°` : ''}. Mit Feinsäge, Cuttermesser oder Knabber bis an Schenkel B heran schneiden – Schenkel B dabei nicht anritzen.</li>
              <li><strong>Entgraten:</strong> Schnittkanten glätten, Ecken im Grund nicht einkerben (sonst reißt es dort beim Biegen).</li>
              <li><strong>Biegezone erwärmen:</strong> Kunststoff nur im Streifen von {fmt(Math.max(res.bottomWidth, input.tB), 1)} mm Breite gleichmäßig erwärmen (Heißluft, Biegestab) – Temperatur laut Hersteller bzw. Datenblatt des Profils. Dünnes Aluminium kalt über eine Kante biegen; zulässigen Biegeradius beim Hersteller nachsehen.</li>
              <li><strong>Biegen:</strong> Über eine Kante{input.r > 0 ? ` bzw. Form mit ${fmt(input.r, 1)} mm Radius` : ''} auf {fmt(res.cornerAngle, 1)}° Eckwinkel biegen, bis die Schnittkanten sich treffen. Mit Winkel oder Lehre halten, bis es abgekühlt ist.</li>
              <li><strong>Fixieren:</strong> Gehrungsfuge mit einem Kleber verkleben, der zum Werkstoff passt (Angabe des Herstellers).</li>
            </ol>
            <Notice kind="warn">PVC nicht überhitzen: Verfärbt es sich oder wirft Blasen, zersetzt es sich – dabei entstehen gesundheitsschädliche Dämpfe. Gut lüften. Zuerst an einem Reststück probieren.</Notice>
          </Card>
          <PrintTemplate input={input} res={res} />
        </>
      )}
      <SaveBar moduleId={PROFILE_MODULE} defaultTitle="Profil biegen" input={s} />
      <p className="no-print"><button className="btn ghost" onClick={() => reset()}><RotateCcw size={16} /> Zurücksetzen</button></p>
    </>
  );
}
