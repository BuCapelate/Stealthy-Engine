# Stealthy Engine — Roteiro por fases

> Cada fase tem entregável verificável e uma lista de decisões a fechar antes de começar, vindas
> do índice de pendências da [spec.md](spec.md). Estado atual em [memory.md](memory.md).

## Fase 0 — Scaffold e harness ✅ (2026-09-09)

- [x] Harness do Claude Code: `CLAUDE.md`, `.claude/settings.json` com permissões e hook de
      typecheck, `.claude/rules/engine.md`, skill `/stealthy-check`, agent
      `stealthy-engine-reviewer`, `.claude/launch.json`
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

## Fase 2 — Editor ✅ (2026-09-10)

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

### Rodada 2 — Telas do editor ✅ (2026-09-10)

- [x] Visão de cena parada, com clique para selecionar e arrasto para mover, mais a lista da
      cena, o inspetor, o painel de assets e o console
- [x] Estado compartilhado entre os painéis, em Zustand, só no editor
- [x] Salvar a cena de volta em disco preservando o que o leitor ainda não modela
- [x] `Entity.visible` na engine, separando aparecer de colidir
- [x] Geometria do clique em `app/editor/pick.ts`, com teste

**Entregável, verificado no navegador:** o editor abre o projeto, arrasta uma moeda, marca a
entidade como invisível e ela some do desenho, o inspetor aceita coordenada negativa, e o botão
Salvar grava a cena; reabrir traz a mudança de volta. O caminho até o disco de verdade tem teste
próprio, passando pela mesma cerca que o Electron usa.

**Não fica pronto aqui:** o mapa de tiles ainda não se edita, e a prévia continua movida pelo
`PreviewWalker`.

### Rodada 3a — O script do usuário rodando ✅ (2026-09-10)

- [x] `compile.ts`: o compilador oficial do TypeScript, carregado sob demanda, com as
      mensagens de erro em pt-BR
- [x] `ModuleRegistry.ts`: o registro que resolve `stealthy` e os caminhos relativos
      entre os arquivos do projeto (fecha a pendência 2)
- [x] A entidade nasce da classe que o script dela exporta; o arquivo da cena manda no que diz
- [x] Play e stop no editor, com pausa; o `PreviewWalker` saiu
- [x] `examples/projeto-exemplo/scripts/` com herói e moeda de verdade, conferidos pelo gate
- [x] `docs/usando/05-scripts.md`

**Entregável, preso em teste:** os arquivos de verdade do exemplo compilam, viram classes e
movem as entidades: o herói anda com o teclado, para na parede, não corre mais na diagonal, e a
moeda some ao encostar nele. Tirar o campo `script` da cena derruba exatamente esses testes.

### Rodada 3b — Monaco ✅ (2026-09-10)

- [x] Monaco por cópia local em `public/monaco`, posta pelo `npm install`, sem CDN
- [x] Declarações da engine geradas por `npm run types` e conferidas pelo gate
- [x] Abas Cena e Código; cada script vira um modelo, e um enxerga o outro
- [x] Editar e salvar o script em disco, com marca de não salvo por arquivo
- [x] Jogar roda o que está na tela, salvo ou não
- [x] `docs/usando/06-o-editor.md`

**Entregável, verificado no navegador:** o editor abre o projeto, mostra o script com realce,
completa a API da engine e mostra o JSDoc em pt-BR na dica. Erro de tipo aparece na hora, contra
a assinatura de verdade: `this.move('texto', 0)` acusa string onde se espera número. Quebrar o
script sem salvar e mandar jogar mostra o erro do texto editado, o que prova que roda o que está
na tela.

**Não fica pronto aqui:** criar projeto, cena ou arquivo de script pelo editor, e desenhar o mapa.

## Fase 3 — Blocos ✅

**Decisões:** fechadas em 2026-09-10, em [spec.md §6](spec.md). Mão única entre blocos e TS, e o
conjunto mínimo do pega-moedas.

### Primeira metade — o gerador ✅ (2026-09-10)

- [x] A cena carrega o som; a entidade chega nele por `this.scene.sound`
- [x] Modelo de blocos como dado, em `blocks/model.ts`
- [x] Gerador de TS em `blocks/generate.ts`, com os sete blocos do mínimo
- [x] Teste comparando o texto gerado com saída escrita à mão, e um de ponta a ponta pelo registro

**Entregável, preso em teste:** o pega-moedas descrito em blocos gera o TypeScript que alguém
escreveria, e esse código roda: o herói anda, conta a moeda, toca o som e a moeda some.

### Segunda metade — a aba de blocos ✅ (2026-09-12)

- [x] Imports em círculo aceitos, como no TypeScript; o som do projeto chega ao jogo do editor
- [x] Blockly 13.3 no editor, por cópia local, com as peças como JSON puro em `blocks/`
- [x] A aba Blocos ao lado de Cena e Código, e o aviso ao desconectar um script dos blocos
- [x] O projeto de exemplo misturado: o herói em TypeScript, a moeda montada em blocos
- [x] `docs/blocos/`

