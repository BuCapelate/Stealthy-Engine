# PL-5-01 — A HUD da engine e o executável da engine

- **Estado:** **aprovado pelo usuário**, executado em 2026-10-19 com pendências abertas (§9)
- **Pedido:** dar ao editor uma casca de aplicativo (barra de menu, barra de ferramentas) e fazer
  a engine instalar e abrir sem terminal, como se abre o Godot.
- **Criado em:** 2026-09-30 · **Aprovado em:** 2026-10-08 · **Executado em:** 2026-10-19
- **Fase:** recomendo **Fase 5, "a engine como aplicativo"**. A Fase 4 é exportação **do jogo** e
  ainda não fechou; misturar a engine nela confunde os dois produtos. **A decisão é do usuário**
  (pendente 3), e quem registra no `plan.md` depois de decidida é o D-01.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — módulo e tela novos no editor, mudança na
  casca do Electron, configuração de empacotamento nova.

**Este plano é vivo.** Cada passo tem uma linha **"Espero que mude"**, que diz o que a
implementação provavelmente vai mexer e quanto custa mudar de ideia. Alterar um item é mexer no
bloco dele e na linha dele na §6 — nada mais. Plano que precisa ser reescrito inteiro para mudar
um item não serve a este pedido.

**Escrito pelo chefe** a partir do levantamento da equipe de Planejamento, que voltou em impasse
com um documento de 116 mil caracteres e sete achados abertos. O levantamento técnico foi
aproveitado; a forma, não. O histórico disso está na §9.

---

## 1. Objetivo e limites

Duas entregas com donos diferentes, que só se tocam num ponto: **o `out/` estático**.

**O posicionamento que ordena as duas, dito pelo usuário em 2026-10-01:** a engine vai ser usada
**como aplicativo**, e a tecnologia web é só **como ela é construída**, não como é entregue. Isso
não é detalhe de ênfase; muda o peso dos passos. O **E-01 deixa de ser detalhe de empacotamento e
passa a ser o passo central do plano** — hoje a engine simplesmente **não abre** empacotada, e é
isso que a separa de ser um aplicativo. E o caminho pelo navegador deixa de ser um produto para ser
uma **ferramenta de desenvolvimento**: continua existindo, e nada aqui o quebra, mas quando as duas
formas discordarem, **quem decide é a empacotada**.

**Dentro.** A casca visual do editor — barra de menu e barra de ferramentas — e o caminho de
produção que falta para a engine abrir empacotada.

**Fora.** Exportação web (`CLAUDE.md` §9). Qualquer mudança em `engine/`, que continua pura.
Dependência nova: se um passo precisar de pacote novo, ele **para e volta ao usuário**.

**Duas decisões do usuário, tomadas em 2026-09-30, que não se reabrem:**

1. **A HUD sai só com botões.** Não se criam atalhos de teclado nesta rodada. Isso **cortou** a
   camada de registro de comandos que o planejamento havia desenhado.
2. **Nenhum atalho que já existe é removido.** Os do Monaco, os do Blockly e os do menu padrão do
   Electron ficam intactos.

**Premissa que o código derrubou, e que estava no pedido:** o editor **não tem atalho de teclado
nenhum**. Busca por `keydown|onKeyDown|keyup|addCommand|KeyMod|beforeunload` em `app/` devolve
zero ocorrências; o único `keydown` do repositório é `engine/Input.ts:24`, que é o input **do
jogo**. Não há atalho de editor a preservar nem botão equivalente a acrescentar — a HUD é toda
nova. A premissa era do chefe, tirada da memória do projeto sem conferir, e foi ela que envenenou
a designação da rodada anterior.

**Aceite.** Nenhum botão que funcionava deixou de funcionar, e a engine abre instalada, sem
terminal, num Windows onde ela nunca foi desenvolvida.

## 2. Código conferido

**O editor hoje** (`app/editor/page.tsx`): o cabeçalho tem **6 botões** — as 3 abas (175-191),
Jogar/Parar (194-200), Salvar (204-211), Abrir projeto (213-220). Abaixo, a grade fixa
`lg:grid-cols-[1fr_20rem]` (227). **Não há** menu, barra de ferramentas, painel acoplável nem
redimensionável.

- `open` (`page.tsx:70`) e `save` (`page.tsx:109`) são **closures dentro de `EditorPage`** e usam
  estado local (`tab`, `playing`, `busy`). Menu e barra só as alcançam se forem extraídas. É o
  único acoplamento entre os passos da HUD.
