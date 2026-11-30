import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockApi, memoryStorage } from '../api/mockApi';
import { App } from '../App';

function renderAt(hash: string) {
  window.location.hash = hash;
  render(<App api={createMockApi(memoryStorage())} />);
}

describe('chat flutuante', () => {
  it('começa fechado, só com o botão do avatar', async () => {
    renderAt('#/kanban');
    expect(await screen.findByRole('button', { name: /Conversar com Gepe/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a tela inicial abre o chat e ele responde', async () => {
    const user = userEvent.setup();
    renderAt('#/');
    await user.click(await screen.findByRole('button', { name: 'Abrir chat' }));
    const dialog = screen.getByRole('dialog', { name: /Chat com Gepe/ });
    expect(within(dialog).getByLabelText('Sua pergunta')).toHaveFocus();
    await user.type(within(dialog).getByLabelText('Sua pergunta'), 'quais os riscos?{Enter}');
    expect(await within(dialog).findByText(/main e develop divergentes/)).toBeInTheDocument();
  });

  it('minimiza, restaura e fecha', async () => {
    const user = userEvent.setup();
    renderAt('#/riscos');
    await user.click(await screen.findByRole('button', { name: /Conversar com Gepe/ }));
    await user.click(screen.getByRole('button', { name: 'Minimizar chat' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: /minimizado/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Abrir conversa com Gepe/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('region', { name: /minimizado/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar chat' }));
    expect(screen.queryByRole('region', { name: /minimizado/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Conversar com Gepe/ })).toBeInTheDocument();
  });

  it('a conversa continua na tela cheia e o flutuante some lá', async () => {
    const user = userEvent.setup();
    renderAt('#/');
    await user.click(await screen.findByRole('button', { name: 'Abrir chat' }));
    await user.type(screen.getByLabelText('Sua pergunta'), 'tarefas da D06{Enter}');
    await within(screen.getByRole('dialog')).findByText(/Revisar PRs abertos da D06/);
    await user.click(screen.getByRole('button', { name: 'Abrir em tela cheia' }));
    expect(await screen.findByRole('heading', { name: /Gepe, o gerente de projetos digital/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(screen.getByRole('log')).getByText(/Revisar PRs abertos da D06/)).toBeInTheDocument();
  });

  it('conta mensagens novas que chegam com o chat minimizado', async () => {
    const user = userEvent.setup();
    const api = createMockApi(memoryStorage());
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const slow = { ...api, chat: async (h: Parameters<typeof api.chat>[0]) => { await gate; return api.chat(h); } };
    window.location.hash = '#/';
    render(<App api={slow} />);
    await user.click(await screen.findByRole('button', { name: 'Abrir chat' }));
    await user.type(screen.getByLabelText('Sua pergunta'), 'resumo{Enter}');
    await user.click(screen.getByRole('button', { name: 'Minimizar chat' }));
    expect(screen.getByText('digitando…')).toBeInTheDocument();
    release();
    expect(await screen.findByText('1 nova(s) mensagem(ns)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Abrir conversa com Gepe/ }));
    await user.click(screen.getByRole('button', { name: 'Minimizar chat' }));
    expect(screen.getByText('gerente digital')).toBeInTheDocument();
  });

  it('lembra o estado da janela entre visitas', async () => {
    const user = userEvent.setup();
    renderAt('#/');
    await user.click(await screen.findByRole('button', { name: 'Abrir chat' }));
    expect(window.localStorage.getItem('gpf:chat-window')).toBe('open');
  });
});
