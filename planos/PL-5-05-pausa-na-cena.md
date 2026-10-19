# PL-5-05 — A pausa do script sai do laço e vai para a cena

- **Estado:** **aprovado pelo usuário** na forma; aguarda aprovação deste documento
- **Pedido:** `game.pause()` chamado de dentro do script é **congelamento terminal** no jogo
  exportado. O usuário autorizou a correção em 2026-10-19, escolhendo a forma que o arquiteto de
  jogos recomendou.
- **Criado em:** 2026-10-19 · **Aprovado em:** — · **Executado em:** —
- **Fase:** item novo da **Fase 4**, na linha do `PL-5-03`. É pré-requisito de menu de pausa e de
  tela de fim de fase.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — muda o significado de três membros da API
  pública (`pause`, `resume`, `isPaused`), acrescenta um membro a `Entity`, toca `engine/Scene.ts`,
  `engine/Entity.ts` e `engine/Game.ts`, e pede `npm run types`.
- **Escrito pelo chefe** a partir do parecer do arquiteto de jogos e do levantamento do
  Planejamento, que voltou em impasse. Histórico na §9.

---

## 1. Objetivo e limites

Uma entidade consegue pausar e despausar o jogo **sozinha**, sem ajuda de fora. Hoje não consegue,
e no jogo exportado isso trava a partida para sempre.

**A frase que resume a forma:** quem congela o mundo é a **cena**, não o dono do tempo.

**Dentro:** `engine/Scene.ts`, `engine/Entity.ts`, `engine/Game.ts`, `engine/index.ts`,
`public/types/stealthy/` (por `npm run types`), `examples/duas-cenas/entidades.ts` e os testes de
tudo isso.

**Fora:** `GameLoop.ts` — **nenhuma linha**. `blocks/` (decisão 2 da §3). O slot de HUD do jogo
exportado (§1 do que fica fora, abaixo). Dependência nova: o arquiteto confirmou que nada do que
propôs precisa de uma.

**Aceite.** O teste «uma entidade pausa e despausa a si mesma sem ajuda de fora, e duas corridas
com a mesma entrada dão a mesma foto» passa, e o despausador externo de
`engine/determinism.test.ts` pode ser apagado.

**Fora deste plano, de propósito:** o jogo exportado não ter slot de HUD
(`app/jogo/page.tsx` renderiza `GameCanvas` sem `children`) é pendência **maior** e separada. Um
menu de pausa em HTML no jogo exportado depende das duas coisas, então este plano destrava metade.

## 2. Código conferido

Conferido pelo chefe em 2026-10-19, linha por linha. **Duas linhas que o parecer do arquiteto citou
mudaram desde então**, e estão corrigidas aqui.

