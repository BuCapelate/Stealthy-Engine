# PL-4-02 — achados da auditoria do PL-4-01 (save da rodada 2 da Fase 4)

- **Estado:** executado
- **Pedido:** resolver os achados da auditoria do PL-4-01 antes do commit da rodada 2 da Fase 4: 3 obrigatórios e os 14 menores escolhidos pelo usuário (2026-09-14). As decisões do usuário estão em T-1 a T-6.
- **Criado em:** 2026-09-14 · **Aprovado em:** 2026-09-14 · **Executado em:** 2026-09-22
- **Fase:** 4, rodada 2 (save)
- **Mudança significativa (CLAUDE.md §7):** não. Nenhum canal IPC, export, módulo ou dependência novo; `module.exports` de `electron/game-save.cjs` e `electron/game-main.cjs` ficam iguais (T-6). O writer ganha o membro interno `markUnread` e, conforme C-1, funções internas ganham parâmetros opcionais. Na API pública da engine muda só a ordem interna de `stop`/`afterFrame` e o JSDoc de `stop`, com `Game.d.ts` regenerado.

---

## 1. Objetivo e limites

**Objetivo:** fechar os 3 obrigatórios e os 14 menores aceitos da auditoria do `PL-4-01` antes do commit da rodada 2 da Fase 4.

**Dentro:**

- **Leitura que falha.** Hoje, em `electron/game-save.cjs` → `readSaveFile` (l.96-113), o `catch` devolve `EMPTY` sem log. A falha de leitura passa a ser separada do arquivo estragado; contrato em T-1 e T-2 da seção 3.
- **Caminho feliz de `readLatestSave`.** Um teste novo em `electron/game-save.test.ts` (obrigatório 2 do pedido).
- **Estado no `memory.md`.** O "Estado atual" passa a dizer:
  - o `PL-4-01` foi executado em 2026-09-14;
  - a auditoria saiu com atenções;
  - o `PL-4-02` está aberto;
  - a rodada 2 segue sem commit.

  O "Estado atual" também aponta para as pendências registradas, e o histórico ganha uma entrada datada.
- **Menores aceitos.** Entram 1, 2, 3, 4, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20 e 21. Cada um fica só no recorte que o usuário deu, descrito em T-3 da seção 3.
- **Registro no `memory.md`.** Os menores 5, 6, 7, 8, 9 e 15 entram como pendência (T-4). A rodada 2 sem plano próprio fica registrada (T-5).

**Fora:**

- Os menores 5, 6, 7, 8, 9 e 15 como código.
- Plano retroativo da rodada 2.
- `CLAUDE.md` §2, que vai para o plano do esquema da empresa.
- Botões equivalentes aos atalhos, HUD de engine e qualquer mudança nos atalhos de teclado.
- Aviso na janela do jogo, seja do limite de 1 MB, seja da leitura que falhou.
- Mudanças em `electron/game-main.cjs`, no `module.exports` de `electron/game-save.cjs` (l.201-208) e na assinatura da API pública da engine.

**Aceite:**

- `npm run check` verde.
- Os testes novos ficam vermelhos quando se desfaz o que cada um cobre, na forma descrita na seção 6 e no P-05. Há dois casos:
  - **Desfazendo a correção deste plano:** os testes da leitura que falha (a marca, a cópia e o log) e o do U+FEFF.
  - **Desfazendo código que já existe:**
    - o teste do menor 14, com o `try` em volta do `renameSync` de `readSaveFile`;
    - os das chaves vazias em `blocks/`, com `setVariable` em `saveKeysOf` e a recursão de `multiply` em `saveKeysOfValue` (`blocks/generate.ts` l.135-160);
    - o do caminho feliz, com o `flush` e a releitura do disco em `readLatestSave` (l.194-199).
- O "Estado atual" do `memory.md` deixa de dizer que o `PL-4-01` precisa ser escrito numa sessão nova (hoje l.36-37).
- Só mudam os arquivos listados na seção 4, pela referência de hashes (seção 6, Prova geral).

## 2. Código conferido

Tudo o que está abaixo foi aberto e lido no estado atual do working tree. O experimento do espião sobre `node:fs` **não foi rodado**, porque esta leitura não executa comandos. O que está escrito sobre ele vem do código, não de execução.

