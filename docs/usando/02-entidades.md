# 02 — Entidades

Entidade é qualquer coisa que existe na cena: o jogador, um inimigo, uma moeda, uma bala. Ela tem
posição, uma forma de colisão e quatro ganchos. Só quatro.

## Os dois jeitos de declarar

**Como classe**, quando a entidade tem estado e comportamento próprios:

```ts
import { Entity, box } from 'stealthy'

export class Inimigo extends Entity {
  hitbox = box(10, 6)
  health = 30

  update(step: number) {
    this.move(-20 * step, 0)
  }
}
```

**Com `defineEntity`**, quando é algo simples e a classe seria cerimônia:

```ts
import { defineEntity, circle } from 'stealthy'

export const Moeda = defineEntity({
  hitbox: circle(5),
  value: 10,
})
```

As duas produzem uma classe de verdade. `new Moeda(x, y)` funciona, e `outro instanceof Moeda`
também. Não existem dois modelos mentais, só duas formas de escrever o mesmo.

## Os quatro ganchos

| Gancho | Quando |
|---|---|
| `onStart()` | uma vez, antes do primeiro `update` desta entidade, com a cena já povoada |
| `update(step)` | uma vez por passo fixo |
| `onCollide(outro)` | quando esta entidade encosta em outra |
| `onDestroy()` | quando ela sai da cena por `destroy()` |

Criar é o construtor, que a linguagem já dá de graça. O `onStart` não o substitui: ele cuida do
que **depende da cena**, e no construtor a entidade ainda não está nela. Dentro do construtor,
`this.scene` não existe; dentro do `onStart`, existe, e as outras entidades que nasceram junto
com esta já estão lá.

```ts
import { Entity } from 'stealthy'

import Heroi from './Heroi'

export default class Inimigo extends Entity {
  alvo: Heroi | null = null

  onStart(): void {
    this.alvo = this.scene.find(Heroi)[0] ?? null
  }

  update(step: number): void {
    if (this.alvo === null) return

    this.move(Math.sign(this.alvo.x - this.x) * 20 * step, 0)
  }
}
```

É assim que o inimigo criado no meio da partida acha o herói sem depender da ordem em que as
duas coisas entraram na cena. Se o `onStart` chamar `destroy()`, a entidade não recebe `update`
naquele passo.

Quem entra na cena no meio de um passo, por `scene.add` dentro de um `update`, monta o `onStart`
no mesmo passo, **antes** da checagem de contatos: o `onStart` nunca chega depois de um
`onCollide` da própria entidade. O primeiro `update` dela fica para o passo seguinte.

`hasStarted` diz se o `onStart` já rodou. É para ler; não o zere à mão, ou o gancho roda de novo.

Com `defineEntity`, o gancho é uma chave como as outras:

```ts
import { defineEntity } from 'stealthy'

export const Torre = defineEntity({
  alcance: 0,
  onStart() {
    this.alcance = 120
  },
})
```

```ts
export class Inimigo extends Entity {
  hitbox = box(10, 6)
  health = 30

  onCollide(outro: Entity) {
    if (outro instanceof Bala) {
      this.health -= 10
      if (this.health <= 0) this.destroy()
    }
  }

  onDestroy() {
    this.scene.add(new Explosao(this.x, this.y))
  }
}
```

## Morrer é marcar, não remover

`destroy()` **marca** a entidade. Quem tira da lista é a cena, no fim do passo. Isso não é
detalhe: mexer na lista no meio da varredura faz o laço pular entidades, e é a fonte de bug mais
comum em jogo escrito à mão.

Consequências práticas:

- Depois de `destroy()`, a entidade ainda existe até o fim do passo. Cheque `alive` se precisar.
- Uma entidade que morre no meio da checagem de contatos não recebe mais nenhuma batida naquele
  passo. Um inimigo não toma dano de cinco balas depois de já ter morrido.
- `onDestroy` pode colocar outra entidade na cena, e ela entra normalmente.

## Formas de colisão

```ts
hitbox = box(10, 6)       // retângulo, centrado na posição
hitbox = box(10, 6, -5, -4)  // com deslocamento, por exemplo nos pés
hitbox = circle(5)        // círculo, para raio de explosão e alcance
```

