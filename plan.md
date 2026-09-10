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

## Fase 2 — Editor (em andamento)

**Decisões:** fechadas em 2026-09-09, em [spec.md §3.4, §3.5, §4, §5 e §5.1](spec.md). Câmera
que segue e trava nas bordas; projeto como pasta em texto legível; disco limitado à raiz do
projeto; TypeScript oficial compilando o script do usuário; Monaco como editor de código.

### Rodada 1 — Câmera e o projeto em disco ✅ (2026-09-10)

- [x] `Camera` na engine: segue uma entidade, trava nos limites, e o renderizador a desconta,
      recortando os tiles visíveis. `Anchored` desconta a câmera sem mudar a API
- [x] Formato em `app/project/`: tipos, validação com mensagem em pt-BR e caminho do erro, e o
      carregador que monta a cena na engine (fecha a pendência 1)
- [x] IPC no Electron, com a raiz imposta no processo de sistema, protocolo próprio para assets
      e a regra de nome de arquivo compartilhada entre o leitor e a cerca
- [x] Armazenamento com implementação Electron e de memória, para `npm run dev` seguir servindo
- [x] `examples/projeto-exemplo/`, um projeto de verdade em disco
- [x] `docs/usando/04-camera.md`

**Entregável, verificado no navegador:** o editor abre o projeto de exemplo, monta a cena vinda
de arquivo com sprite e mapa, anda, colide e a câmera segue num mundo de quatro telas.

**Temporário, sai na rodada 3:** `app/editor/PreviewWalker.ts` dá movimento a quem a câmera
segue, porque entidade de arquivo ainda não tem script.

### Rodada 2 — Telas do editor

1. Visão de cena, inspetor, painel de assets e console.
2. Estado compartilhado entre painéis, em Zustand.
3. Salvar a cena de volta em disco.

**Entregável:** abrir um projeto, mexer numa entidade pelo inspetor e ver o arquivo mudar.

### Rodada 3 — Código do usuário

1. Monaco, com os tipos da engine carregados para autocomplete e erro de tipo.
2. Compilar o TS do usuário e resolver o especificador `stelty` (fecha a pendência 2).
3. Rodar o jogo dentro do editor, com play e stop.
4. `docs/usando/` cobrindo o fluxo do editor.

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
