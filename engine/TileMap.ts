import { Entity } from './Entity'
import { box } from './shapes'
import { DEFAULT_TILE_COLOR, DEFAULT_TILE_SIZE } from './settings'

import type { Box } from './types'

/** Opções do mapa de tiles. */
export interface TileMapOptions {
  tileSize?: number
  /** Cor de cada valor de tile, a partir do índice 1. O valor 0 é vazio. */
  colors?: string[]
}

/**
 * Grade de tiles do cenário. É adicionada à cena como qualquer entidade,
 * então jogo sem mapa não carrega o conceito de tile.
 */
export class TileMap extends Entity {
  /** Quantas colunas o mapa tem. */
  readonly cols: number

  /** Quantas linhas o mapa tem. */
  readonly rows: number

  /** Valores dos tiles, indexados como linha * cols + coluna. Zero é vazio. */
  readonly tiles: Uint8Array

  /** Tamanho do tile em pixels. */
  readonly tileSize: number

  /** Cor de cada valor de tile, a partir do índice 1. */
  colors: string[]

  // Pronto no construtor: o jogo lê isto uma vez por passo, e o mapa não muda de tamanho.
  private readonly bounds: Box

  constructor(grid: number[][], options: TileMapOptions = {}) {
    super(0, 0)
    this.rows = grid.length
    this.cols = grid.length > 0 ? grid[0].length : 0
    this.tileSize = options.tileSize ?? DEFAULT_TILE_SIZE
    this.colors = options.colors ?? [DEFAULT_TILE_COLOR]
    this.collidable = false
    this.hitbox = box(0, 0, 0, 0)

    this.bounds = {
      x: 0,
      y: 0,
      width: this.cols * this.tileSize,
      height: this.rows * this.tileSize,
    }

    this.tiles = new Uint8Array(this.cols * this.rows)
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        this.tiles[row * this.cols + col] = grid[row][col]
      }
    }
  }

  /**
   * O retângulo que o mapa ocupa no mundo. É o limite natural da câmera.
   * Vem como somente leitura: é a mesma instância a cada chamada, e mexer nela
   * mudaria o tamanho do mapa por baixo de quem estiver usando.
   */
  get worldBounds(): Readonly<Box> {
    return this.bounds
  }

  /** Valor do tile naquela coluna e linha, ou zero fora do mapa. */
  at(tileX: number, tileY: number): number {
    if (tileX < 0 || tileY < 0 || tileX >= this.cols || tileY >= this.rows) return 0
    return this.tiles[tileY * this.cols + tileX]
  }

  /**
   * Arrow function de propósito: é entregue à colisão como callback.
   * Fora do mapa conta como parede, para ninguém escapar pela borda.
   */
  isSolid = (tileX: number, tileY: number): boolean => {
    if (tileX < 0 || tileY < 0 || tileX >= this.cols || tileY >= this.rows) return true
    return this.tiles[tileY * this.cols + tileX] !== 0
  }
}
