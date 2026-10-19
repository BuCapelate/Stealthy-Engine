import { Entity, defineEntity } from '@/engine'

/** A tela de abertura: Enter começa a partida, Esc encerra o jogo. */
export class Titulo extends Entity {
  update(): void {
    if (this.input.wasPressed('confirmar')) this.game.goToScene('fase')
    if (this.input.wasPressed('sair')) this.game.quit()
  }
}

/** O personagem da fase: anda, pausa com P, recomeça com R e volta ao menu com Esc. */
export class Heroi extends Entity {
  /** Pixels por segundo, nunca pixels por quadro. */
  speed = 80

  /** O alvo que a fase sorteou, achado quando a cena já está povoada. */
  alvo: Entity | null = null

  /** Quantas vezes pegou o alvo. */
  pontos = 0

  onStart(): void {
    this.alvo = this.scene.find(Alvo)[0] ?? null
  }

  update(step: number): void {
    if (this.input.wasPressed('pausar')) this.game.pause()
    if (this.input.wasPressed('reiniciar')) this.game.restartScene()
    if (this.input.wasPressed('sair')) this.game.goToScene('menu')

    this.move(this.input.axis('esquerda', 'direita') * this.speed * step, 0)
    this.move(0, this.input.axis('cima', 'baixo') * this.speed * step)

    if (this.alvo !== null && this.overlaps(this.alvo)) {
      this.pontos++
      this.alvo.destroy()
      this.alvo = null
    }
  }
}

/** O que o herói vai pegar. Fica por baixo dele, na camada -1. */
export const Alvo = defineEntity({
  color: '#f2cc60',
  layer: -1,
})
