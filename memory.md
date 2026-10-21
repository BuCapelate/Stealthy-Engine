# Stealthy Engine — Briefing e estado vivo

- **Atualização de 2026-10-21: o código do `PL-5-01` e do `PL-5-02` está commitado (`8e64444`), e a
  frase «ainda não commitado» da linha seguinte vale só para o que ela diz do `PL-5-03`, que não foi
  reconferido aqui.** Ganharam decisões numeradas, que não tinham: 106 a 111 (`PL-5-01`, a casca do
  editor e a superfície de segurança) e 112 a 115 (`PL-5-02`, os blocos com condicional). Duas
  pendências novas, 7 e 8, sobre a CSP e a ponte do jogo exportado; são 8 abertas.
- **Correção de 2026-10-21: não existe Fase 5, e a Fase 4 não fechou.** A linha abaixo, de
  2026-10-19, chamou os `PL-5-*` de «Fase 5» por causa do prefixo do identificador; o prefixo é só
  numeração de plano, e os cinco planos da faixa dizem isso em letras. A Fase 4 segue aberta, como
  o `CLAUDE.md` §8 marca e o commit `5d4c126` já dizia: o empacotador da engine não funciona
  (`PL-5-04`), o jogo exportado não tem política de rede (`PL-5-07`) e nenhum projeto de usuário
  tem HUD em casca nenhuma (`PL-5-08`). Era uma divergência de quatro registros, apontada pela
  auditoria de 2026-10-19; os outros três — `CLAUDE.md`, `plan.md` e os planos — estavam certos.
- **Atualização de 2026-10-19 (a frase «Fase 5» desta linha está corrigida acima):** o `PL-5-01` (HUD e
  executável), o `PL-5-02` (blocos com condicional) e o `PL-5-03` (trocar de cena) estão aprovados e
  com código no working tree, **ainda não commitado**; o gate estava verde com 1046 testes em 55
  arquivos quando a rodada de correção fechou. A auditoria de 2026-10-08 voltou BLOQUEADO e esta é a
  volta 1 de no máximo 2. Decisões 103 a 105; abertas, em "Pendências abertas de 2026-10-19", na
  seção Pendências: o jogo exportado sem slot de HUD, a família `game` fora dos blocos, a pausa do
  script e o aviso de fechar a janela no aplicativo. O parágrafo do `PL-5-01` acima fica como foi
  escrito; vale a data desta linha.
> Lido em toda sessão via [CLAUDE.md](CLAUDE.md). Guarda o que não é derivável do código:
> decisões com data, progresso, pendências. Manter curto; o que virou código sai daqui.

## Estado atual (2026-10-07)

> Para continuar no mesmo esquema de trabalho, ler também
> [.claude/como-trabalhamos.md](.claude/como-trabalhamos.md), com o passo a passo da empresa, as
> regras de git e o próximo passo. O arquivo é local: está no `.gitignore` e não vai para o
> GitHub, então um clone novo não o tem.

- **Commits:** Fase 3 (`2cd7af6`), a troca de nome (`40982b1`), a rodada 1 da Fase 4 (`e7bf424`),
  a rodada 2, o save (`a85f78c`, de 2026-09-22), o esquema da empresa do `PL-4-04` (`e910434`,
  de 2026-09-24), o `PL-4-03` e o `PL-4-07` fechados juntos (`ce458b8`, de 2026-09-30) e a
  montagem da pasta do jogo (`4b99e99`, de 2026-10-01) estão no GitHub. Da rodada 3, o `37c47d2`
  e o `d719d08` também estão; o `3cde27f`, o do ícone, está **só no git local** — em 2026-10-07 a
  `main` estava um commit à frente do `origin/main`.
- **Fases 0 a 3 concluídas.** O núcleo da engine roda, com o Pega-moedas verificado no navegador
  em `/exemplo`; o editor abre o `projeto-exemplo` com cena, inspetor, assets, console e Monaco; e
  a aba Blocos monta a moeda do exemplo. As datas estão em [memory-historico.md](memory-historico.md).
- **Agora:** Fase 4, a exportação, em três rodadas. A **rodada 1** (o jogo roda sozinho, numa casca
  Electron própria, sem servidor e sem compilador) e a **rodada 2** (o save sobrevive a fechar e
  reabrir o jogo) estão concluídas e commitadas.
- **`PL-4-10`, a rodada 3, executada e commitada em três partes.** O **P-02**
  (`tools/build-export.mjs` monta a pasta do jogo: `site/` filtrado, `dados/` delegado ao
  `buildGameData`, marca na raiz), o **P-03** (bloco `build` com alvos, instalador, desinstalador e
  `files`; `tools/game-packaging.mjs` com o que varia por jogo) e o **P-05**
  (`tools/linux-executable-bit.mjs`) entraram no `4b99e99`, depois de uma **onda de correção** sobre
  dois importantes da auditoria, que saiu **APROVADO COM ATENÇÕES** — 0 bloqueios, 5 importantes, e
  os dois corrigidos viraram as decisões 96 e 97. O **P-01 foi dissolvido**: a premissa dele era
  falsa, e virou a decisão 95. Três commits, de 2026-10-05 e 2026-10-06, fecharam o resto:
  - **`37c47d2`, o canal `project:export`** (P-04, lado Electron). O canal **monta a pasta e não
    roda o empacotador**, por três razões escritas na mensagem do commit: montar é pedido e
    resposta, que é o que `ipcMain.handle` é; o electron-builder são minutos de processo filho, que
    num canal de pedido-resposta apareceriam como editor congelado; e ele está em
    `devDependencies`, então o canal quebraria justamente no editor empacotado. A origem é a raiz da
    cerca de disco e o destino vem do seletor do sistema, **no processo principal** — o renderer não
    tem onde enfiar um caminho —, com **um pedido em voo por vez**. O que a montagem prevê volta
    como **lista de problemas em pt-BR**, não como exceção. Ele **não toca `tools/`**: o filtro do
    `out/` é do `4b99e99` (ver a decisão 96).
  - **`d719d08`, o botão Exportar** (P-04, lado Front). O botão no cabeçalho, desabilitado sem
    projeto, fora do aplicativo e com a prévia rodando, **com o motivo na dica**; o `Jogar`
    desabilitado durante a exportação, porque a montagem ocupa o processo principal que serve os
    assets da prévia; e as três mensagens do resultado, que não mentem sobre o disco — a de sucesso
    diz que saiu **pasta com `site` e `dados`, sem executável nem instalador**, e que a primeira
    exportação grava a identidade permanente no `projeto.json`. O `unsavedParts` saiu do componente
    para o store e ganhou teste nos quatro casos e na ordem.
  - **`3cde27f`, o ícone** (P-06). `icon` no `projeto.json`, **nome de asset e não caminho**
    (decisão 99), `FORMAT_VERSION` em 1 (decisão 100), o ícone na janela do jogo exportado e na
    configuração do empacotador, `electron/safe-name.cjs` em `build.files` (decisão 101) e a
    mensagem de campo de nome que passou a sugerir a forma certa (decisão 102).
- **O limite da rodada 3 é o que falta para a fase: nada no repositório invoca o electron-builder.**
  A configuração dos alvos, do instalador, do desinstalador e do ícone **existe e é provada por
  teste**, mas **nenhum instalador e nenhum executável foram gerados por este repositório** — o
  canal monta a pasta e para ali. Falta também a **prova humana** da §8 do `PL-4-10`: exportar o
  jogo mínimo em pasta, copiar para um pendrive, rodar em outro PC sem a engine e confirmar que o
  save acompanhou. Nenhum teste automático alcança isso. **A Fase 4 não está fechada**, e "rodada 3
  pronta" não se lê como "fase 4 fechada".
- **`PL-5-01`, a HUD e o executável da engine: plano escrito, não aprovado.** Duas entregas, Front
  e Electron. O choque de um `package.json` para dois produtos está resolvido com prova no código
  do empacotador — `--config <arquivo>` faz o electron-builder ler só esse arquivo e **nem
  consultar** o bloco `build` (`app-builder-lib/out/util/config/load.js:82-88`), então a engine
  ganha configuração própria e **nada é herdado**. Três pendências esperam o usuário: painéis
  redimensionáveis, ícone da engine, e se isto vira **Fase 5**. **O E-01 e o P-04 disputavam
  `electron/main.cjs`**, e a resolução era por ordem: o P-04 fechou em `37c47d2`, então a disputa
  acabou e o E-01 está liberado.
- **Planos do save.** O `PL-4-01`, o `PL-4-02` e o `PL-4-03`, com os achados das revisões e da
  auditoria da rodada 2, estão **executados**. A auditoria do `PL-4-02` saiu **APROVADO COM
  ATENÇÕES**: 0 bloqueios, 6 importantes e 18 menores, e os 6 importantes viraram o `PL-4-03`. Os
  achados que o usuário deixou para depois estão nas pendências de save, em "Pendências conhecidas
  do editor". A rodada 2 foi feita antes da regra de um plano por alteração (decisão 80) e não tem
  plano próprio; não se escreve plano retroativo, e o `PL-4-01` e o `PL-4-02` cobrem as correções.
- **`PL-4-04`, o esquema da empresa, executado e commitado** em 2026-09-24: designação de modelo e
  esforço por serviço, cadeia proporcional ao tamanho, equipes de código em paralelo, sênior e
  integração, auditoria por faixa e o verificador `npm run empresa:check` (decisões 83 a 91).
- **`PL-4-03` executado em 2026-09-24**, e foi o primeiro plano com as **três equipes de código em
  paralelo** — Electron, Engine e Blocos em arquivos disjuntos, e a Documentação depois delas.
  **Fechou:** a trava de instância única por jogo e o temporário de save por processo; o `.trim()`
  na chave das peças de save; a proteção de borda do laço no `Game` (decisão 92), com o primeiro
  `engine/Game.test.ts`; o teste de verdade da espera de 500 ms; três provas por reversão em
  `blocks/generate.ts`; a identidade por jogo na exportação, com `appId` e `productName` próprios;
  a pasta de save própria de cada jogo (decisão 77 revista) — que fica —, junto com uma migração da
  pasta antiga e a marca `save.migrado.json`, **removidas em 2026-09-30 pela decisão 95**; e o recorte de
  cinco menores. **Não fechou:** "o último a gravar vence", o ramo da chave de `Save.set`, que
  segue lançando, e os 13 menores fora do recorte. A verificação na casca, com o jogo reexportado e
  a trava de instância única provada à mão, foi feita em 2026-09-25, e a **auditoria independente
  saiu BLOQUEADO** no mesmo dia, com 3 bloqueios, 7 importantes e 17 menores; os bloqueios viraram
  o `PL-4-07`. Nada do `PL-4-03` foi commitado.
- **`PL-4-07` executado em 2026-09-26**, para desbloquear o `PL-4-03`: três ondas de código e a
  Documentação depois delas. **Fechou:** o destino do erro que a borda do laço absorve (decisão 93);
  a identidade do jogo saindo do `id` e não do nome, com a forma do `appId` numa casa só
  (decisão 94); a marca de migração que reivindicava sem migrar e guardava caminho absoluto — marca
  que **saiu inteira do código em 2026-09-30, pela decisão 95**; e o
  `Scene.stepping` preso depois de um passo que lança. Já com os testes que os consertos da
  auditoria, abaixo, acrescentaram, a suíte passa com **528 testes em 34 arquivos** e
  `tsc --noEmit` limpo, medidos em 2026-09-29.
- **As duas auditorias do `PL-4-07`, em 2026-09-29.** A primeira saiu **BLOQUEADO**, com 3
  bloqueios, todos em código que o chefe escreveu, e os três foram conferidos e consertados: o
  `writeProjectId`, que com um `projeto.json` que não fosse objeto simples gravava
  `{"0":"fase1","id":"…"}` por cima do arquivo do usuário, e gravava sem temporário; o
  `projeto.json` com BOM, que fazia `JSON.parse` falhar, a identidade cair na de reserva — a mesma
  para todos — e o `id` nunca ser semeado; e o recorte do diff, que deixava
  `examples/projeto-exemplo/projeto.json` e o `plan.md` de fora, julgados pelo disco em vez de como
  alteração. A segunda saiu **APROVADO COM ATENÇÕES, com zero bloqueios**, e os achados de texto
  dela são o que esta rodada fecha, aqui e em `docs/usando/07-save.md`. **Faltam** a prova por
  reversão do `PL-4-07`, que não tem registro nenhum no repositório e é do chefe confirmar antes do
  commit, e a autorização do usuário para o commit, que cobre o `PL-4-03` e o `PL-4-07` juntos.

## Como rodar

```bash
npm install
npm run dev        # editor no navegador
npm run desktop    # editor na janela Electron
npm run check      # gate: typecheck, lint e test
```

Protótipo de origem: `../SteltyProject`. O jogo stealth em `app/game/` é a semente da engine, e
`tutorialGeral/` é a semente da documentação.

## Decisões consolidadas

Entrevista de harness com o Claude Code, **2026-09-09**:

| # | Decisão |
|---|---|
| 1 | Produto é um app Electron único, editor e runtime juntos |
| 2 | `SteltyProject/app/game/` é extraído e generalizado como semente da engine |
| 3 | Público: quem já programa um pouco. TS + HTML principal, blocos como alternativa |
| 4 | Jogo entregue como desktop. Web fora do MVP |
| 5 | Repositório é um app Next único com pastas por camada. Sem monorepo |
| 6 | Render em Canvas 2D puro |
| 7 | Blocos com Blockly |
| 8 | Ferramental dia 0: git, Vitest, ESLint, Husky pre-commit. Sem Prettier |
| 9 | Autorização estrita: plano, aprovação explícita, execução. Toda escrita confirmada |
| 10 | Comentários: nenhum por padrão |
| 11 | Só Claude Code, sem CODEX.md |
| 12 | Skill única `/stelty-check`. Hook de typecheck em `.ts` e `.tsx`. Agent revisor automático em `engine/` e sob demanda no resto |
| 13 | Docs de apoio: `memory.md`, `spec.md`, `plan.md`, `docs/` em pt-BR |
| 14 | A escrita do harness inclui scaffold mínimo, sem código de engine |
| 15 | `git init` e primeiro commit junto com a escrita |
| 16 | Permissões espelham o LegisFacil |
| 17 | Roadmap em 4 fases. Lista de fora de escopo confirmada |
| 18 | Versões: TypeScript 6, Next 16, React 19, Electron 44, Vitest 5, Husky 9, ESLint 9 |
| 19 | Nomes: pacote `stelty-engine`, app "Stelty Engine", skills `/stelty-*`, agent `stelty-engine-reviewer` |
| 20 | Papel do HTML: Canvas 2D desenha o mundo, HUD e menus são HTML sobre ele. A forma do vínculo é pendência 1 |
| 21 | JSDoc de uma linha em pt-BR nos símbolos de `engine/index.ts`, exceção à decisão 10 |
| 22 | Formatação: aspas simples, sem ponto-e-vírgula, 2 espaços, seguindo o protótipo |
| 23 | Agent revisor herda o modelo da sessão, sem `model` fixo no frontmatter |
| 24 | Exportação: electron-builder, instalador por usuário sem administrador, jogo autossuficiente com runtime junto, save ao lado do executável (revista na 77) |

Fechamento das pendências 1 a 8, também em **2026-09-09**, com o código do protótipo lido antes
de decidir. O desenho resultante está em [spec.md §3.2 e §3.3](spec.md):

| # | Decisão |
|---|---|
| 25 | HTML se liga ao jogo de duas formas: hook seletor `useGame` para HUD, e `Anchored` para elemento que segue uma entidade |
| 26 | Entidade se declara por classe que estende `Entity` **ou** por `defineEntity`. As duas produzem uma classe, para `instanceof` funcionar nas duas e existir um só modelo mental |
| 27 | Cena guarda só entidades. `TileMap` é um objeto adicionado à cena, então jogo sem tiles não carrega o conceito |
| 28 | Ganchos da entidade: `update`, `onCollide`, `onDestroy`. Criação no construtor; `destroy()` marca e a cena remove entre passos. **Substituída pela 103, que acrescenta `onStart`** |
| 29 | Sprites entram na Fase 1. Câmera fica para a Fase 2 |
| 30 | Sem sistema de eventos. Referência direta, busca na cena e `onCollide` bastam; revisitar só se doer |
| 31 | Áudio mínimo entra na Fase 1: efeito, música em laço, volume, parar |
| 32 | Colisão entende retângulo e círculo. Lançar raio contra o mapa fica para quando houver IA pedindo |

Decisões que a implementação da Fase 1 fechou, **2026-09-09**:

| # | Decisão |
|---|---|
| 33 | A classe de som chama `Sound`, não `Audio`, para não sombrear o `Audio` do navegador |
| 34 | Em `defineEntity`, campo com método `clone()` é copiado por entidade. `Animation` ganhou `clone()`; `Sprite` segue compartilhado, para a imagem carregar uma vez só |
| 35 | A ponte React mora em `app/state/` e usa `useSyncExternalStore`, sem Zustand |
| 36 | O jogo mínimo é `examples/pega-moedas/`, versionado, importando só de `@/engine` |
| 37 | Assets do exemplo são placeholders gerados por script, em `public/exemplo/` |

