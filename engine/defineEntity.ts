import { Entity } from './Entity'

import type { Shape } from './types'

/** Campos e ganchos que defineEntity reconhece, além dos livres que você acrescentar. */
export interface EntityConfig {
  hitbox?: Shape
  color?: string
  visible?: boolean
  collidable?: boolean
  runsWhilePaused?: boolean
  /** Camada de desenho: a maior fica por cima. */
  layer?: number
  /** Roda uma vez, antes do primeiro update, com a cena já povoada. */
  onStart?(): void
  update?(step: number): void
  onCollide?(other: Entity): void
  onDestroy?(): void
}

// Gancho novo entra aqui e em EntityConfig: só numa das duas listas ele viraria campo
// de instância, uma cópia da função por entidade, e o tipo do config deixaria de guiar.
const HOOKS = ['onStart', 'update', 'onCollide', 'onDestroy'] as const

/** Algo que sabe se copiar, como a Animation, para cada entidade ter o seu. */
interface Cloneable {
  clone(): unknown
}

function isCloneable(value: unknown): value is Cloneable {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as Cloneable).clone === 'function'
  )
}

/**
 * Array, objeto literal e qualquer coisa com clone() viram cópia por instância.
 * O resto é compartilhado de propósito: um Sprite compartilhado carrega a imagem
 * uma vez só, e é isso que se quer.
 */
function copyField(value: unknown): unknown {
  if (Array.isArray(value)) return [...value]
  if (isCloneable(value)) return value.clone()

  const isPlainObject =
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype

  return isPlainObject ? { ...(value as Record<string, unknown>) } : value
}

/**
 * Declara uma entidade sem escrever uma classe. Devolve uma classe de verdade,
 * então new e instanceof funcionam igual à forma que estende Entity.
 */
export function defineEntity<C extends object>(
  config: C & EntityConfig & ThisType<Entity & C>,
): new (x?: number, y?: number) => Entity & C {
  const source = config as Record<string, unknown>
  const fields: Record<string, unknown> = {}

  for (const key of Object.keys(source)) {
    if (!(HOOKS as readonly string[]).includes(key)) fields[key] = source[key]
  }

  const fieldNames = Object.keys(fields)

  class Defined extends Entity {
    constructor(x = 0, y = 0) {
      super(x, y)
      const self = this as unknown as Record<string, unknown>
      for (const key of fieldNames) self[key] = copyField(fields[key])
    }
  }

  const prototype = Defined.prototype as unknown as Record<string, unknown>
  for (const hook of HOOKS) {
    const fn = source[hook]
    if (typeof fn === 'function') prototype[hook] = fn
  }

  return Defined as unknown as new (x?: number, y?: number) => Entity & C
}
