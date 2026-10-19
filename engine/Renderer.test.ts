import { describe, expect, test } from 'vitest'

import { Entity } from './Entity'
import { Renderer } from './Renderer'
import { Scene } from './Scene'
import { DEBUG_COLOR } from './settings'

/** Contexto 2d falso: só anota a cor de cada retângulo preenchido ou contornado, na ordem. */
function fakeContext() {
  const calls: string[] = []
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    imageSmoothingEnabled: true,
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    fillRect() {
      calls.push(`fill:${ctx.fillStyle}`)
    },
    strokeRect() {
      calls.push(`stroke:${ctx.strokeStyle}`)
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

function colored(color: string, layer = 0): Entity {
  const entity = new Entity()
  entity.color = color
  entity.layer = layer
  return entity
}

describe('ordem de desenho', () => {
  test('camada maior é pintada depois, mesmo tendo entrado antes', () => {
    const { ctx, calls } = fakeContext()
    const renderer = new Renderer(ctx, { background: '' })
    const scene = new Scene()
    scene.add(colored('front', 2))
    scene.add(colored('back', -1))
    scene.add(colored('middle', 0))

    renderer.draw(scene)

    expect(calls).toEqual(['fill:back', 'fill:middle', 'fill:front'])
  })

  test('na mesma camada vale a ordem de entrada', () => {
    const { ctx, calls } = fakeContext()
    const renderer = new Renderer(ctx, { background: '' })
    const scene = new Scene()
    scene.add(colored('first'))
    scene.add(colored('second'))
    scene.add(colored('third'))

    renderer.draw(scene)

    expect(calls).toEqual(['fill:first', 'fill:second', 'fill:third'])
  })

  test('desenhar não reordena a lista de update', () => {
    const { ctx } = fakeContext()
    const renderer = new Renderer(ctx, { background: '' })
    const scene = new Scene()
    const front = scene.add(colored('front', 5))
    const back = scene.add(colored('back', 0))

    renderer.draw(scene)

    expect(scene.entities).toEqual([front, back])
  })

  test('o depurador contorna as caixas na mesma ordem em que o mundo é pintado', () => {
    const { ctx, calls } = fakeContext()
    const renderer = new Renderer(ctx, { background: '' })
    renderer.showDebug = true
    const scene = new Scene()
    const front = scene.add(colored('front', 3))
    const back = scene.add(colored('back', 0))
    front.x = 100
    back.x = 10

    const strokeXs: number[] = []
    ;(ctx as unknown as { strokeRect: (x: number) => void }).strokeRect = (x: number) => {
      strokeXs.push(x)
    }

    renderer.draw(scene)

    expect(calls).toEqual(['fill:back', 'fill:front'])
    expect(strokeXs).toEqual([2.5, 92.5])
    expect(ctx.strokeStyle).toBe(DEBUG_COLOR)
  })
})
