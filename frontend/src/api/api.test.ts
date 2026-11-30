import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './client';
import { createHttpApi } from './httpApi';
import { createMockApi, estimatePrediction, memoryStorage } from './mockApi';

describe('mockApi', () => {
  it('começa com o projeto de exemplo e as propostas do monitor', async () => {
    const api = createMockApi(memoryStorage());
    const p = await api.getProject();
    expect(p.name).toBe('Gêmeo Digital do Gerente de Projetos');
    const proposals = await api.listProposals();
    expect(proposals.filter((x) => x.status === 'pendente')).toHaveLength(4);
  });

  it('não duplica propostas ao rodar os agentes de novo', async () => {
    const api = createMockApi(memoryStorage());
    const before = (await api.listProposals()).length;
    expect((await api.runAgents()).length).toBe(before);
  });

  it('decisão exige revisor e não pode ser refeita', async () => {
    const api = createMockApi(memoryStorage());
    const [first] = (await api.listProposals()).filter((x) => x.status === 'pendente');
    await expect(api.decideProposal(first!.id, '', 'aprovada')).rejects.toThrow(/revisor/);
    const d = await api.decideProposal(first!.id, 'Welyngton', 'aprovada');
    expect(d.reviewer).toBe('Welyngton');
    await expect(api.decideProposal(first!.id, 'Outro', 'rejeitada')).rejects.toBeInstanceOf(ApiError);
  });

  it('registrar risco alto sem resposta gera nova proposta', async () => {
    const api = createMockApi(memoryStorage());
    await api.addRisk({ code: 'R99', description: 'x', probability: 5, impact: 5, owner: 'Ana', response: '' });
    const ps = await api.runAgents();
    expect(ps.some((p) => p.summary.includes('R99'))).toBe(true);
    await expect(api.addRisk({ code: 'R99', description: 'x', probability: 1, impact: 1, owner: 'a', response: '' })).rejects.toThrow(/já registrado/);
  });

  it('valida transição de fase', async () => {
    const api = createMockApi(memoryStorage());
    await expect(api.advancePhase('iniciacao')).rejects.toThrow(/transição inválida/);
    expect((await api.advancePhase('execucao')).phase).toBe('execucao');
  });

  it('move tarefa, cria tarefa e valida datas', async () => {
    const api = createMockApi(memoryStorage());
    const p = await api.updateTask('T09', { status: 'concluida' });
    expect(p.tasks.find((t) => t.id === 'T09')?.status).toBe('concluida');
    await expect(api.updateTask('T09', { end: '2020-01-01' })).rejects.toThrow(/data de fim/);
    const p2 = await api.addTask({ title: 'Nova', owner: 'D01', status: 'a_fazer', start: '2026-12-01', end: '2026-12-02', stage: 'x', depends_on: [] });
    expect(p2.tasks.at(-1)?.id).toBe('T17');
  });

  it('persiste no storage e restaura', async () => {
    const storage = memoryStorage();
    const api = createMockApi(storage);
    await api.updateTask('T09', { status: 'concluida' });
    const again = createMockApi(storage);
    expect((await again.getProject()).tasks.find((t) => t.id === 'T09')?.status).toBe('concluida');
    await again.reset();
    expect((await again.getProject()).tasks.find((t) => t.id === 'T09')?.status).toBe('a_fazer');
  });

  it('avalia risco como POST /risks/assess', async () => {
    const api = createMockApi(memoryStorage());
    expect(await api.assessRisk({ code: 'X', description: 'd', probability: 4, impact: 3, owner: 'o' })).toMatchObject({ score: 12, level: 'alto' });
  });

  it('chat responde com as regras locais', async () => {
    const api = createMockApi(memoryStorage());
    const r = await api.chat([{ role: 'user', content: 'quais os riscos?' }]);
    expect(r.source).toBe('local');
    expect(r.content).toMatch(/R01/);
  });
});

describe('estimatePrediction', () => {
  it('fica entre 0 e 1 e cresce quando SPI piora', () => {
    const m = { project_name: 'p', technical_complexity: 5, scope_changes: 0, team_turnover_pct: 0, spi: 1, cpi: 1, technical_debt_hours: 0, risk_narrative: '' };
    const good = estimatePrediction(m);
    const bad = estimatePrediction({ ...m, spi: 0.5, scope_changes: 10 });
    expect(good.overrun_probability).toBeGreaterThan(0);
    expect(bad.overrun_probability).toBeLessThan(1);
    expect(bad.overrun_probability).toBeGreaterThan(good.overrun_probability);
    expect(bad.proposals).toHaveLength(1);
    expect(bad.is_anomaly).toBe(true);
  });
});

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('httpApi', () => {
  it('chama POST /risks/assess com o corpo do RiskIn', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, { code: 'R1', description: 'd', probability: 4, impact: 5, owner: 'o', response: '', score: 20, level: 'critico' }));
    const api = createHttpApi({ baseUrl: 'http://api/', projectId: 'p1', fetchImpl });
    const out = await api.assessRisk({ code: 'R1', description: 'd', probability: 4, impact: 5, owner: 'o' });
    expect(out.level).toBe('critico');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api/risks/assess');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toMatchObject({ probability: 4, impact: 5 });
  });

  it('envia token quando houver e traduz erros do FastAPI', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(422, { detail: [{ msg: 'Input should be less than or equal to 5' }] }));
    const api = createHttpApi({ baseUrl: '/api', projectId: 'p1', fetchImpl, getToken: () => 'abc' });
    await expect(api.assessRisk({ code: 'R', description: '', probability: 9, impact: 1, owner: '' })).rejects.toThrow(/less than or equal to 5/);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc');
  });

  it('rota ausente vira mensagem clara', async () => {
    const api = createHttpApi({ baseUrl: '/api', projectId: 'p1', fetchImpl: vi.fn(async () => jsonResponse(404, { detail: 'Not Found' })) });
    await expect(api.getProject()).rejects.toThrow(/GET \/projects\/p1 ainda não existe/);
  });

  it('chat cai para as regras locais quando /assistant/chat não existe', async () => {
    const { seedProject } = await import('../data/seed');
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.endsWith('/assistant/chat')) return jsonResponse(404, {});
      if (url.endsWith('/proposals')) return jsonResponse(200, []);
      return jsonResponse(200, seedProject);
    });
    const api = createHttpApi({ baseUrl: '/api', projectId: 'p1', fetchImpl: fetchImpl as unknown as typeof fetch });
    const r = await api.chat([{ role: 'user', content: 'riscos' }]);
    expect(r.source).toBe('local');
    expect(r.content).toMatch(/R01/);
  });

  it('falha de rede vira ApiError', async () => {
    const api = createHttpApi({ baseUrl: '/api', projectId: 'p1', fetchImpl: vi.fn(async () => Promise.reject(new TypeError('x'))) });
    await expect(api.health()).rejects.toThrow(/não foi possível falar com a API/);
  });
});
