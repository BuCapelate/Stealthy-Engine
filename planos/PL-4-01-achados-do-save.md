# PL-4-01 — achados pendentes da revisão do save (rodada 2 da Fase 4)

- **Estado:** executado
- **Pedido:** rodar o planejamento dos achados pendentes da segunda revisão independente da rodada 2 (save) da Fase 4 (usuário, 2026-09-14). Texto do pedido na seção 1.
- **Criado em:** 2026-09-14 · **Aprovado em:** 2026-09-14 · **Executado em:** 2026-09-14
- **Fase:** 4, rodada 2 (save)
- **Mudança significativa (CLAUDE.md §7):** não. Não entra dependência, módulo, tela nem canal IPC novo; os canais continuam `save:read` e `save:write`. Nenhuma assinatura da API pública muda: em `SaveStorage.write` muda só o JSDoc, e `public/types/stealthy/Save.d.ts` é regenerado sem mexer no `manifest.json`. O formato de projeto não muda. Não há refactor: as mudanças em `electron/` corrigem o que a rodada 2, ainda sem commit, entregou. Nada toca os blocos nem o CLAUDE.md.

---

## 1. Objetivo e limites

*Especialista: escopo.*

**Pedido, como registrado:** resolver os achados pendentes da segunda revisão independente da rodada 2 (save) da Fase 4, cujas mudanças estão no working tree sem commit.

- Importantes:
  1. `spec.md` §7 se contradiz sobre onde fica o save e sobre a pasta instalada copiada levar o progresso.
  2. Todos os jogos instalados podem gravar no mesmo save, porque `app.getPath('userData')` depende do nome do app.
  3. Com o disco falhando, o `save:read` devolve o disco, mais velho que o texto pendente.
- Menores:
  4. Sem menu, o jogo perde o F11 e, no repositório, o F12; `autoHideMenuBar` ficou sem efeito.
  5. `chooseSaveFolder` chama `mkdirSync` da pasta do usuário sem proteção.
  6. `engine/Save.test.ts` testa uma nova tentativa que o `Game` não faz; o JSDoc de `SaveStorage.write` deve dizer que quem grava não lança erro.
  7. `plan.md`, rodada 2, não cita o jogo instalado.
- Sem mudança: `key.trim()` no caminho quente.

**Objetivo:** fechar os 7 achados sem mudar o comportamento do save além do que cada achado pede.

**Dentro:**

1. **`spec.md` §7 sem contradição.** O item "Save" que diz "ao lado do executável, para o progresso acompanhar a pasta copiada" passa a concordar com o item de baixo: jogo em pasta grava ao lado do executável, jogo instalado grava na pasta do usuário (decidido em 2026-09-14). O "Formato", que diz "a pasta instalada pode ser copiada, inclusive para um pendrive", deixa de dar a entender que o progresso vai junto.
2. **Jogos instalados dividindo o save:** registrado como pendência da rodada 3 no `memory.md` (seção 3, travada U1). Nenhum código muda.
3. **`save:read` devolve o pendente.** O writer de `electron/game-save.cjs` expõe o texto pendente, só para leitura; quando o `flush` falha, a leitura devolve esse texto em vez do disco.
4. **Atalhos sem menu.** O F12 volta a abrir as ferramentas de desenvolvimento só com `!app.isPackaged`. O F11 entra na pendência de tela cheia do `memory.md` e na frase de tela cheia do `spec.md` §7. Sai o `autoHideMenuBar: true` de `createWindow` da casca do jogo.
5. **`mkdirSync` protegido.** Se a pasta do usuário não puder ser criada, a janela abre, o save segue só na memória durante a sessão e sai uma mensagem em pt-BR com a pasta (seção 3, travadas U2 e U3).
6. **`engine/Save.ts`.** O JSDoc de `SaveStorage.write` diz que quem grava não deve lançar erro; o comentário de `Save.flush` deixa de prometer nova tentativa; os tipos públicos são regenerados.
7. **`plan.md`, rodada 2,** cita que o jogo instalado grava na pasta do usuário.
8. **`plan.md`, entregável da Fase 4:** o teste do pendrive passa a falar do jogo em pasta (travada U5).
9. **`memory.md`:** a decisão 24 ganha "(revista na 77)" (travada U4); a decisão 78 ganha a nota do F12; o item "Save do jogo exportado" cita o jogo instalado.
10. **`docs/usando/07-save.md`:** uma frase dizendo que, se nem o lado do executável nem a pasta do usuário aceitarem gravar, o progresso dura só a sessão. É o comportamento que o item 5 cria, não requisito novo (R13).

**Fora:**
- `key.trim()` no caminho quente: o pedido manda não mexer.
- Tela cheia e captura do mouse funcionando: continuam pendência. Aqui só se cita o F11.
- `appId` e `productName` por jogo no electron-builder: rodada 3.
- Política de segurança de conteúdo (CSP): continua pendência no `memory.md`.
- Teste com pendrive de verdade: fica para o entregável da fase.
- Apagar ou reescrever o teste "quando quem grava falha" de `engine/Save.test.ts`: o pedido é esclarecer no JSDoc.
- `try` em `Game.afterFrame` ou `Game.stop`: o pedido não pede.
- Reescrever decisões antigas do `memory.md`: a tabela é histórica, entram só as notas do item 9.
- Aviso na janela do jogo quando o save fica só na memória: requisito novo, recusado pela travada U2.
- A contradição anterior entre `spec.md` §7 (que já cita CSP e tela cheia em aberto) e §8 ("Não resta nenhuma aberta"): é anterior a este plano.

