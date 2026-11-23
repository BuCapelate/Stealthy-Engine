# 08 — Trocar de cena, encerrar e sortear

Um jogo de uma cena só acaba rápido. Esta página mostra como sair de uma cena para outra,
recomeçar a que está rodando, encerrar o jogo e sortear números que se repetem igual na próxima
partida. Tudo aqui é chamada no **jogo**, e não na entidade: de dentro de um script você chega
nele por `this.game`.

O que a entidade enxerga do jogo são seis coisas, e só elas: `goToScene`, `restartScene`,
`pause`, `resume`, `isPaused` e `quit`. O resto do jogo, como `sceneName` e `random`, é para quem
monta a classe do jogo ou lê de fora da cena.

## Trocar de cena

```ts
import { Entity } from 'stealthy'

export default class Porta extends Entity {
  update(): void {
    if (this.input.wasPressed('confirmar')) this.game.goToScene('fase-2')
  }
}
```

O nome é o da cena **como o projeto a lista**: é o mesmo nome que aparece no editor e no
`projeto.json`. Não é caminho de arquivo, não leva `.json`.

No editor e no jogo exportado você não precisa registrar nada: as cenas do projeto são carregadas
antes do primeiro quadro, e a troca já as encontra.

Três fatos que evitam surpresa:

- **A troca acontece entre passos, nunca no meio de um.** O `update` que chamou `goToScene`
  termina inteiro na cena velha, e o passo seguinte já roda na nova. Duas chamadas no mesmo passo:
  vale a última.
- **A cena velha é desmontada.** Cada entidade recebe `onDestroy`, os sons que estavam tocando
  calam, e a câmera solta quem seguia e esquece o limite manual. A cena nova chega em branco.
- **A HUD some sozinha.** Textos, botões e imagens de `this.game.hud` pertencem à cena: a nova
  cria os dela no `onStart`. Veja a [página 03](03-hud-em-html.md).
- **A cena nova nasce andando.** Se o jogo estava pausado, a troca despausa; cena que abrisse
  congelada não teria como se destravar.

Se o nome não estiver na lista de cenas do projeto, o jogo diz isso em pt-BR, com o nome que você
pediu e as cenas que existem — não é uma falha calada. No editor a frase vai para o console e a
prévia para; no jogo exportado ela aparece na tela. Nome vazio, ou que não seja texto, é recusado
na hora da chamada.

## Recomeçar a cena de agora

```ts
import { Entity } from 'stealthy'

export default class Espinho extends Entity {
  onCollide(): void {
    this.game.restartScene()
  }
}
```

`restartScene()` é `goToScene` com o nome da cena de agora: mesmo desmonte, mesma espera pelo fim
do passo. É o "perdeu uma vida" sem você guardar o nome da fase em lugar nenhum.

Ele precisa que o jogo saiba em que cena está. No editor e no jogo exportado isso já vem do
projeto. Quem monta a própria classe de jogo passa `sceneName` ao montar:

```ts
super({ canvas, sceneName: 'menu' })
```

Sem esse nome, `restartScene()` recusa a chamada com uma frase que diz exatamente isto.

## Que cena está rodando

`game.sceneName` devolve o nome da cena de agora, o mesmo que `restartScene` recarrega. Quem lê é
quem está **fora** da cena: a classe do jogo e quem a hospeda.
De dentro de um script, `this.game` não oferece `sceneName`.

## Quem povoa a cena nova

Isto é para quem monta a própria classe de jogo, como na [página 01](01-primeiro-jogo.md). A
engine entrega a cena nova **em branco** e pergunta a você o que vai nela:

```ts
import { Game, defineEntity } from 'stealthy'

import type { Scene } from 'stealthy'

const Titulo = defineEntity({ color: '#f2cc60' })
const Heroi = defineEntity({ color: '#58a6ff' })

export class MeuJogo extends Game {
  constructor(canvas: HTMLCanvasElement) {
    super({ canvas, sceneName: 'menu' })

    this.setSceneLoader(this.povoar)
    this.povoar('menu', this.scene)
  }

  private povoar = (name: string, scene: Scene): void => {
    if (name === 'menu') {
      scene.add(new Titulo(120, 80))
      return
    }

    scene.add(new Heroi(160, 120))
  }
}
```

