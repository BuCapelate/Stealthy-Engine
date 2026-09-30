# PL-4-07 — os bloqueios da auditoria do PL-4-03: o erro volta a aparecer, e a identidade para de sair do nome

- **Estado:** aprovado pelo usuário em 2026-09-25, em execução por ondas, com conferência do usuário entre elas
- **Pedido:** desbloquear o `PL-4-03`, que a auditoria independente reprovou com **BLOQUEADO** em 2026-09-25, com 3 bloqueios, 7 importantes e 17 menores. Nada do PL-4-03 foi commitado; o trabalho inteiro está no working tree, com o gate verde — e o gate verde é justamente o problema, porque nenhum dos três bloqueios é pego por teste.
- **Criado em:** 2026-09-25 · **Aprovado em:** — · **Executado em:** —
- **Fase:** Fase 4 — exportação
- **Mudança significativa (CLAUDE.md §7):** **Sim, por dois motivos independentes** — muda a **API pública da engine** (`GameOptions` ganha `onError`) e muda o **formato de projeto** (`projeto.json` ganha `id`), que são dois gatilhos nomeados na §7. Toca também `electron/**` e disco.
- **Escrito pelo chefe**, com autorização expressa do usuário em 2026-09-25, no lugar de disparar o workflow `planejamento`. Motivo registrado: o escopo já vem ditado pela auditoria, com arquivo e linha em cada achado, e os dois últimos planejamentos custaram 1,92 M e 2,5 M de tokens e terminaram em impasse, com a janela semanal em 70%. **A execução segue a cadeia inteira**: equipes, revisão dupla, gate, prova por reversão e auditoria independente.

---

## 1. Objetivo e limites

**Objetivo:** fazer o erro de script voltar a aparecer para quem programa e para quem joga, e tirar a identidade do jogo de cima do nome dele, para renomear um projeto não apagar o progresso de quem já joga.

**Dentro:**

1. **Os 3 bloqueios.** A regressão do canal de erro; a identidade derivada do nome; e a correção das afirmações falsas no `CLAUDE.md` e nas docs — esta última **já feita pelo chefe** em 2026-09-25, e registrada aqui para a auditoria não reabrir.
2. **Os 7 importantes**, todos eles: `notify()` fora da borda; o contrato mentiroso no JSDoc de `SaveStorage.write`; o `SAFE_APP_ID` que aceita identidade que a exportação nunca produziria; a exportação que não confere o próprio `appId`; a trava pedida sobre pasta que pode não ser própria; a marca de migração que reivindica sem migrar; e o teste que falta para o `endStep()` do `finally`.
3. **Cinco dos 17 menores**, escolhidos por serem de segurança, de perda de dado ou consertos de uma linha no arquivo que o passo já abre: o teto e os nomes reservados do Windows na regex (menor 8); o `flush()` do `stop()` fora da tolerância (menor 2); o `Scene.stepping` preso em `true` (menor 3); o caminho absoluto gravado na marca, que expõe o nome de usuário (menor 9); e a mensagem de `EEXIST` que diz o contrário do que aconteceu (menor 13).

**Fora, e por quê:**

- **Os outros 12 menores**, que vão para o `PL-4-08`: a normalização de chave do gerador de blocos, a alocação do `isEmpty`, os excessos do `Game.test.ts`, o dublê de `electron` para testar a casca, os órfãos `.tmp`, a leitura do `jogo.json` inteiro para ler um campo, os dois JSDoc longos, e as três notas de `memory.md`. Nenhum deles é perda de dado nem segurança.
- **Proteger por entidade** (o erro de um script não derrubar o passo dos outros): é desenho novo da engine, não conserto de achado, e a auditoria não pediu.
- **Reverter a borda do laço** (decisão 92): a borda fica. O que estava errado não era engolir a exceção, era não ter para onde mandá-la.

**Aceite:** `npm run check` verde; um script com `this.nada.x` no `update` produz linha no console do editor **e** para o jogo, e mostra a frase no jogo exportado; renomear o projeto de exemplo e reexportar produz o **mesmo** `appId` de antes; `"appId":"microsoft"` e `"appId":"nul"` num `jogo.json` mexido à mão são recusados pela casca, com o valor recusado registrado; e a auditoria do diff deste plano sai sem `bloqueia`.

