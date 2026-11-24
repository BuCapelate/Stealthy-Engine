import { describe, expect, it } from 'vitest'
import { approach, clamp, lerp } from './math'

describe('approach', () => {
  it('anda delta em direção ao alvo, para cima e para baixo', () => {
    expect(approach(0, 10, 3)).toBe(3)
    expect(approach(10, 0, 3)).toBe(7)
  })

  it('chega exatamente no alvo', () => {
    expect(approach(7, 10, 3)).toBe(10)
    expect(approach(3, 0, 3)).toBe(0)
  })

  it('nunca passa do alvo', () => {
    expect(approach(9, 10, 5)).toBe(10)
    expect(approach(1, 0, 5)).toBe(0)
  })

  it('funciona com alvo negativo', () => {
    expect(approach(-2, -10, 3)).toBe(-5)
    expect(approach(-9, -10, 5)).toBe(-10)
  })

  it('com delta 0 não anda', () => {
    expect(approach(4, 10, 0)).toBe(4)
  })

  it('já no alvo, fica no alvo', () => {
    expect(approach(5, 5, 3)).toBe(5)
  })

  it('delta negativo lança erro em pt-BR', () => {
    expect(() => approach(0, 10, -1)).toThrow('delta não pode ser negativo')
  })
})

describe('clamp', () => {
  it('prende nos limites e deixa passar o que está dentro', () => {
    expect(clamp(5, 0, 10)).toBe(5)
    expect(clamp(-5, 0, 10)).toBe(0)
    expect(clamp(15, 0, 10)).toBe(10)
  })

  it('aceita min igual a max', () => {
    expect(clamp(3, 2, 2)).toBe(2)
  })

  it('min maior que max lança erro em pt-BR', () => {
    expect(() => clamp(1, 10, 0)).toThrow('troque a ordem dos limites')
  })
})

describe('lerp', () => {
  it('interpola entre os extremos', () => {
    expect(lerp(0, 10, 0)).toBe(0)
    expect(lerp(0, 10, 0.5)).toBe(5)
    expect(lerp(0, 10, 1)).toBe(10)
  })

  it('não prende t fora de 0..1', () => {
    expect(lerp(0, 10, 2)).toBe(20)
    expect(lerp(0, 10, -1)).toBe(-10)
  })
})
