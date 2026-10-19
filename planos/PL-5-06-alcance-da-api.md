# PL-5-06 — A API que existe passa a ter alcance

- **Estado:** rascunho, aguarda aprovação
- **Pedido:** fechar o modo de falha que apareceu **três vezes** nesta fase: a engine constrói a
  capacidade, o lado `app/` nunca a liga, e o autocomplete anuncia o que ninguém consegue chamar.
- **Criado em:** 2026-10-19 · **Aprovado em:** — · **Executado em:** —
- **Fase:** **Fase 4**, como item de fechamento. Não acrescenta capacidade: dá alcance à que já foi
  paga.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — muda a **API pública** da engine
  (`EntityGame`) e o **formato do projeto** (`ProjectFile`), toca `app/project/` e pede
  `npm run types`.
- **Escrito pelo chefe**, a partir da auditoria de 2026-10-19 e de um padrão que ele mesmo causou.
  Ver §9.

---

## 1. Objetivo e limites

**O padrão, nomeado, porque é o motivo deste plano existir:**

| A engine construiu | O `app/` nunca ligou | Como apareceu |
|---|---|---|
| `setSceneLoader`, `goToScene`, `restartScene` | ninguém chamava | **bloqueio nº 1** da auditoria de 2026-10-08 |
| o slot de HUD (`children` do `GameCanvas`) | `app/jogo/page.tsx` não passa | pendência aberta, e **maior do que parecia** (§3, pendente 1) |
| `createRandom`, a semente, `recordRandomState` | `EntityGame` não expõe, `ProjectGame` não alimenta | **importante nº 3** da auditoria de 2026-10-19 |

Três vezes o mesmo modo de falha, e **nenhum dos três planos tinha, no «o que prova», a frase que
pegaria**: *um script de usuário consegue chamar isto, no editor e no jogo exportado*. A regra nova
está na §7 deste plano, e passa a valer para todo plano que acrescente API pública.

**Dentro, dois itens:**
1. **O sorteio com semente ganha alcance** — `EntityGame` expõe `random`, e o `projeto.json` passa a
   poder dizer a semente.
2. **O `scenes` do `OpenProject` ganha dono** — hoje ele é lido do disco e descartado, e de quebra
   criou um modo de falha que impede abrir o projeto.

**Fora:** o slot de HUD do jogo exportado, que a §3 explica por que não cabe aqui. Fora também:
dependência nova, `blocks/` (a família `game` nos blocos é decisão de escopo própria, registrada no
`PL-5-05`), e o que a §9 do `CLAUDE.md` proíbe.

**Aceite.** Um script de projeto escreve `this.game.random.int(1, 6)` e compila; duas partidas de um
projeto com semente declarada dão a mesma sequência; e um projeto cujo `cenas/fase2.json` foi
apagado à mão **abre com aviso** em vez de recusar abrir.

## 2. Código conferido

Conferido pelo chefe em 2026-10-19.