**Aceite:**
- `npm run check` verde, com o `types:check`.
- `electron/game-save.test.ts` ganha os testes (a), (b) e (c) da seção 6, e cada um falha quando a sua correção é revertida.
- Nenhuma frase do `spec.md` §7 contradiz outra sobre onde fica o save e sobre o que a cópia da pasta leva.
- `memory.md`, `plan.md` e `docs/usando/07-save.md` concordam com o `spec.md`: o instalado grava na pasta do usuário, o F11 está na pendência de tela cheia, a pendência de nome e `appId` por jogo está registrada, o entregável fala do jogo em pasta, as decisões 24 e 78 têm as notas.
- Com `npm run jogo:local`, o F12 abre as ferramentas. No pacote, que só existe na rodada 3, a prova é a leitura do `if (!app.isPackaged)`.

## 2. Código conferido

*Especialista: leitura do código.*

Tudo abaixo foi aberto no working tree de 2026-09-14, com a rodada 2 sem commit. Os números de linha servem de referência; nos `.md`, os passos acham cada trecho pelo texto citado, porque as linhas andam a cada edição.

| Arquivo / símbolo | Constatado |
|---|---|
| `electron/game-save.cjs` → `chooseSaveFolder` (l.54-59) | A l.55 devolve a pasta ao lado do executável quando `!isInstalledCopy(...) && canWriteIn(...)`. Senão, a l.57 chama `fs.mkdirSync(userFolder, { recursive: true })` sem `try` e a l.58 devolve `userFolder`. Não há retorno que signifique "só memória". Comentário de cabeçalho nas l.4-12; JSDoc na l.53. |
| `electron/game-save.cjs` → `readSave(folder, besideExecutable)` (l.109-115) | Lê o `save.json` de `folder`; sem arquivo e com `folder !== besideExecutable`, lê o do lado do executável; sem nenhum, `'{}'` (l.112). A l.110 faz `path.join(folder, ...)`: com `null`, lança `TypeError`. Só enxerga o disco. |
| `electron/game-save.cjs` → `createSaveWriter(folder, delayMs)` (l.133-168) | `pending` e `timer` numa closure (l.135-136); a l.134 faz `path.join(folder, SAVE_FILE)`. O `flush` (l.138-157) devolve `true` sem pendente ou quando grava; quando falha, devolve `false`, repõe o texto se não chegou outro (l.151) e escreve `console.error` em pt-BR (l.152-154). O `write` (l.159-165) valida com `isSaveText` e guarda na l.163. Retorno `{ write, flush, file }` (l.167), sem acesso ao pendente. `module.exports` nas l.170-176. |
| `electron/game-main.cjs` → `besideExecutable` (l.59-64) | No pacote, `path.dirname(process.execPath)`. No repositório, `STEALTHY_GAME_SAVE_DIR` (l.62) ou a pasta temporária. `tools/play-local.mjs` l.85 passa `path.dirname(dataDir)`, que é estável entre execuções. |
| `electron/game-main.cjs` → `registerSaveChannels` (l.70-98) | A l.72 faz `chooseSaveFolder(beside, app.getPath('userData'))`; se o `mkdirSync` lançar, o erro sai do `app.whenReady().then(...)` antes de `createWindow` (l.233) e a janela não abre. O `save:read` testa `isGameWindow` (l.76-79), chama `writer.flush()` ignorando o retorno (l.82) e devolve `readSave(folder, beside)` (l.83). O `save:write` (l.86-93) já tem `try` com `console.error`. `before-quit` na l.96; `return writer.flush` na l.97. |
| `electron/game-main.cjs` → `windowOptionsFromProject` (l.134-149) | Único ponto da casca que lê `project.name`; roda depois de `registerSaveChannels` (l.230 antes da l.233). |
| `electron/game-main.cjs` → `createWindow` (l.152-196) | `autoHideMenuBar: true` na l.159. O bloco `if (!app.isPackaged)` (l.185-192) registra `console-message` e chama `captureWhenAsked(window)`. Não há `before-input-event`. |
| `electron/game-main.cjs` → `app.whenReady` (l.219-237) | O comentário das l.225-226 cita o Ctrl+R e o F12. `Menu.setApplicationMenu(null)` na l.227. `flushSave` no `session-end` na l.236. Com o menu nulo, somem também os atalhos Ctrl+R e Ctrl+Shift+R de recarregar. |
| `electron/main.cjs` l.14-16 e l.104 | `app.setPath('userData', ...)` e `autoHideMenuBar` são do editor, outro processo. Ficam fora. |
| `electron/game-preload.cjs` (l.7-14) | `read` é `ipcRenderer.sendSync('save:read')`, `write` é `ipcRenderer.send('save:write', text)`, sem `try`. O repositório não prova que o `send` nunca lança. |
| `app/jogo/page.tsx` → `saveStorage` (l.77-85) | Único `SaveStorage` real: `write` é `bridge.write(JSON.stringify(values))`, sem `try`. |
| `engine/Save.ts` → `SaveStorage.write` (l.8-12) | JSDoc: chamado no máximo uma vez por quadro, só quando algo mudou; serialize na hora. Não fala de erro. `key.trim()` em `Save.set` na l.59. |
| `engine/Save.ts` → `Save.flush` (l.90-96) | O comentário da l.93 diz "se quem grava falhar, a próxima chamada tenta de novo" e explica por que `changed = false` vem depois de `storage.write` (l.94-95). |
| `engine/Game.ts` → `afterFrame` (l.78-81) e `stop()` (l.90-97) | `save.flush()` na l.79 e na l.93, esta antes de `input.dispose()` e `sound.stopAll()`. |
| `engine/GameLoop.ts` → `onFrame` (l.79-95) | Sem `try`: se `afterFrame` (l.92) lançar, o `requestAnimationFrame` da l.94 não roda e o laço para. Confirma o item 6. |
| `engine/Save.test.ts` → `describe('quando quem grava falha')` (l.135-154) | O `write` lança, o `flush()` lança; depois um segundo `flush()` grava. Usa `Save` sem `Game`. |
| `public/types/stealthy/Save.d.ts` (l.7-11) | Repete o JSDoc de `SaveStorage.write`. Gerado por `npm run types`, conferido por `types:check` dentro do `npm run check`. `manifest.json` só lista arquivos. |
| `electron/game-save.test.ts` | `describe('onde o save mora')` nas l.28-49; as l.34-42 simulam pasta travada com "diretório dentro de um arquivo". `describe('ler')` nas l.51-104, `describe('gravar')` nas l.106-167. O teste do disco que falha (l.127-145) remove a pasta com `rmSync`, espera `flush()` igual a `false` e confere a mensagem. |
| Nome do app no pacote | Não há `productName`, `appId` nem config do electron-builder; `package.json` só tem `"name": "stealthy-engine"`. O pacote ganha nome na rodada 3. |
| `spec.md` §7 e §8 | Formato (l.363-365): "A pasta instalada pode ser copiada, inclusive para um pendrive, e roda em outro PC". Save de cima (l.368-370): "ao lado do executável, para o progresso acompanhar a pasta copiada". Save de baixo (l.397-400): instalado grava na pasta do usuário (2026-09-14). Tela cheia (l.385-387) sem F11. §8 (l.404-417) termina em "Não resta nenhuma aberta". |
| `plan.md` | Rodada 2 (l.166-167): "`save.json` ao lado do executável, reserva na pasta do usuário". Entregável da fase (l.180-181): copiar a pasta instalada para um pendrive e confirmar que o save acompanhou, o que contradiz a decisão 77. |
| `memory.md` | Decisão 24 (l.81): "... save ao lado do executável". 74 (l.148): engine não grava disco. 76 (l.150): save estragado e pasta travada. 77 (l.151): instalado na pasta do usuário. 78 (l.152): "A casca do jogo não tem menu: o Ctrl+R do menu padrão recarregava o jogo...", sem citar o F12. "Save do jogo exportado" (l.170) não cita o instalado. Tela cheia (l.270) sem F11. Desinstalador (l.277). Pasta travada e pendrive (l.279). Nenhuma pendência sobre `userData` dividido. |
| `docs/usando/07-save.md` (l.59-70) | Tabela "Onde fica" nas l.61-66 (l.65: pasta travada vai "Na pasta do usuário, no sistema"). O parágrafo das l.68-70 explica a tabela. Nada cobre o caso em que nem a pasta do usuário aceita gravar. |

