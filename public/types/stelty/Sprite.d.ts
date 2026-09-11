/** Opções de uma folha de sprites. */
export interface SpriteOptions {
    /** Largura de um quadro, em pixels. O padrão é a imagem inteira. */
    frameWidth?: number;
    /** Altura de um quadro, em pixels. O padrão é a imagem inteira. */
    frameHeight?: number;
    /** Deslocamento do desenho em relação à posição da entidade. O padrão centraliza. */
    originX?: number;
    /** Deslocamento vertical do desenho. O padrão centraliza. */
    originY?: number;
}
/**
 * Uma folha de sprites. Começa a carregar sozinha; enquanto a imagem não chega,
 * a entidade continua sendo desenhada com a cor dela, sem travar o jogo.
 *
 * Não dê um clone() a esta classe. Em defineEntity, campo com clone() é copiado
 * por entidade, e isso faria cada entidade baixar a própria imagem.
 */
export declare class Sprite {
    /** Caminho da imagem, como o navegador a enxerga. */
    readonly url: string;
    /** A imagem carregada, ou null enquanto não chegou. */
    image: HTMLImageElement | null;
    /** Vira verdadeiro quando a imagem terminou de carregar. */
    ready: boolean;
    /** Largura de um quadro, em pixels. */
    frameWidth: number;
    /** Altura de um quadro, em pixels. */
    frameHeight: number;
    /** Deslocamento horizontal do desenho em relação à posição da entidade. */
    originX: number;
    /** Deslocamento vertical do desenho em relação à posição da entidade. */
    originY: number;
    private options;
    constructor(url: string, options?: SpriteOptions);
    /** Quantos quadros cabem numa linha da folha. */
    get columns(): number;
    private load;
}
