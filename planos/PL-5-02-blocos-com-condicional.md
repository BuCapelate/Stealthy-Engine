# PL-5-02 — Os blocos ganham condicional, comparação e aritmética

- **Estado:** **aprovado pelo usuário**, executado em 2026-10-19 com pendências abertas (§9)
- **Pedido:** fechar o defeito que o `CLAUDE.md` §1 descreve como **promessa falsa** — sem
  condicional, blocos não expressam regra nenhuma.
- **Criado em:** 2026-10-07 · **Aprovado em:** 2026-10-08 · **Executado em:** 2026-10-19
- **Fase:** complemento da **Fase 3**, que ficou marcada ✅ com a linguagem incompleta. **Não toca
  a Fase 4.**
- **Mudança significativa (CLAUDE.md §7):** **Sim** — muda `blocks/generate.ts` e `blocks/model.ts`,
  e muda o formato dos `.blocos.json`, que agora viajam entre usuários. Quando fechar, a promessa
  do §1 deixa de ser falsa e **aquele parágrafo tem de ser reescrito** — isso é mudança no
  `CLAUDE.md`, então é proposta ao usuário, não execução.
- **Escrito pelo chefe** a partir do levantamento da equipe de Planejamento, que voltou em impasse
  com 117 mil caracteres. Os onze achados abertos eram **de consolidação do documento**, não do
  trabalho: cabeçalhos duplicados e recados entre agentes deixados no texto. A substância foi
  aproveitada; a forma, não. Histórico na §9.

---

## 1. Objetivo e limites

Dar **linguagem** ao modelo de blocos: condicional, comparação, booleano e aritmética. O gerador
passa a emitir o TypeScript que uma pessoa escreveria.

**Dentro:** `blocks/` e os `.blocos.json` dos exemplos. **Fora:** `engine/`, `app/`, dependência
nova, e as peças que espelham a API da engine (`Camera`, `Sprite`, `TileMap`, `Scene`) — essas
esperam a API assentar, e são trabalho posterior.

**O argumento de "retrabalho zero" se confirma, com uma ressalva que o plano original achou.** Nada
aqui espelha API da engine: o único acoplamento da pasta é `generate.ts` lendo os membros de
`Entity` para barrar nome de variável. Mudança futura em `engine/` não reescreve nada disto. **A
ressalva:** as peças de API futuras vão editar os mesmos três arquivos, então pode haver conflito
de merge — o que é diferente de retrabalho.

**Aceite.** Um `.blocos.json` com `se`, comparação e conta gera TypeScript que compila, que o
usuário lê sem vergonha, e os `.blocos.json` que já existem continuam abrindo.

## 2. Código conferido

- **`blocks/model.ts`:** `Value` é `number | variable | axis | multiply | saveGet`. Não há
  condição, não há comparação, não há soma. Zero `controls_if`, `logic_compare`, `logic_boolean` e
  `math_arithmetic` em **todo** `blocks/*.ts`.
- **`blocks/definitions.ts`:** `COLOURS` tem 7 famílias; a `TOOLBOX` tem as categorias de hoje.
- **`blocks/fromWorkspace.ts`:** `toValue` **não recursa** — `axis_speed` e `save_get` têm forma
  fixa. Ele lê só `inputs.*.block`, e tem `LABELS` para o erro falar a língua da tela. `toBody`
  já monta corpo aninhado.
- **`blocks/ownership.ts`:** **relança tudo o que não é `BlockError`.** É isto que torna o limite
  de profundidade uma questão de robustez e não de estilo.