**O que o código não mostra:** que nome o Electron dá ao app no `jogo:local`, e se `ipcRenderer.send` pode lançar com uma string.

## 3. Decisões

*Especialista: decisões.*

**Travadas:**

- **Onde o save mora não muda.** Jogo em pasta ao lado do executável, instalado na pasta do usuário, pasta travada cai para a do usuário. Origem: `spec.md` §7 (2026-09-14) e decisão 77.
- **`key.trim()` em `Save.set` não muda.** Origem: o pedido.
- **A casca continua negando todas as permissões e a tela cheia continua pendente.** O F11 só é citado; não volta a funcionar, porque liberaria a tela cheia. Origem: `spec.md` §7 e `memory.md`.
- **A engine não conhece disco.** Nada dos itens 3 e 5 entra em `engine/`. Origem: CLAUDE.md §3 e decisão 74.
- **O menu continua nulo** (decisão 78). O F12 volta por `before-input-event` da janela, só com `!app.isPackaged`, dentro do bloco que já existe em `createWindow`. Sai o `autoHideMenuBar` da casca do jogo; o do editor fica.
- **A pendência de nome e `appId` por jogo fica só no `memory.md`.** O `spec.md` §8 é o índice de pendências e diz que não resta nenhuma; citar a pendência na §7 abriria outra contradição. As pendências da rodada 3 já moram no `memory.md`.
- **Item 3:** o writer expõe o pendente só para leitura; se o `flush` falha e há pendente, o `save:read` devolve o pendente, senão o disco. Interno à casca.
- **Item 6:** JSDoc diz que quem grava não deve lançar; o comportamento de `Save.flush` e o teste ficam iguais; não entra `try` no `Game`.
- **Item 6:** o comentário da l.93 de `engine/Save.ts` explica só por que `changed = false` vem depois do `write` (a mudança não se perde se o `write` lançar), sem prometer nova tentativa.
- **Mensagens em pt-BR dizem onde ocorreram** (CLAUDE.md §6), no formato da mensagem do `flush`.

