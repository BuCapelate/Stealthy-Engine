# Stelty Engine — Roteiro por fases

> Cada fase tem entregável verificável e uma lista de decisões a fechar antes de começar, vindas
> do índice de pendências da [spec.md](spec.md). Estado atual em [memory.md](memory.md).

## Fase 0 — Scaffold e harness ✅ (2026-09-09)

- [x] Harness do Claude Code: `CLAUDE.md`, `.claude/settings.json` com permissões e hook de
      typecheck, `.claude/rules/engine.md`, skill `/stelty-check`, agent
      `stelty-engine-reviewer`, `.claude/launch.json`
- [x] Docs de apoio: `spec.md`, `plan.md`, `memory.md`, `docs/INDICE.md`, `README.md`
- [x] Scaffold: `package.json` com os scripts, `tsconfig` strict, ESLint, Vitest, Husky
      pre-commit, Next mínimo, Electron básico, `engine/index.ts` vazio
- [x] `git init` e primeiro commit

**Verificação:** `npm run check` verde; `npm run dev` abre a página do editor; o hook devolve o
erro do compilador diante de um erro de tipo proposital.

## Fase 1 — Núcleo da engine ✅ (2026-09-09)

**Decisões:** fechadas em 2026-09-09. A API está desenhada em
[spec.md §3.2 e §3.3](spec.md#33-engine--api-pública-e-módulos-da-fase-1-decidido-em-2026-09-09).

- [x] Extrair `GameLoop`, `Input`, `Collision`, `Renderer`, `settings` e `types` do protótipo
- [x] Generalizar `World` em `Scene` e extrair a grade de tiles para `TileMap`
- [x] Classe base `Entity` com `update`, `onCollide` e `onDestroy`, mais `defineEntity`
- [x] Colisão de círculo, mantendo o movimento eixo a eixo que faz deslizar na parede
- [x] `Sprite` e `Animation`, com o `Renderer` generalizado
- [x] `Sound` mínimo: efeito, música em laço, volume e parar
- [x] Camada React em `app/state/`: `GameCanvas`, `useGame`, `useGameInstance` e `Anchored`
- [x] `engine/index.ts` com JSDoc de uma linha em cada símbolo exportado
- [x] Testes Vitest de colisão, cena, `defineEntity`, animação e determinismo
- [x] Primeiros textos de `docs/fundamentos/` e `docs/usando/`
- [x] `examples/pega-moedas/` versionado, importando apenas de `@/engine`

**Entregável, verificado no navegador:** o Pega-moedas roda em `/exemplo`. O jogador anda,
desliza na parede, para no limite do mapa, pega moeda com som, o HUD conta, o balão ancorado
segue o personagem e o botão de pausa congela o jogo. `npm run check` verde.

**Glossário PT para EN:** continua vazio. Os termos que surgiram na Fase 1 já nasceram em inglês
no código e não aparecem na interface, que é o gatilho para entrar na tabela.

## Fase 2 — Editor

**Decisões a fechar antes:** pendências 1 a 5 da [spec.md §8](spec.md#8-índice-de-pendências),
ou seja, câmera, canais IPC, formato do projeto em disco, execução do TS do usuário, e a revisão
de Zustand e Tailwind.

Tarefas:
0. Câmera, adiada da Fase 1. A API do `Anchored` já foi desenhada para absorvê-la sem mudar.
1. Telas do editor: visão de cena, inspetor, painel de assets, console.
2. Forma do projeto do usuário em disco, conforme decidido.
3. IPC Electron para abrir e salvar projeto e ler assets.
4. Rodar o jogo dentro do editor, com play e stop.
5. `docs/usando/` cobrindo o fluxo do editor.

**Entregável:** criar um projeto, colocar um sprite, escrever um script TS com HUD em HTML e
rodar dentro do editor.

## Fase 3 — Blocos

**Decisões a fechar antes:** pendências 6 e 7.

Tarefas:
1. Blockly integrado ao editor, em `blocks/`.
2. Definição dos blocos sobre a API pública da engine.
3. Gerador de TS legível a partir dos blocos.
4. Alternância entre blocos e TS conforme decidido.
5. `docs/blocos/`.

**Entregável:** o mesmo jogo mínimo da Fase 1 refeito só em blocos, gerando TS equivalente.

## Fase 4 — Exportação

**Decisões a fechar antes:** pendência 8.

Tarefas:
1. Build do jogo carregado localmente pelo Electron empacotado, sem depender de servidor.
2. electron-builder configurado como instalador por usuário, sem exigir administrador.
3. Ícone e nome definidos pelo usuário na exportação.
4. Save ao lado do executável, com reserva na pasta do usuário quando a pasta for somente
   leitura.
5. Script de distribuição.

**Entregável:** instalar o jogo mínimo, copiar a pasta instalada para um pendrive, rodar em
outro PC sem a engine e confirmar que o save acompanhou.
