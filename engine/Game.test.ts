import { afterEach, describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { Game } from './Game'
import { FIXED_STEP } from './settings'

import type { HudHost } from './Hud'
import type { Input } from './Input'
import type { SaveStorage, SaveValue } from './Save'
import type { Scene } from './Scene'

/**
 * O mesmo canvas falso, anotando o nome de cada chamada de desenho: é assim que se vê, de
 * fora, que o quadro foi pintado — ou que ele nem chegou a ser.
 */
function recordingCanvas() {
  const drawCalls: string[] = []
  const note = (name: string) => () => {
    drawCalls.push(name)
  }

  const context = {
    fillStyle: '',
    strokeStyle: '',
    imageSmoothingEnabled: true,
    clearRect: note('clearRect'),
    save: note('save'),
    restore: note('restore'),
    translate: note('translate'),
    fillRect: note('fillRect'),
    strokeRect: note('strokeRect'),
    drawImage: note('drawImage'),
  }

  // Só o que o Renderer e o Input chamam: o cast evita reproduzir a interface inteira do canvas.
  const canvas = {
    getContext: () => context,
    addEventListener: () => {},
    removeEventListener: () => {},
    setPointerCapture: () => {},
    style: {},
  } as unknown as HTMLCanvasElement
  return { canvas, context, drawCalls }
}

/** Canvas falso: o Game só exige um contexto 2d que aceite as chamadas de desenho. */
function fakeCanvas(): HTMLCanvasElement {
  return recordingCanvas().canvas
}

/** Relógio e requestAnimationFrame falsos: cada frame() roda um quadro inteiro do laço. */
function fakeClock() {
  let now = 0
  let pending: ((time: number) => void) | null = null

  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (callback: (time: number) => void) => {
    pending = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    pending = null
  })

  return {
    /** Um quadro com este número de passos fixos. O 0.1 extra evita passo a menos por arredondamento. */
    frame(steps = 1): void {
      const callback = pending
      if (callback === null) throw new Error('O laço não pediu quadro nenhum.')
      pending = null
      now += steps * FIXED_STEP * 1000 + 0.1
      callback(now)
    },
    hasFrame(): boolean {
      return pending !== null
    },
  }
}

function fakeStorage(initial: Record<string, SaveValue> = {}) {
  const values: Record<string, SaveValue> = { ...initial }
  const log = { writes: 0 }
  const storage: SaveStorage = {
    read: () => values,
    write: (next) => {
      log.writes++
      // Grava tudo, como um arquivo de verdade: chave apagada desaparece do disco, em vez
      // de sobreviver num Object.assign.
      for (const key of Object.keys(values)) delete values[key]
      Object.assign(values, next)
    },
  }
  return { values, storage, log }
}

/** Como o fakeStorage, mas a primeira gravação estoura: o disco que recusa e depois aceita. */
function failingOnceStorage() {
  const values: Record<string, SaveValue> = {}
  const log = { writes: 0 }
  let hasFailed = false
  const storage: SaveStorage = {
    read: () => values,
    write: (next) => {
      if (!hasFailed) {
        hasFailed = true
        throw new Error('o disco recusou a gravação')
      }
      log.writes++
      for (const key of Object.keys(values)) delete values[key]
      Object.assign(values, next)
    },
  }
  return { values, storage, log }
}

/** Disco que recusa toda gravação: o disco cheio, que não melhora sozinho. */
function alwaysFailingStorage(): SaveStorage {
  return {
    read: () => ({}),
    write: () => {
      throw new Error('o disco recusou a gravação')
    },
  }
}

class Counter extends Entity {
  updates = 0
  destroyed = 0

  update(): void {
    this.updates++
  }

  onDestroy(): void {
    this.destroyed++
  }
}

/** Pede a troca de cena no primeiro update, de dentro do passo, como um script faria. */
class Leaver extends Counter {
  update(): void {
    super.update()
    if (this.updates === 1) this.game.goToScene('fase')
  }
}

/** Conta os passos que recebeu e o tempo que somou, sem depender de teclado nem de relógio. */
class Ticker extends Entity {
  steps = 0
  seconds = 0

  update(step: number): void {
    this.steps++
    this.seconds += step
  }
}

/** Guarda um número no save a cada passo, para exercitar a gravação de depois do quadro. */
class Scorer extends Entity {
  points = 0

  update(): void {
    this.points++
    this.scene.save.set('pontos', this.points)
  }
}

/** Um script de quem programa que erra: o `this.nada.x` de todo dia, dentro do passo. */
class Broken extends Entity {
  update(): void {
    throw new Error('bum: this.nada.x')
  }
}

/** O mesmo erro de sempre, mas contando quantos passos chegaram até ele. */
class BrokenCounter extends Entity {
  tries = 0

  update(): void {
    this.tries++
    throw new Error('bum: this.nada.x')
  }
}

/** Um onDestroy que erra, contando quantas vezes foi chamado: o desmonte que falha no meio. */
class BrokenDestroyer extends Entity {
  destroyed = 0

  onDestroy(): void {
    this.destroyed++
    throw new Error('bum: this.nada.x no onDestroy')
  }
}

/** Pausa o jogo na borda da tecla, como o Heroi do exemplo duas-cenas faz com o P. */
class Pauser extends Entity {
  updates = 0
  pauses = 0

  update(): void {
    this.updates++
    if (this.input.wasPressed('pausar')) {
      this.pauses++
      this.game.pause()
    }
  }
}

/** O menu de pausa: roda congelado e alterna pause() e resume() na tecla. */
class PauseMenu extends Entity {
  runsWhilePaused = true
  updates = 0

  update(): void {
    this.updates++
    if (!this.input.wasPressed('pausar')) return
    if (this.game.isPaused) this.game.resume()
    else this.game.pause()
  }
}

/** Só existe para ficar rodando com o jogo pausado, sem fazer nada. */
class Bystander extends Entity {
  runsWhilePaused = true
}

/** Pausa no primeiro update e pede a troca no mesmo passo, como um script apressado. */
class PauseAndLeave extends Entity {
  update(): void {
    this.game.pause()
    this.game.goToScene('fase')
  }
}

/** Pausa no primeiro update e põe o menu de pausa na cena no mesmo passo. */
class PauseAndAddMenu extends Entity {
  update(): void {
    this.game.pause()
    this.scene.add(new Bystander())
  }
}

/** Pede o recomeço da cena no primeiro update e pausa o jogo ao ser desmontada. */
class PauseOnDestroyRestarter extends Entity {
  update(): void {
    this.game.restartScene()
  }

  onDestroy(): void {
    this.game.pause()
  }
}

/** Menu de pausa que pausa na tecla e, já pausado, sai da cena sem despausar. */
class PauseThenVanish extends Entity {
  runsWhilePaused = true

  constructor(private readonly how: 'destroy' | 'stop-running') {
    super()
  }