| Arquivo / símbolo | Constatado |
|---|---|
| `electron/game-save.cjs` → `readSaveFile(file)` (l.96-113) | Se `existsSync` dá falso, a função devolve `null`. `statSync(file).size > MAX_SAVE_BYTES` e `readFileSync(file, 'utf8')` ficam no mesmo `try`, e o `catch` devolve `EMPTY` (`'{}'`, l.27) sem log e sem `error.code`. Texto grande demais ou reprovado por `isSaveText` vai para `renameSync(file, corruptPath(path.dirname(file)))`. Se o rename falhar, o `catch` não loga nada (l.109-111) e a função devolve `EMPTY`. Hoje a falha de leitura e o arquivo estragado dão o mesmo retorno, e ninguém fica sabendo da falha. A função recebe só `file` e não enxerga o writer. Não há remoção de U+FEFF: `readFileSync` com `'utf8'` mantém o BOM, `JSON.parse` falha, e hoje um save com BOM vai para `save.corrompido*.json`. |
| `electron/game-save.cjs` → `isSaveText(text)` (l.73-81) | Aceita string de até `MAX_SAVE_BYTES` bytes cujo JSON seja objeto e não lista. É chamada por `readSaveFile` (l.105) e por `write` (l.173). |
| `electron/game-save.cjs` → `corruptPath(folder)` (l.84-90) | Devolve o primeiro nome livre por `existsSync`: `save.corrompido.json`, depois `save.corrompido-2.json` e assim por diante. Não é exportada. O nome sai de `CORRUPT_NAME` (l.16). |
| `electron/game-save.cjs` → `readSave(folder, besideExecutable)` (l.120-126) | Lê `folder/save.json`. Só cai para o save ao lado do executável quando `readSaveFile` devolve `null` (o arquivo não existe) e `folder !== besideExecutable`. Como a falha de leitura devolve `EMPTY`, que não é `null`, **hoje um save preso na pasta do usuário já não faz a leitura cair para o de lá**. O caso em que o arquivo da pasta do usuário não existe e quem falha é a leitura do save ao lado do executável está coberto em T-2.2. |
| `electron/game-save.cjs` → `writeSaveFile(file, text)` (l.129-138) | Grava em `${file}.tmp` e depois faz `renameSync` para `file`. Na falha, apaga o temporário com `rmSync(..., { force: true })` e relança o erro. |
| `electron/game-save.cjs` → `createSaveWriter(folder, delayMs)` (l.145-188) | Sem pasta, `file` é `null`. Com pasta, é `path.join(folder, SAVE_FILE)`. `flush` (l.150-170), nesta ordem: limpa o timer, devolve `false` sem `file` e devolve `true` sem `pending`. Depois guarda `text`, zera `pending`, chama `writeSaveFile` e devolve `true`. No `catch`, repõe `pending` se ainda for `null`, loga `Não deu para gravar o save em ${file} (${error.code ?? error.message})` e devolve `false`. O timer chama `flush` e ignora o retorno. `write` (l.172-178) só agenda timer novo quando `timer === null`. Por isso um pendente mantido depois de uma falha volta a ser gravado no próximo `write` ou `flush`. O writer expõe `write`, `flush`, `file` e o getter `pendingText`, e **não tem marca de "não lido"**. Só conhece `folder` pela closure, e é esse o argumento de que `corruptPath` precisa. |
| `electron/game-save.cjs` → mensagem de `write` (l.174) | `` `O save recusado não é um JSON de objeto de até ${MAX_SAVE_BYTES} bytes.` `` não diz onde ocorreu. O teste confere o trecho `'O save recusado'` (`game-save.test.ts` l.182). |
| `electron/game-save.cjs` → `readLatestSave(writer, folder, besideExecutable)` (l.194-199) | Primeiro chama `writer.flush()`. Com pasta, devolve `readSave(folder, beside)` se o flush deu `true` e `writer.pendingText` se deu `false`. Sem pasta, devolve `writer.pendingText ?? readSave(beside, beside)`. É **o único ponto do módulo em que a leitura e o writer se encontram**. Na primeira `save:read` não há pendente: o flush devolve `true` e só depois vem a leitura. Então uma marca posta nessa leitura vale para o flush seguinte. |
| `electron/game-save.cjs` → caminhos para a falha de leitura chegar à marca (sem escolher um) | (a) **Retorno:** `readSaveFile` passa a devolver algo que distingue "não lido" de `EMPTY`, `readSave` repassa e `readLatestSave` marca o writer. `readSave` é exportada, e os testes das l.72-121 conferem que ela devolve string. (b) **Callback:** `readSave` e `readSaveFile` recebem uma função chamada na falha, e `readLatestSave` passa uma que marca o writer. Quem chama sem callback continua recebendo `EMPTY`. (c) **Método do writer:** o writer ganha algo como `markUnread()`, que `readLatestSave` chama a partir de (a) ou (b). Sozinho não resolve, porque `readSaveFile` continua sem enxergar o writer. Nas três, `game-main.cjs` não muda, porque só chama `readLatestSave`. |
| `electron/game-save.cjs` → `module.exports` (l.201-208) | Exporta `MAX_SAVE_BYTES`, `SAVE_FILE`, `chooseSaveFolder`, `createSaveWriter`, `readLatestSave` e `readSave`. Não exporta `corruptPath`, `readSaveFile`, `writeSaveFile` nem `isSaveText`. O módulo faz `const fs = require('node:fs')` (l.1) e chama `fs.x` na hora de cada chamada, sem desestruturar. |
| `electron/game-main.cjs` → `registerSaveChannels` (l.70-98) | Importa só `chooseSaveFolder`, `createSaveWriter` e `readLatestSave` (l.8). `save:read` devolve `readLatestSave(writer, folder, beside)` (l.83). `save:write` chama `writer.write` num `try` que loga `error.message` (l.88-92). O `before-quit` chama `writer.flush()` (l.96). A função devolve `writer.flush`, usado no `session-end` (l.241). Nenhum desses pontos lê o retorno do flush. |
| `electron/game-save.test.ts` | Importa `save from './game-save.cjs'` (l.6). De `node:fs`, usa imports nomeados (l.2), sem `import fs from 'node:fs'`. O `afterEach` (l.30-32) só apaga o workspace e não chama `vi.restoreAllMocks()`. Há `quiet.mockRestore()` soltos nas l.66, 163, 202 e 220. Nenhum teste espiona `fs`. Os estragados só são testados em pasta gravável (l.80-107). Não existe teste do caminho feliz de `readLatestSave`: os dois testes de `describe('ler o mais novo')` (l.188-222) cobrem a gravação que falhou e o writer sem pasta. O tipo do writer vem do `.cjs` por inferência (`tsconfig.json` com `allowJs: true`, l.5), e não há `.d.ts` do módulo. Por isso um membro novo no writer aparece no teste sem declaração. |
| Espião sobre `node:fs` (experimento, não rodado) | Pelo código, `vi.spyOn(fs, 'readFileSync')` sobre `import fs from 'node:fs'` troca a propriedade do mesmo objeto que o `require('node:fs')` do `.cjs` devolve, e o `.cjs` lê `fs.readFileSync` na hora da chamada. Então deve alcançar. Duas coisas não estão confirmadas: se o Vitest ^5 carrega o `.cjs` com o `require` nativo, e se os imports nomeados do próprio teste (l.2) também passam a ver o espião, o que quebraria os `readFileSync` de conferência. Esses dois pontos são o critério do experimento. |
| `vitest.config.mts` | `environment: 'node'`, e `electron/**/*.test.ts` está no `include` (l.14). |
| `package.json` → scripts | `check` roda `vendor`, `typecheck`, `lint`, `types:check` e `test` (l.16). `types` é `node tools/generate-types.mjs` (l.20), e `types:check` roda o mesmo script com `--check` (l.21). |
| `engine/Game.ts` → `afterFrame` (l.78-81) | Chama `this.save.flush()` e depois `this.notify()`. Se `storage.write` lançar, o `notify` daquele quadro não roda. |
| `engine/Game.ts` → `stop()` (l.90-97) | Chama `loop.stop()`, **`save.flush()` na 2ª linha**, `input.dispose()`, `sound.stopAll()` e `listeners.clear()`. Se o flush lançar, o teclado, o som e os inscritos não são soltos. O JSDoc da l.90 passa de 100 colunas. |
| `engine/GameLoop.ts` → `onFrame` (l.79-95) | Chama `this.options.draw()` e `this.options.afterFrame?.(elapsed)` (l.91-92). Só depois pede o próximo quadro com `requestAnimationFrame(this.onFrame)` (l.94), sem `try`. Se `afterFrame` lançar, o próximo quadro não é pedido e o laço para. |
| `public/types/stealthy/Game.d.ts` l.43 | Tem o mesmo JSDoc de `stop`. É gerado por `tools/generate-types.mjs` e conferido por `types:check`. |
| `app/state/useGame.ts` → `useGame` (l.13-20) | O `subscribe` da l.16 repassa `notify` a `game.subscribe`. A leitura é `selector(game)` via `useSyncExternalStore`. Lê estado do jogo, não o disco. |
| `app/state/Anchored.tsx` → `follow` (l.44-59) | Lê `to.x`, `to.y`, `game.camera.x`, `game.camera.y` e `scale`, e escreve `element.style.transform`. Entra por `game.subscribe(follow)` (l.59). Não lê o save. |
| `app/jogo/page.tsx` → `saveStorage()` (l.77-85) | Sem `window.stealthyGame?.save`, devolve `undefined`. Com a ponte, `read` é `JSON.parse(bridge.read())` (l.82) e `write` é `bridge.write(JSON.stringify(values))` (l.83). O `write` não tem `try`, então um erro da ponte sobe para quem chamou. |
| `engine/Save.ts` → `isEmpty` (l.99-102) | `for (const _ in this.values) return false`. |
| `engine/Save.test.ts` l.135-154 | `describe('quando quem grava falha')` e `test('a mudança continua pendente, e a próxima chamada tenta de novo')`. O teste chama `save.flush()` duas vezes, com o `write` lançando na primeira. |
| `blocks/generate.ts` → `saveKeysOfValue` (l.135-144), `saveKeysOf` (l.147-160), `validate` (l.163-198) | `saveKeysOf` cobre `move` (x e y), `setVariable` (`to`), `changeVariable` e `saveSet`. O `multiply` entra por `saveKeysOfValue`. Em `validate`, a checagem de variável declarada (l.183-185) **vem antes** da de chave vazia (l.188-190). Por isso um teste com `setVariable` precisa declarar a variável, senão falha por "é usada, mas não foi criada". A mensagem sai como `Coisa: um bloco de save está sem nome.`, pelo `fail` (l.170-172). |
| `blocks/generate.test.ts` | Não tem nenhum teste de save. Os ajudantes `number`, `times` (l.13-15) e `script()` (l.44-48, nome `Coisa`) ficam no topo. O ajudante `message`, que confere `BlockError`, é local ao `describe('nome que não vira código')` (l.248-318). `saveGet` é `{ kind: 'saveGet', key, fallback }` (`blocks/model.ts` l.17). A chave vazia em `saveSet` já é testada em `blocks/fromWorkspace.test.ts` l.280-292. |
| `app/project/saveBlocks.test.ts` | O comentário das l.10-14 diz que o código gerado "passa pelo compilador de verdade e roda contra a engine". O teste da l.46, `'compila sem problema nenhum'`, só confere que `registry.check()` dá `[]`. |
| `docs/usando/07-save.md` | Em "Onde fica" (l.59-76), o save estragado aparece nas l.75-76 ("guardado à parte, como `save.corrompido.json`..."). O arquivo não fala do limite de 1 MB nem da leitura que falha. |
| `spec.md` §7 → Save (l.396-406) | Diz "Save estragado é posto de lado sem cobrir um anterior, e o jogo começa do zero" (l.404-405). Não fala da leitura que falha. |
| `plan.md` l.162 | `### Rodada 2 — Save ✅ (2026-09-13)`. |
| `planos/PL-4-01-achados-do-save.md` → cabeçalho (l.3-5) e Histórico (l.354-362) | O cabeçalho diz `**Estado:** executado` (l.3) e traz as datas de criação, aprovação e execução, todas 2026-09-14 (l.5). No Histórico, as l.359-362 registram a aprovação, as equipes aprovadas com `npm run check` e a prova por reversão, a conferência do F12 pelo usuário e o veredito da auditoria (APROVADO COM ATENÇÕES, 0 bloqueios, 5 importantes, 21 menores). A l.362 avisa que a rodada 2 não tem plano próprio. Essas linhas mostram que o estado, o "Executado em" e o histórico do `PL-4-01` foram preenchidos só depois do gate e da auditoria. |
| `memory.md` → Estado atual (l.6-38) | As l.8-10 apontam para `.claude/como-trabalhamos.md` sem dizer que o arquivo é local. As l.33-38 dizem que o `PL-4-01` "ainda precisa ser escrito pelo workflow `planejamento` numa sessão nova". |
| `memory.md` → Decisões consolidadas (l.52 em diante) | O subtítulo datado segue um padrão: um parágrafo com a data em negrito e, logo depois, um cabeçalho de tabela novo (l.54-57, 83-87, 97-100, 107-110). As decisões 73-78 (l.147-152) ficam no meio de uma tabela contínua, entre a 72 e a 79-81. Para ganharem subtítulo, a tabela precisa fechar antes da 73 e reabrir depois da 78. A decisão 78 (l.152) junta três coisas: o menu e o Ctrl+R, a leitura que grava antes o pendente e a nota do F12. |
| `memory.md` → pendências de save (l.276-288) | Ficam dentro de `## Pendências conhecidas do editor` (l.249). A última (l.286-288) é a do save só na memória. A seção `## Pendências` (l.331-334) é só um índice. |
| `memory.md` → Histórico (l.336 em diante) | As l.356-361 são da Fase 1, e não do `PL-4-01`. A entrada `2026-09-13/14` da rodada 2 está nas l.428-433. As últimas entradas são de 2026-09-14 (l.435-445) e não registram o `PL-4-01` executado. |


