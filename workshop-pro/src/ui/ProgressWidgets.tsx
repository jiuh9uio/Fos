import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BadgeCheck, CalendarCheck, CheckCheck, Crosshair, Flame, GraduationCap, Hammer, Link2, Lock, Medal, Moon, Rocket, ScrollText, Shield, Sunrise, Target, Trophy, Wrench, type LucideIcon } from 'lucide-react';
import { BADGES, DAILY_GOAL, dayKey, lastDays, levelOf, liveStreak } from '../calc/progress';
import { useProgress } from './reward';
import { PageHeader } from './components';

/** Sachliche Symbole statt Emojis. */
const BADGE_ICON: Record<string, LucideIcon> = { erster: BadgeCheck, zehn: Wrench, fuenfzig: Hammer, hundert: Medal, fuenfhundert: Rocket, haken100: CheckCheck, gross: Award, gross10: Trophy, serie3: Flame, serie7: CalendarCheck, serie30: Link2, ziel: Target, ziel10: Crosshair, frueh: Sunrise, spaet: Moon, wochenende: Shield, geselle: ScrollText, meister: GraduationCap };
export function BadgeIcon({ id, size = 18, locked }: { id: string; size?: number; locked?: boolean }) {
  const I = locked ? Lock : BADGE_ICON[id] ?? Award;
  return <span className="badge-ico" aria-hidden><I size={size} /></span>;
}

