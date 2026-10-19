# PL-5-04 — O Exportar funcionar na engine empacotada

- **Estado:** rascunho, aguarda aprovação
- **Pedido:** a engine empacotada instala, abre, e o botão **Exportar** morre. O `npm run check`
  não empacota nada, então o gate passa verde com isto quebrado: só aparece depois de instalar a
  engine e clicar.
- **Criado em:** 2026-10-19 · **Aprovado em:** — · **Executado em:** —
- **Fase:** **Fase 4**, que segue aberta. O prefixo `PL-5` é só a numeração do plano.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — mexe no empacotamento, em `tools/**` e
  possivelmente no `package.json`, que são **desqualificadores** da cadeia curta e estão **fora da
  liberação de escrita**. Cada passo precisa de autorização nominal do usuário.
- **Escrito pelo chefe** a partir da conferência própria e do levantamento do Planejamento, que
  voltou em impasse. Histórico na §9.

---

## 1. Objetivo e limites

Ao clicar em **Exportar** num projeto aberto, na engine **instalada**, a pasta do jogo sai montada —
sem mensagem de ferramenta ausente e sem mandar o usuário reinstalar, que nunca conserta.

**Dentro:** `tools/electron-builder.engine.json`, `tools/game-identity.mjs`,
`tools/engine-packaging.test.ts` e, se a decisão D1 pedir, uma entrada no `package.json`.

**Fora:** o `build` do `package.json` enquanto configuração **do jogo** — a exportação do jogo
funciona hoje e **não pode regredir**. Fora também: invocar o electron-builder para o jogo (§3,
pendente 2), e o que a §9 do `CLAUDE.md` proíbe.

**Aceite.** `npm run engine:pasta` produz um pacote onde o Exportar funciona de ponta a ponta, e
o teste-guarda deixa de precisar da lacuna declarada.

## 2. Código conferido

Conferido pelo chefe em 2026-10-08 e reconferido em 2026-10-19.

| Arquivo e linha | Constatado |
|---|---|
| `electron/project-export.cjs:27,57` | carrega `tools/build-export.mjs` em tempo de execução, por `import()` sobre `pathToFileURL` |
| `tools/build-export.mjs:8` | importa `tools/build-game.mjs` |
| `tools/build-game.mjs:17` | `import ts from 'typescript'` |
| `tools/build-game.mjs:19` | importa `app/project/compilerOptions.json` |
| `tools/build-game.mjs:22,346` | importa `gameIdentity` e a chama **dentro de `buildGameData`**, que é o que o `build-export.mjs` usa — não é caminho morto |
| `tools/game-identity.mjs:33` | exige `electron/game-app-id.cjs` |
| **`tools/game-identity.mjs:37`** | **`const PACKAGING = packaging.build`**, lendo o `package.json` do repositório |
| `tools/game-identity.mjs:90,107` | usa `PACKAGING.productName` |
| `tools/game-identity.mjs:120-122` | usa `PACKAGING.appId`, e **valida** que ele bate com o prefixo que a casca do jogo exige |
| `node_modules/app-builder-lib/out/fileTransformer.js:59` | `ignoredPackageMetadataProperties` **contém `"build"`** |
| `fileTransformer.js:60-86` | `cleanupPackageJson` **deleta** cada propriedade dessa lista do `package.json` empacotado |
| `fileTransformer.js:88-94` | `deepAssign(mainPackageData, extraMetadata)` roda **antes** do `cleanupPackageJson` |
| `tools/electron-builder.engine.json` `files` | leva `electron/*.cjs` **nominalmente**, `app/project/layout.json` e `!node_modules/**/*`. Não leva `tools/`, nem `game-app-id.cjs`, nem `compilerOptions.json` |
| `tools/engine-packaging.test.ts:100-104` | `KNOWN_GAPS` declara `tools/build-export.mjs` como lacuna conhecida |
| **`tools/engine-packaging.test.ts:163-170`** | **obriga cada lacuna declarada a continuar REAL** (`isPackaged(file) === false`). «Lacuna fechada ou apontamento removido sai da lista, em vez de ficar mentindo» |
| `tools/engine-packaging.test.ts:172-179` | prova que o varredor vê o `import()` dinâmico, e o comentário diz como a lacuna escapou: «o `require` sozinho não o enxergava» |
| `package.json` `build.files` (do jogo) | também tem `!node_modules/**/*` e **nenhuma reinclusão** — então o repositório **não tem precedente** de reincluir de `node_modules` |