Decisões que abrem a Fase 2, **2026-09-09**:

| # | Decisão |
|---|---|
| 38 | A câmera segue uma entidade e trava nas bordas do mapa. Sem suavização e sem zoom |
| 39 | O editor de código é o Monaco, escolhido pelo autocomplete e pelo erro de tipo sobre a API da engine |
| 40 | O TS do usuário é compilado pelo compilador oficial do TypeScript, o único candidato que também verifica tipos |
| 41 | Um jogo é uma pasta em texto legível: `projeto.json`, `cenas/`, `scripts/`, `assets/` |
| 42 | O usuário escreve `import { … } from 'stelty'`, como em qualquer projeto TypeScript |
| 43 | O processo de sistema só aceita caminhos abaixo da pasta do projeto aberto, imposto no `main.cjs` |
| 44 | Zustand fica e passa a ser usado no estado compartilhado do editor |
| 45 | A Fase 2 sai em três rodadas: câmera e disco, telas do editor, Monaco e execução |

| 46 | A regra de nome de arquivo mora em `electron/safe-name.cjs`, e o leitor de projeto e a cerca do disco usam a mesma. Duas cópias divergiam, e um nome recusado numa passava na outra |
| 47 | Erro de disco é traduzido para pt-BR na borda, em `project-access.cjs`, porque o texto chega ao usuário |
| 48 | `Entity.visible` separa aparecer de colidir. Entidade invisível continua recebendo `update` e continua batendo, que é como se faz zona de gatilho |
| 49 | Gravar cena parte do JSON como veio do disco e escreve só os campos que o inspetor mexe. Serializar a partir dos nossos tipos apagaria o que o usuário escreveu à mão |
| 50 | O `stelty` é resolvido por registro de módulos próprio, e não pelo mapa de importação do navegador: roda igual no editor, no app e no jogo exportado, e o erro aponta o `.ts` do usuário |
| 51 | O compilador roda no editor, junto do Monaco, e entra por import dinâmico ao mandar jogar |
| 52 | Um script exporta `default` uma classe de entidade; o script manda no comportamento, o arquivo da cena manda na posição e no que aquela cópia tem de diferente |
| 53 | Um jogo só importa `stelty` e os arquivos do próprio projeto. Pacote de fora é recusado com a frase que diz o que vale |
| 54 | O Monaco entra por cópia local em `public/monaco`, posta pelo `npm install`, e não por CDN nem pelo empacotador: o app tem que abrir sem internet |
| 55 | As declarações da engine são geradas e **entram no git**, e o gate refaz e compara. Arquivo gerado que ninguém confere vira autocomplete mentindo |
| 56 | Jogar roda o que está na tela, salvo ou não. Cena e script saem da memória do editor |
| 57 | Blocos geram TS em mão única. Editar o TS à mão desconecta aquele arquivo dos blocos, com aviso, e o arquivo de blocos **não** é apagado |
| 58 | O conjunto inicial de blocos é o mínimo do pega-moedas: update, tecla, mover, encostar, destruir, variável e som |
| 59 | A cena carrega o som, e a entidade chega nele por `this.scene.sound`. Sem isso o bloco "tocar som" não tinha código limpo para gerar |
| 60 | O modelo de blocos é dado puro em `blocks/`, separado do Blockly, pela mesma razão que a engine é separada do React |
| 61 | O projeto mora em `BuMoreira/Stelty-Engine`, privado. O `Stelty-Project`, público, ficou com a história até `686c723` e não recebe mais nada |
| 62 | Arquivos do usuário que se importam um ao outro são aceitos, como no TypeScript. Herança dentro do círculo vira erro explicado, dizendo qual é o círculo |
| 63 | O `.blocos.json` guarda a montagem inteira do Blockly, com posição e peça solta, e não só o modelo. Reabrir tem que devolver a área de trabalho como a pessoa deixou |
| 64 | Quem manda no `.ts` é decidido ao abrir a aba, comparando o que as peças gerariam com o arquivo. Montagem incompleta não permite decidir, e na dúvida os blocos não escrevem |
| 65 | O projeto de exemplo é misturado, herói em TypeScript e moeda em blocos, em vez de um segundo exemplo só em blocos |
| 66 | O nome é **Stealthy**, de furtividade; "Stelty" foi erro de digitação. Vale para tudo: app "Stealthy Engine", pacote `stealthy-engine`, `import ... from 'stealthy'`, peças `stealthy_*`, `window.stealthy`, `stealthy-asset://`, skills `/stealthy-*` e agent `stealthy-engine-reviewer`. Substitui a 19. Sem apelido para o nome velho: não havia projeto de usuário para proteger. A pasta do protótipo, a pasta local e o repositório no GitHub ainda têm o nome antigo, e renomeá-los é do usuário |
| 67 | O Next vai em export estático, e o jogo exportado carrega as páginas por um protocolo próprio do Electron. Sem assinatura do executável por enquanto |
| 68 | Os scripts são compilados na exportação e viajam no `jogo.json`. O jogo roda pelo mesmo registro de módulos, sem o compilador, e as opções de compilação são um JSON só, dividido entre editor e exportação |
| 69 | O jogo exportado tem casca própria, `electron/game-main.cjs`, sem canal de disco: para quem joga, o jogo é código de terceiros |
| 70 | O botão Exportar funciona no editor rodando do repositório. Empacotar o próprio editor, com o electron-builder dentro, fica para depois da Fase 4 |
| 71 | Exportação para Windows, com instalador por usuário e pasta, e Linux em `.tar.gz`, tudo saindo do Windows |
| 72 | Save de chave e valor pela cena, `this.scene.save`. Dentro do editor dura só a partida |

Decisões da rodada 2 da Fase 4, o save, **2026-09-13/14**:

| # | Decisão |
|---|---|
| 73 | O save guarda número, texto e verdadeiro/falso, e `get` devolve o padrão também quando o tipo guardado é outro: `get('recorde', 0)` nunca devolve texto |
| 74 | A engine não grava disco: recebe um `SaveStorage` pelas opções do jogo. Guardar só marca a mudança, e o jogo grava no máximo uma vez por quadro |
| 75 | A casca do jogo ganha um preload próprio com só ler e gravar o save. O processo principal escolhe onde ele mora, confere o remetente, aceita só JSON de objeto de até 1 MB e junta gravações de meio segundo |
| 76 | Save estragado não derruba o jogo: vira `save.corrompido.json` e o jogo começa do zero. Com a pasta do executável travada, vale o save de lá até o primeiro save na pasta do usuário |
| 77 | Jogo instalado grava o save na pasta do usuário, e jogo em pasta grava ao lado do executável. O desinstalador do instalador, que também roda ao atualizar, apaga a pasta de instalação. A casca reconhece o instalado pelo `Uninstall *.exe` ao lado do executável (revista em 2026-09-24) |
| 78 | A casca do jogo não tem menu: o Ctrl+R do menu padrão recarregava o jogo no meio da partida. Ler o save grava antes o que estiver pendente, e devolve o pendente quando essa gravação falha |

Sem o menu, o F12 das ferramentas de desenvolvedor voltou só para o jogo rodando fora do pacote,
no `PL-4-01`; no jogo empacotado ele não abre nada.

**A decisão 77 foi revista em 2026-09-24, pelo `PL-4-03`, e isto é mudança de compatibilidade.**
Ela dizia que o jogo instalado grava na pasta do usuário, sem qualificar qual; com a identidade
por jogo (`appId` e `productName` próprios, tirados do projeto), essa pasta passa a ser **própria
de cada jogo**, derivada do `appId`. Com isso **fecha, para jogos de `id` diferente que
conseguiram a pasta própria**, a pendência de dois jogos instalados dividirem o mesmo save, que
estava em "Pendências conhecidas do editor" e voltou para lá estreita, com o que sobrou. **O
recorte é esse, e não "nomes diferentes"**: copiar a pasta de um projeto e renomear o jogo dá dois
nomes diferentes com o mesmo `id`, e dois jogos que não conseguiram pasta própria dividem a
compartilhada por mais diferentes que sejam os nomes. O preço seria quebra de
caminho — um jogo já instalado deixaria de achar o próprio progresso —, e foi por isso que o
`PL-4-03` escreveu uma migração da primeira abertura. **Essa migração saiu do código em 2026-09-30,
pela decisão 95: o preço nunca foi pago, porque jogo empacotado por este repositório não existe.**
A pasta própria por `appId` continua exatamente como está descrita aqui. **Em 2026-09-26 a
decisão 94 tirou essa pasta de cima do nome do jogo:** ela continua derivada do `appId`, mas o
`appId` passa a sair do `id` do `projeto.json`, e renomear o jogo não mexe mais nela. **O que
separa um jogo do outro é o `id`, e não o nome:** dois projetos distintos de mesmo nome, nenhum
dos dois com `id` gravado, seguem recebendo o mesmo `appId` e a mesma pasta — está na pendência
estreita de "Pendências conhecidas do editor".

Organização do trabalho, **2026-09-14**:

| # | Decisão |
|---|---|
| 79 | O trabalho é organizado como empresa (2026-09-14): usuário autoriza, chefe (sessão principal) distribui, equipes de Planejamento, Engine, Front, Blocos, Electron e Documentação têm gerente, revisor base e 5 especialistas cada, e a Auditoria é um departamento independente com chefe, revisor base e 5 auditores. A cadeia ia inteira em todo pedido, com 2 voltas antes de o impasse ir ao usuário. **Substituída pelas 85, 86 e 87** em 2026-09-23, que põem cadeia proporcional ao tamanho, sênior e integração nas equipes, e auditoria por faixa |
| 80 | Todo pedido vira um plano em `planos/`, no formato de `planos/MODELO.md`, escrito e endurecido pela equipe de Planejamento antes de ir ao usuário. O formato parte da estruturação de planos do LegisFacil (passos com dependência, tamanho, pronto quando e prova; código conferido; decisões travadas, condicionadas e pendentes; endurecimento por gravidade), adaptado à Stealthy. **Substituída pelas 84 e 85** em 2026-09-23: o plano ganhou a seção "Designação de agentes" e a cadeia curta dispensa plano |
| 81 | Um agente não chama outro no Claude Code, então gerente distribui e equipe executa por workflow (`.claude/workflows/`), um por área, dentro do limite de 15 agentes. A auditoria recebe só o caminho do diff: nenhuma instrução do usuário ou do chefe entra nela. **Substituída pelas 86 e 87** em 2026-09-23, que põem as equipes de código em paralelo e dimensionam a auditoria pelo diff, que passa a ser só o do plano |

Decisão do usuário no `PL-4-02`, sobre o save que não deu para ler, **2026-09-14**:

| # | Decisão |
|---|---|
| 82 | Save que não deu para ler é diferente de save estragado. Quando o tamanho ou a leitura do `save.json` falham, por exemplo porque outro programa segura o arquivo, a casca loga em pt-BR o caminho e o código do erro, o jogo começa do zero e o arquivo fica onde está, sem ser renomeado. Se a falha foi no `save.json` da pasta de gravação, o writer fica marcado como "não lido"; a falha no save ao lado do executável, quando se grava na pasta do usuário, só loga, porque ninguém grava por cima dele. Na primeira gravação com a marca, o original é copiado, sem cobrir nada, para o próximo nome livre de `save.corrompido*.json`, e só depois o save novo é gravado. Se o arquivo sumiu antes da cópia, a marca sai e a gravação segue; se a cópia falha por outro motivo, nada é gravado, o pedido e a marca ficam, sai um log e a gravação conta como falha. A marca sai antes de gravar, então fica no máximo uma cópia mesmo que a gravação falhe várias vezes, e nenhuma leitura tira a marca, nem uma que dê certo depois. A cópia pode ser de um save que estava bom e só estava preso: o nome diz "corrompido", mas o progresso pode estar inteiro nela. Junto, a leitura passou a tirar o BOM do começo do arquivo, que o Bloco de Notas grava e o JSON não aceita; antes, esse save ia para `save.corrompido.json` |

Esquema da empresa revisto pelo `PL-4-04`, **2026-09-22/23**, no lugar das decisões 79 a 81:

| # | Decisão |
|---|---|
| 83 | Modelo e esforço são escolhidos **por serviço**, não por papel: todo agente menos o chefe recebe `model` e `effort` na chamada, com o critério "qualidade suficiente para não precisar de volta, pelo menor custo em tokens". O chefe é Fable alto, escolhido no app, e deve ser quem **menos** trabalha |
| 84 | A designação é decidida pela triagem que abre o workflow `planejamento` — Sonnet alto, e Opus médio confirmando em pedido grande — e escrita na §4 do plano, uma linha por agente com papel, modelo, esforço e o porquê. O gerente pode **subir** modelo ou esforço de um passo, registrando no relatório; **descer** volta ao usuário |
| 85 | A cadeia é **proporcional ao tamanho**. Cadeia curta, sem planejamento e sem auditoria, feita pelo chefe ou por um especialista com o revisor base, só quando todas valerem: 1 arquivo, já existente, até 10 linhas somando adições e remoções, e nenhuma mudança de comportamento. Desqualifica qualquer um: `electron/**` ou canal IPC, `engine/index.ts` ou `public/types/**`, leitura e escrita de projeto e save, `blocks/generate.ts` e `blocks/model.ts`, segurança e permissões, dependências, gate, harness (`CLAUDE.md`, `.claude/**`, `planos/MODELO.md`) e qualquer lógica em `engine/**`. Crescendo no meio, reverte e volta ao usuário. Para o resto, a cadeia inteira, e o gate e a prova por reversão valem nos dois casos |
| 86 | As equipes de código rodam **em paralelo** conforme o plano pedir, e a Documentação entra por último. Cada equipe menos a Auditoria ganha um **especialista sênior**, que fica com os passos complexos e, fora deles, revisa junto do revisor base; e existem um **gerente de integração** e um **revisor de integração**, chamados quando dois especialistas precisam do mesmo arquivo. A revisão dupla continua, inclusive em serviço pequeno |
| 87 | A auditoria é dimensionada pelo diff, em três faixas escolhidas pelo `stealthy-auditoria-chefe` na fase Distribuir: 1 auditor para diff só de texto, 3 para código pequeno, e a faixa cheia — os **cinco** nomes de `AUDITORES`, com o `stealthy-engine-reviewer` entre eles — para diff grande ou que toque disco, IPC ou API pública. Nenhum auditor novo foi criado. Ela recebe **só o diff do plano**, não o working tree inteiro, e `args` continua só com `diffPath` |
| 88 | O passo entregue ao especialista carrega o "Código conferido" do plano — arquivos, funções e linhas já conferidos — e ele **confirma** em vez de redescobrir, parando em `pendencias` quando o levantamento envelheceu entre o plano e a execução |
| 89 | O typecheck roda **uma vez por tarefa**: o `Edit` só anexa o arquivo a um marcador barato dentro de `.claude/`, e o fim da tarefa roda `tsc --noEmit` uma vez, apaga o marcador e bloqueia em caso de erro. Tarefa que não tocou `.ts`, `.tsx` ou `.mts` não roda nada, então gerente, revisor e auditor não pagam nenhuma passada |
| 90 | Durante plano aprovado a escrita é liberada **por caminho**, nunca `Edit`/`Write` secos, mais `npx tsc --noEmit` e `npx vitest run`. Seguem pedindo confirmação `npm install`, commit, push, o resto do `npx` e `node -e`; e ficam fora do `allow` `CLAUDE.md`, `.claude/**`, `package.json`, `package-lock.json`, `.gitignore`, o gate e `public/monaco/**` |
| 91 | O esquema da empresa é conferido por `npm run empresa:check` (`tools/check-empresa.mjs`): frontmatter dos agentes, permissões e caminhos de hook, disparo seco dos três workflows, agente chamado que existe, cabeçalho e títulos do plano, frases do esquema antigo e a divisão deste arquivo. Documento de harness não tem gate próprio; este é o substituto |

Uso da cadeia curta (decisão 85) em **2026-10-21**: o chefe corrigiu o aviso de
`docs/usando/03-hud-em-html.md`, que **esta mesma rodada havia escrito errado** no commit
`1daa18b`. Ele dizia «hoje esta HUD só aparece na prévia do editor» — falso, e falso para o lado
otimista: `app/editor/Play.tsx:256` monta o `GameCanvas` sem `children` igual ao
`app/jogo/page.tsx:190`, então **nenhum projeto de usuário tem HUD em casca nenhuma**. E a página
ensina `import … from '@/app/state'`, que o `ModuleRegistry` não resolve — ela descreve como a HUD
é escrita *dentro deste repositório*, não num projeto. O aviso novo diz as duas coisas e que o
modelo vai mudar. Texto de doc, um arquivo, sem mudança de comportamento. Achado pelo
`stealthy-jogos-arquiteto`, consultado sobre a HUD do jogo exportado, e conferido pelo chefe nos
três pontos antes de aceitar. O conserto da página inteira é o P-07 do `PL-5-08`.

