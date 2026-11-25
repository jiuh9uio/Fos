import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Check, Undo2 } from 'lucide-react';
import { fmtDay, nextDue, relDay, todayStr } from '../calc/recurrence';
import { completePlanTask, undoPlanEntry, usePlan, usePlanToday } from '../store/plan';
import { useRooms } from '../store/rooms';
import { Card } from '../ui/components';
import { reward } from '../ui/reward';
import './plan.css';

/** Kompakt für die Startseite: heute fällige und überfällige Aufgaben aus dem Hausmeister-Plan zum Abhaken. */
export function PlanToday() {
  const today = todayStr();
  const tasks = usePlan();
  const due = usePlanToday(today);
  const rooms = useRooms();
  const [last, setLast] = useState<{ id: string; title: string; next: string } | null>(null);
  if (tasks.length === 0) return null;
  const overdue = due.filter((d) => d.overdue > 0).length;
  const done = (id: string) => {
    const t = completePlanTask(id, undefined, today);
    if (!t) return;
    setLast({ id: t.id, title: t.title, next: nextDue(t) });
    if (due.length <= 1) reward('big', 'Alles für heute geschafft!');
    else reward('done', `Erledigt: ${t.title}`);
  };
  return (
    <Card className="plan-today" title={<><CalendarCheck size={20} aria-hidden /> Heute im Hausmeister-Plan</>} actions={<Link className="btn small" to="/plan">Zum Plan</Link>}>
      {due.length === 0 ? (
        <p className="muted">Für heute ist alles erledigt.</p>
      ) : (
        <>
          {overdue > 0 && <p className="small"><span className="badge bad">{overdue} überfällig</span></p>}
          <ul className="shop-list">
            {due.map(({ task, overdue: od }) => {
              const room = task.roomId ? rooms.find((r) => r.id === task.roomId)?.name : undefined;
              return (
                <li key={task.id} onClick={() => done(task.id)} data-plan-today={task.title}>
                  <input type="checkbox" checked={false} aria-label={`${task.title} erledigt`} onChange={() => {}} />
                  <span className="grow">
                    <strong>{task.title}</strong>
                    <span className="muted small">{[room, od > 0 ? (od === 1 ? 'seit gestern fällig' : `seit ${od} Tagen fällig`) : undefined].filter(Boolean).join(' · ')}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {last && (
        <p className="small plan-today-last" role="status">
          <Check size={16} aria-hidden /> {last.title} erledigt – nächstes Mal {relDay(last.next, today)}{relDay(last.next, today) !== fmtDay(last.next) ? ` (${fmtDay(last.next)})` : ''}.
          <button className="btn small ghost" onClick={() => { undoPlanEntry(last.id); setLast(null); }}><Undo2 size={14} /> Rückgängig</button>
        </p>
      )}
    </Card>
  );
}
