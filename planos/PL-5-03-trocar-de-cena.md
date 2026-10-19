# PL-5-03 — A engine troca de cena, e o que vai de carona

- **Estado:** **aprovado pelo usuário**, executado em 2026-10-19 com pendências abertas (§9)
- **Pedido:** fechar o bloqueador que o arquiteto de jogos apontou — `engine/Game.ts:32` declara
  `readonly scene: Scene`, criada uma vez na 69. **Um `Game` é uma cena para sempre**, logo não
  existe menu, segundo nível nem fim de jogo.
- **Criado em:** 2026-10-07 · **Aprovado em:** 2026-10-08 · **Executado em:** 2026-10-19
- **Fase:** item novo da **Fase 4**, com a nota de que destrava menu, segundo nível e fim de jogo.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — muda a **API pública** da engine (`Game`,
  `Scene`, `EntityScene`, ganchos da entidade), toca o save (a semente) e o refactor passa de um
  módulo. `public/types/stealthy/` precisa de `npm run types`, e `examples/` para de compilar se a
  API quebrar.
- **Escrito pelo chefe** a partir do levantamento do Planejamento, que voltou em impasse com 172 mil
  caracteres e nove achados — quase todos de consistência interna do documento. Histórico na §9.

---

## 1. Objetivo e limites

A engine passa a trocar de cena **pelo próprio jogo**, com a alça de pausar e terminar, o `onStart`
que a cena nova exige, a ordem de desenho, e o aleatório com semente.

**E o formato já promete o que a engine não entrega:** `ProjectFile.scenes` é uma **lista**, mas só
a `startScene` é carregada. Hoje a lista é peso morto.

**Os nomes, numa versão só** — eles vão para o autocomplete de quem programa: `goToScene(name)`,
`restartScene()`, `pause()`, `resume()`, `isPaused`, `quit()`, `SceneLoader`, `setSceneLoader`.
**Não existem `goTo` nem `restart`.**

**Fora:** dependência nova, `blocks/` (outra equipe está lá, e as peças de cena para blocos são
trabalho **posterior** a este), e o que a §9 do `CLAUDE.md` proíbe.

## 2. Código conferido

- `engine/Game.ts:32` — `readonly scene: Scene`; criada em `:69`. `pause()` em `:132` e `resume()`
  em `:137` **existem e são inalcançáveis do script**.
- `engine/Entity.ts:18-37` — `EntityScene` expõe `tileSize`, `input`, `sound`, `save`, `add`,
  `remove`, `find`, `overlapping`, `isSolid`. E nada mais.
- `engine/Entity.ts:85-95` — a entidade tem `update`, `onCollide` e `onDestroy`. Não há `onStart`.
- `engine/defineEntity.ts:6-14` e `:16` — os ganchos reconhecidos estão em **dois** lugares,
  `EntityConfig` e `HOOKS`. **Um gancho novo tem de entrar nos dois**, ou vira campo de instância
  sem erro de compilação — o pior modo de falha, porque o usuário escreve e nada acontece.
- `engine/Renderer.ts:62-68` — desenha na ordem de inserção; `drawDebug` em `:139-146` **repete o
  laço**, então ele também precisa concordar com a ordem nova.
- `engine/Camera.ts:39` — `follow` pode estar segurando entidade da cena velha.
- `engine/Sound.ts:70` — **`stopAll()` também esquece os sons carregados**, e quem os carregou foi o
  `ProjectGame` (`app/project/load.ts:190`), **uma vez só**. Então a troca de cena **não pode
  chamá-lo**: calaria a cena velha e deixaria o jogo mudo para sempre.
