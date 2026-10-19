import { describe, expect, test, vi } from 'vitest'

import { findCommand, menus } from './commands'
import { createPauseWatch } from './pauseWatch'

import type { MenuState } from './commands'
import type { PausableGame } from './pauseWatch'

/**
 * Sem estes testes a barra volta a dizer "Continuar" num jogo que já está andando. Eles
 * seguram que a pausa lida é a do jogo, e não a do último clique, nos dois caminhos que
 * mudam a pausa sem passar pelo botão: a troca de cena, que solta o laço por dentro, e o
 * `game.pause()` do script do usuário.
 */

interface FakeGame extends PausableGame {
  /** Um quadro desenhado, que é quando o jogo avisa quem observa. */
  frame(): void
  /** Quantos inscritos o jogo tem agora. */
  readonly watchers: number
}

function fakeGame(): FakeGame {
  const listeners = new Set<() => void>()
  let paused = false

  return {
    get isPaused() {
      return paused
    },
    get watchers() {
      return listeners.size
    },
    pause: () => {
      paused = true
    },
    resume: () => {
      paused = false
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    frame: () => {
      for (const listener of listeners) listener()
    },
  }
}

const playing = (paused: boolean): MenuState => ({
  busy: false,
  dirty: false,
  playing: true,
  exporting: false,
  hasProject: true,
  storeKind: 'electron',
  tab: 'scene',
  paused,
  messageCount: 0,
})

/** O rótulo que a barra mostra com esta pausa; é o fim da decisão que a ponte começa. */
function pauseLabel(watch: ReturnType<typeof createPauseWatch>, intent: boolean): string {
  return findCommand(menus(playing(watch.read() ?? intent)), 'pause').label
}

describe('createPauseWatch', () => {
  test('sem partida não há pausa de que ler, e o rótulo fica com a intenção do clique', () => {
    const watch = createPauseWatch()

    expect(watch.read()).toBeNull()
    expect(pauseLabel(watch, false)).toBe('Pausar')
    expect(pauseLabel(watch, true)).toBe('Continuar')
  })

  test('a pausa que o script pede chega à barra sem ninguém ter clicado', () => {
    const watch = createPauseWatch()
    const game = fakeGame()
    const listener = vi.fn()

    watch.attach(game)
    watch.subscribe(listener)
    expect(watch.read()).toBe(false)

    // É o que `examples/duas-cenas` ensina com a tecla P: o script congela o jogo sozinho.
    game.pause()
    game.frame()

    expect(watch.read()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(pauseLabel(watch, false)).toBe('Continuar')
  })

  test('a troca de cena solta o laço por dentro, e o rótulo volta a oferecer Pausar', () => {
    const watch = createPauseWatch()
    const game = fakeGame()

    watch.attach(game)
    watch.apply(true)
    expect(pauseLabel(watch, true)).toBe('Continuar')

    // O que `applyPendingScene` faz: despausa para a cena nova não nascer congelada.
    game.resume()
    game.frame()

    expect(watch.read()).toBe(false)
    expect(pauseLabel(watch, true)).toBe('Pausar')
  })

  test('o quadro que não mudou a pausa não acorda o React', () => {
    const watch = createPauseWatch()
    const game = fakeGame()
    const listener = vi.fn()

    watch.attach(game)
    watch.subscribe(listener)

    for (let i = 0; i < 120; i++) game.frame()

    expect(listener).not.toHaveBeenCalled()
  })

  test('o clique conta antes do próximo quadro, porque ele pode não vir', () => {
    const watch = createPauseWatch()
    const game = fakeGame()
    const listener = vi.fn()

    watch.attach(game)
    watch.subscribe(listener)
    watch.apply(true)

    expect(game.isPaused).toBe(true)
    expect(watch.read()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  test('pedir pausa sem partida nenhuma não quebra nem inventa estado', () => {
    const watch = createPauseWatch()

    watch.apply(true)

    expect(watch.read()).toBeNull()
  })

  test('a partida que sai da tela é esquecida, e a barra para de ler a pausa dela', () => {
    const watch = createPauseWatch()
    const game = fakeGame()
    const listener = vi.fn()

    watch.attach(game)
    watch.apply(true)
    watch.subscribe(listener)
    watch.attach(null)

    expect(watch.read()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(game.watchers).toBe(0)
  })

  test('trocar de partida solta a anterior em vez de ouvir as duas', () => {
    const watch = createPauseWatch()
    const first = fakeGame()
    const second = fakeGame()

    watch.attach(first)
    watch.attach(second)
    first.pause()
    first.frame()

    expect(first.watchers).toBe(0)
    expect(watch.read()).toBe(false)
  })
})
