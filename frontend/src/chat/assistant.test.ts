import { describe, expect, it } from 'vitest';
import { SEED_TODAY, seedProject } from '../data/seed';
import { riskMonitorProposals } from '../domain/rules';
import type { AgentProposal } from '../domain/types';
import { answer } from './assistant';

const proposals: AgentProposal[] = riskMonitorProposals(seedProject).map((p, i) => ({ ...p, id: String(i), created_at: '' }));
const ctx = { project: seedProject, proposals, today: SEED_TODAY };

describe('gerente digital (regras)', () => {
  it('responde sobre prazo com dias corridos e úteis', () => {
    const a = answer('Vamos conseguir entregar no prazo?', ctx);
    expect(a).toMatch(/14 dia\(s\) corridos, 10 útil/);
    expect(a).toMatch(/bloqueada/);
    expect(a).toMatch(/R01/);
  });

  it('lista os maiores riscos e os sem resposta', () => {
    const a = answer('quais os maiores riscos?', ctx);
    expect(a).toMatch(/R01 · main e develop/);
    expect(a).toMatch(/R01, R02, R04 ainda não têm plano/);
  });

  it('explica bloqueios por dependência', () => {
    expect(answer('o que está bloqueado?', ctx)).toMatch(/T12 .*esperando T07/);
  });

  it('prioriza tarefas que destravam outras', () => {
    const a = answer('O que devo priorizar hoje?', ctx);
    expect(a.split('\n')[1]).toMatch(/^• T07 Reconciliar main e develop/);
    expect(a).toMatch(/4 proposta\(s\)/);
  });

  it('fala de orçamento e exceção', () => {
    expect(answer('como está o orçamento?', ctx)).toMatch(/620 de 680 h.*\n[\s\S]*em exceção/);
  });

  it('filtra por responsável', () => {
    expect(answer('tarefas da D10', ctx)).toMatch(/T07/);
  });

  it('saudação curta mostra a ajuda, sem confundir "oi" dentro de palavras', () => {
    expect(answer('oi', ctx)).toMatch(/gerente de projetos digital/);
    expect(answer('o que foi feito?', ctx)).not.toMatch(/^Sou o gerente/);
  });

  it('sem entender, devolve o resumo', () => {
    expect(answer('qual a capital da França?', ctx)).toMatch(/Ainda não sei responder[\s\S]*fase de Monitoramento/);
  });
});