**Travadas pelo usuário em 2026-09-14** (as cinco recomendações foram aceitas):

- **U1. Jogos instalados dividindo o save:** pendência da rodada 3 no `memory.md`, perto da do desinstalador: nome e `appId` únicos por jogo, tirados do projeto, porque o `userData` depende do nome do app.
- **U2. Mensagem do save só na memória:** um `console.error` em pt-BR na casca, na hora de escolher a pasta. Sem tela nem canal novo.
- **U3. Como a casca fica só na memória:** `chooseSaveFolder` devolve `null` quando o `mkdirSync` falha; o writer aceita `null`; a leitura devolve o pendente, senão o `save.json` do lado do executável (caso da decisão 76), senão `'{}'`.
- **U4. Decisão 24 do `memory.md`:** ganha só "(revista na 77)".
- **U5. Entregável da Fase 4 no `plan.md`:** o teste do pendrive passa a falar do jogo em pasta.

**Condicionadas:**

- **O `before-input-event` recebe o F12 com o menu nulo.**
  - **Experimento:** `npm run jogo:local`, janela na frente, clique no canvas, F12.
  - **Critério obrigatório:** o primeiro F12 abre as ferramentas; depois de clicar de novo no canvas, as setas movem o herói.
  - **Fora do critério:** fechar com o segundo F12. Com as ferramentas acopladas o foco pode ir para elas, e a tecla não passa pelo `before-input-event` do jogo.
  - **Se falhar:** o P-02 volta ao planejamento. O menu não volta e `globalShortcut` não entra.

**Pendentes para o usuário:** nenhuma.

## 4. Passos

*Especialista: distribuição, com a prova conferida pelo especialista de riscos.*

### P-01 — o writer expõe o pendente e aceita ficar só na memória

- **Equipe e especialista:** Electron, `stealthy-electron-save-disco`
- **Depende de:** nenhum
- **Arquivos:** `electron/game-save.cjs`, `electron/game-save.test.ts`
- **Tamanho:** M
- **O que muda:**
  - **`createSaveWriter`:** o retorno ganha acesso ao texto pendente, só para leitura (função ou getter). Com `folder === null`, não chama `path.join`, `file` fica `null`, o `flush` devolve `false` sem gravar, sem `console.error` e mantendo o pendente. O `write` continua validando com `isSaveText` nos dois casos.
  - **`readLatestSave(writer, folder, besideExecutable)`**, nova e exportada, substitui a lógica das l.82-83 do `game-main.cjs`, nesta ordem:
    1. chama `writer.flush()`;
    2. com `folder !== null` e flush dando certo, devolve `readSave(folder, besideExecutable)`;
    3. com `folder !== null` e flush falhando, devolve o pendente;
    4. com `folder === null`, devolve o pendente, se houver; senão, `readSave(besideExecutable, besideExecutable)`, que cai em `'{}'` sem arquivo.
    - Nunca chama `readSave(null, …)`.
  - **`chooseSaveFolder`:** o `mkdirSync` fica em `try`. Se falhar, sai **um** `console.error` em pt-BR com a pasta, o código do erro e o aviso de que o progresso não será guardado nesta sessão, e a função devolve `null`. O JSDoc cita o `null`.
  - **Cabeçalho (l.4-12):** ganha a frase do caso só na memória.
- **Pronto quando:**
  - [ ] `chooseSaveFolder` não lança quando o `mkdir` da pasta do usuário falha, devolve `null` e registra a mensagem em pt-BR com o caminho.
  - [ ] Com o flush falhando, a leitura devolve o pendente, não o disco mais velho.
  - [ ] Com a pasta `null`, a leitura segue a ordem pendente → `save.json` ao lado do executável → `'{}'`, e nada chama `readSave` ou `path.join` com `null`.
  - [ ] Com a pasta `null`, o `flush` não lança, não registra log e não escreve `save.json`.
  - [ ] `readLatestSave` está em `module.exports`, e o especialista devolve ao gerente os nomes exatos da função e do acesso ao pendente.
  - [ ] O cabeçalho cita o caso só na memória.
  - [ ] Os testes existentes continuam verdes sem mudar expectativa.
- **Prova:** testes (a), (b) e (c) da tabela da seção 6; `npx vitest run electron/game-save.test.ts`; reversão pelo chefe (R11).

### P-02 — a casca usa a leitura nova, abre sem pasta e devolve o F12 fora do pacote