  update(): void {
    if (this.game.isPaused) {
      if (this.how === 'destroy') this.destroy()
      else this.runsWhilePaused = false
      return
    }
    if (this.input.wasPressed('pausar')) this.game.pause()
  }
}

/** Menu que morre no primeiro update que roda pausado, sem nunca pausar nada. */
class MortalBystander extends Entity {
  runsWhilePaused = true

  update(): void {
    this.destroy()
  }
}

/** Só anota que viu a borda da tecla, sem pausar nada. */
class Watcher extends Entity {
  seen = 0

  update(): void {
    if (this.input.wasPressed('pausar')) this.seen++
  }
}

/** Chama resume() em todo passo, inclusive com o jogo andando: o script que insiste. */
class Resumer extends Entity {
  update(): void {
    this.game.resume()
  }
}

/** Guarda no save um número que não cabe nele, o cenário do NaN vindo de uma divisão por zero. */
class BadSaver extends Entity {
  update(): void {
    this.scene.save.set('media', Number.NaN)
  }
}

const cleanups: (() => void)[] = []

afterEach(() => {
  vi.unstubAllGlobals()
})

afterEach(() => {
  for (let i = cleanups.length - 1; i >= 0; i--) cleanups[i]()
  cleanups.length = 0
})

/** Cala o console.error e devolve o espião, restaurado ao fim do teste. */
function quietConsole() {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  cleanups.push(() => {
    errors.mockRestore()
  })
  return errors
}

/**
 * Um keydown entregue à mão. O ambiente de teste é node, sem window, então o Input nunca
 * assina o teclado e o evento precisa entrar pela mesma porta que o navegador usaria.
 */
function pressKey(input: Input, code: string): void {
  const listening = input as unknown as { handleKeyDown: (event: Event) => void }
  const event = { code, repeat: false, preventDefault: () => {} }
  listening.handleKeyDown(event as unknown as KeyboardEvent)
}

function releaseKey(input: Input, code: string): void {
  const listening = input as unknown as { handleKeyUp: (event: Event) => void }
  const event = { code, repeat: false, preventDefault: () => {} }
  listening.handleKeyUp(event as unknown as KeyboardEvent)
}

describe('troca de cena', () => {
  test('goToScene troca pelo nome, povoa pelo carregador e desmonta a cena velha', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    const old = game.scene
    const oldEntity = old.add(new Counter())
    const loaded: string[] = []

    game.setSceneLoader((name, scene) => {
      loaded.push(name)
      scene.add(new Counter())
    })

    game.start()
    game.goToScene('fase')
    clock.frame()

    expect(loaded).toEqual(['fase'])
    expect(game.sceneName).toBe('fase')
    expect(game.scene).not.toBe(old)
    expect(old.entities).toHaveLength(0)
    expect(oldEntity.destroyed).toBe(1)
    expect(game.scene.entities).toHaveLength(1)
  })

  test('a troca acontece entre passos: o resto do quadro já é da cena nova', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place) => errors.push(place),
    })
    const leaver = game.scene.add(new Leaver())
    const arrived: Counter[] = []

    game.setSceneLoader((_name, scene) => {
      arrived.push(scene.add(new Counter()))
    })

    game.start()
    clock.frame(3)

    // Pediu a troca no passo 1 e não recebeu os passos 2 e 3; quem os recebeu foi a cena nova.
    expect(leaver.updates).toBe(1)
    expect(arrived[0].updates).toBe(2)
    // Desmontar dentro do passo lançaria, e o erro teria vindo por aqui.
    expect(errors).toEqual([])
  })

  test('a troca vale com o jogo pausado, e a cena nova nasce andando', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    game.scene.add(new Counter())
    const arrived: Counter[] = []

    game.setSceneLoader((_name, scene) => {
      arrived.push(scene.add(new Counter()))
    })

    game.start()
    game.pause()
    game.goToScene('fase')
    clock.frame()

    // A pausa não para o laço: a troca acontece no começo do passo, e a cena nova já o recebe.
    expect(game.sceneName).toBe('fase')
    expect(game.isPaused).toBe(false)
    expect(arrived[0].updates).toBe(1)

    clock.frame()
    expect(arrived[0].updates).toBe(2)
  })

  test('restartScene recarrega a cena de agora, do zero', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'fase' })
    const loaded: string[] = []

    game.setSceneLoader((name) => loaded.push(name))
    game.start()
    game.restartScene()
    clock.frame()

    expect(loaded).toEqual(['fase'])
    expect(game.sceneName).toBe('fase')
  })

  test('restartScene sem nome de cena diz o que fazer', () => {
    const game = new Game({ canvas: fakeCanvas() })
    game.setSceneLoader(() => {})

    expect(() => game.restartScene()).toThrow(/sceneName/)
  })

  test('goToScene recusa nome vazio', () => {
    const game = new Game({ canvas: fakeCanvas() })

    expect(() => game.goToScene('  ')).toThrow(/texto não vazio/)
  })

  test('sem carregador registrado, o erro diz o que fazer e a cena velha continua', () => {
    const clock = fakeClock()
    const errors: { place: string; message: string }[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place, error) => errors.push({ place, message: String(error) }),
    })
    const old = game.scene

    game.start()
    game.goToScene('fase')
    clock.frame()

    expect(game.scene).toBe(old)
    expect(game.sceneName).toBe('menu')
    expect(errors).toHaveLength(1)
    expect(errors[0].place).toContain('ao trocar para a cena "fase"')
    expect(errors[0].message).toContain('setSceneLoader')
  })

  test('a cena só troca pelo caminho que desmonta: não há setter público', () => {
    const descriptor = Object.getOwnPropertyDescriptor(Game.prototype, 'scene')

    expect(descriptor?.get).toBeTypeOf('function')
    expect(descriptor?.set).toBeUndefined()
  })
})