## 3. Decisões

**Travadas**

**T-1. A leitura que falha** (usuário, 2026-09-14). O contrato só é descrito aqui.

- *Falha de leitura* é quando `fs.statSync` ou `fs.readFileSync` lança dentro de `readSaveFile` (`electron/game-save.cjs` l.96-113).
  - Grava um log em pt-BR com o caminho e o `error.code`, ou o `error.message` quando não há código. O formato é o mesmo do log de `flush` (l.165-167).
  - Põe uma marca de "não lido" no writer.
  - A leitura devolve `EMPTY` e não chama `renameSync`. O arquivo continua onde está.
- *Arquivo estragado* segue como hoje e vai para `corruptPath`. É o JSON inválido, o arquivo com `statSync(file).size > MAX_SAVE_BYTES` e o JSON que não é objeto.
- A marca **só sai dentro do `flush`**, depois que a cópia do original deu certo ou deu `ENOENT` (o arquivo sumiu). **Nenhuma leitura tira a marca**, nem um `save:read` que dá certo depois.
- Ordem do `flush`:
  1. Limpa o timer.
  2. Sem pasta, devolve `false`.
  3. Sem pendente, devolve `true`.
  4. Com marca, chama `copyFileSync(file, corruptPath(folder), COPYFILE_EXCL)`.
     - Se der certo, tira a marca.
     - Se der `ENOENT`, tira a marca e segue.
     - Se der outro erro, não grava. Mantém o pendente e a marca, grava um log em pt-BR com `file` e o código e devolve `false`.
  5. Segue a gravação de hoje (l.156-169).
- A marca sai antes de `writeSaveFile`. Por isso sai no máximo uma cópia por arquivo não lido, mesmo que a troca do `.tmp` falhe em vários flushes seguidos.
- A cópia recebe o nome de `corruptPath`, o mesmo do save estragado.
- Com o save da pasta do usuário preso, a leitura não cai para o save ao lado do executável. Isso já vale hoje, porque a falha devolve `EMPTY` e não `null` (l.122), e continua valendo.
- A doc registra que a cópia `save.corrompido*` pode ser de um save que estava bom. Em quais arquivos isso fica escrito é a U-1.

**T-2. Pontos que o contrato deixa abertos, fechados como consequência técnica**

1. **Como a falha chega ao writer.**
   - `readSaveFile(file, onUnreadable)` e `readSave(folder, besideExecutable, onUnreadable)` ganham um parâmetro opcional, que a leitura que falha chama.
   - O writer ganha o membro `markUnread()`, que liga a marca guardada na closure.
   - `readLatestSave` passa `writer.markUnread` para `readSave`.
   - Não mudam o `module.exports` (o membro fica no objeto do writer), nem `electron/game-main.cjs`, que só chama `readLatestSave` (l.83).
   - Quem chama `readSave` sem callback continua recebendo `EMPTY`, e os testes das l.72-121 seguem valendo.
   - Descartada: mudar o retorno de `readSaveFile` para distinguir "não lido", porque isso altera o que a `readSave` exportada devolve.
2. **Falha no save ao lado do executável quando a pasta é a do usuário.** Grava o log e **não** marca.
   - `readSave` passa `onUnreadable` só para a leitura de `folder/save.json` (l.121), e não para a de `besideExecutable` (l.125).
   - O writer nunca grava ao lado do executável, então o arquivo preso ali não corre risco.
   - Uma marca ali faria o `flush` copiar o `save.json` da pasta do usuário, que não existe. A cópia daria `ENOENT` e a marca sairia sem efeito.
   - Sem pasta (`folder === null`), `readLatestSave` também não passa callback, porque não há `file` a proteger.
3. **`readLatestSave` com marca e pendente.** Quando a cópia falha, o `flush` devolve `false` e `readLatestSave` devolve `writer.pendingText`. É o ramo de hoje (l.196), e `readLatestSave` não muda nisso.
   - Com marca e sem pendente, o `flush` devolve `true` e a leitura vai ao disco de novo.
   - Se a leitura agora der certo, devolve o save bom e a marca fica.
   - Na próxima gravação, esse save bom vai para a cópia antes de ser sobrescrito.
4. **BOM (menor 11).**
   - Em `readSaveFile`, logo depois do `readFileSync` e antes de `isSaveText`, sai um U+FEFF inicial, se houver. A função devolve o texto sem ele.
   - `write` (l.172-178) não muda, então um texto com BOM vindo do renderer continua recusado.
   - O limite de tamanho da leitura continua sendo checado pelo `statSync`, sobre os bytes do arquivo com o BOM incluído.

