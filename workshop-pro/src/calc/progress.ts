/**
 * Fortschritt zum Mitfiebern: Punkte (XP), Stufen vom Lehrling zur Legende, Tagesziel, Serie und Abzeichen.
 * Reine Spielmechanik der App – nichts davon hat mit Normen oder Messwerten zu tun.
 */
export type ProgressKind = 'tick' | 'done' | 'big';
export const XP: Record<ProgressKind, number> = { tick: 2, done: 10, big: 30 };

/** Stufen: benötigte Gesamtpunkte. Danach je Stufe +1200. */
const THRESHOLDS = [0, 50, 150, 300, 500, 800, 1200, 1800, 2600, 3600];
const TITLES = ['Lehrling', 'Lehrling, 2. Jahr', 'Lehrling, 3. Jahr', 'Geselle', 'Erfahrener Geselle', 'Vorarbeiter', 'Meister', 'Obermeister', 'Werkstatt-Ass', 'Haus-Legende'];
export const levelStart = (level: number) => (level <= THRESHOLDS.length ? THRESHOLDS[level - 1] : THRESHOLDS[THRESHOLDS.length - 1] + (level - THRESHOLDS.length) * 1200);
export function levelOf(xp: number): { level: number; title: string; from: number; to: number; pct: number } {
  let level = 1;
  while (xp >= levelStart(level + 1)) level++;
  const from = levelStart(level), to = levelStart(level + 1);
  const title = level <= TITLES.length ? TITLES[level - 1] : `${TITLES[TITLES.length - 1]} ${level - TITLES.length + 1}`;
  return { level, title, from, to, pct: Math.min(100, ((xp - from) / (to - from)) * 100) };
}

export interface Progress {
  xp: number;
  /** Punkte je Tag (JJJJ-MM-TT), die letzten 60 Tage */
  days: Record<string, number>;
  done: number; ticks: number; bigs: number;
  streak: number; bestStreak: number; lastDay: string;
  /** Tage mit erreichtem Tagesziel */
  goalDays: number; goalDay: string;
  early: number; late: number; weekend: number;
  /** freigeschaltete Abzeichen: id → Datum */
  badges: Record<string, string>;
}
export const EMPTY_PROGRESS: Progress = { xp: 0, days: {}, done: 0, ticks: 0, bigs: 0, streak: 0, bestStreak: 0, lastDay: '', goalDays: 0, goalDay: '', early: 0, late: 0, weekend: 0, badges: {} };
export const DAILY_GOAL = 40;

export interface Badge { id: string; title: string; text: string; icon: string; test: (p: Progress) => boolean }
export const BADGES: Badge[] = [
  { id: 'erster', title: 'Erster Haken', text: 'Das erste Mal etwas abgehakt.', icon: '✅', test: (p) => p.ticks + p.done >= 1 },
  { id: 'zehn', title: 'Läuft bei dir', text: '10 Sachen erledigt.', icon: '🔧', test: (p) => p.done >= 10 },
  { id: 'fuenfzig', title: 'Macher', text: '50 Sachen erledigt.', icon: '🛠️', test: (p) => p.done >= 50 },
  { id: 'hundert', title: 'Hundertschaft', text: '100 Sachen erledigt.', icon: '💯', test: (p) => p.done >= 100 },
  { id: 'fuenfhundert', title: 'Unaufhaltsam', text: '500 Sachen erledigt.', icon: '🚀', test: (p) => p.done >= 500 },
  { id: 'haken100', title: 'Abhak-Profi', text: '100 Haken gesetzt.', icon: '☑️', test: (p) => p.ticks >= 100 },
  { id: 'gross', title: 'Großer Wurf', text: 'Etwas ganz fertig gemacht.', icon: '🎉', test: (p) => p.bigs >= 1 },
  { id: 'gross10', title: 'Projekt-Profi', text: '10 große Sachen fertig.', icon: '🏆', test: (p) => p.bigs >= 10 },
  { id: 'serie3', title: 'Dranbleiber', text: '3 Tage in Folge aktiv.', icon: '🔥', test: (p) => p.bestStreak >= 3 },
  { id: 'serie7', title: 'Wochen-Serie', text: '7 Tage in Folge aktiv.', icon: '📅', test: (p) => p.bestStreak >= 7 },
  { id: 'serie30', title: 'Eiserne Serie', text: '30 Tage in Folge aktiv.', icon: '⛓️', test: (p) => p.bestStreak >= 30 },
  { id: 'ziel', title: 'Tagesziel', text: 'Das Tagesziel zum ersten Mal geschafft.', icon: '🎯', test: (p) => p.goalDays >= 1 },
  { id: 'ziel10', title: 'Zielsicher', text: '10 Mal das Tagesziel geschafft.', icon: '🏹', test: (p) => p.goalDays >= 10 },
  { id: 'frueh', title: 'Frühaufsteher', text: 'Vor 7 Uhr etwas erledigt.', icon: '🌅', test: (p) => p.early >= 1 },
  { id: 'spaet', title: 'Nachtschicht', text: 'Nach 22 Uhr etwas erledigt.', icon: '🌙', test: (p) => p.late >= 1 },
  { id: 'wochenende', title: 'Wochenend-Held', text: 'Am Wochenende etwas erledigt.', icon: '🛡️', test: (p) => p.weekend >= 1 },
  { id: 'geselle', title: 'Gesellenbrief', text: 'Stufe „Geselle“ erreicht.', icon: '📜', test: (p) => levelOf(p.xp).level >= 4 },
  { id: 'meister', title: 'Meisterbrief', text: 'Stufe „Meister“ erreicht.', icon: '🎓', test: (p) => levelOf(p.xp).level >= 7 },
];

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const prevDay = (key: string) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1, 12)); };

