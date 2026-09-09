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

## Fase 1 — Núcleo da engine

**Decisões:** fechadas em 2026-09-09. A API está desenhada em
[spec.md §3.2 e §3.3](spec.md#33-engine--api-pública-e-módulos-da-fase-1-decidido-em-2026-09-09).
Nenhuma pendência restante trava esta fase.

Tarefas, na ordem em que se sustentam:
1. Extrair `GameLoop`, `Input`, `Collision`, `Renderer`, `settings` e `types` do protótipo para
   `engine/`, removendo o que é do jogo stealth e normalizando ao estilo do repositório.
2. Generalizar `World` em `Scene`, com lista de entidades, remoção entre passos e buscas, e
   extrair a grade de tiles para `TileMap`.
3. Criar a classe base `Entity` com `update`, `onCollide` e `onDestroy`, e `defineEntity`
   montando uma classe equivalente por baixo dos panos.
4. Ampliar a colisão para círculo, mantendo o movimento eixo a eixo que faz deslizar na parede.
5. Acrescentar `Sprite` e `Animation`, e generalizar o `Renderer`, que hoje conhece parede e
   jogador por nome.
6. Acrescentar `Audio` mínimo: efeito, música em laço, volume e parar.
7. Implementar a camada React: hook seletor `useGame` e componente `Anchored`.
8. Definir `engine/index.ts` com JSDoc de uma linha em cada símbolo exportado, e preencher o
   glossário PT para EN com os termos que surgirem.
9. Testes Vitest em `Collision`, parar na parede, deslizar na diagonal, retângulos separados,
   círculo contra retângulo, mais um teste de determinismo do passo fixo.
10. Primeiros textos de `docs/fundamentos/` e `docs/usando/`.

**Entregável:** um jogo mínimo roda no Electron importando apenas de `engine/index.ts`, com
sprite animado, som, HUD em HTML e um elemento ancorado a uma entidade. `npm run check` verde e
`stelty-engine-reviewer` sem achado bloqueante.

**A decidir junto:** se esse jogo mínimo vira uma pasta `examples/` versionada, ou fica só como
validação manual.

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