describe('desmonte na troca', () => {
  test('cala a cena velha com silence, e nunca com stopAll', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    const silence = vi.spyOn(game.sound, 'silence')
    const stopAll = vi.spyOn(game.sound, 'stopAll')

    game.setSceneLoader(() => {})
    game.start()
    game.goToScene('fase')
    clock.frame()

    expect(silence).toHaveBeenCalledTimes(1)
    // stopAll esqueceria os sons carregados, e o jogo ficaria mudo da segunda cena em diante.
    expect(stopAll).not.toHaveBeenCalled()
  })

  test('a câmera solta o alvo e o limite da cena velha', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    const hero = game.scene.add(new Counter())

    game.camera.follow(hero)
    game.camera.bounds = { x: 0, y: 0, width: 64, height: 64 }
    game.setSceneLoader(() => {})
    game.start()
    game.goToScene('fase')
    clock.frame()

    expect(game.camera.following).toBeNull()
    expect(game.camera.bounds).toBeNull()
  })

  test('a câmera volta à origem na cena que não diz onde ela fica', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'fase' })
    const hero = game.scene.add(new Counter(2000, 600))

    // A fase velha seguia o herói lá adiante, e a câmera parou longe da origem.
    game.camera.follow(hero)
    game.start()
    clock.frame()
    expect(game.camera.x).toBe(1840)
    expect(game.camera.y).toBe(480)

    // O menu não segue ninguém e não tem mapa: a câmera solta só arredonda, então sem o
    // acerto ela continuava mirando o vazio de 1840px adiante e o jogador via tela preta.
    game.setSceneLoader(() => {})
    game.goToScene('menu')
    clock.frame()

    expect(game.camera.x).toBe(0)
    expect(game.camera.y).toBe(0)
  })

  test('quem manda na posição é o carregador da cena nova, e não a volta à origem', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'fase' })

    game.camera.centerOn(2000, 600)
    // Zerar depois do carregador desfaria esta mira: a câmera é zerada antes dele.
    game.setSceneLoader(() => {
      game.camera.centerOn(400, 300)
    })
    game.start()
    game.goToScene('menu')
    clock.frame()

    expect(game.camera.x).toBe(240)
    expect(game.camera.y).toBe(180)
  })

  test('os inscritos sobrevivem à troca e são avisados no mesmo quadro', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    const seen: string[] = []

    game.subscribe(() => seen.push(game.sceneName))
    game.setSceneLoader(() => {})
    game.start()
    game.goToScene('fase')
    clock.frame()
    clock.frame()

    expect(seen).toEqual(['fase', 'fase'])
  })
})

describe('erro na troca de cena', () => {
  test('carregador que lança volta atrás: a cena velha continua inteira e jogável', () => {
    const clock = fakeClock()
    const errors: { place: string; message: string }[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place, error) => errors.push({ place, message: String(error) }),
    })
    const old = game.scene
    const oldEntity = old.add(new Counter())
    const silence = vi.spyOn(game.sound, 'silence')
    const arrived: Counter[] = []

    game.camera.follow(oldEntity)
    game.camera.bounds = { x: 0, y: 0, width: 640, height: 480 }
    game.setSceneLoader((_name, scene) => {
      // Povoa pela metade e desiste: é o carregador do projeto, que só descobre o nome
      // errado depois de já ter recebido a cena em branco.
      arrived.push(scene.add(new Counter()))
      throw new Error('A cena "fase3" não está na lista de cenas do projeto.json.')
    })
    game.start()
    clock.frame()
    game.goToScene('fase3')
    clock.frame()

    expect(errors).toHaveLength(1)
    expect(errors[0].place).toBe('ao trocar para a cena "fase3"')
    expect(errors[0].message).toContain('projeto.json')

    // A cena velha é a cena do jogo, com as entidades dela vivas e sem onDestroy nenhum.
    expect(game.scene).toBe(old)
    expect(game.sceneName).toBe('menu')
    expect(old.entities).toEqual([oldEntity])
    expect(oldEntity.alive).toBe(true)
    expect(oldEntity.destroyed).toBe(0)
    // E a cena nova, meio povoada, é descartada sem onDestroy: ninguém nela recebeu onStart.
    expect(arrived[0].destroyed).toBe(0)
    // Nada do desmonte aconteceu: nem calar o som, nem soltar a câmera da cena velha.
    expect(silence).not.toHaveBeenCalled()
    expect(game.camera.following).toBe(oldEntity)
    expect(game.camera.bounds).toEqual({ x: 0, y: 0, width: 640, height: 480 })

    // Jogável: os quadros seguintes continuam dando passo à cena velha, e o erro não volta.
    const updates = oldEntity.updates
    clock.frame(2)
    expect(oldEntity.updates).toBe(updates + 2)
    expect(errors).toHaveLength(1)
    expect(game.loop.isRunning).toBe(true)
  })

  test('depois da troca que falhou, restartScene recarrega a cena velha', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place) => errors.push(place),
    })
    const oldEntity = game.scene.add(new Counter())
    const loaded: string[] = []

    game.setSceneLoader((name, scene) => {
      if (name === 'fase3') throw new Error('bum: esta cena não existe')
      loaded.push(name)
      scene.add(new Counter())
    })
    game.start()
    game.goToScene('fase3')
    clock.frame()

    // O nome que falhou não fica grudado no jogo: é a cena velha que recomeça.
    game.restartScene()
    clock.frame()

    expect(loaded).toEqual(['menu'])
    expect(game.sceneName).toBe('menu')
    expect(game.scene.entities).toHaveLength(1)
    // E agora sim a cena velha foi desmontada, porque a troca deu certo.
    expect(oldEntity.destroyed).toBe(1)
    expect(errors).toEqual(['ao trocar para a cena "fase3"'])
  })

  test('a troca que falha não mexe a câmera que a cena velha posicionou na mão', () => {
    const clock = fakeClock()
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: () => {},
    })

    game.camera.centerOn(500, 400)
    const x = game.camera.x
    const y = game.camera.y

    game.setSceneLoader(() => {
      // O carregador da cena nova mira a câmera e só então falha.
      game.camera.centerOn(0, 0)
      throw new Error('bum: esta cena não existe')
    })
    game.start()
    game.goToScene('fase3')
    clock.frame()

    expect(game.camera.x).toBe(x)
    expect(game.camera.y).toBe(y)
  })

  test('a troca que falha não despausa o jogo que estava pausado', () => {
    const clock = fakeClock()
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: () => {},
    })
    const oldEntity = game.scene.add(new Counter())

    game.setSceneLoader(() => {
      throw new Error('bum: esta cena não existe')
    })
    game.start()
    game.pause()
    game.goToScene('fase3')
    clock.frame()

    // A pausa era da cena velha, e o jogo continuou nela: despausar aqui soltaria um
    // jogo que o jogador parou, com a tela de pausa na frente.
    expect(game.isPaused).toBe(true)
    expect(game.scene.entities).toEqual([oldEntity])
    expect(oldEntity.updates).toBe(0)
  })

  test('onDestroy que lança no desmonte não cancela a troca nem repete o onDestroy', () => {
    const clock = fakeClock()
    const errors: { place: string; message: string }[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place, error) => errors.push({ place, message: String(error) }),
    })
    const old = game.scene
    const broken = old.add(new BrokenDestroyer())
    const arrived: Counter[] = []

    game.setSceneLoader((_name, scene) => {
      arrived.push(scene.add(new Counter()))
    })
    game.start()
    game.goToScene('fase')
    clock.frame()

    // Quem falhou foi o desmonte da cena velha, e o erro diz isso em vez de culpar a troca.
    expect(errors.map((entry) => entry.place)).toEqual(['ao desmontar a cena "menu"'])
    // A troca não se perde: a cena velha já estava sendo desmontada e não dá para voltar a ela.
    expect(game.scene).not.toBe(old)
    expect(game.sceneName).toBe('fase')
    expect(arrived).toHaveLength(1)
    expect(arrived[0].updates).toBe(1)

    clock.frame()
    // O quadro seguinte é da cena nova, e a cena velha não recebe mais passo nenhum: sem isto,
    // o onDestroy que falhou era chamado de novo pelo sweep da cena que ficou pela metade.
    expect(arrived[0].updates).toBe(2)
    expect(broken.destroyed).toBe(1)
    expect(errors).toHaveLength(1)
  })
})