**Já consertado, fora deste plano:** `electron/editor-guards.cjs`, criado em 2026-10-19 pela
correção de auditoria e exigido por `electron/main.cjs:5`, faltava no `files` e faria a engine
instalada **nem abrir a janela**. O teste-guarda pegou, e o chefe acrescentou a linha com
autorização nominal do usuário no mesmo dia. **Serve de evidência de que o guarda funciona.**

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D0 | **Fechar a lacuna e REMOVER a linha de `KNOWN_GAPS` na mesma mudança** | o teste de `:163-170` obriga: lacuna declarada tem de ser real, senão o registro mente. Esquecer isto deixa o gate vermelho e aponta o motivo certo |
| D2 | **`tools/**` entra por nome, nunca por curinga** | curinga levaria testes e scripts de desenvolvimento para dentro do instalador. Os cinco que entram são os que o Exportar carrega |
| D3 | **O `build` do `package.json` continua sendo só do jogo** | a exportação do jogo funciona hoje. O `tools/electron-builder.engine.json` é separado justamente para os dois não se misturarem, e está provado que `--config <caminho>` faz o electron-builder ler **só** aquele arquivo (`node_modules/app-builder-lib/out/util/config/load.js:82-88`) |

### Decisão que depende de medição, e por isso não está travada

| # | O que medir | Como |
|---|---|---|
| **C1** | **Um padrão positivo depois de `!node_modules/**/*` reinclui o compilador?** O chefe supôs que sim; o levantamento afirma que **não**, e isso refuta a hipótese. Não há precedente no repositório (o `build.files` do jogo não reinclui nada), então **ninguém sabe** | `npm run engine:pasta` e listar o `app.asar`. Medir **antes** de escrever a forma final do `files`. As três formas candidatas são: extglob `!node_modules/!(typescript)/**/*` (hipótese **não testada** — é um `!` externo com `!()` interno, e o matcher pode ler de outro jeito), lista nominal do subconjunto do compilador, ou `asarUnpack`. **Não escolha no papel** |

### A decisão que muda a forma do conserto

