# 01 — Seu primeiro jogo

Um jogo na Stealthy Engine tem três peças: um **jogo**, uma **cena** e as **entidades** que vivem
nela. Esta página monta a menor coisa que se mexe na tela.

## O jogo

```ts
import { Game } from '@/engine'

const TECLAS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
}

export class MeuJogo extends Game {
  constructor(canvas: HTMLCanvasElement) {
    super({ canvas, width: 320, height: 240, keys: TECLAS })
  }
}
```

Você estende `Game` para poder guardar nele o que a interface vai querer ler depois, como o
jogador ou a pontuação.

As teclas são declaradas por **ação**, não por tecla. O jogo pergunta "a ação `left` está
pressionada?", nunca "a tecla A está pressionada". Trocar o controle depois é mexer só nesta
tabela.

## Uma entidade

```ts
import { Entity, box } from '@/engine'

export class Heroi extends Entity {
  hitbox = box(10, 6)
  speed = 80

  update(step: number) {
    const dirX = this.input.axis('left', 'right')
    const dirY = this.input.axis('up', 'down')
    this.move(dirX * this.speed * step, dirY * this.speed * step)
  }
}
```

Três coisas para reparar:

- `speed` é em **pixels por segundo**, e por isso é multiplicada por `step`. Nunca escreva um
  valor por quadro.
- `axis` devolve -1, 0 ou 1 a partir de duas ações opostas.
- `move` já respeita as paredes do mapa. Se você mexer em `this.x` direto, atravessa tudo.

## O cenário

O mapa de tiles é uma entidade como outra qualquer, e por isso jogo sem cenário não carrega o
conceito de tile:

```ts
import { TileMap } from '@/engine'

const MAP = [
  [1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1],
  [1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1],
]

this.scene.add(new TileMap(MAP, { tileSize: 16 }))
```

Zero é chão, qualquer outro número é parede.

## Juntando

```ts
export class MeuJogo extends Game {
  readonly heroi: Heroi

  constructor(canvas: HTMLCanvasElement) {
    super({ canvas, width: 320, height: 240, keys: TECLAS })

    this.scene.add(new TileMap(MAP, { tileSize: 16 }))
    this.heroi = this.scene.add(new Heroi(40, 40))
  }
}
```

A ordem importa para o desenho: quem entra primeiro é pintado primeiro, então o cenário vem antes
dos personagens.

## Colocando na tela

```tsx
'use client'
import { useCallback } from 'react'
import { GameCanvas } from '@/app/state'
import { MeuJogo } from './MeuJogo'

export default function Pagina() {
  const create = useCallback((canvas: HTMLCanvasElement) => new MeuJogo(canvas), [])
  return <GameCanvas create={create} scale={3} />
}
```

O `useCallback` não é enfeite: uma função nova a cada render recriaria o jogo do zero.

---

Próximo: [02 — Entidades](02-entidades.md) · Índice: [../INDICE.md](../INDICE.md)