describe('a pausa e as bordas do teclado', () => {
  test('tecla apertada durante a pausa não vale no primeiro passo depois do resume', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), keys: { pausar: ['KeyP'] } })
    const pauser = game.scene.add(new Pauser())

    game.start()
    // Quem pausa é de fora do passo, como a barra do editor, e congela a entidade comum.
    game.pause()
    pressKey(game.input, 'KeyP')
    clock.frame()

    expect(game.isPaused).toBe(true)
    expect(pauser.updates).toBe(0)

    // O jogador aperta P mais vezes com o jogo parado. A entidade comum não roda, então
    // ninguém limpa a borda: ela fica guardada no Input até alguém despausar.
    pressKey(game.input, 'KeyP')
    pressKey(game.input, 'KeyP')
    clock.frame()
    expect(pauser.updates).toBe(0)

    game.resume()
    clock.frame()

    expect(game.isPaused).toBe(false)
    // O passo aconteceu, e nele a tecla da pausa não contou: sem isto o jogo pausava de
    // novo no instante do resume, e o jogador não conseguia voltar a jogar.
    expect(pauser.updates).toBe(1)
    expect(pauser.pauses).toBe(0)
  })

  test('a tecla apertada na pausa não vai para a cena que a troca abre', () => {
    const clock = fakeClock()
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      keys: { pausar: ['KeyP'] },
    })
    const arrived: Pauser[] = []

    game.setSceneLoader((_name, scene) => {
      arrived.push(scene.add(new Pauser()))
    })
    game.start()
    game.pause()
    pressKey(game.input, 'KeyP')
    game.goToScene('fase')
    clock.frame()

    expect(game.sceneName).toBe('fase')
    expect(game.isPaused).toBe(false)
    expect(arrived[0].updates).toBe(1)
    expect(arrived[0].pauses).toBe(0)

    clock.frame()
    expect(arrived[0].updates).toBe(2)
    expect(arrived[0].pauses).toBe(0)
  })

  test('pause() no meio do passo não esconde a tecla de quem ainda vai receber update', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), keys: { pausar: ['KeyP'] } })
    const pauser = game.scene.add(new Pauser())
    const watcher = game.scene.add(new Watcher())
    game.scene.add(new Bystander())

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()

    // A borda vale o passo inteiro: limpá-la na pausa faria a tecla depender da ordem
    // das entidades, e quem viesse depois de quem pausou nunca a veria.
    expect(pauser.pauses).toBe(1)
    expect(watcher.seen).toBe(1)
    expect(game.isPaused).toBe(true)
  })

  test('resume() com o jogo andando não esconde a tecla do resto do passo', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), keys: { pausar: ['KeyP'] } })

    // A ordem importa: quem chama resume() recebe update antes de quem lê a tecla.
    game.scene.add(new Resumer())
    const watcher = game.scene.add(new Watcher())

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()

    expect(game.isPaused).toBe(false)
    expect(watcher.seen).toBe(1)
  })
})

describe('a pausa na cena', () => {
  test('o menu de pausa despausa sozinho, e no meio a entidade comum para de receber update', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), keys: { pausar: ['KeyP'] } })
    const counter = game.scene.add(new Counter())
    const menu = game.scene.add(new PauseMenu())

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()
    releaseKey(game.input, 'KeyP')

    // Pausou no meio do passo: este passo foi inteiro, e o seguinte já é congelado.
    expect(game.isPaused).toBe(true)
    expect(counter.updates).toBe(1)

    clock.frame(3)
    expect(counter.updates).toBe(1)
    expect(menu.updates).toBe(4)

    pressKey(game.input, 'KeyP')
    clock.frame()
    releaseKey(game.input, 'KeyP')
    expect(game.isPaused).toBe(false)
    expect(counter.updates).toBe(1)

    clock.frame()
    expect(counter.updates).toBe(2)
  })

  test('script que pausa sem ninguém com runsWhilePaused é desfeito, com o motivo', () => {
    const clock = fakeClock()
    const errors: { place: string; message: string }[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      keys: { pausar: ['KeyP'] },
      onError: (place, error) => errors.push({ place, message: String(error) }),
    })
    const pauser = game.scene.add(new Pauser())

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()

    expect(pauser.pauses).toBe(1)
    expect(game.isPaused).toBe(false)
    expect(errors.map((entry) => entry.place)).toEqual(['ao pausar o jogo'])
    expect(errors[0].message).toContain('nenhuma entidade tem runsWhilePaused = true')
    expect(errors[0].message).toContain(
      'Marque a entidade do menu de pausa com runsWhilePaused = true, ou mostre na HUD um botão que chame game.resume().',
    )

    clock.frame()
    expect(pauser.updates).toBe(2)
    expect(errors).toHaveLength(1)
  })

  test('game.pause() de fora do passo nunca é recusado', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({ canvas: fakeCanvas(), onError: (place) => errors.push(place) })
    const counter = game.scene.add(new Counter())

    game.start()
    game.pause()
    clock.frame(2)

    expect(game.isPaused).toBe(true)
    expect(counter.updates).toBe(0)
    expect(errors).toEqual([])
  })

  test('pausar e pôr o menu de pausa na cena no mesmo passo não é recusado', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({ canvas: fakeCanvas(), onError: (place) => errors.push(place) })
    game.scene.add(new PauseAndAddMenu())

    game.start()
    clock.frame()

    expect(game.isPaused).toBe(true)
    expect(errors).toEqual([])
  })

  test('pausar e trocar de cena no mesmo passo não é recusado, e a cena nova nasce despausada', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place) => errors.push(place),
    })
    const arrived: Counter[] = []
    game.scene.add(new PauseAndLeave())
    game.setSceneLoader((_name, scene) => {
      arrived.push(scene.add(new Counter()))
    })

    game.start()
    clock.frame(2)

    expect(game.sceneName).toBe('fase')
    expect(game.isPaused).toBe(false)
    expect(arrived[0].updates).toBeGreaterThan(0)
    expect(errors).toEqual([])
  })

  test('pausar e trocar para uma cena recusada despausa a velha no passo seguinte', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place) => errors.push(place),
    })
    game.scene.add(new PauseAndLeave())
    game.setSceneLoader(() => {
      throw new Error('bum: esta cena não existe')
    })

    game.start()
    clock.frame()

    // A conferência esperou a troca, e a troca falhou: a cena velha segue pausada por ora.
    expect(game.isPaused).toBe(true)
    expect(errors).toEqual(['ao trocar para a cena "fase"'])

    clock.frame()
    expect(game.isPaused).toBe(false)
    expect(errors).toEqual(['ao trocar para a cena "fase"', 'ao pausar o jogo'])
  })

  test('onDestroy que pausa durante a troca, sem menu na cena nova, é recusado no primeiro passo dela', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'fase',
      onError: (place) => errors.push(place),
    })
    game.scene.add(new PauseOnDestroyRestarter())
    game.setSceneLoader((_name, scene) => {
      scene.add(new Counter())
    })

    game.start()
    clock.frame(2)

    expect(game.isPaused).toBe(false)
    expect(errors).toEqual(['ao pausar o jogo'])
  })

  test('carregador que põe o menu e pausa a cena nova deixa a pausa de pé', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'menu',
      onError: (place) => errors.push(place),
    })
    game.scene.add(new Leaver())
    game.setSceneLoader((_name, scene) => {
      scene.add(new Bystander())
      game.pause()
    })

    game.start()
    clock.frame(4)

    expect(game.isPaused).toBe(true)
    expect(errors).toEqual([])
  })

  test('o menu que se destrói com o jogo pausado, sem resume, é recusado no passo seguinte', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      keys: { pausar: ['KeyP'] },
      onError: (place) => errors.push(place),
    })
    game.scene.add(new PauseThenVanish('destroy'))

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()
    releaseKey(game.input, 'KeyP')
    expect(game.isPaused).toBe(true)
    expect(errors).toEqual([])

    clock.frame()
    expect(game.isPaused).toBe(false)
    expect(errors).toEqual(['ao pausar o jogo'])
  })

  test('o menu que deixa de ter runsWhilePaused com o jogo pausado é recusado no passo seguinte', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      keys: { pausar: ['KeyP'] },
      onError: (place) => errors.push(place),
    })
    game.scene.add(new PauseThenVanish('stop-running'))

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()
    releaseKey(game.input, 'KeyP')
    expect(game.isPaused).toBe(true)

    clock.frame()
    expect(game.isPaused).toBe(false)
    expect(errors).toEqual(['ao pausar o jogo'])
  })

  test('pausa de fora com um menu que depois morre nunca é recusada', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({ canvas: fakeCanvas(), onError: (place) => errors.push(place) })
    game.scene.add(new MortalBystander())

    game.start()
    game.pause()
    clock.frame(3)

    expect(game.isPaused).toBe(true)
    expect(errors).toEqual([])
  })
})

