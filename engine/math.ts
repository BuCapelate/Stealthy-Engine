/** Anda `delta` de `current` na direção de `target`, sem passar dele. */
export function approach(current: number, target: number, delta: number): number {
  if (delta < 0) {
    throw new Error('approach: o delta não pode ser negativo; passe a distância a andar como número positivo.')
  }
  if (current < target) return Math.min(current + delta, target)
  return Math.max(current - delta, target)
}

/** Prende `value` entre `min` e `max`. */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    throw new Error('clamp: o mínimo é maior que o máximo; troque a ordem dos limites.')
  }
  return Math.min(Math.max(value, min), max)
}

/** Interpola de `from` a `to` por `t`, sem prender `t` entre 0 e 1. */
export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t
}
