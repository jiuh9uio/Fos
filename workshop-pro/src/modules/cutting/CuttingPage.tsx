import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../ui/components';
import { LinearPage } from './LinearPage';
import { GK_DEFAULTS, GK_MODULE, PanelPage } from './PanelPage';

type Art = 'platte' | 'gipskarton' | 'leiste';

/** Kleine Bilder statt Text: was wird zugeschnitten? */
function ArtPicture({ art }: { art: Art }) {
  if (art === 'leiste') return (
    <svg viewBox="0 0 80 48" aria-hidden className="cut-art-pic">
      <rect x="4" y="10" width="72" height="7" rx="1.5" className="cut-art-wood" />
      <rect x="4" y="21" width="56" height="7" rx="1.5" className="cut-art-wood" />
      <rect x="4" y="32" width="66" height="7" rx="1.5" className="cut-art-wood" />
    </svg>
  );
  if (art === 'gipskarton') return (
    <svg viewBox="0 0 80 48" aria-hidden className="cut-art-pic">
      <rect x="10" y="4" width="26" height="40" rx="1" className="cut-art-gk" />
      <rect x="40" y="4" width="13" height="40" rx="1" className="cut-art-gk" />
      <line x1="10.8" y1="4" x2="10.8" y2="44" className="cut-art-edge" /><line x1="35.2" y1="4" x2="35.2" y2="44" className="cut-art-edge" />
      <line x1="40.8" y1="4" x2="40.8" y2="44" className="cut-art-edge" /><line x1="52.2" y1="4" x2="52.2" y2="44" className="cut-art-edge" />
      <path d="M60 36 l12 -12 l3 3 l-12 12 z" className="cut-art-knife" />
    </svg>
  );
  return (
    <svg viewBox="0 0 80 48" aria-hidden className="cut-art-pic">
      <rect x="4" y="6" width="72" height="36" rx="1.5" className="cut-art-wood" />
      <line x1="40" y1="6" x2="40" y2="42" className="cut-art-cut" /><line x1="40" y1="24" x2="76" y2="24" className="cut-art-cut" />
    </svg>
  );
}

const ARTS: { id: Art; title: string; text: string }[] = [
  { id: 'platte', title: 'Holzplatten', text: 'Spanplatte, MDF, Multiplex, OSB …' },
  { id: 'gipskarton', title: 'Gipskarton', text: 'Einmann- und Zweimannplatte' },
  { id: 'leiste', title: 'Leisten & Latten', text: 'Balken, Latten, Profile ablängen' },
];

export default function CuttingPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('art');
  const art: Art = raw === 'leiste' || raw === 'gipskarton' ? raw : 'platte';
  return (
    <>
      <PageHeader moduleId="zuschnitt" title="Zuschnitt" subtitle="Teile mit wenig Verschnitt aufteilen – mit Schnittplan, Reststücken und Maßband" />
      <div className="cut-art" role="tablist" aria-label="Was schneidest du zu?">
        {ARTS.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={art === a.id} className={`cut-art-card ${art === a.id ? 'on' : ''}`} data-cut-art={a.id}
            onClick={() => setParams(a.id === 'platte' ? {} : { art: a.id }, { replace: true })}>
            <ArtPicture art={a.id} />
            <strong>{a.title}</strong>
            <span>{a.text}</span>
          </button>
        ))}
      </div>
      <p className="plan-first no-print" data-plan-first><span className="muted">Lieber erst das Projekt planen und die Einkaufsliste bekommen?</span>
        <Link className="btn small" to="/moebelbau">Korpus</Link>
        <Link className="btn small" to="/verkofferung">Verkofferung</Link>
        <Link className="btn small" to="/trockenbau">Wand / Decke</Link>
      </p>
      {art === 'leiste' ? <LinearPage /> : art === 'gipskarton' ? <PanelPage key="gk" moduleId={GK_MODULE} defaults={GK_DEFAULTS} /> : <PanelPage key="holz" />}
    </>
  );
}
