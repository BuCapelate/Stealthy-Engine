# PL-5-08 — A HUD que o script do usuário alcança

- **Estado:** rascunho, aguarda aprovação
- **Pedido:** a §1 do `CLAUDE.md` promete «HUD, menus, diálogos e telas em HTML/CSS por cima» do
  canvas. **Nenhum projeto de usuário tem HUD em lugar nenhum** — nem no jogo exportado, nem na
  prévia do editor.
- **Criado em:** 2026-10-21 · **Aprovado em:** — · **Executado em:** —
- **Fase:** **Fase 4**. **Depende do [PL-5-07](PL-5-07-csp-no-jogo-exportado.md)**, que fecha a rede
  do jogo exportado antes de a HUD existir.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — API pública nova (`engine/index.ts`,
  `EntityGame`), módulo novo em `app/state/`, mudança na ponte documentada, refactor em mais de um
  módulo, e `blocks/` se a §3 decidir incluí-lo.
- **Escrito pelo chefe** a partir do parecer do arquiteto de jogos, que corrigiu **três** afirmações
  do enunciado. Ver §9.

---

## 1. Objetivo e limites

Um script de projeto põe texto e botão na tela, em HTML por cima do canvas, e isso funciona **no
editor e no jogo exportado**.

**O defeito é maior do que «falta passar `children`», e a correção de uma linha não existe.** Três
fatos, conferidos pelo chefe:

1. **A prévia do editor também não tem HUD.** `app/editor/Play.tsx:256-261` monta `GameCanvas` sem
   `children`, igual ao `app/jogo/page.tsx:190`. O único lugar do repositório que passa `children` é
   `app/exemplo/page.tsx:15-17`, e ali o jogo é módulo do próprio repositório.
2. **O modelo de HUD documentado é inalcançável para um projeto.**
   `docs/usando/03-hud-em-html.md:11,68,85` ensina `import … from '@/app/state'`, e o
   `ModuleRegistry` (`app/project/ModuleRegistry.ts:222-240`) resolve **`stealthy` e caminho
   relativo, e mais nada**. O arquivo também é `.tsx` com JSX, e a exportação compila só
   `scripts/**.ts` (`tools/build-game.mjs:161-189`).
3. **Logo, passar `children` no `app/jogo/page.tsx` não conserta nada:** não existe componente de
   usuário para pôr lá. Seria mudança que o gate aprova, que fecha a pendência no papel e **não
   entrega nada**.

**A §1 do `CLAUDE.md` não está errada; a documentação está.** A promessa de HTML por cima do canvas é
a arquitetura certa para 2D leve, e este plano a cumpre. O que mente é o
`docs/usando/03-hud-em-html.md`, que ensina React que o projeto não importa nem compila — e cujo
aviso **esta sessão escreveu errado**, dizendo que a HUD funciona na prévia. O aviso foi corrigido em
2026-10-21; a página inteira é o P-07 deste plano.

**Fora:** o `estilos.css` de projeto (plano próprio, **depois** deste, e depois do `PL-5-07`);
ponteiro no `Input` (item próprio e maior, que destrava carta, estratégia e aponte-e-clique **no
mundo**); `fillText` e desenho de HUD no canvas (§3, recusado); dependência nova — nada aqui pede
pacote.

**Aceite.** Um script de `examples/` cria um contador e um botão, os dois aparecem **na prévia do
editor e no jogo exportado**, o botão chama `resume()` e destrava um jogo pausado, e o
`npx tsc --noEmit` passa com o import vindo de `'stealthy'`.

## 2. Código conferido

Conferido pelo chefe em 2026-10-21.

