import { boundsInto } from './Collision'
import { TileMap } from './TileMap'
import { DEBUG_COLOR, DEFAULT_BACKGROUND, DEFAULT_HEIGHT, DEFAULT_WIDTH } from './settings'

import type { Camera } from './Camera'
import type { Entity } from './Entity'
import type { Scene } from './Scene'
import type { Box } from './types'

/** Opções de desenho. */
export interface RendererOptions {
  width?: number
  height?: number
  background?: string
}

/** Só lê a cena e a pinta. Nunca muda nada. */
export class Renderer {
  /** Largura interna, em pixels de mundo. */
  readonly width: number

  /** Altura interna, em pixels de mundo. */
  readonly height: number

  /** Cor de fundo pintada antes de tudo. Vazio deixa o canvas transparente. */
  background: string

  /** Liga o contorno das caixas de colisão. */
  showDebug = false

  private ctx: CanvasRenderingContext2D
  private scratch: Box = { x: 0, y: 0, width: 0, height: 0 }

  constructor(ctx: CanvasRenderingContext2D, options: RendererOptions = {}) {
    this.ctx = ctx
    this.width = options.width ?? DEFAULT_WIDTH
    this.height = options.height ?? DEFAULT_HEIGHT
    this.background = options.background ?? DEFAULT_BACKGROUND
    ctx.imageSmoothingEnabled = false
  }

  /**
   * Pinta a cena inteira, da camada menor para a maior; na mesma camada, na ordem de entrada.
   * Sem câmera, desenha em coordenadas de tela, como se ela estivesse na origem.
   */
  draw(scene: Scene, camera: Camera | null = null): void {
    const { ctx } = this

    ctx.clearRect(0, 0, this.width, this.height)
    if (this.background !== '') {
      ctx.fillStyle = this.background
      ctx.fillRect(0, 0, this.width, this.height)
    }

    const viewX = camera === null ? 0 : camera.x
    const viewY = camera === null ? 0 : camera.y

    // O fundo é pintado em coordenadas de tela; o mundo, deslocado pela câmera.
    ctx.save()
    ctx.translate(-viewX, -viewY)

    const list = scene.drawOrder
    for (let i = 0; i < list.length; i++) {
      const entity = list[i]
      if (!entity.alive || !entity.visible) continue
      if (entity instanceof TileMap) this.drawTiles(entity, viewX, viewY)
      else this.drawEntity(entity)
    }

    if (this.showDebug) this.drawDebug(scene)

    ctx.restore()
  }

  /** Desenha só os tiles que cabem na tela: mapa grande não custa mais que mapa pequeno. */
  private drawTiles(map: TileMap, viewX: number, viewY: number): void {
    const { ctx } = this
    const size = map.tileSize

    const firstCol = Math.max(0, Math.floor(viewX / size))
    const lastCol = Math.min(map.cols - 1, Math.floor((viewX + this.width) / size))
    const firstRow = Math.max(0, Math.floor(viewY / size))
    const lastRow = Math.min(map.rows - 1, Math.floor((viewY + this.height) / size))

    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const value = map.tiles[row * map.cols + col]
        if (value === 0) continue
        ctx.fillStyle = map.colors[value - 1] ?? map.colors[0]
        ctx.fillRect(col * size, row * size, size, size)
      }
    }
  }

  private drawEntity(entity: Entity): void {
    const { ctx } = this
    const sprite = entity.sprite

    if (sprite !== null && sprite.ready && sprite.image !== null) {
      const frame = entity.animation === null ? 0 : entity.animation.frame
      const columns = sprite.columns

      ctx.drawImage(
        sprite.image,
        (frame % columns) * sprite.frameWidth,
        Math.floor(frame / columns) * sprite.frameHeight,
        sprite.frameWidth,
        sprite.frameHeight,
        Math.floor(entity.x + sprite.originX),
        Math.floor(entity.y + sprite.originY),
        sprite.frameWidth,
        sprite.frameHeight,
      )
      return
    }

    const shape = entity.hitbox
    ctx.fillStyle = entity.color

    if (shape.kind === 'circle') {
      ctx.beginPath()
      ctx.arc(entity.x + shape.offsetX, entity.y + shape.offsetY, shape.radius, 0, Math.PI * 2)
      ctx.fill()
      return
    }

    ctx.fillRect(
      Math.floor(entity.x + shape.offsetX),
      Math.floor(entity.y + shape.offsetY),
      shape.width,
      shape.height,
    )
  }

  private drawDebug(scene: Scene): void {
    const { ctx } = this
    ctx.strokeStyle = DEBUG_COLOR

    const list = scene.drawOrder
    for (let i = 0; i < list.length; i++) {
      const entity = list[i]
      if (!entity.collidable || !entity.alive) continue

      const rect = boundsInto(entity, this.scratch)
      ctx.strokeRect(Math.floor(rect.x) + 0.5, Math.floor(rect.y) + 0.5, rect.width, rect.height)
    }
  }
}
