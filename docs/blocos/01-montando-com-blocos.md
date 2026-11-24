# Montando com blocos

A aba **Blocos** monta um script arrastando peças, como no Scratch. O que você monta vira um
arquivo TypeScript de verdade — o mesmo que você escreveria à mão — e é esse arquivo que roda.

A aba mostra o script que está aberto na aba **Código**: para trocar de script, escolha lá.

## Mão única

Os blocos escrevem o código, e o código não volta para os blocos. Cada peça que você mexe
reescreve o `.ts` do script na hora; abra a aba **Código** para ver o que saiu.

Se você editar esse `.ts` à mão, os blocos param de escrever nele. Nada é apagado: as peças ficam
onde estão, e a aba avisa. O botão **Voltar a usar os blocos** faz as peças reescreverem o código
de novo, e só depois de você confirmar, porque a edição à mão se perde.

## Onde as peças ficam

Um script montado em blocos tem um arquivo ao lado dele:

```
scripts/
  Moeda.ts            o código, que é o que roda
  Moeda.blocos.json   as peças, com a posição de cada uma
```

O projeto de exemplo mostra os dois jeitos no mesmo jogo: o herói é escrito em TypeScript, e a
moeda é montada em blocos.

## As peças

| Peça | O que faz |
|---|---|
| quando atualizar | Roda a cada passo do jogo. |
| quando encostar em … | Roda ao encostar em outra entidade, pelo nome do script dela. Sem nome, vale para qualquer uma. |
| mover x … y … | Move respeitando as paredes. Os valores são velocidade, em pixels por segundo. |
| teclado … / … × … | Quanto as teclas pedem num eixo, vezes a velocidade. As teclas vêm do `projeto.json`. |
| destruir | Tira a entidade do jogo. |
| variável … começa em … | Cria um número que a entidade guarda entre um passo e outro. |
| guardar … em … | Troca o valor de uma variável. |
| somar … em … | Soma ao valor de uma variável. Um número negativo tira. |
| valor de … | O número que a variável guarda agora. |
| tocar som … | Toca um som de `assets/`, pelo nome do arquivo sem a extensão. |
| guardar no save … o valor … | Guarda um número que continua lá quando o jogo for aberto de novo. |
| valor do save …, se não houver … | O número guardado no save. Enquanto não houver nada, vale o outro. |
| se … então … | Só faz o que está dentro quando a condição é verdadeira. |
| se … então … senão … | Faz o primeiro grupo quando a condição é verdadeira, e o segundo quando não é. |
| … = … (e ≠, <, ≤, >, ≥) | Compara dois números e responde sim ou não. |
| … e … / … ou … | Junta duas condições. Com "e" as duas precisam valer; com "ou", basta uma. |
| não … | Vira a condição do avesso. |
| verdadeiro / falso | Uma condição que vale sempre o que você escolheu. |
| … + … (e -, ×, ÷) | Faz a conta de dois números. Encaixa em qualquer lugar que pede um número. |
| tecla … foi apertada / está segurada / foi solta | Responde sim ou não sobre uma ação, que pode ser de tecla ou de botão do mouse, pelo nome que ela tem no `projeto.json`. Encaixa no buraco do "se". |
| ir para a cena … | Troca para outra cena do projeto, pelo nome dela. A troca acontece no fim do passo. |
| recomeçar a cena | Começa a cena de agora outra vez, do zero, no fim do passo. |
| encerrar o jogo | Grava o save e encerra o jogo. |
| pausar | Para o jogo no fim do passo. |
| continuar | Tira o jogo da pausa. |
| mostrar na tela … = … | Escreve na tela o nome e o número, e troca o texto quando o número muda. |
| encostou na parede em cima / embaixo / à esquerda / à direita / em qualquer lado | Responde sim ou não: neste passo, o movimento bateu numa parede desse lado. Encaixa no buraco do "se". |
| está no chão | Responde sim ou não: a entidade está apoiada no chão. Só vale com a peça "física desta entidade" no script. |
| física desta entidade: gravidade … queda máxima … atrito … quique … | Liga a física: a entidade cai, bate nas paredes e desacelera. É um chapéu, sem nada dentro, e cada script tem no máximo um. |
| pular com força … | Dá um impulso para cima, e só quando a entidade está no chão. Precisa da peça "física desta entidade". |
| velocidade x / y = … | Troca a velocidade da entidade num eixo, em pixels por segundo. Precisa da peça "física desta entidade". |
| quando clicarem no botão … | Cria um botão na tela com esse texto e roda o que está dentro quando clicam, mesmo com o jogo pausado. |
| ponteiro x / y no mundo / na tela | O número da posição do mouse. "No mundo" acompanha a câmera; "na tela" fica fixo, para a HUD. |
| roda do mouse | O número da roda neste passo: -1 para cima, 1 para baixo, 0 parada. |
| o ponteiro está sobre esta entidade | Responde sim ou não: o mouse está em cima da entidade. Encaixa no buraco do "se". |
| mostrar / esconder o cursor | Mostra ou esconde a setinha do mouse sobre o jogo. |