| Arquivo e linha | Constatado |
|---|---|
| `app/editor/Play.tsx:256-261` | `GameCanvas` sem `children` |
| `app/jogo/page.tsx:189-190` | `GameCanvas` sem `children` |
| `app/exemplo/page.tsx:15-17` | o **único** lugar que passa `children` |
| `app/state/GameCanvas.tsx:14` | `create: (canvas: HTMLCanvasElement) => Game` — **um** argumento |
| **`app/state/GameCanvas.tsx:78-82`** | o overlay existe — `position: absolute; inset: 0; pointerEvents: none` — mas é renderizado **só quando `stage !== null`**, ou seja **depois** de o jogo existir |
| `app/state/Anchored.tsx:39-60` | inscreve **um** `game.subscribe`, compara com o último valor (`:51`) e escreve `style.transform` direto (`:55`) |
| `app/state/useGame.ts:13-19` | `useSyncExternalStore` sobre o mesmo `subscribe` |
| `engine/Game.ts:136-146,384-386` | `notify()` roda **uma vez por quadro**, no `afterFrame`, com `for…of` sobre `Set`, **sem alocação** |
| `engine/Entity.ts:18-31` | `EntityGame` — a porta do script para o jogo, seis membros |
| `engine/Game.ts:204` | **`setSceneLoader`** — precedente de alça registrada **depois** do `super()` |
| `app/project/ModuleRegistry.ts:169` | `new Function(...)` — o script já roda com todo o poder do realm |
| `engine/` | **zero** ocorrências de `fillText`, `measureText`, `pointer` e `mouse` |
| `blocks/model.ts:19` | `Value` é «sempre um número» — **texto não existe nos blocos** |

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D1 | **A HUD é construída pelo TypeScript do usuário, por `this.game.hud`** | o `ModuleRegistry` resolve só `stealthy`, então **o que não estiver em `engine/index.ts` é inalcançável** para quem programa na engine. Não é preferência de arquitetura: é consequência do registro de imports |
| D2 | **Zero campo novo no `ProjectFile`** | o formato é contrato público e versionado (§1). Esta é a maior economia disponível, e é o que separa esta saída das outras três |
| D3 | **A engine declara a interface; o DOM fica fora dela** | a §6 roda Vitest em ambiente `node` e a pureza manda o que vem de fora chegar por argumento. A engine ganha **um tipo**, não um toolkit de UI. Sem host — teste, headless — a HUD é implementação que não faz nada, e o script do usuário não quebra |
| D4 | **A API é RETIDA, não imediata** | `hud.label(...)` devolve um punho, e escrever no punho **compara com o último valor antes de tocar o DOM** — a mesma técnica do `Anchored.tsx:51`. API imediata (`hud.text(10, 10, …)` a cada passo) reconstruiria DOM 60 vezes por segundo: alocação em loop quente, proibida pela regra da engine, e recálculo de layout por quadro. **Se a API permitir isso, a decisão vira problema de desempenho em vez de solução** |
| D5 | **Seis verbos, e para: `label`, `button`, `panel`, `image`, `anchor`, `clear`** | no punho: `text`, `visible`, `enable`/`disable`. Mais que isso é escrever React de novo, pior |
| D6 | **Nada de `innerHTML`, e nada de classe CSS arbitrária nesta rodada** | o punho aceita **texto** e propriedades nomeadas. No minuto em que aceitar HTML, a saída (a) foi recriada por dentro desta, com a mesma borda de segurança e **sem** o campo no formato que a justificaria |
| D7 | **A API é em inglês** | decisão do usuário em 2026-10-21. `hud.label({ text, corner })`. A §6 manda código em inglês e toda a API já é assim — `moveAndCollide`, `wasPressed`, `goToScene`. Misturar criaria duas convenções na mesma superfície |
| D8 | **Só `transform` e `opacity` na implementação** | animar `left`, `top`, `width`, ou trocar texto todo quadro, força layout — é o único jeito de uma HUD de 20 elementos custar mais que a cena inteira. **Barra de vida é `transform: scaleX(k)`, nunca `width: k%`** |
| D9 | **O overlay passa a ser renderizado SEMPRE** | hoje `GameCanvas.tsx:78` só o renderiza depois de o jogo existir, e o jogo precisa do host para nascer. É o nó do plano, e a D10 o desata |

### A decisão que o chefe acrescentou ao parecer

| # | Decisão | Por quê |
|---|---|---|
| D10 | **O host chega por `setHudHost(host)` DEPOIS do `super()`, e não por um segundo argumento do `create`** | o parecer propôs mudar `create` para `(canvas, hudRoot) => Game`, o que quebra `app/exemplo`, `Play.tsx`, `jogo/page.tsx` e os trechos de `docs/`. **Mas este projeto já resolveu exatamente este problema:** o `setSceneLoader` (`engine/Game.ts:204`) existe porque o `GameOptions` é montado **dentro da lista de argumentos do `super()`**, antes de existir quem produz o carregador — é a decisão D6 do `PL-5-03`. A mesma forma serve aqui, e evita o refactor em quatro pontos de chamada. **A executar tem de conferir uma coisa antes de adotar:** que nada precise do host durante a construção do `Game` — se precisar, a D10 cai e volta o segundo argumento, e o plano diz isso em voz alta em vez de forçar |

### Recusadas, com preço

