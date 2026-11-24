import { describe, expect, test } from 'vitest'

import {
  boxCircleOverlap,
  bounds,
  circlesOverlap,
  containsPoint,
  moveAndCollide,
  overlaps,
} from './Collision'
import { box, circle } from './shapes'

const TILE = 16

/** Só a coluna 2 é parede, para dar no que esbarrar. */
const wallAtColumnTwo = (tileX: number) => tileX === 2

const walker = () => ({ x: 24, y: 24, hitbox: box(10, 6, -5, -3) })

describe('moveAndCollide', () => {
  test('para antes da parede', () => {
    const entity = walker()
    moveAndCollide(entity, 100, 0, wallAtColumnTwo, TILE)
    const rect = bounds(entity)
    expect(rect.x + rect.width).toBeLessThanOrEqual(2 * TILE)
  })

  test('desliza na diagonal em vez de grudar', () => {
    const entity = walker()
    const yBefore = entity.y
    moveAndCollide(entity, 100, 10, wallAtColumnTwo, TILE)
    expect(entity.y).toBeGreaterThan(yBefore)
  })

  test('anda livre quando não há parede no caminho', () => {
    const entity = walker()
    moveAndCollide(entity, 4, 0, () => false, TILE)
    expect(entity.x).toBe(28)
  })

  test('círculo também é barrado pela parede', () => {
    const entity = { x: 24, y: 24, hitbox: circle(5) }
    moveAndCollide(entity, 100, 0, wallAtColumnTwo, TILE)
    const rect = bounds(entity)
    expect(rect.x + rect.width).toBeLessThanOrEqual(2 * TILE)
  })

  test('salto grande não atravessa uma parede fina', () => {
    const entity = walker()
    moveAndCollide(entity, 500, 0, wallAtColumnTwo, TILE)
    expect(bounds(entity).x + bounds(entity).width).toBeLessThanOrEqual(2 * TILE)
  })

  test('fatiar o movimento não muda o resultado em campo aberto', () => {
    const slow = walker()
    const fast = walker()
    moveAndCollide(slow, 4, 3, () => false, TILE)
    moveAndCollide(fast, 40, 30, () => false, TILE)
    expect(slow.x).toBeCloseTo(28)
    expect(fast.x).toBeCloseTo(64)
    expect(fast.y).toBeCloseTo(54)
  })
})

describe('o contato do moveAndCollide', () => {
  const noContact = () => ({ top: false, bottom: false, left: false, right: false })
  const wallAtColumn = (column: number) => (tileX: number) => tileX === column
  const wallAtRow = (row: number) => (_tileX: number, tileY: number) => tileY === row

  test('barrado à direita liga só right', () => {
    const contact = noContact()
    moveAndCollide(walker(), 4, 0, wallAtColumn(2), TILE, contact)
    expect(contact).toEqual({ top: false, bottom: false, left: false, right: true })
  })

  test('barrado à esquerda liga só left', () => {
    const contact = noContact()
    moveAndCollide(walker(), -4, 0, wallAtColumn(0), TILE, contact)
    expect(contact).toEqual({ top: false, bottom: false, left: true, right: false })
  })

  test('barrado embaixo liga só bottom', () => {
    const contact = noContact()
    moveAndCollide(walker(), 0, 6, wallAtRow(2), TILE, contact)
    expect(contact).toEqual({ top: false, bottom: true, left: false, right: false })
  })

  test('barrado em cima liga só top', () => {
    const contact = noContact()
    moveAndCollide(walker(), 0, -6, wallAtRow(0), TILE, contact)
    expect(contact).toEqual({ top: true, bottom: false, left: false, right: false })
  })

  test('a fatia de um movimento rápido também liga o lado', () => {
    const entity = walker()
    const contact = noContact()
    moveAndCollide(entity, 500, 0, wallAtColumn(2), TILE, contact)
    expect(bounds(entity).x + bounds(entity).width).toBe(2 * TILE)
    expect(contact.right).toBe(true)
  })

  test('encostar parado, ou deslizar rente à parede, não liga nada', () => {
    const entity = { x: 27, y: 24, hitbox: box(10, 6, -5, -3) }
    const contact = noContact()
    moveAndCollide(entity, 0, 0, wallAtColumn(2), TILE, contact)
    moveAndCollide(entity, 0, 4, wallAtColumn(2), TILE, contact)
    expect(bounds(entity).x + bounds(entity).width).toBe(2 * TILE)
    expect(contact).toEqual(noContact())
  })

  test('andar livre não liga nada', () => {
    const contact = noContact()
    moveAndCollide(walker(), 4, 3, () => false, TILE, contact)
    expect(contact).toEqual(noContact())
  })

  test('sem o contato, o movimento chega no mesmo lugar', () => {
    const without = walker()
    const withContact = walker()
    moveAndCollide(without, 100, 10, wallAtColumn(2), TILE)
    moveAndCollide(withContact, 100, 10, wallAtColumn(2), TILE, noContact())
    expect(without.x).toBe(withContact.x)
    expect(without.y).toBe(withContact.y)
  })

  test('o círculo bate pela caixa que o envolve', () => {
    const entity = { x: 24, y: 24, hitbox: circle(5) }
    const contact = noContact()
    moveAndCollide(entity, 100, 0, wallAtColumn(2), TILE, contact)
    expect(entity.x + 5).toBe(2 * TILE)
    expect(contact).toEqual({ top: false, bottom: false, left: false, right: true })
  })
})