**T-3. Os 14 menores que entram, no recorte do usuário** (2026-09-14)

- **1, 2 e 3.** Em `engine/Game.ts`:
  - `this.save.flush()` passa a ser a última linha de `stop()`;
  - `afterFrame` chama `this.notify()` antes de `this.save.flush()`;
  - o JSDoc de `stop` fica numa linha de até 100 colunas, indentação incluída, e descreve a nova ordem.

  Depois, `npm run types` regenera `public/types/stealthy/Game.d.ts`.
- **4.** Em `engine/Save.ts` l.100, `_` vira `key`.
- **10.**
  - Uma frase sobre o limite de 1 MB em `docs/usando/07-save.md`.
  - A mensagem da l.174 de `game-save.cjs` passa a dizer onde ocorreu: o `file` do writer, ou que o save está só na memória quando `file` é `null`. O início `O save recusado` fica, porque o teste da l.182 confere esse trecho.
  - Nenhum aviso na janela.
- **11.** Como em T-2.4, com teste: um `save.json` com BOM volta sem o BOM e não gera `save.corrompido.json`.
- **12.** Só testes em `blocks/`: chave vazia em `saveGet` dentro de `setVariable` e dentro de `multiply` num `move`. O teste com `setVariable` declara a variável, porque em `blocks/generate.ts` a checagem de variável criada (l.183-185) vem antes da checagem de chave vazia (l.188-190).
- **13.** `afterEach` com `vi.restoreAllMocks()` em `electron/game-save.test.ts`, chamado antes do `rmSync` do workspace. Saem os `quiet.mockRestore()` das l.66, 163, 202 e 220.
- **14.** Teste de save estragado numa pasta onde o rename não dá certo. A leitura devolve `'{}'`, não lança, e o `save.json` fica. O rename que falha é simulado pela forma que C-1 decidir, filtrado pelo destino `save.corrompido*` (T-3.14 é a referência deste recorte).
- **16.** Em `app/project/saveBlocks.test.ts`, só o título do teste `'compila sem problema nenhum'` e o comentário das l.10-14. Os dois passam a dizer só o que o teste confere: `registry.check()` sem problemas.
- **17.** Só o título do teste de `engine/Save.test.ts` l.135-154, para dizer que o próximo `flush` tenta de novo.
- **18.** Subtítulo datado para as decisões 73-78 do `memory.md`, no padrão das l.54-57.
  - Fecha a tabela depois da 72.
  - Põe um parágrafo com a data em negrito, **2026-09-13/14**. É a mesma data que o histórico dá à rodada 2 (l.428), de onde vêm essas decisões. O pedido não dá a data do subtítulo, e o menor 21 só fixa a data de fechamento no `plan.md`.
  - Abre um cabeçalho de tabela novo.
- **19.** A decisão 78 fica com o menu e o Ctrl+R, e com a leitura que grava o pendente antes e devolve o pendente quando a gravação falha. A nota do F12 sai da célula e vira uma frase própria, logo abaixo da tabela 73-78. A numeração das decisões seguintes não muda.
- **20.** Em `memory.md` l.8-10, dizer que `.claude/como-trabalhamos.md` é local.
- **21.** Em `plan.md` l.162, a data da rodada 2 passa a ser 2026-09-14.

**T-4. Os que ficam como pendência** (usuário, 2026-09-14). Os menores 5, 6, 7, 8, 9 e 15 entram como pendências de save no `memory.md`, junto das l.276-288. Não mexem em código.

**T-5. Rodada 2 sem plano próprio** (usuário, 2026-09-14). Não se escreve plano retroativo. O `memory.md` registra que a rodada 2 foi feita antes da regra de um plano por alteração (decisão 80), e que o `PL-4-01` e o `PL-4-02` cobrem as correções.

**T-6. Em nenhum caso mudam** o `module.exports` de `game-save.cjs` (l.201-208) e o `electron/game-main.cjs`. Isso vale para os dois ramos de C-1.

**Condicionadas**

**C-1. Como simular falha de `fs` nos testes do `.cjs`.** O experimento roda sempre, no começo do P-01, antes de qualquer mudança em `game-save.cjs`.

- **Experimento.** É um teste descartável em `electron/game-save.test.ts`, com `import fs from 'node:fs'`. Usa só chamadas que já existem em `readSaveFile` (l.97-108). Decidem a escolha só estes três passos:
  1. Com um `save.json` válido, `{"recorde":1}`, faz `vi.spyOn(fs, 'readFileSync')` lançar um erro com `code: 'EBUSY'` só quando o caminho é esse `save.json`. Chama `save.readSave(beside, beside)`. Há alcance se o retorno é `'{}'`, e não `{"recorde":1}`, e se o espião registrou uma chamada com o caminho do `save.json`.
  2. Repete o passo 1 com `statSync`.
  3. Com um `save.json` inválido, faz `renameSync` lançar só quando o destino é `save.corrompido*`. Há alcance se o `save.json` continua no lugar e não existe `save.corrompido.json`. Sem o espião, o arquivo seria renomeado.
- **Observação, sem peso na escolha.** O relatório anota se o `readFileSync` do import nomeado da l.2 viu o espião. No Node, os exports nomeados de um módulo nativo em ESM só se sincronizam com o objeto por `syncBuiltinESMExports()`, então o esperado é que não vejam.
- **Todo espião filtra pelo caminho** e chama o original nos outros casos. Isso vale para os três passos e para os testes de P-02. O motivo: com espião, o `rmSync` do `afterEach` (R-11) e o `existsSync` de `corruptPath` passam pelo mesmo objeto `fs` e não fazem parte do experimento. Um espião sem filtro os atingiria.
- **Por que `copyFileSync` não entra no experimento.** O `flush` de hoje não o chama. O `.cjs` faz `const fs = require('node:fs')` (l.1) e lê `fs.x` na hora de cada chamada, sem desestruturar. Por isso, o mecanismo que alcança `readFileSync`, `statSync` e `renameSync` alcança também o `copyFileSync` que o P-01 acrescenta. A confirmação vem depois do P-01, no teste da cópia que falha (R-3).
- **Critério.**
  - Os três passos mostram alcance: usa-se espião. Nenhuma assinatura muda além de T-2.1.
  - Algum passo não mostra alcance, inclusive quando o Vitest carrega o `.cjs` por outro `require` e o `fs` importado não é o mesmo objeto: usa-se injeção de disco, na forma abaixo.
- **Injeção de disco.** Um parâmetro opcional `disk`, com padrão `fs`, sempre o último, depois de `onUnreadable` quando os dois existem:
  - `readSaveFile(file, onUnreadable, disk)`, que usa `disk` em `existsSync`, `statSync`, `readFileSync` e `renameSync`, e repassa `disk` para `corruptPath`;
  - `corruptPath(folder, disk)`, que usa `disk.existsSync`;
  - `writeSaveFile(file, text, disk)`, que usa `disk` em `writeFileSync`, `renameSync` e `rmSync`;
  - `readSave(folder, besideExecutable, onUnreadable, disk)`, que repassa `disk` para as duas chamadas de `readSaveFile`;
  - `createSaveWriter(folder, delayMs, disk)`, que guarda `disk` na closure e o usa no `copyFileSync` do `flush`, em `corruptPath` e em `writeSaveFile`;
  - `readLatestSave(writer, folder, besideExecutable, disk)`, que repassa `disk` para `readSave` nos dois ramos (com pasta e sem pasta).

  `isInstalledCopy`, `canWriteIn` e `chooseSaveFolder` não recebem `disk`, porque nenhum teste deste plano simula falha neles. O `module.exports` e o `game-main.cjs` seguem T-6.