Uso da cadeia curta (decisão 85) em **2026-09-25**: o chefe corrigiu duas linhas de comentário em
`engine/Scene.ts`, que explicavam o `try/finally` do passo pelo bug errado — diziam que a marca
presa fazia "`sweep()` não rodar e `onDestroy` nunca chegar", e o `sweep()` é chamado dentro do
próprio `update()` sem consultar `stepping`. O dano real é outro: `remove()` de fora do passo passa
a enfileirar em vez de destacar. Comentário, sem mudança de lógica, num arquivo que já existia.
Diagnóstico errado veio do parecer da auditoria e foi para o `PL-4-07` sem o chefe conferir; quem
pegou foi o `stealthy-engine-nucleo`, provando que o cenário do plano passava com e sem a correção.

Uso da cadeia curta (decisão 85) em **2026-09-23**: o chefe trocou, em `tools/check-empresa.mjs`,
a constante `CANONICAL_TYPES` de `planejamento: 9` para `planejamento: 8`, com duas linhas de
comentário explicando, porque o sênior de Planejamento toma o lugar do especialista da seção mais
difícil, então a composição inteira dá 8 tipos distintos de agente e o 9 do plano estava errado.
Achado pelo `stealthy-electron-empacotamento` no modo seco, e a tabela canônica do plano
(`planos/PL-4-04-esquema-da-empresa.md`) foi corrigida junto. Os demais pontos do plano que ainda
citam 9 — a contagem de tipos distintos em mais de um lugar do texto, inclusive no "Pronto quando"
de P-04 — continuam abertos: estão fora da cerca desta equipe e vão como pendência ao
chefe/Planejamento. Prova: `npm run empresa:check` sai 0.

Decisão do usuário no `PL-4-03`, sobre o laço que morria com o save, **2026-09-24**:

| # | Decisão |
|---|---|
| 92 | O laço do jogo ganha proteção de borda no `Game`: exceção que escape do passo da cena, da câmera ou do `flush` do save depois do quadro vira uma linha de console em pt-BR e o jogo continua rodando, em vez de o laço parar para sempre. O `throw` de valor inválido em `Save.set` fica onde está, e o mesmo conserto fecha o caminho `flush` → `afterFrame`. O preço, assumido pelo usuário: a borda **engole erro de script de quem programa** — um `this.x.y` de objeto inexistente passa a virar linha de console num laço que segue rodando. **Essa última frase foi superada em parte pela 93**, em 2026-09-26: o console é o destino de quem não passa `onError`, e com o callback ele **substitui** o console — o editor liga nele para registrar o erro, parar o jogo e marcar a partida como falha, e o jogo exportado, para mostrar a frase a quem joga |

Decisões do `PL-4-07`, que desbloqueou o `PL-4-03`, **2026-09-25/26**:

| # | Decisão |
|---|---|
| 93 | O erro que a borda da decisão 92 absorve volta a ter destino: `GameOptions` ganha `onError?: (place: string, error: unknown) => void`, **API pública**. Sem o callback o comportamento é o de antes, o `console.error` — o console é o padrão de quem não passa callback; **com ele, o callback substitui o console**. Os lugares são em pt-BR: `'no passo do jogo'`, `'ao avisar quem observa o jogo'`, `'ao gravar o save, depois do quadro'` e `'ao gravar o save, ao parar o jogo'`, porque `notify()` e o `flush()` do `stop()` ganharam borda própria. O editor liga em `log('erro', …)` + `stop()` + `failed`; o jogo exportado liga na frase que quem joga vê; e os ouvintes de `window` **ficam**, porque erro de fora do quadro continua existindo. A frase "O jogo continua rodando" é condicional ao laço estar rodando: no `stop()` ele já parou, e prometer o contrário seria mentir |
| 94 | A identidade do jogo sai do `id` do `projeto.json`, não do nome: o campo é opcional na leitura e preservado na gravação, e o `appId` é `com.stealthy.jogo.<id>`. Projeto sem `id` recebe, na primeira exportação, exatamente o `<slug>-<digest>` que o nome produzia antes, então **o `appId` de um jogo já distribuído não muda um byte e ninguém perde save**; renomear passou a mudar só o `productName`. **Revê a 77 revista** e fecha o defeito de renomear um jogo já distribuído deixar órfão o progresso de quem joga — **só esse**: como a semeadura é função pura do nome, dois projetos distintos de mesmo nome e **sem `id`** recebem o mesmo, e copiar a pasta de um projeto leva o `id` do original junto, então nos dois casos os jogos seguem dividindo save (pendência estreita registrada em "Pendências conhecidas do editor"). A forma do `appId` tem **uma casa só**, `electron/game-app-id.cjs`, de onde a exportação (`tools/game-identity.mjs`) e a casca leem: a casca recusa o que a exportação não produziria e **registra o valor recusado**, em vez de cair calada na pasta que os jogos dividiam |

Decisão da Rodada 3 da Fase 4, o botão Exportar, **2026-09-30**:

| # | Decisão |
|---|---|
| 98 | **O `productName` por jogo vai por `extraMetadata`, não pelo bloco `build`.** O electron-builder **apaga** o `build` do `package.json` empacotado (`"build"` está em `ignoredPackageMetadataProperties`, `app-builder-lib/out/fileTransformer.js:59`), e o `deepAssign(mainPackageData, extraMetadata)` acontece **antes** do `cleanupPackageJson` — é por isso que o `extraMetadata` sobrevive e o `build` não. Como `app.getName()` é `productName ?? name` do package.json empacotado, `build.productName` **nunca chega ao app em runtime**. Vale igual para o executável da engine, que por isso precisa de arquivo de configuração próprio |
| 97 | **A marca da exportação autoriza entrar, não apagar.** A marca na raiz da pasta de saída diz só "esta pasta é de uma exportação nossa, inclusive de uma que parou no meio", o que permite **continuar** nela; quem autoriza **apagar** é a conferência de cada subpasta, a mesma para `site` e `dados` (`outputProblem`), e por isso cada uma leva a marca dentro dela. Antes, a `site` era apagada só com a guarda de atalho enquanto a `dados` passava pela conferência, e **a assimetria apagava pasta do usuário em silêncio**: exportação que falhava no meio deixava a marca, o usuário concluía que nada foi criado, criava um `site` ali, e a exportação seguinte o apagava. Escolhida em cima de adiar a marca, que **regrediria** o caso que ela protege — montagem interrompida sairia sem marca e a exportação seguinte recusaria uma pasta que nós mesmos enchemos |
| 96 | **O que é do editor não viaja dentro do jogo.** A exportação monta a pasta copiando o `out/` sem `monaco`, `blockly`, `types`, `editor`, `exemplo`, `_not-found`, `index` e `404` — **29 MB viram 5 MB**, medido. O filtro é por nome base e **só na raiz**, porque cada tela sai do Next em três formas (pasta, `.html`, `.txt`) e filtrar só a pasta deixaria a tela inteira. O `index` e o `404` entraram depois, por achado de auditoria: a tela inicial da engine viajava dentro do jogo distribuído, com botão para uma rota que a própria exportação remove. **A lição é sobre o teste, não sobre a lista:** o teste percorria a lista de exclusões para conferir a lista de exclusões, então só provava o que a lista já dizia. Agora ele afirma uma **lista literal do que deve sobrar**, escrita fora da lista de exclusões. **Correção de 2026-10-01, por achado de auditoria:** este parágrafo afirmava que "arquivo novo no `out/` quebra o teste em vez de viajar calado", e isso é **falso** — o teste monta o site de mentira a partir das duas listas e **nunca lê o `out/` de verdade** (`SITE_SOURCE` não aparece em `tools/build-export.test.ts`), então ele compara duas listas escritas à mão e uma entrada nova no `out/` real passa pelo mesmo caminho por onde o `index.html` passou. **E o vazamento só foi fechado pela metade:** `out/__next._full.txt` ainda contém `Stealthy Engine`, `núcleo da engine` e o link para `/exemplo`, e os três `__next.*.txt` estão em `SITE_KEEPS` sob o comentário de que ficam — ou seja, o teste **congela o vazamento como contrato desejado**. O `_next` fica, com 5,2 MB divididos com as telas do jogo. **Os dois defeitos descritos nessa correção foram fechados no próprio `4b99e99`, de 2026-10-01** — o achado foi feito no working tree e a onda de correção o fechou **antes** do commit, por isso `tools/build-export.mjs` e `tools/build-export.test.ts` têm **um commit só** no log e nascem já com o filtro `entry.startsWith('__next.')` e com o `describe` da raiz real. **Não foi o `37c47d2`**, que não toca `tools/` (`git show --stat`), ainda que a mensagem dele reivindique os dois consertos; é o `plan.md` que atribui certo. O que a onda fechou: os três `__next.*.txt` saíram de `SITE_KEEPS` e entraram na lista do que **não** pode viajar — eram o payload da rota `/`, com o texto da tela de desenvolvimento da engine e o link para `/exemplo`, e a casca os servia em `stealthy-game://jogo/__next._full.txt` —, junto com `index.html`, `index.txt` e `404.html`; e o teste ganhou um `describe` que lê a **raiz real do `out/`** (`SITE_SOURCE`, em `tools/build-export.test.ts`), que **reprova entrada nova que ninguém decidiu** se fica ou sai, com `skipIf` para a máquina que ainda não rodou o `next build`. O `_next` continua indo |
| 95 | **Não existe migração de save.** A leitura da pasta que todos os jogos dividiam e a marca `save.migrado.json` saem do código: nenhum jogo deste repositório foi distribuído antes de a identidade por jogo existir, então a população que o mecanismo protegia é **zero** e não havia save nenhum a herdar. **Substitui a parte da 77 revista que falava em migração da primeira abertura**, e apaga o conserto da marca que o `PL-4-07` fez junto com a 94; o resto da 77 revista e a 94 inteira ficam de pé, inclusive a **pasta do usuário própria de cada jogo, derivada do `appId`**. Continua existindo a **reserva do lado do executável**, que é outra coisa: **um jogo nunca lê o save de outro jogo — sem save na pasta dele, começa do zero**; a única leitura fora da pasta própria é do save **deste mesmo jogo**, o que ele gravou ao lado do executável, para o pendrive travado achar o progresso que ele mesmo deixou ali (`readSave`, em `electron/game-save.cjs`). É reserva do próprio save, nunca herança de outro jogo |

**A prova que derrubou a premissa da migração, em 2026-09-30.** Não foi capricho, e cada elo foi
conferido no disco e no código antes de qualquer linha sair. Quem derrubou a premissa foi o
`stealthy-electron-senior`, que **recusou executar um passo cuja premissa era falsa**, e o chefe
conferiu elo por elo:

- o `package.json` **não tem `productName` no topo** — só `name: "stealthy-engine"`;
- o electron-builder **apaga o bloco `build`** do `package.json` empacotado, então
  `build.productName` **nunca chega ao app em execução**;
- o `main` ainda é `electron/main.cjs`, a casca do **editor**: empacotar hoje nem abriria o jogo;
- **nenhum jogo deste repositório foi empacotado.** A Rodada 1 testou o empacotador à mão, fora do
  repositório, com uma janela vazia;
- no `%APPDATA%` existem `Electron` e as duas pastas `com.stealthy.jogo.*`, e o
  **`%APPDATA%\Electron` não tem `save.json` nenhum**.

**O que saiu do código:** `readSharedSave`, `writeMigratedMark`, `isMarkOfThisGame`, a constante
`save.migrado.json`, o `claimSharedSave` e o `sharedUserFolder` inteiro, de
`electron/game-save.cjs` e `electron/game-main.cjs`. **21 testes saíram**, e os restantes passaram
**sem uma linha de mudança** — essa foi a prova pedida, porque **remoção não se prova por
reversão**: reverter uma remoção só traz de volta o código removido.

Decisões do ícone e do empacotamento da rodada 3, **2026-10-06**, commitadas no `3cde27f` e até
agora existindo só na mensagem dele:

| # | Decisão |
|---|---|
| 99 | **O `icon` do `projeto.json` é nome de arquivo dentro de `assets/`, nunca caminho.** É decisão de **segurança**, não de gosto: pela §1 do `CLAUDE.md` a engine vai abrir projeto feito por **outra pessoa**, então o `projeto.json` é entrada não confiável e o `app/project/validate.ts` é borda de segurança. O campo passa por `asSafeName` (`validate.ts:225`), a mesma regra de `electron/safe-name.cjs` que vale para cena e script, e isso **mata o `../..` por construção** em vez de guardá-lo com uma checagem nova. O campo é **opcional na leitura** e preservado na gravação, como o `id` da decisão 94. A casca do jogo **confere de novo** (`electron/game-window-options.cjs`), porque ela abre o `projeto.json` que estiver na pasta, tenha ele passado pelo editor ou não. E a severidade segue a natureza do campo: **ícone é enfeite**, então o editor recusa o projeto com nome inválido, onde a frase é acionável, enquanto a casca do jogo e o empacotador **avisam e seguem com o ícone padrão** — matar o jogo de quem joga por um enfeite seria desproporcional |
| 100 | **O `FORMAT_VERSION` fica em 1** (`app/project/format.ts:12`). Campo **opcional** não quebra leitura antiga: projeto sem `icon` abre igual, e o `checkFormat` só recusa versão **maior** que a dele. Subir para 2 faria toda engine já distribuída recusar, com "Atualize a Stealthy Engine", um projeto cuja única novidade é ter ícone. A versão sobe quando a mudança **quebra** a leitura do que já existe, e esta não quebra |
| 101 | **O que a casca do jogo carrega é cobrado por teste contra o `build.files`.** A linha `electron/safe-name.cjs` entrou em `build.files` porque a casca passou a carregá-la, e **sem ela todo jogo exportado morreria na abertura com `Cannot find module`** — defeito que só apareceria na máquina de quem joga. Quem pegou foi o **teste-guarda** que a onda anterior escreveu para esta classe exata, "tudo o que a casca do jogo carrega entra no pacote" (`tools/game-packaging.test.ts`): ele segue os `require` a partir de `electron/game-main.cjs` e do `game-preload.cjs`, e cobra cada arquivo achado contra os padrões positivos de `files`. **Pegou antes de qualquer jogo sair.** A regra que fica: arquivo novo que a casca do jogo passe a requerer entra no `files` na mesma mudança, e é o teste que avisa quem esquecer |
| 102 | **A mensagem de erro de campo de nome diz a forma certa, menos em campo com regra cruzada.** `"icon": "assets/heroi.png"` é o palpite natural do autor, porque o arquivo está mesmo em `assets/`, e antes disso o projeto parava de abrir com uma frase que descrevia a barra e nunca o conserto; agora ela diz `escreva "heroi.png"`. **A sugestão nunca é um nome que a leitura seguinte recusaria**, e por isso `scenes` e `startScene` **não sugerem nada**: ali a regra é cruzada — pertencer à lista, não repetir outra cena —, e sugerir mandaria o autor de um erro para outro. Sem separador, ou sem sugestão que sirva, fica a frase de sempre, "não serve como nome de arquivo". Os casos estão travados em `app/project/validate.test.ts:133-201` |

Decisões do `PL-5-03`, a troca de cena, **2026-10-19**:

| # | Decisão |
|---|---|
| 103 | **A entidade tem quatro ganchos: `update(step)`, `onCollide(other)`, `onDestroy()` e `onStart()`. Substitui a decisão 28**, que listava três. `onStart(): void {}` (`engine/Entity.ts:117`) roda **uma vez por entidade, antes do primeiro `update` dela** — inclusive a criada no meio da partida, que é o caso que o construtor não resolve —, e `hasStarted` (`:95-96`) é a marca que a cena escreve e o usuário só lê. O motivo é a troca de cena: com uma cena só, montar no construtor bastava; com troca, a entidade que nasce depois do começo nunca se montaria. A `Scene` marca `hasStarted` **antes** de chamar `onStart` (`engine/Scene.ts:210-212`), para um `onStart` que mexe na cena não disparar o próprio gancho de novo. Na abertura desta rodada, `docs/usando/02-entidades.md` e `spec.md` ainda diziam «três ganchos» e «não existe `onStart`», e a Documentação os corrige na mesma rodada: se a divergência reaparecer, o código manda |
| 104 | **A semente e o estado do sorteio vão ao save, na chave reservada `stealthy.random`** (`engine/Game.ts:17`, `RANDOM_STATE_KEY`). **O estado guardado manda mais que a semente** (`:102-104`): ao abrir, `random.setState` recebe o do save e só cai na semente se não houver chave, porque é o que faz carregar um save continuar a mesma sequência em vez de sortear tudo de novo — sem isso o determinismo, que o projeto declara como valor (§6 do `CLAUDE.md`), deixaria de valer justamente onde o jogador o percebe. Grava ao trocar de cena, em `quit()` e em `stop()` (`recordRandomState`, `:313`), **só quando o estado mudou desde a última marca**: jogo que nunca sorteia não cria arquivo de save só com esta chave. E `clear()` do save, num «novo jogo», não ressuscita a chave: a partida nova recomeça na semente. **Consequência para quem abre o `save.json`:** há uma chave que o usuário não escreveu, e, na abertura desta rodada, `docs/usando/07-save.md` ainda não a explicava |
| 105 | **O `SceneLoader` é registrado por `setSceneLoader`, depois do `super()`, e não vem em `GameOptions`** (D6 do `planos/PL-5-03-trocar-de-cena.md`). O `ProjectGame` monta o `GameOptions` **dentro da lista de argumentos do `super()`**, e o carregador usa campos que só existem depois dele; um carregador em `GameOptions` teria de existir antes de o objeto que o produz existir. Confirmado em `app/project/load.ts:221` (`this.setSceneLoader(this.loadScene)`, com o comentário dizendo o porquê). A engine entrega a cena **em branco**, já ligada a `input`, `sound` e `save`, e o carregador só a povoa (D7): `engine/` continua sem saber que disco existe. Cena pedida que não está no `projeto.json` dá erro em pt-BR que **nomeia a cena e lista as que existem** (`app/project/load.ts:228-235`); chamar `goToScene` sem carregador registrado também (`engine/Game.ts:276-280`) |

