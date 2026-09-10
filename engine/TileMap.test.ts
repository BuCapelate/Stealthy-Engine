import { describe, expect, test } from 'vitest'

import { TileMap } from './TileMap'

const grid = () => [
  [1, 1, 1, 1],
  [1, 0, 0, 1],
  [1, 1, 1, 1],
]

describe('grade', () => {
  test('guarda o tamanho e os valores do desenho', () => {
    const map = new TileMap(grid(), { tileSize: 16 })

    expect(map.cols).toBe(4)
    expect(map.rows).toBe(3)
    expect(map.at(0, 0)).toBe(1)
    expect(map.at(1, 1)).toBe(0)
  })

  test('fora do mapa não tem tile nenhum', () => {
    const map = new TileMap(grid(), { tileSize: 16 })
    expect(map.at(9, 9)).toBe(0)
    expect(map.at(-1, 0)).toBe(0)
  })

  test('fora do mapa conta como parede, para ninguém escapar pela borda', () => {
    const map = new TileMap(grid(), { tileSize: 16 })

    expect(map.isSolid(1, 1)).toBe(false)
    expect(map.isSolid(0, 0)).toBe(true)
    expect(map.isSolid(99, 0)).toBe(true)
    expect(map.isSolid(-1, 0)).toBe(true)
  })

  test('mapa vazio não quebra', () => {
    const map = new TileMap([], { tileSize: 16 })

    expect(map.cols).toBe(0)
    expect(map.rows).toBe(0)
    expect(map.isSolid(0, 0)).toBe(true)
  })
})

describe('worldBounds', () => {
  test('mede o mapa em pixels de mundo', () => {
    const map = new TileMap(grid(), { tileSize: 32 })
    expect(map.worldBounds).toEqual({ x: 0, y: 0, width: 128, height: 96 })
  })

  test('é sempre a mesma instância: o jogo lê isto uma vez por passo', () => {
    const map = new TileMap(grid(), { tileSize: 16 })

    // Com o getter antigo, que montava um objeto novo a cada leitura, isto falha.
    expect(map.worldBounds).toBe(map.worldBounds)
  })
})