- **Os `.blocos.json` existentes** estão em `examples/projeto-exemplo/scripts/` e
  `public/exemplo/scripts/`, e `app/project/blocks.test.ts` os exercita.

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D1 | **Peças próprias, com prefixo `stealthy_`, não as de prateleira do Blockly** | as de prateleira vêm com texto em inglês e com formas que não cabem no modelo. A UI é em pt-BR pelo §4 |
| D2 | **`Condition` é tipo separado de `Value`** | assim o compilador impede booleano num buraco de número. `Value` continua numérico e só ganha a aritmética |
| D3 | **Os valores de dropdown são contrato do `.blocos.json` e não se renomeiam** | conta: `ADD`, `MINUS`, `MULTIPLY`, `DIVIDE`; comparação: `EQ`, `NEQ`, `LT`, `LTE`, `GT`, `GTE`; lógica: `AND`, `OR`; booleano: `TRUE`, `FALSE`. `MINUS` é o nome que o Blockly já usa |
| D4 | **Nenhuma sombra (`shadow`) na caixa de ferramentas** | o `fromWorkspace` lê só `inputs.*.block`, então sombra apareceria **preenchida na tela e vazia no código** — o pior tipo de divergência |
| D5 | **Limite de profundidade de aninhamento, e ele vira `BlockError`** | com `não` e `conta` encaixando sem fim, arquivo malicioso estoura a pilha; e o `ownership.ts` relança o que não é `BlockError`, **derrubando o editor**. Isto deixou de ser hipótese: pela §1 do `CLAUDE.md` o projeto **vem de outra pessoa** |
| D6 | **O modelo guarda o símbolo de TypeScript** (`===`, `<=`, `&&`), não um nome próprio | o gerador não traduz; emite o que está no modelo |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **A peça "espere N segundos" entra aqui?** | **Não.** Ela depende do `if` existir, e o arquiteto a classificou como peça, não como módulo. Vira item próprio depois — fazê-la aqui mistura linguagem com biblioteca |
| 2 | **Atualizar `docs/blocos/01-montando-com-blocos.md` nesta rodada?** | **Sim**, pela Documentação, depois do código. A tabela de peças e a seção "O que ainda não dá" ficam erradas no instante em que isto fechar |
| 3 | **Reescrever o parágrafo do `CLAUDE.md` §1** que hoje diz que a promessa é falsa | **Sim, quando fechar** — e é mudança no harness, então volta a você como proposta |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`**, pelo contrato do `CLAUDE.md`
§7. Omiti-la faz cada agente cair no padrão por papel, em silêncio.

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-01 | `blocos-gerador` | sonnet | high | os tipos do modelo decidem a forma de todo o resto; `Condition` à parte é o que impede booleano em buraco de número |
| P-02 | `blocos-pecas` | sonnet | medium | sete peças e duas categorias, como dado; o cuidado é a D4 (nada de sombra) |
| P-03, P-04 | **`blocos-senior`** | **opus** | **high** | a precedência e o recuo: é onde "TS legível" se ganha ou se perde, e parêntese errado produz código que compila dizendo outra coisa |
| P-05 | `blocos-gerador` | sonnet | high | as varreduras passam a descer em `body`, `otherwise` e condição; esquecer um ramo faz variável sumir do código gerado |
| P-06, P-07 | `blocos-conversao` | sonnet | high | o limite de profundidade é a D5, e é robustez contra arquivo de terceiro |
| P-08 | `blocos-dono` | sonnet | medium | o que `se` muda na propriedade, e exportar `Condition` |
| gerente, revisor | — | sonnet | medium | oito passos numa área só, em ondas curtas |

## 5. Passos

**A cerca é `blocks/` e os `.blocos.json` dos exemplos. Mais nada.** Três outras equipes trabalham
em paralelo, em `engine/`, `app/` e documentação.

**P-01 — os tipos.** `Condition` novo (comparação de dois `Value`, `&&`/`||`, `!`, booleano
literal). `Value` ganha a aritmética; `multiply` fica. `Statement` ganha `if` com `condition`,
`body` e `otherwise`.

**P-02 — sete peças e duas categorias:** `se`, `se/senão`, `comparar`, `e/ou`, `não`,
`verdadeiro/falso` e `conta`. Duas famílias novas de cor, duas categorias na caixa. **Sem sombra**
(D4). Teste das definições.

**P-03 — `valueToCode` e `conditionToCode` com precedência.** Parêntese **só onde muda o sentido**.
Pronto quando: `this.vida / 2 * step` sai **sem** parêntese — e há prova por reversão, porque
parentizar a divisão no passo por segundo é o erro intuitivo.

**P-04 — o `if` com recuo correto**, `else if`, poda de corpo vazio, e a prova de que o TypeScript
gerado **compila** (`transpileModule`).

**P-05 — as varreduras recursivas.** `readsOf`, `variablesOf`, `saveKeysOf` e `usesStep` passam a
descer nos corpos. **Correção do plano original, que a própria §2 dele refutou:** as duas que
recebem `Statement` ganham o caso `if` e descem em `body`/`otherwise`; as duas que recebem `Value`
ganham o caso da aritmética; **a condição é alcançada por duas funções novas**, porque `Value` não
contém condição.

**P-06 — a conversão do Blockly:** peças novas, `toCondition` simétrica ao `toValue`, rótulos novos
no `LABELS`, dropdown desconhecido virando `BlockError` com frase, e **o limite de profundidade**.

**P-07 — testes de conversão:** ponta a ponta, tipo, e profundidade.

**P-08 — dono do script:** o que `se` muda na propriedade, e `blocks/index.ts` exporta `Condition`
junto de `Statement` e `Value`, pela simetria.

**Ondas:** P-01 sozinho → P-02 e P-03 em paralelo → P-04 → P-05, P-06 → P-07, P-08.

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **Parêntese a mais ou a menos** gerando código que compila dizendo outra coisa | P-03 com lista de textos obrigatórios e prova por reversão; é por isso que vai no sênior |
| **`.blocos.json` existente parar de abrir** | o contrato da D3 e o teste de `app/project/blocks.test.ts` sobre os arquivos que já existem |
| **Arquivo de terceiro derrubando o editor** | D5: limite de profundidade virando `BlockError`, porque o `ownership.ts` relança o resto |
| **Sombra na caixa** parecendo preenchida e gerando buraco vazio | D4, e teste das definições |
| **Conflito de merge** com as peças de API futuras | aceito: mesmos arquivos, trabalho posterior. É conflito, não retrabalho |

## 7. O que prova

Um `.blocos.json` com `se`, comparação e conta, gerado pelo editor, cujo TypeScript **compila** e
cuja leitura um humano aprova. E o `pega-moedas` em blocos continuar abrindo e gerando o mesmo
código de hoje.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| alta | o plano original não distinguia `Value` de condição, e o gerador emitiria código que não compila | D2: `Condition` é tipo separado |
| alta | vocabulário de dropdown divergente entre seções (`SUBTRACT` vs `MINUS`) | D3 fixa o contrato, com `MINUS` por ser o nome do Blockly |
| alta | nada no plano falhava se a divisão saísse parentizada, e é o caso contraintuitivo | P-03 ganhou o texto obrigatório com prova por reversão |
| média | a §1 afirmava que as quatro varreduras descem em condição, e a §2 do mesmo plano provava o contrário | reescrito no P-05 |
| média | o limite de profundidade não existia, e `ownership.ts` relançaria o `RangeError` | D5 |
| média | a sombra na caixa produziria divergência entre tela e código | D4 |
| forma | 117 mil caracteres, cabeçalhos duplicados e recados entre agentes dentro do documento | o chefe reescreveu o plano |

## 9. Histórico

- 2026-10-07 — planejamento despachado em paralelo com o `PL-5-03` e com a Documentação da Rodada 3.
  **Voltou em impasse:** 27 agentes, 1,8 milhão de tokens, 60 minutos, e onze achados abertos.
- 2026-10-07 — **os onze achados eram de consolidação, não de conteúdo:** cabeçalhos repetidos,
  blocos de recado entre agentes (*"não colar no plano"*, *"Para o gerente consolidar"*), a §8 vazia
  enquanto a §7 afirmava que estava preenchida, e a §4 descrevendo passos diferentes dos da §5. O
  chefe aproveitou a substância e reescreveu a forma — **segunda vez seguida**, depois do `PL-5-01`.
  Isso é defeito do workflow de planejamento, não das pessoas dele, e está registrado no `memory.md`.
- 2026-10-19 — executado, e a correção dos 3 bloqueios da auditoria de 2026-10-08 entrou na mesma rodada. Entregue: as peças de Lógica e Contas nos blocos, e a recusa, na montagem, de `conta` com divisor zero. **Aberto:** o parágrafo da §1 do `CLAUDE.md` que chama a promessa dos blocos de falsa continua como estava, porque reescrevê-lo é proposta ao usuário; e a família `game` ainda falta nos blocos (ver o `PL-5-03`). Detalhe no [memory.md](../memory.md).
