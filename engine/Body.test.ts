import { describe, expect, test } from 'vitest'

import { Body } from './Body'
import { Entity } from './Entity'
import { Scene } from './Scene'
import { TileMap } from './TileMap'
import { box } from './shapes'
import { FIXED_STEP } from './settings'

import type { BodyOptions } from './Body'

const TILE = 16

/** Sala de 10 colunas, com parede em toda a borda: o chão começa em y = (rows - 1) * 16. */
function room(rows = 10): Scene {
  const grid: number[][] = []
  for (let row = 0; row < rows; row++) {
    const line: number[] = []
    for (let col = 0; col < 10; col++) {
      line.push(row === 0 || row === rows - 1 || col === 0 || col === 9 ? 1 : 0)
    }
    grid.push(line)
  }
  const scene = new Scene()
  scene.add(new TileMap(grid, { tileSize: TILE }))
  return scene
}

/** Uma caixa de 8x8 com a física ligada, que só roda o corpo no update. */
function withBody(scene: Scene, x: number, y: number, options?: BodyOptions) {
  const entity = scene.add(new Entity(x, y))
  entity.hitbox = box(8, 8, 0, 0)
  const body = new Body(entity, options)
  entity.update = (step: number) => body.update(step)
  return { entity, body }
}

function run(scene: Scene, steps: number): void {
  for (let i = 0; i < steps; i++) scene.update(FIXED_STEP)
}

describe('gravidade', () => {
  test('cai e para no chão, com onGround', () => {
    const scene = room()
    const { entity, body } = withBody(scene, 40, 40, { gravity: 900 })

    run(scene, 1)
    expect(body.onGround).toBe(false)

    run(scene, 120)
    expect(entity.y + 8).toBe(9 * TILE)
    expect(body.onGround).toBe(true)
    expect(body.velocityY).toBe(0)
  })

  test('maxFall limita a velocidade de queda', () => {
    const scene = room(20)
    const { entity, body } = withBody(scene, 40, 20, { gravity: 900, maxFall: 100 })

    run(scene, 60)

    expect(body.velocityY).toBe(100)
    expect(entity.y - 20).toBeLessThanOrEqual(100)
    expect(body.onGround).toBe(false)
  })
})

describe('pulo', () => {
  test('só pula do chão, e devolve false no ar', () => {
    const scene = room()
    const { body } = withBody(scene, 40, 40, { gravity: 900 })

    expect(body.jump(300)).toBe(false)
    expect(body.velocityY).toBe(0)

    run(scene, 120)
    expect(body.jump(300)).toBe(true)
    expect(body.velocityY).toBe(-300)

    run(scene, 1)
    expect(body.onGround).toBe(false)
    expect(body.jump(300)).toBe(false)
  })
})

describe('atrito', () => {
  test('desacelera até 0 sem passar, nos dois sentidos', () => {
    const scene = room()
    const right = withBody(scene, 40, 40, { friction: 600 }).body
    const left = withBody(scene, 80, 80, { friction: 600 }).body
    right.velocityX = 100
    left.velocityX = -100

    run(scene, 5)
    expect(right.velocityX).toBeLessThan(100)
    expect(left.velocityX).toBeGreaterThan(-100)

    for (let i = 0; i < 20; i++) {
      run(scene, 1)
      expect(right.velocityX).toBeGreaterThanOrEqual(0)
      expect(left.velocityX).toBeLessThanOrEqual(0)
    }
    expect(right.velocityX).toBe(0)
    expect(left.velocityX).toBe(0)
  })

  test('com gravity 0 vale também no y; com gravidade, o y fica só com ela', () => {
    const scene = room()
    const topDown = withBody(scene, 40, 40, { friction: 600 }).body
    const falling = withBody(scene, 100, 20, { gravity: 900, friction: 600 }).body
    topDown.velocityY = 100

    run(scene, 1)
    expect(topDown.velocityY).toBeCloseTo(90)
    expect(falling.velocityY).toBeCloseTo(15)

    run(scene, 20)
    expect(topDown.velocityY).toBe(0)
  })
})

