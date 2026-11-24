import { moveAndCollide } from './Collision'
import { approach } from './math'
import { BOUNCE_STOP_SPEED } from './settings'

import type { Entity } from './Entity'
import type { Contact } from './types'

/** Opções da física padrão. A que faltar fica desligada. */
export interface BodyOptions {
  /** Aceleração para baixo, em px/s². 0 por padrão, que é o jogo visto de cima. */
  gravity?: number
  /** Maior velocidade para baixo, em px/s, que vale mesmo com gravity 0. Sem teto por padrão. */
  maxFall?: number
  /** Desaceleração em px/s² no eixo x, no chão e no ar, e também no y quando gravity é 0. */
  friction?: number
  /** Fração da velocidade devolvida ao bater na parede, de 0 a 1. 0 por padrão: bate e para. */
  bounce?: number
}

/**
 * Física padrão e opcional de uma entidade: velocidade, gravidade, atrito e quique contra o mapa.
 * Chame update(step) uma vez por passo. A ordem é fixa: gravidade (presa em maxFall), atrito,
 * movimento contra o mapa e a reação ao que esse movimento bateu. O lado que ele bateu também
 * liga em entity.contact; o que outro move() do mesmo passo bateu não faz o corpo reagir.
 */
export class Body {
  /** Velocidade horizontal em px/s; positiva anda para a direita. */
  velocityX = 0

  /** Velocidade vertical em px/s; positiva anda para baixo. */
  velocityY = 0

  private readonly entity: Entity
  private readonly gravity: number
  private readonly maxFall: number
  private readonly friction: number
  private readonly bounce: number
  private readonly contact: Contact = { top: false, bottom: false, left: false, right: false }

  constructor(entity: Entity, options: BodyOptions = {}) {
    this.entity = entity
    this.gravity = options.gravity ?? 0
    this.maxFall = options.maxFall ?? Infinity
    this.friction = options.friction ?? 0
    this.bounce = options.bounce ?? 0

    if (!Number.isFinite(this.gravity)) {
      throw new Error(
        'Body: gravity tem de ser um número finito; use 0 para o jogo visto de cima ou um valor em px/s², como 900.',
      )
    }
    if (!(this.maxFall >= 0)) {
      throw new Error(
        'Body: maxFall tem de ser um número maior ou igual a 0; deixe de fora para queda sem teto ou use um valor em px/s.',
      )
    }
    if (!(this.friction >= 0)) {
      throw new Error(
        'Body: friction tem de ser um número maior ou igual a 0; use 0 para sem atrito ou um valor positivo em px/s².',
      )
    }
    if (!(this.bounce >= 0 && this.bounce <= 1)) {
      throw new Error(
        'Body: bounce tem de ser um número entre 0 e 1; use 0 para bater e parar, ou 1 para devolver toda a velocidade.',
      )
    }
  }

  /** O último update terminou com o pé no chão? */
  get onGround(): boolean {
    return this.contact.bottom
  }

  /** Pula com esta velocidade, em px/s, se estiver no chão. Devolve se pulou. */
  jump(speed: number): boolean {
    if (!this.onGround) return false
    this.velocityY = -speed
    return true
  }

  /** Um passo da física: gravidade, atrito, movimento contra o mapa e a reação ao que bateu. */
  update(step: number): void {
    const contact = this.contact
    contact.top = false
    contact.bottom = false
    contact.left = false
    contact.right = false

    this.velocityY = Math.min(this.velocityY + this.gravity * step, this.maxFall)

    const slowdown = this.friction * step
    this.velocityX = approach(this.velocityX, 0, slowdown)
    if (this.gravity === 0) this.velocityY = approach(this.velocityY, 0, slowdown)

    const entity = this.entity
    const scene = entity.scene
    moveAndCollide(
      entity,
      this.velocityX * step,
      this.velocityY * step,
      scene.isSolid,
      scene.tileSize,
      contact,
    )

    const shared = entity.contact
    if (contact.top) shared.top = true
    if (contact.bottom) shared.bottom = true
    if (contact.left) shared.left = true
    if (contact.right) shared.right = true

    if (contact.top || contact.bottom) this.velocityY = this.rebound(this.velocityY)
    if (contact.left || contact.right) this.velocityX = this.rebound(this.velocityX)
  }

  private rebound(velocity: number): number {
    const back = -velocity * this.bounce
    return Math.abs(back) < BOUNCE_STOP_SPEED ? 0 : back
  }
}