- **Equipe e especialista:** Electron, `stealthy-electron-casca-jogo`
- **Depende de:** P-01, pelos nomes que o gerente Electron repassa
- **Arquivos:** `electron/game-main.cjs`
- **Tamanho:** M
- **O que muda:**
  - **`save:read`:** `readLatestSave` substitui `writer.flush()` + `readSave` (l.82-83), **depois** do `if (!isGameWindow(event.sender))`. O comentário das l.80-81 acompanha.
  - **Pasta `null`:** o writer é criado sem pasta; `save:write`, `before-quit` e `flushSave` do `session-end` não lançam, e `createWindow` roda.
  - **`createWindow`:** sai `autoHideMenuBar: true`. Dentro do `if (!app.isPackaged)`, entra `window.webContents.on('before-input-event', ...)` que trata só `input.type === 'keyDown' && input.key === 'F12'`, alterna as ferramentas e chama `event.preventDefault()` só nesse ramo.
  - **Comentário das l.225-226:** sem menu, somem Ctrl+R e F11; o F12 volta só fora do pacote, em `createWindow`.
- **Pronto quando:**
  - [ ] O `save:read` usa `readLatestSave`, depois do teste `isGameWindow`.
  - [ ] Nenhum caminho com `chooseSaveFolder` devolvendo `null` impede a janela de abrir.
  - [ ] O `before-input-event` fica dentro do `if (!app.isPackaged)` que já existe, trata só `keyDown` com `F12` e só nesse ramo chama `preventDefault`.
  - [ ] `autoHideMenuBar` não aparece mais em `electron/game-main.cjs`; `electron/main.cjs` intacto.
  - [ ] `npx eslint electron/game-main.cjs` limpo (o `tsc` não lê o arquivo, R6).
- **Prova:** sem teste automático; o comportamento testável está no P-01. O revisor e o gerente Electron conferem no diff a ordem no canal, o `if` e o filtro de tecla. Roteiro manual do chefe com `npm run jogo:local` (pede confirmação):
  1. trazer a janela para a frente e clicar no canvas;
  2. **obrigatório:** o F12 abre as ferramentas;
  3. **obrigatório:** clicar de novo no canvas e as setas movem o herói;
  4. **obrigatório:** o Ctrl+R não recarrega;
  5. ~~fazer um recorde, fechar e reabrir, e o recorde continua lá~~ — retirado na execução: o `examples/projeto-exemplo` não usa o save, então não há recorde para ver. O canal fica provado pelos testes de `electron/game-save.test.ts`;
  6. **opcional, não reprova:** com o foco no jogo, o segundo F12 fecha as ferramentas.
  - O item 3 (disco falhando) só é provado pelo teste (b). Recarregar com Ctrl+Shift+R não serve de prova: com o menu nulo, esse atalho também não existe.
  - No pacote, que só existe na rodada 3, a prova é a leitura do `if (!app.isPackaged)`.

### P-03 — o JSDoc de `SaveStorage.write` diz que quem grava não lança erro

- **Equipe e especialista:** Engine, `stealthy-engine-som-save`
- **Depende de:** nenhum
- **Arquivos:** `engine/Save.ts`
- **Tamanho:** P
- **O que muda:** o JSDoc de `SaveStorage.write` ganha uma frase em pt-BR: quem grava não deve lançar erro, porque o laço do jogo para. O comentário da l.93 passa a explicar só por que `changed = false` vem depois do `write`. `engine/Save.test.ts` não é tocado.
- **Pronto quando:**
  - [ ] O JSDoc diz que o método não deve lançar erro.
  - [ ] O comentário da l.93 não promete nova tentativa nem cita "próxima chamada".
  - [ ] Nenhuma assinatura muda.
- **Prova:** `npx vitest run engine/Save.test.ts` verde.

### P-04 — os tipos públicos acompanham o JSDoc

- **Equipe e especialista:** Engine, `stealthy-engine-api` (cerca inclui `public/types/stealthy/`, só por `npm run types`)
- **Depende de:** P-03
- **Arquivos:** `public/types/stealthy/Save.d.ts`, gerado
- **Tamanho:** P
- **O que muda:** roda `npm run types`, com confirmação; nada à mão.
- **Pronto quando:**
  - [ ] `npm run types:check` passa.
  - [ ] Em `public/types/`, a única mudança nova é `Save.d.ts`, restrita ao JSDoc de `write`.
- **Prova:** `npm run types:check` e o diff de `Save.d.ts`.

### P-05 — `spec.md` §7 deixa de se contradizer e cita o F11

- **Equipe e especialista:** Documentação, `stealthy-docs-spec`
- **Depende de:** P-01, P-02, P-04
- **Arquivos:** `spec.md`
- **Tamanho:** P
- **O que muda:**
  - O item "Save: ao lado do executável, para o progresso acompanhar a pasta copiada" passa a dizer: jogo em pasta ao lado do executável; instalado na pasta do usuário; pasta travada cai para a do usuário; se nem a do usuário aceita gravar, o save fica só na memória.
  - O "Formato", em "A pasta instalada pode ser copiada, inclusive para um pendrive", deixa de dar a entender que o progresso vai junto.
  - A frase "Negar toda permissão inclui tela cheia e captura do mouse" cita o F11.
  - Não entra pendência nova na §7 e a §8 não é tocada.
