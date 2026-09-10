import { describe, expect, test } from 'vitest'

import { FORMAT_VERSION } from './format'
import { sceneToJson } from './save'
import { readSceneFile } from './validate'

import type { SceneFile } from './format'

/**
 * O que se testa aqui é uma promessa: gravar não pode apagar o arquivo do usuário.
 * O editor conhece um punhado de campos, e o arquivo pode ter muito mais.
 */

const original = () => ({
  format: FORMAT_VERSION,
  name: 'Fase 1',
  autor: 'escrito à mão',
  tileMap: {
    tileSize: 16,
    legend: { '#': 1, '.': 0 },
    rows: ['####', '#..#', '####'],
    colors: ['#2b2f3a'],
  },
  cameraFollows: 'p1',
  entities: [
    {
      id: 'p1',
      name: 'Jogador',
      x: 24,
      y: 24,
      vidas: 3,
      sprite: { asset: 'heroi.png', frameWidth: 16, frameHeight: 16 },
    },
  ],
})

/** A cena validada, como o editor a tem em memória. */
function loaded(): SceneFile {
  return readSceneFile(original())
}

/** Grava e lê de volta como objeto, para conferir campo a campo. */
function written(scene: SceneFile, raw: unknown = original()): Record<string, unknown> {
  return JSON.parse(sceneToJson(scene, raw))
}

describe('o que o editor não conhece continua lá', () => {
  test('campo solto no topo do arquivo sobrevive', () => {
    expect(written(loaded()).autor).toBe('escrito à mão')
  })

  test('campo solto dentro da entidade sobrevive', () => {
    const entities = written(loaded()).entities as Record<string, unknown>[]
    expect(entities[0].vidas).toBe(3)
  })

  test('o sprite passa inteiro, sem o editor o remontar', () => {
    const entities = written(loaded()).entities as Record<string, unknown>[]
    expect(entities[0].sprite).toEqual({ asset: 'heroi.png', frameWidth: 16, frameHeight: 16 })
  })

  test('o mapa passa intocado', () => {
    expect(written(loaded()).tileMap).toEqual(original().tileMap)
  })
})

describe('o que o inspetor mexeu vai para o arquivo', () => {
  test('posição, nome e cor', () => {
    const scene = loaded()
    scene.entities[0] = { ...scene.entities[0], name: 'Herói', x: 100, y: 8, color: '#ff0000' }

    const entities = written(scene).entities as Record<string, unknown>[]
    expect(entities[0]).toMatchObject({ name: 'Herói', x: 100, y: 8, color: '#ff0000' })
  })

  test('invisível vira campo no arquivo', () => {
    const scene = loaded()
    scene.entities[0] = { ...scene.entities[0], visible: false }

    const entities = written(scene).entities as Record<string, unknown>[]
    expect(entities[0].visible).toBe(false)
  })

  test('apagar a cor tira o campo, em vez de gravar nulo', () => {
    const raw = original()
    const withColor = { ...raw, entities: [{ ...raw.entities[0], color: '#ff0000' }] }

    const scene = readSceneFile(withColor)
    scene.entities[0] = { ...scene.entities[0], color: undefined }

    const entities = written(scene, withColor).entities as Record<string, unknown>[]
    expect('color' in entities[0]).toBe(false)
  })

  test('entidade tirada da cena sai do arquivo', () => {
    const scene = loaded()
    scene.entities = []

    expect(written(scene).entities).toEqual([])
  })
})

describe('o texto gravado', () => {
  test('é lido de volta pelo próprio leitor', () => {
    const scene = loaded()
    scene.entities[0] = { ...scene.entities[0], x: 77, visible: false }

    const again = readSceneFile(JSON.parse(sceneToJson(scene, original())))
    expect(again.entities[0].x).toBe(77)
    expect(again.entities[0].visible).toBe(false)
    expect(again.cameraFollows).toBe('p1')
  })

  test('mantém a ordem das chaves do arquivo original', () => {
    const text = sceneToJson(loaded(), original())
    expect(Object.keys(JSON.parse(text))).toEqual(Object.keys(original()))
  })

  test('é indentado e termina em quebra de linha, para o diff do git ficar legível', () => {
    const text = sceneToJson(loaded(), original())

    expect(text.endsWith('}\n')).toBe(true)
    expect(text).toContain('\n  "name": "Fase 1"')
  })

  test('cena que nunca existiu em disco também grava, com mapa e tudo', () => {
    const scene = loaded()
    const out = written(scene, null)

    expect(out.name).toBe('Fase 1')
    expect((out.entities as Record<string, unknown>[])[0].id).toBe('p1')
    expect(out.tileMap).toMatchObject({ tileSize: 16, rows: ['####', '#..#', '####'] })
  })
})

describe('a forma de colisão', () => {
  const withShape = () => ({
    ...original(),
    entities: [
      {
        id: 'p1',
        name: 'Jogador',
        x: 24,
        y: 24,
        hitbox: { kind: 'box', width: 10, height: 6, camada: 'chao' },
      },
    ],
  })

  test('guarda o que o editor não conhece dentro dela', () => {
    const raw = withShape()
    const scene = readSceneFile(raw)
    scene.entities[0] = {
      ...scene.entities[0],
      hitbox: { kind: 'box', width: 20, height: 6 },
    }

    const entities = written(scene, raw).entities as Record<string, unknown>[]
    expect(entities[0].hitbox).toMatchObject({ width: 20, camada: 'chao' })
  })

  test('trocar o tipo da forma larga o resto: círculo não carrega largura para sempre', () => {
    const raw = withShape()
    const scene = readSceneFile(raw)
    scene.entities[0] = { ...scene.entities[0], hitbox: { kind: 'circle', radius: 5 } }

    const entities = written(scene, raw).entities as Record<string, unknown>[]
    expect(entities[0].hitbox).toEqual({ kind: 'circle', radius: 5 })
  })
})

describe('o mapa', () => {
  test('cena sem mapa não ganha "tileMap": null se o arquivo nunca teve a chave', () => {
    const raw = { format: FORMAT_VERSION, name: 'Vazia', entities: [] }
    const scene = readSceneFile(raw)

    expect('tileMap' in written(scene, raw)).toBe(false)
  })

  test('mapa apagado de um arquivo que tinha um vira null, e não some calado', () => {
    const scene = loaded()
    scene.tileMap = null

    expect(written(scene).tileMap).toBeNull()
  })
})
