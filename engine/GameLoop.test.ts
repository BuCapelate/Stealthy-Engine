import { describe, expect, test } from 'vitest'

import { Entity } from './Entity'
import { Scene } from './Scene'
import { TileMap } from './TileMap'
import { stepsFor } from './GameLoop'
import { box } from './shapes'
import { FIXED_STEP } from './settings'

describe('stepsFor', () => {
  test('um quadro de 60hz paga exatamente um passo', () => {
    const plan = stepsFor(FIXED_STEP, 0)
    expect(plan.steps).toBe(1)
    expect(plan.leftover).toBeCloseTo(0)
  })

  test('quadro curto demais não paga passo nenhum, mas guarda o troco', () => {
    const plan = stepsFor(FIXED_STEP / 2, 0)
    expect(plan.steps).toBe(0)
    expect(plan.leftover).toBeCloseTo(FIXED_STEP / 2)
  })

  test('quadro longo paga vários passos', () => {
    expect(stepsFor(FIXED_STEP * 3, 0).steps).toBe(3)
  })

  test('quadro gigante é cortado, para voltar de um alt-tab não teletransportar', () => {
    expect(stepsFor(10, 0).steps).toBeLessThanOrEqual(15)
  })
})

/** Anda sempre para a direita, sem depender de teclado nem de relógio. */
class Walker extends Entity {
  hitbox = box(10, 6, -5, -3)
  speed = 80

  update(step: number) {
    this.move(this.speed * step, 0)
  }
}

function simulate(steps: number) {
  const scene = new Scene()
  scene.add(
    new TileMap(
      [
        [1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1],
      ],
      { tileSize: 16 },
    ),
  )
  const walker = scene.add(new Walker(24, 24))

  for (let i = 0; i < steps; i++) scene.update(FIXED_STEP)
  return walker
}

describe('determinismo do passo fixo', () => {
  test('a mesma sequência leva ao mesmo estado', () => {
    const first = simulate(120)
    const second = simulate(120)
    expect(first.x).toBe(second.x)
    expect(first.y).toBe(second.y)
  })

  test('a parede da direita segura o andarilho', () => {
    const walker = simulate(300)
    expect(walker.x).toBeLessThan(5 * 16)
  })
})