describe('overlaps', () => {
  test('retângulos separados não se tocam', () => {
    const a = { x: 0, y: 0, hitbox: box(10, 10, 0, 0) }
    const b = { x: 20, y: 0, hitbox: box(10, 10, 0, 0) }
    expect(overlaps(a, b)).toBe(false)
  })

  test('retângulos sobrepostos se tocam', () => {
    const a = { x: 0, y: 0, hitbox: box(10, 10, 0, 0) }
    const b = { x: 5, y: 5, hitbox: box(10, 10, 0, 0) }
    expect(overlaps(a, b)).toBe(true)
  })

  test('círculos se tocam pela distância entre centros', () => {
    const a = { x: 0, y: 0, hitbox: circle(5) }
    const near = { x: 9, y: 0, hitbox: circle(5) }
    const far = { x: 11, y: 0, hitbox: circle(5) }
    expect(overlaps(a, near)).toBe(true)
    expect(overlaps(a, far)).toBe(false)
  })

  test('o canto do retângulo não engana o círculo', () => {
    const rect = { x: 0, y: 0, hitbox: box(10, 10, 0, 0) }
    const diagonal = { x: 13, y: 13, hitbox: circle(4) }
    expect(overlaps(rect, diagonal)).toBe(false)
    expect(overlaps(diagonal, rect)).toBe(false)
  })

  test('círculo e retângulo se tocam de frente', () => {
    const rect = { x: 0, y: 0, hitbox: box(10, 10, 0, 0) }
    const beside = { x: 13, y: 5, hitbox: circle(4) }
    expect(overlaps(rect, beside)).toBe(true)
  })
})

describe('boxCircleOverlap', () => {
  test('centro dentro da caixa sempre conta', () => {
    expect(boxCircleOverlap({ x: 0, y: 0, width: 10, height: 10 }, 5, 5, 1)).toBe(true)
  })
})

describe('circlesOverlap', () => {
  test('encostar exatamente não conta como sobreposição', () => {
    expect(circlesOverlap(0, 0, 5, 10, 0, 5)).toBe(false)
  })
})

describe('containsPoint', () => {
  const boxed = { x: 10, y: 20, hitbox: box(8, 4, 0, 0) }

  test('caixa: dentro e fora', () => {
    expect(containsPoint(boxed, 14, 22)).toBe(true)
    expect(containsPoint(boxed, 30, 22)).toBe(false)
    expect(containsPoint(boxed, 14, 5)).toBe(false)
  })

  test('caixa: esquerda e em cima entram, direita e embaixo não', () => {
    expect(containsPoint(boxed, 10, 22)).toBe(true)
    expect(containsPoint(boxed, 14, 20)).toBe(true)
    expect(containsPoint(boxed, 18, 22)).toBe(false)
    expect(containsPoint(boxed, 14, 24)).toBe(false)
  })

  test('caixa com offset', () => {
    const shifted = { x: 10, y: 20, hitbox: box(8, 4, -5, -3) }
    expect(containsPoint(shifted, 5, 17)).toBe(true)
    expect(containsPoint(shifted, 4, 17)).toBe(false)
    expect(containsPoint(shifted, 15, 20)).toBe(false)
    expect(containsPoint(shifted, 12, 21)).toBe(false)
  })

  test('círculo: dentro, no raio exato e fora', () => {
    const round = { x: 10, y: 10, hitbox: circle(5, 2, 0) }
    expect(containsPoint(round, 12, 10)).toBe(true)
    expect(containsPoint(round, 17, 10)).toBe(true)
    expect(containsPoint(round, 12, 15)).toBe(true)
    expect(containsPoint(round, 15, 14)).toBe(true)
    expect(containsPoint(round, 17.01, 10)).toBe(false)
    expect(containsPoint(round, 16, 14)).toBe(false)
  })
})