- **Mudança significativa.** Nenhum dos ramos cria canal IPC, export ou símbolo na API pública da engine.

**Decidida pelo usuário** (2026-09-14)

**Escolha do usuário na U-1: a recomendação, três lugares** (`memory.md`, `docs/usando/07-save.md` e `spec.md` §7, com o `stealthy-docs-spec`).

**U-1. Onde fica escrito o comportamento novo da leitura que falha, com o aviso de que a cópia `save.corrompido*` pode ser de um save bom?**

- **Recomendação:** três lugares.
  - `memory.md`, numa decisão nova, sob um subtítulo datado de 2026-09-14.
  - `docs/usando/07-save.md`, num parágrafo junto ao do save estragado (l.75-76). O risco de copiar um save bom é de quem joga, e a doc já explica o `save.corrompido`.
  - Uma linha no Save do `spec.md` §7, junto das l.404-405.
- **Alternativa:** só o `memory.md`.
- **O que muda nos passos.**
  - Com a recomendação:
    - `07-save.md` leva a frase do limite de 1 MB (menor 10) e o parágrafo da leitura que falha;
    - `spec.md` entra na lista de arquivos, na referência de hashes e na onda da Documentação, com o `stealthy-docs-spec`.
  - Com a alternativa:
    - `07-save.md` leva só a frase do menor 10;
    - `spec.md` e o `stealthy-docs-spec` ficam fora;
    - o aviso sobre a cópia de um save bom fica só no `memory.md`, e quem joga não tem onde ler por que existe um `save.corrompido.json` de um save que estava bom.

## 4. Passos

As cercas abaixo foram conferidas em `.claude/agents/`:

- **Electron.** `electron/game-save.cjs` e o teste dele cabem só no `stealthy-electron-save-disco`.
- **Engine.** `engine/Game.ts` é do `stealthy-engine-nucleo`. `engine/Save.ts` e o teste dele são do `stealthy-engine-som-save`. `public/types/stealthy/` é do `stealthy-engine-api` e só muda por `npm run types`.
- **Blocos.** `blocks/generate.test.ts` é do `stealthy-blocos-gerador`. `app/project/saveBlocks.test.ts` está pelo nome na cerca do `stealthy-blocos-ponta-a-ponta`. A pasta `app/project/` inteira também está na cerca do `stealthy-front-projeto`. O passo fica com Blocos, que cita o arquivo pelo nome, e a Front não entra.
- **Documentação.** `memory.md` é do `stealthy-docs-memoria`. `plan.md`, o estado e o histórico de `planos/` são do `stealthy-docs-roteiro`. `docs/` é do `stealthy-docs-usuario` e `spec.md` é do `stealthy-docs-spec`.

Nenhum passo mexe no estado, no "Executado em" nem no histórico do `PL-4-02`. A Documentação roda antes do gate do chefe e antes da auditoria (CLAUDE.md §7, itens 4 a 6). Esses campos são preenchidos pelo chefe depois do veredito, como no `PL-4-01` (`planos/PL-4-01-achados-do-save.md`, cabeçalho l.3-5 e Histórico l.359-362).

### P-01 — A leitura que falha deixa de apagar o save, e o BOM deixa de estragá-lo

- **Equipe e especialista:** Electron, `stealthy-electron-save-disco`
- **Depende de:** nenhum
- **Arquivos:** `electron/game-save.cjs`. O experimento de C-1 fica num teste temporário dentro de `electron/game-save.test.ts` e sai antes de o passo terminar.
- **Tamanho:** M
- **Pronto quando:**
  - [ ] o experimento de C-1 rodou antes de qualquer mudança no `.cjs` (R-10), e o relatório diz qual forma de simular falha de fs foi escolhida e por quê;
  - [ ] a leitura que falha, a marca de "não lido" e o `flush` com cópia seguem T-1 e T-2.1 a T-2.3;
  - [ ] o BOM segue T-2.4 (menor 11);
  - [ ] a mensagem de `write` (l.174) segue T-3, menor 10;
  - [ ] `module.exports` e `electron/game-main.cjs` seguem T-6;
  - [ ] pela referência de hashes (seção 6, Prova geral), este passo alterou só `electron/game-save.cjs`.
- **Prova:** `npx tsc --noEmit` verde e os testes que já existem em `electron/game-save.test.ts` continuam verdes. A prova por reversão fica com o P-02.

### P-02 — Testes do save no disco

- **Equipe e especialista:** Electron, `stealthy-electron-save-disco`
- **Depende de:** P-01
- **Arquivos:** `electron/game-save.test.ts`
- **Tamanho:** M
- **Pronto quando:**
  - [ ] existem os testes de R-1 a R-9 da seção 6, pela forma escolhida em C-1;
  - [ ] existe o teste de R-12, o BOM (menor 11);
  - [ ] existe o teste de R-13, o estragado numa pasta onde não dá para renomear (menor 14);
  - [ ] existe o teste de R-14, o caminho feliz de `readLatestSave` (obrigatório 2);
  - [ ] o `afterEach` segue T-3, menor 13, na ordem de R-11;
  - [ ] o teste temporário do experimento de C-1 saiu do arquivo.
- **Prova:** `npx vitest run electron/game-save.test.ts` verde. A reversão de cada teste é a da linha correspondente da seção 6.

### P-03 — `Game` solta tudo mesmo quando o save falha

- **Equipe e especialista:** Engine. O `stealthy-engine-nucleo` mexe em `engine/Game.ts`. Depois, o `stealthy-engine-api` roda `npm run types` sobre `public/types/stealthy/`.
- **Depende de:** nenhum
- **Arquivos:** `engine/Game.ts` e `public/types/stealthy/Game.d.ts`, este só por `npm run types`. O `manifest.json` entra no diff só se `npm run types` o alterar (R-17).
- **Tamanho:** P
- **Pronto quando:**
  - [ ] `stop()` (l.90-97) e `afterFrame` (l.78-81) seguem T-3, menores 1, 2 e 3;
  - [ ] `npm run types` regenerou o `Game.d.ts` e `npm run types:check` passa.
- **Prova:** `npx tsc --noEmit`, `npm run types:check` e `npx vitest run engine/` verdes. Este passo não tem reversão, pelo que diz R-15. A ordem das linhas se confere no diff.

### P-04 — Nome de variável e título de teste no `Save`

- **Equipe e especialista:** Engine, `stealthy-engine-som-save`
- **Depende de:** nenhum
- **Arquivos:** `engine/Save.ts` e `engine/Save.test.ts`
- **Tamanho:** P
- **Pronto quando:**
  - [ ] o `isEmpty` (l.100) segue T-3, menor 4;
  - [ ] o título do teste das l.135-154 segue T-3, menor 17, e o corpo do teste não mudou.
- **Prova:** `npx vitest run engine/Save.test.ts` e `npm run lint` verdes. Não há reversão, porque nenhum comportamento muda (seção 6, "Prova geral").

### P-05 — Testes de blocos: chave vazia e nome do teste de ponta a ponta

- **Equipe e especialista:** Blocos. O `stealthy-blocos-gerador` mexe em `blocks/generate.test.ts` e o `stealthy-blocos-ponta-a-ponta` em `app/project/saveBlocks.test.ts`.
- **Depende de:** nenhum
- **Arquivos:** `blocks/generate.test.ts` e `app/project/saveBlocks.test.ts`
- **Tamanho:** P
- **Pronto quando:**
  - [ ] `blocks/generate.test.ts` tem os dois testes de T-3, menor 12;
  - [ ] `app/project/saveBlocks.test.ts` segue T-3, menor 16, e o corpo do teste não mudou;
  - [ ] `blocks/generate.ts` não mudou.
