import { beforeAll, describe, expect, test } from 'vitest'

import { Entity, Save, Scene } from '@/engine'
import { generate } from '@/blocks'
import { loadCompiler } from './compile'
import { ModuleRegistry } from './ModuleRegistry'

import type { SaveStorage } from '@/engine'

/**
 * As peças de save de ponta a ponta: o que o gerador escreve passa pela checagem de tipos
 * do registro, e `registry.check()` não aponta problema. Teste que só compara texto não
 * prova isso, e foi assim que o gerador já produziu código quebrado antes.
 */

beforeAll(async () => {
  await loadCompiler()
})

describe('uma moeda que guarda o recorde no save', () => {
  const source = generate({
    name: 'Moeda',
    variables: [{ name: 'moedas', value: 0 }],
    handlers: [
      {
        kind: 'collide',
        target: null,
        body: [
          { kind: 'changeVariable', name: 'moedas', by: { kind: 'number', value: 1 } },
          { kind: 'saveSet', key: 'recorde', value: { kind: 'variable', name: 'moedas' } },
        ],
      },
      {
        kind: 'update',
        body: [
          {
            kind: 'setVariable',
            name: 'moedas',
            to: { kind: 'saveGet', key: 'recorde', fallback: 0 },
          },
        ],
      },
    ],
  })

  test('registry.check() não aponta problema', () => {
    const registry = new ModuleRegistry([{ file: 'scripts/Moeda.ts', source }])
    expect(registry.check()).toEqual([])
  })

  test('encostar guarda no save, e o save que volta ao abrir chega ao update', () => {
    const writes: string[] = []
    const storage: SaveStorage = {
      read: () => ({ recorde: 4 }),
      write: (values) => {
        writes.push(JSON.stringify(values))
      },
    }

    const registry = new ModuleRegistry([{ file: 'scripts/Moeda.ts', source }])
    const Moeda = registry.loadDefault('scripts/Moeda.ts') as new () => Entity & { moedas: number }

    const scene = new Scene(undefined, undefined, new Save(storage))
    const coin = scene.add(new Moeda())

    scene.update(1 / 60)
    expect(coin.moedas).toBe(4)

    coin.onCollide(new Entity())
    scene.save.flush()
    expect(writes).toEqual(['{"recorde":5}'])
  })
})