- Pausar/Continuar existe, mas **dentro da área do jogo** (`Play.tsx:161-168`).
- Limpar console **já é botão** no painel dele (`Console.tsx:14-21`) e fica lá; o menu só
  acrescenta um segundo caminho para `clearMessages` (`store.ts:227`).
- `closed` (`store.ts:148`) existe **sem nenhum chamador**.

**A casca hoje** (`electron/main.cjs`): `isDev = !app.isPackaged` (6); **empacotado,
`resolveAppUrl` devolve `http://127.0.0.1:3000` (27-30) e a janela abriria vazia** — é este o
motivo de a engine não poder ser empacotada hoje. O guarda `will-navigate` (130-134) compara
**origem**, e o comentário de `game-main.cjs:191` avisa que em esquema próprio a origem é
`"null"`. `registerSchemesAsPrivileged` é **uma única chamada** (20-25).

**O que serve de modelo, já pronto e testado:** `game-main.cjs:46-52` lê
`path.join(process.resourcesPath, 'site')` quando empacotado, e `175-189` serve arquivo por
`protocol.handle`. `game-files.cjs:23-35` (`findFile`, com a cerca `isInside` em cada candidato) e
`38-44` (`pathFromUrl`) são genéricos e reusáveis — **`resolveRequest` (47-52) não é**, porque
trata o prefixo `dados/`.

**O empacotamento hoje:** `package.json:6` — `main` é a casca do **editor**; `55-82` — o bloco
`build` é, por inteiro, o do **jogo**, escrito pela Rodada 3. `package.json:11` **não tem
`prebuild`**, enquanto `22-23` mostram `predev`/`predesktop` rodando `vendor` — sem `vendor`,
`public/monaco` e `public/blockly` não existem e o `out/` sai sem o editor de código.

## 3. Decisões

### Travadas

| # | Decisão | Origem |
|---|---|---|
| T1 | A HUD sai só com botões; nenhum atalho existente é removido | usuário, 2026-09-30 |
| T2 | `engine/` não importa `react`, `next` nem `electron` | CLAUDE.md §3 |
| T3 | **O aplicativo é a forma de usar a engine; o navegador é ferramenta de desenvolvimento.** O editor continua abrindo com `npm run dev`, e nada aqui o quebra — mas ele deixou de ser caminho de produto, e em discordância entre as duas formas quem decide é a empacotada. Web continua sendo só como a engine é **construída** | usuário, 2026-10-01; CLAUDE.md §3 e §9, `electron/start.cjs` |
| T4 | **O bloco `build` do `package.json` continua sendo só do jogo, byte a byte.** Os testes que o leem ficam como estão | a Rodada 3 o escreveu |
| T5 | A HUD não cria canal IPC e não toca `electron/**`. A Electron não toca `app/**` | canal novo é mudança significativa |
| T6 | **A engine instala por usuário, sem administrador, e isso é declarado, não herdado** | decisão 24 do `memory.md`; e C1 prova que nada é herdado |

### Condicionada — C1, um `package.json` para dois produtos

**Era a pergunta mais difícil do pedido, e está respondida com prova no código do empacotador.**

Com a configuração passada **como caminho de arquivo**, o electron-builder lê **só esse arquivo** e
**nem consulta** o bloco `build` do `package.json` (`app-builder-lib/out/util/config/load.js:82-88`).
E ele só procura configuração automática na **raiz** do projeto (`load.js:52-55`), então um arquivo
em `tools/` nunca é carregado por engano.

**Consequência, e é ela que manda:** *nada* do `build` é herdado. A engine parte de configuração
vazia e tem de declarar por conta `win.target` e `nsis.{oneClick, perMachine, uninstallDisplayName,
artifactName}`. É daí que vem o T6 — chave por omissão aqui vira instalador que pede administrador.

**A armadilha que já custou um plano:** o electron-builder **apaga o bloco `build`** do
`package.json` empacotado (`fileTransformer.js:59`), então só o que estiver em `extraMetadata`
chega ao app em runtime.

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **Painéis redimensionáveis (F-07) entram?** | **Não nesta rodada.** É o passo mais caro e o que menos aparece; a grade de hoje funciona. Cortar não afeta nenhum outro passo |
| 2 | **Ícone da engine** | Fica **fora**. O ícone do *jogo* já é o P-06 da Rodada 3, e o da engine tem o mesmo problema de conversão de imagem. Juntar os dois num item só, depois |
| 3 | **Fase 5 no `plan.md`?** | **Sim**, pelo motivo do cabeçalho. Se você preferir, isto vira continuação da Fase 4 e o D-01 muda de texto |
| **4** | **O gerenciador de projetos entra aqui, ou é plano próprio?** Lacuna achada em 2026-10-01, depois de o usuário dizer que a engine abre por executável como a Godot | **Plano próprio, e logo depois deste.** Motivo abaixo |