describe('semente e save', () => {
  test('a mesma semente dá a mesma sequência em duas partidas', () => {
    const first = new Game({ canvas: fakeCanvas(), seed: 7 })
    const second = new Game({ canvas: fakeCanvas(), seed: 7 })

    const drawn = [first.random.next(), first.random.next(), first.random.next()]

    expect([second.random.next(), second.random.next(), second.random.next()]).toEqual(drawn)
  })

  test('o estado do sorteio vai ao save, e abrir de novo continua a sequência', () => {
    // O stop() chama cancelAnimationFrame, que em node só existe pelo relógio falso.
    fakeClock()
    const disk = fakeStorage()
    const first = new Game({ canvas: fakeCanvas(), seed: 7, save: disk.storage })

    first.random.next()
    first.random.next()
    // Grava o estado de agora, depois de dois sorteios.
    first.stop()
    const expected = first.random.next()

    expect(typeof disk.values['stealthy.random']).toBe('number')

    const again = new Game({ canvas: fakeCanvas(), seed: 7, save: disk.storage })

    expect(again.random.next()).toBe(expected)
  })

  test('jogo que nunca sorteia não toca o save', () => {
    const clock = fakeClock()
    const disk = fakeStorage()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu', save: disk.storage })

    game.setSceneLoader((_name, scene) => {
      scene.add(new Counter())
    })
    game.scene.add(new Counter())
    game.start()
    clock.frame(2)
    game.goToScene('fase')
    clock.frame()
    clock.frame()
    game.stop()

    // Jogo exportado que não usa save nem sorteio não pode criar arquivo no disco de quem joga.
    expect(disk.log.writes).toBe(0)
    expect(disk.values).toEqual({})
  })

  test('um "novo jogo" com save.clear() não ressuscita o estado do sorteio', () => {
    const clock = fakeClock()
    const disk = fakeStorage()
    const game = new Game({
      canvas: fakeCanvas(),
      seed: 7,
      sceneName: 'menu',
      save: disk.storage,
    })

    game.setSceneLoader(() => {})
    game.start()
    game.random.next()
    game.goToScene('fase')
    clock.frame()

    expect(typeof disk.values['stealthy.random']).toBe('number')

    game.save.clear()
    game.random.next()
    game.goToScene('menu')
    clock.frame()
    game.stop()

    expect('stealthy.random' in disk.values).toBe(false)

    // E a partida seguinte recomeça na semente, em vez de continuar a sequência da antiga.
    const again = new Game({ canvas: fakeCanvas(), seed: 7, save: disk.storage })
    const fresh = new Game({ canvas: fakeCanvas(), seed: 7 })

    expect(again.random.next()).toBe(fresh.random.next())
  })

  test('save sem estado guardado começa na semente', () => {
    const disk = fakeStorage({ outra: 'coisa' })
    const game = new Game({ canvas: fakeCanvas(), seed: 7, save: disk.storage })
    const clean = new Game({ canvas: fakeCanvas(), seed: 7 })

    expect(game.random.next()).toBe(clean.random.next())
  })
})

describe('encerrar o jogo', () => {
  test('quit chama o gancho de quem hospeda, e não para o laço por conta própria', () => {
    const clock = fakeClock()
    let asked = 0
    const game = new Game({ canvas: fakeCanvas(), onQuit: () => asked++ })

    game.start()
    game.quit()

    expect(asked).toBe(1)
    expect(game.loop.isRunning).toBe(true)

    clock.frame()
    expect(clock.hasFrame()).toBe(true)
  })

  test('sem gancho, quit para o jogo', () => {
    fakeClock()
    const game = new Game({ canvas: fakeCanvas() })

    game.start()
    game.quit()

    expect(game.loop.isRunning).toBe(false)
  })

  test('quit grava o save antes de devolver o controle', () => {
    const disk = fakeStorage()
    let savedAtQuit: SaveValue | undefined
    const game = new Game({
      canvas: fakeCanvas(),
      seed: 7,
      save: disk.storage,
      onQuit: () => {
        savedAtQuit = disk.values['stealthy.random']
      },
    })

    game.random.next()
    game.quit()

    expect(savedAtQuit).toBe(game.random.getState())
  })

  test('gancho que lança não derruba o jogo, e o erro chega em pt-BR', () => {
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      onQuit: () => {
        throw new Error('o gancho falhou')
      },
      onError: (place) => errors.push(place),
    })

    expect(() => game.quit()).not.toThrow()
    expect(errors).toEqual(['ao encerrar o jogo'])
  })
})