| Arquivo e linha | Constatado |
|---|---|
| `engine/GameLoop.ts:85-91` | com `pausedFlag`, o laço pula `options.update(step)`; `draw()` e `afterFrame?.()` seguem rodando |
| `engine/Entity.ts:84` | `visible = true` — campo simples, opta fora do desenho |
| `engine/Entity.ts:87` | `collidable = true` — campo simples, opta fora da colisão |
| `engine/Scene.ts:148` | `update(step)` começa |
| `engine/Scene.ts:162-163` | `entity.animation.update(step)` e `entity.update(step)` |
| `engine/Scene.ts:170` | `this.checkCollisions()`, que é O(n²) em `:224` |
| **`engine/Scene.ts:172`** | **`this.sortDrawOrder()` está DENTRO do `update`** — ninguém tinha notado, e manda na D3 |
| `engine/Game.ts:120` | `applyPendingScene()` dentro do `update` |
| `engine/Game.ts:136,139` | `afterFrame:` e a **segunda** chamada de `applyPendingScene()` (o parecer dizia `:140`) |
| `engine/Game.ts:202` | `this.loop.resume()` dentro de `Game.resume()` |
| `engine/Game.ts:265,301` | `applyPendingScene()` e o `this.loop.resume()` dentro dela (o parecer dizia `:291`) |
| `engine/Input.ts:69` | `endStep()`, chamado só de dentro do callback de `update` (`Game.ts:133`, no `finally`) |
| `engine/Entity.ts:18-31` | `EntityGame` entrega ao script `isPaused`, `pause()`, `resume()`, `goToScene`, `restartScene`, `quit` |
| `engine/determinism.test.ts:241-251` | despausa **de fora**, por `game.subscribe`, com o comentário «Quem despausa é de fora do passo, como a HUD: o update não roda com o jogo pausado» |
| `app/jogo/page.tsx` | renderiza `GameCanvas` **sem `children`**, e `children` é o slot de HUD (`app/state/GameCanvas.tsx:21`) |
| `blocks/` (10 arquivos) | busca por `pause|goToScene|restartScene|quit`: **zero em todos** |

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D1 | **A flag de congelado é da `Scene`; `Entity` ganha `runsWhilePaused = false`** | é o **terceiro membro de uma família que o usuário já aprendeu**: `visible` opta fora do desenho, `collidable` fora da colisão, `runsWhilePaused` fora do update. Conceito novo a aprender: quase zero |
| D2 | **`GameLoop.pause()`/`resume()` não mudam uma linha, e passam a ser a pausa DA CASCA** | a casca sempre pode despausar, porque a casca tem botão. O laço segue em passo fixo e o `endStep` segue sendo chamado, então **o determinismo se preserva de graça** |
| D3 | **Congelada, a cena pula `entity.update`, `animation.update` e `checkCollisions` — mas NÃO pula `sortDrawOrder`** | achado do chefe ao conferir: o `sortDrawOrder` está em `Scene.ts:172`, dentro do `update`. Pulá-lo faria mudar `layer` parar de valer com o jogo pausado, e um menu de pausa é justamente onde se mexe em camada |
| D4 | **`Game.pause()`, `resume()` e `isPaused` guardam o nome e passam a operar a flag da cena** | a forma da API pública não muda, então nada do que já existe quebra de compilar. O significado muda, e o novo é o que o usuário já esperava |
| D5 | **`pause()` recusa congelamento sem saída** | se nenhuma entidade tem `runsWhilePaused`, nada continuaria rodando para despausar. Script é entrada do usuário, logo é borda, e a §6 permite validar ali. A frase diz o que fazer, não o que houve |
| D6 | **Pausado, o jogo custa MENOS** | a colisão O(n²) de `Scene.ts:170,224` não roda. É o oposto do risco usual de camada de atualização, e vale dizer no plano porque mata a objeção de desempenho antes de ela existir |

### Recusadas, e o plano diz por quê

