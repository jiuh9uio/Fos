import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
