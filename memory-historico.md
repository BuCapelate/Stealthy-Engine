# Stealthy Engine — histórico

> Registro datado, movido do [memory.md](memory.md) em 2026-09-23 para ele ficar curto. Nada aqui
> é estado vivo: o que vale hoje está no `memory.md`, e cada linha abaixo vale para a data dela.

## Histórico

- **2026-09-09** — Harness desenhado por entrevista, revisado por banca independente
  (fidelidade ao projeto e segurança/custo), corrigido, scaffold escrito e validado, `git init`
  e primeiro commit.
- **2026-09-09** — Pendências 1 a 8 fechadas, com o código do protótipo lido antes de decidir.
  A API da engine passou a existir no papel: entidade, cena, colisão, ganchos e ponte com o
  React. Fase 1 liberada.
- **2026-09-09** — Fase 1 implementada em duas rodadas.

  **Rodada 1**, núcleo: `GameLoop`, `Input`, `Collision`, `Renderer`, `Scene`, `TileMap`,
  `Entity`, `defineEntity`, `Game` e a API pública. A revisão independente reprovou com 4
  bloqueios, entre eles `onCollide` chamado em entidade já morta e a varredura pulando entidade
  ao remover no meio do laço, que estourava. As correções introduziram outros 4, incluindo
  `onDestroy` engolido numa certa ordem de chamadas, também corrigidos. Cada um ganhou teste que
  falha se a correção voltar, e isso foi conferido revertendo cada correção uma a uma.

  **Rodada 2**, o resto: `Sprite`, `Animation`, `Sound`, a ponte React em `app/state/`, o
  `examples/pega-moedas`, a documentação inicial e os assets placeholder. A revisão aprovou sem
  bloqueios, com 14 atenções; foram corrigidas as que importavam, sobretudo os trechos de
  documentação que não compilavam, o som que seguia tocando depois de o jogo morrer, a mudança de
  escala destruindo a partida, e os identificadores do exemplo misturando idiomas.

  Verificado no navegador em `/exemplo`: anda, desliza na parede, para no limite do mapa, pega
  moeda com som, o HUD conta, o balão ancorado segue o personagem e a pausa congela o jogo.
  51 testes verdes.

- **2026-09-10** — Fase 3, primeira metade. As duas pendências fechadas por entrevista: mão única
  entre blocos e TS, e o conjunto mínimo do pega-moedas. A cena passou a carregar o som, mudança na
  API pública aprovada, porque sem ela o bloco "tocar som" não tinha código limpo para gerar. O
  gerador em `blocks/` trabalha sobre dado e é testado comparando texto escrito à mão. A revisão
  aprovou sem bloqueios, mas achou quatro casos de código gerado que não compila ou faz a coisa
  errada, como uma variável `x` jogando a entidade para a origem sem aviso; corrigidos, cada um
  com teste provado revertendo a correção. O projeto mudou para o repositório privado
  `Stelty-Engine`.

- **2026-09-10** — Fase 2, rodada 3b: o Monaco. Cópia local posta pelo `npm install`, abas
  Cena e Código, um modelo por script para um arquivo enxergar o outro, e as declarações da
  engine registradas como `node_modules/stelty`. Verificado no navegador: `this.move('texto', 0)`
  acusa o tipo errado contra a assinatura de verdade, e a dica mostra o JSDoc em pt-BR que a
  convenção do CLAUDE.md existe para produzir. Jogar passou a rodar o que está na tela: quebrar o
  script sem salvar e mandar jogar mostra o erro do texto editado. **Fase 2 fechada.**

- **2026-09-10** — Fase 2, rodada 3a: o script do usuário rodando. O compilador oficial do
  TypeScript, carregado sob demanda e falando pt-BR, mais um registro de módulos que resolve o
  `stelty` e os caminhos relativos entre os arquivos do projeto. A entidade passa a nascer da
  classe que o script dela exporta, e o `PreviewWalker` foi aposentado. Três descobertas caras
  no caminho: `?raw` não funciona neste Next, importar o compilador estaticamente trava a
  hidratação, e o clique automatizado erra o alvo. O caminho inteiro ficou preso em teste, com os
  arquivos de verdade do exemplo. 212 testes verdes.

