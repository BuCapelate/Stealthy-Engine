import type { Entity } from './Entity';
/** Opções da física padrão. A que faltar fica desligada. */
export interface BodyOptions {
    /** Aceleração para baixo, em px/s². 0 por padrão, que é o jogo visto de cima. */
    gravity?: number;
    /** Maior velocidade para baixo, em px/s, que vale mesmo com gravity 0. Sem teto por padrão. */
    maxFall?: number;
    /** Desaceleração em px/s² no eixo x, no chão e no ar, e também no y quando gravity é 0. */
    friction?: number;
    /** Fração da velocidade devolvida ao bater na parede, de 0 a 1. 0 por padrão: bate e para. */
    bounce?: number;
}
/**
 * Física padrão e opcional de uma entidade: velocidade, gravidade, atrito e quique contra o mapa.
 * Chame update(step) uma vez por passo. A ordem é fixa: gravidade (presa em maxFall), atrito,
 * movimento contra o mapa e a reação ao que esse movimento bateu. O lado que ele bateu também
 * liga em entity.contact; o que outro move() do mesmo passo bateu não faz o corpo reagir.
 */
export declare class Body {
    /** Velocidade horizontal em px/s; positiva anda para a direita. */
    velocityX: number;
    /** Velocidade vertical em px/s; positiva anda para baixo. */
    velocityY: number;
    private readonly entity;
    private readonly gravity;
    private readonly maxFall;
    private readonly friction;
    private readonly bounce;
    private readonly contact;
    constructor(entity: Entity, options?: BodyOptions);
    /** O último update terminou com o pé no chão? */
    get onGround(): boolean;
    /** Pula com esta velocidade, em px/s, se estiver no chão. Devolve se pulou. */
    jump(speed: number): boolean;
    /** Um passo da física: gravidade, atrito, movimento contra o mapa e a reação ao que bateu. */
    update(step: number): void;
    private rebound;
}
