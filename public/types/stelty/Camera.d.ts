import type { Box, CameraTarget } from './types';
/**
 * O pedaço do mundo que aparece na tela. Segue uma entidade e trava nos limites,
 * para nunca mostrar o vazio de fora do mapa.
 */
export declare class Camera {
    /** Canto esquerdo do que aparece, em pixels de mundo. */
    x: number;
    /** Canto de cima do que aparece, em pixels de mundo. */
    y: number;
    /** Largura do que aparece, igual à da tela. */
    readonly width: number;
    /** Altura do que aparece, igual à da tela. */
    readonly height: number;
    /**
     * Retângulo em que a câmera fica presa. Nulo usa os limites do mapa da cena.
     * Limite com valor fracionário manda: nesse caso a posição deixa de ser inteira.
     */
    bounds: Readonly<Box> | null;
    private target;
    constructor(width: number, height: number);
    /** Quem a câmera está seguindo, ou null. */
    get following(): CameraTarget | null;
    /** Passa a seguir uma entidade. Passe null para soltar e mover na mão. */
    follow(target: CameraTarget | null): void;
    /** Centraliza num ponto do mundo agora, sem esperar o próximo passo. */
    centerOn(x: number, y: number): void;
    /**
     * Reposiciona a câmera. O jogo chama isto uma vez por passo, depois da cena.
     * O fallback é usado só quando ninguém definiu `bounds` na mão.
     */
    update(fallbackBounds?: Readonly<Box> | null): void;
    private clamp;
}
