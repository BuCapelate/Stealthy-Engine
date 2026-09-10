import { describe, expect, test } from 'vitest'

import { Camera } from './Camera'

import type { Box } from './types'

const SCREEN = { width: 320, height: 240 }
const BIG_MAP: Box = { x: 0, y: 0, width: 640, height: 480 }

const camera = () => new Camera(SCREEN.width, SCREEN.height)

describe('seguir', () => {
  test('centraliza no alvo', () => {
    const view = camera()
    view.follow({ x: 320, y: 240 })
    view.update(BIG_MAP)

    expect(view.x).toBe(160)
    expect(view.y).toBe(120)
  })

  test('sem alvo, fica onde está', () => {
    const view = camera()
    view.x = 100
    view.y = 50
    view.update(BIG_MAP)

    expect(view.x).toBe(100)
    expect(view.y).toBe(50)
  })

  test('soltar o alvo para de seguir', () => {
    const view = camera()
    const target = { x: 320, y: 240 }
    view.follow(target)
    view.update(BIG_MAP)

    view.follow(null)
    target.x = 600
    view.update(BIG_MAP)

    expect(view.x).toBe(160)
    expect(view.following).toBeNull()
  })
})

describe('limites', () => {
  test('trava no canto de cima e da esquerda', () => {
    const view = camera()
    view.follow({ x: 0, y: 0 })
    view.update(BIG_MAP)

    expect(view.x).toBe(0)
    expect(view.y).toBe(0)
  })

  test('trava no canto de baixo e da direita', () => {
    const view = camera()
    view.follow({ x: 640, y: 480 })
    view.update(BIG_MAP)

    expect(view.x).toBe(BIG_MAP.width - SCREEN.width)
    expect(view.y).toBe(BIG_MAP.height - SCREEN.height)
  })

  test('mapa menor que a tela encosta no canto, não passeia', () => {
    const view = camera()
    view.follow({ x: 80, y: 60 })
    view.update({ x: 0, y: 0, width: 160, height: 120 })

    expect(view.x).toBe(0)
    expect(view.y).toBe(0)
  })

  test('sem limite nenhum, a câmera vai onde o alvo for', () => {
    const view = camera()
    view.follow({ x: -500, y: -500 })
    view.update(null)

    expect(view.x).toBe(-660)
    expect(view.y).toBe(-620)
  })

  test('limite escrito na mão ganha do limite do mapa', () => {
    const view = camera()
    view.bounds = { x: 0, y: 0, width: 320, height: 240 }
    view.follow({ x: 640, y: 480 })
    view.update(BIG_MAP)

    expect(view.x).toBe(0)
    expect(view.y).toBe(0)
  })
})

describe('pixel', () => {
  test('a posição é sempre inteira, para não borrar arte em pixel', () => {
    const view = camera()
    view.follow({ x: 100.4, y: 200.7 })
    view.update(BIG_MAP)

    expect(Number.isInteger(view.x)).toBe(true)
    expect(Number.isInteger(view.y)).toBe(true)
  })

  test('centerOn posiciona na hora, sem esperar o passo', () => {
    const view = camera()
    view.centerOn(320, 240)

    expect(view.x).toBe(160)
    expect(view.y).toBe(120)
  })

  test('limite fracionário manda, e a posição deixa de ser inteira', () => {
    const view = camera()
    view.bounds = { x: 10.5, y: 20.25, width: 400, height: 300 }
    view.follow({ x: 0, y: 0 })
    view.update()

    // Arredondar depois de travar deixaria a câmera 0.5 pixel fora do limite,
    // e apareceria uma tira do vazio na borda.
    expect(view.x).toBe(10.5)
    expect(view.y).toBe(20.25)
  })
})
