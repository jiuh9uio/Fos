import { useEffect, useState } from 'react';
import { Award, Check, PartyPopper, Star, Target } from 'lucide-react';
import { onReward, type RewardEvent } from './reward';

const COLORS = ['#39b54a', '#7ed957', '#ffffff', '#4ea8e8', '#f2c94c', '#ff8a3d'];

/** Erfolgsmeldungen und Konfetti über der ganzen App (nur Dekoration, für Screenreader steht der Text im Status). */
export function RewardLayer() {
  const [events, setEvents] = useState<RewardEvent[]>([]);
  const [pops, setPops] = useState<RewardEvent[]>([]);
  useEffect(() => onReward((e) => {
    if (e.kind === 'tick') {
      // kleines „+2“, das aufsteigt und verblasst
      setPops((list) => [...list.slice(-4), e]);
      window.setTimeout(() => setPops((list) => list.filter((x) => x.id !== e.id)), 1000);
      return;
    }
    setEvents((list) => [...list.slice(-2), e]);
    window.setTimeout(() => setEvents((list) => list.filter((x) => x.id !== e.id)), e.kind === 'done' ? 2200 : 3400);
  }), []);
  if (events.length === 0 && pops.length === 0) return null;
  const big = events.find((e) => e.kind !== 'done');
  return (
    <div className="reward-layer no-print">
      {big && (
        <div className="confetti" aria-hidden key={big.id}>
          {Array.from({ length: 70 }, (_, i) => {
            const a = (i * 137.5) % 360, d = 22 + ((i * 53) % 60);
            return <i key={i} style={{ '--dx': `${Math.cos((a * Math.PI) / 180) * d}vw`, '--dy': `${Math.sin((a * Math.PI) / 180) * d * 0.7 - 18}vh`, '--r': `${(i * 97) % 720}deg`, background: COLORS[i % COLORS.length], animationDelay: `${(i % 7) * 0.02}s`, width: 6 + (i % 4) * 2, height: 9 + (i % 3) * 4 } as React.CSSProperties} />;
          })}
        </div>
      )}
      <div className="reward-toasts" role="status" aria-live="polite">
        {events.map((e) => (
          <div key={e.id} className={`reward-toast ${e.kind === 'done' ? 'done' : `big ${e.kind}`}`} data-reward={e.kind}>
            <span className="reward-icon">{e.kind === 'badge' ? <Award size={20} aria-hidden /> : e.kind === 'level' ? <Star size={20} aria-hidden /> : e.kind === 'goal' ? <Target size={20} aria-hidden /> : e.kind === 'big' ? <PartyPopper size={20} aria-hidden /> : <Check size={20} aria-hidden />}</span>
            <span>{e.text ?? (e.kind === 'big' ? 'Geschafft!' : 'Erledigt')}</span>
            {e.xp ? <span className="reward-xp">+{e.xp} XP</span> : null}
          </div>
        ))}
        {pops.map((e, i) => <span key={e.id} className="reward-pop" style={{ '--i': i } as React.CSSProperties} aria-hidden>+{e.xp} XP</span>)}
      </div>
    </div>
  );
}
