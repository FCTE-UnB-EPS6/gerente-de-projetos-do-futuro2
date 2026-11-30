import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockApi, memoryStorage } from './api/mockApi';
import { App } from './App';

function renderAt(hash: string) {
  window.location.hash = hash;
  const api = createMockApi(memoryStorage());
  render(<App api={api} />);
  return api;
}

describe('App', () => {
  it('mostra a visão geral do projeto de exemplo', async () => {
    renderAt('#/');
    expect(await screen.findByRole('heading', { name: 'Gêmeo Digital do Gerente de Projetos' })).toBeInTheDocument();
    expect(screen.getByText(/Disciplina EPS6/)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Seções' })).toBeInTheDocument();
  });

  it('aprovar exige revisor e registra quem decidiu', async () => {
    const user = userEvent.setup();
    renderAt('#/propostas');
    const card = await screen.findByRole('article', { name: /R01/ });
    const approve = within(card).getByRole('button', { name: 'Aprovar' });
    expect(approve).toBeDisabled();
    await user.type(screen.getByLabelText('Revisor'), 'Welyngton');
    await user.click(within(screen.getByRole('article', { name: /R01/ })).getByRole('button', { name: 'Aprovar' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: /R01/ })).not.toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Mostrar'), 'todas');
    const decided = await screen.findAllByText('Decidida por Welyngton');
    expect(decided.length).toBeGreaterThanOrEqual(2);
  });

  it('kanban move tarefa pelo seletor', async () => {
    const user = userEvent.setup();
    const api = renderAt('#/kanban');
    const select = await screen.findByLabelText('Mover T09 para');
    await user.selectOptions(select, 'concluida');
    await waitFor(async () => expect((await api.getProject()).tasks.find((t) => t.id === 'T09')?.status).toBe('concluida'));
    const done = screen.getByRole('region', { name: /Concluída/ });
    await waitFor(() => expect(within(done).getByRole('article', { name: /T09/ })).toBeInTheDocument());
  });

  it('kanban cria tarefa', async () => {
    const user = userEvent.setup();
    renderAt('#/kanban');
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    const form = screen.getByRole('form', { name: 'Nova tarefa' });
    await user.type(within(form).getByLabelText('Título'), 'Gravar vídeo da demo');
    await user.click(within(form).getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByRole('article', { name: /Gravar vídeo da demo/ })).toBeInTheDocument();
  });

  it('gantt alterna o período e lista as tarefas', async () => {
    const user = userEvent.setup();
    renderAt('#/gantt');
    expect(await screen.findByRole('region', { name: 'Diagrama de Gantt' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Projeto inteiro' }));
    expect(screen.getAllByText(/Visão de produto, roadmap e governança/).length).toBeGreaterThan(0);
  });

  it('chat responde às sugestões', async () => {
    const user = userEvent.setup();
    renderAt('#/assistente');
    await user.click(await screen.findByRole('button', { name: 'Quais são os maiores riscos?' }));
    const log = screen.getByRole('log');
    expect(await within(log).findByText(/main e develop divergentes/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Sua pergunta'), 'tarefas da D06{Enter}');
    expect(await within(log).findByText(/Revisar PRs abertos da D06/)).toBeInTheDocument();
  });

  it('registra risco e atualiza o registro', async () => {
    const user = userEvent.setup();
    renderAt('#/riscos');
    await user.type(await screen.findByLabelText('Código'), 'R07');
    await user.type(screen.getByLabelText('Responsável'), 'D02');
    await user.type(screen.getByLabelText('Descrição'), 'Servidor de demo fora do ar');
    await user.selectOptions(screen.getByLabelText('Probabilidade (1–5)'), '5');
    await user.selectOptions(screen.getByLabelText('Impacto (1–5)'), '5');
    expect(screen.getByText('crítico', { selector: '.badge' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Registrar risco' }));
    expect(await screen.findByRole('cell', { name: 'Servidor de demo fora do ar' })).toBeInTheDocument();
  });

  it('não deixa registrar código repetido', async () => {
    const user = userEvent.setup();
    renderAt('#/riscos');
    await user.type(await screen.findByLabelText('Código'), 'R01');
    await user.type(screen.getByLabelText('Responsável'), 'x');
    await user.type(screen.getByLabelText('Descrição'), 'y');
    await user.click(screen.getByRole('button', { name: 'Registrar risco' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('risco R01 já registrado');
  });

  it('transição de fase segue as regras', async () => {
    const user = userEvent.setup();
    renderAt('#/');
    const group = await screen.findByRole('heading', { name: 'Ciclo de vida' });
    expect(group).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Execução' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Monitoramento' })).toBeInTheDocument());
  });

  it('predição mostra a estimativa local no modo demo', async () => {
    const user = userEvent.setup();
    renderAt('#/predicao');
    await user.click(await screen.findByRole('button', { name: 'Executar predição' }));
    expect(await screen.findByText(/Estimativa local de demonstração/)).toBeInTheDocument();
    expect(screen.getByText('Prob. de estouro')).toBeInTheDocument();
  });
});
