import { Animation, Sprite, circle, defineEntity } from '@/engine'

import { Player } from './Player'

import type { Entity } from '@/engine'

/**
 * A moeda, escrita na forma curta. Continua sendo uma classe de verdade,
 * então instanceof funciona igual ao Player, que é escrito como classe.
 */
export const Coin = defineEntity({
  hitbox: circle(5),

  sprite: new Sprite('/exemplo/moeda.png', {
    frameWidth: 8,
    frameHeight: 8,
    originX: -4,
    originY: -4,
  }),

  animation: new Animation([0, 1, 2, 3], { frameDuration: 0.14 }),

  onCollide(other: Entity) {
    if (!(other instanceof Player)) return
    other.collect()
    this.destroy()
  },
})
