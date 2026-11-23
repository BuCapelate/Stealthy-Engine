import { Entity } from 'stealthy'
import type { HudElement } from 'stealthy'

import Moeda from './Moeda'

/**
 * O personagem que o jogador controla. As teclas de cada ação estão no projeto.json,
 * então trocar WASD por outra coisa não mexe neste arquivo.
 */
export default class Heroi extends Entity {
  /** Pixels por segundo. */
  speed = 80

  private placar!: HudElement

  private totalMoedas = 0

  onStart(): void {
    this.totalMoedas = this.scene.find(Moeda).length
    this.placar = this.game.hud.label({ corner: 'top-left', x: 8, y: 8, text: 'Moedas: 0' })

    const pausar = this.game.hud.button({
      corner: 'top-right',
      x: -8,
      y: 8,
      text: 'Pausar',
      // Pausado, o update do herói não roda: o texto do botão se troca aqui mesmo.
      onClick: () => {
        if (this.game.isPaused) {
          this.game.resume()
          pausar.text('Pausar')
        } else {
          this.game.pause()
          pausar.text('Continuar')
        }
      },
    })

    this.game.hud.anchor(this, { text: 'você', offsetY: -16 })
  }

  update(step: number): void {
    // Escrever o mesmo texto de novo não custa nada, então dá para atualizar a cada passo.
    const pegas = this.totalMoedas - this.scene.find(Moeda).length
    this.placar.text(`Moedas: ${pegas}`)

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