---

## 2. Código conferido

Levantado pelo chefe em 2026-09-25, lendo os arquivos, e não pelo parecer da auditoria.

- **`engine/Game.ts`** — `reportLoopError` (l. 135-137) é só `console.error(...)`. A borda do passo é l. 74-84, com `input.endStep()` no `finally`; a do `afterFrame` começa na **l. 90** e cobre apenas `save.flush()`. **`this.notify()` está na l. 88, fora das duas.** O `save.flush()` de `stop()` (l. 110) não tem borda nenhuma.
- **`app/editor/Play.tsx` l. 98-112** e **`app/jogo/page.tsx` l. 110-116** — os dois ouvem `window` `error` e `unhandledrejection`. O do editor faz `useEditor.getState().log('erro', …)`, `running.current?.stop()` e `setStatus('failed')`; o do jogo põe `status: 'failed'` com a mensagem. **Eram o único canal visível**, e a borda nova os desligou. Os comentários das l. 95-97 e 108 ainda dizem "não passa por try/catch nosso" e ficaram falsos.
- **`tools/game-identity.mjs` l. 65-76** — `gameIdentity(project)` monta `appId` como `` `${PACKAGING.appId}.${slug}-${digest}` ``, com `slug` vindo do nome normalizado e `digest` = `sha256(name)` cortado. **As duas metades saem do nome**, então renomear muda as duas. Nome ausente ou não-texto cai em `slug = 'jogo'` com o digest do string vazio, igual para todos.
- **`electron/game-main.cjs`** — `SAFE_APP_ID = /^[a-z0-9][a-z0-9.-]*$/` (l. 29), sem prefixo, sem teto de comprimento; `readGameAppId` (l. 77-88) devolve `null` sem distinguir "sem identidade" de "identidade recusada"; `useOwnUserFolder` (l. 95-105) faz `mkdirSync` e `setPath`; a trava é pedida na l. 297, **depois** da pasta própria, e `sharedUserFolder` é lido na l. 292 antes do `setPath`.
- **`electron/game-save.cjs` l. 192-204** — `readSharedSave` lê a pasta compartilhada e grava a marca, e **nunca copia o save para a pasta própria**; a JSDoc l. 185-190 assume isso ("volta a ler de lá nas próximas aberturas"). `writeMigratedMark` (l. 173) grava o caminho **absoluto** da pasta do jogo dentro da pasta que os outros jogos leem, embora `isMarkOfThisGame` use só o basename. A mensagem de falha (l. 178-182) é a mesma para todo código de erro.
- **`engine/Scene.ts` l. 117-132** — `stepping` liga na l. 118 e desliga na l. 131, **sem `finally`**. Com o erro agora absorvido pela borda, ele fica preso em `true`, e **todo `remove()` chamado de fora do passo passa a se comportar como se estivesse dentro dele**: em vez de destacar na hora, enfileira — a entidade continua na lista, quem só ia sair é marcado como morto, e sobre entidade já morta por `destroy()` o `remove()` vira no-op que engole o `onDestroy` que ela tinha direito. É exatamente a rota de recuperação que o P-01 cria: o jogo absorve o erro, e o código de fora tenta tirar da cena a entidade que quebrou. **Correção de diagnóstico, 2026-09-25:** a versão anterior desta linha dizia "`sweep()` não roda e `onDestroy` nunca é chamado", herdado do parecer da auditoria e não conferido pelo chefe. É falso — `sweep()` é chamado dentro de `update()` e não consulta `stepping`.
- **`engine/Save.ts` l. 8-12** e **`public/types/stealthy/Save.d.ts` l. 7-11** — o JSDoc de `SaveStorage.write` diz "Não lance erro aqui, porque o laço do jogo para se um erro escapar". Deixou de ser verdade nesta alteração, e `engine/Game.test.ts:321` prova o contrário. É texto que aparece no autocomplete do Monaco.
- **`app/project/`** — quem lê e valida o `projeto.json` mora aqui, e é por isso que o `id` novo é mudança de formato, não campo solto: o carregador precisa preservá-lo ao gravar, senão o editor apaga a identidade ao salvar.

---

## 3. Decisões

**Travadas:**

