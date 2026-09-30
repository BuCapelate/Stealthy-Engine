import { overlaps } from './Collision'
import { Save } from './Save'
import { Sound } from './Sound'
import { TileMap } from './TileMap'
import { DEFAULT_TILE_SIZE } from './settings'

import type { Entity, EntityClass, EntityScene } from './Entity'
import type { InputState } from './types'

/** Entrada inerte, usada quando a cena roda sem teclado, como em teste. */
const NO_INPUT: InputState = {
  isHeld: () => false,
  wasPressed: () => false,
  wasReleased: () => false,
  axis: () => 0,
}

/**
 * Tudo que existe no jogo agora: as entidades, mais o teclado e o som que elas
 * usam. O mapa de tiles é uma entidade como outra qualquer.
 */
export class Scene implements EntityScene {
  /** As entidades desta cena, na ordem em que são desenhadas. */
  readonly entities: Entity[] = []

  /** A entrada do jogo. A cena repassa às entidades. */
  input: InputState

  /** Os sons do jogo, o mesmo objeto que `game.sound`. Numa cena solta, cale com `stopAll`. */
  readonly sound: Sound

  /** O progresso do jogo, o mesmo objeto que `game.save`. Numa cena solta, vive só na memória. */
  readonly save: Save

  /** Tamanho do tile, herdado do primeiro TileMap adicionado. */
  tileSize = DEFAULT_TILE_SIZE

  private map: TileMap | null = null
  private stepping = false
  private silent = new Set<Entity>()
  private dying: Entity[] = []

  constructor(input: InputState = NO_INPUT, sound: Sound = new Sound(), save: Save = new Save()) {
    this.input = input
    this.sound = sound
    this.save = save
  }

  /** O mapa de tiles da cena, se houver um. */
  get tileMap(): TileMap | null {
    return this.map
  }

  /** Coloca uma entidade na cena e devolve a própria, para encadear. */
  add<T extends Entity>(entity: T): T {
    entity.scene = this
    this.entities.push(entity)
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

  /** Um passo do jogo: atualiza, checa contatos, tira quem saiu. */
  update(step: number): void {
    this.stepping = true

    // finally, e não uma linha no fim: quem captura o erro do passo é o Game, e a marca
    // presa em true faria todo remove() de fora do passo só enfileirar, deixando a
    // entidade na lista e marcando como morta quem só ia sair.
    try {
      const count = this.entities.length
      for (let i = 0; i < count; i++) {
        const entity = this.entities[i]
        if (!entity.alive) continue
        if (entity.animation !== null) entity.animation.update(step)
        entity.update(step)
      }

      this.checkCollisions()
      this.sweep()
    } finally {
      this.stepping = false
    }
  }

  private checkCollisions(): void {
    const list = this.entities

    for (let i = 0; i < list.length; i++) {
      const a = list[i]
      if (!a.alive || !a.collidable) continue

      for (let j = i + 1; j < list.length; j++) {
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
    if (this.map === entity) this.map = null
    this.silent.delete(entity)
  }
}