- **Prova:** `npx vitest run blocks/generate.test.ts app/project/saveBlocks.test.ts` verde. A reversão é a da seção 6, "Prova geral", item P-05.

### P-06 — `memory.md`: estado, decisões, pendências e histórico

- **Equipe e especialista:** Documentação, `stealthy-docs-memoria`
- **Depende de:** P-01, P-02, P-03, P-04 e P-05
- **Arquivos:** `memory.md`
- **Tamanho:** M
- **Pronto quando:**
  - [ ] o "Estado atual" segue a seção 1, item "Estado no `memory.md`" (obrigatório 3), e o histórico tem a entrada datada;
  - [ ] as l.8-10 seguem T-3, menor 20;
  - [ ] as decisões 73-78 seguem T-3, menor 18;
  - [ ] a decisão 78 segue T-3, menor 19;
  - [ ] as pendências seguem T-4;
  - [ ] a rodada 2 sem plano próprio segue T-5;
  - [ ] a leitura que falha e o aviso sobre a cópia `save.corrompido*` estão registrados, conforme U-1.
- **Prova:** revisão do `stealthy-docs-revisor`, mais a busca descrita na seção 6, "Prova geral", item P-06. Pela referência de hashes, este passo alterou só `memory.md`.

### P-07 — `plan.md`, doc de save e `spec.md`

- **Equipe e especialista:** Documentação. O `stealthy-docs-roteiro` mexe em `plan.md`, o `stealthy-docs-usuario` em `docs/usando/07-save.md` e o `stealthy-docs-spec` em `spec.md`.
- **Depende de:** P-01, P-02, P-03, P-04 e P-05
- **Arquivos:** `plan.md` e `docs/usando/07-save.md`. O `spec.md` §7 entra só se U-1 mandar. Nenhum arquivo de `planos/` entra.
- **Tamanho:** P
- **Pronto quando:**
  - [ ] a l.162 de `plan.md` segue T-3, menor 21;
  - [ ] `docs/usando/07-save.md` segue T-3, menor 10, e leva a leitura que falha se U-1 mandar;
  - [ ] o `spec.md` §7 mudou só se U-1 mandar;
  - [ ] `planos/PL-4-02-*.md` não mudou.
- **Prova:** revisão do `stealthy-docs-revisor`. Nenhum trecho de código entra em `docs/` nem em `spec.md`, então não há trecho para compilar em `examples/`.

## 5. Distribuição em ondas

Electron, Engine e Blocos não dividem arquivo entre si, e o chefe pode disparar as três equipes em qualquer ordem. A Documentação entra depois das três.

| Equipe | Onda | Passos | Especialistas |
|---|---|---|---|
| Electron | 1 | P-01 | `save-disco` |
| Electron | 2 | P-02 | `save-disco` |
| Engine | 1 | P-03 (`Game.ts`), P-04 | `nucleo`, `som-save` |
| Engine | 2 | P-03 (`npm run types`) | `api` |
| Blocos | 1 | P-05 | `gerador`, `ponta-a-ponta` |
| Documentação | 1 | P-06, P-07 | `memoria`, `roteiro`, `usuario`, `spec` (este só se U-1 mandar) |

- **Electron.** Os dois passos cabem só no `save-disco`, e o experimento de C-1 tem de sair antes do código. Por isso rodam em ondas seguidas.
- **Engine.** A onda 2 existe porque `npm run types` lê o `Game.ts` já alterado. `nucleo` e `som-save` não dividem arquivo.
- **Documentação.** Só o `memoria` toca o `memory.md`. `roteiro`, `usuario` e `spec` ficam cada um no seu arquivo.

**Fechamento.** O chefe roda `npm run check`, a prova por reversão e a referência de hashes (seção 6, Prova geral). Depois vem a auditoria independente. Só depois do veredito o chefe preenche o "Estado", o "Executado em" e o histórico do `PL-4-02`.


## 6. Riscos