- **Pronto quando:**
  - [ ] Nenhuma frase da §7 diz que o save do instalado fica ao lado do executável nem que a cópia da pasta instalada leva o progresso.
  - [ ] O F11 aparece na frase de tela cheia.
  - [ ] A §7 não ganha nada que precise ir para a §8.
- **Prova:** leitura cruzada do R9.

### P-06 — `plan.md` cita o jogo instalado e corrige o entregável

- **Equipe e especialista:** Documentação, `stealthy-docs-roteiro`
- **Depende de:** P-01, P-02, P-04
- **Arquivos:** `plan.md`
- **Tamanho:** P
- **O que muda:** o item da rodada 2 "`save.json` ao lado do executável, reserva na pasta do usuário" passa a separar jogo em pasta e instalado. No "Entregável da fase", "copiar a pasta instalada para um pendrive" passa a falar do jogo em pasta (U5).
- **Pronto quando:**
  - [ ] A rodada 2 não diz mais que o save fica só ao lado do executável.
  - [ ] O entregável não pede que o save acompanhe a pasta instalada.
- **Prova:** leitura cruzada do R9.

### P-07 — `memory.md` registra as pendências e anota as decisões 24 e 78

- **Equipe e especialista:** Documentação, `stealthy-docs-memoria`
- **Depende de:** P-01, P-02, P-04
- **Arquivos:** `memory.md`
- **Tamanho:** P
- **O que muda:**
  - A pendência "O jogo exportado não tem tela cheia nem captura do mouse" cita o F11.
  - Perto de "Reconhecer o jogo instalado pelo desinstalador", entra a pendência da rodada 3: nome e `appId` únicos por jogo, tirados do projeto, porque o `userData` depende do nome do app (U1).
  - Entra a nota de que, se a pasta do usuário não puder ser criada, o save segue só na memória, com mensagem no console.
  - O item "Save do jogo exportado (Fase 4)" cita o jogo instalado.
  - A decisão 24 ganha "(revista na 77)" (U4) e a decisão 78 ganha "(o F12 volta só fora do pacote, PL-4-01)", sem reescrever nenhuma das duas.
- **Pronto quando:**
  - [ ] Estão lá o F11, a pendência de nome e `appId` e a nota do save só na memória.
  - [ ] O item "Save do jogo exportado" cita o instalado.
  - [ ] As decisões 24 e 78 têm as notas.
- **Prova:** leitura cruzada do R9.

### P-08 — `docs/usando/07-save.md` cita o save só na memória

- **Equipe e especialista:** Documentação, `stealthy-docs-usuario`
- **Depende de:** P-01, P-02
- **Arquivos:** `docs/usando/07-save.md`
- **Tamanho:** P
- **O que muda:** uma frase logo depois do parágrafo que começa com "Ao lado do executável, o progresso acompanha a pasta do jogo copiada" (hoje l.68-70, que explica a tabela "Onde fica"). Ela diz que, se nem o lado do executável nem a pasta do usuário aceitarem gravar, o jogo segue normalmente, mas o progresso dura só aquela sessão. Sem caminho de pasta, sem texto literal do console, sem código.
- **Pronto quando:**
  - [ ] A frase existe nesse ponto.
  - [ ] Não contradiz a tabela nem o `spec.md` §7 do P-05.
- **Prova:** leitura cruzada do R9, com os testes (a) e (c) do P-01.

## 5. Distribuição em ondas

*Especialista: distribuição.*

| Equipe | Onda | Passos | Especialistas | Arquivos |
|---|---|---|---|---|
| Electron | 1 | P-01 | `save-disco` | `electron/game-save.cjs`, `electron/game-save.test.ts` |
| Electron | 2 | P-02 | `casca-jogo` | `electron/game-main.cjs` |
| Engine | 1 | P-03 | `som-save` | `engine/Save.ts` |
| Engine | 2 | P-04 | `api` | `public/types/stealthy/Save.d.ts` |
| Documentação | 1 | P-05, P-06, P-07, P-08 | `spec`, `roteiro`, `memoria`, `usuario` | `spec.md`, `plan.md`, `memory.md`, `docs/usando/07-save.md` |

- Engine e Electron podem rodar em paralelo: não dividem arquivo.
- Electron em duas ondas: o gerente passa ao `casca-jogo` os nomes que o `save-disco` devolveu.
- Engine em duas ondas: os tipos só são regenerados depois do JSDoc.
- Documentação entra depois das duas equipes de código.
- **Chefe** (não escreve arquivo do plano):
  1. `npm run check`;
  2. a prova por reversão do P-01, por `Edit` pontual confirmado (R11);
  3. o roteiro manual do P-02 no `jogo:local`;
  4. `git status` para conferir as cercas;
  5. antes de disparar a auditoria, gerar o diff com o `git diff` dos arquivos modificados mais um `git diff --no-index` de cada arquivo `??`, e conferir que a contagem de arquivos do diff bate com o `git status` (R10).

