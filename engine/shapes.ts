import type { BoxShape, CircleShape } from './types'

/**
 * Caixa de colisão retangular. Por padrão fica centrada na posição da entidade;
 * passe os deslocamentos para movê-la, por exemplo para deixá-la nos pés do personagem.
 */
export function box(
  width: number,
  height: number,
  offsetX = -width / 2,
  offsetY = -height / 2,
): BoxShape {
  return { kind: 'box', offsetX, offsetY, width, height }
}

/** Caixa de colisão circular, centrada na posição da entidade por padrão. */
export function circle(radius: number, offsetX = 0, offsetY = 0): CircleShape {
  return { kind: 'circle', offsetX, offsetY, radius }
}
