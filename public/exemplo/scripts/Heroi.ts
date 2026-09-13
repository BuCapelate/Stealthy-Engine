import { Entity } from 'stealthy'

/**
 * O personagem que o jogador controla. As teclas de cada ação estão no projeto.json,
 * então trocar WASD por outra coisa não mexe neste arquivo.
 */
export default class Heroi extends Entity {
  /** Pixels por segundo. */
  speed = 80

  update(step: number): void {
    let dirX = this.input.axis('left', 'right')
    let dirY = this.input.axis('up', 'down')

    // Na diagonal as duas somariam mais que andar reto, e o jogo ficaria injusto.
    if (dirX !== 0 && dirY !== 0) {
      dirX *= Math.SQRT1_2
      dirY *= Math.SQRT1_2
    }

    // Sem tecla apertada não há o que resolver, e a colisão custa por quadro.
    if (dirX === 0 && dirY === 0) return

    this.move(dirX * this.speed * step, dirY * this.speed * step)
  }
}
