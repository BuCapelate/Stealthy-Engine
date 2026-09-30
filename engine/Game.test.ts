import { afterEach, describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { Game } from './Game'
import { FIXED_STEP } from './settings'

import type { GameOptions } from './Game'
import type { Input } from './Input'
import type { SaveStorage, SaveValue } from './Save'

/** Conta os passos que recebeu e o tempo que somou, sem depender de teclado nem de relógio. */
class Counter extends Entity {
  steps = 0
  seconds = 0

  update(step: number) {
    this.steps++
    this.seconds += step
  }
}

/** Guarda um número no save a cada passo, para exercitar a gravação de depois do quadro. */
class Scorer extends Entity {
  points = 0

  update(step: number) {
    void step
    this.points++
    this.scene.save.set('pontos', this.points)
  }
}

/** Um script de quem programa que erra: o `this.nada.x` de todo dia, dentro do passo. */
class Broken extends Entity {
  update(step: number) {
    void step
    throw new Error('bum: this.nada.x')
  }
}

/** O mesmo erro de sempre, mas contando quantos passos chegaram até ele. */
class BrokenCounter extends Entity {
  tries = 0

  update(step: number) {
    void step
    this.tries++
    throw new Error('bum: this.nada.x')
  }
}

/** Guarda no save um número que não cabe nele, o cenário do NaN vindo de uma divisão por zero. */
class BadSaver extends Entity {
  update(step: number) {
    void step
    this.scene.save.set('media', Number.NaN)
  }
}

/**
 * Contexto 2d de mentira, que só anota o nome de cada chamada de desenho. O ambiente de
 * teste é node, sem DOM, então o dublê vive aqui dentro e nunca em engine/.
 */
function fakeCanvas() {
  const drawCalls: string[] = []
  const note = (name: string) => () => {
    drawCalls.push(name)
  }

  const context = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    strokeStyle: '',
    save: note('save'),
    restore: note('restore'),
    translate: note('translate'),
    clearRect: note('clearRect'),
    fillRect: note('fillRect'),
    strokeRect: note('strokeRect'),
    beginPath: note('beginPath'),
    arc: note('arc'),
    fill: note('fill'),
    drawImage: note('drawImage'),
  }

  // Só o que o Renderer chama: o cast evita reproduzir a interface inteira do canvas.
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement
  return { canvas, context, drawCalls }
}

/**
 * requestAnimationFrame de mentira, com relógio próprio: o laço só anda quando o teste
 * manda. `frame` entrega um quadro com a duração pedida, em segundos, e `waiting` diz se
 * o laço pediu o quadro seguinte — é como se vê, de fora, que ele continua vivo.
 */
function fakeFrames() {
  let clock = 0
  let pending: FrameRequestCallback | null = null

  // O relógio precisa ser nosso: start() lê performance.now() para marcar o primeiro quadro.
  const now = vi.spyOn(performance, 'now').mockImplementation(() => clock)

  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    pending = callback
    return 1
  }
  globalThis.cancelAnimationFrame = () => {
    pending = null
  }

  return {
    get waiting() {
      return pending !== null
    },

    frame(seconds: number) {
      const callback = pending
      if (callback === null) throw new Error('o laço não pediu quadro nenhum')

      // Esquecer o pedido antes de chamar: quadro que estoura no meio não deixa pedido velho.
      pending = null
      clock += seconds * 1000
      callback(clock)
    },

    restore() {
      now.mockRestore()
      Reflect.deleteProperty(globalThis, 'requestAnimationFrame')
      Reflect.deleteProperty(globalThis, 'cancelAnimationFrame')
    },
  }
}

const cleanups: (() => void)[] = []

afterEach(() => {
  for (let i = cleanups.length - 1; i >= 0; i--) cleanups[i]()
  cleanups.length = 0
})

/** Um jogo montado sobre os dublês, com os dois desfeitos ao fim do teste. */
function gameOnFakes(options: Omit<GameOptions, 'canvas'> = {}) {
  const frames = fakeFrames()
  const { canvas, context, drawCalls } = fakeCanvas()
  const game = new Game({ ...options, canvas })

  cleanups.push(() => {
    game.stop()
    frames.restore()
  })

  return { game, frames, context, drawCalls }
}

