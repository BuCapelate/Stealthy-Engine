import { describe, expect, test } from 'vitest'

import { Animation } from './Animation'

const STEP = 1 / 60

describe('Animation', () => {
  test('fica no primeiro quadro antes de o tempo passar', () => {
    const walk = new Animation([0, 1, 2, 3], { frameDuration: 0.1 })
    expect(walk.frame).toBe(0)

    walk.update(STEP)
    expect(walk.frame).toBe(0)
  })

  test('avança um quadro quando a duração se cumpre', () => {
    const walk = new Animation([0, 1, 2, 3], { frameDuration: 0.1 })

    // Seis passos somam 0.09999999999999999, não 0.1: soma de float não fecha na conta.
    for (let i = 0; i < 6; i++) walk.update(STEP)
    expect(walk.frame).toBe(0)

    walk.update(STEP)
    expect(walk.frame).toBe(1)
  })

  test('volta ao início quando tem laço', () => {
    const walk = new Animation([0, 1], { frameDuration: 0.1 })

    walk.update(0.1)
    expect(walk.frame).toBe(1)

    walk.update(0.1)
    expect(walk.frame).toBe(0)
    expect(walk.finished).toBe(false)
  })

  test('para no último quadro quando não tem laço', () => {
    const explosion = new Animation([0, 1, 2], { frameDuration: 0.1, loop: false })

    explosion.update(1)
    expect(explosion.frame).toBe(2)
    expect(explosion.finished).toBe(true)
  })

  test('quadro único nunca avança nem termina', () => {
    const still = new Animation([5], { frameDuration: 0.1 })

    still.update(10)
    expect(still.frame).toBe(5)
    expect(still.finished).toBe(false)
  })

  test('os índices são os da folha, não a posição na sequência', () => {
    const attack = new Animation([7, 8, 9], { frameDuration: 0.1 })

    expect(attack.frame).toBe(7)
    expect(attack.position).toBe(0)

    attack.update(0.1)
    expect(attack.frame).toBe(8)
    expect(attack.position).toBe(1)
  })

  test('reset volta ao começo e desmarca o fim', () => {
    const explosion = new Animation([0, 1, 2], { frameDuration: 0.1, loop: false })
    explosion.update(1)

    explosion.reset()
    expect(explosion.frame).toBe(0)
    expect(explosion.finished).toBe(false)
  })

  test('um passo longo pode pular mais de um quadro', () => {
    const walk = new Animation([0, 1, 2, 3], { frameDuration: 0.1 })

    walk.update(0.25)
    expect(walk.frame).toBe(2)
  })
})
