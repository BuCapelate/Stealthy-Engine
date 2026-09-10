import { describe, expect, test } from 'vitest'

import { DEFAULT_ENTITY_COLOR, Scene, TileMap } from '@/engine'
import { LoadedEntity, populateScene, syncEntity, toEntity, toTileMap } from './load'

import type { EntityData, TileMapData } from './format'
import type { LoadOptions } from './load'

/** Devolve o caminho recebido, para o teste conferir o que foi pedido ao armazenamento. */
const options: LoadOptions = { assetUrl: (relativePath) => `mem:/${relativePath}` }

const tileMapData = (): TileMapData => ({
  tileSize: 16,
  legend: { '.': 0, '#': 1, '~': 2 },
  rows: ['#.~', '...', '###'],
  colors: ['#111111', '#222222'],
})

const entityData = (): EntityData => ({ id: 'p1', name: 'Jogador', x: 40, y: 24 })

describe('toTileMap', () => {
  test('traduz o desenho de texto usando a legenda', () => {
    const map = toTileMap(tileMapData())

    expect(map.cols).toBe(3)
    expect(map.rows).toBe(3)
    expect(map.at(0, 0)).toBe(1)
    expect(map.at(1, 0)).toBe(0)
    expect(map.at(2, 0)).toBe(2)
  })

  test('o que a legenda diz ser zero não é parede', () => {
    const map = toTileMap(tileMapData())

    expect(map.isSolid(0, 0)).toBe(true)
    expect(map.isSolid(1, 0)).toBe(false)
    expect(map.isSolid(0, 2)).toBe(true)
  })

  test('leva o tamanho do tile e as cores para a engine', () => {
    const map = toTileMap({ ...tileMapData(), tileSize: 32 })

    expect(map.tileSize).toBe(32)
    expect(map.colors).toEqual(['#111111', '#222222'])
    expect(map.worldBounds).toEqual({ x: 0, y: 0, width: 96, height: 96 })
  })
})

describe('toEntity', () => {
  test('guarda o id e o nome do arquivo', () => {
    const entity = toEntity(entityData(), options)

    expect(entity).toBeInstanceOf(LoadedEntity)
    expect(entity.id).toBe('p1')
    expect(entity.label).toBe('Jogador')
    expect(entity.x).toBe(40)
    expect(entity.y).toBe(24)
  })

  test('sem forma no arquivo, fica com a padrão da engine', () => {
    expect(toEntity(entityData(), options).hitbox.kind).toBe('box')
  })

  test('traduz retângulo e círculo', () => {
    const asBox = toEntity(
      { ...entityData(), hitbox: { kind: 'box', width: 10, height: 6, offsetX: -5, offsetY: -4 } },
      options,
    )
    expect(asBox.hitbox).toEqual({ kind: 'box', offsetX: -5, offsetY: -4, width: 10, height: 6 })

    const asCircle = toEntity({ ...entityData(), hitbox: { kind: 'circle', radius: 5 } }, options)
    expect(asCircle.hitbox).toEqual({ kind: 'circle', offsetX: 0, offsetY: 0, radius: 5 })
  })

  test('pede o asset ao armazenamento, pelo caminho da pasta de assets', () => {
    const entity = toEntity(
      { ...entityData(), sprite: { asset: 'heroi.png', frameWidth: 16, frameHeight: 16 } },
      options,
    )

    expect(entity.sprite?.url).toBe('mem:/assets/heroi.png')
    expect(entity.sprite?.frameWidth).toBe(16)
  })

  test('cada entidade recebe a própria animação', () => {
    const data = { ...entityData(), animation: { frames: [0, 1], frameDuration: 0.2, loop: false } }
    const first = toEntity(data, options)
    const second = toEntity(data, options)

    expect(first.animation?.frames).toEqual([0, 1])
    expect(first.animation?.loop).toBe(false)
    expect(first.animation).not.toBe(second.animation)
  })
})

describe('populateScene', () => {
  test('põe o mapa e as entidades na cena, nessa ordem', () => {
    const scene = new Scene()
    const loaded = populateScene(
      scene,
      {
        format: 1,
        name: 'Fase 1',
        tileMap: tileMapData(),
        entities: [entityData(), { ...entityData(), id: 'p2', x: 80 }],
      },
      options,
    )

    expect(scene.entities[0]).toBeInstanceOf(TileMap)
    expect(loaded).toHaveLength(2)
    expect(loaded.map((entity) => entity.id)).toEqual(['p1', 'p2'])
    expect(scene.tileMap).toBe(scene.entities[0])
    expect(scene.tileSize).toBe(16)
  })

  test('cena sem mapa não põe TileMap nenhum', () => {
    const scene = new Scene()
    populateScene(
      scene,
      { format: 1, name: 'Vazia', tileMap: null, entities: [entityData()] },
      options,
    )

    expect(scene.tileMap).toBeNull()
    expect(scene.entities).toHaveLength(1)
  })

  test('a entidade carregada já sabe em que cena está', () => {
    const scene = new Scene()
    const [entity] = populateScene(
      scene,
      { format: 1, name: 'Fase 1', tileMap: tileMapData(), entities: [entityData()] },
      options,
    )

    expect(entity.scene).toBe(scene)
  })
})

describe('syncEntity', () => {
  test('leva ao vivo o que o inspetor mudou', () => {
    const entity = toEntity(entityData(), options)

    syncEntity(entity, {
      ...entityData(),
      x: 100,
      y: 8,
      color: '#ff0000',
      visible: false,
      hitbox: { kind: 'circle', radius: 4 },
    })

    expect(entity.x).toBe(100)
    expect(entity.y).toBe(8)
    expect(entity.color).toBe('#ff0000')
    expect(entity.visible).toBe(false)
    expect(entity.hitbox.kind).toBe('circle')
  })

  test('campo tirado do arquivo volta ao padrão da engine, em vez de ficar preso', () => {
    const entity = toEntity({ ...entityData(), color: '#ff0000', visible: false }, options)
    expect(entity.visible).toBe(false)

    syncEntity(entity, entityData())

    expect(entity.visible).toBe(true)
    expect(entity.color).toBe(DEFAULT_ENTITY_COLOR)
  })

  test('não mexe no sprite: recarregar a imagem a cada tecla digitada seria visível', () => {
    const entity = toEntity(
      { ...entityData(), sprite: { asset: 'heroi.png', frameWidth: 16, frameHeight: 16 } },
      options,
    )
    const sprite = entity.sprite

    syncEntity(entity, { ...entityData(), x: 1 })

    expect(entity.sprite).toBe(sprite)
  })
})
