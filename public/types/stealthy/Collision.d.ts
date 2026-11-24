import type { Box, Collidable, Contact, IsSolidFn } from './types';
/** Escreve em out o retângulo que envolve a forma da entidade, sem alocar. */
export declare function boundsInto(entity: Collidable, out: Box): Box;
/** O retângulo que envolve a forma da entidade, já em coordenadas de mundo. */
export declare function bounds(entity: Collidable): Box;
/** Dois retângulos se tocam quando se sobrepõem nos dois eixos ao mesmo tempo. */
export declare function boxesOverlap(a: Box, b: Box): boolean;
/** Dois círculos se tocam quando a distância entre os centros é menor que a soma dos raios. */
export declare function circlesOverlap(ax: number, ay: number, aRadius: number, bx: number, by: number, bRadius: number): boolean;
/** Um círculo toca um retângulo quando o ponto mais próximo da caixa cai dentro do raio. */
export declare function boxCircleOverlap(rect: Box, cx: number, cy: number, radius: number): boolean;
/** Duas entidades se tocam, qualquer que seja a combinação de retângulo e círculo. */
export declare function overlaps(a: Collidable, b: Collidable): boolean;
/** O ponto está dentro da forma da entidade: borda inclusiva à esquerda e em cima, exclusiva à direita e embaixo; no círculo, o raio conta. */
export declare function containsPoint(entity: Collidable, x: number, y: number): boolean;
/**
 * Move a entidade e a empurra para fora das paredes, resolvendo um eixo por vez.
 * É essa ordem que faz deslizar ao longo da parede em vez de grudar nela.
 * Contra o mapa, o círculo colide pelo retângulo que o envolve.
 * Com contact, liga o lado em que o movimento foi barrado, sem desligar nenhum.
 */
export declare function moveAndCollide(entity: Collidable, moveX: number, moveY: number, isSolid: IsSolidFn, tileSize: number, contact?: Contact): void;
