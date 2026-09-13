/** Opções de uma animação. */
export interface AnimationOptions {
    /** Quanto tempo cada quadro fica na tela, em segundos. */
    frameDuration?: number;
    /** Volta ao primeiro quadro no fim, em vez de parar no último. */
    loop?: boolean;
}
/** Sequência de quadros de uma folha de sprites, avançando com o tempo. */
export declare class Animation {
    /** Índices de quadro na folha, na ordem em que aparecem. */
    frames: number[];
    /** Quanto tempo cada quadro fica na tela, em segundos. */
    frameDuration: number;
    /** Volta ao primeiro quadro no fim, em vez de parar no último. */
    loop: boolean;
    /** Vira verdadeiro quando uma animação sem laço chega ao fim. */
    finished: boolean;
    private elapsed;
    private index;
    constructor(frames: number[], options?: AnimationOptions);
    /** O quadro que deve ser desenhado agora. */
    get frame(): number;
    /** Em que posição da sequência a animação está. */
    get position(): number;
    /** Avança o tempo da animação. A cena chama isto sozinha a cada passo. */
    update(step: number): void;
    /** Volta ao primeiro quadro e desmarca o fim. */
    reset(): void;
    /**
     * Uma cópia zerada desta animação. É o que defineEntity usa para cada entidade
     * ter o próprio tempo: animação compartilhada avançaria uma vez por entidade.
     */
    clone(): Animation;
}
