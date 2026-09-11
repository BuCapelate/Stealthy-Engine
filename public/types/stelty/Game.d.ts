import { Camera } from './Camera';
import { GameLoop } from './GameLoop';
import { Input } from './Input';
import { Renderer } from './Renderer';
import { Scene } from './Scene';
import { Sound } from './Sound';
import type { KeyMap } from './Input';
/** Opções para montar um jogo. */
export interface GameOptions {
    canvas: HTMLCanvasElement;
    width?: number;
    height?: number;
    keys?: KeyMap;
    background?: string;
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
    /** O pedaço do mundo que aparece na tela. */
    readonly camera: Camera;
    private listeners;
    constructor(options: GameOptions);
    /** Começa a rodar. */
    start(): void;
    /** Para o laço, solta o teclado, cala o som e esquece os inscritos. Chame ao desmontar. */
    stop(): void;
    /** Congela o jogo sem parar de desenhar. */
    pause(): void;
    /** Volta a avançar depois de pause(). */
    resume(): void;
    /** Avisa a cada quadro desenhado. Devolve a função que cancela a inscrição. */
    subscribe(listener: () => void): () => void;
    private notify;
}
