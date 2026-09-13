import { Entity } from 'stealthy'

import Heroi from './Heroi'

export default class Moeda extends Entity {
  onCollide(other: Entity): void {
    if (!(other instanceof Heroi)) return

    this.destroy()
  }
}
