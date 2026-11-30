# ADR 0004: Frontend em React com camada de dados trocável

- **Status:** proposto
- **Data:** 2026-11-30

> Numerado 0004 porque as branches `feat/ml-riscos-preditivos` e `cd/producao-servidor-unb` já usam 0002 e 0003.

## Contexto

O GPF não tinha interface, e os "próximos passos" de `docs/arquitetura.md` pedem um painel do projeto. A API só expõe `/health` e `/risks/assess`, sem persistência. Mesmo assim, as turmas precisam de algo navegável já, para validar telas e fluxos, sem travar no backend.

## Decisão

- **React 19 + TypeScript + Vite** em `frontend/`, com **React Router** usando `HashRouter` (o GitHub Pages não reescreve rotas) e **TanStack Query** para cache e mutações.
- **As telas dependem só da interface `GpfApi`.** Há duas implementações:
  - `mock`: roda no navegador, guarda o estado no `localStorage` e usa as regras do domínio portadas para TypeScript;
  - `http`: fala com a API FastAPI.
  O modo é escolhido no build (`VITE_API_MODE`).
- **Tipos gerados do OpenAPI** (`openapi-typescript`) para as rotas que já existem. As rotas que faltam ficam documentadas em `frontend/README.md` como contrato proposto.
- **Human-in-the-loop na UI:** aprovar e rejeitar propostas exigem um revisor preenchido, e cada proposta só pode ser decidida uma vez, como em `AgentProposal`.
- **Chat determinístico antes de generativo:** o gerente digital responde por regras sobre os dados. Quando existir `POST /assistant/chat` com LLM, a UI passa a usá-lo, e as regras ficam como alternativa offline.
- **Entrega:** CI própria (`frontend.yml`: eslint, tsc, vitest, build, `npm audit`) e deploy no GitHub Pages (`pages.yml`).

## Consequências

- O painel pode ser usado e testado hoje, sem backend.
- As regras existem em Python e em TypeScript. Os testes do frontend repetem os casos dos testes Python, mas uma mudança no domínio exige atualizar os dois lados até a API cobrir todas as rotas. Depois disso, o mock fica só para demonstração.
- O estado do modo mock é por navegador: não é compartilhado nem confiável como registro. Decisões só valem de verdade com a API.
