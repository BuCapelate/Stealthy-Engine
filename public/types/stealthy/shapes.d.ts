import type { BoxShape, CircleShape } from './types';
/**
 * Caixa de colisão retangular. Por padrão fica centrada na posição da entidade;
 * passe os deslocamentos para movê-la, por exemplo para deixá-la nos pés do personagem.
 */
export declare function box(width: number, height: number, offsetX?: number, offsetY?: number): BoxShape;
/** Caixa de colisão circular, centrada na posição da entidade por padrão. */
export declare function circle(radius: number, offsetX?: number, offsetY?: number): CircleShape;