Decisões do `PL-5-01`, a engine como aplicativo e a superfície de segurança da casca do editor,
**executadas em 2026-10-19 e registradas aqui em 2026-10-21**. O plano está commitado (`8e64444`) e
até agora não tinha decisão numerada: a auditoria apontou isso duas vezes, em 2026-10-08 e em
2026-10-19, e a equipe de Documentação só foi disparada depois. Tudo abaixo foi conferido no código
em 2026-10-21; se divergir dele, o código manda:

| # | Decisão |
|---|---|
| 106 | **A engine empacotada serve a interface por um esquema próprio privilegiado, `stealthy-editor`, com host único `editor`** (`electron/editor-site.cjs:23,26`; página inicial `START_PAGE`, `:41`, que é `/editor` e não a raiz). O motivo não é gosto: `app/editor/monaco.ts` pede `/monaco/vs` e `/types/stealthy` por caminho absoluto, e em `file://` a barra do começo cai na raiz do disco. O esquema é registrado em `electron/main.cjs:24`, **no mesmo array** do `stealthy-asset`, porque `registerSchemesAsPrivileged` chamada duas vezes **substitui** a lista e o `stealthy-asset` perderia o privilégio — o sprite da prévia pararia de desenhar sem erro no console. O `protocol.handle` só existe no pacote (`main.cjs:138` e `:219`); em dev quem serve é o Next. Host que não seja `editor` é recusado antes de tocar no disco (`respondToSiteRequest`, `editor-site.cjs:217-221`), e o caminho passa pela mesma cerca `findFile` da casca do jogo, um lugar só para conferir `..` e caminho absoluto |
| 107 | **A lista de permissões do navegador é vazia, e nega por padrão pelos DOIS handlers** (`electron/editor-guards.cjs:19`, `ALLOWED_PERMISSIONS`; ligação em `:48-51`). `setPermissionRequestHandler` responde ao pedido assíncrono e `setPermissionCheckHandler` à consulta síncrona: ligar um só deixa metade da superfície aberta. **O detalhe que importa é ser padrão-nega, e não uma lista de recusadas:** permissão que o Chromium inventar amanhã também cai, sem ninguém lembrar de acrescentá-la a uma lista. O motivo de existir é o da §1 do `CLAUDE.md`: o projeto viaja entre usuários, a engine empacotada roda o script de um projeto que pode ser de outra pessoa, e a resposta padrão do Electron a um pedido de permissão **não** é negar. Nada do que o navegador pergunta — câmera, microfone, localização, notificação, área de transferência, MIDI, tela cheia, trava do ponteiro — é usado pelo editor; uma exceção futura entra nomeada nessa lista |
| 108 | **O guarda de navegação liga em três eventos, `will-navigate`, `will-frame-navigate` e `will-redirect`, e os três usam a MESMA função** (`editor-guards.cjs:31`, `NAVIGATION_EVENTS`; função `keepInsideEditor`, `:53-58`). `will-navigate` não dispara para quadro filho, e o redirecionamento acontece depois dele: ligado só nele, um `iframe` da página ou um 302 sai do site sem passar pelo guarda. Uma função só para os três é o que impede os eventos de divergirem. Só a janela do editor é guardada aqui; a do jogo exportado tem guarda próprio (`electron/game-main.cjs:259-270`) |
| 109 | **A comparação do guarda é por protocolo e host, nunca por origem** (`editor-site.cjs:64`, `isSameSite`; chamada em `editor-guards.cjs:35`). Sob esquema próprio a origem é a string `"null"`: comparar origem faria `stealthy-asset://` e qualquer outro esquema próprio passarem pelo guarda como se fossem o site. Endereço que não é URL é recusado. A mesma função decide também **quem recebe a política de rede** (`networkPolicyResponse`, `editor-guards.cjs:102`), para a casca não assinar resposta de origem que passar pela sessão |
| 110 | **A política de segurança de conteúdo (CSP) vale nos dois modos de abrir o editor: engine empacotada e `npm run desktop`.** No pacote, ela entra no cabeçalho de toda página `.html` servida pelo esquema próprio (`editor-site.cjs:108` `contentPolicy`, `:128` `CONTENT_SECURITY_POLICY`, `:185` `withContentPolicy`); só documento leva política, porque em `.js` e `.css` o cabeçalho não vale nada. Em `npm run desktop` as páginas vêm do servidor do Next, que não manda política nenhuma, e sem isto o script de projeto de outra pessoa — avaliado por `new Function` no mesmo realm da página — ficaria com a rede inteira à disposição. **A política de dev é a do pacote mais UMA folga, dita por nome:** `connect-src` ganha `ws://` do host da própria página, o socket de recarga do Next, que é de loopback (`editor-site.cjs:163` `developmentContentPolicy`; travado em `electron/editor-site.test.ts:370-460`). **Quem decide é o endereço da janela, dentro do guarda, e não um sinalizador de dev:** `guardNetworkPolicy` (`editor-guards.cjs:115`) devolve `false` e não liga nada quando o endereço não é `http:` em `127.0.0.1` ou `localhost`, e o `main.cjs:174` o chama **sem `if (isDev)`**. Dois avisos para quem mexer: o `onHeadersReceived` do Electron aceita **UM** ouvinte por sessão, e o segundo substitui o primeiro em silêncio, então cabeçalho novo entra no mesmo ouvinte; e `'unsafe-inline'` e `'unsafe-eval'` em `script-src` **não são folga, são requisito do que já roda** (o `next build` grava `<script>` sem nonce em `editor.html`, e o script do usuário é avaliado por `new Function`), então não são para apertar sem plano |
| 111 | **O que a CSP NÃO fecha, e sem o que o registro da 110 mentiria: `window.open` não passa por `connect-src` nenhum.** O `setWindowOpenHandler` do `main.cjs` (`:191-200`) entrega ao navegador do sistema todo endereço de protocolo permitido (`SAFE_EXTERNAL_PROTOCOLS`, `:12`: `http:`, `https:` e `mailto:`) e responde `deny` à janela. **O caminho de janela nova fica por fora da política**, então a CSP **não vale como cerca de vazamento**: um script que queira mandar dado para fora pode abrir um endereço com ele na URL. Fechar isso é assunto de **plano próprio**, e **esta decisão não decide como**. A política também não cobre o jogo exportado, que não manda CSP nenhuma — pendência 7, abaixo |

Decisões do `PL-5-02`, blocos com condicional, **executadas em 2026-10-19 e registradas aqui em
2026-10-21**. É o mesmo caso do bloco acima: plano commitado (`8e64444`) sem decisão numerada. **Mudança
em `blocks/generate.ts` e `blocks/model.ts` é significativa pela §7 do `CLAUDE.md`**, e até agora
estava registrada só no `docs/` do usuário e no histórico do plano — quem fosse mexer no gerador não
achava onde se decidiu a recusa do divisor zero nem a regra de parênteses:

| # | Decisão |
|---|---|
| 112 | **Os blocos têm sete peças novas e duas categorias novas na caixa. Substitui a decisão 58** («o conjunto inicial é o mínimo do pega-moedas»), que fica como registro do que se decidiu em 2026-09-10. As peças: `se` e `se/senão` (`stealthy_if` e `stealthy_if_else`, este com `else if` na geração), `comparar`, `e/ou`, `não`, `verdadeiro/falso` e `conta` com as quatro operações. Na caixa (`blocks/definitions.ts:309,322`) entram **Lógica**, com as seis primeiras, e **Contas**, com `conta` e o número. No modelo, `Statement` ganha `if` com `body` e `otherwise` (`blocks/model.ts:52`), `Value` ganha `arithmetic` (`:26`) e nasce o tipo `Condition` (`:31-39`: `compare`, `logic`, `not`, `boolean`) — `Value` é sempre número e não contém condição, por isso as varreduras do gerador têm uma função para cada. O motivo é o da §1 do `CLAUDE.md`: sem condicional, comparação nem conta, os blocos não expressavam regra nenhuma e a promessa de serem caminho de verdade até o fim era falsa |
| 113 | **Parêntese só onde sem ele o sentido mudaria.** Sai de uma tabela de níveis no gerador (`blocks/generate.ts:353`, `LEVEL`: `or` 1, `and` 2, comparação 3, aditivo 4, multiplicativo 5, unário 6, átomo 7) e de mais nada: aparece quando o de dentro se cola mais frouxo que o de fora (`valueOperand` `:387`, `conditionOperand` `:429`), nunca por desconfiança — parêntese sobrando é código que ninguém escreveria, e faltando é código que compila dizendo outra coisa. **O lado direito pede um nível acima do esquerdo** (`rightOf`, `:375`), porque a associatividade é para a esquerda e `a - (b - c)` não é `a - b - c`: o empate à direita continua pedindo parêntese. Dos dois lados de uma comparação nunca sai parêntese, porque conta se cola mais forte (`this.vida - 1 < 0`). E no movimento, `perSecond` (`:463`) trata o valor como lado esquerdo de uma multiplicação: `this.vida / 2 * step` sai sem parêntese e só `(this.vida + 1) * step` ganha um |
| 114 | **O `se` sai como alguém o escreveria: `else if` em vez de `else` com outro bloco, e nenhum bloco vazio** (`ifToCode` `blocks/generate.ts:544`, `elseToCode` `:524`, `negate` `:512`). Um `se` sozinho dentro do senão vira `else if`; ramo que não gera linha nenhuma nunca vira bloco vazio; só com o senão, a condição vira o contrário dela (`if (!pronto)`), sem o `!!` que ninguém escreveria. `elseToCode` é função à parte **por custo**: gerar o senão para saber se está vazio e gerá-lo outra vez para encadear o `else if` dobraria o trabalho a cada nível, e uma cadeia de `senão se` custaria 2^n. Cada nó é gerado uma única vez |
| 115 | **O gerador recusa uma peça `conta` dividindo por um 0 escrito na peça.** Dividir por zero dá `Infinity`: a entidade sai da tela e nada no jogo reclama. A varredura é `dividesByZero` (`blocks/generate.ts:214`), com `dividesByZeroInCondition` (`:227`) e `dividesByZeroIn` (`:241`) para entrar em condição e dentro de `se`, em qualquer profundidade; é chamada em `validate` (`:307`) e a frase é «`<Script>`: uma peça "conta" está dividindo por 0; troque o divisor por um número diferente de zero.» (`:308`), travada em `blocks/generate.test.ts:1204`. **Só o zero escrito é recusado, e é de propósito:** divisor que é variável, teclado ou valor do save só se conhece rodando, e recusá-lo na montagem travaria jogo que funciona. Usa o mesmo `isZero` (`:458`) que `perSecond` consulta, para as duas respostas nunca se contradizerem. A frase chega na montagem, enquanto a peça ainda está na frente de quem errou |

## Notas técnicas a não esquecer

- **Sonda de junção: a limpeza dela não pode derrubar o arquivo de teste.** Três arquivos
  (`electron/project-access.test.ts`, `tools/build-export.test.ts`, `tools/build-game.test.ts`)
  descobrem no escopo do módulo se dá para criar junção no Windows, porque `skipIf` é decidido na
  coleta e num `beforeAll` chegaria tarde. O `rmSync` que limpa a sonda **está em `try/catch`**:
  apagar pasta com junção dentro pode dar `EPERM`, o `force` só cobre `ENOENT`, e um erro ali
  derruba o arquivo inteiro **sem falhar teste nenhum** — a assinatura é `1 failed` em arquivos com
  `0 failed` em testes, que foi como o gate reprovou uma vez em 2026-09-30 e passou na corrida
  seguinte com o mesmo código. Provado injetando o `EPERM`: o arquivo passa com o `catch`, e sem
  ele cai inteiro.
- **ESLint 9, não 10.** O `npm install` marca a 9 como deprecated, mas a 10 quebra o
  `eslint-plugin-react` embutido no `eslint-config-next` 16.3, com erro em `getFilename`.
  Testado em 2026-09-09. Subir quando o `eslint-config-next` acompanhar.
- **Husky precisa do `.git` existindo.** O script `prepare` só instala o gancho se o repositório
  já foi inicializado. Rodar `npm install` antes do `git init` deixa o pre-commit silenciosamente
  desligado, e o commit passa sem gate. Aconteceu na Fase 0, em 2026-09-09, e foi corrigido com
  `npm run prepare`. Num clone novo a ordem já é a certa, porque o `.git` vem junto. Para
  conferir: `git config core.hooksPath` deve responder `.husky/_`.
- **`next-env.d.ts` é gerado.** Está no `.gitignore` e só aparece depois do primeiro `npm run
  dev` ou `npm run build`. Antes disso, `tsc` acusa erro no import de CSS em `app/layout.tsx`. O
  hook de typecheck detecta a ausência e avisa em vez de acusar erro falso.
- **Save do jogo exportado (Fase 4).** Só o jogo em pasta salva ao lado do executável; o jogo
  instalado grava na pasta do usuário, porque o desinstalador apaga a pasta de instalação
  (decisão 77). Salvar ao lado do executável falha quando a pasta é somente leitura, como num
  pendrive protegido. O caminho de reserva para a pasta do usuário é obrigatório.
- **A pasta do save do jogo instalado é própria de cada jogo desde 2026-09-24**, derivada do
  `appId` (decisões 77 revista e 94). **Isso fica.** O que **saiu**, em 2026-09-30 pela decisão 95,
  é o que vinha junto: a leitura do save da pasta compartilhada antiga enquanto a pasta própria não
  tivesse save, e a marca `save.migrado.json` que dizia para qual identidade o save tinha ido. Nada
  disso existe mais no código, e não há herança de save entre jogos: **sem save na pasta dele, o
  jogo começa do zero.** Dois jogos ainda podem gravar no mesmo `save.json` quando a pasta é a
  mesma para os dois — mesmo `id`, ou nenhum dos dois com pasta própria —, e isso é dividir a
  pasta, não herdar: está na pendência das três portas, em "Pendências conhecidas do editor".
- **A reserva do lado do executável continua existindo, e não é herança.** Quando a gravação caiu
  para a pasta do usuário e essa pasta ainda não tem save, vale o `save.json` que está ao lado do
  executável — é o pendrive travado achando o progresso que **este mesmo jogo** deixou ali de quando
  dava para gravar (`readSave`, em `electron/game-save.cjs`). Jogo em pasta não tem essa reserva: a
  única pasta dele é a que já foi lida. É reserva do próprio save, nunca herança de outro jogo, e o
  texto que descrever uma não pode dar a entender a outra.
- **A exportação passou a gravar no `projeto.json` do usuário.** Até o `PL-4-07` ela só lia esse
  arquivo; desde 2026-09-26, quando o projeto ainda não tem `id`, ela **escreve** nele o `id`
  semeado (`writeProjectId`, em `tools/build-game.mjs`). É a única escrita fora da pasta de saída,
  e é no projeto de quem usa a engine, que costuma estar no controle de versão dele: por isso
  acrescenta uma linha em vez de reserializar o arquivo, confere a inserção antes de ir ao disco e
  só cai na reserialização quando a conferência não bate, preserva o BOM no caminho da inserção, e
  grava por temporário e `renameSync`. Falha ao gravar volta como problema em pt-BR, não como
  stack trace. Sem essa gravação o `id` seria recalculado a cada exportação, e a identidade
  voltaria a depender do nome.
- **Tamanho do jogo exportado.** Entre 150 MB e 250 MB, porque cada jogo carrega o runtime do
  Electron. Aceito na decisão 24; inviabiliza mandar jogo por e-mail.