**A lacuna da pendente 4, conferida no código.** O que define a Godot como aplicativo é a primeira
tela: a **lista de projetos**, com criar, importar e abrir. A Stealthy não tem nada disso.
- `openProject` é chamado de **um** lugar (`app/editor/page.tsx:89`), por um botão que abre o
  diálogo nativo (`electron/main.cjs:67`). Não há lista, nem recentes — busca por `recent` em
  `app/` e `electron/`: **zero** ocorrências.
- **Não existe criar projeto novo em lugar nenhum.** Busca por `criar projeto`, `novo projeto`,
  `createProject` e `scaffold` em `app/`, `electron/` e `tools/`: nenhuma ocorrência (os resultados
  são `ProjectGame` e `ProjectFormatError`, outra coisa). Para ter um projeto é preciso criar a
  pasta e o `projeto.json` à mão.
- `app/page.tsx`, a rota raiz, é a tela de Fase 1 — "o núcleo da engine já roda", com link para
  `/exemplo`. É o mesmo texto que vazava para dentro dos jogos exportados.

**Consequência, dita sem suavizar:** o aplicativo empacotado abriria um editor sem projeto e sem
caminho para criar o primeiro. **Quem baixasse a engine não conseguiria começar.**

**Por que eu recomendo plano próprio, e não somar aqui:** criar projeto é **escrita de disco em
pasta nova**, fora de qualquer pasta de projeto já aberta — ou seja, mexe na cerca de disco
(`electron/project-access.cjs`) e provavelmente em canal IPC, que é mudança significativa. Enfiar
isso neste plano o faz crescer de duas entregas para três, com a mais arriscada entrando por último
e sem levantamento próprio. É o mesmo erro que fez o `PL-4-10` carregar um P-01 de premissa falsa.

## 4. Designação de agentes

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| F-01 | `front-paineis` | sonnet | high | extração com estado local no meio; errar aqui derruba F-02 e F-03 |
| F-02, F-03 | `front-paineis` | sonnet | medium | tela nova, mas sobre a lista que F-01 deixou |
| F-04 | `front-jogo-hud` | sonnet | medium | `Play.tsx` é dele; mover `paused` é o cuidado |
| F-05, F-06 | `front-paineis` | sonnet | medium | dois chamadores pequenos |
| **E-01** | `electron-senior` | **opus** | **high** | o passo mais difícil do plano: protocolo, cerca de disco e um guarda de navegação que, mal escrito, abre a casca |
| E-02 | `electron-empacotamento` | sonnet | high | declarativo, mas nada é herdado e chave por omissão vira instalador que pede administrador |
| D-01 | `docs-memoria`, `docs-roteiro` | haiku | medium | registro do que já foi decidido |
| gerentes e revisores | — | sonnet | medium | duas áreas pequenas, em ondas curtas |

## 5. Passos

### Entrega 1 — a HUD (Front)

**F-01 — as ações saem de dentro do componente.** `open` e `save` deixam de ser closures de
`EditorPage` e viram módulo de ações, com o estado que elas precisam passado como argumento.
**É a base de F-02 e F-03: se F-01 cair, os dois caem.** Prova por reversão: o teste falha se a
regra de `disabled` (`busy`, `!dirty`, `playing`) for afrouxada.
*Espero que mude:* o nome e a forma do módulo. Custo de trocar: um import.

**F-02 — barra de menu**, em HTML dentro de `app/editor/`, porque o editor tem de continuar
abrindo no navegador (T3). A lista de comandos e a regra de `disabled` saem como **função pura
testável** — é o que impede este passo de fechar com um teste que passaria mesmo sem o menu
existir.
*Espero que mude:* quais menus existem. Custo: uma entrada na lista.

**F-03 — barra de ferramentas** com Abrir, Salvar, Jogar/Parar e as abas. Os botões do cabeçalho
de hoje **somem quando a barra os substitui** — não se duplicam.
*Espero que mude:* texto ou ícone. Custo: baixo, se a lista de F-02 for a mesma fonte.

**F-04 — Pausar/Continuar sobe** de `Play.tsx:161-168` para a barra. Depende de F-03 e cai sem
levá-lo.
*Espero que mude:* quem passa a ser dono de `paused`.

**F-05 — Fechar projeto**, o chamador que falta para `store.ts:148`. Depende de F-02. Se cair,
segue sem chamador, como hoje.

**F-06 — fechar a janela com trabalho não salvo pergunta antes.** Hoje fechar descarta a edição
**sem aviso**, e com o executável isso vira perda real de trabalho do usuário. Depende só de F-01.

