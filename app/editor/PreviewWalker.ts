import { Entity, box } from '@/engine'

/**
 * Andarilho de prévia. **É temporário**, e sai na rodada 3, quando o script do
 * usuário passar a rodar de verdade.
 *
 * Existe porque uma entidade lida de arquivo não tem comportamento nenhum: sem isto,
 * o editor abriria o projeto e mostraria um cenário parado, sem provar que colisão,
 * mapa e câmera funcionam com o que veio do disco.
 *
 * Mora aqui, no editor, de propósito. Nem a engine nem o formato de projeto sabem
 * que ele existe.
 */
export class PreviewWalker extends Entity {
  /** Não entra na checagem de contato: ele não é parte do jogo. */
  collidable = false

  /**
   * Caixa de lado zero para o renderizador não pintar nada. É o mesmo recurso que o
   * TileMap usa, e a segunda vez que ele aparece: a engine provavelmente quer um
   * campo `visible` em vez disto.
   */
  hitbox = box(0, 0, 0, 0)

  /** Pixels por segundo. */
  speed = 80

  private walked: Entity

  constructor(walked: Entity) {
    super(walked.x, walked.y)
    this.walked = walked
  }

  update(step: number): void {
    let dirX = this.input.axis('left', 'right')
    let dirY = this.input.axis('up', 'down')

    if (dirX !== 0 && dirY !== 0) {
      dirX *= Math.SQRT1_2
      dirY *= Math.SQRT1_2
    }

    if (dirX === 0 && dirY === 0) return

    this.walked.move(dirX * this.speed * step, dirY * this.speed * step)
  }
}
