import type { Camera } from './Camera';
import type { Scene } from './Scene';
/** Opções de desenho. */
export interface RendererOptions {
    width?: number;
    height?: number;
    background?: string;
}
/** Só lê a cena e a pinta. Nunca muda nada. */
export declare class Renderer {
    /** Largura interna, em pixels de mundo. */
    readonly width: number;
    /** Altura interna, em pixels de mundo. */
    readonly height: number;
    /** Cor de fundo pintada antes de tudo. Vazio deixa o canvas transparente. */
    background: string;
    /** Liga o contorno das caixas de colisão. */
    showDebug: boolean;
    private ctx;
    private scratch;
    constructor(ctx: CanvasRenderingContext2D, options?: RendererOptions);
    /**
     * Pinta a cena inteira, na ordem em que as entidades foram adicionadas.
     * Sem câmera, desenha em coordenadas de tela, como se ela estivesse na origem.
     */
    draw(scene: Scene, camera?: Camera | null): void;
    /** Desenha só os tiles que cabem na tela: mapa grande não custa mais que mapa pequeno. */
    private drawTiles;
    private drawEntity;
    private drawDebug;
}
