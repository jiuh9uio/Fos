import './boot';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './ui/styles.css';
import { bootDone, bootFailed, bootStep, bootVersion } from './ui/bootScreen';

/** Dem Browser zwischen zwei Startschritten Zeit zum Zeichnen geben, damit der Startbildschirm den Schritt auch zeigt. */
const frame = () => new Promise<void>((r) => { requestAnimationFrame(() => r()); setTimeout(r, 60); });

async function start() {
  bootVersion(__APP_VERSION__);
  bootStep('Gespeicherte Daten werden gelesen …', 45);
  await frame();
  const [{ applyTheme, applyTouch, settingsStore }, { migrateDraftScope }, { applyPerformance }] = await Promise.all([import('./store/settings'), import('./store/projects'), import('./ui/renderMode')]);
  const { applyLook } = await import('./ui/looks');
  // Rechner-Stände gehören ab 0.81 zum Projekt: bisherige Stände einmalig dem aktiven Projekt zuordnen
  migrateDraftScope();
  bootStep('Darstellung wird eingestellt …', 60);
  await frame();
  applyTheme(settingsStore.get().theme);
  applyLook(settingsStore.get().look);
  applyPerformance(settingsStore.get().performance);
  applyTouch(settingsStore.get().touch);
  // Service Worker nur über http(s); in der Desktop-App (file://) sind alle Dateien ohnehin lokal.
  if (location.protocol.startsWith('http')) registerSW({ immediate: true });
  // Täglicher Sicherungsstand – etwas später, damit der Start nicht wartet
  setTimeout(() => { void import('./store/snapshots').then((m) => m.dailySnapshot(__APP_VERSION__)).catch((e) => import('./store/diag').then((d) => d.logError('Tägliche Sicherung', e))); }, 8000);
  // Sicherung in den gewählten Ordner (nur Windows-Programm): kurz nach dem Start und dann stündlich geprüft
  const folderTick = () => { void import('./store/folderBackup').then((m) => m.folderBackupIfDue(__APP_VERSION__)).then((r) => { if (r === 'fehler') void import('./store/diag').then((d) => d.logError('Sicherung in den Ordner', new Error('Die Sicherung in den Ordner ist fehlgeschlagen – siehe Einstellungen.'))); }).catch(() => {}); };
  setTimeout(folderTick, 15000); setInterval(folderTick, 3600_000);
  // Handy-Erfassung: Namen an das Programm melden und den Eingang abholen
  setTimeout(() => { void import('./store/phone').then((m) => m.startPhoneSync()).catch(() => {}); }, 3000);
  bootStep('Programmteile werden geladen …', 75);
  await frame();
  const { default: App } = await import('./App');
  bootStep('Oberfläche wird aufgebaut …', 90);
  await frame();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  bootDone();
}

start().catch((e: unknown) => {
  bootFailed(e instanceof Error ? e.message : String(e));
  void import('./store/diag').then((d) => d.logError('Programmstart', e)).catch(() => undefined);
});