| Decisão | O que obriga aqui |
|---|---|
| A borda do laço fica (decisão 92) | o conserto é dar destino ao erro, não deixar de capturá-lo |
| `engine/` não conhece React, Next nem Electron | o canal novo é um **callback em `GameOptions`**, e quem liga o editor e o jogo nele é `app/`, de fora |
| Jogo instalado grava em pasta própria (decisão 77 revista) | o `id` muda de onde o `appId` sai, não o esquema de pastas |
| `tools/**` está fora da liberação de escrita | os passos que tocam `tools/game-identity.mjs` são do **chefe**, com confirmação por arquivo |

**D-1 — o canal de erro é um `onError` em `GameOptions`, com o `console.error` de hoje como padrão.** Assinatura: `onError?: (place: string, error: unknown) => void`. `reportLoopError` passa a chamá-lo; sem ele, o comportamento é exatamente o de hoje, então nada que já usa a engine quebra. O editor liga `log('erro', …)` + `stop()` + `failed`; o jogo exportado liga a frase. **Por que não `reportError` ou reemitir no `window`:** reemitir devolveria o erro ao laço do navegador de um jeito que a borda existe para evitar, e amarraria a engine a uma API de navegador — os dois contra a §3 do `CLAUDE.md`.

**D-2 — o `id` do `projeto.json` é semeado com a identidade de hoje, e por isso ninguém perde save.** O campo novo é `id`, e o `appId` passa a ser `` `${PACKAGING.appId}.${id}` ``, sem olhar o nome. **Na primeira exportação de um projeto sem `id`, a exportação grava nele exatamente o `<slug>-<digest>` que o nome produziria hoje.** Consequência, que é o ponto da decisão: **o `appId` de um jogo já distribuído não muda nem um byte** — quem já joga continua na mesma pasta, sem migração, sem marca e sem risco. A partir daí o `id` está congelado, e renomear o jogo muda só o `productName`, que é o nome que aparece.

**D-3 — `SAFE_APP_ID` passa a exigir a forma que a exportação produz:** `/^com\.stealthy\.jogo\.[a-z0-9][a-z0-9-]*-[0-9a-f]{8}$/`, com **teto de comprimento** e, por consequência da forma, sem nome reservado do Windows (`con`, `nul`, `aux`, `com1`) — nenhum deles casa com o sufixo de 8 hexadecimais. A regra mora em **um lugar só**, compartilhado entre a casca e `tools/game-identity.mjs`, e a exportação **falha alto** quando o `appId` que ela gerou não casa com ela.

**D-4 — a marca de migração só é gravada quando o save herdado chega ao disco da pasta própria.** Hoje ela é gravada na leitura, e um jogador que abra o jogo e feche sem gravar deixa a pasta compartilhada reivindicada sem nada ter sido levado, trancando os outros jogos fora de um save que ninguém tem. A marca passa a ser escrita **depois** da primeira gravação bem-sucedida na pasta própria. Enquanto isso não acontece, a leitura continua caindo na compartilhada, que é o comportamento que a JSDoc já descreve.

**D-5 — a marca não guarda caminho absoluto.** Só o basename da pasta do jogo, que é o que `isMarkOfThisGame` já usa. O caminho inteiro expõe o nome de usuário do Windows e a lista de jogos instalados para qualquer outro jogo que leia aquela pasta.

**Pendente para o usuário:** nenhuma. As cinco decisões acima são conserto de defeito com uma forma claramente melhor; se você discordar de alguma, ela vira pendência e o passo correspondente espera.

---

## 4. Designação de agentes