Retângulo e círculo se entendem nas duas direções. Contra a parede do mapa, o círculo colide pelo
retângulo que o envolve.

O movimento resolve um eixo por vez, e é isso que faz o personagem **deslizar** ao longo da parede
em vez de grudar nela ao andar na diagonal.

Para saber **em que lado** ele bateu, e para escrever gravidade e pulo, veja a
[página 09](09-fisica-e-contato.md).

## Aparecer e colidir são coisas separadas

Duas chaves independentes:

```ts
const Gatilho = defineEntity({
  hitbox: box(48, 32),
  visible: false, // não é desenhada, mas continua encostando em quem passa
  onCollide() {
    console.log('alguém entrou na sala')
  },
})

const Fumaca = defineEntity({
  hitbox: circle(8),
  collidable: false, // aparece na tela, mas ninguém esbarra nela
})
```

`visible` tira do desenho; `collidable` tira da checagem de contato. Uma entidade invisível
continua recebendo `update` e continua colidindo: é assim que se faz zona de gatilho, região de
dano e ponto de entrada de fase. No editor ela aparece na lista da cena, marcada como invisível.

Uma terceira chave, `runsWhilePaused` (começa em `false`), decide se a entidade continua rodando
quando o jogo está pausado; é o que permite um menu de pausa. Ver
[Pausar](08-trocar-de-cena-e-sorteio.md#pausar).

## Quem aparece por cima: `layer`

Toda entidade tem uma camada de desenho, `layer`, que começa em 0. A camada **maior** aparece por
cima; na mesma camada, vale a ordem em que as entidades entraram na cena.

```ts
import { defineEntity, circle } from 'stealthy'

export const Sombra = defineEntity({ hitbox: circle(6), layer: -1 }) // fica por baixo
export const Copa = defineEntity({ hitbox: circle(12), layer: 10 }) // fica por cima
```

Mudar `layer` no meio da partida vale: a cena reordena no passo seguinte, mesmo com o jogo pausado.
`layer` só decide o **desenho**; quem colide com quem não depende dela.

## Buscar outras entidades

De dentro de uma entidade:

```ts
const inimigos = this.scene.find(Inimigo)
const encostando = this.scene.overlapping(this)
```

Os dois devolvem lista nova a cada chamada. Para poucas entidades tanto faz; num jogo com
centenas, prefira resolver o contato pelo `onCollide`, que a engine já calcula uma vez por par.

De fora, a partir do jogo, existe também `game.scene.first(Inimigo)`, que devolve a primeira ou
`null`. A entidade não enxerga esse atalho: ela conhece um contrato menor da cena, de propósito.

## Tocar som

O som mora na cena, e toda entidade chega nele por `this.scene.sound`, do mesmo jeito que
chega no teclado por `this.input`:

```ts
import { Entity } from 'stealthy'

import Heroi from './Heroi'

export default class Moeda extends Entity {
  onCollide(other: Entity): void {
    if (!(other instanceof Heroi)) return

    this.scene.sound.play('moeda')
    this.destroy()
  }
}
```

O efeito precisa ter sido carregado antes, com um nome curto, por quem monta o jogo:
`game.sound.load('moeda', '/sons/moeda.wav')`. Tocar um nome que ninguém carregou não
quebra o jogo: avisa no console qual nome faltou.

## O que é copiado e o que é compartilhado

Em `defineEntity`, a configuração é escrita uma vez e vale para todas as entidades daquele tipo.
O que acontece com cada campo:

| Campo | O que acontece |
|---|---|
| Número, texto, booleano | valor próprio de cada entidade |
| Objeto literal, como o de `box()` e `circle()` | copiado para cada entidade |
| `Animation` | copiado, porque cada entidade precisa do próprio tempo |
| `Sprite` | **compartilhado**, para a imagem carregar uma vez só |
| Qualquer outra instância de classe | **compartilhada** |

Se você precisa de um objeto próprio por entidade e ele não é literal, crie no construtor de uma
classe em vez de declarar em `defineEntity`.

---

Anterior: [01 — Seu primeiro jogo](01-primeiro-jogo.md) · Próximo:
[03 — HUD em HTML](03-hud-em-html.md) · Índice: [../INDICE.md](../INDICE.md)
