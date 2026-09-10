import { beforeAll, describe, expect, test } from 'vitest'

import { Entity } from '@/engine'
import { loadCompiler } from './compile'
import { ModuleRegistry } from './ModuleRegistry'
import { entityClassFrom, readScripts } from './scripts'

import type { EntityData } from './format'
import type { ProjectStore } from './store'

/**
 * A ponte entre a pasta `scripts/` e as classes que a cena usa. O que se testa aqui
 * é a recusa: o que **não** vira entidade tem que dizer o arquivo antes de o jogo
 * começar, e não quebrar no meio de um quadro.
 */

beforeAll(async () => {
  await loadCompiler()
})

/** Um projeto de mentira, só com os arquivos que o teste quiser. */
function storeWith(files: Record<string, string>): ProjectStore {
  return {
    kind: 'memory',
    root: async () => '/fake',
    pick: async () => '/fake',
    readFile: async (relativePath) => {
      const found = files[relativePath]
      if (found === undefined) throw new Error(`sem ${relativePath}`)
      return found
    },
    writeFile: async () => {},
    list: async (relativePath) => {
      const prefix = `${relativePath}/`
      return Object.keys(files)
        .filter((key) => key.startsWith(prefix))
        .map((key) => key.slice(prefix.length))
    },
    assetUrl: (relativePath) => relativePath,
  }
}

const entity = (script?: string): EntityData => ({
  id: 'p1',
  name: 'Jogador',
  x: 0,
  y: 0,
  script,
})

describe('ler a pasta de scripts', () => {
  test('pega os .ts do projeto', async () => {
    const registry = await readScripts(
      storeWith({
        'scripts/Heroi.ts': `import { Entity } from 'stelty'\nexport default class extends Entity {}`,
      }),
    )

    expect(registry.check()).toEqual([])
  })

  test('ignora o que não é script', async () => {
    const registry = await readScripts(
      storeWith({
        'scripts/leia-me.md': 'não sou código',
        'scripts/tipos.d.ts': 'declare const x: number',
        'scripts/Heroi.ts': `export default 1`,
      }),
    )

    // Só o Heroi entrou: os outros dois nem chegam a ser compilados.
    expect(registry.check()).toEqual([])
    expect(() => registry.load('scripts/tipos.d.ts')).toThrow()
  })

  test('projeto sem pasta de scripts não é erro', async () => {
    const registry = await readScripts(storeWith({ 'projeto.json': '{}' }))
    expect(registry.check()).toEqual([])
  })
})

describe('achar a classe da entidade', () => {
  const registryWith = (source: string) =>
    new ModuleRegistry([{ file: 'scripts/Heroi.ts', source }])

  test('entidade sem script não tem classe, e vira entidade comum', () => {
    const find = entityClassFrom(registryWith('export default 1'))
    expect(find(entity())).toBeNull()
  })

  test('classe que estende Entity passa', () => {
    const find = entityClassFrom(
      registryWith(`import { Entity } from 'stelty'\nexport default class Heroi extends Entity {}`),
    )

    const Made = find(entity('Heroi.ts'))
    expect(Made).not.toBeNull()
    expect(new Made!()).toBeInstanceOf(Entity)
  })

  test('o que defineEntity devolve também passa', () => {
    const find = entityClassFrom(
      registryWith(`import { defineEntity } from 'stelty'\nexport default defineEntity({})`),
    )

    const Made = find(entity('Heroi.ts'))
    expect(Made).not.toBeNull()
    expect(new Made!()).toBeInstanceOf(Entity)
  })

  test('função solta é recusada com o nome do arquivo', () => {
    const find = entityClassFrom(registryWith('export default function criar() {}'))

    expect(() => find(entity('Heroi.ts'))).toThrow(/scripts\/Heroi\.ts/)
    expect(() => find(entity('Heroi.ts'))).toThrow(/classe de entidade/)
  })

  test('classe que não é entidade é recusada antes de entrar na cena', () => {
    const find = entityClassFrom(registryWith('export default class Qualquer {}'))

    // Sem esta conferência ela entraria em scene.add e quebraria muito depois.
    expect(() => find(entity('Heroi.ts'))).toThrow(/classe de entidade/)
  })

  test('número no export default é recusado', () => {
    const find = entityClassFrom(registryWith('export default 42'))
    expect(() => find(entity('Heroi.ts'))).toThrow(/classe de entidade/)
  })
})