| Papel | Agente | Modelo | Esforço | Porquê |
|---|---|---|---|---|
| Engine — gerente | `stealthy-engine-gerente` | opus | medium | duas ondas em quatro arquivos da engine, com API pública no meio |
| Engine — núcleo e cena | `stealthy-engine-nucleo` | opus | high | mexe na borda do laço e no `stepping` da cena: errar aqui derruba o jogo de quem usa a engine |
| Engine — som e save | `stealthy-engine-som-save` | sonnet | high | corrigir contrato em JSDoc e o `flush()` do `stop()`; texto normativo curto e uma borda |
| Engine — API pública | `stealthy-engine-api` | opus | high | `GameOptions` é API pública, e o `.d.ts` gerado é o que aparece no autocomplete de quem programa |
| Engine — revisor base | `stealthy-engine-revisor` | opus | medium | última porta antes do gerente numa mudança de API pública |
| Front — gerente | `stealthy-front-gerente` | sonnet | high | dois arquivos, mudança pequena e simétrica |
| Front — jogo e HUD | `stealthy-front-jogo-hud` | sonnet | high | ligar o `onError` no editor e no jogo, e corrigir os dois comentários falsos |
| Front — projeto e formato | `stealthy-front-projeto` | opus | high | formato de projeto: ler, validar e **preservar** o `id` ao gravar — perder isso apaga a identidade do jogo |
| Front — revisor base | `stealthy-front-revisor` | opus | medium | revisa a mudança de formato contra o plano |
| Electron — gerente | `stealthy-electron-gerente` | opus | medium | coordena disco, IPC e empacotamento na mesma onda |
| Electron — casca do jogo | `stealthy-electron-casca-jogo` | opus | high | regex de identidade, trava e pasta do sistema: é segurança, e o cenário do `%APPDATA%\Microsoft` saiu daqui |
| Electron — save no disco | `stealthy-electron-save-disco` | opus | high | marca de migração e perda silenciosa de save |
| Electron — revisor base | `stealthy-electron-revisor` | opus | medium | revisa disco e IPC antes do gerente |
| Documentação — gerente e revisor | `stealthy-docs-gerente`, `stealthy-docs-revisor` | sonnet | high | a onda de texto é pequena e vem por último |
| Documentação — memória, spec, usuário | `stealthy-docs-memoria`, `-spec`, `-usuario` | opus | medium | decisão numerada e texto do qual outro passo depende: é texto normativo |

O chefe executa os passos que tocam `tools/**`, com confirmação por arquivo. O gerente pode **subir** modelo ou esforço, registrando no relatório; descer volta ao usuário.

---

## 5. Passos e 6. Distribuição em ondas

### P-01 — o erro volta a ter para onde ir

- **Equipe:** Engine, `stealthy-engine-nucleo` (e `stealthy-engine-api` para o `.d.ts`)
- **Arquivos:** `engine/Game.ts`, `engine/index.ts` se o tipo precisar sair, `public/types/stealthy/Game.d.ts` (só por `npm run types`)
- **Conferido:** §2, primeiro item.
- **Pronto quando:**
  - [ ] `GameOptions` ganha `onError?: (place: string, error: unknown) => void`, com JSDoc de uma linha em pt-BR, como manda a §6.
  - [ ] `reportLoopError` chama `options.onError` quando existe, e mantém o `console.error` como padrão.
  - [ ] **`this.notify()` entra numa borda própria**, com lugar próprio na mensagem (`'ao avisar quem observa o jogo'`), e o `save.flush()` daquele quadro continua acontecendo mesmo quando um inscrito lança.
  - [ ] o `save.flush()` de `stop()` (l. 110) ganha a mesma tolerância: erro no desmonte não sobe pelo cleanup do React.
  - [ ] teste novo: inscrito que lança não mata o laço, e o laço continua pedindo quadro.
  - [ ] teste novo: **`input.endStep()` continua rodando quando o passo lança** — é a garantia pela qual o `finally` existe, e hoje nada a prova.
- **Prova:** `npm run check` verde. **Reversão:** tirar o `onError` faz o teste do inscrito e o do editor falharem.

### P-02 — `Scene.stepping` não fica preso

- **Equipe:** Engine, `stealthy-engine-nucleo` · **Depende de:** nada, mas vai na **onda 2** por dividir arquivo nenhum com P-01 e ser da mesma cerca
- **Arquivos:** `engine/Scene.ts`
- **Pronto quando:** `update` usa `finally` para desligar `stepping`; e testes que provam que, **depois de um passo que lançou**, um `remove()` de fora do passo (i) tira a entidade da lista na hora e (ii) não vira `onDestroy` indevido.
- **Prova:** testes novos. **Reversão:** tirar o `finally` faz os dois falharem.
- **Critério corrigido em 2026-09-25.** A versão anterior pedia que "`remove()` seguido de um passo bom chame `onDestroy`" — **insatisfazível por qualquer implementação correta**: a JSDoc de `Scene.remove` (l. 65-68) diz que ele tira da cena **sem** chamar `onDestroy`, e há teste antigo cravando isso. O especialista tentou o cenário, viu que ele passa com e sem a correção, escreveu os dois que de fato falsificam, e **devolveu a divergência em vez de forçar o plano ou o código** — que é a conduta certa, e fica registrada como tal.