**F-07 — painéis redimensionáveis**, substituindo a grade de `page.tsx:227`. **Condicionado à
pendente 1**, e minha recomendação é não fazer agora.

### Entrega 2 — o executável (Electron)

**O contrato entre os dois passos é uma palavra: `site`.** É onde E-02 deposita o `out/` e onde
E-01 o procura, e é o mesmo literal que `game-main.cjs:49` já usa.

**E-01 — a casca do editor ganha caminho de produção.** Hoje ela não tem: empacotado, a janela
abriria vazia. Empacotado, a raiz do site passa a ser `path.join(process.resourcesPath, 'site')`, e
as páginas são servidas por esquema próprio — `file://` não serve, porque
`app/editor/monaco.ts:15,26` pede `/monaco/vs` e `/types/stealthy` por caminho **absoluto**.
**Pronto quando:**
- o esquema novo entra **no mesmo array** de `main.cjs:20-25`, como segundo objeto, e o arquivo
  continua com **uma única** chamada de `registerSchemesAsPrivileged`, com a entrada do
  `stealthy-asset` (21-24) nos mesmos bytes — senão o sprite da prévia para de desenhar;
- em dev, `NEXT_DEV_SERVER_URL` e o fallback (`main.cjs:32-48`) continuam **exatamente** como hoje,
  e `npm run desktop` não muda;
- o guarda de navegação compara **protocolo e host**, não origem, e é função pura testável;
- a resolução de URL para arquivo é função pura, testada sem Electron: caminho vazio recusado,
  `..` recusado, `/_next/...` e `/monaco/vs/...` resolvidos;
- o protocolo das páginas **não ganha nenhum canal de disco**; `handleProject` (`main.cjs:56-63`)
  continua a única porta para o projeto.

*Espero que mude:* se reusa `game-files.cjs` ou ganha módulo próprio. **Recomendo reusar**
`findFile` e `pathFromUrl`, que já têm teste e cerca provada, e **não renomear aquele arquivo** —
o `build.files` do jogo casa `electron/game-*.cjs` (`package.json:59`), e renomear quebraria o
empacotamento do jogo em silêncio. Custo de trocar de ideia: um `require`.

**E-02 — a engine ganha configuração própria**, em `tools/electron-builder.engine.json`, passada
por `--config`. **Pronto quando:**
- o bloco `build` do `package.json` **não é tocado** (T4);
- nenhum arquivo é criado na **raiz** do repositório (`load.js:52-55`);
- `appId` fora do prefixo `com.stealthy.jogo.`, `extraMetadata` com `name` e `productName` da
  engine, `directories.output` fora da pasta dos jogos;
- `files` com tudo que `main.cjs` exige — `preload.cjs`, `project-access.cjs`, `safe-name.cjs`, o
  módulo de E-01, `app/project/layout.json` — mais `!node_modules/**/*`;
- **`win.target` e as quatro chaves de `nsis` declaradas**, nenhuma por omissão (T6);
- `extraResources` deposita o `out/` em **`site`**;
- existe script npm que roda `vendor` e `next build` **antes** de empacotar;
- o teste falha se um `require` da casca ficar de fora do `files`, e falha se `perMachine` virar
  `true` ou sumir. **Nenhum teste do jogo é tocado.**

**Prova do chefe, em duas etapas nesta ordem:** primeiro `--dir`, sem instalador — conferir
`resources/site/monaco/vs/loader.js` e `resources/site/types/stealthy/`, abrir o executável, abrir
`examples/projeto-exemplo`, ver o sprite desenhar e o autocomplete de `import ... from 'stealthy'`
funcionar. **Falha aqui é falha de configuração.** Só depois, o instalador: instalar por usuário
num Windows sem terminal, editar um script, fechar, reabrir e ver a edição em disco. **Falha só
aqui é falha de ambiente**, e é reportada como tal.

**D-01 — documentação**, depois de tudo: `plan.md` (a fase, se a pendente 3 for sim), `memory.md`
e o `spec.md`.

## 6. Ondas, e a disputa de arquivo

| Onda | Passos | Quando |
|---|---|---|
| **F1** | F-01 | já |
| **F2** | F-02, F-06 | depois de F1 |
| **F3** | F-03, F-05 | depois de F2 |
| **F4** | F-04 | depois de F3 |
| **E1** | **E-01** | **depois de a onda B do PL-4-10 fechar** — ver abaixo |
| **E2** | E-02 | depois de E1 |
| **D** | D-01 | por último |

**As ondas F e E correm em paralelo:** a HUD é `app/`, o executável é `electron/` e `tools/`, e o
T5 as mantém separadas.

