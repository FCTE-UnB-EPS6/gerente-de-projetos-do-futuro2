# Frontend do GPF

Painel web do Gerente de Projetos do Futuro, em React. Ele já vem com um projeto de exemplo: o próprio **Gêmeo Digital do Gerente de Projetos** ([FCTE-UnB-EPS6/gerente-de-projeto-do-futuro](https://github.com/FCTE-UnB-EPS6/gerente-de-projeto-do-futuro)), na situação de 30/11/2026 e com **2 semanas até a entrega (14/12/2026)**.

Demonstração publicada: https://fcte-unb-eps6.github.io/gerente-de-projetos-do-futuro2/

## Telas

| Rota | Tela | O que faz |
|---|---|---|
| `#/` | Visão geral | Fases do ciclo de vida (só as transições permitidas), prazo, progresso, riscos, esforço, decisões pendentes e business case |
| (todas) | Chat flutuante | Botão com o avatar do **Gerf, o gerente do futuro** no canto da tela, também acessível pelo card "Abrir chat" da visão geral. A janela pode ser aberta, minimizada (barra com contador de mensagens novas, inclusive enquanto ele digita), fechada ou levada para a tela cheia, e a conversa é a mesma nos dois lugares. `Esc` minimiza. O estado da janela fica salvo no navegador |
| `#/assistente` | Gerente digital | Chat com o gerente de projetos digital: prazo, riscos, atrasos, prioridades, orçamento, propostas e tarefas por responsável |
| `#/kanban` | Kanban | Tarefas por status. Os cartões podem ser arrastados ou movidos pelo seletor, que também funciona no teclado. Tem filtro por responsável e criação de tarefa |
| `#/gantt` | Gantt | Cronograma da reta final ou do projeto inteiro, com linhas de hoje e da entrega, marcos e tarefas atrasadas |
| `#/riscos` | Riscos | Matriz P×I, registro ordenado por score e avaliação, com a mesma regra de `POST /risks/assess` |
| `#/estagios` | Estágios | Orçado × usado × tolerância, para a gestão por exceção do PRINCE2 |
| `#/propostas` | Propostas | Caixa de decisões dos agentes. Aprovar e rejeitar exigem um revisor identificado, e cada proposta só pode ser decidida uma vez |
| `#/predicao` | Risco preditivo | Formulário de `POST /ml/predict`, que existe na branch de ML |

## Rodando

```bash
cd frontend
npm ci
npm run dev        # http://localhost:5173
npm run check      # lint + tipos + testes + build
```

## Modos de dados

A UI só conhece a interface `GpfApi` (`src/api/client.ts`). A implementação é escolhida no build por `VITE_API_MODE` (ver `.env.example`):

- **`mock`** (padrão, usado no GitHub Pages): tudo roda no navegador e o estado fica no `localStorage`. As regras do backend foram portadas em `src/domain/rules.ts` e os testes as conferem contra os mesmos casos de `tests/`. O botão "Restaurar dados de exemplo" volta ao estado inicial.
- **`http`**: fala com a API FastAPI. Em dev, `VITE_API_URL=/api` passa pelo proxy do Vite até `http://localhost:8000` (`make run`).

O chat usa `POST /assistant/chat` quando essa rota existe. Se ela responder 404, o chat cai para as regras locais (`src/chat/assistant.ts`). Essas regras são determinísticas, não usam LLM e só sugerem: nunca alteram dados.

## Integração com o backend

Os tipos do backend são gerados do OpenAPI:

```bash
make run                      # na raiz, sobe a API
npm run gen:api               # gera src/api/schema.gen.ts a partir de /openapi.json
```

Situação de cada rota que o frontend usa:

| Método e rota | Corpo, resposta | Situação |
|---|---|---|
| `GET /health` | resposta `{status, version}` | **existe** |
| `POST /risks/assess` | corpo `RiskIn`, resposta `RiskOut` | **existe** |
| `POST /ml/predict` | corpo `MetricsIn`, resposta `PredictionOut` | existe na branch `feat/ml-riscos-preditivos` |
| `GET /projects/{id}` | resposta `Project` (com `stages`, `risks`, `tasks`) | proposta |
| `POST /projects/{id}/phase` | corpo `{target}`, resposta `Project` (422 se a transição for inválida) | proposta |
| `POST /projects/{id}/risks` | corpo `Risk`, resposta `Project` (422 se duplicado ou inválido) | proposta |
| `GET /projects/{id}/proposals` | resposta `AgentProposal[]` | proposta |
| `POST /projects/{id}/agents/run` | resposta `AgentProposal[]` (roda os agentes, sem duplicar) | proposta |
| `POST /proposals/{id}/decision` | corpo `{reviewer, status}`, resposta `AgentProposal` (409 se já decidida) | proposta |
| `PATCH /projects/{id}/tasks/{task_id}` | corpo com parte de `Task`, resposta `Project` | proposta |
| `POST /projects/{id}/tasks` | corpo `Task` sem `id`, resposta `Project` | proposta |
| `POST /assistant/chat` | corpo `{project_id, messages}`, resposta `{content}` | proposta (agente com LLM) |

Os formatos estão em `src/domain/types.ts` e usam os mesmos nomes e valores de enum do domínio Python (`iniciacao`, `critico`, `pendente` etc.). Para publicar o Pages apontando para uma API real, defina a variável `GPF_API_URL` no repositório. A API precisa liberar CORS para a origem do Pages.

## Estrutura

```
src/
  api/        contrato (client.ts), mock, http e tipos gerados do OpenAPI
  chat/       gerente digital por regras
  components/ layout e componentes de UI
  data/       projeto de exemplo (seed)
  domain/     tipos e regras de GP portadas do backend
  hooks/      TanStack Query sobre a GpfApi
  pages/      uma tela por rota
```

Decisão registrada em [docs/adr/0004-frontend-react.md](../docs/adr/0004-frontend-react.md).