| # | Decisão | Opções |
|---|---|---|
| **D1** | **De onde a identidade do jogo passa a vir**, já que `packaging.build` **não sobrevive** ao empacotamento | **(a)** um JSON próprio, que viaja nos `files`; **(b)** os dois valores por `extraMetadata`, que o `deepAssign` aplica **antes** do `cleanupPackageJson`, numa chave que **não** seja `build`; **(c)** constante dentro de `tools/game-identity.mjs`, sem arquivo novo. **Recomendo (c)**: são dois valores, eles já são validados contra um prefixo fixo da casca, e nem (a) nem (b) acrescentam capacidade — só partes móveis. Mas (c) duplica o `appId` em dois lugares, então o P-01 tem de deixar um teste que amarra os dois e falha se divergirem |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **Autorização nominal**, passo por passo: `tools/**` e `package.json` estão fora da liberação, porque os scripts de `tools/` são chamados pelo `npm run check`, que **está** liberado — liberar escrita ali deixaria um agente reescrever o próprio gate e rodá-lo sem confirmação (achado da auditoria do `PL-4-04`) | autorizar por arquivo, na hora de cada passo, como foi feito com a linha do `editor-guards.cjs` |
| 2 | **Nada no repositório invoca o electron-builder para o JOGO.** Os scripts `engine:empacotar` e `engine:pasta` empacotam a **engine**. Então a Fase 4 não está fechada | **item próprio**, depois deste. Este plano faz o Exportar produzir a pasta; transformar a pasta em executável do jogo é o passo seguinte, e misturar os dois num plano esconde qual dos dois falhou |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`** (`CLAUDE.md` §7).

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-00 | — (o chefe) | — | — | a medição C1: `engine:pasta` e listar o `app.asar`. Precisa de autorização e de comando que a liberação não cobre, então é do chefe |
| P-01 | **`electron-senior`**, cerca `tools/game-identity.mjs` e o teste dele | **opus** | **high** | é a D1, e o risco é o `appId` divergir em dois lugares sem nada falhar. O dado é **validado** contra a casca, logo errar aqui faz jogo exportado não abrir |
| P-02 | `electron-empacotamento` | sonnet | **high** | a forma do `files` **com a medição do P-00 na mão**, e a D0 (tirar a linha de `KNOWN_GAPS`) |
| P-03 | `electron-empacotamento` | sonnet | medium | o guarda novo: um teste que falha se a cadeia do Exportar voltar a ficar fora do pacote |
| gerente | `stealthy-electron-gerente` | sonnet | **high** | dois passos no mesmo arquivo de configuração, e a ordem é obrigatória: medir, decidir, escrever |
| revisor base | `stealthy-electron-revisor` | sonnet | **high** | o risco é «parece empacotado» — teste que confere a lista em vez de conferir o pacote. Tem de exigir a medição, não o relato dela |

## 5. Passos

| # | O quê | Precisa de autorização |
|---|---|---|
| **P-00** | medir o C1: empacotar em pasta e listar o `app.asar` | sim — `engine:pasta` |
| **P-01** | a identidade do jogo deixa de ler `packaging.build`, pela D1, com o teste que amarra o `appId` | sim — `tools/game-identity.mjs` |
| **P-02** | o `files` leva a cadeia do Exportar, na forma que o P-00 provou, e a linha de `KNOWN_GAPS` sai | sim — `tools/electron-builder.engine.json`, `tools/engine-packaging.test.ts` |
| **P-03** | o guarda que impede a reincidência | sim — `tools/engine-packaging.test.ts` |

**Ondas:** P-00 → P-01 → P-02 → P-03. **Sequencial de propósito:** o P-02 depende da medição do
P-00, e escrever o `files` antes de medir é o erro que este plano existe para evitar.

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **Escrever a forma do `files` no papel** e descobrir no pacote que não funciona | P-00 é bloqueante, e o C1 diz em voz alta que ninguém sabe a resposta |
| **Levar `tools/**` por curinga** e enfiar testes no instalador | D2: por nome |
| **Esquecer a linha de `KNOWN_GAPS`** e deixar o gate vermelho | D0, com a linha do teste citada na §2 |
| **O `appId` divergir** entre a constante e a casca, se a D1 for (c) | o teste que o P-01 tem de deixar; é a condição de pronto dele |
| **Quebrar a exportação do jogo**, que funciona hoje | D3, e o `--config` provado em `load.js:82-88` |
| **Agente reescrever o gate** | `tools/**` fora da liberação; autorização nominal por passo |

## 7. O que prova

`npm run engine:pasta`, instalar o que saiu, abrir um projeto e clicar em **Exportar**: a pasta do
jogo sai montada. É prova manual, de propósito — o `npm run check` não empacota, e é exatamente
por isso que este defeito chegou até aqui.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| bloqueia | o ponto 5 (`packaging.build` apagado pelo empacotador) não se conserta com lista de arquivos, e o pedido original tratava tudo como lista | D1, com as três opções e uma recomendação |
| alta | fechar a lacuna sem tirar a linha de `KNOWN_GAPS` deixa o gate vermelho | D0 |
| alta | a forma de reincluir o compilador era **hipótese do chefe, refutada pelo levantamento** | virou C1, medição bloqueante, e o plano diz que ninguém sabe |
| média | misturar o empacotador do jogo neste plano esconderia qual dos dois falhou | pendente 2, item próprio |
| forma | o levantamento voltou em impasse depois de 2 voltas, com a §2 vazia nas três | a §2 vazia era defeito do `limpar()` do chefe, consertado e provado em 2026-10-19. Este documento foi escrito à mão |

## 9. Histórico

- 2026-10-08 — o chefe conferiu os cinco pontos com arquivo e linha, depois de a auditoria do diff
  das quatro frentes chegar à parte rasa do problema de forma independente (achado `importante` 4).
- 2026-10-19 — o Planejamento voltou em **impasse depois de 2 voltas**, com 27 achados, quase todos
  de consistência interna. **Mas a substância achou duas coisas que o chefe não sabia:** o
  `electron/editor-guards.cjs` faltando no `files` (que faria a engine **nem abrir**, consertado no
  mesmo dia) e a refutação da hipótese do padrão positivo depois do negativo. A causa do impasse
  foi diagnosticada: o `limpar()` do `planejamento.js` apagava a §2 inteira. Consertado.
- 2026-10-19 — **o teste-guarda funcionou**: pegou o `editor-guards.cjs` no `npm run check`, antes
  de qualquer empacotamento. Prova que o guarda escrito para o jogo cobre a engine nessa classe, e
  é o argumento de que o P-03 vale o custo.
