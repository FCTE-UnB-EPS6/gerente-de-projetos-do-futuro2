import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { GpfApi, NewTask, TaskPatch } from '../api/client';
import type { ProjectPhase, Risk } from '../domain/types';

const ApiContext = createContext<GpfApi | null>(null);

export function GpfProvider({ api, children }: { api: GpfApi; children: ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: api.mode === 'http' ? 1 : 0, staleTime: 5_000 } } }),
  );
  return (
    <ApiContext.Provider value={api}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ApiContext.Provider>
  );
}

export function useApi(): GpfApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('GpfProvider ausente');
  return api;
}

const keys = { project: ['project'] as const, proposals: ['proposals'] as const, health: ['health'] as const };

export function useHealth() {
  const api = useApi();
  return useQuery({ queryKey: keys.health, queryFn: () => api.health() });
}

export function useProject() {
  const api = useApi();
  return useQuery({ queryKey: keys.project, queryFn: () => api.getProject() });
}

export function useProposals() {
  const api = useApi();
  return useQuery({ queryKey: keys.proposals, queryFn: () => api.listProposals() });
}

function useProjectMutation<A>(fn: (api: GpfApi, arg: A) => Promise<unknown>) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (arg: A) => fn(api, arg),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export const useAdvancePhase = () => useProjectMutation((api, target: ProjectPhase) => api.advancePhase(target));
export const useAddRisk = () => useProjectMutation((api, risk: Risk) => api.addRisk(risk));
export const useRunAgents = () => useProjectMutation<void>((api) => api.runAgents());
export const useDecideProposal = () =>
  useProjectMutation((api, a: { id: string; reviewer: string; status: 'aprovada' | 'rejeitada' }) =>
    api.decideProposal(a.id, a.reviewer, a.status),
  );
export const useUpdateTask = () => useProjectMutation((api, a: { id: string; patch: TaskPatch }) => api.updateTask(a.id, a.patch));
export const useAddTask = () => useProjectMutation((api, task: NewTask) => api.addTask(task));
export const useReset = () => useProjectMutation<void>((api) => api.reset());