**A disputa, que o revisor base pegou e que teria virado conflito:** o **E-01 reescreve**
`resolveAppUrl`, o `will-navigate` e o array de `registerSchemesAsPrivileged` em
`electron/main.cjs`. O **P-04 da Rodada 3** registra o canal `project:export` **no mesmo arquivo**
(`main.cjs:56-82`). **Resolução: a Rodada 3 vai primeiro.** A Fase 4 fecha, e só então E-01 começa.
Não é preferência — é o que dispensa os papéis de integração e mantém o `registerSchemesAsPrivileged`
com uma chamada só.

## 7. Riscos

| Risco | Mitigação |
|---|---|
| **O guarda de navegação mal escrito abrir a casca** | comparação por protocolo e host, função pura, testada; o protocolo das páginas não ganha canal de disco |
| **Perder o privilégio do `stealthy-asset`** e o sprite parar de desenhar | uma única chamada de `registerSchemesAsPrivileged`, entrada antiga intacta byte a byte, e a prova visual na etapa 1 de E-02 |
| **Empacotar sem `vendor`** e a engine sair sem Monaco nem Blockly | `package.json:11` não tem `prebuild`; o script novo de E-02 roda `vendor` e `next build` antes |
| **E-02 quebrar o empacotamento do jogo** | o `build` não é tocado (T4), e o teste da engine afirma que o `appId` do jogo continua lá |
| **Renomear `game-files.cjs`** quebrar o `files` do jogo, em silêncio | dito no "espero que mude" de E-01: não renomear |

## 8. Endurecimento

| Gravidade | Seção | Problema | Como fechou |
|---|---|---|---|
| alta | §6 | o plano original dizia que nenhum passo do PL-4-10 toca `electron/main.cjs`. Falso: o P-04 registra o canal `project:export` lá, e o E-01 reescreve três trechos do mesmo arquivo | virou a regra de ordem da §6 — a Rodada 3 fecha antes de o E-01 começar |
| alta | §4 | a designação foi escrita sobre a premissa dos atalhos e nem batia com os títulos dos passos; e o F-08 ficou sem linha, o que faz a chamada cair no padrão por papel em silêncio | §4 refeita; o F-08 deixou de existir com a decisão do usuário de sair só com botões |
| média | §1 | o plano listava "fase nova" em *Fora* e ao mesmo tempo tinha passo que edita o `plan.md` | a **decisão** é do usuário (pendente 3); quem **registra** depois de decidida é o D-01 |
| média | §5 | F-02 e F-03 fechavam com `tsc` e `vitest`, que passam igual se o menu não existir | a lista de comandos e a regra de `disabled` saem como função pura testável, com prova por reversão |
| média | forma | o documento não seguia o `MODELO`: cabeçalhos duplicados e o rastro das voltas no corpo | o chefe reescreveu o plano inteiro; 116 mil caracteres viraram 14 mil |

## 9. Histórico

- 2026-09-30 — despachado o workflow `planejamento`. Voltou em **impasse** após 2 voltas: 29
  agentes, 1,95 milhão de tokens, 33 minutos, e um documento de **116 mil caracteres** com
  cabeçalhos duplicados e o rastro interno das voltas no corpo.
- 2026-09-30 — **o levantamento técnico foi aproveitado; a forma, não.** O chefe reescreveu o
  plano no tamanho que o usuário pediu. Dos sete achados do revisor base: a disputa do
  `electron/main.cjs` virou a regra de ordem da §6; a designação envenenada foi refeita na §4; o
  F-08 sumiu junto com a camada de atalhos, por decisão do usuário; os quatro restantes eram da
  forma do documento e morreram com ela.
- 2026-09-30 — **a premissa dos atalhos era falsa, e era do chefe.** Terceira premissa falsa do dia
  a ser derrubada pelo código, e a segunda que o chefe passou adiante sem conferir. Fica registrada
  na §1 em vez de apagada, porque foi ela que gerou o achado mais caro da rodada.
- 2026-10-19 — executado, e a correção dos 3 bloqueios da auditoria de 2026-10-08 entrou na mesma rodada. Entregue: barra de menu e barra de ferramentas no editor, e os scripts `engine:empacotar` e `engine:pasta` para empacotar a engine. **Aberto:** o jogo exportado não tem slot de HUD — `app/jogo/page.tsx` monta o `GameCanvas` sem `children`, e [`app/state/GameCanvas.tsx:21`](../app/state/GameCanvas.tsx) documenta `children` como "HUD, menus e elementos ancorados". Detalhe no [memory.md](../memory.md).