**Entregável, verificado no navegador:** a moeda abre em blocos, conectada; mexer nas peças
reescreve `Moeda.ts` na hora; editar o `.ts` à mão faz a aba avisar e parar de escrever, e
"Voltar a usar os blocos" reconecta depois de confirmar.

## Fase 4 — Exportação

**Decisões:** fechadas em 2026-09-13, em [spec.md §7](spec.md). Export estático sem assinatura,
scripts compilados na exportação, botão no editor do repositório, Windows e Linux `.tar.gz`,
save de chave e valor pela cena.

### Rodada 1 — O jogo roda sozinho ✅ (2026-09-13)

- [x] electron-builder 26.15.3. Testado à mão, fora do repositório, com uma janela vazia:
      instalador e pasta do Windows e `.tar.gz` do Linux saem do Windows. A configuração de
      verdade do empacotamento entra na rodada 3
- [x] O registro de módulos roda scripts já compilados, sem carregar o TypeScript
- [x] Next em export estático, e a tela `/jogo`, que monta o jogo a partir de uma pasta de dados
- [x] Casca Electron só do jogo, com protocolo próprio e sem canal de disco
- [x] `npm run jogo:dados` monta os dados; `npm run jogo:local` abre o projeto na casca

**Entregável, verificado:** o projeto de exemplo abre na casca do jogo, sem servidor e sem
editor, e desenha herói, moedas e mapa. A página não referencia o pedaço do compilador.

### Rodada 2 — Save ✅ (2026-09-14)

- [x] `Save` na engine, puro e testado: `get`, `set`, `has`, `remove`, `clear`; gravado pelo
      jogo no máximo uma vez por quadro, por um `SaveStorage` recebido de fora
- [x] `electron/game-save.cjs`: no jogo em pasta, `save.json` ao lado do executável, com
      reserva na pasta do usuário; no jogo instalado, na pasta do usuário (pasta própria de
      cada jogo desde o PL-4-03); gravação por temporário, save estragado posto de lado
- [x] `game-preload.cjs` com só ler e gravar o save; a casca confere quem pede e o que chega
- [x] Peças "guardar no save" e "valor do save", com teste passando pelo compilador
- [x] `docs/usando/07-save.md`

**Entregável, verificado na casca:** um projeto que conta as aberturas grava `{"aberturas":1}`
na primeira vez e `{"aberturas":2}` na segunda, com a janela fechada entre as duas.

### Rodada 3 — Botão Exportar (itens commitados; a Fase 4 segue aberta)

- [x] Identidade por jogo: `productName` sai do nome, e o `appId` sai do `id` que o
      `projeto.json` guarda — no lugar da identidade fixa da engine —, e dela sai a pasta de save
      própria de cada jogo instalado. Renomear o jogo deixa de mexer no save de quem já joga
      (PL-4-03, 2026-09-24; o `id` veio no PL-4-07, 2026-09-26, decisão 94)
- [x] Botão no editor e canal `project:export` (`37c47d2` o canal, `d719d08` o botão). Exportar
      exige o aplicativo; o botão fica cinza no navegador
- [x] Instalador e pasta do Windows, `.tar.gz` do Linux — **na configuração** (`4b99e99`, e o
      ícone em `3cde27f`). A configuração existe e é testada; **ninguém a executou**, ver abaixo
- [x] Filtro do `out/` para o jogo exportado levar só a tela `/jogo`, sem o editor (`4b99e99`)
- [x] Permissão de execução no `.tar.gz` do Linux (`4b99e99`)
- [x] Nome do desinstalador (`4b99e99`)
- [x] Ícone do jogo no `projeto.json` (`3cde27f`): nome de arquivo dentro de `assets/`, e vira o
      ícone do executável e da janela
- [x] Empacotamento da **engine**, fora do botão e fora do jogo (2026-10-19, PL-5-01):
      `npm run engine:empacotar` monta o editor e gera o instalador da engine em `dist/engine`
      (`npm run vendor && npm run build && electron-builder --config tools/electron-builder.engine.json`);
      `npm run engine:pasta` faz o mesmo com `--dir`, e gera a pasta sem instalador. A
      configuração é testada (`tools/engine-packaging.test.ts`); **a execução dos dois não está
      provada neste repositório**

**A Fase 4 NÃO está fechada, e "Rodada 3 pronta" não quer dizer "Fase 4 fechada".** Dois motivos,
e qualquer um basta:

1. **O jogo ainda não sai com executável nem instalador.** O electron-builder só é invocado por
   scripts da **engine** (`engine:empacotar` e `engine:pasta`, acima); nenhum script do
   `package.json` e nenhum arquivo de `tools/` o executa para um **jogo**. A configuração do
   empacotamento do jogo existe e é testada, mas **nenhum instalador, nenhuma pasta empacotada e
   nenhum `.tar.gz` de jogo foi gerado a partir dela**. O botão Exportar monta a pasta com `site`
   e `dados`; gerar o executável ou o instalador do jogo é um passo que ainda não existe.
2. **Falta a prova humana**, que é o entregável da fase, logo abaixo (PL-4-10, §8). Nenhum teste
   automático alcança isso.

**Entregável da fase:** exportar o jogo mínimo em pasta, copiar essa pasta para um pendrive,
rodar em outro PC sem a engine e confirmar que o save acompanhou.
