import { containsPoint, moveAndCollide, overlaps } from './Collision'
import { box } from './shapes'
import { DEFAULT_ENTITY_COLOR, DEFAULT_HITBOX_SIZE, DEFAULT_LAYER } from './settings'

import type { Animation } from './Animation'
import type { Hud } from './Hud'
import type { Save } from './Save'
import type { Sound } from './Sound'
import type { Sprite } from './Sprite'
import type { Collidable, Contact, InputState, Shape } from './types'

/** Construtor de entidade, usado para buscar por tipo na cena. */
export type EntityClass<T extends Entity = Entity> = abstract new (...args: never[]) => T

/**
 * O que a entidade enxerga do jogo: trocar de cena, pausar e terminar. É um contrato
 * e não a classe Game, para a entidade não depender de quem manda no tempo.
 */
export interface EntityGame {
  /** O jogo está pausado? Pausado, só quem tem runsWhilePaused recebe update. */
  readonly isPaused: boolean
  /** Troca para a cena com este nome, ao fim do passo. */
  goToScene(name: string): void
  /** Recomeça a cena atual do zero, ao fim do passo. */
  restartScene(): void
  /** Pausa a partir do próximo passo. Só as entidades com runsWhilePaused continuam rodando: é nelas que fica a tecla que despausa. */
  pause(): void
  /** Despausa a partir do próximo passo. */
  resume(): void
  /** Encerra o jogo e devolve o controle a quem o hospeda. */
  quit(): void
  /** Textos, botões e imagens por cima do jogo, que somem na troca de cena. Crie no onStart. */
  readonly hud: Hud
  /** Falso esconde a seta do mouse sobre o jogo. Continua valendo na troca de cena. */
  cursorVisible: boolean
}

/**
 * O que a entidade enxerga da cena. Existe para a entidade depender de um contrato
 * e não da classe Scene, mantendo as setas de import apontando para dentro.
 */
export interface EntityScene {
  /** Tamanho do tile em pixels, usado pela colisão com o mapa. */
  readonly tileSize: number
  /** A entrada do jogo neste momento. */
  readonly input: InputState
  /** Os sons do jogo. */
  readonly sound: Sound
  /** O progresso do jogo, que sobrevive a fechar e abrir de novo. */
  readonly save: Save
  /** O jogo que contém esta cena: trocar de cena, pausar e terminar. */
  readonly game: EntityGame
  /** Coloca uma entidade na cena. */
  add<T extends Entity>(entity: T): T
  /** Tira uma entidade da cena sem disparar onDestroy. */
  remove(entity: Entity): void
  /** Todas as entidades vivas de um tipo. */
  find<T extends Entity>(type: EntityClass<T>): T[]
  /** Todas as entidades que encostam nesta, exceto ela mesma. */
  overlapping(entity: Entity): Entity[]
  /** Responde se um tile do mapa bloqueia movimento. */
  isSolid(tileX: number, tileY: number): boolean
}

/**
 * Qualquer coisa que existe na cena. Estenda para dar comportamento próprio,
 * sobrescrevendo onStart, update, onCollide e onDestroy.
 */
export class Entity implements Collidable {
  /** Posição horizontal em pixels de mundo. */
  x: number

  /** Posição vertical em pixels de mundo. */
  y: number

  /** Forma de colisão. Use box() ou circle(). */
  hitbox: Shape = box(DEFAULT_HITBOX_SIZE, DEFAULT_HITBOX_SIZE)

  /** Cor de preenchimento enquanto a entidade não tiver sprite. */
  color: string = DEFAULT_ENTITY_COLOR

  /** Folha de sprites desta entidade. Sem ela, a entidade é desenhada com a cor. */
  sprite: Sprite | null = null

  /** Animação que escolhe o quadro do sprite. A cena avança o tempo dela sozinha. */
  animation: Animation | null = null

  /** Entidade invisível some do desenho, mas continua colidindo e recebendo update. */
  visible = true

  /** Entidades sem colisão são desenhadas, mas ignoradas na checagem de contato. */
  collidable = true

  /** Entidade que roda pausada continua recebendo update com o jogo pausado: é onde fica o menu de pausa. */
  runsWhilePaused = false

  /** Camada de desenho: camada maior aparece por cima. Mudar reordena no próximo passo, mesmo com o jogo pausado. */
  layer: number = DEFAULT_LAYER

  /** Vira falso em destroy(); a cena remove entre passos, nunca durante o laço. */
  alive = true

  /** Já começou? É verdadeiro depois que onStart rodou. Só leia; não zere. */
  hasStarted = false

  /** Os lados em que move() bateu no mapa neste passo. A cena zera antes do onStart e do update. */
  readonly contact: Contact

  /** A cena que contém esta entidade. Só existe depois de scene.add(). */
  scene!: EntityScene

  constructor(x = 0, y = 0) {
    this.x = x
    this.y = y
    this.contact = { top: false, bottom: false, left: false, right: false }
  }

  /** A entrada do jogo, atalho para scene.input. */
  get input(): InputState {
    return this.scene.input
  }

  /** O jogo desta entidade: use para trocar de cena, pausar ou terminar. */
  get game(): EntityGame {
    return this.scene.game
  }

  /** Chamado uma vez, antes do primeiro update desta entidade, já com a cena montada. */
  onStart(): void {}

  /** Chamado uma vez por passo fixo. O step vem em segundos. */
  update(step: number): void {
    void step
  }

  /** Chamado quando esta entidade encosta em outra, uma vez por passo e por par. */
  onCollide(other: Entity): void {
    void other
  }

  /** Chamado quando a entidade é removida por destroy(). */
  onDestroy(): void {}

  /** Move respeitando as paredes do mapa, resolvendo um eixo por vez. */
  move(moveX: number, moveY: number): void {
    moveAndCollide(this, moveX, moveY, this.scene.isSolid, this.scene.tileSize, this.contact)
  }

  /** Esta entidade encosta naquela? */
  overlaps(other: Collidable): boolean {
    return overlaps(this, other)
  }

  /** O ponteiro do mouse está sobre a forma de colisão desta entidade? Falso com o ponteiro fora do jogo. */
  isUnderPointer(): boolean {
    const pointer = this.input.pointer
    return pointer.onScreen && containsPoint(this, pointer.x, pointer.y)
  }

  /** Marca para remoção. A cena tira da lista entre passos e chama onDestroy. */
  destroy(): void {
    this.alive = false
  }
}
