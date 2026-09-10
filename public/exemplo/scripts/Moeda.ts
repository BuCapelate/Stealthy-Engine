import { Entity } from 'stelty'

import Heroi from './Heroi'

/** Some quando o herói encosta. Um arquivo do projeto pode importar outro assim. */
export default class Moeda extends Entity {
  onCollide(other: Entity): void {
    if (other instanceof Heroi) this.destroy()
  }
}