Repare que o construtor chama `povoar` à mão para a primeira cena: `setSceneLoader` registra quem
atende as **trocas**, e a cena inicial é você que monta.

O tipo desse carregador tem nome, se você quiser guardá-lo numa variável: `SceneLoader`, que é
`(name: string, scene: Scene) => void`.

Trocar de cena sem carregador registrado é erro: a troca não acontece, a cena velha fica onde
está, e a mensagem em pt-BR diz para chamar `setSceneLoader` antes da primeira troca. Um erro
dentro do seu carregador é relatado pelo mesmo caminho. Onde a mensagem aparece depende de quem
hospeda o jogo: se você registrou um `onError` ao montar, é ele que recebe; sem ele, a frase sai
no console e o laço continua andando.

## Encerrar o jogo

```ts
import { Entity } from 'stealthy'

export default class BotaoSair extends Entity {
  update(): void {
    if (this.input.wasPressed('sair')) this.game.quit()
  }
}
```

`quit()` grava o save antes de qualquer outra coisa — quem hospeda o jogo pode fechar a janela na
mesma hora, e aí não existiria um próximo quadro para o save sair.

Depois disso, o que acontece depende de quem está hospedando:

- **No Jogar do editor**, a prévia para e o console do editor registra que o jogo chamou `quit()`.
  A janela do editor fica como estava.
- **Sem ninguém para avisar**, o jogo simplesmente para: o laço para, o teclado é solto, o som
  cala. É o que acontece **hoje no jogo exportado**, que ainda não registra o gancho de encerrar:
  `quit()` para o jogo e deixa a janela aberta, em vez de fechar o aplicativo.

<a id="pausar-leia-o-aviso-antes-de-usar"></a>

## Pausar

`pause()` congela o jogo e `resume()` o põe para andar de novo; `isPaused` diz em qual dos dois
estados ele está. Pausado, o desenho continua: o jogador vê a cena parada, com o menu por cima.

Para quem está dentro da cena voltar, **uma entidade precisa continuar rodando com o jogo
pausado**. Você marca essa entidade com `runsWhilePaused = true`: só ela (e as outras marcadas do
mesmo jeito) recebe `onStart`, `update` e animação durante a pausa. O resto congela, e a colisão
não roda. A receita é um menu de pausa que alterna as duas chamadas na mesma tecla:

```ts
import { Entity } from 'stealthy'

export default class MenuPausa extends Entity {
  runsWhilePaused = true

  update(): void {
    if (!this.input.wasPressed('pausar')) return
    if (this.game.isPaused) this.game.resume()
    else this.game.pause()
  }
}
```

O mesmo menu com `defineEntity`:

```ts
import { defineEntity } from 'stealthy'

export const MenuPausa = defineEntity({
  runsWhilePaused: true,
  update() {
    if (!this.input.wasPressed('pausar')) return
    if (this.game.isPaused) this.game.resume()
    else this.game.pause()
  },
})
```

Quatro regras, cada uma com o motivo:

- **A pausa vale a partir do próximo passo.** O passo em que você chamou `pause()` ou `resume()`
  termina inteiro, como na troca de cena; assim ninguém vê o jogo pela metade.
- **A tecla que pausa e a que despausa ficam na mesma entidade.** Se o herói pausa com P e o menu
  despausa com P, os dois veem o mesmo aperto no mesmo passo e a pausa se desfaz sozinha. Deixe a
  entidade com `runsWhilePaused` cuidar das duas.