O contrato está em T-1 e T-2 da seção 3. Na tabela, cada mitigação diz só qual item do contrato o teste cobre, o que o teste monta e o que ele confere. "Reversão" é desfazer só aquele item no código e ver o teste ficar vermelho. Depois a mudança é desfeita. "Referência de hashes" é a prova definida em "Prova geral".

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| **R-1. Uma leitura tira a marca**, direto ou indiretamente. Exemplo: `readLatestSave` relê o disco depois de um `flush` que deu `true` (`electron/game-save.cjs` l.196). O renderer já começou do zero, e o próximo `flush` grava por cima do progresso bom. | média | alto | Teste em P-02, nesta ordem: `save.json` com `{"recorde":5}`; `readFileSync` falha com `EBUSY` só nesse caminho, e `readLatestSave` devolve `'{}'`; a falha é desfeita, e a nova `readLatestSave` devolve `{"recorde":5}`; só então vêm `write('{"recorde":1}')` e `flush()`. Confere que `save.corrompido.json` é `{"recorde":5}` e que `save.json` é `{"recorde":1}`. **Reversão:** desfazer o item "nenhuma leitura tira a marca" de T-1, ou o passo 4 da ordem do `flush`. Com isso, `save.corrompido.json` não existe. |
| **R-2. Cópia repetida** quando a troca do `.tmp` falha em flushes seguidos. | média | médio | Teste em P-02: marca posta, cópia real e `renameSync` de `save.json.tmp` falhando duas vezes. Os dois `flush` devolvem `false`, e a pasta tem **um** `save.corrompido*`. Um terceiro `flush`, já sem falha, devolve `true`, e continua havendo um só. **Reversão:** desfazer o item de T-1 que diz quando a marca sai em relação a `writeSaveFile`. Aparece `save.corrompido-2.json`. |
| **R-3. A cópia falha e o `flush` grava mesmo assim.** | baixa | alto | Teste em P-02: `copyFileSync` falha com `EBUSY`. Confere que o `flush` devolve `false`, que `save.json` não mudou, que `pendingText` guarda o pedido e que `readLatestSave` devolve o pendente. Também confere que a falha simulada chegou ao `.cjs`: o log de R-8 tem de conter `file` e `EBUSY`, o que só acontece se o `copyFileSync` do `.cjs` lançou. **Reversão:** desfazer o ramo "outro erro" do passo 4 da ordem do `flush` em T-1. Com isso, `save.json` muda. |
| **R-4. `ENOENT` na cópia vira erro**, e o jogo não grava mais na sessão. | baixa | médio | Teste em P-02: marca posta, `save.json` apagado, depois `write` e `flush`. Confere que o `flush` devolve `true`, que não há `save.corrompido*` e que o `save.json` novo está no disco. **Reversão:** desfazer o ramo `ENOENT` do passo 4 de T-1. O `flush` passa a devolver `false`. |
| **R-5. `flush` com marca e sem pendente faz a cópia.** | baixa | médio | Teste em P-02: marca posta por uma leitura que falhou, falha desfeita, `flush()` sem nenhum `write` antes. Confere que o `flush` devolve `true`, que não há `save.corrompido*` e que `save.json` não mudou. **Reversão:** trocar a ordem dos passos 3 e 4 do `flush` em T-1. Aparece `save.corrompido.json`. |
| **R-6. O save preso na pasta do usuário cai para o save ao lado do executável.** O jogo abriria com o progresso velho e gravaria por cima do novo. | baixa | alto | Teste em P-02, com `test.each` para `statSync` falhando e para `readFileSync` falhando: o `save.json` da pasta do usuário está preso, e ao lado do executável há `{"fase":3}`. Confere que `readSave(user, beside)` devolve `'{}'`. **Reversão:** fazer a falha de leitura devolver `null`. Volta `{"fase":3}`. |
| **R-7. A falha na leitura do save ao lado do executável marca o writer** (T-2.2). O `flush` passa a tentar uma cópia que não devia existir. | baixa | baixo | Teste em P-02, em duas partes, no mesmo teste e com o mesmo mecanismo de C-1. **Controle positivo, primeiro.** Numa pasta separada, o `save.json` de `folder === beside` é preso por `readFileSync`, e depois vêm `readLatestSave`, `write` e `flush`. Confere que a contagem de `copyFileSync` subiu para 1 e que a cópia existe no disco. Se a contagem ficar em 0, o mecanismo não alcança o `copyFileSync` do `.cjs`, e o teste fica vermelho aqui. **Cenário.** Com a contagem zerada: a pasta do usuário não tem `save.json`, e o save ao lado do executável está preso. Depois vêm `readLatestSave(writer, user, beside)`, `write('{"recorde":1}')` e `flush()`. Confere que o `flush` devolve `true`, que `save.json` da pasta do usuário é `{"recorde":1}`, que nenhuma pasta tem `save.corrompido*` e que a contagem de `copyFileSync` continua 0. O ramo `ENOENT` esconde no disco a marca indevida, e só a contagem a denuncia. Por isso ela vale só depois do controle positivo. **Reversão:** passar o callback de T-2.1 também para a leitura do save ao lado do executável. A contagem do cenário passa a 1. |
| **R-8. A falha de leitura fica sem log**, ou o log sai sem o caminho e o código. | baixa | médio | No teste de R-6, confere que `console.error` recebeu o caminho do `save.json` da pasta do usuário e o código simulado (`EBUSY` ou `EPERM`). No teste de R-3, confere o mesmo com `file` e `EBUSY`. **Reversão:** tirar o log do item "falha de leitura" de T-1 deixa o teste de R-6 vermelho. Tirar o log do ramo "outro erro" deixa o teste de R-3 vermelho. |
| **R-9. A falha de leitura manda o arquivo para `save.corrompido*` por `renameSync`**, ou o arquivo estragado deixa de ir para lá. | baixa | alto | No teste de R-6, confere que o `save.json` continua no lugar e que não há `save.corrompido*`. Os testes de estragado que já existem (`game-save.test.ts` l.80-107) seguem verdes sem mudança. |
| **R-10. A falha simulada não alcança o `.cjs`**, seja por espião sobre `node:fs`, seja por injeção, e o teste passa sem exercitar nada. | média | alto | Três travas. (1) O experimento de C-1 roda antes do código de P-01 e confirma o alcance em `readFileSync`, `statSync` e `renameSync`. (2) Todo teste que confere uma **presença** (retorno diferente do disco, log com código, arquivo que ficou ou não foi copiado) sai vermelho quando não há alcance. Isso vale para R-1 a R-6, R-8, R-9, R-12 e R-13. (3) Um teste que confere uma **ausência** só vale com um controle positivo do mesmo mecanismo no mesmo teste. Hoje o único caso é a contagem de `copyFileSync` em R-7. O alcance sobre `copyFileSync` não entra no experimento de C-1, porque o `flush` de hoje não o chama. Ele fica provado pelo log do teste de R-3 e pelo controle positivo de R-7. Um teste novo que confira ausência de chamada sem esse controle é recusado na revisão. As reversões da tabela são a última trava. |
| **R-11. O espião vaza para o próprio teste ou para o `afterEach`.** Os `readFileSync` de conferência (import nomeado da l.2) ou o `rmSync` do workspace passariam a ver a falha. | média | médio | O espião filtra pelo caminho e chama o original nos outros casos, como diz C-1. No `afterEach`, `vi.restoreAllMocks()` (menor 13) vem antes do `rmSync` do workspace. Assim o espião de um teste não chega à limpeza nem ao teste seguinte. |
| **R-12. A remoção do BOM vaza para `write`, ou deixa de acontecer na leitura** (T-2.4). | baixa | médio | Teste em P-02: `save.json` com `\uFEFF{"recorde":3}`. Confere que `readSave` devolve `{"recorde":3}` e não cria `save.corrompido.json`. O `test.each` de recusa de `write` (l.173-185) segue igual. **Reversão:** tirar a remoção. Volta `'{}'`, e aparece `save.corrompido.json`. |
| **R-13. O teste do menor 14 não é determinístico no Windows.** Permissão de pasta (`chmod`, ACL) não impede rename de forma confiável. O truque do diretório dentro de arquivo (l.41-44) não serve aqui, porque o `save.json` precisa existir para ser lido. | alta, se feito por permissão | médio | Não usar permissão do sistema. O rename que falha segue T-3.14 e C-1. Confere que a leitura devolve `'{}'`, não lança e deixa o `save.json` no lugar. **Reversão:** tirar o `try` em volta do `renameSync` (l.107-111). A leitura passa a lançar. |
| **R-14. O caminho feliz de `readLatestSave` passa sem provar nada**, porque cobre código que já existe. | média | baixo | O teste do obrigatório 2 guarda contra regressão e tem duas reversões. Se `readLatestSave` devolver sempre `pendingText` quando há pasta, a primeira leitura dá `null`. Se ela não chamar `flush` antes de ler, a segunda leitura dá `{"recorde":1}`. O teste prova que a leitura com pasta relê o disco e que o pedido em espera longa chega ao disco antes da leitura. |
| **R-15. Trocar a ordem em `afterFrame` e `stop()` muda o que o inscrito vê.** | baixa | baixo | Os inscritos de hoje (`app/state/useGame.ts` l.16, `app/state/Anchored.tsx` l.44-59) leem o estado do jogo e a câmera, não o disco. Não há `engine/Game.test.ts`, e a orquestração do loop não é testada automaticamente (CLAUDE.md §6). A ordem se confere no diff. `npm run types:check` pega um `Game.d.ts` desatualizado, e `npx tsc --noEmit` pega o resto. |
| **R-16. Deriva entre seções**, que derrubou a primeira tentativa. | média | alto | O contrato só está em T-1 e T-2. O revisor base confere que as seções 1, 4 e 6 não descrevem com palavras próprias a ordem do `flush`, a regra da marca nem o nome da cópia, e que só citam o item. |
| **R-17. Um arquivo fora da seção 4 muda sem ninguém ver.** Exemplos: `electron/game-main.cjs` ou `module.exports` por causa da injeção de disco, ou `manifest.json` por causa de `npm run types`. O `git status` sozinho não enxerga isso, porque a rodada 2 já deixou cerca de 40 arquivos modificados ou não rastreados, entre eles `game-save.cjs`, `game-save.test.ts`, `Game.ts`, `memory.md`, `plan.md`, `spec.md`, `07-save.md` e `manifest.json`. | média | médio | A referência de hashes é gravada antes da primeira onda e comparada ao fim de cada equipe e no fechamento. Um hash diferente num arquivo fora da lista dos passos já executados, ou um caminho novo que nenhum passo prevê, faz o passo voltar. Se a injeção de C-1 tocar `module.exports` (conferido no diff de `game-save.cjs`) ou `game-main.cjs` (conferido pelo hash), o P-01 volta. |

**Prova geral**

