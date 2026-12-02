import './boot';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { applyTheme, settingsStore } from './store/settings';
import './ui/styles.css';
import { applyPerformance } from './ui/renderMode';
import { migrateDraftScope } from './store/projects';

// Rechner-Stände gehören ab 0.81 zum Projekt: bisherige Stände einmalig dem aktiven Projekt zuordnen
migrateDraftScope();
applyTheme(settingsStore.get().theme);
applyPerformance(settingsStore.get().performance);
// Service Worker nur über http(s); in der Desktop-App (file://) sind alle Dateien ohnehin lokal.
if (location.protocol.startsWith('http')) registerSW({ immediate: true });
// Täglicher Sicherungsstand – etwas später, damit der Start nicht wartet
setTimeout(() => { void import('./store/snapshots').then((m) => m.dailySnapshot(__APP_VERSION__)).catch((e) => import('./store/diag').then((d) => d.logError('Tägliche Sicherung', e))); }, 8000);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