describe('a alça que a entidade usa', () => {
  test('entity.game pausa, despausa e diz se está pausado', () => {
    const game = new Game({ canvas: fakeCanvas() })
    const entity = game.scene.add(new Counter())

    expect(entity.game.isPaused).toBe(false)

    entity.game.pause()
    expect(game.isPaused).toBe(true)

    entity.game.resume()
    expect(game.isPaused).toBe(false)
  })

  test('a cena nova também recebe a alça do mesmo jogo', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    const arrived: Scene[] = []

    game.setSceneLoader((_name, scene) => {
      arrived.push(scene)
    })
    game.start()
    game.goToScene('fase')
    clock.frame()

    expect(arrived[0].game).toBe(game)
    expect(arrived[0].input).toBe(game.input)
    expect(arrived[0].save).toBe(game.save)
    expect(arrived[0].sound).toBe(game.sound)
  })
})

describe('o jogo sobre o dublê de canvas', () => {
  test('nasce com laço parado e com o contexto já nas mãos do renderizador', () => {
    const { canvas, context } = recordingCanvas()
    const game = new Game({ canvas })

    expect(game.loop.isRunning).toBe(false)
    expect(game.scene.entities).toHaveLength(0)
    // O Renderer desliga a suavização no construtor: é a marca de que recebeu este contexto.
    expect(context.imageSmoothingEnabled).toBe(false)
  })

  test('start() não anda sozinho: só pede o primeiro quadro', () => {
    const clock = fakeClock()
    const { canvas, drawCalls } = recordingCanvas()
    const game = new Game({ canvas })
    const ticker = game.scene.add(new Ticker())

    game.start()

    expect(game.loop.isRunning).toBe(true)
    expect(clock.hasFrame()).toBe(true)
    expect(ticker.steps).toBe(0)
    expect(drawCalls).toHaveLength(0)
  })
})

describe('um quadro do laço', () => {
  test('um quadro de 60hz dá exatamente um passo, desenha e pede o próximo', () => {
    const clock = fakeClock()
    const { canvas, drawCalls } = recordingCanvas()
    const game = new Game({ canvas })
    const ticker = game.scene.add(new Ticker())

    game.start()
    clock.frame()

    expect(ticker.steps).toBe(1)
    expect(ticker.seconds).toBeCloseTo(FIXED_STEP)
    expect(drawCalls).toContain('clearRect')
    expect(clock.hasFrame()).toBe(true)
  })

  test('quadro curto não paga passo, e o troco paga no quadro seguinte', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const ticker = game.scene.add(new Ticker())

    game.start()
    // Meio passo não paga passo nenhum, e o que sobrou fica guardado para o quadro seguinte.
    clock.frame(0.5)
    expect(ticker.steps).toBe(0)

    clock.frame(0.5)
    expect(ticker.steps).toBe(1)
  })

  test('quadro que voltou do segundo plano paga todos os passos que cabem nele', () => {
    const clock = fakeClock()
    const { canvas, drawCalls } = recordingCanvas()
    const game = new Game({ canvas })
    const ticker = game.scene.add(new Ticker())

    game.start()
    // Um segundo inteiro parado, como quem volta de um alt-tab: 60 passos de atraso.
    clock.frame(60)

    // MAX_FRAME_TIME corta o quadro em 0.25s, que o passo de 1/60 divide em 15.
    expect(ticker.steps).toBe(15)
    expect(drawCalls).toContain('clearRect')
    expect(clock.hasFrame()).toBe(true)
  })

  test('avisa quem se inscreveu, uma vez por quadro', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    let notices = 0
    const unsubscribe = game.subscribe(() => {
      notices++
    })

    game.start()
    clock.frame()
    clock.frame()
    expect(notices).toBe(2)

    unsubscribe()
    clock.frame()
    expect(notices).toBe(2)
  })

  test('o save mexido no passo é gravado uma vez, depois do quadro', () => {
    const clock = fakeClock()
    const disk = fakeStorage()
    const game = new Game({ canvas: fakeCanvas(), save: disk.storage })
    game.scene.add(new Scorer())

    game.start()
    clock.frame(3)

    // Três passos mexeram no save, e o disco foi tocado uma vez só, depois do quadro.
    expect(disk.log.writes).toBe(1)
    expect(disk.values).toEqual({ pontos: 3 })
  })
})

describe('parar o jogo', () => {
  test('stop() para o laço e ele deixa de pedir quadro', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const ticker = game.scene.add(new Ticker())

    game.start()
    clock.frame()
    game.stop()

    expect(game.loop.isRunning).toBe(false)
    expect(clock.hasFrame()).toBe(false)
    expect(ticker.steps).toBe(1)
  })

  test('stop() grava o que faltava do save', () => {
    // O stop() chama cancelAnimationFrame, que em node só existe pelo relógio falso.
    fakeClock()
    const disk = fakeStorage()
    const game = new Game({ canvas: fakeCanvas(), save: disk.storage })

    game.save.set('recorde', 7)
    expect(disk.log.writes).toBe(0)

    game.stop()
    expect(disk.log.writes).toBe(1)
    expect(disk.values).toEqual({ recorde: 7 })
  })
})

describe('erro dentro do quadro não mata o laço', () => {
  test('script que lança vira linha de console, e o laço segue pedindo quadro', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    game.scene.add(new Broken())
    const ticker = game.scene.add(new Ticker())

    game.start()
    expect(() => clock.frame()).not.toThrow()

    expect(clock.hasFrame()).toBe(true)
    expect(errors).toHaveBeenCalledTimes(1)
    expect(String(errors.mock.calls[0][0])).toContain('Erro no passo do jogo')
    // O preço, assumido: o resto do passo se perde e o erro de quem programa vira console.
    expect(ticker.steps).toBe(0)

    clock.frame()
    expect(clock.hasFrame()).toBe(true)
    expect(errors).toHaveBeenCalledTimes(2)
  })

  test('valor que não cabe no save não derruba o laço', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    game.scene.add(new BadSaver())

    game.start()
    expect(() => clock.frame()).not.toThrow()

    expect(clock.hasFrame()).toBe(true)
    // O throw de save.set continua onde estava: nada foi guardado.
    expect(game.save.has('media')).toBe(false)
    const thrown = errors.mock.calls[0][1] as Error
    expect(thrown.message).toContain('o valor deveria ser')
  })

  test('save que falha ao gravar não derruba o laço, e a mudança não se perde', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const disk = failingOnceStorage()
    const game = new Game({ canvas: fakeCanvas(), save: disk.storage })
    game.scene.add(new Scorer())

    game.start()
    expect(() => clock.frame()).not.toThrow()

    expect(clock.hasFrame()).toBe(true)
    expect(disk.log.writes).toBe(0)
    expect(String(errors.mock.calls[0][0])).toContain('Erro ao gravar o save')

    clock.frame()
    expect(disk.log.writes).toBe(1)
    expect(disk.values).toEqual({ pontos: 2 })
  })

  test('inscrito que lança não derruba o laço, e o save do quadro é gravado assim mesmo', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const disk = fakeStorage()
    const game = new Game({ canvas: fakeCanvas(), save: disk.storage })
    game.scene.add(new Scorer())
    game.subscribe(() => {
      throw new Error('bum: o inscrito lançou')
    })

    game.start()
    expect(() => clock.frame()).not.toThrow()

    expect(clock.hasFrame()).toBe(true)
    expect(String(errors.mock.calls[0][0])).toContain('Erro ao avisar quem observa o jogo')
    // O inscrito lançou depois do passo, mas antes do save: o quadro grava do mesmo jeito.
    expect(disk.log.writes).toBe(1)
    expect(disk.values).toEqual({ pontos: 1 })

    clock.frame()
    expect(clock.hasFrame()).toBe(true)
    expect(errors).toHaveBeenCalledTimes(2)
  })

  test('com onError, o erro vai para quem o jogo indicou, e não para o console', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const places: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      onError: (place) => {
        places.push(place)
      },
    })
    game.scene.add(new Broken())

    game.start()
    clock.frame()

    expect(places).toEqual(['no passo do jogo'])
    expect(errors).not.toHaveBeenCalled()
  })

  test('a tecla recém-pressionada deixa de ser "recém" mesmo no passo que lançou', () => {
    quietConsole()
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), keys: { acao: ['Space'] } })
    game.scene.add(new Broken())

    game.start()
    pressKey(game.input, 'Space')
    expect(game.input.wasPressed('acao')).toBe(true)

    expect(() => clock.frame()).not.toThrow()

    // endStep() mora no finally do passo: sem isso, a tecla continuaria "recém" para sempre.
    expect(game.input.wasPressed('acao')).toBe(false)
  })
})

