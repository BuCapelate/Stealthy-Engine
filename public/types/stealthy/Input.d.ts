import type { InputState } from './types';
/** Ações do jogo e os códigos de tecla que disparam cada uma. */
export type KeyMap = Record<string, string[]>;
/**
 * Traduz teclado em ações nomeadas. O navegador só avisa mudanças,
 * então quem guarda o que está pressionado agora somos nós.
 */
export declare class Input implements InputState {
    /** Ações e suas teclas. Trocar em tempo de execução re-mapeia na hora. */
    keys: KeyMap;
    private held;
    private pressed;
    private released;
    private target;
    constructor(keys?: KeyMap);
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
    /** Chamado pelo laço ao fim de cada passo fixo. */
    endStep(): void;
    private isGameKey;
    private handleKeyDown;
    private handleKeyUp;
    /** Perder o foco nunca manda keyup, então limpe ou o jogador anda para sempre. */
    private handleBlur;
}