export interface ProgressStep { next: Progress; gained: number; levelUp: { level: number; title: string } | null; newBadges: Badge[]; goalReached: boolean }

/** Eine Belohnung verbuchen. `now` bestimmt Tag, Uhrzeit und Wochentag. */
export function addProgress(p: Progress, kind: ProgressKind, now = new Date(), goal = DAILY_GOAL): ProgressStep {
  const day = dayKey(now), gained = XP[kind];
  const before = levelOf(p.xp);
  let streak = p.streak;
  if (p.lastDay !== day) streak = p.lastDay === prevDay(day) ? p.streak + 1 : 1;
  const todayXp = (p.days[day] ?? 0) + gained;
  const keys = Object.keys({ ...p.days, [day]: 0 }).sort().slice(-60);
  const days: Record<string, number> = {};
  for (const k of keys) days[k] = k === day ? todayXp : p.days[k];
  const hour = now.getHours(), wd = now.getDay();
  const goalReached = p.goalDay !== day && todayXp >= goal;
  const next: Progress = {
    ...p, xp: p.xp + gained, days, streak, bestStreak: Math.max(p.bestStreak, streak), lastDay: day,
    done: p.done + (kind === 'tick' ? 0 : 1), ticks: p.ticks + (kind === 'tick' ? 1 : 0), bigs: p.bigs + (kind === 'big' ? 1 : 0),
    goalDays: p.goalDays + (goalReached ? 1 : 0), goalDay: goalReached ? day : p.goalDay,
    early: p.early + (kind !== 'tick' && hour < 7 ? 1 : 0), late: p.late + (kind !== 'tick' && hour >= 22 ? 1 : 0), weekend: p.weekend + (kind !== 'tick' && (wd === 0 || wd === 6) ? 1 : 0),
    badges: { ...p.badges },
  };
  const newBadges = BADGES.filter((b) => !next.badges[b.id] && b.test(next));
  for (const b of newBadges) next.badges[b.id] = day;
  const after = levelOf(next.xp);
  return { next, gained, levelUp: after.level > before.level ? { level: after.level, title: after.title } : null, newBadges, goalReached };
}

/** Punkte der letzten n Tage (ältester zuerst), auch Tage ohne Punkte. */
export function lastDays(p: Progress, n: number, now = new Date()): { day: string; xp: number }[] {
  const out: { day: string; xp: number }[] = [];
  let k = dayKey(now);
  for (let i = 0; i < n; i++) { out.unshift({ day: k, xp: p.days[k] ?? 0 }); k = prevDay(k); }
  return out;
}
/** Serie, wie sie heute angezeigt wird (gestern zuletzt aktiv zählt noch). */
export const liveStreak = (p: Progress, now = new Date()) => (p.lastDay === dayKey(now) || p.lastDay === prevDay(dayKey(now)) ? p.streak : 0);

export function sanitizeProgress(raw: unknown): Progress {
  const r = (raw ?? {}) as Partial<Progress>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  const days = r.days && typeof r.days === 'object' ? Object.fromEntries(Object.entries(r.days).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0)) : {};
  return {
    xp: n(r.xp), days: days as Record<string, number>, done: n(r.done), ticks: n(r.ticks), bigs: n(r.bigs),
    streak: n(r.streak), bestStreak: n(r.bestStreak), lastDay: s(r.lastDay), goalDays: n(r.goalDays), goalDay: s(r.goalDay), early: n(r.early), late: n(r.late), weekend: n(r.weekend),
    badges: Object.fromEntries(Object.entries(r.badges && typeof r.badges === 'object' ? r.badges : {}).filter(([k, v]) => BADGES.some((b) => b.id === k) && typeof v === 'string')) as Record<string, string>,
  };
}