Cada família mora na sua categoria da caixa de ferramentas. **Lógica** tem o "se", o "se/senão", a
comparação, o "e"/"ou", o "não", o "verdadeiro/falso" e a tecla. **Contas** tem a conta, junto do
número solto. **Jogo** tem ir para a cena, recomeçar a cena, encerrar o jogo, pausar e continuar. **Física** tem a "física desta entidade", o "pular com força" e a "velocidade x / y = …".
**Mouse** tem o "ponteiro x / y", a "roda do mouse", o "o ponteiro está sobre esta entidade" e o "mostrar / esconder o cursor". **Tela** tem o
"mostrar na tela" e o "quando clicarem no botão".

## Decidir e calcular

Até aqui um script só fazia a mesma coisa a cada passo. Com **Lógica** ele passa a escolher, e com
**Contas** a calcular. É o que faltava para os blocos expressarem uma regra.

### Condição: o buraco do "se"

O "se" tem um buraco em forma de pergunta de sim ou não, e só aceita peças que respondem isso:
comparação, "e"/"ou", "não" e "verdadeiro/falso". Número não encaixa ali, e condição não encaixa
onde se pede número.

```
quando atualizar
  se  tempo ≥ 60  então
        destruir
      senão
        somar 1 em tempo
```

gera

```ts
update(): void {
  if (this.tempo >= 60) {
    this.destroy()
  } else {
    this.tempo += 1
  }
}
```

O que o gerador faz para o código sair como alguém o escreveria:

- Um "se" dentro do "senão" vira `else if`, e não um `else` com outro bloco dentro.
- Um ramo vazio não gera bloco vazio. "Se" sem nada dentro e sem senão desaparece do código; com
  só o senão preenchido, a condição sai invertida: `if (!pronto) { … }`.

### Comparar, juntar e negar

A lista da comparação mostra o símbolo da matemática, e o código leva o do TypeScript:

| Peça | Código |
|---|---|
| `=` | `===` |
| `≠` | `!==` |
| `<`, `>` | `<`, `>` |
| `≤`, `≥` | `<=`, `>=` |
| `e` | `&&` |
| `ou` | `\|\|` |
| `não` | `!` |
| `verdadeiro`, `falso` | `true`, `false` |

```
se  (vida > 0)  e  não (tempo ≥ 60)  então …
```

gera `if (this.vida > 0 && !(this.tempo >= 60)) {`.

O parêntese só aparece onde ele muda o sentido, e nunca por precaução. No TypeScript o "e" pesa
mais que o "ou", como a multiplicação mais que a soma: um "ou" com um "e" dentro sai
`a || b && c`, e um "e" com um "ou" dentro ganha o parêntese, `(a || b) && c`. Confira na aba **Código** quando a
condição tiver mais de duas partes.

