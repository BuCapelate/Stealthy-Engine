# 09 — Física e contato

Andar, parar na parede, cair e pular. Esta página mostra primeiro como a entidade **sabe** que
bateu, e depois duas maneiras de fazer a física: escrita por você, com três funções pequenas, ou
pronta, com o `Body`. A engine não decide a física do seu jogo: gravidade, pulo e atrito são
escolhas suas, e o `Body` é só um jeito já montado de fazê-las.

## O contato

Toda entidade tem `this.contact`, com quatro lados: `top`, `bottom`, `left` e `right`. Um lado
liga quando o `move()` foi **barrado** pelo mapa naquele lado.

```ts
import { Entity, box } from 'stealthy'

export default class Cabecada extends Entity {
  hitbox = box(10, 10)

  update(step: number): void {
    this.move(0, -60 * step)
    if (this.contact.top) console.log('bati a cabeça no teto')
  }
}
```

- **Encostar parado não liga nada.** Só liga quem tentou andar para dentro da parede. Uma entidade
  de pé no chão, sem se mover, tem `bottom` desligado.
- **Vale o passo inteiro.** Se dois `move()` do mesmo `update` baterem em lados diferentes, os dois
  lados ficam ligados até o fim do passo. Nenhum `move()` desliga o que outro ligou.
- **A cena zera tudo antes do `onStart` e do `update`** de cada entidade. Você nunca precisa
  desligar nada à mão.
- **É só contra o mapa.** Uma entidade bloquear a outra fica para depois; por enquanto, quem
  encosta em quem continua sendo `onCollide`.

> Nota: uma entidade criada no meio do passo, por outra, perde no primeiro `update` o que bateu
> no `onStart` dela, porque a cena zera o contato de novo antes de chamá-lo.

## O projétil que some na parede

```ts
import { Entity, box } from 'stealthy'

export default class Tiro extends Entity {
  hitbox = box(4, 4)
  speed = 240

  update(step: number): void {
    this.move(this.speed * step, 0)
    const bateu =
      this.contact.left || this.contact.right || this.contact.top || this.contact.bottom
    if (bateu) this.destroy()
  }
}
```

Sem o contato, a bala só pararia colada na parede, viva. Com ele, ela sabe que acabou.

## A física à mão

Para quem quer a própria física, a engine entrega três funções de conta:

- `approach(atual, alvo, delta)` anda de `atual` até `alvo` sem passar dele; `delta` é positivo;
- `clamp(valor, minimo, maximo)` prende o valor entre dois limites;
- `lerp(de, para, t)` interpola entre dois valores, sem prender `t`.

Gravidade e pulo, com o `contact` dizendo se há chão:

```ts
import { Entity, approach, box, clamp } from 'stealthy'

export default class Pulador extends Entity {
  hitbox = box(10, 14)
  velocityX = 0
  velocityY = 0

  update(step: number): void {
    const direcao = (this.input.isHeld('direita') ? 1 : 0) - (this.input.isHeld('esquerda') ? 1 : 0)
    this.velocityX = approach(this.velocityX, direcao * 90, 600 * step)

    this.velocityY = clamp(this.velocityY + 900 * step, -400, 500)
    this.move(this.velocityX * step, this.velocityY * step)

    if (this.contact.bottom || this.contact.top) this.velocityY = 0
    if (this.contact.bottom && this.input.wasPressed('pular')) this.velocityY = -320
  }
}
```

Repare na ordem: o pulo é decidido **depois** do `move()`, quando já se sabe se o pé tocou o chão
neste passo. Sem o `velocityY = 0`, a gravidade seguiria acumulando contra o chão.

## O Body

Se você quer a física pronta, `new Body(this, opções)` faz tudo isso e mais. Crie no `onStart` e
chame `update(step)` uma vez por passo, **no começo** do seu `update`. A cena zera o `this.contact` antes do `update`, e é o `body.update` que liga os lados: quem lê o contato antes de chamá-lo vê sempre vazio. Depois dele, leia `this.contact` e `this.body.onGround`; o `jump` e a velocidade que você muda ali valem no passo seguinte.

```ts
import { Body, Entity, box } from 'stealthy'

export default class Heroi extends Entity {
  hitbox = box(10, 14)
  private body!: Body

  onStart(): void {
    this.body = new Body(this, { gravity: 900, maxFall: 500, friction: 700 })
  }

  update(step: number): void {
    this.body.update(step)
    if (this.input.isHeld('direita')) this.body.velocityX = 90
    if (this.input.isHeld('esquerda')) this.body.velocityX = -90
    if (this.input.wasPressed('pular')) this.body.jump(320)
    if (this.contact.top) console.log('bati a cabeça no teto')
  }
}
```

As opções, todas opcionais. A que faltar fica desligada:

| Opção | O que faz | Padrão |
|---|---|---|
| `gravity` | aceleração para baixo, em px/s² | `0` (jogo visto de cima) |
| `maxFall` | maior velocidade para baixo, em px/s; vale mesmo com `gravity` 0 | sem teto |
| `friction` | desaceleração em px/s², no eixo x no chão **e no ar**; também no y quando `gravity` é 0 | `0` |
| `bounce` | fração da velocidade devolvida ao bater, de 0 a 1 | `0` (bate e para) |

O que o `Body` oferece:

- `velocityX` e `velocityY`, em px/s: positivo vai para a direita e para baixo. Você escreve nelas
  para andar; ele cuida do resto.
- `onGround`: o último `update` terminou com o pé no chão. Logo depois de um quique no chão ele continua verdadeiro até o próximo `update`, mesmo com o corpo já subindo.
- `jump(velocidade)`: só pula **do chão**, e devolve se pulou. No ar, não faz nada.
- Os lados que ele bateu também ligam em `this.contact`, junto com os dos seus próprios `move()`.
  Mas um `move()` seu **não** faz o corpo reagir: quique e parada valem só para o que o
  `body.update` moveu.

A ordem de cada `update` é fixa: gravidade (presa em `maxFall`), atrito, movimento contra o mapa e
a reação ao que bateu.

**Quique.** Com `bounce` 0.5, ao bater a velocidade volta com metade do valor, no sentido
contrário. Para não tremer parado no chão, uma velocidade de volta abaixo de **30 px/s** vira zero.

**Recusas.** Opção errada para na criação, com a frase dizendo o que fazer:

- `gravity` que não seja número finito: use `0` ou um valor em px/s², como `900`;
- `maxFall` negativo: deixe de fora para queda sem teto ou use um valor positivo;
- `friction` negativo: use `0` para sem atrito ou um valor positivo;
- `bounce` fora de 0 a 1: use `0` para bater e parar, ou `1` para devolver toda a velocidade.

`approach` com `delta` negativo e `clamp` com o mínimo maior que o máximo também recusam, com a
mesma ideia: a frase diz como trocar.

---

Anterior: [08 — Trocar de cena, encerrar e sortear](08-trocar-de-cena-e-sorteio.md) · Índice: [../INDICE.md](../INDICE.md)
