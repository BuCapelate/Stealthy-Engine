/** O jogo sempre avança em passos deste tamanho, não importa o que o monitor faça. */
export declare const FIXED_STEP: number;
/** Maior quadro que o laço simula, para voltar de um alt-tab não teletransportar ninguém. */
export declare const MAX_FRAME_TIME = 0.25;
/** Tamanho padrão do tile, em pixels, quando o mapa não diz outro. */
export declare const DEFAULT_TILE_SIZE = 16;
/** Resolução interna padrão, desenhada no canvas e ampliada por CSS. */
export declare const DEFAULT_WIDTH = 320;
/** Altura interna padrão, em pixels de mundo. */
export declare const DEFAULT_HEIGHT = 240;
/** Lado da caixa de colisão de uma entidade que não escolheu a sua. */
export declare const DEFAULT_HITBOX_SIZE = 16;
/** Cor de uma entidade sem sprite nem cor própria. */
export declare const DEFAULT_ENTITY_COLOR = "#7ee787";
/** Cor pintada atrás de tudo antes de desenhar a cena. */
export declare const DEFAULT_BACKGROUND = "#0a0a0a";
/** Cor do primeiro valor de tile, quando o mapa não traz paleta. */
export declare const DEFAULT_TILE_COLOR = "#2b2f3a";
/** Cor do contorno das caixas de colisão no modo de depuração. */
export declare const DEBUG_COLOR = "#ff5f56";
/** Camada de desenho de uma entidade que não escolheu a sua; camada maior desenha por cima. */
export declare const DEFAULT_LAYER = 0;
/** Semente do aleatório quando o jogo não escolhe uma, para a mesma partida sair igual. */
export declare const DEFAULT_SEED = 1;
/**
 * Velocidade de quique, em px/s, abaixo da qual a entidade para de quicar. É 30 porque fica acima
 * do que a gravidade soma num passo, para gravidade abaixo de 1800 px/s² a 60 passos por segundo:
 * sem o corte, quem quica tremeria parado no chão.
 */
export declare const BOUNCE_STOP_SPEED = 30;