### Contas

A conta tem quatro operações: `+`, `-`, `×` e `÷`, que geram `+`, `-`, `*` e `/`. Ela devolve um
número, então encaixa em "mover", "guardar … em …", "somar … em …", "guardar no save" e dentro de
uma comparação, e também dentro de outra conta.

| Peças | Código |
|---|---|
| `vida + 10 × 2` | `this.vida + 10 * 2` |
| `(vida + 10) × 2` | `(this.vida + 10) * 2` |
| `vida ÷ 2` em "mover x" | `this.move(this.vida / 2 * step, 0)` |
| `vida + 10` em "mover x" | `this.move((this.vida + 10) * step, 0)` |

Aqui também o parêntese vem da precedência do TypeScript: `10 × 2` dentro de uma soma sai sem
parêntese, e a soma dentro de uma multiplicação ganha. A divisão é a de números reais, a mesma do
TypeScript: 7 ÷ 2 dá 3,5.

### Dividir por zero

Uma peça **"conta" que divide por um 0 escrito nela** é recusada na montagem. O script não gera
código, o `.ts` fica como estava, e a aba mostra a frase:

> Moeda: uma peça "conta" está dividindo por 0; troque o divisor por um número diferente de zero.

(com o nome do seu script no começo). Isso vale em qualquer profundidade: dentro de outra conta,
de uma comparação ou de um "se".

O limite é honesto: só o **0 escrito na peça** é visto antes de rodar. Se o divisor é uma
variável, o teclado ou um valor do save, ninguém sabe o número até o jogo rodar, e a montagem
passa. Se esse valor for 0 na hora, a conta dá um resultado sem sentido (`Infinity`, ou `NaN` se for 0 ÷ 0) e nada reclama.
Quando a divisão pode chegar a zero, proteja-a com um "se" que confira o divisor antes.

## Trocar de cena, recomeçar e encerrar

A categoria **Jogo** tem três peças: "ir para a cena …", "recomeçar a cena" e "encerrar o jogo". Elas
se encaixam em qualquer lugar onde cabe uma ação, e quase sempre ficam dentro de um "se". A peça
"tecla …", da categoria **Lógica**, é a pergunta que costuma abri-lo.

Um menu simples:

```
quando atualizar
  se  tecla confirmar foi apertada  então
        ir para a cena fase-1
      senão
        se  tecla sair foi apertada  então
          encerrar o jogo
```

gera

```ts
import { Entity } from 'stealthy'

export default class Menu extends Entity {
  update(): void {
    if (this.input.wasPressed('confirmar')) {
      this.game.goToScene('fase-1')
    } else if (this.input.wasPressed('sair')) {
      this.game.quit()
    }
  }
}
```

O `else if` do código sai sozinho quando o "senão" tem só um "se" dentro, como em "Decidir e calcular". Não existe peça "senão se" na caixa.

A tecla tem três estados, que geram `wasPressed` (foi apertada), `isHeld` (está segurada) e
`wasReleased` (foi solta). O nome que você digita é o da **ação**, a que está em `keys` no
`projeto.json`, e não o da tecla do teclado. Um nome que não está lá nunca dispara, e nada avisa.

O que acontece quando a peça roda:

- A troca de cena e o recomeço acontecem no **fim do passo**. As peças que estão embaixo dela
  ainda rodam neste passo.
- A cena nova chega em branco; a [página 08](../usando/08-trocar-de-cena-e-sorteio.md) conta o que
  a povoa.
- Um nome de cena que não existe é apontado pela engine ao rodar, com o nome pedido e as cenas que
  existem.
- "Encerrar o jogo" grava o save antes de sair.

Nome de cena vazio e nome de tecla vazio são recusados na montagem, com uma frase que diz qual peça
está sem nome.

## Física e paredes

Duas perguntas e três peças tratam de parede e de queda. As perguntas moram em **Lógica** e as peças
em **Física**.