### P-03 — o contrato do `SaveStorage` volta a ser verdade

- **Equipe:** Engine, `stealthy-engine-som-save` · **Arquivos:** `engine/Save.ts`, `public/types/stealthy/Save.d.ts` (por `npm run types`)
- **Pronto quando:** o JSDoc de `write` deixa de mandar engolir erro e passa a dizer que erro que escapa é registrado e a mudança fica marcada para a gravação seguinte; o `.d.ts` é regerado.
- **Prova:** `npm run check` verde, e o texto do `.d.ts` batendo com o da fonte.

### P-04 — o editor e o jogo voltam a mostrar o erro

- **Equipe:** Front, `stealthy-front-jogo-hud` · **Depende de:** P-01
- **Arquivos:** `app/editor/Play.tsx`, `app/jogo/page.tsx`
- **Pronto quando:** os dois passam `onError` ao criar o jogo, ligando no que já fazem hoje pelo ouvinte de `window`; **os ouvintes de `window` ficam**, porque erro fora do quadro continua existindo; os comentários das l. 95-97 e 108 são corrigidos para dizer o que passou a ser verdade.
- **Prova:** **na casca e no navegador** — um script com `this.nada.x` gera linha no console do editor, para o jogo e marca `failed`; e no jogo exportado mostra a frase. É prova humana, dita como tal.

### P-05 — a identidade sai do `id`, e não do nome

- **Equipe:** **chefe** (`tools/**` está fora da liberação), com `stealthy-front-projeto` no formato
- **Arquivos:** `tools/game-identity.mjs`, `tools/build-game.mjs` e o teste dele (chefe); `app/project/` (Front)
- **Pronto quando:**
  - [ ] `projeto.json` ganha `id`, opcional na leitura e **preservado na gravação** — o editor não pode apagá-lo ao salvar.
  - [ ] na exportação, projeto sem `id` recebe **o `<slug>-<digest>` que o nome produziria hoje** (D-2), gravado de volta no `projeto.json`; projeto com `id` usa o que está lá.
  - [ ] `appId` passa a ser `` `${PACKAGING.appId}.${id}` ``; `productName` continua saindo do nome.
  - [ ] teste: exportar, renomear o projeto, exportar de novo → **mesmo `appId`**, `productName` diferente.
  - [ ] teste: dois projetos de nomes iguais e `id` diferentes → `appId` diferentes.
- **Prova:** teste novo mais a reexportação do `examples/projeto-exemplo`, conferindo que o `appId` é **idêntico** ao `com.stealthy.jogo.projeto-de-exemplo-468e3465` medido em 2026-09-25 — é essa igualdade que prova que ninguém perde save.

### P-06 — a casca só aceita identidade que a exportação produz

- **Equipe:** Electron, `stealthy-electron-casca-jogo` · **Depende de:** P-05
- **Arquivos:** `electron/game-main.cjs` e o teste
- **Pronto quando:** `SAFE_APP_ID` passa à forma de D-3, com teto de comprimento; `readGameAppId` **registra o valor recusado**, distinguindo "sem identidade" de "identidade recusada"; a trava de instância única só é pedida quando a pasta própria foi mesmo estabelecida, e quando não foi, isso é dito; testes com `"microsoft"`, `"nul"`, um `appId` de 250 caracteres e um bem formado.
- **Prova:** testes novos mais a repetição dos dois cenários da trava medidos em 2026-09-25.

### P-07 — a marca só reivindica o que foi mesmo levado

- **Equipe:** Electron, `stealthy-electron-save-disco` · **Arquivos:** `electron/game-save.cjs` e o teste
- **Pronto quando:** a marca é gravada **depois** da primeira gravação bem-sucedida na pasta própria (D-4); a marca guarda só o basename (D-5); a mensagem de falha distingue `EEXIST` dos demais e diz o que de fato aconteceu; testes para os três.
- **Prova:** testes novos. **Reversão:** voltar a gravar na leitura faz o teste do "abriu e fechou sem gravar" falhar.

### P-08 — o texto

