/** Um retângulo em coordenadas de mundo. */
export interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}
/** Caixa de colisão retangular, medida a partir da posição da entidade. */
export interface BoxShape {
    kind: 'box';
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
}
/** Caixa de colisão circular, com o centro medido a partir da posição da entidade. */
export interface CircleShape {
    kind: 'circle';
    offsetX: number;
    offsetY: number;
    radius: number;
}
/** Forma de colisão de uma entidade: retângulo ou círculo. */
export type Shape = BoxShape | CircleShape;
/** Responde "este tile é parede?", para a colisão não precisar conhecer o mapa. */
export type IsSolidFn = (tileX: number, tileY: number) => boolean;
/** Qualquer coisa que a câmera consegue seguir: basta ter posição. */
export interface CameraTarget {
    readonly x: number;
    readonly y: number;
}
/** Qualquer coisa com posição e forma, que é tudo que a colisão exige. */
export interface Collidable {
    x: number;
    y: number;
    hitbox: Shape;
}
/** Os lados em que o movimento contra o mapa foi barrado neste passo. Encostar parado não liga nada. */
export interface Contact {
    top: boolean;
    bottom: boolean;
    left: boolean;
    right: boolean;
}
/** Onde está o ponteiro do mouse e o que a roda fez neste passo. */
export interface PointerState {
    /** Posição horizontal no mundo: a da tela mais a câmera. */
    readonly x: number;
    /** Posição vertical no mundo: a da tela mais a câmera. */
    readonly y: number;
    /** Posição horizontal na tela, em pixels de mundo, sem a câmera. */
    readonly screenX: number;
    /** Posição vertical na tela, em pixels de mundo, sem a câmera. */
    readonly screenY: number;
    /** A roda neste passo: -1 para cima, 1 para baixo, 0 parada. */
    readonly wheel: -1 | 0 | 1;
    /** O ponteiro está sobre o jogo? Fica falso ao sair do canvas ou passar por cima de um botão da HUD. */
    readonly onScreen: boolean;
}
/** O que a entidade pode perguntar à entrada, sem conhecer a classe Input. */
export interface InputState {
    /** Continua pressionado neste instante. */
    isHeld(action: string): boolean;
    /** Foi pressionado neste passo, e só neste. */
    wasPressed(action: string): boolean;
    /** Foi solto neste passo, e só neste. */
    wasReleased(action: string): boolean;
    /** Vale -1, 0 ou 1, a partir de duas ações opostas. */
    axis(negative: string, positive: string): number;
    /** O ponteiro do mouse: posição no mundo e na tela, a roda e se está sobre o jogo. */
    readonly pointer: PointerState;
}
