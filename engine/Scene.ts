import { overlaps } from './Collision'
import { HudLayer } from './Hud'
import { Save } from './Save'
import { Sound } from './Sound'
import { TileMap } from './TileMap'
import { DEFAULT_TILE_SIZE } from './settings'

import type { Entity, EntityClass, EntityGame, EntityScene } from './Entity'
import type { InputState } from './types'

/** Entrada inerte, usada quando a cena roda sem teclado, como em teste. */
const NO_INPUT: InputState = {
  isHeld: () => false,
  wasPressed: () => false,
  wasReleased: () => false,
  axis: () => 0,
  pointer: { x: 0, y: 0, screenX: 0, screenY: 0, wheel: 0, onScreen: false },
}

/** Jogo inerte, usado quando a cena roda solta, sem Game, como em teste. */
const NO_GAME: EntityGame = {
  isPaused: false,
  goToScene: () => {},
  restartScene: () => {},
  pause: () => {},
  resume: () => {},
  quit: () => {},
  hud: new HudLayer(),
  // Um objeto só para toda cena solta: guardar a escrita deixaria uma cena mexer no cursor das outras.
  get cursorVisible() {
    return true
  },
  set cursorVisible(visible: boolean) {
    void visible
  },
}

/**
 * Tudo que existe no jogo agora: as entidades, mais o teclado e o som que elas
 * usam. O mapa de tiles é uma entidade como outra qualquer.
 */
export class Scene implements EntityScene {
  /** As entidades desta cena, na ordem em que recebem update. */
  readonly entities: Entity[] = []

  /**
   * As mesmas entidades na ordem de desenho: camada menor primeiro, empate pela ordem
   * de entrada. É lista separada de propósito — ordenar `entities` mudaria a ordem do
   * update e o jogo deixaria de repetir igual. Quem desenha só lê.
   */
  readonly drawOrder: Entity[] = []

  /** A entrada do jogo. A cena repassa às entidades. */
  input: InputState

  /** Os sons do jogo, o mesmo objeto que `game.sound`. Numa cena solta, cale com `stopAll`. */
  readonly sound: Sound

  /** O progresso do jogo, o mesmo objeto que `game.save`. Numa cena solta, vive só na memória. */
  readonly save: Save

  /** O jogo que contém esta cena. Numa cena solta é um jogo inerte, que não faz nada. */
  readonly game: EntityGame

  /** Tamanho do tile, herdado do primeiro TileMap adicionado. */
  tileSize = DEFAULT_TILE_SIZE

  /** A cena está pausada? Quem muda é game.pause() e game.resume(), e vale a partir do próximo passo. */
  paused = false

  private map: TileMap | null = null
  private stepping = false
  private silent = new Set<Entity>()
  private dying: Entity[] = []

  /** Número de entrada de cada item de `drawOrder`, na mesma posição: é o que desempata a camada. */
  private readonly drawSequence: number[] = []
  private nextSequence = 0

  constructor(
    input: InputState = NO_INPUT,
    sound: Sound = new Sound(),
    save: Save = new Save(),
    game: EntityGame = NO_GAME,
  ) {
    this.input = input
    this.sound = sound
    this.save = save
    this.game = game
  }

  /** O mapa de tiles da cena, se houver um. */
  get tileMap(): TileMap | null {
    return this.map
  }

  /** Coloca uma entidade na cena e devolve a própria, para encadear. */
  add<T extends Entity>(entity: T): T {
    entity.scene = this
    this.entities.push(entity)
    this.insertIntoDrawOrder(entity)
    if (entity instanceof TileMap && this.map === null) {
      this.map = entity
      this.tileSize = entity.tileSize
    }
    return entity
  }

  /**
   * Tira uma entidade da cena sem chamar onDestroy. Durante um passo a saída é
   * adiada para o fim dele, porque mexer na lista no meio do laço pula entidade.
   */
  remove(entity: Entity): void {
    if (this.stepping) {
      // Já morta por destroy() continua com direito ao onDestroy dela.
      if (entity.alive) {
        entity.alive = false
        this.silent.add(entity)
      }
      return
    }
    this.detach(entity)
  }