/** Ring mit Fortschritt 0–100 %. */
export function Ring({ pct, size = 88, stroke = 9, children, gold }: { pct: number; size?: number; stroke?: number; children?: React.ReactNode; gold?: boolean }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return (
    <div className={`pr-ring ${gold ? 'gold' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="pr-track" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} className="pr-fill" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="pr-ring-in">{children}</div>
    </div>
  );
}

/** Kleine Stufen-Anzeige (Kopfzeile/Seitenleiste); leuchtet kurz auf, wenn Punkte dazukommen. */
export function LevelChip({ compact }: { compact?: boolean }) {
  const p = useProgress();
  const lv = levelOf(p.xp);
  const [bump, setBump] = useState(false);
  const last = useRef(p.xp);
  useEffect(() => {
    if (p.xp > last.current) { setBump(true); const t = window.setTimeout(() => setBump(false), 700); last.current = p.xp; return () => window.clearTimeout(t); }
    last.current = p.xp;
  }, [p.xp]);
  return (
    <Link to="/erfolge" className={`level-chip ${bump ? 'bump' : ''} ${compact ? 'compact' : ''}`} aria-label={`Stufe ${lv.level}, ${lv.title}, ${p.xp} Punkte – Erfolge ansehen`} data-level-chip>
      <span className="lc-lv">{lv.level}</span>
      {!compact && <span className="lc-text"><span className="lc-title">{lv.title}</span><span className="lc-bar"><i style={{ width: `${lv.pct}%` }} /></span></span>}
    </Link>
  );
}

/** Startseite: Stufe, Tagesziel, Serie, letzte 7 Tage. */
export function ProgressCard() {
  const p = useProgress();
  const lv = levelOf(p.xp), today = p.days[dayKey(new Date())] ?? 0, streak = liveStreak(p), week = lastDays(p, 7);
  const max = Math.max(DAILY_GOAL, ...week.map((d) => d.xp));
  const goalPct = (today / DAILY_GOAL) * 100;
  const recent = BADGES.filter((b) => p.badges[b.id]).sort((a, b) => (p.badges[b.id] < p.badges[a.id] ? -1 : 1)).slice(0, 4);
  return (
    <Link to="/erfolge" className="progress-card" data-progress-card aria-label="Fortschritt und Erfolge ansehen">
      <Ring pct={lv.pct} size={84}><b className="pr-big">{lv.level}</b><span className="pr-small">Stufe</span></Ring>
      <div className="pc-main">
        <strong className="pc-title">{lv.title}</strong>
        <span className="small muted">{p.xp} XP · noch {lv.to - p.xp} bis Stufe {lv.level + 1}</span>
        <div className="pc-week" aria-label="Punkte der letzten 7 Tage">
          {week.map((d) => <span key={d.day} className={`pc-day ${d.xp >= DAILY_GOAL ? 'hit' : ''}`} title={`${d.day}: ${d.xp} XP`}><i style={{ height: `${Math.max(4, (d.xp / max) * 100)}%` }} /></span>)}
        </div>
      </div>
      <Ring pct={goalPct} size={70} stroke={8} gold={goalPct >= 100}><Target size={16} aria-hidden /><span className="pr-small">{Math.min(today, 999)}/{DAILY_GOAL}</span></Ring>
      <div className="pc-side">
        <span className={`pc-streak ${streak > 1 ? 'hot' : ''}`}><Flame size={18} aria-hidden /><b>{streak}</b> {streak === 1 ? 'Tag' : 'Tage'}</span>
        {recent.length > 0 && <span className="pc-badges" aria-label="Letzte Abzeichen">{recent.map((b) => <span key={b.id} title={b.title}><BadgeIcon id={b.id} size={14} /></span>)}</span>}
      </div>
    </Link>
  );
}

/** Seite „Erfolge“. */
export default function ErfolgePage() {
  const p = useProgress();
  const lv = levelOf(p.xp), today = p.days[dayKey(new Date())] ?? 0, streak = liveStreak(p), days = lastDays(p, 14);
  const max = Math.max(DAILY_GOAL, ...days.map((d) => d.xp));
  const got = BADGES.filter((b) => p.badges[b.id]).length;
  return (
    <div className="erfolge-page">
      <PageHeader moduleId="erfolge" title="Erfolge" subtitle="Punkte für alles, was du erledigst – Stufen, Serien und Abzeichen" />
      <section className="card er-hero">
        <Ring pct={lv.pct} size={132} stroke={12}><b className="pr-big xl">{lv.level}</b><span className="pr-small">Stufe</span></Ring>
        <div>
          <h2 className="er-title">{lv.title}</h2>
          <p className="muted">{p.xp} XP gesamt · noch <b>{lv.to - p.xp} XP</b> bis Stufe {lv.level + 1}</p>
          <div className="lc-bar big"><i style={{ width: `${lv.pct}%` }} /></div>
          <p className="small muted">Abhaken +2 · Erledigt +10 · Ganz fertig +30 XP</p>
        </div>
      </section>
      <div className="er-stats">
        <section className="card er-stat"><Ring pct={(today / DAILY_GOAL) * 100} size={76} stroke={8} gold={today >= DAILY_GOAL}><Target size={18} aria-hidden /></Ring><div><strong>{today}/{DAILY_GOAL} XP</strong><span className="small muted">Tagesziel · {p.goalDays}× geschafft</span></div></section>
        <section className="card er-stat"><span className={`er-flame ${streak > 1 ? 'hot' : ''}`}><Flame size={34} aria-hidden /></span><div><strong>{streak} {streak === 1 ? 'Tag' : 'Tage'} in Folge</strong><span className="small muted">Rekord: {p.bestStreak} Tage</span></div></section>
        <section className="card er-stat"><span className="er-flame"><Trophy size={34} aria-hidden /></span><div><strong>{p.done} erledigt</strong><span className="small muted">{p.ticks} abgehakt · {p.bigs} ganz fertig</span></div></section>
      </div>
      <section className="card">
        <h2 className="sub-h">Die letzten 14 Tage</h2>
        <div className="er-chart" aria-label="Punkte je Tag">
          {days.map((d) => <div key={d.day} className={`er-col ${d.xp >= DAILY_GOAL ? 'hit' : ''}`} title={`${d.day}: ${d.xp} XP`}><i style={{ height: `${Math.max(3, (d.xp / max) * 100)}%` }} /><span>{Number(d.day.slice(8))}</span></div>)}
        </div>
        <p className="small muted">Gelb = Tagesziel ({DAILY_GOAL} XP) geschafft.</p>
      </section>
      <section className="card">
        <h2 className="sub-h">Abzeichen ({got} von {BADGES.length})</h2>
        <div className="er-badges">
          {BADGES.map((b) => {
            const on = !!p.badges[b.id];
            return (
              <div key={b.id} className={`er-badge ${on ? 'on' : ''}`} data-badge={b.id}>
                <BadgeIcon id={b.id} size={20} locked={!on} />
                <strong>{b.title}</strong>
                <span className="small muted">{b.text}</span>
                {on && <span className="small er-date">seit {p.badges[b.id].split('-').reverse().join('.')}</span>}
              </div>
            );
          })}
        </div>
      </section>
      <p className="small muted">Konfetti, Töne und Vibration lassen sich in den <Link to="/einstellungen?zeige=aussehen">Einstellungen</Link> abschalten. Punkte und Abzeichen sind im Backup enthalten.</p>
    </div>
  );
}