/** Um armazenamento que guarda o que recebeu, já serializado. */
function recording() {
  const writes: string[] = []
  const storage: SaveStorage = {
    read: () => ({}),
    write: (values: Readonly<Record<string, SaveValue>>) => {
      writes.push(JSON.stringify(values))
    },
  }
  return { storage, writes }
}

/** Um armazenamento que estoura na primeira gravação e funciona da segunda em diante. */
function failingOnce() {
  const writes: string[] = []
  let failed = false
  const storage: SaveStorage = {
    read: () => ({}),
    write: (values: Readonly<Record<string, SaveValue>>) => {
      if (!failed) {
        failed = true
        throw new Error('o disco recusou a gravação')
      }
      writes.push(JSON.stringify(values))
    },
  }
  return { storage, writes }
}

/** Um armazenamento que recusa toda gravação: o disco cheio que não melhora sozinho. */
function alwaysFailing(): SaveStorage {
  return {
    read: () => ({}),
    write: () => {
      throw new Error('o disco recusou a gravação')
    },
  }
}

/**
 * Um keydown entregue à mão. O ambiente de teste é node, sem window, então o Input nunca
 * assina o teclado e o evento precisa entrar pela mesma porta que o navegador usaria.
 */
function pressKey(input: Input, code: string) {
  const listening = input as unknown as { handleKeyDown: (event: Event) => void }
  const event = { code, repeat: false, preventDefault: () => {} }
  listening.handleKeyDown(event as unknown as KeyboardEvent)
}

/** Cala o console.error e devolve o espião, restaurado ao fim do teste. */
function quietConsole() {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  cleanups.push(() => {
    errors.mockRestore()
  })
  return errors
}

describe('o jogo sobre o dublê de canvas', () => {
  test('nasce com laço parado e com o contexto já nas mãos do renderizador', () => {
    const { game, context } = gameOnFakes()

    expect(game.loop.isRunning).toBe(false)
    expect(game.scene.entities).toHaveLength(0)
    // O Renderer desliga a suavização no construtor: é a marca de que recebeu este contexto.
    expect(context.imageSmoothingEnabled).toBe(false)
  })

  test('start() não anda sozinho: só pede o primeiro quadro', () => {
    const { game, frames, drawCalls } = gameOnFakes()
    const counter = game.scene.add(new Counter())

    game.start()

    expect(game.loop.isRunning).toBe(true)
    expect(frames.waiting).toBe(true)
    expect(counter.steps).toBe(0)
    expect(drawCalls).toHaveLength(0)
  })
})

describe('um quadro do laço', () => {
  test('um quadro de 60hz dá exatamente um passo, desenha e pede o próximo', () => {
    const { game, frames, drawCalls } = gameOnFakes()
    const counter = game.scene.add(new Counter())

    game.start()
    frames.frame(FIXED_STEP)

    expect(counter.steps).toBe(1)
    expect(counter.seconds).toBeCloseTo(FIXED_STEP)
    expect(drawCalls).toContain('clearRect')
    expect(frames.waiting).toBe(true)
  })

  test('quadro curto não paga passo, e o troco paga no quadro seguinte', () => {
    const { game, frames } = gameOnFakes()
    const counter = game.scene.add(new Counter())

    game.start()
    frames.frame(FIXED_STEP / 2)
    expect(counter.steps).toBe(0)

    frames.frame(FIXED_STEP / 2)
    expect(counter.steps).toBe(1)
  })

  test('quadro que voltou do segundo plano paga todos os passos que cabem nele', () => {
    const { game, frames, drawCalls } = gameOnFakes()
    const counter = game.scene.add(new Counter())

    game.start()
    frames.frame(1)

    // MAX_FRAME_TIME corta o quadro em 0.25s, que o passo de 1/60 divide em 15.
    expect(counter.steps).toBe(15)
    expect(drawCalls).toContain('clearRect')
    expect(frames.waiting).toBe(true)
  })

  test('avisa quem se inscreveu, uma vez por quadro', () => {
    const { game, frames } = gameOnFakes()
    let notices = 0
    const unsubscribe = game.subscribe(() => {
      notices++
    })

    game.start()
    frames.frame(FIXED_STEP)
    frames.frame(FIXED_STEP)
    expect(notices).toBe(2)

    unsubscribe()
    frames.frame(FIXED_STEP)
    expect(notices).toBe(2)
  })

  test('o save mexido no passo é gravado uma vez, depois do quadro', () => {
    const { storage, writes } = recording()
    const { game, frames } = gameOnFakes({ save: storage })
    game.scene.add(new Scorer())

    game.start()
    frames.frame(FIXED_STEP * 3)

    expect(writes).toEqual(['{"pontos":3}'])
  })
})

