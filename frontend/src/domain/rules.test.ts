import { describe, expect, it } from 'vitest';
import { seedProject } from '../data/seed';
import {
  businessDaysUntil,
  daysBetween,
  decideProposal,
  levelFromScore,
  progressPct,
  rankRisks,
  riskMonitorProposals,
  risksAbove,
  stageDeviationPct,
  stageExceedsTolerance,
  transitionError,
  validateRisk,
} from './rules';
import type { AgentProposal, Project } from './types';

const base: Project = { ...seedProject, risks: [], stages: [], tasks: [] };

describe('riscos (espelha tests/test_domain.py)', () => {
  it.each([
    [25, 'critico'],
    [20, 'critico'],
    [19, 'alto'],
    [12, 'alto'],
    [11, 'medio'],
    [5, 'medio'],
    [4, 'baixo'],
    [1, 'baixo'],
  ])('score %i → %s', (score, level) => {
    expect(levelFromScore(score)).toBe(level);
  });

  it('valida escala 1–5, código e duplicidade', () => {
    const r = { code: 'R1', description: 'x', probability: 3, impact: 3, owner: 'a', response: '' };
    expect(validateRisk(r)).toBeNull();
    expect(validateRisk({ ...r, probability: 6 })).toMatch(/probability/);
    expect(validateRisk({ ...r, impact: 0 })).toMatch(/impact/);
    expect(validateRisk({ ...r, code: ' ' })).toMatch(/code/);
    expect(validateRisk(r, [r])).toMatch(/já registrado/);
  });

  it('ordena por score e filtra por nível', () => {
    const risks = [
      { code: 'A', description: '', probability: 1, impact: 1, owner: '', response: '' },
      { code: 'B', description: '', probability: 5, impact: 5, owner: '', response: '' },
      { code: 'C', description: '', probability: 3, impact: 4, owner: '', response: '' },
    ];
    expect(rankRisks(risks).map((r) => r.code)).toEqual(['B', 'C', 'A']);
    expect(risksAbove(risks, 'alto').map((r) => r.code)).toEqual(['B', 'C']);
  });
});

describe('ciclo de vida', () => {
  it('bloqueia transição inválida', () => {
    expect(transitionError({ ...base, phase: 'iniciacao' }, 'execucao')).toMatch(/transição inválida/);
  });
  it('exige benefícios para ir ao planejamento', () => {
    expect(transitionError({ ...base, phase: 'iniciacao', expected_benefits: [] }, 'planejamento')).toMatch(/business case/);
    expect(transitionError({ ...base, phase: 'iniciacao', expected_benefits: ['x'] }, 'planejamento')).toBeNull();
  });
  it('encerramento é final', () => {
    expect(transitionError({ ...base, phase: 'encerramento' }, 'execucao')).not.toBeNull();
  });
});

describe('estágios', () => {
  it('calcula desvio e exceção', () => {
    const s = { name: 'E', budget: 100, spent: 115, tolerance_pct: 10 };
    expect(stageDeviationPct(s)).toBeCloseTo(15);
    expect(stageExceedsTolerance(s)).toBe(true);
    expect(stageExceedsTolerance({ ...s, spent: 110 })).toBe(false);
  });
});

describe('monitor de riscos', () => {
  it('gera as mesmas propostas do RiskMonitorAgent', () => {
    const project: Project = {
      ...base,
      risks: [
        { code: 'R1', description: '', probability: 5, impact: 4, owner: 'Ana', response: '' },
        { code: 'R2', description: '', probability: 4, impact: 4, owner: 'Bia', response: 'plano' },
        { code: 'R3', description: '', probability: 1, impact: 2, owner: 'Caio', response: '' },
      ],
      stages: [{ name: 'Estágio 1', budget: 100, spent: 125, tolerance_pct: 10 }],
    };
    const out = riskMonitorProposals(project);
    expect(out.map((p) => p.summary)).toEqual([
      'Definir resposta para o risco R1 (critico)',
      "Emitir relatório de exceção para o estágio 'Estágio 1'",
    ]);
    expect(out[0]?.rationale).toBe('Score 20 sem plano de resposta. Responsável: Ana.');
    expect(out[1]?.rationale).toBe('Desvio de 25.0% acima da tolerância de 10%.');
  });

  it('o projeto de exemplo gera propostas para R01, R02, R04 e para o estágio em exceção', () => {
    const summaries = riskMonitorProposals(seedProject).map((p) => p.summary);
    expect(summaries).toHaveLength(4);
    expect(summaries.join(' ')).toMatch(/R01.*R02.*R04.*MVP integrado/);
  });
});

describe('decisão humana', () => {
  const p: AgentProposal = { id: '1', agent: 'a', summary: 's', rationale: 'r', status: 'pendente', reviewer: null, created_at: '' };
  it('exige revisor', () => {
    expect(() => decideProposal(p, '  ', 'aprovada')).toThrow(/revisor/);
  });
  it('decide uma vez só', () => {
    const d = decideProposal(p, 'Welyngton', 'aprovada');
    expect(d).toMatchObject({ status: 'aprovada', reviewer: 'Welyngton' });
    expect(() => decideProposal(d, 'Outro', 'rejeitada')).toThrow(/já decidida/);
  });
});

describe('prazo', () => {
  it('2 semanas do exemplo: 14 dias corridos, 10 úteis', () => {
    expect(daysBetween('2026-11-30', seedProject.deadline)).toBe(14);
    expect(businessDaysUntil('2026-11-30', seedProject.deadline)).toBe(10);
  });
  it('progresso ignora marcos', () => {
    expect(progressPct(seedProject.tasks)).toBe(40);
    expect(progressPct([])).toBe(0);
  });
  it('nenhuma tarefa do exemplo passa do prazo', () => {
    expect(seedProject.tasks.every((t) => t.end <= seedProject.deadline && t.start <= t.end)).toBe(true);
  });
});