- **O electron-builder não inventa ícone: sem ícone configurado não há candidato nenhum.** Em
  2026-10-06 um importante da auditoria do ícone afirmou que o empacotador cairia num `icon.*` da
  **raiz do repositório**, e que por isso todo jogo sem ícone próprio sairia com o ícone da engine.
  **O chefe derrubou o achado no mesmo dia, conferindo o código do empacotador instalado, e fica
  registrado para ninguém refazer a investigação:**
  - `buildSourceCandidates` (`node_modules/app-builder-lib/out/util/iconConverter.js:95`) percorre
    as **fontes dadas** e expande variantes **de cada uma**; ele não inventa fonte nenhuma;
  - o `getOrConvertIcon` que o Windows alcança por `winPackager.js:31`
    (`new Lazy(() => this.getOrConvertIcon('ico'))`) passa, em `platformPackager.js:652`,
    `asArray(this.platformSpecificBuildOptions.icon || this.config.icon)` e `[]` como fontes de
    reserva. **Sem ícone configurado, as duas listas são vazias**, `result.length === 0`, e sai o
    aviso `application icon is not set` com o ícone padrão do framework;
  - os `roots` de `resolveIcon` (`platformPackager.js:673`) incluem a pasta do projeto, mas só
    servem para **resolver as fontes dadas** — com zero fontes não há o que resolver, e raiz
    nenhuma é varrida. O `buildResources` entra pelo mesmo caminho, e o nosso bloco `build` não
    define `directories.buildResources`;
  - no Linux a reserva é `getDefaultIcon` do `ElectronFramework` (`ElectronFramework.js:119`), o
    ícone padrão do Electron, e não um arquivo nosso.
  Logo **o comentário de `tools/game-packaging.mjs` está correto, e não "verdadeiro por acidente"**:
  a chave `icon` **ausente** é o que faz o empacotador cair no padrão, e por isso ela é omitida em
  vez de escrita como `null`. O nosso bloco `build` não tem `icon` nenhum, conferido no
  `package.json`. **Fica só uma divergência de número**, sem efeito em comportamento: esse
  comentário (`tools/game-packaging.mjs:240`) cita `platformPackager.js:655`, mas a chamada é na
  **652** e o ramo do ícone padrão vai da 653 à 658. Corrigir é um número em comentário, está fora
  da cerca da Documentação e cabe em cadeia curta de quem tiver `tools/`.

- **O painel de preview não roda `requestAnimationFrame` sem foco.** Com a aba em segundo plano,
  `visibilityState` diz "visible" mas o navegador entrega zero quadros, e o jogo parece travado.
  Para testar de verdade: trazer a aba para a frente, clicar no canvas e então mandar as teclas.
  Não é bug da engine; um passo manual de cena move o jogador normalmente.
- **O compilador do React barra escrever em campo de objeto vindo de hook.** `game.renderer.showDebug = x`
  não passa no lint, nem dentro de `useEffect`. Chamar método passa, como `game.pause()`. Se um
  ajuste da interface precisar mexer no renderizador, exponha um método na engine.
- **Soma de float não fecha na conta.** Seis passos de um sessenta avos somam
  `0.09999999999999999`, não `0.1`. Isso apareceu num teste de animação e vai reaparecer em
  qualquer teste que conte passos até um limite redondo.
- **Exemplo de código em documentação apodrece sem ninguém ver.** Três trechos de `docs/` e da
  `spec.md` não compilavam, e nada no gate pega isso. O jeito de conferir é juntar os trechos num
  arquivo temporário dentro do projeto, rodar `npx tsc --noEmit` e apagar depois. Vale repetir
  sempre que a API pública mudar.
- **O teste de colisão do protótipo nunca foi executado.** O trecho documentado em
  `tutorialGeral/engine/14-testes-e-checklist.md` falha: mover 100 pixels de uma vez atravessa a
  parede sem tocá-la. A engine passou a fatiar o movimento em pedaços de meio tile por causa
  disso. Trate exemplo de código não executado como não verificado.
- **`realpath` devolve `ENOENT` para duas coisas diferentes:** caminho que não existe, e link
  simbólico cujo alvo não existe. Tratar as duas igual abriu uma fuga da pasta do projeto: a
  gravação seguia o link e escrevia fora. Quem separa é `lstat`, que enxerga o link em si.
  Foi o segundo furo da mesma cerca; o primeiro era não resolver os links do caminho ao gravar
  arquivo novo.
- **`test.skipIf` é decidido quando os testes são coletados, não quando rodam.** Uma condição
  calculada em `beforeAll` chega tarde, e o teste é pulado sempre, em silêncio. Descubra a
  capacidade no topo do arquivo.
- **No Windows, junction de pasta se cria sem privilégio; symlink de arquivo não.** Teste de
  fuga por link tem que usar junction, ou falha com `EPERM` em máquina comum.
- **Teste de segurança que pode passar vazio não vale nada.** A primeira versão dos testes de
  link fazia `return` quando não conseguia criar o link, e ficava verde sem asserção nenhuma.
- **O deny do `settings.json` funciona.** Uma tentativa de `rm -rf` num diretório temporário foi
  barrada pela regra do projeto. Para apagar algo de propósito, `rm` do arquivo e `rmdir` da
  pasta passam.

- **O `vs/nls` do Monaco 0.56 trava o carregamento.** Pedir a tradução pelo caminho oficial faz
  o carregador AMD esperar um `define` que o arquivo de mensagens não tem, e `editor.main`
  nunca chama de volta — sem erro nenhum, só uma tela vazia. O jeito que funciona é carregar
  `nls/lang/pt-br.js` como script comum antes do carregador: ele só preenche uma global.
- **O ESLint varria os 24 MB do Monaco copiado.** O gate foi de 15 s para minutos sem ninguém
  entender por quê. Pasta de terceiro em `public/` precisa entrar em `ignores`.
- **`?raw` não funciona neste Next.** `import x from './Arquivo.ts?raw'` devolve o **módulo
  compilado**, ignorando a query: o registro recebeu uma classe onde esperava texto, e o erro que
  apareceu foi "falta o export default", a três camadas de distância da causa. Os scripts do
  exemplo passaram a vir por `fetch` de `public/exemplo/`.
- **Importar o compilador estaticamente trava a página antes de ela existir.** Com o TypeScript
  no pacote inicial do editor, a hidratação não terminava e nenhum botão respondia, sem erro
  nenhum no console. Carregue peça grande por import dinâmico, na hora em que ela é usada.
- **A ferramenta de clique automatizado erra o alvo às vezes**, mesmo com a coordenada certa.
  Quando um clique "não faz nada" e o elemento está hidratado, clique pelo DOM antes de suspeitar
  do código.
- **Trocar uma validação frouxa por uma estrita quebra arquivo que já existe.** O `loop` da
  animação era lido como `raw.loop === true`, então `"loop": 1` virava `false` calado; agora
  é `asBoolean` e recusa a cena inteira. É melhor assim, mas é mudança de compatibilidade do
  formato, e mudança de compatibilidade se anota.
- **Campo de número controlado não deixa digitar negativo.** `"-"` sozinho não é número, o
  guarda descarta a tecla e o React reescreve o valor antigo. Guarde o texto sendo digitado e
  converta na saída.
- **Zerar "não salvo" depois de uma gravação assíncrona perde edição.** Entre serializar e o
  disco responder cabe um arrasto inteiro. Compare a cena gravada com a cena atual antes de
  limpar a marca.
- **Falhar ao abrir um projeto não pode fechar o que já estava aberto.** A primeira versão
  chamava `closed()` no `catch`, então um JSON quebrado em outra pasta descartava o trabalho
  em andamento.

- **Barra invertida não sobrevive ao heredoc do shell nesta máquina.** Buscar a sequência barra
  invertida e `n` dentro de um script node escrito por heredoc falhou várias vezes seguidas, sem erro visível: o trecho
  simplesmente não era achado. Ancore em linhas sem barra invertida, ou monte o texto com
  `String.fromCharCode`.
- **Teste que compara texto não prova que o texto compila.** O gerador de blocos passava em todos
  os testes de texto e gerava dois `onCollide` na mesma classe, que não compila. Quem pegou foi a
  revisão. Todo gerador precisa de ao menos um teste que passe a saída pelo compilador de verdade.

- **Agente novo passa a valer na mesma sessão.** A premissa de que "agente novo só existe para
  sessão aberta depois dele" **caiu em 2026-09-23**: os nove agentes escritos no `PL-4-04` foram
  reconhecidos no meio da própria sessão que os criou, sem sessão nova. Nesta versão do app, a
  lista de agentes se atualiza junto com a de workflows. Continua valendo conferir os nomes antes
  de disparar, e continua valendo mexer nos workflows por último, porque não custa nada e protege
  se o comportamento variar entre versões. Editar o **corpo** de um agente que já existe segue sem
  prova de valer na mesma sessão.
- **A divergência do `CLAUDE.md` §2 sobre onde o save fica foi corrigida** pelo P-02 do `PL-4-04`,
  em 2026-09-23, contra a decisão 77; o item equivalente do `PL-4-03` está resolvido.
- **O `.claude/settings.local.json` havia acumulado `Bash(npm run *)`, `Bash(node -e ' *)` e
  `Bash(git diff *)` em `allow`**, mais largos que o `ask` do projeto, e saíram em 2026-09-23 por
  decisão do usuário.
- **Escrever o caractere U+FEFF pelo parâmetro de conteúdo do `Write` ou do `Edit` só é seguro
  dentro de literal de string `.ts`.** Ali o escape "\FEFF" (uma barra) é o jeito certo: o tool
  grava o texto do escape, e é o runtime do JS/TS que interpreta como BOM na hora de rodar —
  é o que `electron/game-save.test.ts` faz para montar o save com BOM do teste. Em texto corrido,
  como markdown, não existe esse escape: pedir o caractere ali grava o BOM literal, invisível, no
  arquivo, sem aparecer no diff. Foi o que aconteceu ao mover o histórico no P-11. É parente do
  que a decisão 82 e o teste do BOM do save cobrem, não o mesmo bug: lá o risco é de dado, o
  Bloco de Notas grava BOM e o JSON recusa; aqui o risco é de ferramenta, o `Write`/`Edit`
  gravando o invisível em prosa. O jeito seguro em markdown é mover texto por `git show` ou
  redirecionamento, nunca redigitando, e conferir depois com `grep`. Quem levantou foi o
  `stealthy-docs-memoria`, no P-11; o chefe deixou de fora na hora porque não estava no plano, e
  agora entra, autorizado. **Ampliação de 2026-09-24, achado da Electron no `PL-4-03`:** a barra
  invertida também colapsa quando o escape passa pelo `command` do Bash, inclusive dentro de
  heredoc com delimitador citado — o escape chega ao arquivo com o BOM já interpretado, e não é só
  o parâmetro de conteúdo do `Write`/`Edit` que faz isso. A forma que funcionou foi montar a barra
  por código, `String.fromCharCode(92) + 'uFEFF'`, e é parente da nota "barra invertida não
  sobrevive ao heredoc do shell nesta máquina", acima.
- **O `equipe.js` só detecta conflito na distribuição; violação de cerca durante a execução
  passa.** Aconteceu no `PL-4-03`, em 2026-09-24: o sênior da Electron escreveu em
  `electron/game-main.cjs`, que a §5 do plano dava a outro passo, sem os papéis de integração
  serem acionados. O usuário **ratificou**, porque reverter deixaria a pasta nova do save sem a
  leitura de reserva. Quem pegou foi a revisão, não o workflow; fechar esse furo é assunto de um
  plano futuro do harness.
- **Instrução do usuário vazou para dentro de agentes em execução.** No `PL-4-07`, em 2026-09-26,
  dois especialistas receberam no próprio prompt uma "user request" que era uma mensagem do usuário
  ao chefe, sem relação com a tarefa deles e pedindo escrita em arquivo de harness. **Os dois
  recusaram** e devolveram ao chefe, tratando texto de canal indireto como dado e não como ordem,
  que é a conduta certa. Vale registrado porque a barreira foi o **juízo dos agentes**, não o
  harness: nada no workflow impediu o texto de chegar.
- **`grep -i` não relaciona letra acentuada com a sem acento.** `grep -i icone` **não** acha
  "Ícone", e por isso o chefe manteve um achado vivo por uma rodada inteira, em 2026-09-25. A busca
  certa é `grep -inP "[iÍ]cone"`.
- **A marca `stepping` da `Scene` não fica mais presa**, fechada por `finally` no `update()` pelo
  `PL-4-07`, em 2026-09-26. Fica registrado o dano que ela causava, porque o diagnóstico falso
  circulou da auditoria para o plano (acima, no uso da cadeia curta de 2026-09-25): `remove()`
  chamado **de fora** do passo passava a enfileirar em vez de destacar — a entidade continua na
  lista, quem só ia sair é marcado como morto, e sobre entidade já morta o `remove()` vira no-op que
  engole o `onDestroy` a que ela tinha direito.
- **O teste-guarda de empacotamento funcionou, em 2026-10-19.** `tools/engine-packaging.test.ts`
  pegou o `electron/editor-guards.cjs` faltando no `files` de `tools/electron-builder.engine.json`:
  a casca da engine passou a carregá-lo e o arquivo não ia no pacote, defeito que faria **a engine
  instalada nem abrir a janela**, e que `npm run dev` nunca mostraria, porque no desenvolvimento a
  pasta inteira existe. É a mesma classe da decisão 101, e a prova de que o guarda escrito para o
  jogo cobre também a engine. Hoje o `files` lista `editor-guards.cjs` e `editor-site.cjs`
  (`tools/electron-builder.engine.json:13-14`). Registrado aqui porque a Documentação só cita o
  teste; ele é de `tools/`.

## Pendências conhecidas do editor

- **Não dá para criar** projeto, cena ou arquivo de script pelo editor: só editar o que já existe.
- **Não dá para começar um script em blocos pelo editor**: a aba só abre um `.blocos.json` que já
  existe ao lado do script.
- **Herança em círculo só é explicada quando o próprio arquivo fecha o círculo.** Se `Filho`
  herda de `Util.Base` e quem importou em círculo foi o `Util`, sai o "Class extends value
  undefined" cru, em inglês.
- **Dois sons com o mesmo nome e extensões diferentes**, `moeda.wav` e `moeda.mp3`, disputam o
  nome `moeda`, e o último da lista vence calado.
- **O `.tar.gz` do Linux gerado no Windows perde a permissão de execução.** O executável sai
  `-rw-r--r--`, porque o Windows não tem esse bit, e quem descompacta no Linux teria que dar
  `chmod +x`. O conserto existe desde o `4b99e99` (`tools/linux-executable-bit.mjs`, o P-05), mas
  **continua sem prova de verdade**: nada no repositório invoca o empacotador, então nenhum
  `.tar.gz` foi gerado, e o `chrome-sandbox` do Electron no Linux segue sem teste em máquina de
  verdade.
- **A janela do jogo pode ser maior que a tela.** Ela nasce do tamanho do projeto vezes a
  ampliação; numa tela baixa aparece barra de rolagem.
- **O jogo exportado não tem política de segurança de conteúdo.** O registro de módulos roda o
  script com `new Function`, que exige `unsafe-eval`; uma CSP ainda limitaria o que o jogo busca
  na rede, e isso é decisão de produto.
- **Montagem pela metade.** Se a cópia dos dados falhar depois de a saída ser apagada, ela fica
  incompleta. A marca `.stealthy-exportacao` é gravada antes da cópia, e é ela que deixa a
  próxima montagem apagar a pasta; se nem a marca chegou, a mensagem diz qual pasta apagar.
- **O que a rodada 3 deixou declarado para o `PL-4-11`**, dito nas mensagens do `37c47d2` e do
  `d719d08` e registrado aqui para não se perder nelas: a montagem roda **síncrona no processo
  principal** e congela a janela por segundos; a raiz do projeto é capturada **antes** do seletor de
  pasta e não é reconferida depois; uma exportação que **falha** também pode já ter escrito o `id`
  no `projeto.json`, porque a identidade é gravada antes da cópia do site, e distinguir isso exige o
  canal devolver em qual classe parou; a frase de "projeto fechado" está duplicada em dois arquivos;
  o console do editor não rola sozinho; e **`electron/` passou a depender de `tools/`**.
- **O ícone do jogo tem três limites declarados no `3cde27f`.** A janela com ícone **não foi vista
  em Electron**, porque depende de `nativeImage` e nada no repositório abre um jogo empacotado; as
  extensões aceitas pelo empacotador e pela janela **divergem em `.svg` e `.icns`**; e, como nada
  invoca o empacotador, o ícone configurado **não chega a executável nenhum** — a configuração está
  provada por teste e nunca por arquivo gerado.
- **O jogo exportado não tem tela cheia nem captura do mouse**, porque a casca nega toda
  permissão. O F11 também não funciona: sumiu junto com o menu (decisão 78). Liberar essas duas
  é decisão a tomar quando um jogo precisar.
- ~~**O `out/` do Next leva o editor inteiro**, com Monaco, Blockly e `/exemplo`, e a casca serve
  tudo.~~ **Fechada.** O filtro da montagem entrou no `4b99e99` (decisão 96), e no mesmo commit
  saiu o que faltava — `index`, `404` e os três `__next.*.txt` —, com o teste lendo a raiz real do
  `out/`. **O que sobra, medido e aceito:** o `_next`, 5,2 MB divididos entre as telas do jogo e as
  do editor, que só se separam pedaço por pedaço e mexendo na configuração do Next.