describe('parar o jogo', () => {
  test('stop() para o laço e ele deixa de pedir quadro', () => {
    const { game, frames } = gameOnFakes()
    const counter = game.scene.add(new Counter())

    game.start()
    frames.frame(FIXED_STEP)
    game.stop()

    expect(game.loop.isRunning).toBe(false)
    expect(frames.waiting).toBe(false)
    expect(counter.steps).toBe(1)
  })

  test('stop() grava o que faltava do save', () => {
    const { storage, writes } = recording()
    const { game } = gameOnFakes({ save: storage })

    game.save.set('recorde', 7)
    expect(writes).toHaveLength(0)

    game.stop()
    expect(writes).toEqual(['{"recorde":7}'])
  })
})

describe('erro dentro do quadro não mata o laço', () => {
  test('script que lança vira linha de console, e o laço segue pedindo quadro', () => {
    const errors = quietConsole()
    const { game, frames } = gameOnFakes()
    game.scene.add(new Broken())
    const counter = game.scene.add(new Counter())

    game.start()
    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    expect(frames.waiting).toBe(true)
    expect(errors).toHaveBeenCalledTimes(1)
    expect(String(errors.mock.calls[0][0])).toContain('Erro no passo do jogo')
    // O preço, assumido: o resto do passo se perde e o erro de quem programa vira console.
    expect(counter.steps).toBe(0)

    frames.frame(FIXED_STEP)
    expect(frames.waiting).toBe(true)
    expect(errors).toHaveBeenCalledTimes(2)
  })

  test('valor que não cabe no save não derruba o laço', () => {
    const errors = quietConsole()
    const { game, frames } = gameOnFakes()
    game.scene.add(new BadSaver())

    game.start()
    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    expect(frames.waiting).toBe(true)
    // O throw de save.set continua onde estava: nada foi guardado.
    expect(game.save.has('media')).toBe(false)
    const thrown = errors.mock.calls[0][1] as Error
    expect(thrown.message).toContain('o valor deveria ser')
  })

  test('save que falha ao gravar não derruba o laço, e a mudança não se perde', () => {
    const errors = quietConsole()
    const { storage, writes } = failingOnce()
    const { game, frames } = gameOnFakes({ save: storage })
    game.scene.add(new Scorer())

    game.start()
    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    expect(frames.waiting).toBe(true)
    expect(writes).toHaveLength(0)
    expect(String(errors.mock.calls[0][0])).toContain('Erro ao gravar o save')

    frames.frame(FIXED_STEP)
    expect(writes).toEqual(['{"pontos":2}'])
  })

  test('inscrito que lança não derruba o laço, e o save do quadro é gravado assim mesmo', () => {
    const errors = quietConsole()
    const { storage, writes } = recording()
    const { game, frames } = gameOnFakes({ save: storage })
    game.scene.add(new Scorer())
    game.subscribe(() => {
      throw new Error('bum: o inscrito lançou')
    })

    game.start()
    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    expect(frames.waiting).toBe(true)
    expect(String(errors.mock.calls[0][0])).toContain('Erro ao avisar quem observa o jogo')
    // O inscrito lançou depois do passo, mas antes do save: o quadro grava do mesmo jeito.
    expect(writes).toEqual(['{"pontos":1}'])

    frames.frame(FIXED_STEP)
    expect(frames.waiting).toBe(true)
    expect(errors).toHaveBeenCalledTimes(2)
  })

  test('com onError, o erro vai para quem o jogo indicou, e não para o console', () => {
    const errors = quietConsole()
    const places: string[] = []
    const { game, frames } = gameOnFakes({
      onError: (place) => {
        places.push(place)
      },
    })
    game.scene.add(new Broken())

    game.start()
    frames.frame(FIXED_STEP)

    expect(places).toEqual(['no passo do jogo'])
    expect(errors).not.toHaveBeenCalled()
  })

  test('a tecla recém-pressionada deixa de ser "recém" mesmo no passo que lançou', () => {
    quietConsole()
    const { game, frames } = gameOnFakes({ keys: { acao: ['Space'] } })
    game.scene.add(new Broken())

    game.start()
    pressKey(game.input, 'Space')
    expect(game.input.wasPressed('acao')).toBe(true)

    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    // endStep() mora no finally do passo: sem isso, a tecla continuaria "recém" para sempre.
    expect(game.input.wasPressed('acao')).toBe(false)
  })
})