- **encostou na parede** ⟨em cima, embaixo, à esquerda, à direita ou em qualquer lado⟩ responde se o
  movimento deste passo bateu numa parede daquele lado. Vale **só no passo em que o "mover" bateu**:
  no seguinte, se a entidade não bateu de novo, volta a ser "não". Funciona sem física nenhuma.
- **física desta entidade** é um chapéu, como o "quando atualizar", mas sem nada dentro: só quatro
  números. Com ele a entidade passa a cair, bater nas paredes e desacelerar sozinha.
- **está no chão**, **pular com força** e **velocidade x / y = …** só fazem sentido com esse chapéu.

Os quatro números do chapéu nascem preenchidos:

| Campo | Começa em | O que é |
|---|---|---|
| gravidade | 900 | Quanto a velocidade para baixo cresce, em pixels por segundo ao quadrado. Com 0 não cai, e serve para o jogo visto de cima. |
| queda máxima | 600 | A velocidade para baixo nunca passa disso, em pixels por segundo. Não há "sem limite" na peça: um número bem alto, como 100000, faz o mesmo efeito. |
| atrito | 0 | Quanto a entidade desacelera por conta própria, em pixels por segundo ao quadrado. 0 é sem atrito. |
| quique | 0 | De 0 a 1: 0 bate e para, 1 devolve toda a velocidade. |

Um projétil que some ao bater na parede:

```
quando atualizar
  mover x 300 y 0
  se  encostou na parede em qualquer lado  então
    destruir
```

Um personagem que anda, cai e pula do chão:

```
física desta entidade: gravidade 900  queda máxima 600  atrito 0  quique 0

quando atualizar
  velocidade x = teclado left / right × 120
  se  tecla pular foi apertada  e  está no chão  então
    pular com força 400
```

Regras da montagem:

- "pular com força", "velocidade x / y = …" e "está no chão" sem o chapéu "física desta entidade"
  no script são recusados, com a frase (o nome do seu script vem no começo):
  > as peças "pular", "velocidade" e "está no chão" precisam do chapéu "física desta entidade" no script; adicione-o
- Dois chapéus de física no mesmo script também:
  > há mais de um chapéu "física desta entidade"; deixe só um e junte os números nele
- O corpo da física nasce no começo da cena, e a física roda **no começo** de cada passo, antes do
  resto do "quando atualizar". Por isso "encostou na parede" e "está no chão" enxergam o que o corpo
  bateu naquele mesmo passo, e "pular com força" e "velocidade x / y = …" só valem a partir do passo
  seguinte.
- Num script com física, não dá para criar uma variável chamada `body`; a montagem recusa com a frase:
  > a variável "body" é o campo do corpo da física desta entidade: use outro nome para ela

Um inimigo que patrulha, indo e voltando entre duas paredes:

```
variável direcao começa em 1
física desta entidade: gravidade 0  queda máxima 600  atrito 0  quique 0

quando atualizar
  velocidade x = direcao × 60
  se  encostou na parede à direita  então
    guardar -1 em direcao
  se  encostou na parede à esquerda  então
    guardar 1 em direcao
```

O que roda a cada passo sobrescreve o que veio antes. Um "velocidade x = -60" solto dentro do "se"
seria desfeito no passo seguinte pelo "velocidade x = 60" de cima; por isso quem muda de ideia é a
variável, e a velocidade só a lê.

## Clicar com o mouse

Não existe uma peça de clique: o botão do mouse é uma tecla como as outras. No `projeto.json`, ponha
o botão numa ação (`MouseLeft`, `MouseMiddle` ou `MouseRight`) e use a peça de tecla com o nome dela:

```json
"keys": { "clicar": ["MouseLeft"] }
```

Para destruir a entidade quando clicarem nela:

```
quando atualizar
  se  tecla clicar foi apertada  e  o ponteiro está sobre esta entidade  então
    destruir
```