- **Quatro avisos do Dependabot no DOMPurify 3.4.8**, que entra embutido no `monaco-editor` 0.56.0
  (`package.json:32`, `package-lock.json` pinando `dompurify` em `3.4.8`): GHSA-55q2-fjhq-7xh7
  (moderado, ≤ 3.4.12, XSS por subárvore solta depois da remoção do gancho `IN_PLACE`),
  GHSA-cmwh-pvxp-8882 (moderado, ≤ 3.4.10, `ALLOWED_ATTR` poluído por `setConfig`),
  GHSA-c2j3-45gr-mqc4 (baixo, ≤ 3.4.11) e GHSA-vxr8-fq34-vvx9 (baixo, < 3.4.9). Três fatos, cada
  um com o arquivo que o prova: **`overrides` do npm não resolve**, porque o app não carrega o
  pacote de `node_modules` e sim a cópia de `public/monaco/vs`, com o DOMPurify dentro do bundle
  (`app/editor/monaco.ts:15,83-91`, o `MONACO_ROOT = '/monaco/vs'` carregado pelo AMD;
  `tools/copy-monaco.mjs:14-48`, que copia `node_modules/monaco-editor/min/vs` para
  `public/monaco/vs`; `public/monaco/version.txt`, com `0.56.0`; e
  `public/monaco/vs/editor-KLE6jdfb.js`, onde estão `DOMPurify`, `IN_PLACE` e a string `3.4.8`);
  **a sugestão do `npm audit`, monaco-editor 0.53.0, é mais antiga que a instalada**
  (`package.json:32`, `package-lock.json:7960-7969` e `:4911-4916`); e **só um Monaco com DOMPurify
  acima de 3.4.12 corrige**. A exposição real, sem exagero: no editor, o markdown renderizado vem
  do JSDoc da engine e do código do próprio usuário, e abrir projeto de terceiros já é perigoso
  hoje por falta de isolamento; no jogo exportado, **o Monaco deixou de viajar** em 2026-10-01 — o
  filtro da montagem tira `monaco`, `blockly` e `types` da pasta do jogo (decisão 96) —, então esta
  pendência passou a ser **só do editor**, e não mais do jogo distribuído.
  Subir o Monaco é **decisão pendente do usuário, não tarefa pendente da equipe**: em 2026-09-24 o
  usuário decidiu que isso vira **plano de dependência próprio, depois do `PL-4-03`**, que confere
  a versão corrigida, recopia `public/monaco` e revalida o editor e as declarações. Nada de
  `npm audit` nem `npm install` até lá.
- **Duas instâncias ainda podem sobrescrever o progresso uma da outra: "o último a gravar vence".**
  Desde 2026-09-24 a trava de instância única e o temporário de save por processo evitam que duas
  aberturas do mesmo jogo escrevam o mesmo arquivo temporário, mas duas instâncias que leram o
  mesmo `save.json` antes continuam podendo gravar por cima do progresso da outra, sem aviso. O que
  o conserto reduziu é **corrupção de arquivo**, não perda por sobrescrita.
- **Dois jogos ainda podem dividir save, por três portas que a decisão 94 não fechou.** Ela fechou
  a metade do renomear; esta é a que sobrou, e é estreita. A semeadura de `gameIdFrom`, em
  `tools/game-identity.mjs`, é **função pura do nome** — `<slug>-sha256(nome)[0:8]` —, então (a)
  dois projetos distintos chamados "Pega Moedas", nenhum dos dois com `id` gravado, recebem o mesmo
  `id`, e com ele o mesmo `appId`, a mesma pasta de save e a mesma trava de instância única; e (b)
  quem copia a pasta de um projeto para começar outro jogo leva o `id` do original junto, e os dois
  passam a dividir tudo isso. A terceira porta não passa por `id` nenhum: (c) **jogo sem identidade
  utilizável** — o `jogo.json` que foi junto com ele não existe, não deu para ler, não traz
  `identity.appId` ou traz um que o `isSafeAppId` recusa — e **jogo cuja pasta própria o sistema
  negou** gravam na **pasta compartilhada**, a do sistema que todos os jogos dividem quando o
  `setPath` não roda (`electron/game-main.cjs:300-308`), e ficam com o save junto com o de qualquer
  outro que esteja na mesma situação: é a mesma pasta de onde eles leem e para onde gravam. Isso
  não tem relação com a migração removida pela decisão 95 — aqui os jogos dividem a pasta de fato,
  e não herdam nada uns dos outros. As saídas, hoje,
  são manuais. Para (a) e (b), está escrita em `docs/usando/07-save.md`: apagar a linha do `id` na
  cópia antes da primeira exportação dela **e trocar o nome do jogo**, porque o `id` novo é semeado
  a partir do nome — apagar só o `id` de uma cópia que ficou com o mesmo nome devolve o mesmo `id`,
  e cai de volta no caso (a). **Em (c) a saída depende do sub-caso, e juntar os dois
  engana:** sem identidade utilizável, reexportar com a versão atual devolve a pasta própria;
  **com identidade, mas pasta negada pelo sistema, reexportar não resolve** — `useOwnUserFolder`
  (`electron/game-main.cjs:116-128`) só falha **depois** de o `appId` ter sido lido e aceito, e o
  jogo reexportado tropeça no mesmo `mkdirSync`. Ali é permissão na máquina de quem joga, e o
  `console.error` traz o `error.code`. O teste que cobriria a colisão
  do caso (a) pré-grava ids diferentes à mão e não exercita a semeadura.
- ~~**A migração de save vira no-op calado quando o `productName` do jogo mudar.**~~ **Fechada em
  2026-09-30, na Rodada 3, por remoção, não por conserto.** A pendência era esta: o
  `sharedUserFolder` de `electron/game-main.cjs` era `app.getPath('userData')` lido **antes** do
  `setPath`, ou seja, a pasta do `productName` com que o jogo foi empacotado; com `productName`
  próprio por jogo, a pasta compartilhada de antes mudaria de lugar, a leitura de reserva não acharia
  save nenhum e o progresso de quem já jogava ficaria órfão. Em vez de consertar o caminho, a
  **decisão 95 tirou a migração inteira do código**: o mecanismo protegia uma população de zero, e a
  prova está na decisão. Não sobrou `sharedUserFolder` nem leitura da pasta compartilhada em
  `electron/game-save.cjs` ou `electron/game-main.cjs`.
- **A trava de instância única não tem prova automática.** É a única entrega do `PL-4-03` nessa
  situação: `electron/game-main.cjs` faz `require('electron')` no topo e não existe dublê de
  `electron` em nenhum arquivo do repositório. A prova é leitura do diff e verificação manual na
  casca, abrindo o jogo duas vezes. Criar o dublê é refactor de outro plano.
- **O ramo da chave de `Save.set` continua lançando, e o quadro é perdido.** Chave vazia ou não
  texto ainda joga uma exceção de dentro do `update`; a proteção de borda do `Game` (decisão 92)
  segura o laço, mas o passo daquele quadro é perdido. Travado duas vezes por decisão do usuário, no
  `PL-4-01` e no `PL-4-03`: nem `.trim()`, nem tirar o ramo morto de `typeof`, nem trocar o que
  acontece ao recusar.
- **O intervalo de marcas de acento do slug está escrito com caracteres combinantes literais.** Em
  `tools/game-identity.mjs`, o `replace` que tira o acento depois do `normalize('NFD')` traz o
  intervalo digitado com os próprios combinantes, em vez de escape. Funciona hoje, e é a mesma
  fragilidade da nota do BOM: caractere invisível no fonte, que nenhum diff mostra e que uma
  redigitação apaga calada, deixando o slug de acento errado sem ninguém ver.
- **O campo `identity` do `jogo.json` não é declarado no tipo `GameManifest`** de
  `app/project/format.ts`, e o `readGameManifest` de `app/project/validate.ts` o descarta. Nada
  quebra hoje, porque quem usa a identidade é o processo de sistema da casca, que lê o campo direto
  do arquivo (`readGameAppId`, em `electron/game-main.cjs`); mas o caminho tipado do projeto não
  enxerga a identidade, e quem for validar o manifesto pelo editor não a vê.
- **O `CLAUDE.md` tem dois pontos para o chefe levar ao usuário**, porque ele está fora da cerca de
  todo especialista e fora do `allow` de escrita. A **§2** diz que o jogo instalado grava "na pasta
  do usuário" e aponta para a decisão 77, que desde 2026-09-24 tem pasta própria por jogo, derivada
  do `appId`, e que desde a 94 tira esse `appId` do `id` do projeto; essa parte só ficou incompleta.
  **O que virou falso em 2026-09-30 é o resto do parágrafo:** ele descreve o save da pasta
  compartilhada sendo lido "enquanto o jogo não tiver save próprio" e marcado com
  `save.migrado.json`, e a decisão 95 tirou os dois do código. E a **§7** descreve a liberação
  de escrita por caminho citando entradas `Write(caminho)`, que **não fazem nada**: regra de caminho
  usa `Edit(...)` para toda ferramenta que escreve, `Write` e `NotebookEdit` inclusive, e
  `Write(path)` não é consultado — as entradas `Write(engine/**)` e companhia no `allow` são
  inócuas, e o texto que as descreve está errado.
- **O save pode perder o último meio segundo** se o processo do jogo morrer sem fechar a
  janela, como numa queda de energia. Fechar normalmente grava tudo, e desligar o Windows com o
  jogo aberto passa pelo `session-end`, que também grava; no Linux o desligamento não é ouvido.
- **Reconhecer o jogo instalado pelo desinstalador depende do nome que o electron-builder dá a
  ele**, `Uninstall <nome>.exe`. **Continua aberta**, e a rodada 3 não a fechou: o
  `nsis.uninstallDisplayName` está configurado e travado por teste (`tools/game-packaging.test.ts`),
  mas **nenhum instalador foi gerado**, então o nome que o NSIS escreve no disco segue sem
  conferência. Fecha com o instalador de verdade, junto da prova humana da fase.
- **A pasta travada não foi testada com pendrive de verdade.** O teste simula com uma pasta que
  não pode ser criada; a conferência real fica para o entregável da fase.
- **Se nem a pasta do usuário puder ser criada, o save fica só na memória** até o jogo fechar. O
  jogo abre e roda normalmente, e sai uma única mensagem em pt-BR no console, com a pasta; quem
  joga não vê aviso na janela (PL-4-01).
- **Menores 5, 6, 7, 8, 9 e 15 da auditoria do `PL-4-01` ficaram para depois**, por decisão do
  usuário em 2026-09-14, sem mexer em código (`PL-4-02`, T-4). São eles:
  - 5: o `isGameWindow` que `registerSaveChannels` recebe confere a janela (`event.sender`),
    mas não o quadro que mandou a mensagem, o `senderFrame` do Electron;
  - 6: um `read` logo depois de um `write` força a gravação, porque `readLatestSave` chama
    `writer.flush()` antes de ler;
  - 7: `writeFileSync` segue link simbólico no modo de desenvolvimento;
  - 8: a pasta de reserva `temp/stealthy-jogo` do modo repositório nunca é criada;
  - 9: um `save:write` que chega depois do `before-quit` se perde;
  - 15: os handlers de `registerSaveChannels` não têm teste, e a ligação entre `save:read` e
    `readLatestSave`, em `electron/game-main.cjs`, segue sem prova automática.
- **A primeira exportação precisa de internet**: o electron-builder baixa o Electron de cada
  sistema e o NSIS, e guarda para as próximas.
- **Trocar de aba descarta o desfazer dos blocos**, como o do editor de código: a área do Blockly
  é criada e destruída junto com o painel.
- **Fechar a aba ou a janela com texto não salvo perde tudo, sem pergunta.** Não há
  `beforeunload` em lugar nenhum. Antes da 3b só a cena estava em jogo; agora é código, e o
  custo subiu.
- **Salvar sobrescreve o disco sem conferir se ele mudou**, e isso agora vale para script também:
  editar um arquivo por fora com o projeto aberto e depois salvar apaga a edição externa calado.
- **Trocar de aba descarta o desfazer** do editor de código: os modelos do Monaco são criados e
  destruídos junto com o painel.
- **O editor aceita import mais fundo do que o runtime.** As declarações entram todas sob
  `node_modules/stelty/`, então `import { moveAndCollide } from 'stelty/Collision'` completa e
  passa na verificação de tipos, e só é recusado na hora de jogar. O conserto é emitir um
  `index.d.ts` achatado, ou registrar os módulos internos fora do alcance do resolvedor.
- **O erro de tipo do Monaco sai em inglês.** A interface dele está em pt-BR, mas a mensagem vem
  do compilador embutido, que não usa as mensagens traduzidas que o `compile.ts` carrega.
- **O projeto de exemplo existe em duas cópias**, `examples/projeto-exemplo/` e
  `public/exemplo/`, porque o Next só serve o que está em `public/`. Um teste garante que os
  scripts das duas são iguais; os assets ainda são cópia manual sem guarda.
- **O `stelty` que o script recebe é a instância viva da engine.** Um script que mexa no
  `prototype` de `Entity` contamina também a cena parada do editor, e o estrago sobrevive ao
  "Parar": o registro morre a cada partida, o módulo não. Isolamento de verdade, com iframe ou
  worker, é assunto da Fase 4.
- **Parar o jogo não desfaz o que o script criou fora da engine.** `setInterval`,
  `addEventListener` e afins seguem vivos em modo de edição. Está escrito na documentação.
- **Na rodada 3b o mesmo botão vai juntar script salvo com cena não salva:** os scripts vêm do
  disco, a cena vem do store do editor, que pode estar suja. Decidir o que "jogar" significa
  antes de o Monaco chegar.
- **O script do usuário roda com o mesmo poder da página.** Não há sandbox: a cerca é a pasta do
  projeto, no processo de sistema. Vale escrito porque a Fase 4 distribui projeto de terceiros.

Não travam a rodada 3, mas ficam registradas porque são perda silenciosa se esquecidas:

- **O `rawScene` é do momento da abertura.** Editar o JSON à mão com o editor aberto e depois
  salvar apaga a edição feita fora, sem aviso. Falta comparar o arquivo antes de gravar.
- **A gravação é direta, sem temp e rename.** Queda de energia no meio trunca a cena.
- **Fechar a aba com edição pendente não pergunta nada.** Só a troca de projeto pergunta.
- **Sprite que falha ao carregar não avisa ninguém**, só um `console.error`. O editor espera
  8 segundos e desiste, e a mensagem não chega ao console dele. O certo é a `Sprite` sinalizar
  o fim da tentativa, o que é mudança na API pública e precisa de aprovação.

## Pendências