- **Equipe:** Documentação, depois de todas as ondas de código
- **Arquivos:** `memory.md`, `spec.md`, `docs/usando/07-save.md`
- **Pronto quando:** decisão numerada para o `onError` e para o `id` estável; a pendência do `Scene.stepping` sai de aberta; o guia do save descreve a identidade por `id`; e a lição do `grep -i` com acento entra nas notas técnicas, não só no histórico de um plano fechado.
- **Prova:** leitura do chefe, conferindo os quatro documentos um contra o outro.

### Ondas

| Onda | Passos | Equipes |
|---|---|---|
| 1 | P-01, P-03, P-05 | Engine, Front (formato) e chefe — **em paralelo** |
| 2 | P-02, P-04, P-06, P-07 | Engine, Front, Electron — **em paralelo**, dependências da onda 1 já fechadas |
| 3 | P-08 | Documentação, sozinha |

---

## 7. Riscos

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| **O `id` semeado não reproduz o `appId` antigo** e quem já joga perde o save — exatamente o defeito que o plano veio consertar | baixa | **alto** | a prova de P-05 é igualdade byte a byte contra o `appId` medido em 2026-09-25, não "identidades diferem" |
| **O editor apaga o `id` ao salvar o projeto**, porque o gravador não conhece o campo | média | alto | é item explícito de P-05, com o Front como dono, e teste de ida e volta |
| **O `onError` vira desculpa para engolir mais erro** | baixa | médio | o padrão continua sendo `console.error`, e nenhuma borda nova entra fora das três nomeadas em P-01 |
| **A regex nova recusa um jogo já exportado** cujo `appId` tenha outra forma | média | alto | P-06 depende de P-05, e o `appId` semeado tem exatamente a forma da regex; o valor recusado passa a ser registrado, então o caso aparece em vez de sumir |
| **Prova humana em P-04** — nenhum teste cobre o caminho até a tela | alta | médio | dito como é: o chefe verifica no editor e na casca, e a auditoria recebe a evidência |

**O que sobra:** os 12 menores adiados; proteger por entidade, que segue fora; e o fato de a casca não ter dublê de teste, o que deixa `SAFE_APP_ID` e `useOwnUserFolder` sem rede no `npm run check` — já reservado ao `PL-4-08`.

---

## 8. Endurecimento

Plano escrito pelo chefe, com autorização do usuário, sem a banca do Planejamento — registrado no cabeçalho. Os achados que o originaram são os da auditoria de 2026-09-25, e a tabela de cobertura é esta:

| Achado da auditoria | Onde entra |
|---|---|
| 3 bloqueios | P-01/P-04 (canal de erro), P-05/P-06 (identidade), e a correção do `CLAUDE.md` e das docs já feita pelo chefe |
| 7 importantes | P-01 (`notify`, `endStep`), P-03 (contrato), P-06 (regex, exportação que não confere, trava), P-07 (marca) |
| 5 dos 17 menores | P-01 (`flush` do `stop`), P-02 (`stepping`), P-06 (teto e nome reservado), P-07 (caminho absoluto, mensagem de `EEXIST`) |
| 12 menores restantes | `PL-4-08`, nomeados na §1 |

## 8.1 A primeira auditoria, e o que ela derrubou

**2026-09-29 — BLOQUEADO, com 3 bloqueios, todos em código que o chefe escreveu.** Conferidos um a
um antes de aceitar, e corrigidos:

| # | O que era | Conserto |
|---|---|---|
| 1 | `writeProjectId` podia **destruir o `projeto.json` do usuário**: a guarda era só `source !== null`, então uma lista ou um número passavam, a inserção não casava e a reserialização gravava `{"0":"fase1","id":"…"}` por cima. E gravava com `writeFileSync` direto, sem temporário, ao contrário do `game-save.cjs`, que faz temporário e rename pelo motivo idêntico | leitura passa a recusar o que não é objeto simples; a escrita vai por temporário e `renameSync`; projeto ilegível **para a exportação** com problema em pt-BR, em vez de receber identidade de reserva |
| 2 | **`projeto.json` com BOM anulava o plano inteiro, em silêncio.** `JSON.parse` recusa o BOM, a identidade caía na de reserva — **a mesma para todos** — e o `id` nunca era semeado. Basta abrir o arquivo no Bloco de Notas e salvar. O repositório já sabia disso: o `game-save.cjs` trata BOM pelo mesmo motivo | o BOM é removido antes do parse, e **preservado no arquivo** — mexer na formatação do usuário é o que esta escrita evita |
| 3 | **Recorte do diff incompleto:** `examples/projeto-exemplo/projeto.json` e `plan.md` estavam sujos e fora do diff, então foram julgados pelo disco e não como alteração | os dois entraram no diff; o `plan.md` dizia que a identidade sai do nome, o que a decisão 94 tornou falso, e foi corrigido |

