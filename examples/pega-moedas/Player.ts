import { Animation, Entity, Sprite, box } from '@/engine'

import type { Sound } from '@/engine'

/** O personagem que o jogador controla. */
export class Player extends Entity {
  hitbox = box(10, 6, -5, -4)

  sprite = new Sprite('/exemplo/heroi.png', {
    frameWidth: 16,
    frameHeight: 16,
    originX: -8,
    originY: -14,
  })

  /** Pixels por segundo, nunca pixels por quadro. */
  speed = 80

  /** Quantas moedas já foram pegas. É isto que o HUD lê. */
  coins = 0

  /** Os sons do jogo. Quem monta o jogo entrega isto depois de criar o jogador. */
  sound: Sound | null = null

  private idle = new Animation([0])
  private walk = new Animation([0, 1, 2, 3], { frameDuration: 0.12 })

  constructor(x: number, y: number) {
    super(x, y)
    this.animation = this.idle
  }

  /** Registra uma moeda pega e toca o som. */
  collect(): void {
    this.coins++
    this.sound?.play('coin')
  }

  update(step: number): void {
    let dirX = this.input.axis('left', 'right')
    let dirY = this.input.axis('up', 'down')

    // Sem isto, andar na diagonal fica 41% mais rápido.
    if (dirX !== 0 && dirY !== 0) {
      dirX *= Math.SQRT1_2
      dirY *= Math.SQRT1_2
    }

    const moving = dirX !== 0 || dirY !== 0
    this.animation = moving ? this.walk : this.idle
    if (!moving) this.walk.reset()

    this.move(dirX * this.speed * step, dirY * this.speed * step)
  }
}
