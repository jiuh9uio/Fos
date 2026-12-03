import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PlannedPage from './modules/PlannedPage';
import { MODULES } from './modules/registry';
import { Layout } from './ui/Layout';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          {MODULES.map((m) => (
            <Route key={m.id} path={m.path} element={m.component ? <m.component /> : <PlannedPage module={m} />} />
          ))}
          {/* „Meine Geräte“ / „Maschinen-Grenzwerte“ ist seit 0.154 ein Reiter im Inventar */}
          <Route path="/geraete" element={<Navigate to="/inventar?reiter=maschinen" replace />} />
          {/* seit 0.156 zusammengelegt: alte Adressen (auch aus Lesezeichen, QR-Codes, Projekten) führen zum neuen Reiter */}
          <Route path="/pruefung" element={<Moved to="/elektro" reiter="pruefung" />} />
          <Route path="/lager" element={<Moved to="/inventar" reiter="lager" />} />
          <Route path="/normen" element={<Moved to="/nachschlagen" reiter="normen" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

/** Umzug eines Moduls in einen Reiter: Zusätze in der Adresse (z. B. ?id=…) bleiben erhalten. */
function Moved({ to, reiter }: { to: string; reiter: string }) {
  const q = new URLSearchParams(useLocation().search);
  q.set('reiter', reiter);
  return <Navigate to={`${to}?${q.toString()}`} replace />;
}
