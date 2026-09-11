/** Quantos passos fixos o tempo decorrido pagou, e o que sobrou para o próximo quadro. */
export declare function stepsFor(elapsed: number, leftover: number, fixedStep?: number): {
    steps: number;
    leftover: number;
};
/** O que o laço precisa saber fazer a cada quadro. */
export interface GameLoopOptions {
    update(step: number): void;
    draw(): void;
    afterFrame?(elapsed: number): void;
    fixedStep?: number;
}
/**
 * Dono do tempo. Decide quando o jogo avança e quando é desenhado,
 * mas nunca faz nenhum dos dois trabalhos.
 */
export declare class GameLoop {
    private options;
    private fixedStep;
    private frameRequest;
    private lastTime;
    private leftover;
    private running;
    private pausedFlag;
    constructor(options: GameLoopOptions);
    /** O laço está rodando? */
    get isRunning(): boolean;
    /** O jogo está pausado? Continua desenhando, mas não avança. */
    get paused(): boolean;
    /** Começa a rodar. Chamar duas vezes não cria dois laços. */
    start(): void;
    /** Para o laço. Sempre chame ao desmontar, ou recarregar deixa laços extras rodando. */
    stop(): void;
    /** Congela o jogo sem parar de desenhar. */
    pause(): void;
    /** Volta a avançar depois de pause(). */
    resume(): void;
    private onFrame;
}
