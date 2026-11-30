/**
 * Implementação de `GpfApi` sobre a API FastAPI do GPF.
 *
 * Já existem no backend: `GET /health`, `POST /risks/assess` e, na branch de ML,
 * `POST /ml/predict`. As demais rotas são a proposta de contrato descrita em
 * `frontend/README.md`. Enquanto não existirem, a chamada falha com uma mensagem clara.
 * O chat cai para as regras locais quando `POST /assistant/chat` responde 404.
 */
import { answer } from '../chat/assistant';
import type { AgentProposal, Project, ProjectPhase } from '../domain/types';
import { today } from '../today';
import { ApiError, type ChatMessage, type GpfApi, type MetricsIn, type PredictionOut, type RiskIn, type RiskOut } from './client';

export interface HttpOptions {
  baseUrl: string;
  projectId: string;
  /** Token opcional para rotas protegidas (`GPF_API_TOKEN` no backend). Nunca fica no build. */
  getToken?: () => string | null;
  fetchImpl?: typeof fetch;
}

export function createHttpApi(opts: HttpOptions): GpfApi {
  const base = opts.baseUrl.replace(/\/$/, '');
  const doFetch = opts.fetchImpl ?? fetch.bind(globalThis);
  const pid = encodeURIComponent(opts.projectId);

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    let res: Response;
    try {
      res = await doFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new ApiError(`não foi possível falar com a API em ${base}`);
    }
    if (!res.ok) {
      let detail = res.statusText;
      try {
        const data = (await res.json()) as { detail?: unknown };
        if (typeof data.detail === 'string') detail = data.detail;
        else if (Array.isArray(data.detail)) detail = data.detail.map((d: { msg?: string }) => d.msg).join('; ');
      } catch {
        // corpo vazio ou não-JSON
      }
      if (res.status === 404) detail = `rota ${method} ${path} ainda não existe no backend`;
      throw new ApiError(detail, res.status);
    }
    return (await res.json()) as T;
  }

  const api: GpfApi = {
    mode: 'http',
    async health() {
      const h = await call<{ status: string; version: string }>('GET', '/health');
      return { ...h, mode: 'http' };
    },
    getProject: () => call<Project>('GET', `/projects/${pid}`),
    advancePhase: (target: ProjectPhase) => call<Project>('POST', `/projects/${pid}/phase`, { target }),
    assessRisk: (risk: RiskIn) => call<RiskOut>('POST', '/risks/assess', risk),
    addRisk: (risk) => call<Project>('POST', `/projects/${pid}/risks`, risk),
    listProposals: () => call<AgentProposal[]>('GET', `/projects/${pid}/proposals`),
    runAgents: () => call<AgentProposal[]>('POST', `/projects/${pid}/agents/run`),
    decideProposal: (id, reviewer, status) =>
      call<AgentProposal>('POST', `/proposals/${encodeURIComponent(id)}/decision`, { reviewer, status }),
    updateTask: (id, patch) => call<Project>('PATCH', `/projects/${pid}/tasks/${encodeURIComponent(id)}`, patch),
    addTask: (task) => call<Project>('POST', `/projects/${pid}/tasks`, task),
    predict: (metrics: MetricsIn) => call<PredictionOut>('POST', '/ml/predict', metrics),
    async chat(history: ChatMessage[]) {
      try {
        const r = await call<{ content: string }>('POST', '/assistant/chat', { project_id: opts.projectId, messages: history });
        return { content: r.content, source: 'api' };
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 404) throw e;
        const [project, proposals] = await Promise.all([api.getProject(), api.listProposals()]);
        const last = [...history].reverse().find((m) => m.role === 'user');
        return { content: answer(last?.content ?? '', { project, proposals, today: today() }), source: 'local' };
      }
    },
    async reset() {
      throw new ApiError('reset só existe no modo de demonstração (mock)');
    },
  };
  return api;
}
