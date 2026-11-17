import { Entity } from './Entity';
import type { Shape } from './types';
/** Campos e ganchos que defineEntity reconhece, além dos livres que você acrescentar. */
export interface EntityConfig {
    hitbox?: Shape;
    color?: string;
    visible?: boolean;
    collidable?: boolean;
    runsWhilePaused?: boolean;
    /** Camada de desenho: a maior fica por cima. */
    layer?: number;
    /** Roda uma vez, antes do primeiro update, com a cena já povoada. */
    onStart?(): void;
    update?(step: number): void;
    onCollide?(other: Entity): void;
    onDestroy?(): void;
}
/**
 * Declara uma entidade sem escrever uma classe. Devolve uma classe de verdade,
 * então new e instanceof funcionam igual à forma que estende Entity.
 */
export declare function defineEntity<C extends object>(config: C & EntityConfig & ThisType<Entity & C>): new (x?: number, y?: number) => Entity & C;
