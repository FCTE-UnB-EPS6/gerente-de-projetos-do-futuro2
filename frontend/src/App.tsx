import { HashRouter, Route, Routes } from 'react-router';
import type { GpfApi } from './api/client';
import { ChatProvider } from './chat/ChatProvider';
import { Layout } from './components/Layout';
import { GpfProvider } from './hooks/gpf';
import { Assistant } from './pages/Assistant';
import { Gantt } from './pages/Gantt';
import { Kanban } from './pages/Kanban';
import { Overview } from './pages/Overview';
import { Predict } from './pages/Predict';
import { Proposals } from './pages/Proposals';
import { Risks } from './pages/Risks';
import { Stages } from './pages/Stages';

/** HashRouter: o GitHub Pages não tem rewrite para SPA, então as rotas ficam depois do `#`. */
export function App({ api }: { api: GpfApi }) {
  return (
    <GpfProvider api={api}>
      <ChatProvider>
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      </ChatProvider>
    </GpfProvider>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="assistente" element={<Assistant />} />
        <Route path="kanban" element={<Kanban />} />
        <Route path="gantt" element={<Gantt />} />
        <Route path="riscos" element={<Risks />} />
        <Route path="estagios" element={<Stages />} />
        <Route path="propostas" element={<Proposals />} />
        <Route path="predicao" element={<Predict />} />
        <Route path="*" element={<p>Página não encontrada.</p>} />
      </Route>
    </Routes>
  );
}
