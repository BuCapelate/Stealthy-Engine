import { Entity } from './Entity';
import type { Box } from './types';
/** Opções do mapa de tiles. */
export interface TileMapOptions {
    tileSize?: number;
    /** Cor de cada valor de tile, a partir do índice 1. O valor 0 é vazio. */
    colors?: string[];
}
/**
 * Grade de tiles do cenário. É adicionada à cena como qualquer entidade,
 * então jogo sem mapa não carrega o conceito de tile.
 */
export declare class TileMap extends Entity {
    /** Quantas colunas o mapa tem. */
    readonly cols: number;
    /** Quantas linhas o mapa tem. */
    readonly rows: number;
    /** Valores dos tiles, indexados como linha * cols + coluna. Zero é vazio. */
    readonly tiles: Uint8Array;
    /** Tamanho do tile em pixels. */
    readonly tileSize: number;
    /** Cor de cada valor de tile, a partir do índice 1. */
    colors: string[];
    private readonly bounds;
    constructor(grid: number[][], options?: TileMapOptions);
    /**
     * O retângulo que o mapa ocupa no mundo. É o limite natural da câmera.
     * Vem como somente leitura: é a mesma instância a cada chamada, e mexer nela
     * mudaria o tamanho do mapa por baixo de quem estiver usando.
     */
    get worldBounds(): Readonly<Box>;
    /** Valor do tile naquela coluna e linha, ou zero fora do mapa. */
    at(tileX: number, tileY: number): number;
    /**
     * Arrow function de propósito: é entregue à colisão como callback.
     * Fora do mapa conta como parede, para ninguém escapar pela borda.
     */
    isSolid: (tileX: number, tileY: number) => boolean;
}
