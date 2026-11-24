import { Camera } from './Camera';
import { GameLoop } from './GameLoop';
import { Input } from './Input';
import { Renderer } from './Renderer';
import { Save } from './Save';
import { Scene } from './Scene';
import { Sound } from './Sound';
import type { EntityGame } from './Entity';
import type { Hud, HudHost } from './Hud';
import type { KeyMap } from './Input';
import type { Random } from './random';
import type { SaveStorage } from './Save';
/** Quem povoa a cena nova numa troca: recebe o nome pedido e a cena em branco. */
export type SceneLoader = (name: string, scene: Scene) => void;
/** Opções para montar um jogo. */
export interface GameOptions {
    canvas: HTMLCanvasElement;
    width?: number;
    height?: number;
    keys?: KeyMap;
    background?: string;
    /** Nome da cena em que o jogo começa. É o que restartScene recarrega. */
    sceneName?: string;
    /** Semente do aleatório. Um estado guardado no save manda mais que ela. */
    seed?: number;
    /** Onde o save é guardado. Sem isto, ele vive só enquanto o jogo roda. */
    save?: SaveStorage;
    /** Para onde vai o erro que o laço absorveu, com o lugar em pt-BR. Sem isto, ele sai no console. */
    onError?: (place: string, error: unknown) => void;
    /** O que quem hospeda faz quando o jogo pede para encerrar. Sem isto, o jogo para. */
    onQuit?: () => void;
    /** Onde fica o arquivo de um asset, pelo nome. É o que a imagem da HUD usa; sem isto, ela não aparece. */
    assetUrl?: (name: string) => string;
}
/**
 * O jogo inteiro: cena, entrada, desenho e tempo. Estenda para guardar
 * o que a interface precisa ler, como o jogador ou a pontuação.
 */
export declare class Game implements EntityGame {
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
    /** O sorteio do jogo: mesma semente, mesma sequência. O estado vai ao save ao trocar de cena, em quit() e em stop(). */
    readonly random: Random;
    /** Textos, botões e imagens por cima do jogo, que somem na troca de cena. Sem setHudHost, nada aparece e nada quebra. */
    readonly hud: Hud;
    private readonly hudLayer;
    private readonly canvas;
    private showsCursor;
    private currentScene;
    private currentName;
    private sceneLoader;
    private pendingScene;
    private listeners;
    private readonly onError?;
    private readonly onQuit?;
    private isReporting;
    private stepping;
    private pausedByScript;
    private markedRandomState;
    private hasRandomStateInSave;
    constructor(options: GameOptions);
    /** O que existe agora. Muda só por goToScene e restartScene, que desmontam a cena velha. */
    get scene(): Scene;
    /** O nome da cena de agora, o mesmo que restartScene recarrega. */
    get sceneName(): string;
    /** O jogo está pausado? Pausado, só quem tem runsWhilePaused recebe update; o desenho continua. */
    get isPaused(): boolean;
    /** Falso esconde a seta do mouse sobre o jogo. Continua valendo na troca de cena. */
    get cursorVisible(): boolean;
    set cursorVisible(visible: boolean);
    /** Começa a rodar. */
    start(): void;
    /** Ao desmontar: para o laço, solta o teclado e o mouse, devolve o cursor, cala o som, esquece inscritos, limpa a HUD e grava o save. */
    stop(): void;
    /** Pausa no próximo passo, ou no mesmo se vier de um clique da HUD (a fila roda antes do update). Só as entidades com runsWhilePaused continuam rodando: é nelas que fica a tecla que despausa. */
    pause(): void;
    /** Despausa a partir do próximo passo. */
    resume(): void;
    /** Diz quem povoa a cena numa troca. Registre ao montar o jogo, antes da primeira troca. */
    setSceneLoader(loader: SceneLoader): void;
    /** Diz quem desenha a HUD. Registre ao montar o jogo, antes do primeiro passo; trocar limpa a HUD. */
    setHudHost(host: HudHost | null): void;
    /** Troca para a cena com este nome. A troca acontece entre passos, nunca no meio de um. */
    goToScene(name: string): void;
    /** Recomeça a cena de agora do zero, como quem perde uma vida. */
    restartScene(): void;
    /** Encerra o jogo e devolve o controle a quem o hospeda. Sem gancho, o jogo para. */
    quit(): void;
    /** Avisa a cada quadro desenhado. Devolve a função que cancela a inscrição. */
    subscribe(listener: () => void): () => void;
    /**
     * O único caminho de troca, e ele desmonta o que a cena velha segurava. Roda entre
     * passos, nos dois pontos do quadro por onde o laço passa mesmo pausado.
     */
    private applyPendingScene;
    private checkPauseHasWayOut;
    private runHudClicks;
    private clearHud;
    private recordRandomState;
    private notify;
    private reportLoopError;
}
