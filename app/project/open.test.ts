import { describe, expect, test } from 'vitest'

import { PROJECT_FILE, scenePath } from './format'
import { openProject, readScenes } from './open'

import type { ProjectFile, SceneFile } from './format'
import type { ProjectStore } from './store'

/**
 * A abertura do projeto é a borda que lê o formato do disco. O que ela precisa entregar,
 * e não entregava, são **todas** as cenas: o carregador que a engine chama em goToScene é
 * síncrono, então ler disco na hora da troca não é possível.
 */

const manifest = (scenes: string[] = ['menu', 'fase']): ProjectFile => ({
  format: 1,
  name: 'Jogo de duas cenas',
  width: 320,
  height: 180,
  scale: 2,
  keys: {},
  scenes,
  startScene: 'menu',
})

const scene = (name: string) => ({
  format: 1,
  name,
  tileMap: null,
  entities: [{ id: name, name, x: 1, y: 2 }],
})

/** Um armazenamento de mentira, que conta o que foi pedido a ele. */
function storeWith(files: Record<string, unknown>) {
  const asked: string[] = []

  const store: ProjectStore = {
    kind: 'memory',
    root: async () => 'projeto',
    pick: async () => 'projeto',
    readFile: async (relativePath) => {
      asked.push(relativePath)

      const contents = files[relativePath]
      if (contents === undefined) throw new Error('arquivo nenhum neste armazenamento')

      return typeof contents === 'string' ? contents : JSON.stringify(contents)
    },
    writeFile: async () => undefined,
    list: async () => [],
    assetUrl: (relativePath) => `mem:/${relativePath}`,
  }

  return { store, asked }
}

const complete = () => ({
  [PROJECT_FILE]: manifest(),
  [scenePath('menu')]: scene('Menu'),
  [scenePath('fase')]: scene('Fase'),
})

async function errorFrom(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (problem) {
    return problem instanceof Error ? problem.message : String(problem)
  }

  throw new Error('era esperado um erro, e nada falhou')
}

describe('openProject', () => {
  test('entrega todas as cenas que o projeto.json lista, por nome', async () => {
    const { store } = storeWith(complete())

    const opened = await openProject(store, 'projeto')

    expect(Object.keys(opened.scenes).sort()).toEqual(['fase', 'menu'])
    expect(opened.scenes.fase.name).toBe('Fase')
    expect(opened.scenes.fase.entities[0].x).toBe(1)
  })

  test('a cena aberta continua sendo a inicial, e é a mesma do mapa', async () => {
    const { store } = storeWith(complete())

    const opened = await openProject(store, 'projeto')

    expect(opened.sceneName).toBe('menu')
    expect(opened.scenes.menu).toBe(opened.scene)
  })

  test('lê o arquivo da cena inicial uma vez só', async () => {
    const { store, asked } = storeWith(complete())

    await openProject(store, 'projeto')

    expect(asked.filter((path) => path === scenePath('menu'))).toHaveLength(1)
  })

  test('cena listada sem arquivo diz o nome dela e onde ela está prometida', async () => {
    const files = complete()
    delete files[scenePath('fase')]
    const { store } = storeWith(files)

    const message = await errorFrom(() => openProject(store, 'projeto'))

    expect(message).toContain(scenePath('fase'))
    expect(message).toContain('"fase"')
    expect(message).toContain(PROJECT_FILE)
  })

  test('cena com JSON quebrado diz qual arquivo é', async () => {
    const files = { ...complete(), [scenePath('fase')]: '{ isto não é json' }
    const { store } = storeWith(files)

    const message = await errorFrom(() => openProject(store, 'projeto'))

    expect(message).toContain(`${scenePath('fase')}: não é um JSON válido`)
  })

  test('cena fora do formato diz o campo, com o arquivo como prefixo', async () => {
    const broken = { ...scene('Fase'), entities: [{ id: 'chefe', name: 'Chefe', x: 'perto', y: 2 }] }
    const { store } = storeWith({ ...complete(), [scenePath('fase')]: broken })

    const message = await errorFrom(() => openProject(store, 'projeto'))

    expect(message).toContain(`${scenePath('fase')}.entities[0].x`)
  })
})

describe('readScenes', () => {
  test('não lê de novo a cena que já veio em mãos, e mantém a versão dela', async () => {
    const { store, asked } = storeWith(complete())
    const emMemoria: SceneFile = {
      format: 1,
      name: 'Menu editado, ainda não salvo',
      tileMap: null,
      entities: [],
    }

    const scenes = await readScenes(store, manifest(), { menu: emMemoria })

    expect(asked).toEqual([scenePath('fase')])
    expect(scenes.menu).toBe(emMemoria)
    expect(scenes.fase.name).toBe('Fase')
  })
})