A auditoria independente fecha a execução.

## 6. Riscos

*Especialista: riscos e prova.*

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| **R1. O pendente devolvido chega de outra origem.** O perigo real é a leitura ir para antes do `isGameWindow`. | baixa | alto | Só o `write` escreve o pendente (já validado por `isSaveText`); o acesso exposto é só leitura; no P-02 a leitura fica depois do teste de janela, conferida no diff. Teste (b). |
| **R2. O teste do item 3 não reproduz o bug.** Sem save velho no lado do executável, a reversão daria `'{}'`. | média | médio | Montagem obrigatória do teste (b), com `{"recorde":1}` no lado do executável e `createSaveWriter(user, 60_000)`, para o timer não gravar antes da leitura. |
| **R3. O modo só memória lança ou enche o log.** `path.join(null)` lança `TypeError`; o timer chamaria o `flush` a cada meio segundo. | alta sem ramo explícito | alto | P-01: um único `console.error` em `chooseSaveFolder`; com pasta `null`, `flush` devolve `false` sem log; leitura na ordem da U3. `before-quit` e `session-end` herdam. Testes (a) e (c). |
| **R4. Simular o `mkdir` falhando no Windows.** | baixa | médio | Truque já usado no teste: `user = path.join(workspace, 'arquivo.txt', 'usuario')`, com `arquivo.txt` sendo arquivo; `beside` travado igual. O teste confere a mensagem pelo trecho fixo e pelo caminho, sem o código do erro. |
| **R5. O F12 alterna duas vezes, engole teclas ou vaza para o pacote.** | média | alto no pacote | Filtro só `keyDown` + `F12`, `preventDefault` só nesse ramo, registro dentro do `if (!app.isPackaged)`, conferidos no diff; roteiro manual confere as setas. |
| **R6. Não há prova automática do F12.** `game-main.cjs` fica fora do Vitest e do `tsc`. | alta | médio | Roteiro manual do chefe; no pacote, leitura do `if`; `eslint` no P-02. |
| **R7. O `types:check` falha.** | média | baixo | P-04 regenera depois do P-03; `npm run check` do chefe confere de novo. |
| **R8. JSDoc e comentário de `Save.flush` se contradizem.** | média | baixo | P-03 reescreve o comentário da l.93; o revisor Engine confere que explica só a ordem das linhas e não contradiz o JSDoc. |
| **R9. As fontes divergem sobre o save e os atalhos.** | alta sem conferência | médio | O revisor de Documentação lê juntos `spec.md` §7 e §8, `plan.md`, `memory.md`, `docs/usando/07-save.md` e o cabeçalho de `electron/game-save.cjs`. Busca `ao lado do execut`, `pendrive`, `memória`, `F11` e `F12` nos quatro `.md`. Cada ocorrência deve falar só do jogo em pasta, ou ser histórica e apontar para a decisão 77; as decisões 24 e 78 conferidas contra o P-02. |
| **R10. A auditoria recebe um diff sem os arquivos novos.** Vários arquivos centrais da rodada 2 estão como `??`. | alta | alto | Tarefa 5 do chefe na seção 5. O diff cobre a rodada 2 inteira mais este plano, porque sem commit não dá para separar. |
| **R11. A prova por reversão suja o working tree.** | média | alto | Reversão por `Edit` pontual e confirmado, uma de cada vez (tirar o `try`, voltar a leitura para `readSave`, tirar o ramo `null`), rodando o teste e restaurando com outro `Edit`. **Nada de** `git checkout`, `git stash` ou `git restore`. No fim, `npm run check` verde e diff igual ao de antes. |
| **R13. `docs/usando/07-save.md` fica incompleto depois do P-01.** | alta sem passo | médio | P-08. |

**Testes que o P-01 entrega:**

| Teste | Montagem | Espera | Reversão que o faz falhar |
|---|---|---|---|
| (a) pasta do usuário não pode ser criada | `beside` e `user` sob `arquivo.txt`, que é arquivo; `console.error` espionado | `chooseSaveFolder` não lança, devolve `null`, loga 1 vez com o caminho de `user` | tirar o `try` do `mkdirSync` |
| (b) flush falha e a leitura devolve o pendente | `save.json` = `{"recorde":1}` em `beside`; `createSaveWriter(user, 60_000)`; pasta do usuário criada e removida com `rmSync`; `write('{"recorde":9}')`; `readLatestSave` | leitura dá `{"recorde":9}`; com a pasta recriada, `flush()` dá `true` e o disco fica com `{"recorde":9}` | voltar para `flush()` seguido de `readSave`, que dá `{"recorde":1}` |
| (c) writer sem pasta | `createSaveWriter(null, 60_000)`; `beside` com `{"fase":3}`; `console.error` espionado | ler antes de gravar dá `{"fase":3}`; depois de `write('{"fase":4}')`, dois `flush()` dão `false` sem lançar e sem log; leitura dá `{"fase":4}`; nenhum `save.json` novo | tirar o ramo `null` (volta o `TypeError`) |