**Importantes fechados na mesma rodada:** `id` malformado já gravado não vira mais chave duplicada;
a identidade é calculada **antes** de a pasta de saída ser apagada, e falha de disco ao gravar o
`id` volta em `problems` em vez de virar stack trace; e a **terceira cópia** da forma do `id`, em
`app/project/validate.ts`, passou a importar de `electron/game-app-id.cjs` — ela não tinha o teto
de comprimento, então o editor abria calado um `id` que a exportação depois trocava por outro.

**Desvio de cerca declarado:** o conserto do `plan.md` e o do `app/project/validate.ts` são de
cerca alheia, feitos pelo chefe por serem correção de achado de auditoria deste plano, de poucas
linhas, com três equipes já encerradas. Fica registrado como desvio, não como norma.

**Registrado e não consertado, para o plano da Rodada 3:** `sharedUserFolder`, em
`electron/game-main.cjs`, é `app.getPath('userData')` antes do `setPath`, e portanto depende do
`productName` com que o jogo foi empacotado. Quando a Rodada 3 der `productName` próprio a cada
jogo, essa pasta muda e a migração vira no-op calado — o save de quem já jogava fica órfão. Este
repositório já trocou o nome do produto uma vez (`40982b1`).

## 8.2 A segunda auditoria, e o fechamento dos importantes

**2026-09-29 — APROVADO COM ATENÇÕES, zero bloqueios**, 9 importantes e 18 menores. O usuário
mandou fechar os importantes antes do commit. Um deles derrubou uma afirmação do chefe, e outro
derrubou uma promessa antiga da documentação.

**O chefe estava errado sobre o `id` do exemplo.** Ele havia dito que commitá-lo era certo, "é a
identidade estável do exemplo". Não é: `examples/projeto-exemplo` é o ponto de partida de quem
começa, e **quem copia a pasta leva a identidade junto** — duas cópias renomeadas passam a dividir
pasta de save, uma sobrescrevendo o progresso da outra, e a trava impede abrir a segunda. Antes da
decisão 94, renomear separava as duas. O `id` saiu do exemplo; a exportação o semeia.

**Arquivo e linha no erro de tempo de execução: não dá, e a documentação prometia.** A Front
recebeu o pedido de extrair os dois do `error.stack` **com a instrução explícita de parar e
devolver se não fosse confiável** — e devolveu, com o diagnóstico conferido no código:

- **O arquivo é confiável:** `app/project/ModuleRegistry.ts` escreve `//# sourceURL=stealthy:///…`
  em cada script, e o stack do V8 o mostra.
- **A linha não é:** é a do JavaScript **gerado**, deslocada pelo que o `new Function` acrescenta
  em volta, e o mapa embutido (`inlineSourceMap`) **só é aplicado pelo DevTools ao exibir, nunca
  ao `stack`**. Extrair daria um número que bate com o `.ts` só às vezes.

E o diagnóstico alcançou mais do que o pedido: o JSDoc de `describeCrash` afirmava que o
`sourceURL` dá "arquivo e linha de graça" — **falso quanto à linha desde sempre**, porque o
`event.lineno` do ouvinte de `window` também é do JS gerado. A promessa das docs já era meia
verdade antes desta cadeia.

**Decisão do chefe:** corrigir as três afirmações em vez de entregar um número não confiável. O
guia passa a prometer **em que parte do jogo** o erro aconteceu, e diz por que a linha não vem. O
que **fica registrado como melhoria possível, e não feita:** o arquivo sozinho **é** extraível do
stack, e "no passo do jogo, em `Heroi.ts`" seria melhor que o texto de hoje. Cabe num plano
pequeno, e não em fechamento de auditoria.

