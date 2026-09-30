import { afterEach, describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { GameLoop, stepsFor } from './GameLoop'
import { Scene } from './Scene'
import { TileMap } from './TileMap'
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

const cleanups: (() => void)[] = []

afterEach(() => {
  for (let i = cleanups.length - 1; i >= 0; i--) cleanups[i]()
  cleanups.length = 0
})

/**
 * requestAnimationFrame de mentira, com relógio próprio: o laço só anda quando o teste manda.
 * O ambiente de teste é node, sem janela, então os dois vivem aqui e nunca em engine/.
 */
function fakeFrames() {
  let clock = 0
  let pending: FrameRequestCallback | null = null

  const now = vi.spyOn(performance, 'now').mockImplementation(() => clock)

  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    pending = callback
    return 1
  }
  globalThis.cancelAnimationFrame = () => {
    pending = null
  }

  const restore = () => {
    now.mockRestore()
    Reflect.deleteProperty(globalThis, 'requestAnimationFrame')
    Reflect.deleteProperty(globalThis, 'cancelAnimationFrame')
  }
  cleanups.push(restore)

  return {
    get waiting() {
      return pending !== null
    },

    frame(seconds: number) {
      const callback = pending
      if (callback === null) throw new Error('o laço não pediu quadro nenhum')

      pending = null
      clock += seconds * 1000
      callback(clock)
    },
  }
}

describe('o laço que para no meio do quadro', () => {
  test('o stop() vindo de dentro do passo cancela os passos atrasados e o resto do quadro', () => {
    const frames = fakeFrames()
    const calls: string[] = []
    let steps = 0

    const loop = new GameLoop({
      update: () => {
        steps++
        calls.push('update')
        // Como o editor faz ao receber o erro de um script: para o jogo, de dentro do passo.
        if (steps === 1) loop.stop()
      },
      draw: () => calls.push('draw'),
      afterFrame: () => calls.push('afterFrame'),
    })

    loop.start()
    // Um quadro que voltou do segundo plano: 15 passos atrasados para pagar.
    frames.frame(1)

    expect(calls).toEqual(['update'])
    expect(loop.isRunning).toBe(false)
    expect(frames.waiting).toBe(false)
  })

  test('o stop() vindo de dentro do afterFrame não deixa um quadro pedido para trás', () => {
    // O afterFrame é onde o jogo avisa quem observa e grava o save: as duas coisas podem
    // lançar, a borda absorve, e quem recebe o erro chama stop() — já depois da guarda do
    // meio do quadro. Sem a segunda guarda, um quadro seguinte era pedido com o jogo parado,
    // e um start() depois deixava dois laços encadeados, cada um andando o jogo por conta.
    const frames = fakeFrames()
    const calls: string[] = []

    const loop = new GameLoop({
      update: () => calls.push('update'),
      draw: () => calls.push('draw'),
      afterFrame: () => {
        calls.push('afterFrame')
        loop.stop()
      },
    })

    loop.start()
    frames.frame(FIXED_STEP)

    expect(calls).toEqual(['update', 'draw', 'afterFrame'])
    expect(loop.isRunning).toBe(false)
    expect(frames.waiting).toBe(false)
  })

  test('sem parada, o quadro atrasado paga todos os passos e desenha uma vez', () => {
    const frames = fakeFrames()
    const calls: string[] = []

    const loop = new GameLoop({
      update: () => calls.push('update'),
      draw: () => calls.push('draw'),
      afterFrame: () => calls.push('afterFrame'),
    })
    cleanups.push(() => loop.stop())

    loop.start()
    frames.frame(1)

    // MAX_FRAME_TIME corta o quadro em 0.25s, que o passo de 1/60 divide em 15.
    expect(calls.filter((name) => name === 'update')).toHaveLength(15)
    expect(calls.at(-2)).toBe('draw')
    expect(calls.at(-1)).toBe('afterFrame')
    expect(frames.waiting).toBe(true)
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