| Arquivo e linha | Constatado |
|---|---|
| `engine/Entity.ts:18-31` | `EntityGame` expõe seis membros: `isPaused`, `goToScene`, `restartScene`, `pause`, `resume`, `quit`. **Zero ocorrências de `random` no arquivo** |
| `engine/Game.ts:65` | `readonly random` existe no `Game`, com JSDoc |
| `engine/Game.ts:32` | `GameOptions.seed?: number` existe |
| `app/project/load.ts` | **Zero ocorrências de `seed`.** O `ProjectGame` nunca alimenta a opção |
| `engine/settings.ts` | `DEFAULT_SEED = 1`. Logo **todo jogo nasce com a mesma semente** |
| `engine/random.ts`, `engine/index.ts` | `createRandom` é exportado, mas um gerador criado assim é **paralelo**: não entra no save nem na continuidade que `recordRandomState` existe para garantir |
| `app/project/open.ts:102-113` | `openProject` lê **todas** as cenas do disco |
| `app/editor/store.ts` | **não guarda** `OpenProject.scenes` |
| `app/editor/Play.tsx:66,88` | chama `readScenes` **de novo** a cada Jogar |
| `app/project/open.ts:38-54` | `readScene` levanta `ProjectFormatError` quando nome listado não tem arquivo — e isso **impede abrir o projeto** |
| `app/editor/actions.ts:101-107` | `openProjectAction` só loga a frase no console |
| `app/project/format.ts:44-61` | `ProjectFile` tem `format`, `name`, `id?`, `icon?`, `width`, `height`, `scale`, `keys`, `scenes`, `startScene`. **Nada para HTML ou HUD** |

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D1 | **`EntityGame` passa a expor `random`, somente leitura** | é o canal que o script usa, e a §3 do `CLAUDE.md` manda o contrato ficar em `Entity.ts` sem importar `Game` — como já é com os outros seis membros |
| D2 | **A semente vem do `projeto.json`, campo opcional** | opcional porque jogo que não sorteia não deve precisar declarar nada, e porque campo novo obrigatório quebraria todo projeto que já existe — e o formato é **contrato público** pela §1 |
| D3 | **Cena listada sem arquivo passa a ser AVISO na abertura, não recusa** | hoje o projeto não abre, então o usuário **não tem por onde consertar a lista de dentro do editor**. O erro certo é na hora de Jogar, que é quando a cena é necessária de verdade |
| D4 | **O `scenes` ganha UM dono, e o outro lado consome dele** | ler duas vezes não é só desperdício: são duas verdades sobre o mesmo projeto, e elas vão divergir na primeira edição não salva |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **O slot de HUD do jogo exportado entra aqui?** O chefe disse ao usuário que os três eram «o mesmo defeito» e pediu um plano só. **Isso estava impreciso** | **Não, e o motivo é de tamanho.** Passar `children` é uma linha, mas não serve para nada: o usuário precisa de um lugar onde **escrever** a HUD, e o `ProjectFile` não tem campo para HTML (conferido, §2). Então o item de verdade é: como o usuário autora a HUD, onde o formato a carrega, como a exportação a copia, e — o mais sério — **como ela é segura, já que o projeto vem de outra pessoa e HTML de terceiro no mesmo realm do jogo é borda de segurança**. Isso é plano próprio, e provavelmente o maior que falta na Fase 4 |
| 2 | **Quem é o dono do `scenes`, o store ou o `Play`?** | **O store.** Ele já é a verdade do projeto aberto para todo o editor, e o `Play` passa a consumir dele com a cena da tela por cima — que é o que protege a edição não salva. Tirar `scenes` do `openProject` seria a alternativa, mas aí a leitura volta a acontecer a cada Jogar |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`** (`CLAUDE.md` §7).

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-01 | `engine-nucleo` | sonnet | **high** | `EntityGame` é contrato em `Entity.ts`, e a armadilha é importar `Game` sem perceber e inverter a seta de dependência da §3 |
| P-02 | `engine-api` | sonnet | high | API pública, JSDoc em pt-BR, `npm run types`, e `examples/` continuando a compilar |
| P-03, P-04 | **`front-senior`**, cerca `app/project/**`, especialidade 'projeto e formato' | **opus** | **high** | o campo novo no formato é **contrato público** e passa pelo `validate.ts`, que a §1 chama de borda de segurança; e a D3 muda o que acontece ao abrir projeto estragado, que é o caminho pelo qual o jogo de outra pessoa chega |
| P-05 | `front-paineis` | sonnet | high | o store passa a guardar `scenes` (pendente 2) |
| P-06 | `front-jogo-hud` | sonnet | high | o `Play` e o `app/jogo/page.tsx` consomem do dono único |
| P-07 | **`front-senior`** | **opus** | **high** | é o passo de ALCANCE: o teste que prova que um script de usuário chama `this.game.random` e que a semente do `projeto.json` chega. É a razão de ser do plano |
| gerente | `stealthy-front-gerente` | sonnet | **high** | atravessa `engine/` e `app/`, e o `app/project/` é disputado por três passos |
| revisor base | `stealthy-front-revisor` | sonnet | **high** | o risco é entregar de novo sem alcance: conferir o P-07 de fato, não o relato dele |

## 5. Passos

**Ondas:** P-01 → P-02 → P-03 → P-04 → P-05, P-06 → P-07.

| # | O quê |
|---|---|
| **P-01** | `EntityGame` expõe `random`, sem importar `Game` |
| **P-02** | API pública, JSDoc, declarações geradas, `examples/` |
| **P-03** | `ProjectFile.seed?` no formato, validado em `validate.ts` como borda |
| **P-04** | `ProjectGame` alimenta `GameOptions.seed`; cena ausente vira aviso (D3) |
| **P-05** | o store guarda `scenes` |
| **P-06** | o `Play` e o `app/jogo/page.tsx` consomem do store |
| **P-07** | **o alcance, ponta a ponta** |

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **`Entity.ts` importar `Game`** e inverter a seta da §3 | P-01, e os outros seis membros já são o modelo a seguir |
| **Campo novo quebrar projeto que já existe** | D2: opcional. E há projeto de exemplo no repositório para provar |
| **A D3 virar abertura silenciosa de projeto estragado** | o aviso é em pt-BR, nomeando a cena, e o erro na hora de Jogar continua existindo |
| **Entregar sem alcance pela quarta vez** | P-07 é passo próprio, com o revisor obrigado a conferir rodando |
| **Duas verdades sobre as cenas divergirem** | D4 e a pendente 2: um dono |

## 7. O que prova

**A regra nova, que passa a valer para todo plano que acrescente API pública:**

> **Um script de usuário consegue chamar isto, no editor e no jogo exportado.** Um plano que
> acrescente membro à API pública não sai sem esta frase provada por teste. Autocomplete que oferece
> o que ninguém alcança é pior que ausência, porque custa o tempo de quem tenta.

Para este plano, concretamente: um script de `examples/` escreve `this.game.random.int(1, 6)` e o
`npx tsc --noEmit` passa; um `projeto.json` com semente declarada dá a mesma sequência em duas
partidas; e um projeto com `cenas/fase2.json` apagado **abre**, avisa, e recusa só no Jogar.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| alta | o chefe disse ao usuário que os três itens eram do mesmo tamanho, e não são | pendente 1, com o motivo conferido: o formato não tem campo para HTML |
| alta | o padrão já se repetiu três vezes e nenhum plano tinha a frase que o pegaria | a regra da §7, agora obrigatória |
| média | `createRandom` dá uma saída que PARECE resolver e não resolve, porque o gerador paralelo não entra no save | dito na §2, para quem executar não oferecer essa saída ao usuário |
| média | a D3 pode virar abertura silenciosa de projeto estragado | o aviso nomeia a cena, e o erro no Jogar continua |

## 9. Histórico

- 2026-10-08 — a auditoria achou que o `PL-5-03` entregou troca de cena sem alcance: `setSceneLoader`
  não tinha chamador nenhum em `app/`. Foi **bloqueio**, e fechou na volta 1.
- 2026-10-19 — a auditoria achou o mesmo modo de falha no sorteio, e o chefe conferiu: zero `random`
  em `engine/Entity.ts`, zero `seed` em `app/project/load.ts`.
- 2026-10-19 — o chefe nomeou o padrão ao usuário e **assumiu a causa**: os três planos foram escritos
  por ele, e nenhum pedia alcance no «o que prova». O usuário escolheu um plano só para a fiação e
  mandou passar a exigir alcance. Ao escrever este documento o chefe descobriu que o item da HUD é
  **maior** do que ele havia dito, e o separou em vez de encaixá-lo à força — está na pendente 1.
