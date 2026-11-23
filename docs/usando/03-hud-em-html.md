# 03 — HUD em HTML

O mundo do jogo é desenhado no canvas. Placar, menus e telas de fim ficam **por cima dele**, e você
os cria do próprio script, com `this.game.hud`. Nada de arquivo à parte: a HUD nasce onde o jogo
já está.

## O placar

```ts
import { Entity, type HudElement } from 'stealthy'

export class Heroi extends Entity {
  coins = 0
  private placar!: HudElement

  onStart(): void {
    this.placar = this.game.hud.label({ corner: 'top-left', x: 4, y: 4, text: 'Moedas: 0' })
  }

  update(): void {
    this.placar.text(`Moedas: ${this.coins}`)
  }
}
```

`label` põe um texto na tela e devolve o **punho** dele. É pelo punho que você troca o texto, esconde
ou tira o elemento. Crie a HUD no **`onStart`**: ela pertence à cena e some sozinha quando você troca
de cena (veja [08](08-trocar-de-cena-e-sorteio.md#trocar-de-cena)), então a cena nova começa limpa
e cria a dela.

## Os seis verbos

| Verbo | O que põe na tela |
|---|---|
| `label({ text })` | um texto, como o placar |
| `button({ text, onClick })` | um botão que o jogador clica |
| `panel({ width, height })` | um retângulo de fundo, para o menu ficar legível |
| `image({ asset })` | uma imagem dos assets do jogo, pelo nome do arquivo, como `'moeda.png'` |
| `anchor(entidade, { text })` | um texto que acompanha uma entidade |
| `clear()` | tira da tela tudo que a HUD mostra |

E o punho que cada um devolve:

| No punho | Faz |
|---|---|
| `text(valor)` | troca o texto (texto ou número) |
| `visible(true \| false)` | mostra ou esconde |
| `enable()` / `disable()` | liga ou desliga um botão: desligado fica na tela, mas o clique não chega |
| `remove()` | tira o elemento de vez |

## Onde fica: canto e deslocamento

`label`, `button`, `panel` e `image` aceitam `corner`, `x` e `y`. O `corner` é um de nove lugares:
`'top-left'`, `'top'`, `'top-right'`, `'left'`, `'center'`, `'right'`, `'bottom-left'`, `'bottom'` e
`'bottom-right'`. O `x` e o `y` deslocam a partir dele.

- As medidas são em **pixels de mundo**, os mesmos do resto do jogo.
- **`y` positivo desce**, como em todo o jogo. Para afastar um elemento do canto de baixo, use `y`
  negativo.
- Sem `corner`, o elemento parte do canto de cima à esquerda.

## Um menu de pausa

```ts
import { Entity, type HudElement } from 'stealthy'

export class MenuPausa extends Entity {
  private fundo!: HudElement
  private continuar!: HudElement

  onStart(): void {
    const hud = this.game.hud
    this.fundo = hud.panel({ corner: 'center', width: 120, height: 60 })
    this.continuar = hud.button({
      corner: 'center',
      text: 'Continuar',
      onClick: () => {
        this.game.resume()
        this.fundo.visible(false)
        this.continuar.visible(false)
      },
    })
    this.fundo.visible(false)
    this.continuar.visible(false)
  }

  update(): void {
    if (!this.input.wasPressed('pausar')) return
    this.fundo.visible(true)
    this.continuar.visible(true)
    this.game.pause()
  }
}
```

Duas coisas que fazem esse menu funcionar:

- **O clique funciona com o jogo pausado.** O `onClick` roda no **começo do passo seguinte** ao clique,
  mesmo parado, então o botão «Continuar» consegue despausar.
- **Um botão visível e ligado conta como saída da pausa.** Por isso este menu não precisa de
  `runsWhilePaused`. Mostre o botão **antes** de `pause()`: se o jogo pausa sem entidade que
  continue rodando e sem botão visível e ligado, ninguém poderia despausar, e a engine recusa a
  pausa com uma mensagem que diz isso. Leia [Pausar](08-trocar-de-cena-e-sorteio.md#pausar).

## Uma tela de fim

```ts
import { Entity } from 'stealthy'

export class Fim extends Entity {
  onStart(): void {
    const hud = this.game.hud
    hud.panel({ corner: 'center', width: 140, height: 70 })
    hud.label({ corner: 'center', y: -16, text: 'Fim de jogo' })
    hud.button({
      corner: 'center',
      y: 12,
      text: 'Tentar de novo',
      onClick: () => this.game.restartScene(),
    })
  }
}
```

Quem não vai mexer mais num elemento não precisa guardar o punho, como aqui. O `restartScene()`
recomeça a cena e a HUD velha sai junto.

## Elementos presos a uma entidade

Balão de fala, marcador de objetivo, nome sobre o inimigo:

```ts
import { Entity } from 'stealthy'

export class Guarda extends Entity {
  onStart(): void {
    this.game.hud.anchor(this, { text: 'Ei, você aí!', offsetY: -16 })
  }
}
```

O canto de cima à esquerda do texto fica sobre o ponto da entidade, deslocado por `offsetX` e
`offsetY`; o `offsetY` negativo sobe, e é o que afasta o balão da cabeça. A âncora **desconta a câmera**: o balão continua sobre a cabeça quando o
mundo rola. E **some junto com a entidade** quando ela é destruída.

## Escrever a cada passo é barato

`text`, `visible`, `enable` e `disable` só tocam a tela quando o valor **muda**. Repetir o mesmo
valor não custa nada, então o `update` do placar acima pode chamar `text` a cada passo sem
comparar nada antes.

Isso vale também para a vida: mostrar `Vida: ${this.health}` a cada passo é de graça. Uma barra que
cresce e encolhe ainda não tem verbo próprio (o `panel` tem tamanho fixo); enquanto isso, a vida
vai como texto.

## O texto é ampliado com o jogo

A HUD é desenhada em pixels de mundo e **ampliada junto com o jogo**, como a arte. Uma fonte
pequena fica serrilhada, como a arte em pixel, e é isso mesmo: escolha tamanhos que aguentem a
ampliação.

---

Anterior: [02 — Entidades](02-entidades.md) · Próximo:
[04 — Câmera](04-camera.md) · Índice: [../INDICE.md](../INDICE.md)