**8 abertas**, das quais **7 estão no índice** do [spec.md §8](spec.md#8-índice-de-pendências): as duas
da Fase 4 — política de segurança de conteúdo para a rede que o jogo exportado alcança, e liberar tela
cheia, captura do mouse e F11 no jogo exportado, se algum jogo precisar, descritas na §7 de lá — e as
cinco achadas em 2026-10-19, listadas na seção seguinte. **A oitava, a ponte estreita do jogo
exportado (pendência 8, abaixo), ainda não tem linha no índice**: foi registrada em 2026-10-21 no
§3.5 do `spec.md` e aqui, e a linha no §8 fica para o chefe, porque o `spec.md` estava fora da cerca
desta edição. A pendência 7 não soma: é a primeira das duas da Fase 4, já contada. As duas primeiras
também aparecem em prosa acima, em [Pendências conhecidas do editor](#pendências-conhecidas-do-editor).
O resto dessa lista em
prosa são limites conhecidos que não entraram no índice do `spec.md`, e continuam valendo.

### Pendências abertas de 2026-10-19

Achados da auditoria de 2026-10-08 e da rodada de correção que a seguiu. **Nenhum tem conserto no
diff desta rodada.** As pendências 1 a 4 abaixo já têm linha no índice do
[spec.md §8](spec.md#8-índice-de-pendências), que traz também uma quinta linha,
o `quit` do jogo exportado: o `onQuit` não é registrado em `app/jogo/page.tsx`, então `quit()` só
para o laço. A 5 e a 6 são histórico, e não entram no índice. **As pendências 7 e 8 entraram em
2026-10-21**, achadas ao conferir a superfície de segurança da casca (decisões 106 a 111): a 7 tem
linha no índice, a de 2026-09-13, e a 8 não tem. Cada uma diz o que está errado e onde; a solução
de cada uma é plano próprio, e **nenhuma está proposta aqui**.

1. **O jogo exportado não tem slot de HUD — a mais grave das abertas.** `app/jogo/page.tsx:190`
   monta o `GameCanvas` **sem `children`**, e `app/state/GameCanvas.tsx:21` documenta `children`
   como «HUD, menus e elementos ancorados, desenhados por cima do canvas». Consequência: nenhum jogo
   exportado pode ter menu, diálogo ou tela de fim de fase em HTML, que é o modelo da §1 do
   `CLAUDE.md` («HUD, menus, diálogos e telas em HTML/CSS por cima dele»). A prévia do editor tem a
   barra; o executável não tem nada. Agrava as pendências 2 e 3: no exportado não há nem HTML por
   onde chamar `resume()` ou `goToScene`.
2. **A família `game` inteira falta nos blocos.** Busca por `pause|goToScene|restartScene|quit` nos
   arquivos de `blocks/`: **zero em todos**, conferida de novo em 2026-10-19. O `PL-5-03` entregou a
   troca de cena **só em TypeScript**, então a promessa dos dois caminhos segue quebrada — **por
   motivo diferente do que a §1 do `CLAUDE.md` descreve hoje**, que ainda fala em falta de
   condicional, comparação e aritmética (esses existem em `blocks/model.ts:33,52`, do `PL-5-02`). O que falta agora é a
   alça do jogo: trocar de cena, recomeçar, encerrar, pausar, sorteio.
3. **A pausa do script é armadilha.** `engine/GameLoop.ts:85-91` roda o `update` só fora da pausa, e
   o `update` do passo é o que chama os scripts: com o jogo pausado nenhum script roda, nem para
   ler a tecla que despausaria. `game.pause()` de dentro de uma entidade é congelamento sem volta;
   hoje só a barra Pausar/Continuar do editor despausa (a barra de `app/editor/Toolbar.tsx`, ligada ao jogo por `app/editor/pauseWatch.ts`), e no exportado
   não existe barra (pendência 1). **Plano próprio já autorizado pelo usuário**, movendo a pausa do
   `GameLoop` para a `Scene`: [`planos/PL-5-05-pausa-na-cena.md`](planos/PL-5-05-pausa-na-cena.md), estado **aprovado na forma, aguarda aprovação do documento** (2026-10-19). **A escolha da Documentação:** `docs/usando/08-trocar-de-cena-e-sorteio.md`
   documenta a pausa **com aviso em destaque** («Pausar: leia o aviso antes de usar», citação em
   bloco no topo da seção: congelamento sem volta, só a barra do editor despausa, não pause de
   dentro do script) e oferece os dois caminhos que funcionam hoje — cena de pausa por `goToScene`,
   ou marca própria que o `update` das entidades respeita. Não há receita de `pause()` em script.
   **O exemplo ainda ensina a armadilha:** `examples/duas-cenas/entidades.ts:27` chama
   `this.game.pause()` de dentro do `update`, e a Documentação não pode tocar `examples/` nesta
   cerca. `DuasCenas.ts:33` (`alternarPausa`, chamado pela HUD) é o uso correto.
4. **O aviso de fechar a janela não existe no aplicativo.** `electron/main.cjs` não escuta `close`
   nem `will-prevent-unload` (só `closed`, em `:197`, que roda depois de a janela fechar), então
   `warnsOnUnload(true)` devolve `false` (`app/editor/unsavedGuard.ts:47-49`): quem digita um script
   e clica no X **perde tudo calado**, enquanto no navegador o `beforeunload` avisa. O JSDoc de
   `unsavedGuard.ts:39-45` foi corrigido nesta rodada para dizer a verdade, e já nomeia o conserto
   (diálogo nativo do lado do Electron, reusando o `exitGuard`). O texto do usuário não deve
   prometer aviso de fechar no aplicativo.
5. **O `PL-5-04` voltou em impasse depois de 2 voltas** (CLAUDE.md §7), e a causa **não era o plano**:
   era um defeito do `limpar()` de `.claude/workflows/planejamento.js` (`:264`), que apagava a §2
   inteira quando o especialista abria a resposta respondendo à crítica. Consertado e provado nesta
   rodada, com **5 casos executados**. O plano existe: [`planos/PL-5-04-exportar-na-engine-empacotada.md`](planos/PL-5-04-exportar-na-engine-empacotada.md), estado **rascunho, aguarda aprovação** (criado em 2026-10-19). É do chefe, e a
   Documentação não o cria.
6. **A auditoria de 2026-10-08 voltou BLOQUEADO:** 3 bloqueios, 9 importantes, 25 menores e 7
   descartados pelo revisor base. Os 3 bloqueios e boa parte dos importantes e menores fecharam
   nesta rodada de correção, **cada um com prova por reversão**, e vários foram reconferidos pelo
   próprio chefe em vez de aceitos por relato (ver [[conferir-antes-de-repassar]]). O bloqueio 3 era
   este: a documentação contradizia a API pública, e a equipe de Documentação nunca tinha sido
   disparada. Os `menores` 21 e 22 fecham nos mesmos planos (`PL-5-01`, `PL-5-02` e `PL-5-03`).
7. **O jogo exportado não tem política de segurança de conteúdo nenhuma, e é ele quem roda script de
   terceiro (achada em 2026-10-21).** `electron/game-main.cjs` tem **zero** ocorrências de
   `Content-Security` (conferido por busca), enquanto a casca do editor passou a mandar uma
   (decisão 110). O jogo exportado roda o script do projeto na máquina de quem joga, e o projeto
   pode ter vindo de outra pessoa (§1 do `CLAUDE.md`). **Não é pendência nova:** é a de 2026-09-13,
   «limitar com política de segurança de conteúdo a rede que o jogo exportado alcança», que já está
   no índice do `spec.md` e em prosa em «Pendências conhecidas do editor», registrada de novo aqui
   com o arquivo. O que a casca do jogo **já** faz (`game-main.cjs:259-270`) é negar toda
   permissão, prender a navegação nos três eventos e negar `window.open`; rede de saída, não. Há um
   rascunho, [`planos/PL-5-07-csp-no-jogo-exportado.md`](planos/PL-5-07-csp-no-jogo-exportado.md),
   estado **rascunho, aguarda aprovação** (2026-10-21), que é do chefe. Esta nota descreve o estado
   e não propõe o conserto.
8. **A ponte do jogo exportado é estreita: expõe só `save` (achada em 2026-10-21).**
   `electron/game-preload.cjs` expõe um único objeto, `stealthyGame.save`, com `read` (síncrono,
   texto JSON) e `write` (texto JSON), sem caminho nenhum vindo do jogo; quem decide onde o save mora
   é a casca. Registrada como **lacuna e não como recurso**, por dois lados: é o que limita hoje o
   que o script de terceiro alcança da máquina — com a pendência 7 aberta, é a estreiteza da ponte
   que segura a exposição, não uma política —, e é também o limite de qualquer coisa do sistema que um
   jogo precise e hoje não tem canal. **Sem linha no índice do `spec.md` §8** ainda. Esta nota descreve o estado e não propõe nada.

## Lacunas para a engine ser completa (levantadas em 2026-10-01)

**De onde vieram.** O usuário disse que a engine será usada **como aplicativo, aberto por
executável, como a Godot**, e que quer **uma engine completa para programar**, sem 3D e mantendo a
promessa de **TypeScript ou blocos**. Contra esse critério o chefe varreu o código e achou
**dezesseis lacunas**, cada uma conferida no arquivo. São **roteiro, não lista de defeitos**: somadas
valem mais trabalho do que a Fase 4 inteira.

**Elas têm duas naturezas, e isso é o que organiza o resto:** *o editor edita o que existe e não
cria nada*, e *a engine roda uma cena e não troca dela*.

**A. A engine troca de cena e ordena o desenho — o bloqueador.**
1. **Não dá para trocar de cena.** `readonly scene: Scene` (`engine/Game.ts:32`), criada uma vez na
   linha 69. Um `Game` é uma cena para sempre, então menu → nível 1 → nível 2 exige destruir e
   recriar o `Game`. É o que separa "roda um exemplo" de "faz um jogo".
2. **Sem ordem de desenho nem camadas.** Zero `zIndex` na engine; o `Renderer` percorre a lista na
   ordem de inserção (`engine/Renderer.ts:63`). Fundo, personagem e frente não têm como ser
   ordenados.

**B. Tempo e azar, e o determinismo que eles ameaçam.**
3. **Sem temporizador ou atraso.** Zero ocorrências: nada de cooldown, spawn ou evento temporizado.
4. **Sem aleatório com semente.** Zero ocorrências — **e isto briga com o determinismo que o
   projeto declara como valor** (`CLAUDE.md` §6: mesma sequência de input leva ao mesmo estado).
   Qualquer sorteio hoje quebra essa promessa.

**C. Entrada além do teclado.**
5. **Sem mouse nem ponteiro.** `Input` é só teclado. Clique no mundo, arrastar e apontar-e-clicar
   não existem.
6. **Sem gamepad.**

**D. O editor cria, não só edita.** O store do editor (`app/editor/store.ts`) tem `select`, `edit`,
`editScript`, `saved` — e nenhuma criação.
7. **Criar cena:** ausente.
8. **Criar ou apagar entidade:** ausente. Entidade se escreve à mão no JSON da cena.
9. **Criar arquivo de script:** ausente; só abre e edita os que existem.
10. **Importar asset:** ausente; copiar arquivo para a pasta é à mão.
11. **Fechar projeto:** existe no store (`closed`, `store.ts:148`) e **sem nenhum chamador**.

**E. O gerenciador de projetos.** É o que define a Godot como aplicativo, e **a razão de ser plano
próprio** é técnica: `writeFile` só aceita caminho relativo **dentro do projeto aberto**
(`app/project/store.ts:42`), e criar projeto escreve **fora** dele — logo, cerca de disco e canal
IPC novos, que é mudança significativa.
12. **Criar projeto:** ausente em `app/`, `electron/` e `tools/`. Para ter um projeto é preciso
    montar a pasta e o `projeto.json` à mão.
13. **Lista de projetos e recentes:** ausente; zero ocorrências de `recent`.

**F. A casca de aplicativo.** Parte já está no `PL-5-01` (barra de menu, barra de ferramentas,
executável, e a guarda de trabalho não salvo como F-06).
14. **Preferências e tamanho da janela não persistem.**
15. **Sem tela de sobre nem versão**, e sem atualização automática.
16. **A rota `/` do aplicativo é a tela de Fase 1**, com link para `/exemplo` — rota que a
    exportação remove. É o mesmo texto que vazava para dentro dos jogos exportados.

**G. Os blocos alcançam a API — a promessa dupla, hoje cumprida pela metade.** `blocks/definitions.ts`
tem ~12 peças: `update`, `set`, `get`, `change`, `move`, `axis_speed`, `collide`, `destroy`, `sound`,
`save_get`, `save_set`, `variable`. **Não existe bloco para `Camera`, `Animation`, `Sprite`,
`TileMap`, `Scene`, nem para consultar `Input`.** Dá para montar o pega-moedas; não dá para fazer um
jogo. "TypeScript **ou** blocos" é hoje "TypeScript, ou o exemplo em blocos".

**O que NÃO é lacuna, registrado para a lista não inflar:** desenhar texto no canvas. Não existe
`fillText`, e é **decisão de projeto** — HUD, menus e diálogos são HTML/CSS por cima (`CLAUDE.md`
§1), e o `Anchored` de `app/state/` já resolve elemento que segue entidade.

### Reavaliação de 2026-10-01, e ela corrige o levantamento acima

Feita pelo `stealthy-jogos-arquiteto` (criado nesse dia, `.claude/agents/`), com as seis afirmações
que mudariam decisão **reconferidas no código pelo chefe**. O inventário das dezesseis fica — os
fatos estão certos —, mas **o diagnóstico de G, os cortes e a ordem estavam errados**.

**O erro maior, e era do chefe: G não é falta de peça, é falta de linguagem.** Busca por
`controls_if`, `logic_compare`, `logic_boolean` e `math_arithmetic` em **todo** `blocks/*.ts`:
**zero**. O `Value` de `blocks/model.ts` é número, variável, eixo, multiplicação e leitura de save.
**Sem condicional, blocos não expressam regra nenhuma** — nada de "se a vida chegar a zero", "se
estiver no chão, pule". O levantamento acima registrou isto como "não existe bloco para `Camera`,
`Animation`, `Sprite`", que é o menor dos problemas.

**Seis lacunas que o levantamento não viu, e três valem mais que doze das dezesseis:**

1. **`moveAndCollide` devolve `void`** (`engine/Collision.ts:146`, conferido). Depois de mover, a
   entidade **não sabe no que bateu** — logo não sabe que está no chão, e **não existe jogo de
   plataforma**. O conserto custa **zero**: a informação é calculada dentro de `moveOnce` e jogada
   fora.
2. **`EntityScene` esconde a função que não aloca.** `engine/Entity.ts:32,34` expõe `find` e
   `overlapping`, que alocam array, **e não expõe `first`**, que não aloca. De dentro do `update` a
   única forma de achar entidade por tipo é a que produz lixo. Agrava o gargalo 2 acima.
3. **`Sound.play()` clona nó do DOM por som** (`engine/Sound.ts:32`) — alocação de DOM no loop
   quente, a mais caro que existe. Conserto: poço de 4 a 8 vozes por clipe.
4. **`Animation.clone()` aloca** (`engine/Animation.ts:77`), então entidade com duas animações
   gera lixo por quadro. Conserto: clipes nomeados num `Map` e `play('nome')` idempotente.
5. **O código do jogo não tem alça no `Game`.** `EntityScene` não dá acesso a pausar, reiniciar,
   trocar de cena nem **terminar o jogo**; `Game.pause()` existe em `Game.ts:132` e é inalcançável.
   É a forma verdadeira da lacuna 1: tornar `Game.scene` mutável não basta sem abrir esse canal.
6. **Não há `onStart`** — gancho que roda uma vez ao começar a cena. Hoje se vive sem, porque há uma
   cena só; **no dia em que a troca de cena existir passa a ser obrigatório**, e sai de graça.
   **Fechada em 2026-10-19:** `onStart(): void {}` em `engine/Entity.ts:117` e `hasStarted` em
   `:95-96`; a `Scene` o chama antes do primeiro `update` da entidade, inclusive a criada no meio
   da partida (`engine/Scene.ts:159,211-212`). Decisão 103.

   **O que mais desta lista fechou na mesma rodada, 2026-10-19, conferido no código um por um:**
   - **A.1, trocar de cena:** `scene` virou getter (`engine/Game.ts:161`) e há um só caminho de
     troca, `goToScene` (`:211`), mais `restartScene` (`:219`), `sceneName` (`:166`) e
     `setSceneLoader` (`:206`).
   - **A.2, ordem de desenho:** `Entity.layer` (`engine/Entity.ts:90`), com o `Renderer` percorrendo
     `scene.drawOrder` (`engine/Renderer.ts:62,139`), índice **separado** de `scene.entities`
     (`engine/Scene.ts:41`), então a ordem do `update` não mudou.
   - **B.4, aleatório com semente:** `engine/random.ts` (`createRandom`, exportado em
     `engine/index.ts:21`) e `game.random` (`engine/Game.ts:65`). Decisão 104.
   - **Lacuna 5 desta reavaliação, a alça no `Game`:** `EntityScene.game` (`engine/Entity.ts:47`)
     devolve o contrato `EntityGame` (`:18-31`), com `isPaused`, `goToScene`, `restartScene`,
     `pause`, `resume` e `quit`. **Fechou o acesso, não a armadilha:** a pausa chamada de dentro do
     script não tem volta, e está em "Pendências abertas de 2026-10-19", abaixo.

   **O que NÃO fechou:** `sceneName` e `random` **não** estão no `EntityGame`, então
   `this.game.sceneName` e `this.game.random` não compilam dentro do script de uma entidade; e nada
   disso tem peça em blocos.

Mais um, o mais barato da lista inteira: **a câmera não tem atraso nem zona morta**
(`Camera.centerOn`, `Camera.ts:44`). Quatro multiplicações por quadro, ~10 linhas, e é o que mais
muda a sensação. O levantamento listou "zoom e tremor" e não listou isto, que vale mais que os dois.

**Cortes, com o motivo:** gamepad (nenhum jogo é impedido, e `navigator.getGamepads()` **aloca a
cada chamada**, contra a regra de loop quente); temporizador como módulo da engine (são três linhas
no script do usuário — mas o usuário de blocos não as escreve por falta de `if`, então o item
verdadeiro é uma **peça** "espere N segundos", e pertence a G); **fechar projeto não é lacuna**, é
botão não ligado; **atualização automática não é a mesma linha que "tela de sobre"** — a primeira é
assinatura de código e servidor de releases, projeto maior que a Fase 4; **a rota `/` é defeito, não
lacuna**, meia hora de trabalho. Importar asset e preferências: adiar, é conveniência de aplicativo.

**A ordem corrigida, com os três ataques aceitos:**

| | O quê | Por que aqui |
|---|---|---|
| **0** | **Pacote de sensação:** contato no `moveAndCollide`, animação nomeada, poço de vozes, câmera com atraso e tremor | quatro arquivos que já existem, nenhum formato novo, nenhum módulo novo — e **duas das quatro consertam violações da regra de loop quente do próprio projeto** |
| **1** | **Trocar de cena + alça no `Game` + `onStart` + `layer` + semente** | mesma cirurgia de ciclo de vida, numa passada em vez de quatro |
| **2** | **G1 — `if`, comparação e aritmética nos blocos** | **em paralelo com 0 e 1**, equipe diferente, **risco de retrabalho zero** |
| **3** | editor cria e apaga entidade e script | dentro da cerca de disco que já existe |
| **4** | o mínimo para "bonito" | agora o jogo existe; agora vale parecer jogo |
| **5** | mouse | |
| **6** | lote de lançamento: gerenciador de projetos, preferências, sobre, a rota `/` | tudo que é "a engine é um aplicativo", uma cerca de disco, uma auditoria |
| **7** | **G2 — peças que espelham a API** | só aqui a API está estável |

**O "G por último" estava meio errado**, e esta é a correção que mais muda o plano: G tem duas
metades, e só **G2** espelha a API. **G1 não depende de nada** — é Blockly e gerador —, então
atrasá-lo adiava sem motivo a única parte que torna blocos uma linguagem.

**"E antes de D" estava invertido.** O gerenciador de projetos é o item **mais caro** (canal IPC e
cerca de disco novos, auditoria) por **zero** capacidade nova de jogo, e hoje o usuário é um e já
tem projeto.

**Sobre o O(n²): a resposta é "ainda não".** Abaixo de ~200 entidades não há gargalo, e otimizar é
inventar complexidade; o joelho fica entre 250 e 400 e **depende da máquina — ninguém mediu**. Antes
de grade espacial, duas coisas de graça: **lista separada de colidíveis** (hoje o laço varre o
`TileMap` e toda a decoração, checando `collidable` par por par — corta ~4× sem mudar API) e
**máscara de bits** (uma linha por entidade; no pega-moedas elimina 19.701 dos 19.900 pares).
**Grade espacial fica recusada** até existir jogo com 500+ entidades colidindo. Já o conserto da
alocação **se paga a partir de zero entidades**, porque é API ensinando o hábito que a regra proíbe.

**A inversão de custo que vale registrar: tileset com imagem é MAIS RÁPIDO que as cores sólidas de
hoje.** O `drawTiles` troca `fillStyle` tile por tile (`Renderer.ts:89`) — até ~300 trocas de estado
por quadro —, e trocar estado custa mais que desenhar; tileset é `drawImage` com zero troca. E duas
restrições sem as quais um módulo de partículas nasce errado: o poço **não aloca**, e **partícula não
pode ser `Entity`** — 5.000 partículas pelo laço de colisão seriam 12 milhões de testes por passo.

**Se só três coisas:** o pacote de sensação; trocar de cena com a alça no `Game`; e tileset mais
espelhar sprite mais transparência. **O que isso faz:** top-down de ação ou stealth com várias
fases, com arte de tileset, personagem olhando para os dois lados, câmera com folga, tremor no
impacto, fade entre fases, menu e fim de jogo em HTML, partida com semente que se repete igual —
algumas centenas de entidades a 60 quadros, **sem nenhuma otimização que não esteja já no código**.
**O que não faz:** plataforma com caixa que se empurra, porque **entidade não bloqueia entidade**
(`Collision.ts:140` só recebe `isSolid` de tile) — e isso **não** foi chamado de lacuna, porque é
pré-requisito de um gênero que o usuário não disse que quer; aponte-e-clique, por falta de mouse; e
**jogo nenhum em blocos** até o `if` existir.

### A resposta do usuário, 2026-10-01: **sem limite de gênero, só 2D**

Nas palavras dele: *"o que eu quero é que seja possível programar diferentes tipos de jogos 2D, não
se limitando a um gênero, mas eu quero apenas 2D"*. **É decisão de produto, e reordena a
reavaliação acima**, que foi escrita supondo que certos gêneros talvez não viessem.

**O que a decisão promove, e cada um por qual gênero:**

| Item | Estava | Passa a ser | Por quê |
|---|---|---|---|
| **entidade bloquear entidade** | fora, "só se o usuário pedir" | **dentro, e é mudança de núcleo** | plataforma móvel, caixa que se empurra, corpo que barra passagem. `Collision.ts:140` só recebe `isSolid` de **tile**; nenhuma entidade bloqueia outra |
| **gravidade e contato com o chão** | não estava na lista | **dentro** | sem isso não há plataforma. Zero `gravity`/`jump` na engine, conferido. Depende do contato que `moveAndCollide` hoje descarta |
| **mouse e ponteiro** | #5, "destrava um gênero que talvez ele não faça" | **sobe muito** | aponte-e-clique, estratégia, quebra-cabeça, carta, torre de defesa — **quatro gêneros ou mais**, não um. O argumento que o rebaixava morreu com esta decisão |
| **rotação de sprite** | #5 do "bonito" | **sobe** | corrida vista de cima, nave, tiro em duas alavancas: o que aponta para onde vai precisa girar |
| **grade espacial para colisão** | **recusada** até aparecer jogo com 500+ entidades colidindo | **o jogo apareceu** | um jogo de tiro com centenas de projéteis é exatamente o caso recusado. Continua valendo fazer **depois** da lista de colidíveis e da máscara de bits, mas deixa de ser hipótese |
| **interpolação e suavização** | não estava na lista | **dentro, barato** | quebra-cabeça, carta e menu: peça que desliza até a posição. É o que faz jogo sem física parecer bom |

**O que a decisão NÃO muda:** 3D, física tipo Box2D, exportação web e shader seguem fora
(`CLAUDE.md` §9) — "sem limite de gênero" é sobre **gênero**, não sobre dimensão nem sobre trocar o
renderizador. E texto no canvas continua decisão de projeto: HUD, menu e diálogo em HTML por cima
servem **qualquer** gênero 2D.

**O que ela custa, dito sem suavizar:** entidade bloquear entidade é cirurgia no núcleo da colisão,
não acréscimo — `moveAndCollide` passa a precisar de um conjunto de sólidos, não só do `isSolid` de
tile, e isso mexe no caminho mais quente da engine. É o item mais caro que a decisão traz, e o mais
difícil de acrescentar depois.

### Segunda passada do arquiteto, sob a decisão de gênero livre — 2026-10-01

Com as afirmações que decidem risco reconferidas pelo chefe. **Esta é a ordem válida**; a da
reavaliação anterior está vencida em três pontos.

**A reversão que vale mais que a matriz: o contato no `moveAndCollide` é o item mais valioso de toda
a lista.** O motivo não é plataforma — é que hoje **um projétil que encosta na parede só para e fica
lá**, sem ter como saber que deveria morrer. O mesmo conserto de custo zero destrava plataforma,
metroidvania e runner **e conserta tiro, nave e twin-stick**: seis gêneros com informação que
`moveOnce` já calcula (`Collision.ts:172-188`) e descarta.

**Gravidade não precisa de nada na engine além do contato.** São três linhas no script do usuário:
somar a aceleração, mover, e **zerar a queda quando o contato disser que bateu**. O que faltava
nunca foi a aceleração. O passo fixo (`settings.ts`, `FIXED_STEP`) é o que torna Euler explícito
aceitável. **Duas recusas, e elas valem como regra:** `velocityX`/`velocityY` na `Entity` **não** —
entidade de carta não tem velocidade, e no instante em que a engine integra velocidade ela é dona da
gravidade, depois do atrito, e aí é motor de física; e `GRAVITY` em `settings` **não** — gravidade é
por jogo, e constante global errada é pior que constante ausente. No lugar: um **exemplo de
plataforma em `examples/`** como resposta canônica, que para de compilar se a API mudar.

**Entidade sólida, a forma concreta:** `moveAndCollide` ganha dois parâmetros **no fim** (nenhuma
chamada existente quebra) — a lista de sólidos e um `Contact` de saída. O `Contact` é **um objeto por
entidade, criado no construtor**, nunca por quadro. Quem mantém a lista é o `Scene`, em `add`,
`detach` e `sweep` — **só quando a lista muda**, nunca por quadro. **A regra a adotar e documentar:
sólido não se move por ter sido empurrado**; durante o `move()` de alguém os sólidos são imóveis, e a
ordem é a do `update` da cena, que é determinística. **A consequência, dita sem suavizar:** dois
movedores podem terminar o passo sobrepostos pela distância que o segundo andou. *"Para jogo 2D é
invisível; para simulação é inaceitável. Essa é a linha."* Caixa que se empurra e plataforma móvel
que carrega passageiro são **padrão de script**, com uma única afordância da engine: `contact`
público. **Cadeia de caixas empurrando caixas a engine não faz** — é solver iterativo, Box2D (§9).

**A armadilha de acrescentar rotação: rotação é visual, a hitbox NÃO gira.** As formas são `box` e
`circle` e continuam alinhadas aos eixos, inclusive quando o sprite girar.

**300 projéteis não precisam de grade espacial — precisam de máscara de bits.** Estimativa
aritmética, não medição: 351 colidíveis são 61.425 pares, e a máscara mata os ~45.000 pares
projétil×projétil num `and`, sobrando ~15.300, que cabem nos 6 ms. **O gatilho da grade** passou a
ser numérico em vez de recusa: quando os pares que **sobrevivem à máscara** passarem de ~20.000 por
passo (~200 inimigos contra 300 projéteis), ou "tudo colide com tudo" passar de ~600 entidades.
**Medir é pré-requisito do item**, e ninguém mediu em máquina nenhuma.

**Projétil pode e deve ser `Entity`** — a restrição de "não pode ser `Entity`" é da **partícula**, que
é em milhares e **não colide**; projétil é em centenas e colide. O custo dele não é colisão, é
**alocação por tiro**: a resposta é poço no script do usuário, que **funciona hoje sem mudar a
engine**, com uma ressalva conferida — `Scene.update` só pula `!alive` (`Scene.ts:127`), então
projétil guardado continua recebendo `update`, e um desvio no topo resolve.

**A ordem válida:**

| | O quê | Mudou |
|---|---|---|
| **0** | contato no `moveAndCollide`; máscara de bits e lista de colidíveis; `first` exposto no `EntityScene`; animação nomeada; poço de vozes; câmera com atraso, zona morta e tremor; `lerp`/`approach`/`clamp` | o contato passou a ser **o item mais valioso de todos**; máscara e lista de colidíveis **subiram** para cá |
| **1** | troca de cena, alça no `Game`, `onStart`, `layer`, semente | igual |
| **2** | **`if`, comparação e aritmética nos blocos**, e a peça "espere" | igual, e **vale mais**: mais gêneros são mais regras. Em paralelo, retrabalho zero |
| **3** | **mouse e ponteiro**, em coordenada de mundo | **subiu de 5 para 3** — 4 a 5 gêneros hoje em 0% |
| **4** | **entidade sólida** + o exemplo de plataforma | **entrou** (estava fora) |
| **5** | tileset com imagem, flip, **rotação visual**, alpha, zoom | **vale mais**: corrida, nave e twin-stick dependem da rotação |
| **6** | editor cria e apaga entidade e script | desceu uma casa |
| **7** | G2 — peças que espelham a API | igual |
| **8** | lote de aplicativo: gerenciador de projetos, preferências, sobre, rota `/` | **por último**: gênero livre não lhe deu capacidade de jogo nenhuma |
| **9** | grade espacial | **de recusa para gatilho numérico** |

**Interpolação não precisa de módulo:** três funções puras (`lerp`, `approach`, `clamp`) dentro do
item 0. É o que blocos vão precisar e o que todo mundo escreve errado.

**O que NÃO vai fechar nesta engine, para não descobrir tarde:** física de verdade (empilhar caixas,
corda, veículo com suspensão); **plataforma com encostas** — o mapa é sólido/vazio por tile
(`TileMap.ts:80-83`), e encosta exige forma por tile, trabalho novo e não ajuste; **jogo de ritmo** —
`Sound` não expõe o tempo do áudio (conferido: zero `currentTime`) e o elemento de áudio tem jitter
de dezenas de ms, precisaria de Web Audio; **bullet hell de 2.000+ balas** (estimativa de teto: 1.000
a 1.500 sprites por quadro); **isométrico desenha mas a colisão não fecha** — grade ortogonal contra
mundo em diamante, e é o caso mais fácil de descobrir tarde; **iluminação calculada por quadro** —
fecha só com arte, e o stealth do protótipo é prova de que a versão barata serve. **Carta e tabuleiro
fecham e a engine quase não participa** — são HTML/CSS mais `Save`, e dizer isso é melhor que
fingir que o canvas é o lugar deles.

**Consequência de processo:** tudo do item 0 e do 4 é **mudança na API pública** —
`engine/index.ts:29` exporta `moveAndCollide` e `public/types/stealthy/` precisa de `npm run types`
—, logo cadeia inteira, plano, aprovação do usuário e auditoria. **E nenhuma dependência nova em
nada do que foi proposto**, o que é notável para o tamanho.

### O projeto, redito pelo usuário em 2026-10-05 — e a régua que ele fixa

O usuário descreveu o projeto inteiro de novo, porque o chefe estava medindo a engine pela régua
errada. **Esta é a descrição válida**, e ela substitui as leituras anteriores:

1. **Engine completa como a Godot, só para jogos 2D**, com quase as mesmas funcionalidades.
2. **Muito intuitiva** — e é este o diferencial, não o tamanho. "Mais fácil que a Godot" significa
   **mais intuitiva**, nunca "faz menos".
3. **Blocos e código à mão, os dois caminhos de verdade até o fim.** Blocos não são porta de
   entrada que se abandona.
4. **Abre de fato como aplicativo**, como a Godot.
5. **Jogos independentes da engine** para rodar.
6. **Recebe arquivo de jogo feito nela por outro usuário, e edita.**
7. **Extremamente leve**, jogos extremamente leves, **com gráficos bonitos**, sem limitar no 2D.
8. **3D: descartado pelo usuário em 2026-10-05.** Ele chegou a pedir mapas 3D ativáveis nas
   configurações, o chefe mostrou que o Canvas 2D não desenha 3D por construção — 3D exigiria
   trocar o renderizador por WebGL, o que é reescrever o núcleo e brigar com "extremamente leve" —
   e o usuário **desistiu do pedido**. A §9 do `CLAUDE.md` fica como está. **Não reabrir.**

**O que "intuitiva" quer dizer, em testes e não em adjetivo:** toda ação tem jeito visível de fazer
(nada que exista só por código ou atalho decorado — é por isso que `closed()` sem chamador é defeito
de verdade); poucos conceitos antes do primeiro resultado (a Godot exige nó, cena, sinal e recurso
antes de um sprite andar; aqui é uma classe com `update`); o erro diz **o que fazer**, não o código
do sistema; os nomes significam o que dizem; e os blocos chegam ao fim.

**Correção de rumo do chefe, registrada porque ela explica duas semanas de trabalho:** ele vinha
medindo a engine por "o que uma engine completa tem", que é a régua da Godot, quando a régua daqui
é intuitividade no mesmo escopo. **Consequência direta:** as quatro ondas de correção em mensagem de
erro, que o chefe chegou a chamar de processo consumindo o projeto, estavam **na linha certa** —
frase que manda o usuário consertar a coisa errada é defeito no diferencial do produto, não
acabamento. O que estava fora de foco era a lista, não o cuidado.

### Entrega nova, do item 6: importar e editar jogo de outro usuário

**Não existe e nunca foi planejada.** Hoje o editor abre uma **pasta**, pelo seletor de diretório
(`electron/main.cjs`, `properties: ['openDirectory']`); não há projeto em arquivo único, não há
importar, não há exportar projeto — o que a Fase 4 exporta é o **jogo para jogar**, não o projeto
para editar. São duas coisas diferentes e é fácil confundi-las.

**A consequência vale mais que a funcionalidade: o formato do projeto passa a ser contrato
público.** Hoje ele é privado e só os projetos do próprio usuário o leem. Ao abrir o arquivo de um
estranho, o formato precisa de **versão**, de **validação contra arquivo malformado ou malicioso**
(`app/project/validate.ts` passa a ser borda de segurança, não só de formato) e de
**compatibilidade** — projeto feito numa versão antiga tem de continuar abrindo.

**E acende uma pendência que estava dormindo:** dois projetos de mesmo nome e sem `id` recebem o
mesmo `id` (`CLAUDE.md` §2). Inofensivo enquanto todos os projetos são do mesmo usuário. **Ao
importar o jogo de outra pessoa, o save dela pode colidir com o do usuário.**

**Como este levantamento foi feito, para a próxima vez:** o chefe varreu o código e achou as
dezesseis; o arquiteto cortou sete, acrescentou seis e corrigiu a ordem em três pontos. **Nenhum dos
dois sozinho teria chegado aqui** — e o que o arquiteto viu e o chefe não foram justamente as coisas
invisíveis a uma comparação de "engine tem isso": retorno que falta, interface que esconde a função
limpa, alocação em caminho quente. Ver [[conferir-antes-de-repassar]] no diretório de memória.

## Histórico

O registro datado, de 2026-09-09 a 2026-09-22, e as pendências já fechadas estão em
[memory-historico.md](memory-historico.md).