- **Referência de hashes.**
  - **Antes da primeira onda**, o chefe grava no scratchpad da sessão a saída de `git status --porcelain --untracked-files=all` e, para cada caminho listado, o `git hash-object <caminho>`. Não se usa `git stash create`, porque ele não guarda os arquivos não rastreados, como `electron/game-save.test.ts`, `engine/Save.ts` e `docs/usando/07-save.md`.
  - **Ao fim de cada equipe e no fechamento**, o chefe repete os dois comandos e compara. A mudança só é aceita se os hashes que mudaram e os caminhos novos pertencerem, todos, aos arquivos dos passos já executados na seção 4. Todos os outros caminhos têm de manter o hash idêntico. É o mesmo critério que o `PL-4-01` usou para as reversões ("arquivos restaurados com hash idêntico", `planos/PL-4-01-achados-do-save.md` l.360).
  - **Esta prova também cobre:**
    - o aceite da seção 1;
    - a checagem de arquivos do P-01, que só pode mudar `electron/game-save.cjs`, já que o teste temporário sai de `game-save.test.ts` e o hash dele tem de voltar ao da referência antes do P-02;
    - a checagem do P-06, que só pode mudar `memory.md`;
    - o R-17.
- `npm run check` verde.
- Reversão de cada teste novo, como na tabela. Depois de cada reversão desfeita, o hash do arquivo revertido volta a ser o de antes da reversão.
- Prova por passo:
  - P-03, P-04 e o menor 16 do P-05 não mudam comportamento e não têm reversão. Valem o gate, o diff e a referência de hashes.
  - No P-05, cada teste de chave vazia fica vermelho quando se tira de `blocks/generate.ts` a entrada correspondente: `setVariable` em `saveKeysOf`, ou `multiply` em `saveKeysOfValue`.
  - No P-06, a busca por `numa sessão nova` no `memory.md` não acha nada (hoje só a l.37). O histórico da l.444 usa outro texto ("para uma sessão nova") e fica.
- **A casca não é prova obrigatória.** A leitura que falha depende de outro programa segurar o `save.json` no instante exato da leitura, como um antivírus ou o OneDrive. Isso não se reproduz à mão com confiança. O que vale são os testes com a falha simulada.

**O que sobra**

- **Cópia de um save bom com nome de "corrompido"** (R-19 da primeira tentativa). A cópia de T-1 pode ser de um save que estava bom e só estava preso. Quem joga pode achar que perdeu o progresso, ou apagar a cópia. A única mitigação é o texto, nos arquivos que a U-1 da seção 3 decidir.
- **`existsSync` engole erro.** `fs.existsSync` devolve `false` para qualquer falha, não só para arquivo que não existe. Um arquivo preso por outro programa (`EBUSY`) não o engana no Windows, porque `existsSync` não abre o arquivo. Uma ACL que negue acesso à pasta engana, e aí `readSaveFile` devolve `null` (l.97) e T-1 não entra:
  - com `folder === besideExecutable`, o jogo começa do zero, sem marca;
  - com a pasta do usuário, a leitura cai para o save ao lado do executável.

  Se a pasta aceitar gravação depois, o progresso é sobrescrito. A probabilidade é baixa, porque a mesma ACL costuma impedir a gravação. Mitigar exigiria trocar `existsSync` por uma consulta que só trate `ENOENT` como ausência, e isso está fora do pedido.
- **Save preso durante a sessão inteira.** Enquanto a cópia falhar, o progresso da sessão fica só na memória. Se o arquivo não for solto até o `before-quit`, esse progresso se perde ao fechar. É o preço aceito em T-1 para não gravar por cima.
- **Log repetido.** Com o save preso e o jogo gravando sem parar, cada `flush` que falha loga uma linha, até uma a cada `WRITE_DELAY_MS` (500 ms, l.22). Não derruba nada, mas enche o console.
- **`storage.write` que lança dentro de `afterFrame` para o laço.** `GameLoop` chama `afterFrame` antes de `requestAnimationFrame` (`engine/GameLoop.ts` l.92-94), então um write que lança impede o pedido do próximo quadro. O menor 2 garante o `notify` daquele quadro, mas não impede o laço de parar. O problema é anterior a este plano e fica fora do recorte.
- **Menores 5, 6, 7, 8, 9 e 15.** Continuam como riscos conhecidos, só registrados como pendência (T-4). Por causa do 15, a ligação entre `save:read` e `readLatestSave` em `electron/game-main.cjs` (l.83) segue sem prova automática.


## 7. Endurecimento

Segunda tentativa do planejamento; parou no limite de 2 voltas com 8 achados do revisor base, nenhum de contrato. Consolidados pelo chefe, sem mudar escopo nem decisões, como o usuário autorizou. Gravidade atribuída pelo chefe.

| Gravidade | Seção | Problema | Como foi resolvido |
|---|---|---|---|
| média | 1, 4, 5 e 6 | Aceite, P-01, P-06 e Fechamento usavam o `git status` como prova, mas a rodada 2 já sujou ~40 arquivos e o R-17 troca essa prova por hashes. | Todos remetem à referência de hashes da Prova geral. |
| média | 1 e 6 | A busca do P-06 citava "numa sessão nova" na l.444, que diz "para uma sessão nova". | A busca não acha nada depois do P-06 (hoje só l.37); a l.444 fica como histórico. |
| baixa | cabeçalho | Faltavam Fase e Mudança significativa. | Os dois no cabeçalho, com o porquê. |
| baixa | 3, 4 e 6 | Títulos repetidos e 4 e 5 fundidos. | Um título por seção, 4 e 5 separados. |
| baixa | 2, 5 e 6 | Notas de montagem no corpo, algumas velhas. | Removidas; o que valia foi aplicado (T-2.2 citado na seção 2). |
| baixa | 3, 4 e 6 | A pendente tinha três nomes. | Rótulo único U-1. |
| baixa | 1 e 6 | Seção 1 e R-13 repetiam partes do contrato. | Passam a citar T-1, T-2, T-3.14 e C-1. |
| baixa | 4 | A citação do PL-4-01 apontava linhas que não provavam o dito. | Cabeçalho l.3-5 e Histórico l.359-362. |

Não resta `bloqueia` nem `alta` aberto.

## 8. Histórico

- 2026-09-14 — primeira tentativa do planejamento: parou no limite de 2 voltas com 11 achados, dois altos (contrato da marca contraditório entre seções; riscos R-18 e R-19 sem passo).
- 2026-09-14 — usuário decidiu: copiar antes com nova tentativa, os 14 menores recomendados, sem plano retroativo da rodada 2; pediu nova tentativa e, se falhasse, consolidação pelo chefe.
- 2026-09-14 — segunda tentativa: 19 agentes, parou no limite de 2 voltas com 8 achados de forma; consolidado pelo chefe. Plano endurecido.
- 2026-09-14 — usuário escolheu a recomendação da U-1 (memory.md, guia do save e spec.md §7) e aprovou o plano e a execução.
- 2026-09-14 — execução: Electron onda 1 (P-01), Engine (P-03, P-04) e Blocos (P-05) aprovadas. A onda 2 da Electron foi interrompida pela pausa pedida pelo usuário, e a referência de hashes daquela sessão se perdeu com o scratchpad.
- 2026-09-22 — retomada. Referência de hashes refeita (36 caminhos). Electron onda 2 (P-02) aprovada sem voltas: o arquivo já vinha completo, e a única mudança foi o BOM literal do teste de R-12 virar o escape `﻿`. Documentação (P-06, P-07) aprovada; o P-06 teve uma volta, porque a pendência de T-4 dizia que o texto dos menores 5 a 9 não existia, e o chefe o recuperou do pedido de planejamento na transcrição de 2026-09-14.
- 2026-09-22 — fechamento: `npm run check` verde (401 testes), as 16 reversões da seção 6 vermelhas com os arquivos restaurados por hash, e a referência de hashes acusando só os 5 arquivos dos passos. Auditoria independente: **APROVADO COM ATENÇÕES**, 0 bloqueios, 6 importantes e 18 menores, com 5 pareceres descartados pelo revisor base. Os importantes são da rodada 2, não deste plano, e viram o `PL-4-03`.
