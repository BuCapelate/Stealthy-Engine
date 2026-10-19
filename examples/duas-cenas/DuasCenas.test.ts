import { afterEach, describe, expect, test, vi } from 'vitest'

import { FIXED_STEP } from '@/engine'

import { DuasCenas } from './DuasCenas'
import { Alvo, Heroi, Titulo } from './entidades'

/** Janela falsa: o Input escuta o window, que não existe no ambiente node. */
const fakeWindow = new EventTarget()

function press(code: string): void {
  const event = Object.assign(new Event('keydown'), { code, repeat: false })
  fakeWindow.dispatchEvent(event)
}

function fakeCanvas(): HTMLCanvasElement {
  const ctx = {
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    fillRect() {},
    strokeRect() {},
    drawImage() {},
  }
  return { getContext: () => ctx } as unknown as HTMLCanvasElement
}

function fakeClock() {
  let now = 0
  let pending: ((time: number) => void) | null = null

  vi.stubGlobal('window', fakeWindow)
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (callback: (time: number) => void) => {
    pending = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    pending = null
  })

  return () => {
    const callback = pending
    if (callback === null) throw new Error('O laço não pediu quadro nenhum.')
    pending = null
    now += FIXED_STEP * 1000 + 0.1
    callback(now)
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('o exemplo das duas cenas', () => {
  test('Enter leva do menu à fase, e a fase nasce povoada pelo carregador', () => {
    const frame = fakeClock()
    const game = new DuasCenas(fakeCanvas())
    game.start()

    expect(game.sceneName).toBe('menu')
    expect(game.scene.find(Titulo)).toHaveLength(1)

    press('Enter')
    frame()

    expect(game.sceneName).toBe('fase')
    expect(game.scene.find(Titulo)).toHaveLength(0)
    expect(game.scene.find(Heroi)).toHaveLength(1)
    expect(game.scene.find(Alvo)).toHaveLength(1)
    game.stop()
  })

  test('o onStart do herói acha o alvo, e P pausa e alternarPausa continua', () => {
    const frame = fakeClock()
    const game = new DuasCenas(fakeCanvas())
    game.start()
    press('Enter')
    frame()
    frame()

    expect(game.scene.find(Heroi)[0]?.alvo).not.toBeNull()

    press('KeyP')
    frame()
    expect(game.isPaused).toBe(true)

    game.alternarPausa()
    expect(game.isPaused).toBe(false)
    game.stop()
  })

  test('R recomeça a fase e Esc volta ao menu', () => {
    const frame = fakeClock()
    const game = new DuasCenas(fakeCanvas())
    game.start()
    press('Enter')
    frame()
    frame()
    const first = game.scene

    press('KeyR')
    frame()
    expect(game.sceneName).toBe('fase')
    expect(game.scene).not.toBe(first)

    press('Escape')
    frame()
    frame()
    expect(game.sceneName).toBe('menu')
    game.stop()
  })

  test('Esc no menu chama o onQuit de quem hospeda', () => {
    const frame = fakeClock()
    const onQuit = vi.fn()
    const game = new DuasCenas(fakeCanvas(), onQuit)
    game.start()

    press('Escape')
    frame()

    expect(onQuit).toHaveBeenCalledTimes(1)
    game.stop()
  })

  test('nome de cena que o carregador não conhece vira erro que nomeia a cena', () => {
    const frame = fakeClock()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const game = new DuasCenas(fakeCanvas())
    game.start()

    game.goToScene('Menu')
    frame()

    expect(error).toHaveBeenCalledTimes(1)
    expect(String(error.mock.calls[0]?.[1])).toContain('Não existe a cena "Menu"')
    game.stop()
    error.mockRestore()
  })

  test('mesma semente, mesma fase: o alvo cai no mesmo lugar duas vezes', () => {
    const where = (): [number, number] => {
      const frame = fakeClock()
      const game = new DuasCenas(fakeCanvas())
      game.start()
      press('Enter')
      frame()
      const [alvo] = game.scene.find(Alvo)
      game.stop()
      return [alvo.x, alvo.y]
    }

    expect(where()).toEqual(where())
  })
})
