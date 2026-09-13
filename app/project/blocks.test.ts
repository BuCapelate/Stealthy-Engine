import { beforeAll, describe, expect, test, vi } from 'vitest'

import { Entity, FIXED_STEP, Scene, box } from '@/engine'
import { generate } from '@/blocks'
import { loadCompiler } from './compile'
import { ModuleRegistry } from './ModuleRegistry'

import type { BlockScript, Value } from '@/blocks'
import type { EntityMaker } from './load'

/**
 * Blocos de ponta a ponta: o que o gerador escreve passa pelo mesmo registro de
 * módulos de qualquer script, vira classe, e a classe se comporta dentro da cena.
 *
 * Mora em app/, e não em blocks/, porque blocks/ só pode depender da API pública da
 * engine. Quem junta blocos e o registro do editor é o editor.
 */

const number = (value: number): Value => ({ kind: 'number', value })
const axis = (negative: string, positive: string): Value => ({ kind: 'axis', negative, positive })
const times = (left: Value, right: Value): Value => ({ kind: 'multiply', left, right })

/** Um segundo de jogo, em passos fixos, sem supor quanto vale cada passo. */
const ONE_SECOND = Math.round(1 / FIXED_STEP)

const hero: BlockScript = {
  name: 'Heroi',
  variables: [{ name: 'moedas', value: 0 }],
  handlers: [
    {
      kind: 'update',
      body: [
        {
          kind: 'move',
          x: times(axis('left', 'right'), number(80)),
          y: times(axis('up', 'down'), number(80)),
        },
      ],
    },
    {
      kind: 'collide',
      target: 'Moeda',
      body: [
        { kind: 'changeVariable', name: 'moedas', by: number(1) },
        { kind: 'playSound', name: 'moeda' },
      ],
    },
  ],
}

/** A moeda não filtra: ela nunca se move, então só o herói chega a encostar nela. */
const coin: BlockScript = {
  name: 'Moeda',
  variables: [],
  handlers: [{ kind: 'collide', target: null, body: [{ kind: 'destroy' }] }],
}

/** Uma entrada que o teste controla. */
function heldInput(held: Set<string>) {
  return {
    isHeld: (action: string) => held.has(action),
    wasPressed: () => false,
    wasReleased: () => false,
    axis: (negative: string, positive: string) =>
      (held.has(positive) ? 1 : 0) - (held.has(negative) ? 1 : 0),
  }
}

function registryFor(...scripts: BlockScript[]): ModuleRegistry {
  return new ModuleRegistry(
    scripts.map((script) => ({ file: `scripts/${script.name}.ts`, source: generate(script) })),
  )
}

beforeAll(async () => {
  await loadCompiler()
})

describe('o código gerado roda', () => {
  test('compila sem nenhum problema', () => {
    expect(registryFor(hero, coin).check()).toEqual([])
  })

  test('o herói anda com o teclado', () => {
    const registry = registryFor(hero, coin)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker

    const held = new Set(['right'])
    const scene = new Scene(heldInput(held))
    const player = scene.add(new Heroi(100, 100))

    for (let i = 0; i < ONE_SECOND; i++) scene.update(FIXED_STEP)

    // 80 pixels por segundo, durante o tempo que os passos somaram.
    expect(player.x - 100).toBeCloseTo(80 * ONE_SECOND * FIXED_STEP, 0)
  })

  test('encostar na moeda conta um, toca o som, e a moeda some', () => {
    const registry = registryFor(hero, coin)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker
    const Moeda = registry.loadDefault('scripts/Moeda.ts') as EntityMaker

    const scene = new Scene()
    const play = vi.spyOn(scene.sound, 'play').mockImplementation(() => {})

    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number }
    const piece = scene.add(new Moeda(100, 100))

    scene.update(FIXED_STEP)

    expect(player.moedas).toBe(1)
    expect(play).toHaveBeenCalledWith('moeda')
    expect(piece.alive).toBe(false)
  })

  test('encostar em outra coisa não conta', () => {
    const registry = registryFor(hero, coin)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker

    const scene = new Scene()
    vi.spyOn(scene.sound, 'play').mockImplementation(() => {})

    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number }

    // Uma placa: colide, mas não é moeda.
    const sign = new Entity(100, 100)
    sign.hitbox = box(10, 10)
    scene.add(sign)

    scene.update(FIXED_STEP)

    expect(player.moedas).toBe(0)
    expect(sign.alive).toBe(true)
  })

  test('vários "quando encostar" no mesmo script compilam, e cada um responde ao seu', () => {
    const spike: BlockScript = { name: 'Espinho', variables: [], handlers: [] }
    const brave: BlockScript = {
      name: 'Heroi',
      variables: [
        { name: 'moedas', value: 0 },
        { name: 'vidas', value: 3 },
      ],
      handlers: [
        { kind: 'collide', target: 'Moeda', body: [{ kind: 'changeVariable', name: 'moedas', by: number(1) }] },
        { kind: 'collide', target: 'Espinho', body: [{ kind: 'changeVariable', name: 'vidas', by: number(-1) }] },
      ],
    }

    const registry = registryFor(brave, coin, spike)
    expect(registry.check()).toEqual([])

    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker
    const Espinho = registry.loadDefault('scripts/Espinho.ts') as EntityMaker

    const scene = new Scene()
    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number; vidas: number }
    scene.add(new Espinho(100, 100))

    scene.update(FIXED_STEP)

    expect(player.vidas).toBe(2)
    expect(player.moedas).toBe(0)
  })
})

describe('dois scripts que filtram um pelo outro', () => {
  test('rodam: é o jeito natural de montar em blocos', () => {
    // Cada um diz em quem encostou, e por isso os dois arquivos se importam. Num projeto
    // TypeScript comum isso funciona, e aqui também tem que funcionar.
    const coinThatFilters: BlockScript = {
      name: 'Moeda',
      variables: [],
      handlers: [{ kind: 'collide', target: 'Heroi', body: [{ kind: 'destroy' }] }],
    }

    const registry = registryFor(hero, coinThatFilters)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker
    const Moeda = registry.loadDefault('scripts/Moeda.ts') as EntityMaker

    const scene = new Scene()
    vi.spyOn(scene.sound, 'play').mockImplementation(() => {})

    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number }
    const piece = scene.add(new Moeda(100, 100))

    scene.update(FIXED_STEP)

    expect(player.moedas).toBe(1)
    expect(piece.alive).toBe(false)
  })
})