describe('quem recebe os erros também pode falhar', () => {
  test('onError que lança não derruba o laço, e o save do quadro é gravado assim mesmo', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const disk = fakeStorage()
    const game = new Game({
      canvas: fakeCanvas(),
      save: disk.storage,
      onError: () => {
        throw new Error('bum: o painel que mostra o erro quebrou')
      },
    })
    game.scene.add(new Scorer())
    game.scene.add(new Broken())

    game.start()
    expect(() => clock.frame()).not.toThrow()

    // O onError é chamado de dentro do catch: sem borda, a exceção dele saltaria o pedido
    // do próximo quadro e mataria o laço, que é justamente o que a borda existe para evitar.
    expect(clock.hasFrame()).toBe(true)
    expect(disk.log.writes).toBe(1)
    expect(disk.values).toEqual({ pontos: 1 })
    expect(String(errors.mock.calls[0][0])).toContain('Erro em quem recebe os erros do jogo')
    // O erro original não se perde quando o canal dele falha: volta a sair pelo console.
    expect(String(errors.mock.calls[1][0])).toContain('Erro no passo do jogo')
  })

  test('onError que para o jogo não reentra quando o save do desmonte também falha', () => {
    const errors = quietConsole()
    const clock = fakeClock()
    const places: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      save: alwaysFailingStorage(),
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
    expect(() => clock.frame()).not.toThrow()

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
    const clock = fakeClock()
    const { canvas, drawCalls } = recordingCanvas()
    const places: string[] = []
    const game = new Game({
      canvas,
      save: alwaysFailingStorage(),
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
    expect(() => clock.frame(60)).not.toThrow()

    // O passo 1 parou o jogo; os 14 restantes seriam quatorze linhas iguais no console.
    expect(broken.tries).toBe(1)
    // Nem desenho nem afterFrame depois do stop(): o save de depois do quadro nem é tentado,
    // e é por isso que 'ao gravar o save, depois do quadro' não aparece aqui.
    expect(drawCalls).toHaveLength(0)
    expect(places).toEqual(['no passo do jogo'])
    expect(clock.hasFrame()).toBe(false)
    expect(errors).toHaveBeenCalledTimes(1)
  })
})

/** Quem desenha a HUD, de mentira: anota cada chamada e guarda o onPress de cada botão. */
function recordingHost() {
  const calls: string[] = []
  const presses: (() => void)[] = []
  let next = 0
  const host: HudHost = {
    create: (kind, props, onPress) => {
      presses.push(onPress)
      calls.push(`create:${kind}:${props.text ?? ''}`)
      return next++
    },
    setText: (node, text) => calls.push(`setText:${String(node)}:${text}`),
    setVisible: (node, visible) => calls.push(`setVisible:${String(node)}:${visible}`),
    setEnabled: (node, enabled) => calls.push(`setEnabled:${String(node)}:${enabled}`),
    moveTo: (node, x, y) => calls.push(`moveTo:${String(node)}:${x},${y}`),
    remove: (node) => calls.push(`remove:${String(node)}`),
  }
  return { host, calls, presses }
}

/** Cria um rótulo ao ser desmontada: a HUD que nasce no desmonte da cena velha. */
class LabelOnDestroy extends Entity {
  onDestroy(): void {
    this.game.hud.label({ text: 'adeus' })
  }
}

describe('a HUD do script', () => {
  test('sem quem desenhe, a HUD não lança e o jogo anda', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const hero = game.scene.add(new Entity())

    expect(() => {
      game.hud.label({ text: 0 }).text(1)
      game.hud.button({ text: 'Ir', onClick: () => {} }).disable()
      game.hud.anchor(hero, { text: 'você' })
      game.start()
      clock.frame(2)
      game.stop()
    }).not.toThrow()
  })

  test('o clique com o jogo pausado chega ao onClick no passo seguinte, nunca dentro do onPress', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const { host, presses } = recordingHost()
    game.setHudHost(host)
    const seenPaused: boolean[] = []
    game.hud.button({
      text: 'Continuar',
      onClick: () => {
        seenPaused.push(game.isPaused)
        game.resume()
      },
    })

    game.start()
    game.pause()
    clock.frame()

    presses[0]()
    expect(seenPaused).toEqual([])

    clock.frame()
    expect(seenPaused).toEqual([true])
    expect(game.isPaused).toBe(false)
  })

  test('botão desligado não enfileira o clique', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const { host, presses } = recordingHost()
    game.setHudHost(host)
    const onClick = vi.fn()
    game.hud.button({ text: 'Ir', onClick }).disable()

    game.start()
    presses[0]()
    clock.frame(2)

    expect(onClick).not.toHaveBeenCalled()
  })

  test('onClick que lança vira erro com o lugar, e o jogo segue', () => {
    const clock = fakeClock()
    const places: string[] = []
    const game = new Game({ canvas: fakeCanvas(), onError: (place) => places.push(place) })
    const { host, presses } = recordingHost()
    game.setHudHost(host)
    const ticker = game.scene.add(new Ticker())
    game.hud.button({
      text: 'Ir',
      onClick: () => {
        throw new Error('bum: this.nada.x no clique')
      },
    })

    game.start()
    presses[0]()
    clock.frame()

    expect(places).toEqual(['no clique de um botão da HUD'])
    expect(ticker.steps).toBe(1)
    expect(clock.hasFrame()).toBe(true)
  })

  test('a troca de cena limpa a HUD, inclusive a do desmonte, e descarta os cliques velhos', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas(), sceneName: 'menu' })
    const { host, calls, presses } = recordingHost()
    game.setHudHost(host)
    game.setSceneLoader(() => {})
    game.scene.add(new LabelOnDestroy())
    const onClick = vi.fn()
    game.hud.button({ text: 'Jogar', onClick })

    game.start()
    presses[0]()
    game.goToScene('fase')
    clock.frame()

    expect(onClick).not.toHaveBeenCalled()
    expect(calls).toEqual(['create:button:Jogar', 'create:label:adeus', 'remove:0', 'remove:1'])
  })

  test('o carregador que falha não limpa a HUD da cena que ficou', () => {
    const clock = fakeClock()
    const places: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      sceneName: 'fase',
      onError: (place) => places.push(place),
    })
    const { host, calls } = recordingHost()
    game.setHudHost(host)
    game.setSceneLoader(() => {
      throw new Error('A cena "nada" não existe.')
    })
    const lives = game.hud.label({ text: 'Vidas: 3' })

    game.start()
    game.goToScene('nada')
    clock.frame()
    lives.text('Vidas: 2')

    expect(places).toEqual(['ao trocar para a cena "nada"'])
    expect(calls).toEqual(['create:label:Vidas: 3', 'setText:0:Vidas: 2'])
  })

  test('a âncora só chama moveTo quando a posição muda', () => {
    const clock = fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const { host, calls } = recordingHost()
    game.setHudHost(host)
    const hero = game.scene.add(new Entity(30, 20))
    game.hud.anchor(hero, { text: 'você', offsetY: -8 })

    game.start()
    clock.frame()
    clock.frame()
    expect(calls).toEqual(['create:anchor:você', 'moveTo:0:30,12'])

    hero.x = 31
    clock.frame()
    expect(calls).toEqual(['create:anchor:você', 'moveTo:0:30,12', 'moveTo:0:31,12'])
  })

  test('script que pausa com um botão visível e ligado como única saída não é desfeito', () => {
    const clock = fakeClock()
    const errors: string[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      keys: { pausar: ['KeyP'] },
      onError: (place) => errors.push(place),
    })
    const { host, presses } = recordingHost()
    game.setHudHost(host)
    game.scene.add(new Pauser())
    game.hud.button({ text: 'Continuar', onClick: () => game.resume() })

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()
    releaseKey(game.input, 'KeyP')
    clock.frame(2)

    expect(game.isPaused).toBe(true)
    expect(errors).toEqual([])

    presses[0]()
    clock.frame()
    expect(game.isPaused).toBe(false)
  })

  test('com o botão escondido, a pausa sem saída é desfeita com o motivo', () => {
    const clock = fakeClock()
    const errors: { place: string; message: string }[] = []
    const game = new Game({
      canvas: fakeCanvas(),
      keys: { pausar: ['KeyP'] },
      onError: (place, error) => errors.push({ place, message: String(error) }),
    })
    const { host } = recordingHost()
    game.setHudHost(host)
    game.scene.add(new Pauser())
    game.hud.button({ text: 'Continuar', onClick: () => game.resume() }).visible(false)

    game.start()
    pressKey(game.input, 'KeyP')
    clock.frame()

    expect(game.isPaused).toBe(false)
    expect(errors.map((entry) => entry.place)).toEqual(['ao pausar o jogo'])
    expect(errors[0].message).toContain('não há botão visível e ligado na HUD')
  })

  test('stop() limpa a HUD', () => {
    fakeClock()
    const game = new Game({ canvas: fakeCanvas() })
    const { host, calls } = recordingHost()
    game.setHudHost(host)
    game.hud.label({ text: 'a' })

    game.start()
    game.stop()

    expect(calls).toEqual(['create:label:a', 'remove:0'])
  })
})

