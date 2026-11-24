import type { InputState, PointerState } from './types';
/** Ações do jogo e os códigos de tecla que disparam cada uma. */
export type KeyMap = Record<string, string[]>;
/**
 * Traduz teclado e mouse em ações nomeadas. O navegador só avisa mudanças,
 * então quem guarda o que está pressionado agora somos nós.
 */
export declare class Input implements InputState {
    /** Ações e suas teclas. Os botões do mouse são `MouseLeft`, `MouseMiddle` e `MouseRight`. Trocar em tempo de execução re-mapeia na hora. */
    keys: KeyMap;
    private held;
    private pressed;
    private released;
    private target;
    private canvas;
    private readonly pointerState;
    private wheelTotal;
    /** O canvas é de onde vem o mouse; sem ele, o ponteiro fica parado em 0,0 e fora do jogo. */
    constructor(keys?: KeyMap, canvas?: HTMLCanvasElement);
    /** O ponteiro do mouse: posição no mundo e na tela, a roda e se está sobre o jogo. */
    get pointer(): PointerState;
    /** Solta os listeners. Sem isso, recarregar deixa entrada fantasma. */
    dispose(): void;
    /** Continua pressionado. Use para movimento e mira. */
    isHeld(action: string): boolean;
    /** Pressionado neste passo, e só neste. Use para ação, para não disparar 60 vezes. */
    wasPressed(action: string): boolean;
    /** Solto neste passo, e só neste. Use para ação carregada. */
    wasReleased(action: string): boolean;
    /** Vale -1, 0 ou 1, a partir de duas ações opostas. */
    axis(negative: string, positive: string): number;
    /** Quem chama é o Game, no começo de cada passo, com a câmera: põe o ponteiro no mundo. */
    startStep(cameraX: number, cameraY: number): void;
    /** Chamado pelo laço ao fim de cada passo fixo. */
    endStep(): void;
    private isGameKey;
    private placePointer;
    private pressButton;
    private releaseButton;
    private handleKeyDown;
    private handleKeyUp;
    /** Perder o foco nunca manda keyup, então limpe ou o jogador anda para sempre. */
    private handleBlur;
    private handlePointerDown;
    private handlePointerMove;
    private handlePointerUp;
    private handlePointerCancel;
    private handlePointerLeave;
    private handleWheel;
    private handleContextMenu;
}