describe('quem recebe os erros também pode falhar', () => {
  test('onError que lança não derruba o laço, e o save do quadro é gravado assim mesmo', () => {
    const errors = quietConsole()
    const { storage, writes } = recording()
    const { game, frames } = gameOnFakes({
      save: storage,
      onError: () => {
        throw new Error('bum: o painel que mostra o erro quebrou')
      },
    })
    game.scene.add(new Scorer())
    game.scene.add(new Broken())

    game.start()
    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    // O onError é chamado de dentro do catch: sem borda, a exceção dele saltaria o pedido
    // do próximo quadro e mataria o laço, que é justamente o que a borda existe para evitar.
    expect(frames.waiting).toBe(true)
    expect(writes).toEqual(['{"pontos":1}'])
    expect(String(errors.mock.calls[0][0])).toContain('Erro em quem recebe os erros do jogo')
    // O erro original não se perde quando o canal dele falha: volta a sair pelo console.
    expect(String(errors.mock.calls[1][0])).toContain('Erro no passo do jogo')
  })

  test('onError que para o jogo não reentra quando o save do desmonte também falha', () => {
    const errors = quietConsole()
    const places: string[] = []
    const { game, frames } = gameOnFakes({
      save: alwaysFailing(),
      onError: (place) => {
        places.push(place)
        // O que o editor faz com o erro de um script: para o jogo. O stop() grava o save,
        // a gravação falha de novo, e sem a guarda a entrega do erro chamaria a si mesma.
        game.stop()
      },
    })
    game.scene.add(new Scorer())
    game.scene.add(new Broken())

    game.start()
    expect(() => frames.frame(FIXED_STEP)).not.toThrow()

    // O quadro acabou no stop(): o save de depois dele não é mais tentado, então o único
    // erro que volta pelo console é o do desmonte, entregue com a guarda de reentrada ligada.
    expect(places).toEqual(['no passo do jogo'])
    expect(String(errors.mock.calls[0][0])).toContain('Erro ao gravar o save, ao parar o jogo')
    expect(errors).toHaveBeenCalledTimes(1)
  })
})

describe('parar o jogo de dentro do próprio quadro', () => {
  test('o stop() do onError encerra o quadro no passo que falhou', () => {
    const errors = quietConsole()
    const places: string[] = []
    const { game, frames, drawCalls } = gameOnFakes({
      save: alwaysFailing(),
      onError: (place) => {
        places.push(place)
        // O que o editor faz com o erro de um script: para o jogo, de dentro do passo.
        game.stop()
      },
    })
    game.scene.add(new Scorer())
    const broken = game.scene.add(new BrokenCounter())

    game.start()
    // Um quadro que voltou do segundo plano: 15 passos atrasados para pagar.
    expect(() => frames.frame(1)).not.toThrow()

    // O passo 1 parou o jogo; os 14 restantes seriam quatorze linhas iguais no console.
    expect(broken.tries).toBe(1)
    // Nem desenho nem afterFrame depois do stop(): o save de depois do quadro nem é tentado,
    // e é por isso que 'ao gravar o save, depois do quadro' não aparece aqui.
    expect(drawCalls).toHaveLength(0)
    expect(places).toEqual(['no passo do jogo'])
    expect(frames.waiting).toBe(false)
    expect(errors).toHaveBeenCalledTimes(1)
  })
})