| O quê | Por que não |
|---|---|
| **Gancho `whilePaused` no `GameLoop`** | quadro pausado **não é passo fixo**, é quadro de vsync: a 60Hz, 144Hz ou em aba de fundo a contagem muda, e o determinismo que a §6 promete cai. Mais a armadilha do `Input.endStep()` (`Input.ts:69`), chamado só de dentro do `update`: pausado o `pressed` nunca é limpo, então ler `wasPressed` ali daria **pisca-pisca de um quadro por tecla** |
| **Pausa com dono** | não resolve nada — o dono continua sem código rodando. E «você não pode despausar, não foi você que pausou» é a fala de sistema que a §1 proíbe |
| **Os quatro modos da Godot** (`inherit`/`pausable`/`when_paused`/`always`) | existem porque ela tem árvore de nós; esta engine tem lista plana. **Um booleano entrega 95%** |
| **Menu de pausa embutido na engine** | HUD é HTML por cima, pela §1. Falta a flag, não a tela |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **A faxina entra aqui?** Com a pausa fora do laço, o `loop.resume()` de `Game.ts:301` perde a razão (a cena nova nasce não congelada) e a cópia de `applyPendingScene` em `Game.ts:139` fica desnecessária — o comentário dela diz literalmente «porque o update não roda com o jogo pausado» | **Não nesta rodada.** Remover a cópia muda o comportamento de «pausei no editor e o script tinha pedido troca de cena»: a troca passaria a esperar o Continuar. Parece certo para pausa de casca, mas o `pauseWatch` do editor é desta mesma semana e ainda não tem quilometragem. Fica como item próprio, com a Front olhando |
| 2 | **As peças de blocos entram aqui?** | **Não.** A família `game` INTEIRA falta nos blocos — `goToScene`, `restartScene`, `quit` e pausa, zero ocorrências nos 10 arquivos. Fazer só a pausa deixa três lacunas abertas e dá a impressão de que fechou. **Recomendo plano próprio para a família toda.** Enquanto isso, **a promessa dos dois caminhos continua quebrada nesse ponto**, e o plano diz isso em voz alta |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`** (`CLAUDE.md` §7). Omiti-la faz
cada agente cair no padrão por papel, em silêncio.

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-01 | `engine-nucleo` | sonnet | medium | um campo em `Entity`, no formato de `visible` e `collidable` que já estão ali |
| P-02, P-03 | **`engine-senior`**, cerca `engine/Scene.ts` e `engine/Game.ts` | **opus** | **high** | é o congelamento seletivo com a D3 (o `sortDrawOrder` continua rodando) e a mudança de significado de três membros públicos. Errar aqui faz menu de pausa não desenhar na ordem certa, ou a casca perder o poder de despausar |
| P-04 | `engine-nucleo` | sonnet | high | a recusa da D5, e a frase que diz o que fazer |
| P-05 | `engine-api` | sonnet | high | JSDoc dos três membros com significado novo, `engine/index.ts`, `npm run types`, e `examples/` voltando a compilar |
| P-06 | `engine-api` | sonnet | medium | o exemplo para de ensinar a armadilha: `examples/duas-cenas/entidades.ts` |
| P-07 | **`engine-senior`** | **opus** | **high** | o teste de determinismo que prova a correção e **apaga o despausador externo**. É a prova do plano inteiro |
| gerente | `stealthy-engine-gerente` | sonnet | **high** | `engine/Scene.ts`, `Game.ts` e `Entity.ts` são disputados por quatro passos: a sequência das ondas é o serviço |
| revisor base | `stealthy-engine-revisor` | sonnet | high | o risco é a D3 ser esquecida e o teste não pegar, porque ordem de desenho com jogo pausado não aparece em teste de unidade óbvio |

## 5. Passos

**Cerca:** `engine/` e `examples/duas-cenas/entidades.ts`.

| # | O quê |
|---|---|
| **P-01** | `Entity.runsWhilePaused = false`, no formato de `visible` e `collidable` |
| **P-02** | a `Scene` ganha a flag de congelado, e o `update` passa a pular o que a D3 manda — e só isso |
| **P-03** | `Game.pause()`, `resume()` e `isPaused` passam a operar a flag da cena; `GameLoop` intocado |
| **P-04** | `pause()` recusa congelamento sem saída, com frase em pt-BR |
| **P-05** | API pública, JSDoc, declarações geradas e `examples/` |
| **P-06** | o exemplo ensina o menu que despausa, em vez da armadilha |
| **P-07** | o teste de determinismo, e o despausador externo apagado |

**Ondas:** P-01 → P-02 → P-03 → P-04 → P-05, P-06 → P-07.

**Escreva o P-07 ANTES da correção e confirme que ele falha hoje.** O arquiteto foi explícito:
**não gastem tempo com benchmark**, o custo está abaixo do ruído e não haveria o que mostrar.

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **Pular o `sortDrawOrder` junto** e fazer `layer` parar de valer pausado | D3, com a linha citada na §2. É o risco que só apareceu ao conferir o código |
| **A casca perder o poder de despausar**, e o congelamento virar terminal de outro jeito | D2: `GameLoop` não muda uma linha, e a casca opera o laço, não a cena |
| **O editor dessincronizar de novo** — o `pauseWatch` deriva o rótulo de `game.isPaused`, cujo significado muda | o P-03 mantém o nome e a forma de `isPaused`; o gerente confere `app/editor/pauseWatch.ts` como **leitura**, sem editar (é cerca da Front) |
| **A recusa da D5 barrar jogo legítimo** — alguém pausa um quadro e despausa pela casca | a recusa é só quando **nenhuma** entidade tem `runsWhilePaused`; e se isso incomodar na prática, a D5 é a primeira coisa a cortar |
| **Teste escrito para passar** em vez de provar | o P-07 tem de falhar ANTES, e a prova é apagar o despausador externo: se ele ainda for necessário, a correção não funcionou |

## 7. O que prova

**A regra de alcance, que o usuário mandou passar a exigir em 2026-10-19 e que vale para todo plano
que acrescente API pública:**

> **Um script de usuário consegue chamar isto, no editor e no jogo exportado.** Autocomplete que
> oferece o que ninguém alcança é pior que ausência, porque custa o tempo de quem tenta. O motivo de
> a regra existir está na §1 do [PL-5-06](PL-5-06-alcance-da-api.md): o mesmo modo de falha
> aconteceu **três vezes** nesta fase, e nenhum dos três planos tinha a frase que o pegaria.

Aqui ela morde de um jeito específico, e quem executar tem de olhar para isso: `runsWhilePaused` é
campo de `Entity`, logo alcançável por quem estende `Entity` — **mas `pause()`, `resume()` e
`isPaused` chegam ao script pelo contrato `EntityGame` (`engine/Entity.ts:18-31`), e é ele que
precisa continuar expondo os três depois da mudança de significado.** Confira isso antes de fechar o
plano, não depois.

E a prova concreta: uma entidade de menu, com `runsWhilePaused = true`, pausa e despausa o jogo
**sozinha**, pela tecla, sem ajuda de fora. Duas corridas com a mesma entrada dão a mesma foto. E
`engine/determinism.test.ts:241-251` perde o despausador externo sem o arquivo ficar vermelho.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| alta | o gancho `whilePaused`, que seria a escolha intuitiva, põe passo variável no dono do tempo e quebra o determinismo | recusado na §3, com o motivo e com a armadilha do `endStep` escrita |
| alta | pausado, o `sortDrawOrder` deixaria de rodar e mudar `layer` pararia de valer | D3 — achado do chefe ao conferir a §2, não estava no parecer |
| média | o parecer citava `Game.ts:140` e `:291`, e o código está em `:139` e `:301` | §2 corrigida, com a divergência registrada |
| média | fazer só a pausa nos blocos daria a impressão de que a família `game` fechou | pendente 2, com recomendação de plano próprio e a promessa quebrada dita em voz alta |
| forma | o levantamento voltou com 291 mil caracteres e achados de consistência interna depois de 4 voltas | o chefe escreveu este documento a partir do parecer e do levantamento. Quarta vez seguida; está na §9 |

## 9. Histórico

- 2026-10-19 — o arquiteto de jogos respondeu à pergunta de projeto, recusou a forma que o chefe
  teria escolhido (o gancho no laço) e trouxe três fatos novos: o teste de determinismo da própria
  engine já contornava o defeito por fora; o jogo exportado não tem nem slot de HUD; e a família
  `game` inteira falta nos blocos. O usuário escolheu a forma da cena.
- 2026-10-19 — o Planejamento voltou em **impasse depois de 2 voltas**, com 291 mil caracteres.
  **Quarto planejamento seguido a falhar na consolidação, e não no conteúdo.** A substância veio
  boa. O defeito de consolidação que o chefe havia introduzido — o `limpar()` apagando a seção
  inteira quando o especialista abria a resposta respondendo à crítica — foi consertado antes desta
  rodada, e nesta rodada **nenhuma seção foi descartada**, o que prova o conserto; sobrou a variante
  «Como resolvi cada ponto da crítica», que casar por literal não pegava, e que passou a casar por
  padrão. O que **não** se resolveu é o tamanho: um documento desse porte não fecha consistência
  interna em duas voltas. Registrado no `memory.md` como defeito do workflow.