- **2026-09-10** — Fase 2, rodada 2: as telas do editor. Cena parada com clique e arrasto,
  inspetor, lista da cena, painel de assets e console, com o estado dividido em Zustand, e a
  gravação de volta em disco. `Entity.visible` entrou na engine, aprovado pelo dono do projeto,
  e o `PreviewWalker` deixou de fingir invisibilidade com caixa de lado zero. A revisão
  independente **reprovou com 2 bloqueios**, os dois de perda silenciosa de trabalho: limpar a
  marca de não salvo depois de uma gravação que não incluía a última edição, e o `catch` do
  "abrir projeto" fechando o projeto que já estava aberto. Além deles, 25 atenções, das quais
  foram corrigidas as que mudavam o comportamento: mescla da forma de colisão na gravação,
  contorno que mentia sobre a caixa de colisão, campo de número que não aceitava negativo, cor
  padrão errada no balde, sincronização de cena inteira a cada quadro de arrasto, redesenho
  eterno quando um sprite falha, e a geometria do clique extraída para `app/editor/pick.ts` com
  teste. 177 testes verdes.

- **2026-09-10** — Fase 2, rodada 1: câmera, formato de projeto em disco e o IPC com a raiz
  imposta no processo de sistema. A revisão encontrou **duas fugas da pasta do projeto** em
  rodadas seguidas, as duas na mesma função: gravar arquivo novo através de um link de pasta, e
  depois gravar através de um link **pendurado**, cujo alvo ainda não existe. As duas foram
  fechadas e cada uma tem teste que falha se a correção voltar. A regra de nome de arquivo, que
  estava duplicada e discordante entre o leitor e a cerca, virou um módulo só. 127 testes verdes,
  nenhum pulado.

- **2026-09-12** — Fase 3, segunda metade: a aba Blocos. Blockly 13.3 por cópia local, peças como
  JSON puro, montagem inteira no `.blocos.json`, e a mão única decidida ao abrir a aba. O exemplo
  ficou misturado: herói em TypeScript, moeda em blocos. Abrir a aba marcava "não salvo" à toa,
  achado no navegador e corrigido. A revisão aprovou com 5 importantes (arquivo de blocos malformado
  derrubando o editor, aviso falso de peças incompletas, peça desativada gerando código, erro do
  Blockly em inglês, doc de import em círculo prometendo demais), todos corrigidos com prova por
  reversão. Commit `2cd7af6`, no GitHub. 309 testes.

- **2026-09-13** — Stelty virou **Stealthy** em tudo: import, peças, ponte, protocolo, pacote,
  textos e harness (48 arquivos). Commit `40982b1`, no GitHub.

- **2026-09-13** — Fase 4, rodada 1: o jogo roda sozinho. electron-builder instalado e testado à mão
  (instalador e pasta do Windows, `.tar.gz` do Linux saem do Windows, mas o executável do Linux
  perde o bit de execução). Next em export estático, registro de módulos rodando JavaScript já
  compilado, tela `/jogo`, casca Electron própria com protocolo `stealthy-game://`. A revisão
  **bloqueou**: a montagem dos dados podia apagar a pasta do projeto ou qualquer pasta escolhida.
  Corrigido com cerca por caminho real e marca `.stealthy-exportacao`, mais trava de navegação,
  permissões negadas, recusa de atalhos e argumentos lidos direito; tudo provado por reversão.
  Commit `e7bf424`, enviado ao GitHub em 2026-09-14. 342 testes.

- **2026-09-13/14** — Fase 4, rodada 2: o save. `Save` na engine (API pública nova), `game-save.cjs`
  e preload próprio na casca, peças de save nos blocos, doc `07-save.md`. Provado na casca: o save
  passa de 1 para 2 aberturas. A primeira revisão apontou Ctrl+R desfazendo o save, falha de disco
  derrubando o jogo e o save do jogo instalado sumindo ao desinstalar; o usuário decidiu que jogo
  instalado grava na pasta do usuário, e tudo foi corrigido. A segunda revisão aprovou com 3
  importantes e 4 menores, que viraram o pedido do `PL-4-01`. **Sem commit.** 385 testes.

- **2026-09-14** — Diagnóstico do Claude Code (`/doctor`): plugins de Delphi/Firebird desligados no
  escopo de usuário (cada projeto liga os seus), trechos deriváveis tirados do `CLAUDE.md`, Claude
  Code atualizado para 2.1.270.

- **2026-09-14** — O trabalho passou a ser organizado **como empresa** (decisões 79 a 81): equipe de
  Planejamento com planos em `planos/` no formato de `planos/MODELO.md` (inspirado nos planos do
  LegisFacil, adaptado), 5 equipes de área, Auditoria independente, 48 agentes e 3 workflows
  (`planejamento`, `equipe`, `auditoria`). A estreia não rodou: a sessão que criou os agentes não os
  enxerga, e o workflow falhou cinco vezes com "agent type not found" antes de qualquer agente
  trabalhar. O pedido do `PL-4-01` ficou gravado para uma sessão nova, e o jeito de trabalhar foi
  registrado em `.claude/como-trabalhamos.md`.

