import { Save } from './Save';
import { Sound } from './Sound';
import { TileMap } from './TileMap';
import type { Entity, EntityClass, EntityScene } from './Entity';
import type { InputState } from './types';
/**
 * Tudo que existe no jogo agora: as entidades, mais o teclado e o som que elas
 * usam. O mapa de tiles é uma entidade como outra qualquer.
 */
export declare class Scene implements EntityScene {
    /** As entidades desta cena, na ordem em que são desenhadas. */
    readonly entities: Entity[];
    /** A entrada do jogo. A cena repassa às entidades. */
    input: InputState;
    /** Os sons do jogo, o mesmo objeto que `game.sound`. Numa cena solta, cale com `stopAll`. */
    readonly sound: Sound;
    /** O progresso do jogo, o mesmo objeto que `game.save`. Numa cena solta, vive só na memória. */
    readonly save: Save;
    /** Tamanho do tile, herdado do primeiro TileMap adicionado. */
    tileSize: number;
    private map;
    private stepping;
    private silent;
    private dying;
    constructor(input?: InputState, sound?: Sound, save?: Save);
    /** O mapa de tiles da cena, se houver um. */
    get tileMap(): TileMap | null;
    /** Coloca uma entidade na cena e devolve a própria, para encadear. */
    add<T extends Entity>(entity: T): T;
    /**
     * Tira uma entidade da cena sem chamar onDestroy. Durante um passo a saída é
     * adiada para o fim dele, porque mexer na lista no meio do laço pula entidade.
     */
    remove(entity: Entity): void;
    /** Todas as entidades vivas de um tipo. */
    find<T extends Entity>(type: EntityClass<T>): T[];
    /** A primeira entidade viva daquele tipo, ou null. */
    first<T extends Entity>(type: EntityClass<T>): T | null;
    /** Todas as entidades que encostam nesta, exceto ela mesma. */
    overlapping(entity: Entity): Entity[];
    /**
     * Arrow function de propósito: é entregue à colisão como callback.
     * Sem mapa, nada é parede.
     */
    isSolid: (tileX: number, tileY: number) => boolean;
    /** Um passo do jogo: atualiza, checa contatos, tira quem saiu. */
    update(step: number): void;
    private checkCollisions;
    /**
     * Tira da lista quem morreu ou foi removido, e só então chama onDestroy.
     * Repete enquanto houver morte, porque onDestroy pode matar outra entidade,
     * inclusive uma que a varredura já tinha passado.
     */
    private sweep;
    private detach;
}
