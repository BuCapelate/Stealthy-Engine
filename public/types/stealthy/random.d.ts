/** Gerador de números aleatórios com semente: a mesma semente dá sempre a mesma sequência. */
export interface Random {
    /** Próximo número em [0, 1), como o Math.random, mas repetível. */
    next(): number;
    /** Próximo inteiro entre min e max, os dois incluídos. */
    int(min: number, max: number): number;
    /** O estado atual, um inteiro que cabe no save. */
    getState(): number;
    /** Volta o gerador a um estado lido de getState (ou do save): a sequência segue dali. */
    setState(state: number): void;
}
/** Cria um gerador a partir de uma semente. Semente igual, sequência igual. */
export declare function createRandom(seed: number): Random;