| Saída | Veredito | Preço |
|---|---|---|
| **(a) fragmento de HTML no projeto** | **não** | campo novo no formato, sanitização em `validate.ts` como borda de **segurança**, e **nenhuma forma de ligar valor** — na primeira vez que alguém quiser «Moedas: 3» inventa-se `data-bind`, e aí já é (b) com mais passos. E ainda precisaria desta saída por baixo, para o script achar os elementos |
| **(b) HUD declarativa em JSON** | **não** | mini-linguagem nova, contra «simplicidade primeiro» e «poucos conceitos antes do primeiro resultado». Precisa de versão no formato, validação, **e mapeamento próprio para blocos**. Só se defende se um dia houver editor visual de HUD — e aí o JSON é **saída** do editor, não coisa que o usuário escreve |
| **(d) compilar React/JSX na exportação** | **não** | `tools/build-game.mjs:170` usa `ts.transpileModule` arquivo por arquivo; precisaria de `jsx`, `.tsx` aceito, `react`/`react-dom` resolvíveis no `ModuleRegistry`, ponto de entrada no formato, e React **dentro do pacote de cada jogo** — contra «extremamente leve dos dois lados». E a pessoa precisaria de React antes de ver um número na tela. **O que a reprova sozinha: é inexpressável em blocos**, e pela §1 blocos são caminho de verdade até o fim |
| **desenhar a HUD no canvas** | **não** | exigiria espaço de tela no renderizador (hoje `engine/Renderer.ts:59-60` translada tudo pela câmera, então a HUD rolaria com o mapa), um gancho de desenho para o usuário (não existe), **`fillText`** — a operação mais cara do Canvas 2D, e já decisão registrada de não ter — ou fonte em bitmap, **e mouse no `Input`** para o botão ser clicável. Três ou quatro módulos novos para chegar onde o DOM já está, mais caro por quadro e mais feio |
| **HTML no editor, canvas no exportado** | **não** | dois modelos de HUD é o dobro de conceito e de documentação, com divergência garantida. A prova é que `Play.tsx:256` e `jogo/page.tsx:190` **já divergem** do único exemplo que funciona |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **Os blocos entram aqui?** Duas peças: «mostrar na tela ⟨nome⟩ = ⟨número⟩» (um `Statement`, irmão de `saveSet`) e **«quando clicarem no botão ⟨texto⟩»** (um `Handler`, irmão de `update` e `collide`) | **Sim, e a segunda vale mais que a primeira:** o botão é o lugar natural de `pause`, `resume`, `goToScene` e `quit`, então ele **fecha metade da lacuna da família `game` nos blocos** de graça. Limite honesto: `blocks/model.ts:19` diz que `Value` é sempre número, então **em blocos a HUD nasce numérica**, com rótulo fixo digitado na peça; texto variável espera o modelo ganhar valor de texto |
| 2 | **`hud.anchor(entidade)` entra?** | **Cortável.** É a versão sem React do `Anchored`, e é luxo de leitura: sprite no mundo entrega quase a mesma coisa por menos. Se o tempo apertar, corte este antes de qualquer outra coisa |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`** (`CLAUDE.md` §7).

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-01 | **`engine-senior`**, cerca `engine/Entity.ts`, `engine/Game.ts`, `engine/hud.ts`, especialidade 'API pública e contrato' | **opus** | **high** | é o tipo que define a forma de todo o resto, e a D10 tem de ser **conferida antes de adotada**. Errar aqui faz o DOM entrar na engine e quebrar a pureza da §3 |
| P-02 | `engine-api` | sonnet | high | `engine/index.ts`, JSDoc em pt-BR, `npm run types`, `examples/` |
| P-03 | **`front-senior`**, cerca `app/state/**`, especialidade 'ponte entre jogo e React' | **opus** | **high** | é onde a D4 e a D8 se ganham ou se perdem: comparação de sujeira e escrita só em `transform`/`opacity`. É também a D9, que muda quando o overlay nasce |
| P-04 | `front-jogo-hud` | sonnet | high | os três pontos de chamada — `Play.tsx`, `jogo/page.tsx`, `exemplo/page.tsx` — passam a entregar o host |
| P-05 | `blocos-gerador` + `blocos-pecas` | sonnet | high | as duas peças da pendente 1, se o usuário as aprovar |
| P-06 | **`front-senior`** | **opus** | **high** | o passo de **alcance**: o teste da §7. É a razão de ser do plano |
| P-07 | `docs-senior` | opus | high | reescrever o `03-hud-em-html.md`, que hoje ensina o que não roda |
| gerente | `stealthy-front-gerente` | sonnet | **high** | atravessa `engine/`, `app/state/`, `app/editor/`, `app/jogo/`, `blocks/` e `docs/`. É o plano mais largo da fase |
| revisor base | `stealthy-front-revisor` | sonnet | **high** | o risco é entregar sem alcance **pela quarta vez** |

## 5. Passos

| # | O quê |
|---|---|
| **P-01** | o tipo `HudHost` em `engine/`, `hud` em `EntityGame`, e a alça pela D10 |
| **P-02** | API pública, JSDoc, declarações geradas, `examples/` |
| **P-03** | a implementação em `app/state/`, sobre o overlay, com a D4 e a D8 |
| **P-04** | os três pontos de chamada entregam o host |
| **P-05** | as duas peças de blocos (pendente 1) |
| **P-06** | **o alcance, ponta a ponta, nas duas cascas** |
| **P-07** | o `03-hud-em-html.md` reescrito para a API que existe |

**Ondas:** P-01 → P-02, P-03 → P-04 → P-05, P-06 → P-07.

**Corte mínimo, se o tempo apertar: `label` e `button`.** Com esses dois saem os **quatro
indispensáveis de qualquer gênero** que o arquiteto nomeou — tela de título com Jogar, menu de pausa
com Continuar, tela de fim com Tentar de novo, e um número na tela. Sem eles, o que a engine exporta
é uma fase que roda, não um produto.

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **API imediata em vez de retida**, e 60 reconstruções de DOM por segundo | D4, e é o risco que transforma a solução em problema |
| **DOM entrar na engine** e quebrar a pureza da §3 | D3: a engine ganha um tipo, a implementação vive em `app/state/` |
| **Animar `width` ou trocar texto todo quadro** | D8. O sintoma não aparece no perfil de JS: aparece como «Recalculate Style» e «Layout» por quadro no DevTools |
| **A D10 não funcionar** porque algo precisa do host na construção | o P-01 **confere antes de adotar**, e se cair volta o segundo argumento do `create` — com o refactor nos quatro pontos de chamada |
| **A HUD aceitar HTML** e recriar a saída (a) por dentro | D6 |
| **Entregar sem alcance** | P-06 é passo próprio, e o revisor é obrigado a conferir rodando |
| **O plano crescer para dentro do `estilos.css`** | fora do escopo, e **depois** do `PL-5-07`: um `@font-face` com `url()` remota em CSS de terceiro é saída de rede por um caminho que ninguém olha |

## 7. O que prova

**A regra de alcance, obrigatória para todo plano que acrescente API pública:**

> **Um script de usuário consegue chamar isto, no editor e no jogo exportado.** O motivo de a regra
> existir está na §1 do [PL-5-06](PL-5-06-alcance-da-api.md): o mesmo modo de falha aconteceu **três
> vezes** nesta fase. Este plano **é** o quarto caso, achado antes de virar o quarto.

Concretamente: um script em `examples/` cria um contador e um botão só com `import … from
'stealthy'`; os dois aparecem **na prévia do editor e no jogo exportado**; o botão chama `resume()` e
destrava um jogo que o script pausou. E a medição que importa não é milissegundo: é **zero entrada de
«Recalculate Style» ou «Layout» por quadro** no DevTools, com a HUD ligada. Alvo de JS: menos de
0,5 ms por quadro, num orçamento de ~10 ms.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| bloqueia | o enunciado do chefe dizia que o defeito era o jogo exportado; **a prévia do editor tem o mesmo defeito** | §1, fato 1, com a linha do `Play.tsx` |
| bloqueia | o chefe teria proposto «passar `children`», que não entrega nada porque não existe componente de usuário | §1, fato 3 |
| alta | o guia de HUD ensina um import que o projeto não resolve, e o aviso que **esta sessão escreveu** dizia que a HUD funciona na prévia | aviso corrigido em 2026-10-21; a página é o P-07 |
| alta | API imediata seria o caminho intuitivo e mataria o desempenho | D4 |
| média | o parecer propôs mudar a assinatura do `create`, quebrando quatro pontos de chamada | D10, com o precedente do `setSceneLoader` — e com a condição de ser conferida antes de adotada |
| média | (d) parece a mais fiel à promessa da §1 | recusada, e o argumento que a mata é ser inexpressável em blocos |

## 9. Histórico

- 2026-10-21 — o chefe foi escrever este plano achando que era «passar `children` mais um campo no
  formato». Ao levantar o terreno descobriu que o `ProjectFile` não tem campo para HTML, e levou a
  pergunta ao arquiteto de jogos.
- 2026-10-21 — o arquiteto **corrigiu três afirmações do enunciado**: a prévia do editor também não
  tem HUD; o guia ensina um import inalcançável; e a §1 do `CLAUDE.md` está certa, é a documentação
  que mente. Recomendou a saída (c) numa forma específica, pôs a **CSP antes da HUD** na fila, e
  reprovou (d) por ser inexpressável em blocos. O chefe conferiu os três no código e acrescentou a
  D10, com o precedente do `setSceneLoader`.
