import type { Entity } from './Entity';
/** Um dos nove lugares da tela de onde um elemento da HUD parte: os quatro cantos, as quatro bordas e o centro. */
export type HudCorner = 'top-left' | 'top' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right';
/** Onde um elemento da HUD fica: um canto da tela e o deslocamento a partir dele, em pixels de mundo. */
export interface HudPlace {
    /** De que lugar da tela o elemento parte. */
    corner?: HudCorner;
    /** Deslocamento horizontal a partir do canto, em pixels de mundo. */
    x?: number;
    /** Deslocamento vertical a partir do canto, em pixels de mundo. */
    y?: number;
}
/** O punho de um elemento da HUD. Repetir o mesmo valor não custa nada: pode chamar a cada passo. */
export interface HudElement {
    /** Troca o texto do elemento. */
    text(value: string | number): void;
    /** Mostra ou esconde o elemento. Botão escondido não recebe clique. */
    visible(value: boolean): void;
    /** Liga o botão, que volta a receber clique. */
    enable(): void;
    /** Desliga o botão: ele continua na tela, mas o clique não chega ao onClick. */
    disable(): void;
    /** Tira o elemento da tela de vez. */
    remove(): void;
}
/** Textos, botões, painéis e imagens por cima do jogo. Pertencem à cena e somem na troca: crie no onStart. */
export interface Hud {
    /** Um texto na tela, como o placar. */
    label(options: HudPlace & {
        text: string | number;
    }): HudElement;
    /** Um botão. O onClick roda no começo do passo seguinte ao clique, mesmo pausado; com game.loop.pause(), espera o laço voltar. */
    button(options: HudPlace & {
        text: string;
        onClick: () => void;
    }): HudElement;
    /** Um retângulo de fundo, do tamanho dado em pixels de mundo. */
    panel(options: HudPlace & {
        width: number;
        height: number;
    }): HudElement;
    /** Uma imagem dos assets do jogo, pelo nome do arquivo, como 'moeda.png'. */
    image(options: HudPlace & {
        asset: string;
    }): HudElement;
    /** Um texto que acompanha a entidade pela tela, e some quando ela é destruída. */
    anchor(entity: Entity, options: {
        text: string | number;
        offsetX?: number;
        offsetY?: number;
    }): HudElement;
    /** Tira da tela tudo que a HUD mostra. */
    clear(): void;
}
/** Os tipos de elemento que quem desenha a HUD sabe criar. */
export type HudKind = 'label' | 'button' | 'panel' | 'image' | 'anchor';
/** Quem desenha a HUD de verdade, como a camada de HTML do editor. A engine fala só com ele, nunca com a tela. */
export interface HudHost {
    /** Cria o elemento. O onPress é o clique do botão: ele só enfileira, e o onClick do script roda no passo. */
    create(kind: HudKind, props: {
        text?: string;
        corner?: HudCorner;
        x?: number;
        y?: number;
        width?: number;
        height?: number;
        src?: string;
    }, onPress: () => void): HudHostNode;
    /** Troca o texto do elemento. */
    setText(node: HudHostNode, text: string): void;
    /** Mostra ou esconde o elemento. */
    setVisible(node: HudHostNode, visible: boolean): void;
    /** Liga ou desliga o botão. */
    setEnabled(node: HudHostNode, enabled: boolean): void;
    /** Põe a âncora neste ponto, em pixels de mundo já descontada a câmera. */
    moveTo(node: HudHostNode, x: number, y: number): void;
    /** Tira o elemento da tela. */
    remove(node: HudHostNode): void;
}
/** O elemento como quem desenha a HUD o guarda. A engine só o devolve a ele, sem olhar dentro. */
export type HudHostNode = unknown;
/** Um elemento vivo da HUD: lembra o último valor de cada coisa para só chamar quem desenha quando ela muda. */
export declare class HudItem implements HudElement {
    private readonly layer;
    readonly host: HudHost;
    readonly onClick: (() => void) | null;
    node: HudHostNode;
    entity: Entity | null;
    offsetX: number;
    offsetY: number;
    lastX: number;
    lastY: number;
    isVisible: boolean;
    isEnabled: boolean;
    isRemoved: boolean;
    private lastValue;
    private lastText;
    constructor(layer: HudLayer, host: HudHost, onClick: (() => void) | null, text: string | number | undefined);
    text(value: string | number): void;
    visible(value: boolean): void;
    enable(): void;
    disable(): void;
    remove(): void;
    press: () => void;
    private setEnabled;
}
/** A HUD de um jogo, sobre quem a desenha. Sem ninguém para desenhar, cada verbo devolve um punho que não faz nada. */
export declare class HudLayer implements Hud {
    private readonly assetUrl?;
    private host;
    private readonly items;
    private readonly anchors;
    private readonly pressed;
    private pressedCount;
    private readIndex;
    constructor(assetUrl?: ((name: string) => string) | undefined);
    /** Troca quem desenha. O que estava na tela do anterior sai dela. */
    setHost(host: HudHost | null): void;
    label(options: HudPlace & {
        text: string | number;
    }): HudElement;
    button(options: HudPlace & {
        text: string;
        onClick: () => void;
    }): HudElement;
    panel(options: HudPlace & {
        width: number;
        height: number;
    }): HudElement;
    image(options: HudPlace & {
        asset: string;
    }): HudElement;
    anchor(entity: Entity, options: {
        text: string | number;
        offsetX?: number;
        offsetY?: number;
    }): HudElement;
    clear(): void;
    /** O onClick do próximo clique enfileirado, ou null quando a fila acabou. */
    takeClick(): (() => void) | null;
    /** Há um botão que o jogador consegue clicar agora? */
    hasClickableButton(): boolean;
    /** Leva cada âncora até a entidade dela, vista pela câmera. Entidade destruída leva a âncora junto. */
    followAnchors(cameraX: number, cameraY: number): void;
    /** Põe o clique na fila do passo. */
    enqueue(item: HudItem): void;
    /** Esquece um elemento que saiu da tela. */
    forget(item: HudItem): void;
    private create;
    private discardClicks;
}