describe('quique', () => {
  test('bate na parede e devolve a fração da velocidade', () => {
    const scene = room()
    const { entity, body } = withBody(scene, 134, 40, { bounce: 0.5 })
    body.velocityX = 200

    run(scene, 1)

    expect(entity.x + 8).toBe(9 * TILE)
    expect(body.velocityX).toBe(-100)
    expect(entity.contact.right).toBe(true)
  })

  test('abaixo do limiar o quique vira 0', () => {
    const scene = room()
    const { body } = withBody(scene, 136, 40, { bounce: 0.5 })
    body.velocityX = 40

    run(scene, 1)

    expect(body.velocityX).toBe(0)
  })

  test('a bola que cai quica e acaba parada no chão', () => {
    const scene = room()
    const { entity, body } = withBody(scene, 40, 20, { gravity: 900, bounce: 0.5 })
    let bounced = false

    for (let i = 0; i < 600; i++) {
      run(scene, 1)
      if (body.velocityY < 0) bounced = true
    }

    expect(bounced).toBe(true)
    expect(body.velocityY).toBe(0)
    expect(body.onGround).toBe(true)
    expect(entity.y + 8).toBe(9 * TILE)
  })
})

describe('contato próprio', () => {
  test('o move() do script no mesmo passo não faz o corpo reagir', () => {
    const scene = room()
    const { entity, body } = withBody(scene, 40, 40)
    body.velocityX = 50
    entity.update = (step: number) => {
      entity.move(-100, 0)
      entity.move(0, 100)
      body.update(step)
    }

    run(scene, 1)

    expect(entity.contact.left).toBe(true)
    expect(entity.contact.bottom).toBe(true)
    expect(body.velocityX).toBe(50)
    expect(body.onGround).toBe(false)
  })
})

describe('opções recusadas', () => {
  const create = (options: BodyOptions) => () => new Body(new Entity(), options)

  test('gravity que não é número finito', () => {
    expect(create({ gravity: Infinity })).toThrow('Body: gravity tem de ser um número finito')
    expect(create({ gravity: NaN })).toThrow('Body: gravity tem de ser um número finito')
  })

  test('maxFall negativo', () => {
    expect(create({ maxFall: -1 })).toThrow('Body: maxFall tem de ser um número maior ou igual a 0')
  })

  test('friction negativo', () => {
    expect(create({ friction: -1 })).toThrow('Body: friction tem de ser um número maior ou igual a 0')
  })

  test('bounce fora de 0..1', () => {
    expect(create({ bounce: -0.1 })).toThrow('Body: bounce tem de ser um número entre 0 e 1')
    expect(create({ bounce: 1.1 })).toThrow('Body: bounce tem de ser um número entre 0 e 1')
  })

  test('maxFall NaN', () => {
    expect(create({ maxFall: NaN })).toThrow('Body: maxFall tem de ser um número maior ou igual a 0')
  })

  test('friction NaN', () => {
    expect(create({ friction: NaN })).toThrow('Body: friction tem de ser um número maior ou igual a 0')
  })

  test('bounce NaN', () => {
    expect(create({ bounce: NaN })).toThrow('Body: bounce tem de ser um número entre 0 e 1')
  })

  test('as bordas válidas passam', () => {
    expect(create({ gravity: -900, maxFall: 0, friction: 0, bounce: 0 })).not.toThrow()
    expect(create({ bounce: 1 })).not.toThrow()
    expect(create({})).not.toThrow()
  })
})

describe('determinismo', () => {
  test('a mesma sequência duas vezes chega no mesmo estado', () => {
    const play = () => {
      const scene = room()
      const { entity, body } = withBody(scene, 40, 20, {
        gravity: 900,
        maxFall: 400,
        friction: 300,
        bounce: 0.4,
      })
      body.velocityX = 120
      let steps = 0
      entity.update = (step: number) => {
        steps++
        if (steps % 45 === 0) body.jump(250)
        body.update(step)
      }
      run(scene, 300)
      return { x: entity.x, y: entity.y, vx: body.velocityX, vy: body.velocityY, ground: body.onGround }
    }

    expect(play()).toEqual(play())
  })
})
