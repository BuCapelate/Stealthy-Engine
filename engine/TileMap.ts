import { Entity } from './Entity'
import { box } from './shapes'
import { DEFAULT_TILE_COLOR, DEFAULT_TILE_SIZE } from './settings'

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

  constructor(grid: number[][], options: TileMapOptions = {}) {
    super(0, 0)
    this.rows = grid.length
    this.cols = grid.length > 0 ? grid[0].length : 0
    this.tileSize = options.tileSize ?? DEFAULT_TILE_SIZE
    this.colors = options.colors ?? [DEFAULT_TILE_COLOR]
    this.collidable = false
    this.hitbox = box(0, 0, 0, 0)

    this.tiles = new Uint8Array(this.cols * this.rows)
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        this.tiles[row * this.cols + col] = grid[row][col]
      }
    }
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
