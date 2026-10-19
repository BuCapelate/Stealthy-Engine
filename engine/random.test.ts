import { describe, expect, test, vi } from 'vitest'

import { createRandom } from './random'
import { Save } from './Save'

import type { SaveStorage, SaveValue } from './Save'

function draw(seed: number, count: number): number[] {
  const random = createRandom(seed)
  return Array.from({ length: count }, () => random.next())
}

describe('sequência', () => {
  test('a mesma semente dá a mesma sequência', () => {
    expect(draw(42, 50)).toEqual(draw(42, 50))
  })

  test('sementes diferentes dão sequências diferentes', () => {
    expect(draw(1, 10)).not.toEqual(draw(2, 10))
  })

  test('não depende do Math.random', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const first = draw(7, 20)
    spy.mockReturnValue(0.9)
    const second = draw(7, 20)
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
    expect(first).toEqual(second)
  })

  test('next fica em [0, 1) e a sequência não trava num valor', () => {
    const values = draw(123, 2000)
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
    expect(new Set(values).size).toBeGreaterThan(1990)
  })

  test('o valor é conhecido: trava o algoritmo contra troca silenciosa', () => {
    // Se isto mudar, todo save e toda partida repetível mudam junto.
    expect(createRandom(1).next()).toBeCloseTo(0.6270739405881613, 12)
  })

  test('semente fracionária ou negativa vira o mesmo inteiro de 32 bits', () => {
    expect(draw(1.9, 5)).toEqual(draw(1, 5))
    expect(draw(-1, 5)).toEqual(draw(4294967295, 5))
  })

  test('semente que não é número finito avisa o que fazer', () => {
    expect(() => createRandom(NaN)).toThrow('createRandom')
    expect(() => createRandom(Infinity)).toThrow('número finito')
  })
})

describe('int', () => {
  test('fica no intervalo, com as duas pontas incluídas', () => {
    const random = createRandom(9)
    const seen = new Set<number>()
    for (let i = 0; i < 500; i++) seen.add(random.int(3, 6))
    expect([...seen].sort()).toEqual([3, 4, 5, 6])
  })

  test('aceita intervalo negativo e de um valor só', () => {
    const random = createRandom(5)
    for (let i = 0; i < 200; i++) {
      const value = random.int(-2, 2)
      expect(value).toBeGreaterThanOrEqual(-2)
      expect(value).toBeLessThanOrEqual(2)
    }
    expect(random.int(4, 4)).toBe(4)
  })

  test('intervalo inválido avisa o que fazer', () => {
    const random = createRandom(1)
    expect(() => random.int(5, 1)).toThrow('min até max')
    expect(() => random.int(0.5, 2)).toThrow('inteiros')
  })
})

describe('estado', () => {
  test('cada chamada avança o estado', () => {
    const random = createRandom(3)
    const before = random.getState()
    random.next()
    expect(random.getState()).not.toBe(before)
  })

  test('voltar a um estado repete a sequência dali', () => {
    const random = createRandom(11)
    random.next()
    random.int(0, 9)
    const state = random.getState()
    const expected = [random.next(), random.int(0, 99), random.next()]

    random.setState(state)
    expect([random.next(), random.int(0, 99), random.next()]).toEqual(expected)
  })

  test('o estado cabe no save e a partida continua de onde parou', () => {
    let stored: Record<string, SaveValue> = {}
    const storage: SaveStorage = {
      read: () => stored,
      write: (values) => {
        stored = JSON.parse(JSON.stringify(values))
      },
    }

    const original = createRandom(2026)
    for (let i = 0; i < 17; i++) original.next()
    const save = new Save(storage)
    save.set('seed', original.getState())
    save.flush()
    const expected = [original.next(), original.next(), original.int(1, 6)]

    const resumed = createRandom(0)
    resumed.setState(new Save(storage).get('seed', 0))
    expect([resumed.next(), resumed.next(), resumed.int(1, 6)]).toEqual(expected)
  })

  test('estado inválido avisa o que fazer', () => {
    expect(() => createRandom(1).setState(NaN)).toThrow('random.setState')
  })
})

describe('determinismo', () => {
  test('mesma semente e mesmas chamadas, duas vezes, mesmo estado final', () => {
    function run(): number {
      const random = createRandom(99)
      let total = 0
      for (let i = 0; i < 1000; i++) total += i % 3 === 0 ? random.int(0, 10) : random.next()
      return total * 1e6 + random.getState()
    }
    expect(run()).toBe(run())
  })
})
