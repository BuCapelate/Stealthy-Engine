import { Camera } from './Camera';
import { GameLoop } from './GameLoop';
import { Input } from './Input';
import { Renderer } from './Renderer';
import { Save } from './Save';
import { Scene } from './Scene';
import { Sound } from './Sound';
import type { KeyMap } from './Input';
import type { SaveStorage } from './Save';
/** Opções para montar um jogo. */
export interface GameOptions {
    canvas: HTMLCanvasElement;
    width?: number;
    height?: number;
    keys?: KeyMap;
    background?: string;
    /** Onde o save é guardado. Sem isto, ele vive só enquanto o jogo roda. */
    save?: SaveStorage;
    /** Para onde vai o erro que o laço absorveu, com o lugar em pt-BR. Sem isto, ele sai no console. */
    onError?: (place: string, error: unknown) => void;
}
/**
 * O jogo inteiro: cena, entrada, desenho e tempo. Estenda para guardar
 * o que a interface precisa ler, como o jogador ou a pontuação.
 */
export declare class Game {
    /** O que existe agora. */
    readonly scene: Scene;
    /** O que o jogador está pedindo. */
    readonly input: Input;
    /** Quem pinta a cena. */
    readonly renderer: Renderer;
    /** Quem manda no tempo. */
    readonly loop: GameLoop;
    /** Os sons do jogo. */
    readonly sound: Sound;
    /** O progresso do jogo, gravado sozinho depois de cada quadro em que mudou. */
    readonly save: Save;
    /** O pedaço do mundo que aparece na tela. */
    readonly camera: Camera;
    private listeners;
    private readonly onError?;
    private isReporting;
    constructor(options: GameOptions);
    /** Começa a rodar. */
    start(): void;
    /** Ao desmontar: para o laço, solta o teclado, cala o som, esquece inscritos e grava o save. */
    stop(): void;
    /** Congela o jogo sem parar de desenhar. */
    pause(): void;
    /** Volta a avançar depois de pause(). */
    resume(): void;
    /** Avisa a cada quadro desenhado. Devolve a função que cancela a inscrição. */
    subscribe(listener: () => void): () => void;
    private notify;
    private reportLoopError;
}