- **2026-09-14** — Primeira volta completa da empresa. O `PL-4-01`, com os achados da segunda
  revisão do save, foi planejado, aprovado e executado, e a auditoria independente saiu
  **APROVADO COM ATENÇÕES**: 0 bloqueios, 5 importantes e 21 menores. Ela avisou que a rodada 2
  não tem plano próprio. Os achados viraram o `PL-4-02`, que o planejamento só fechou na segunda
  tentativa, consolidado pelo chefe depois do limite de 2 voltas. O usuário escolheu os menores
  que entram, deixou 5, 6, 7, 8, 9 e 15 como pendência, dispensou plano retroativo da rodada 2,
  decidiu a leitura que falha (decisão 82) e aprovou o plano. No mesmo dia rodaram a Electron
  (a leitura que falha, a marca de não lido e o BOM em `game-save.cjs`), a Engine (a ordem de
  `stop` e `afterFrame` no `Game`) e a Blocos (testes de chave vazia), estas duas aprovadas. Os
  testes da Electron foram interrompidos no meio, quando o usuário pausou a execução.
- **2026-09-22** — `PL-4-02` retomado. Os testes do save no disco foram conferidos e aprovados;
  a única mudança foi trocar o BOM literal, invisível no código do teste do BOM, pelo escape
  `\uFEFF`, para o teste não ficar verde à toa se alguém o apagar. Depois a Documentação
  atualizou o `memory.md`, o `plan.md`, o guia do save e a `spec.md` §7. Depois disso o gate do
  chefe passou e a auditoria independente saiu **APROVADO COM ATENÇÕES**: 0 bloqueios, 6
  importantes e 18 menores, e os 6 importantes viraram o `PL-4-03`, com o planejamento parado. A
  rodada 2 do save foi commitada em `a85f78c` e enviada ao GitHub, com a árvore limpa.

- **2026-09-24** — `PL-4-04` executado, auditado e commitado (`e910434`): o esquema da empresa com
  designação de modelo e esforço por serviço, cadeia proporcional ao tamanho, equipes de código em
  paralelo, sênior e integração, auditoria por faixa e o `npm run empresa:check` (decisões 83 a 91).

- **2026-09-24** — `PL-4-03`, os achados da auditoria do fechamento do save, executado. Foi o
  primeiro plano a rodar no esquema novo e o primeiro com **as três equipes de código em paralelo**:
  Electron, Engine e Blocos em arquivos disjuntos, e a Documentação depois delas; Blocos e Engine
  voltaram aprovadas sem volta, a Electron com uma. As escolhas do usuário trocaram as duas rotas
  baratas pelas caras: a trava de instância única **e** o temporário de save por processo, com
  identidade por jogo agora (`appId` e `productName` próprios, decisão 77 revista); a proteção de
  borda do laço no `Game` (decisão 92) em vez de mexer no `throw` de `Save.set`, com o primeiro
  `engine/Game.test.ts` e dublê de canvas para ela ter prova por reversão; a leitura da pasta antiga
  quando a nova está vazia; e o Monaco com DOMPurify 3.4.8 adiado para um plano de dependência
  próprio. Na execução, a própria Electron achou que a leitura de reserva podia fazer um jogo herdar
  o save de outro, e o usuário decidiu na hora: primeiro que abrir leva e deixa `save.migrado.json`
  na pasta antiga, o que virou o passo P-14. O sênior da Electron escreveu em
  `electron/game-main.cjs`, fora da cerca do passo dele, e o usuário ratificou, porque reverter
  deixaria a pasta nova sem leitura de reserva. Entraram também o `.trim()` na chave das peças de
  save, o teste de verdade da espera de 500 ms, três provas por reversão em `blocks/generate.ts` e
  cinco dos 18 menores (7, 10, 11, 15 e 18).

## Pendências fechadas

- **2026-09-09** — As cinco pendências que travavam a Fase 2 foram fechadas, e o desenho está em
  [spec.md §3.4, §3.5, §4, §5 e §5.1](spec.md).
- **2026-09-13** — A pendência 8, da Fase 4, fechou, e não restou nenhuma aberta da lista da fase.
- **2026-09-24** — "Dois jogos instalados podem dividir o mesmo save" fechou no `PL-4-03`, com a
  identidade por jogo: a pasta do save do jogo instalado passou a ser própria de cada jogo, derivada
  do `appId` (decisão 77 revista), com migração e marca na primeira abertura.
