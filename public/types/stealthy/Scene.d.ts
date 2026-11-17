import { Save } from './Save';
import { Sound } from './Sound';
import { TileMap } from './TileMap';
import type { Entity, EntityClass, EntityGame, EntityScene } from './Entity';
import type { InputState } from './types';
/**
 * Tudo que existe no jogo agora: as entidades, mais o teclado e o som que elas
 * usam. O mapa de tiles é uma entidade como outra qualquer.
 */
export declare class Scene implements EntityScene {
    /** As entidades desta cena, na ordem em que recebem update. */
    readonly entities: Entity[];
    /**
     * As mesmas entidades na ordem de desenho: camada menor primeiro, empate pela ordem
     * de entrada. É lista separada de propósito — ordenar `entities` mudaria a ordem do
     * update e o jogo deixaria de repetir igual. Quem desenha só lê.
     */
    readonly drawOrder: Entity[];
    /** A entrada do jogo. A cena repassa às entidades. */
    input: InputState;
    /** Os sons do jogo, o mesmo objeto que `game.sound`. Numa cena solta, cale com `stopAll`. */
    readonly sound: Sound;
    /** O progresso do jogo, o mesmo objeto que `game.save`. Numa cena solta, vive só na memória. */
    readonly save: Save;
    /** O jogo que contém esta cena. Numa cena solta é um jogo inerte, que não faz nada. */
    readonly game: EntityGame;
    /** Tamanho do tile, herdado do primeiro TileMap adicionado. */
    tileSize: number;
    /** A cena está pausada? Quem muda é game.pause() e game.resume(), e vale a partir do próximo passo. */
    paused: boolean;
    private map;
    private stepping;
    private silent;
    private dying;
    /** Número de entrada de cada item de `drawOrder`, na mesma posição: é o que desempata a camada. */
    private readonly drawSequence;
    private nextSequence;
    constructor(input?: InputState, sound?: Sound, save?: Save, game?: EntityGame);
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
    /** Um passo do jogo: monta quem entrou, atualiza, checa contatos, tira quem saiu. */
    update(step: number): void;
    /**
     * Desmonta a cena: avisa cada entidade com onDestroy e esvazia as listas. Chame
     * entre passos — o laço do passo ainda está lendo a lista. Som e câmera não são
     * daqui: a cena não é dona deles.
     */
    dispose(): void;
    private start;
    private startAddedAfter;
    private checkCollisions;
    /**
     * Tira da lista quem morreu ou foi removido, e só então chama onDestroy.
     * Repete enquanto houver morte, porque onDestroy pode matar outra entidade,
     * inclusive uma que a varredura já tinha passado.
     */
    private sweep;
    private detach;
    /**
     * Entra já na posição certa, varrendo do fim: com todo mundo na mesma camada é um
     * push, e o `>` estrito mantém o empate na ordem de entrada. Não aloca, porque add
     * acontece dentro do passo.
     */
    private insertIntoDrawOrder;
    /** Tira do índice de desenho quem morreu, do mesmo jeito que a varredura faz na lista. */
    private compactDrawOrder;
    /**
     * Insertion sort em lista quase ordenada: sem alocar, e só percorre quando já está em
     * ordem. É o que faz a camada mudada em tempo de jogo valer no desenho. Empata pelo
     * número de entrada, e não pela posição atual: quem sobe de camada e volta tem de
     * reaparecer onde estava, e não depois de quem ficou.
     */
    private sortDrawOrder;
}