- **Pausar de dentro do script sem nenhuma entidade com `runsWhilePaused` é recusado.** Ninguém
  ficaria rodando para despausar, então a pausa não acontece e o jogo segue. O erro diz: «um script
  pausou o jogo, mas nenhuma entidade tem runsWhilePaused = true, e ninguém ficaria rodando para
  despausar. Marque a entidade do menu de pausa com runsWhilePaused = true.» No editor ele aparece
  no console como "Houve um erro ao pausar o jogo: …". Criar o menu no mesmo passo em que se pausa
  não é recusado. Se a pausa veio de um script e o menu com `runsWhilePaused` sai da cena (ou perde
  a marca) antes de despausar, a pausa é desfeita no fim daquele passo, com o mesmo erro; a pausa
  que o carregador ou um `onDestroy` puserem durante uma troca de cena segue a mesma regra. Pausa
  pedida de fora da cena, como a barra Pausar/Continuar do editor ou um botão de HUD, nunca é
  recusada.
- **Pausado, o desenho continua, e a cena nova de uma troca nasce despausada.** `layer` segue
  valendo e `destroy()` segue tirando a entidade da cena. Se o jogo pausado chama `goToScene` ou
  `restartScene`, a cena nova começa andando; ver [Trocar de cena](#trocar-de-cena).
  A pausa não para o som: música e efeitos **continuam tocando**, e quem quer silêncio chama
  `this.scene.sound.stopMusic()`. Pausado, nem o menu com `runsWhilePaused` recebe `onCollide`.

## Sorteio reprodutível

`Math.random` serve para enfeite. Para o jogo, a engine traz um sorteio com **semente**: a mesma
semente dá sempre a mesma sequência, o que faz um bug de sorteio ser reproduzível e um save
continuar de onde parou em vez de sortear tudo de novo.

```ts
import { createRandom } from 'stealthy'

const sorteio = createRandom(42)

const chance = sorteio.next() // número em [0, 1), como o Math.random, mas repetível
const onde = sorteio.int(20, 300) // inteiro entre 20 e 300, os dois incluídos
```

`int` exige inteiros, com o menor primeiro; qualquer outra coisa é recusada com uma frase dizendo
o que estava errado. E `getState()` / `setState(estado)` guardam e devolvem a posição da
sequência, num número só.

O jogo já tem um desses em `game.random`, e a semente dele vem de `seed`, ao montar:

```ts
super({ canvas, sceneName: 'menu', seed: 42 })
```

Sem `seed`, vale a semente padrão, que é `DEFAULT_SEED`. **O estado guardado no save manda mais
que a semente:** ao abrir um jogo que já tem save, a sequência segue de onde parou, e não do
começo. É a engine que grava esse estado, numa chave reservada do save que a
[página 07](07-save.md) descreve.

Duas coisas para saber antes de contar com isto num projeto do editor:

- O `projeto.json` não tem campo de semente, então `game.random` começa sempre na padrão.
- De dentro de um script, `this.game` não dá acesso ao sorteio do jogo. Crie o seu com
  `createRandom`, como no trecho acima. O estado dele **não** vai ao save sozinho: se a partida
  precisa continuar a mesma sequência depois de fechar o jogo, guarde você o `getState()` no save
  e devolva com `setState()`.

## Começar e camada de desenho

Duas coisas que aparecem muito perto daqui têm texto próprio na página de entidades: o gancho
`onStart`, que roda uma vez antes do primeiro `update` com a cena já povoada — é onde a entidade
criada no meio da partida procura as outras —, e o campo `layer`, que decide quem é desenhado por
cima de quem. Ver [02 — Entidades](02-entidades.md).

## Em blocos

Trocar de cena, recomeçar e encerrar têm peça: "ir para a cena …", "recomeçar a cena" e
"encerrar o jogo", na categoria **Jogo**. A peça "tecla …", em **Lógica**, pergunta se uma ação
foi apertada, está segurada ou foi solta. Pausar e sortear seguem só em TypeScript. Como montar
está em [Montando com blocos](../blocos/01-montando-com-blocos.md).

---

Anterior: [07 — Save: guardar o progresso](07-save.md) · Índice: [../INDICE.md](../INDICE.md)
