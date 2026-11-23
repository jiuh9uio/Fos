import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { applyTheme, settingsStore } from './store/settings';
import './ui/styles.css';

applyTheme(settingsStore.get().theme);
// Service Worker nur über http(s); in der Desktop-App (file://) sind alle Dateien ohnehin lokal.
if (location.protocol.startsWith('http')) registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
