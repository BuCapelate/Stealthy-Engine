import { describe, expect, test } from 'vitest'

import { DEFAULT_HITBOX_SIZE } from '@/engine'
import { MIN_PICK, areaOf, enlarge, inside, pickAt, worldSize } from './pick'

import type { EntityData, ProjectFile, SceneFile } from '@/app/project/format'

const entity = (over: Partial<EntityData> = {}): EntityData => ({
  id: 'p1',
  name: 'Jogador',
  x: 100,
  y: 50,
  ...over,
})

const project = (): ProjectFile => ({
  format: 1,
  name: 'Jogo',
  width: 320,
  height: 240,
  scale: 3,
  keys: {},
  scenes: ['fase1'],
  startScene: 'fase1',
})

const scene = (tileMap: SceneFile['tileMap']): SceneFile => ({
  format: 1,
  name: 'Fase 1',
  tileMap,
  entities: [],
})

describe('worldSize', () => {
  test('com mapa, o mundo é o mapa', () => {
    const map = {
      tileSize: 16,
      legend: { '#': 1, '.': 0 },
      rows: ['####', '#..#', '####'],
      colors: ['#000000'],
    }

    expect(worldSize(scene(map), project())).toEqual({ width: 64, height: 48 })
  })

  test('sem mapa, o mundo é a tela do jogo', () => {
    expect(worldSize(scene(null), project())).toEqual({ width: 320, height: 240 })
  })
})

describe('enlarge', () => {
  test('não encolhe o que já é grande', () => {
    const area = { x: 0, y: 0, width: 40, height: 40 }
    expect(enlarge(area)).toEqual(area)
  })

  test('cresce em volta do centro, sem mover o alvo', () => {
    const grown = enlarge({ x: 100, y: 100, width: 2, height: 2 })

    expect(grown.width).toBe(MIN_PICK)
    expect(grown.x + grown.width / 2).toBe(101)
  })

  test('devolve um retângulo novo, sem mexer no que recebeu', () => {
    const area = { x: 0, y: 0, width: 2, height: 2 }
    enlarge(area)

    expect(area).toEqual({ x: 0, y: 0, width: 2, height: 2 })
  })
})

describe('areaOf', () => {
  test('sem forma no arquivo, usa a caixa padrão da engine', () => {
    expect(areaOf(entity())).toEqual({
      x: 100,
      y: 50,
      width: DEFAULT_HITBOX_SIZE,
      height: DEFAULT_HITBOX_SIZE,
    })
  })

  test('retângulo respeita o deslocamento', () => {
    const area = areaOf(
      entity({ hitbox: { kind: 'box', width: 10, height: 6, offsetX: -5, offsetY: -4 } }),
    )

    expect(area).toEqual({ x: 95, y: 46, width: 10, height: 6 })
  })

  test('círculo vira a caixa que o contém', () => {
    expect(areaOf(entity({ hitbox: { kind: 'circle', radius: 5 } }))).toEqual({
      x: 95,
      y: 45,
      width: 10,
      height: 10,
    })
  })

  test('é a caixa de verdade, sem o aumento do clique: o contorno não pode mentir', () => {
    const area = areaOf(entity({ hitbox: { kind: 'box', width: 4, height: 4 } }))
    expect(area.width).toBe(4)
  })
})

describe('pickAt', () => {
  const first = entity({ id: 'a', x: 100, y: 100, hitbox: { kind: 'box', width: 20, height: 20 } })
  const second = entity({ id: 'b', x: 105, y: 105, hitbox: { kind: 'box', width: 20, height: 20 } })

  test('acha quem está sob o ponteiro', () => {
    expect(pickAt([first], 110, 110)?.id).toBe('a')
  })

  test('longe de tudo, não acha ninguém', () => {
    expect(pickAt([first], 300, 300)).toBeNull()
  })

  test('empilhadas, pega a de cima, que é a última do arquivo', () => {
    expect(pickAt([first, second], 110, 110)?.id).toBe('b')
  })

  test('entidade minúscula continua clicável', () => {
    const trigger = entity({ id: 'g', x: 0, y: 0, hitbox: { kind: 'box', width: 1, height: 1 } })
    expect(pickAt([trigger], 3, 3)?.id).toBe('g')
  })
})

describe('inside', () => {
  test('a borda conta como dentro', () => {
    const area = { x: 0, y: 0, width: 10, height: 10 }

    expect(inside(area, 0, 0)).toBe(true)
    expect(inside(area, 10, 10)).toBe(true)
    expect(inside(area, 10.5, 5)).toBe(false)
  })
})

describe('o desenho também é área de clique', () => {
  const hero = (): EntityData =>
    entity({
      hitbox: { kind: 'box', width: 10, height: 6, offsetX: -5, offsetY: -4 },
      sprite: { asset: 'heroi.png', frameWidth: 16, frameHeight: 16, originX: -8, originY: -14 },
    })

  test('a cabeça do personagem, longe da hitbox dos pés, seleciona', () => {
    // A hitbox vai de y=46 a y=52; o desenho começa em y=36.
    expect(pickAt([hero()], 100, 38)?.id).toBe('p1')
  })

  test('a área junta a caixa de colisão com a do desenho', () => {
    expect(areaOf(hero())).toEqual({ x: 92, y: 36, width: 16, height: 16 })
  })

  test('sprite sem tamanho de quadro não muda nada: o tamanho só se sabe com a imagem', () => {
    const noFrameSize = entity({
      hitbox: { kind: 'box', width: 10, height: 6 },
      sprite: { asset: 'heroi.png' },
    })

    expect(areaOf(noFrameSize)).toEqual({ x: 100, y: 50, width: 10, height: 6 })
  })
})