  /** Todas as entidades vivas de um tipo. */
  find<T extends Entity>(type: EntityClass<T>): T[] {
    const found: T[] = []
    for (const entity of this.entities) {
      if (entity.alive && entity instanceof type) found.push(entity as T)
    }
    return found
  }

  /** A primeira entidade viva daquele tipo, ou null. */
  first<T extends Entity>(type: EntityClass<T>): T | null {
    for (const entity of this.entities) {
      if (entity.alive && entity instanceof type) return entity as T
    }
    return null
  }

  /** Todas as entidades que encostam nesta, exceto ela mesma. */
  overlapping(entity: Entity): Entity[] {
    const found: Entity[] = []
    for (const other of this.entities) {
      if (other === entity || !other.alive || !other.collidable) continue
      if (overlaps(entity, other)) found.push(other)
    }
    return found
  }

  /**
   * Arrow function de propósito: é entregue à colisão como callback.
   * Sem mapa, nada é parede.
   */
  isSolid = (tileX: number, tileY: number): boolean => {
    return this.map === null ? false : this.map.isSolid(tileX, tileY)
  }

  /** Um passo do jogo: monta quem entrou, atualiza, checa contatos, tira quem saiu. */
  update(step: number): void {
    this.stepping = true
    // Lido uma vez: pausar no meio do passo não pode mudar quem anda neste passo.
    const frozen = this.paused

    // finally, e não uma linha no fim: quem captura o erro do passo é o Game, e a marca
    // presa em true faria todo remove() de fora do passo só enfileirar, deixando a
    // entidade na lista e marcando como morta quem só ia sair.
    try {
      const count = this.entities.length
      for (let i = 0; i < count; i++) {
        const entity = this.entities[i]
        if (!entity.alive || (frozen && !entity.runsWhilePaused)) continue
        const contact = entity.contact
        contact.top = false
        contact.bottom = false
        contact.left = false
        contact.right = false
        if (!entity.hasStarted) this.start(entity)
        // onStart pode matar a própria entidade, e aí ela não recebe update neste passo.
        if (!entity.alive) continue
        if (entity.animation !== null) entity.animation.update(step)
        entity.update(step)
      }

      // Quem nasceu dentro dos updates deste passo monta antes dos contatos, para onStart
      // nunca chegar depois de um onCollide. O update dela é que fica para o passo seguinte.
      this.startAddedAfter(count, frozen)

      if (!frozen) this.checkCollisions()
      this.sweep()
      this.sortDrawOrder()
    } finally {
      this.stepping = false
    }
  }

  /**
   * Desmonta a cena: avisa cada entidade com onDestroy e esvazia as listas. Chame
   * entre passos — o laço do passo ainda está lendo a lista. Som e câmera não são
   * daqui: a cena não é dona deles.
   */
  dispose(): void {
    if (this.stepping) {
      throw new Error(
        'A cena não pode ser desmontada durante um passo. Troque de cena fora do update.',
      )
    }

    const list = this.entities

    // Lê o comprimento a cada volta: onDestroy pode acrescentar entidade, e ela também sai.
    for (let i = 0; i < list.length; i++) {
      const entity = list[i]
      entity.alive = false
      if (this.silent.delete(entity)) continue
      entity.onDestroy()
    }

    list.length = 0
    this.drawOrder.length = 0
    this.drawSequence.length = 0
    this.nextSequence = 0
    this.dying.length = 0
    this.silent.clear()
    this.map = null
  }

  private start(entity: Entity): void {
    // Marca antes de chamar: onStart que mexe na cena não pode disparar onStart de novo.
    entity.hasStarted = true
    entity.onStart()
  }

  private startAddedAfter(count: number, frozen: boolean): void {
    const list = this.entities

    for (let i = count; i < list.length; i++) {
      const entity = list[i]
      if (entity.alive && !entity.hasStarted && !(frozen && !entity.runsWhilePaused)) {
        this.start(entity)
      }
    }
  }