"tecla clicar foi apertada" vale só no passo do clique, e o "e" junta com a pergunta de onde o mouse
está. Clique em cima de um botão da tela não chega ao jogo.

## Menu de pausa e placar

A categoria **Tela** põe texto e botão por cima do jogo. Um menu de pausa com placar:

```
quando atualizar
  se  tecla pausa foi apertada  então
    pausar
  mostrar na tela pontos = valor de pontos

quando clicarem no botão Continuar
  continuar
```

O "quando clicarem no botão" é um chapéu, como o "quando atualizar": o botão nasce no começo da
cena, com o texto que você digitou, e o que está dentro roda no clique. O clique chega **com o jogo
pausado**, e é por isso que o "continuar" de dentro dele tira o jogo da pausa. A pausa vale no fim
do passo, e as peças que estão embaixo do "pausar" ainda rodam nele.

O que o gerador faz:

- O nome do "mostrar na tela" é um nome como o de uma variável: letras, sem espaço nem acento.
  `pontos` vale; `Meu ouro` é recusado na montagem com a frase
  `"Meu ouro" não serve como nome para mostrar na tela: use letras, sem espaço nem acento.`
  (com o nome do seu script no começo).
- O valor mostrado é um número, e o texto na tela é o nome, dois pontos e o número.
- Dois "mostrar na tela" com o mesmo nome dividem o mesmo texto: ele é trocado, não repetido.
- Os textos empilham do canto de cima à esquerda, e os botões a partir de baixo, no centro, na
  ordem em que aparecem nas peças.
- Botão sem nada dentro não é criado. Botão sem texto é recusado.
- "Mover" dentro de "quando clicarem no botão" é recusado: só funciona em "quando atualizar".
- A tela nasce no começo da cena e some sozinha quando a cena troca.

## Quando algo falta

Peça com buraco vazio não gera código. A aba mostra o que falta, e o `.ts` continua como estava
na última montagem completa. Peça solta na área de trabalho, fora de um "quando", não faz nada —
como no Scratch.

Pode deixar a montagem pela metade e ir olhar o código: ao voltar, os blocos continuam
escrevendo. Mas se você **reabrir o projeto** com as peças incompletas, os blocos não escrevem
até você confirmar: com a montagem pela metade não dá para saber se o código foi editado à mão
enquanto o editor estava fechado, e na dúvida o arquivo fica protegido.

Peça desativada, pelo menu do botão direito, fica cinza e não gera código.

## O que ainda não dá

- **Sortear.** Não há peça para sortear um número. Isso só existe em TypeScript: veja
  [Trocar de cena, encerrar e sortear](../usando/08-trocar-de-cena-e-sorteio.md).
- **Texto variável na tela.** O "mostrar na tela" mostra um nome e um número; não há peça para
  escrever uma frase que muda, nem para pôr imagem, posição ou cor na tela.
- Escolher a cena e a tecla de uma lista: hoje se digita o nome.
- Tecla com nome que não está no `projeto.json` nunca dispara, e nada avisa.
- Começar um script novo em blocos pelo editor.
- Escolher o outro script de uma lista, no "quando encostar": por enquanto o nome é digitado.
- Andar na diagonal na mesma velocidade de andar reto. Com as peças de hoje, a diagonal sai mais
  rápida; em TypeScript isso se corrige, como faz o herói do exemplo.

O que **mudou** em relação a antes: condição, comparação e conta existem, e agora também trocar de
cena, recomeçar a cena, encerrar o jogo, pausar, a tecla, o texto e o botão na tela, e também a parede
e a física: perguntar se encostou numa parede, e fazer a entidade cair, pular e quicar; e o mouse:
onde está o ponteiro, a roda, clicar numa entidade e esconder o cursor. Os blocos já expressam uma regra de jogo e um
jogo de mais de uma cena. O que falta é o resto da engine ao alcance das peças, e este documento
não promete quando chega.