/** O canvas falso que dispara eventos: mundo de 320x240 mostrado com ampliação 3, a 10,20 da página. */
function pointerCanvas() {
  const { context } = recordingCanvas()
  const cursorWrites: string[] = []
  const style = {
    set cursor(value: string) {
      cursorWrites.push(value)
    },
  }
  const canvas = Object.assign(new EventTarget(), {
    width: 320,
    height: 240,
    style,
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 960, height: 720 }),
    setPointerCapture: () => {},
  }) as unknown as HTMLCanvasElement
  return { canvas, cursorWrites }
}

/** Anda para a direita a cada passo e anota onde o ponteiro estava no mundo. */
class PointerWalker extends Entity {
  seen: number[][] = []

  update(): void {
    this.seen.push([this.input.pointer.x, this.input.pointer.y])
    this.x += 10
    this.y += 4
  }
}

describe('o ponteiro no mundo', () => {
  test('a tela com ampliação 3 mais a câmera do passo anterior, com a câmera andando', () => {
    const clock = fakeClock()
    const { canvas } = pointerCanvas()
    const game = new Game({ canvas })
    const walker = game.scene.add(new PointerWalker(0, 0))
    game.camera.follow(walker)

    // Tela 30,15: 90 e 45 pixels de CSS depois do canto do canvas.
    canvas.dispatchEvent(Object.assign(new Event('pointermove'), { button: -1, clientX: 10 + 90, clientY: 20 + 45 }))

    game.start()
    const cameraBefore: number[][] = []
    for (let i = 0; i < 3; i++) {
      cameraBefore.push([game.camera.x, game.camera.y])
      clock.frame()
    }

    expect(game.input.pointer.screenX).toBe(30)
    expect(game.input.pointer.screenY).toBe(15)
    expect(cameraBefore).toEqual([
      [0, 0],
      [-150, -116],
      [-140, -112],
    ])
    expect(walker.seen).toEqual([
      [30, 15],
      [-120, -101],
      [-110, -97],
    ])
  })
})

describe('o cursor do sistema', () => {
  test('esconder e mostrar escreve no estilo do canvas só quando o valor muda', () => {
    const { canvas, cursorWrites } = pointerCanvas()
    const game = new Game({ canvas })

    game.cursorVisible = true
    game.cursorVisible = false
    game.cursorVisible = false
    const entity = game.scene.add(new Counter())
    entity.game.cursorVisible = true
    entity.game.cursorVisible = true

    expect(cursorWrites).toEqual(['none', ''])
    expect(game.cursorVisible).toBe(true)
  })

  test('parar o jogo devolve a seta ao canvas', () => {
    fakeClock()
    const { canvas, cursorWrites } = pointerCanvas()
    const game = new Game({ canvas })

    game.cursorVisible = false
    game.start()
    game.stop()

    expect(cursorWrites).toEqual(['none', ''])
    expect(game.cursorVisible).toBe(true)
  })

  test('escondido, continua escondido na troca de cena', () => {
    const clock = fakeClock()
    const { canvas, cursorWrites } = pointerCanvas()
    const game = new Game({ canvas, sceneName: 'menu' })
    game.setSceneLoader(() => {})

    game.cursorVisible = false
    game.start()
    game.goToScene('fase')
    clock.frame()

    expect(game.sceneName).toBe('fase')
    expect(game.scene.game.cursorVisible).toBe(false)
    expect(cursorWrites).toEqual(['none'])
  })
})