  private checkCollisions(): void {
    const list = this.entities
    // O limite congela aqui, e não é só velocidade: quem nasce dentro de um onCollide entra
    // no fim da lista e receberia onCollide antes do onStart dela, que é o gancho onde ela
    // prepara os campos que o onCollide lê. Essa entra inteira no passo seguinte.
    // A lista nunca encolhe durante o passo: remove() só marca, e a varredura é depois.
    const count = list.length

    for (let i = 0; i < count; i++) {
      const a = list[i]
      if (!a.alive || !a.collidable) continue

      for (let j = i + 1; j < count; j++) {
        // A morre no meio do laço: as batidas restantes já não são com ela.
        if (!a.alive) break

        const b = list[j]
        if (!b.alive || !b.collidable) continue

        if (overlaps(a, b)) {
          a.onCollide(b)
          if (a.alive && b.alive) b.onCollide(a)
        }
      }
    }
  }

  /**
   * Tira da lista quem morreu ou foi removido, e só então chama onDestroy.
   * Repete enquanto houver morte, porque onDestroy pode matar outra entidade,
   * inclusive uma que a varredura já tinha passado.
   */
  private sweep(): void {
    const dying = this.dying

    for (;;) {
      const list = this.entities
      dying.length = 0

      let write = 0
      for (let read = 0; read < list.length; read++) {
        const entity = list[read]
        if (entity.alive) list[write++] = entity
        else dying.push(entity)
      }

      if (dying.length === 0) break
      list.length = write

      // Antes do onDestroy, que pode acrescentar entidade: as duas listas perdem os
      // mesmos mortos, e a nova entra ordenada pelo add.
      this.compactDrawOrder()

      for (let i = 0; i < dying.length; i++) {
        const entity = dying[i]
        if (this.map === entity) this.map = null
        if (this.silent.delete(entity)) continue
        entity.onDestroy()
      }
    }

    // O que sobrou aqui já saiu da cena por outro caminho, e só seguraria memória.
    this.silent.clear()
    dying.length = 0
  }

  private detach(entity: Entity): void {
    const index = this.entities.indexOf(entity)
    if (index >= 0) this.entities.splice(index, 1)

    const drawIndex = this.drawOrder.indexOf(entity)
    if (drawIndex >= 0) {
      this.drawOrder.splice(drawIndex, 1)
      this.drawSequence.splice(drawIndex, 1)
    }

    if (this.map === entity) this.map = null
    this.silent.delete(entity)
  }

  /**
   * Entra já na posição certa, varrendo do fim: com todo mundo na mesma camada é um
   * push, e o `>` estrito mantém o empate na ordem de entrada. Não aloca, porque add
   * acontece dentro do passo.
   */
  private insertIntoDrawOrder(entity: Entity): void {
    const order = this.drawOrder
    const sequence = this.drawSequence
    const layer = entity.layer

    let i = order.length
    while (i > 0 && order[i - 1].layer > layer) {
      order[i] = order[i - 1]
      sequence[i] = sequence[i - 1]
      i--
    }
    order[i] = entity
    sequence[i] = this.nextSequence++
  }

  /** Tira do índice de desenho quem morreu, do mesmo jeito que a varredura faz na lista. */
  private compactDrawOrder(): void {
    const order = this.drawOrder
    const sequence = this.drawSequence

    let write = 0
    for (let read = 0; read < order.length; read++) {
      const entity = order[read]
      if (entity.alive) {
        order[write] = entity
        sequence[write] = sequence[read]
        write++
      }
    }
    order.length = write
    sequence.length = write
  }

  /**
   * Insertion sort em lista quase ordenada: sem alocar, e só percorre quando já está em
   * ordem. É o que faz a camada mudada em tempo de jogo valer no desenho. Empata pelo
   * número de entrada, e não pela posição atual: quem sobe de camada e volta tem de
   * reaparecer onde estava, e não depois de quem ficou.
   */
  private sortDrawOrder(): void {
    const order = this.drawOrder
    const sequence = this.drawSequence

    for (let i = 1; i < order.length; i++) {
      const entity = order[i]
      const entered = sequence[i]
      const layer = entity.layer

      let j = i - 1
      while (j >= 0 && (order[j].layer > layer || (order[j].layer === layer && sequence[j] > entered))) {
        order[j + 1] = order[j]
        sequence[j + 1] = sequence[j]
        j--
      }
      order[j + 1] = entity
      sequence[j + 1] = entered
    }
  }
}