**Desvio de cerca declarado, de novo:** as duas docs e o JSDoc do `Play.tsx` foram corrigidos pelo
chefe, fora da cerca dele, por serem três frases factualmente falsas com as equipes já encerradas.
Registrado como desvio, não como norma.

## 8.3 O impasse da Documentação, e o que ele achou

**A Documentação parou em impasse nas 2 voltas**, e desta vez encontrou defeitos reais **no próprio
trabalho dela**. A rodada custou **842 mil tokens, 16 agentes e quase uma hora**, para texto — a
pior razão medida desde a rodada que originou o `PL-4-06`, e argumento a mais para a cadeia média.

**O achado que valeu a rodada inteira:** o guia e o `memory.md` prometiam que **reexportar o jogo**
devolve a pasta própria a quem não a tem. **É falso para metade dos casos.** Conferido no código:
`useOwnUserFolder` (`electron/game-main.cjs:116-128`) só falha **depois** de o `appId` ter sido
lido e aceito — quando o `mkdirSync` ou o `setPath` são recusados pelo sistema. Esse jogo **tem**
identidade; reexportá-lo tropeça no mesmo erro. Quem joga num Windows com a pasta de perfil
bloqueada por política leria o guia, reexportaria, e continuaria com o save na pasta dividida sem
entender por quê.

Os dois textos passaram a separar os sub-casos: **sem identidade utilizável**, reexportar resolve;
**com identidade e pasta negada**, é permissão na máquina de quem joga, e o console diz o código do
erro.

**Outro, na mesma linha:** a decisão 77 revista dizia que a pasta própria fecha a pendência "para
jogos de **nomes diferentes**". O recorte certo é **`id` diferente e pasta própria conseguida** —
copiar um projeto e renomear dá nomes diferentes com o mesmo `id`, e dois jogos sem pasta própria
dividem a compartilhada por mais diferentes que sejam os nomes.

**Saída de cerca, incorporada e declarada:** a tarefa dizia "não tocar `spec.md`", e o gerente da
Documentação o atribuiu assim mesmo. **O conteúdo está certo e é o lugar dele** — mudança de
formato de projeto é o que o `spec.md` documenta —, e o arquivo já estava no diff deste plano. Fica
incorporado, com o desvio de processo registrado: a cerca foi dita e não foi respeitada, e quem
pegou foi o revisor base da própria equipe.

**Corrigido pelo chefe, com a equipe em impasse:** os quatro achados acima, mais duas ambiguidades
de redação no guia. Declarado como desvio, pelo mesmo motivo das vezes anteriores — achado preciso,
equipe encerrada, e outra rodada custaria mais que o trabalho.

## 9. Histórico

- 2026-09-25 — a auditoria do `PL-4-03` saiu **BLOQUEADO**, com 3 bloqueios, 7 importantes e 17 menores. O chefe conferiu os três bloqueios e os três achados mais graves no código antes de relatar, e os confirmou.
- 2026-09-25 — o usuário decidiu a identidade por **`id` estável no `projeto.json`** entre três alternativas, e autorizou o chefe a escrever este plano em vez de disparar o Planejamento, pelo custo.
- 2026-09-25 — **erro de escopo do chefe, pego pelo hook de `tsc` e não por pessoa nenhuma.** O P-04 foi despachado só com `app/editor/Play.tsx` e `app/jogo/page.tsx`, mas o `onError` precisa atravessar o `LoadOptions` de `app/project/load.ts` para chegar ao `Game` — e esse arquivo não estava na cerca de ninguém naquela onda. O especialista escreveu a chamada e o tipo não existia, deixando dois `TS2353`. O chefe fechou o encanamento (campo no `LoadOptions` e repasse no `super()`), o que é `app/project/**` e portanto área do `front-projeto`; fica declarado. **A lição, para o plano seguinte:** um passo que liga duas pontas precisa da **ponte** na cerca, não só das duas pontas.
- 2026-09-25 — decisões do chefe sobre o que a Engine devolveu no P-01: com `onError` presente, o `console.error` **não** sai — o console é o padrão de quem não passa callback; e a frase final do erro é **condicional** ao laço estar rodando, porque "O jogo continua rodando" seria falsa dentro do `stop()`. As duas foram propostas pelo especialista, que declarou o desvio em vez de escondê-lo.