**Trechos de código em docs:** não se aplica; nenhum passo põe código em `.md`. Se alguém puser, vale a regra do arquivo temporário em `examples/`.

**O que sobra:**
- O save único entre jogos instalados fica aberto até a rodada 3.
- Quem joga o pacote não vê a mensagem do só memória; perde o progresso da sessão sem aviso na tela.
- O F12 é provado só à mão fora do pacote e só por leitura dentro dele.
- Com o foco nas ferramentas, o F12 do jogo não as fecha; fecha o atalho delas.
- Não há prova de que `ipcRenderer.send` não lança com string; se lançar, o `GameLoop` para.
- O teste "quando quem grava falha" de `engine/Save.test.ts` continua descrevendo uma nova tentativa que o `Game` não faz; o JSDoc só esclarece.
- A contradição anterior entre `spec.md` §7 e §8 sobre decisões em aberto continua.

## 7. Endurecimento

*Revisor base e gerente de Planejamento; consolidação final pelo chefe.*

A volta 1 teve 11 achados, tratados pelos especialistas na volta 2. A volta 2 teve 8, e o workflow parou no limite de 2 voltas. Por escolha do usuário, o chefe consolidou esses 8 sem mudar escopo nem decisões. A gravidade abaixo é do chefe, porque o revisor não a atribuiu.

| Gravidade | Seção | Problema | Como foi resolvido |
|---|---|---|---|
| alta | 5 e 6 | A mitigação do R10 (diff sem os arquivos `??`) não estava nas tarefas do chefe. | Tarefa 5 do chefe na seção 5. |
| média | 4 | O passo manual "o recorde sobrevive a um Ctrl+Shift+R" não prova nada: com o menu nulo, nada recarrega. | Trocado por fechar e reabrir o `jogo:local` com o mesmo `STEALTHY_GAME_SAVE_DIR`; dito que o item 3 só é provado pelo teste (b). |
| média | 3, 4 e 6 | Fechar as ferramentas com o segundo F12 era obrigatório na seção 3 e no P-02, e opcional na seção 6. | Unificado pela seção 6: opcional, não reprova. |
| média | 4 e 6 | O P-01 não pedia `readLatestSave` em `module.exports`, e o teste (b) não fixava atraso longo. | Critério novo no P-01; teste (b) com `createSaveWriter(user, 60_000)`. |
| média | 1 a 6 | Blocos de conversa entre especialistas contradiziam o plano atual (P-08 "a escolher", linhas já corrigidas, R7 antigo). | Blocos removidos. |
| baixa | todas | Estrutura fora do MODELO: cabeçalho dentro da seção 1, títulos repetidos. | Cabeçalho no topo, um título por seção. |
| baixa | 1, 2 e 4 | Três pontos de inserção diferentes para a frase de `07-save.md`, e a seção 2 dizia que nenhum item mudava o arquivo. | Fixado depois do parágrafo das l.68-70; seção 2 corrigida. |
| baixa | 4 e 6 | A decisão 78 do `memory.md` ficaria incompleta com o F12 de volta. | Nota na decisão 78 no P-07; F12 incluído na busca do R9. |

Com as cinco decisões fechadas pelo usuário, saíram as variantes e as pendentes. Não resta `bloqueia` nem `alta` aberto.

## 8. Histórico

- 2026-09-14 — pedido registrado; o workflow `planejamento` falhou duas vezes com "agent type not found", antes de rodar qualquer agente.
- 2026-09-14 — workflow `planejamento` rodado numa sessão nova (19 agentes); parou no limite de 2 voltas com 8 achados do revisor base.
- 2026-09-14 — usuário escolheu consolidar os achados pelo chefe e aceitou as recomendações das 5 decisões pendentes; plano endurecido.
- 2026-09-14 — usuário aprovou o plano e a execução; disparadas as equipes Electron e Engine.
- 2026-09-14 — Engine (P-03, P-04), Electron (P-01, P-02) e Documentação (P-05 a P-08) aprovadas sem voltas. `npm run check` verde antes e depois da Documentação (388 testes). Prova por reversão: (a) falhou com `ENOTDIR`, (b) recebeu `{"recorde":1}`, (c) falhou com `TypeError`; arquivos restaurados com hash idêntico. `git status` sem arquivo fora das cercas; diff da auditoria com os mesmos 34 arquivos do `git status`.
- 2026-09-14 — condicionada do F12 e roteiro manual do P-02 conferidos pelo usuário: F12 abre as ferramentas, as setas movem o herói, Ctrl+R com as ferramentas fechadas não recarrega (com as ferramentas abertas recarrega, pelo atalho delas; aceito como atalho de desenvolvimento). Passo 5 retirado (ver P-02). O usuário quer manter os atalhos e, mais adiante, botões equivalentes e uma HUD de engine.
- 2026-09-14 — auditoria independente: APROVADO COM ATENÇÕES, 0 bloqueios, 5 importantes, 21 menores. Aviso: o diff e o commit levam a rodada 2 inteira, que é mudança significativa (API pública de save, canais `save:read`/`save:write`, preload e módulo novos, blocos) e não tem plano próprio em `planos/`; este plano cobre só o delta do PL-4-01.
