import { Entity } from './Entity'

import type { Shape } from './types'

/** Campos e ganchos que defineEntity reconhece, além dos livres que você acrescentar. */
export interface EntityConfig {
  hitbox?: Shape
  color?: string
  collidable?: boolean
  update?(step: number): void
  onCollide?(other: Entity): void
  onDestroy?(): void
}

const HOOKS = ['update', 'onCollide', 'onDestroy'] as const

/** Objeto ou array literal é copiado por instância; o resto é compartilhado. */
function copyField(value: unknown): unknown {
  if (Array.isArray(value)) return [...value]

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