- Zero ocorrências de `random` e `seed` em `engine/`. O `Save` guarda `number | string | boolean`.

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D1 | **`game.scene` vira getter, sem setter público** | existe **um** caminho de troca, e ele desmonta o que a cena velha segurava. Setter público deixaria trocar sem desmontar |
| D2 | **A alça entra como UM membro de `EntityScene`, chamado `game`** | e o **contrato fica em `Entity.ts`**, não importando a classe `Game` — a §3 do `CLAUDE.md` manda as setas apontarem para dentro, e a entidade não pode depender do tempo |
| D3 | **A ordem de desenho sai de um índice SEPARADO de `scene.entities`** | ordenar aquele array mudaria a ordem do `update` e **mexeria no determinismo**, que o projeto declara como valor. Desempate: ordem de inserção |
| D4 | **`onStart` roda uma vez por entidade, antes do primeiro `update` dela — inclusive para a criada durante o jogo** | senão a entidade que nasce no meio da partida nunca se monta |
| D5 | **A semente vai ao save** | sem isso, carregar um jogo diverge do que foi salvo, e o determinismo deixa de valer no único lugar onde o jogador percebe |
| D6 | **O `SceneLoader` é registrado por `setSceneLoader`, DEPOIS do `super()`, e NÃO vem em `GameOptions`** | achado do levantamento: o `ProjectGame` monta o `GameOptions` **dentro da lista de argumentos do `super()`** (`app/project/load.ts:180-187`), antes de os sons carregarem em `:190`. Um carregador em `GameOptions` teria de existir antes de o objeto que o produz existir |
| D7 | **O `Game` constrói a cena em branco, já ligada a `input`, `sound` e `save`; o carregador só a povoa** | mantém `engine/` pura: ela nunca sabe que disco existe |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **`quit()` faz o quê, concretamente?** No jogo exportado fecha a janela; no editor não pode fechar o editor | **chama o `onError`/`onQuit` de quem hospeda**, e cada casca decide: o jogo fecha, o editor para a prévia. A engine não conhece janela |
| 2 | **Isto vira Fase 5 junto do `PL-5-01`?** | **Sim** — são os dois pré-requisitos de produto, não entregas da exportação |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`** (`CLAUDE.md` §7). Omiti-la faz
cada agente cair no padrão por papel, em silêncio.

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-01 | `engine-nucleo` | sonnet | low | dois números de ajuste em `settings` |
| P-02 | `engine-som-save` | sonnet | high | gerador de aleatório **puro e determinístico**, e a semente no save |
| P-03, P-05 | **`engine-senior`** | **opus** | **high** | a cirurgia de ciclo de vida: montar, ordenar e desmontar cena, mais a alça. É onde vaza memória e onde o determinismo se perde |
| P-04 | `engine-som-save` | sonnet | high | calar a cena velha **sem** esquecer os sons carregados — a armadilha do `stopAll` |
| P-06 | `engine-desenho` | sonnet | high | o índice de desenho, e o depurador concordando com ele |
| P-07 | `engine-api` | sonnet | high | API pública, JSDoc em pt-BR, `npm run types`, e `examples/` voltando a compilar |
| P-08 | `front-projeto` | sonnet | high | a ponta de `app/project/`: as cenas chegam prontas e o carregador é registrado |
| P-09 | `engine-nucleo` | sonnet | high | determinismo ponta a ponta: mesma semente e mesma entrada, duas vezes, mesmo estado |
| gerente, revisor | — | sonnet | medium | nove passos numa área, em ondas |

## 5. Passos

**Cerca:** `engine/` e o que `app/project/` precisar para carregar cena. **Outras equipes estão em
`blocks/`, `app/editor/` e documentação ao mesmo tempo.**

| # | O quê |
|---|---|
| **P-01** | os números de ajuste de camada e de semente, em `settings` |
| **P-02** | o gerador de aleatório com semente, puro e testado |
| **P-03** | `onStart`, `layer`, a alça no contrato de `EntityScene`, e a cena que monta, ordena e desmonta |
| **P-04** | calar o som da cena velha **sem** esquecer os sons carregados |
| **P-05** | o `Game` troca de cena: a alça concreta, o nome da cena corrente, a semente e o canal do carregador |
| **P-06** | o `Renderer` desenha pelo índice, e o depurador concorda com ele |
| **P-07** | API pública, JSDoc, declarações geradas e `examples/` |
| **P-08** | a ponta de `app/project/`: as cenas chegam prontas, o carregador é registrado |
| **P-09** | determinismo, ponta a ponta |

**Ondas:** P-01, P-02 em paralelo → P-03 → P-04, P-06 em paralelo → P-05 → P-07, P-08 → P-09.

**Uma afirmação do levantamento que NÃO foi confirmada, e que a execução tem de conferir antes de
usar:** o plano original afirmou que `loop.stop()` não serve porque `GameLoop.start()` ignora
chamada com o laço rodando. O revisor base conferiu `engine/GameLoop.ts:63-66` e **não bate**. Quem
executar o P-05 **confere e devolve o que achar**, em vez de herdar a afirmação.

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **Vazar ciclo de vida na troca** — câmera seguindo entidade morta, som da cena velha, inscritos pendentes | D1: um caminho só, e ele desmonta. P-03 e P-04 existem para isso |
| **`stopAll()` deixar o jogo mudo para sempre** | P-04, e está na §2 com arquivo e linha |
| **Ordenar `scene.entities` e quebrar o determinismo** | D3: índice separado. É o risco que o arquiteto nomeou antes de existir código |
| **`onStart` entrar em um só dos dois lugares do `defineEntity`** | vira campo de instância **sem erro de compilação**: o usuário escreve e nada acontece. P-03 tem de cobrir os dois |
| **Quebrar a API pública** e os exemplos | P-07, e o `examples/` é o gate disso por desenho (§5) |
| **Engasgo na troca** | estimativa do arquiteto: 1 a 5 ms para montar as entidades da cena nova — aceitável numa transição, e **é estimativa, não medição** |

## 7. O que prova

Um jogo com **duas cenas** e um menu: começa no menu, vai para a fase, perde, volta ao menu. Mais o
teste de determinismo que o `CLAUDE.md` §6 já pede, agora **com sorteio**: mesma semente e mesma
sequência de entrada, duas vezes, mesmo estado final.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| alta | o carregador de cena não cabe em `GameOptions`, porque o `ProjectGame` o monta dentro do `super()` | D6: `setSceneLoader` depois do `super()` |
| alta | `Sound.stopAll()` esquece os sons carregados, e a troca de cena os perderia para sempre | P-04, com a linha citada na §2 |
| alta | ordenar `scene.entities` mudaria a ordem do `update` | D3: índice de desenho separado |
| média | `onStart` em um só dos dois lugares do `defineEntity` falha em silêncio | condição de pronto do P-03 |
| média | afirmação sobre `loop.stop()` que o `GameLoop.ts` não confirma | marcada na §5 como **a conferir pela execução**, não herdada |
| forma | 172 mil caracteres, cabeçalhos duplicados, §4 numerando passos diferentes da §5, §8 vazia enquanto a §7 trazia a tabela | o chefe reescreveu o plano |

## 9. Histórico

- 2026-10-07 — despachado em paralelo com o `PL-5-02` e com a Documentação da Rodada 3. **Voltou em
  impasse:** 27 agentes, 2,4 milhões de tokens, 96 minutos, nove achados abertos.
- 2026-10-07 — **terceiro planejamento seguido a falhar na consolidação, não no conteúdo.** Os três
  juntos custaram cerca de **6,2 milhões de tokens** e os três foram reescritos à mão pelo chefe. A
  substância vem boa — este plano achou o problema do `GameOptions`, o do `stopAll` e o dos dois
  lugares do `defineEntity`, que ninguém teria visto sem abrir o código. O que não funciona é a
  última etapa. **Está registrado no `memory.md` como defeito do workflow**, com a recomendação de
  cortar a etapa de consolidação e deixar o chefe montar o documento a partir das seções.
- 2026-10-19 — executado, e a correção dos 3 bloqueios da auditoria de 2026-10-08 entrou na mesma rodada. Entregue: `goToScene`, `restartScene`, `sceneName`, `setSceneLoader`, `quit`, `onStart`, `layer` e o sorteio reprodutível, em TypeScript, com cena inexistente dando erro em pt-BR que lista as existentes. A afirmação marcada na §5 como "a conferir pela execução" — que `loop.stop()` não serviria porque `GameLoop.start()` ignoraria chamada com o laço rodando — **não se confirmou**. **Aberto:** a família `game` (`pause`, `goToScene`, `restartScene`, `quit`) **não existe nos blocos** — zero ocorrências em `blocks/` —, então a troca de cena só vale para quem programa. Detalhe no [memory.md](../memory.md).
