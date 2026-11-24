import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'

import { Entity, FIXED_STEP, Game, Input, Scene, TileMap, box } from '@/engine'
import { generate } from '@/blocks'
import { loadCompiler } from './compile'
import { ModuleRegistry } from './ModuleRegistry'

import type { EntityGame, HudHost } from '@/engine'
import type { BlockScript, Value } from '@/blocks'
import type { EntityMaker } from './load'

/**
 * Blocos de ponta a ponta: o que o gerador escreve passa pelo mesmo registro de
 * módulos de qualquer script, vira classe, e a classe se comporta dentro da cena.
 *
 * Mora em app/, e não em blocks/, porque blocks/ só pode depender da API pública da
 * engine. Quem junta blocos e o registro do editor é o editor.
 */

const number = (value: number): Value => ({ kind: 'number', value })
const axis = (negative: string, positive: string): Value => ({ kind: 'axis', negative, positive })
const times = (left: Value, right: Value): Value => ({ kind: 'multiply', left, right })

/** Um segundo de jogo, em passos fixos, sem supor quanto vale cada passo. */
const ONE_SECOND = Math.round(1 / FIXED_STEP)

const hero: BlockScript = {
  name: 'Heroi',
  variables: [{ name: 'moedas', value: 0 }],
  handlers: [
    {
      kind: 'update',
      body: [
        {
          kind: 'move',
          x: times(axis('left', 'right'), number(80)),
          y: times(axis('up', 'down'), number(80)),
        },
      ],
    },
    {
      kind: 'collide',
      target: 'Moeda',
      body: [
        { kind: 'changeVariable', name: 'moedas', by: number(1) },
        { kind: 'playSound', name: 'moeda' },
      ],
    },
  ],
}

/** A moeda não filtra: ela nunca se move, então só o herói chega a encostar nela. */
const coin: BlockScript = {
  name: 'Moeda',
  variables: [],
  handlers: [{ kind: 'collide', target: null, body: [{ kind: 'destroy' }] }],
}

/** Uma entrada que o teste controla. */
function heldInput(held: Set<string>) {
  return {
    isHeld: (action: string) => held.has(action),
    wasPressed: () => false,
    wasReleased: () => false,
    axis: (negative: string, positive: string) =>
      (held.has(positive) ? 1 : 0) - (held.has(negative) ? 1 : 0),
    pointer: { x: 0, y: 0, screenX: 0, screenY: 0, wheel: 0 as const, onScreen: false },
  }
}

function registryFor(...scripts: BlockScript[]): ModuleRegistry {
  return new ModuleRegistry(
    scripts.map((script) => ({ file: `scripts/${script.name}.ts`, source: generate(script) })),
  )
}

beforeAll(async () => {
  await loadCompiler()
})

describe('o código gerado roda', () => {
  test('compila sem nenhum problema', () => {
    expect(registryFor(hero, coin).check()).toEqual([])
  })

  test('o herói anda com o teclado', () => {
    const registry = registryFor(hero, coin)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker

    const held = new Set(['right'])
    const scene = new Scene(heldInput(held))
    const player = scene.add(new Heroi(100, 100))

    for (let i = 0; i < ONE_SECOND; i++) scene.update(FIXED_STEP)

    // 80 pixels por segundo, durante o tempo que os passos somaram.
    expect(player.x - 100).toBeCloseTo(80 * ONE_SECOND * FIXED_STEP, 0)
  })

  test('encostar na moeda conta um, toca o som, e a moeda some', () => {
    const registry = registryFor(hero, coin)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker
    const Moeda = registry.loadDefault('scripts/Moeda.ts') as EntityMaker

    const scene = new Scene()
    const play = vi.spyOn(scene.sound, 'play').mockImplementation(() => {})

    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number }
    const piece = scene.add(new Moeda(100, 100))

    scene.update(FIXED_STEP)

    expect(player.moedas).toBe(1)
    expect(play).toHaveBeenCalledWith('moeda')
    expect(piece.alive).toBe(false)
  })

  test('encostar em outra coisa não conta', () => {
    const registry = registryFor(hero, coin)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker

    const scene = new Scene()
    vi.spyOn(scene.sound, 'play').mockImplementation(() => {})

    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number }

    // Uma placa: colide, mas não é moeda.
    const sign = new Entity(100, 100)
    sign.hitbox = box(10, 10)
    scene.add(sign)

    scene.update(FIXED_STEP)

    expect(player.moedas).toBe(0)
    expect(sign.alive).toBe(true)
  })

  test('vários "quando encostar" no mesmo script compilam, e cada um responde ao seu', () => {
    const spike: BlockScript = { name: 'Espinho', variables: [], handlers: [] }
    const brave: BlockScript = {
      name: 'Heroi',
      variables: [
        { name: 'moedas', value: 0 },
        { name: 'vidas', value: 3 },
      ],
      handlers: [
        { kind: 'collide', target: 'Moeda', body: [{ kind: 'changeVariable', name: 'moedas', by: number(1) }] },
        { kind: 'collide', target: 'Espinho', body: [{ kind: 'changeVariable', name: 'vidas', by: number(-1) }] },
      ],
    }

    const registry = registryFor(brave, coin, spike)
    expect(registry.check()).toEqual([])

    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker
    const Espinho = registry.loadDefault('scripts/Espinho.ts') as EntityMaker

    const scene = new Scene()
    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number; vidas: number }
    scene.add(new Espinho(100, 100))

    scene.update(FIXED_STEP)

    expect(player.vidas).toBe(2)
    expect(player.moedas).toBe(0)
  })
})

describe('dois scripts que filtram um pelo outro', () => {
  test('rodam: é o jeito natural de montar em blocos', () => {
    // Cada um diz em quem encostou, e por isso os dois arquivos se importam. Num projeto
    // TypeScript comum isso funciona, e aqui também tem que funcionar.
    const coinThatFilters: BlockScript = {
      name: 'Moeda',
      variables: [],
      handlers: [{ kind: 'collide', target: 'Heroi', body: [{ kind: 'destroy' }] }],
    }

    const registry = registryFor(hero, coinThatFilters)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as EntityMaker
    const Moeda = registry.loadDefault('scripts/Moeda.ts') as EntityMaker

    const scene = new Scene()
    vi.spyOn(scene.sound, 'play').mockImplementation(() => {})

    const player = scene.add(new Heroi(100, 100)) as Entity & { moedas: number }
    const piece = scene.add(new Moeda(100, 100))

    scene.update(FIXED_STEP)

    expect(player.moedas).toBe(1)
    expect(piece.alive).toBe(false)
  })
})

describe('o jogo em blocos', () => {
  const door: BlockScript = {
    name: 'Porta',
    variables: [],
    handlers: [{ kind: 'collide', target: null, body: [{ kind: 'goToScene', scene: 'fase-2' }] }],
  }

  const spike: BlockScript = {
    name: 'Espinho',
    variables: [],
    handlers: [{ kind: 'collide', target: null, body: [{ kind: 'restartScene' }] }],
  }

  const menu: BlockScript = {
    name: 'Menu',
    variables: [],
    handlers: [
      {
        kind: 'update',
        body: [
          {
            kind: 'if',
            condition: { kind: 'key', action: 'confirmar', state: 'pressed' },
            body: [{ kind: 'goToScene', scene: 'fase-1' }],
            otherwise: [
              {
                kind: 'if',
                condition: { kind: 'key', action: 'sair', state: 'pressed' },
                body: [{ kind: 'quit' }],
                otherwise: [],
              },
            ],
          },
        ],
      },
    ],
  }

  function fakeGame() {
    return {
      isPaused: false,
      goToScene: vi.fn(),
      restartScene: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      quit: vi.fn(),
      hud: new Scene().game.hud,
      cursorVisible: true,
    } satisfies EntityGame
  }

  function pressedInput(pressed: Set<string>) {
    return { ...heldInput(new Set()), wasPressed: (action: string) => pressed.has(action) }
  }

  /** Uma entidade qualquer, na mesma posição, para o script encostar nela. */
  function touchedScene(game: EntityGame, Maker: EntityMaker) {
    const scene = new Scene(undefined, undefined, undefined, game)
    scene.add(new Maker(100, 100))
    const other = new Entity(100, 100)
    other.hitbox = box(10, 10)
    scene.add(other)
    return scene
  }

  test('compila sem nenhum problema', () => {
    expect(registryFor(door, spike, menu).check()).toEqual([])
  })

  test('encostar na porta vai para a outra cena', () => {
    const Porta = registryFor(door).loadDefault('scripts/Porta.ts') as EntityMaker
    const game = fakeGame()

    touchedScene(game, Porta).update(FIXED_STEP)

    expect(game.goToScene).toHaveBeenCalledTimes(1)
    expect(game.goToScene).toHaveBeenCalledWith('fase-2')
  })

  test('encostar no espinho recomeça a cena', () => {
    const Espinho = registryFor(spike).loadDefault('scripts/Espinho.ts') as EntityMaker
    const game = fakeGame()

    touchedScene(game, Espinho).update(FIXED_STEP)

    expect(game.restartScene).toHaveBeenCalled()
    expect(game.goToScene).not.toHaveBeenCalled()
  })

  describe('o menu', () => {
    function menuWith(pressed: Set<string>) {
      const Menu = registryFor(menu).loadDefault('scripts/Menu.ts') as EntityMaker
      const game = fakeGame()
      const scene = new Scene(pressedInput(pressed), undefined, undefined, game)
      scene.add(new Menu(0, 0))
      return { scene, game }
    }

    test('confirmar vai para a fase 1 e não encerra', () => {
      const { scene, game } = menuWith(new Set(['confirmar']))
      scene.update(FIXED_STEP)

      expect(game.goToScene).toHaveBeenCalledWith('fase-1')
      expect(game.quit).not.toHaveBeenCalled()
    })

    test('sair encerra o jogo e não troca de cena', () => {
      const { scene, game } = menuWith(new Set(['sair']))
      scene.update(FIXED_STEP)

      expect(game.quit).toHaveBeenCalledTimes(1)
      expect(game.goToScene).not.toHaveBeenCalled()
    })

    test('sem nada apertado, nada acontece', () => {
      const { scene, game } = menuWith(new Set())
      scene.update(FIXED_STEP)

      expect(game.goToScene).not.toHaveBeenCalled()
      expect(game.restartScene).not.toHaveBeenCalled()
      expect(game.quit).not.toHaveBeenCalled()
    })
  })
})

describe('a HUD em blocos', () => {
  const scoreboard: BlockScript = {
    name: 'Placar',
    variables: [{ name: 'pontos', value: 3 }],
    handlers: [
      { kind: 'update', body: [{ kind: 'showValue', name: 'pontos', value: { kind: 'variable', name: 'pontos' } }] },
    ],
  }

  const pauser: BlockScript = {
    name: 'Pausador',
    variables: [],
    handlers: [
      {
        kind: 'update',
        body: [
          {
            kind: 'if',
            condition: { kind: 'key', action: 'pausar', state: 'pressed' },
            body: [{ kind: 'pause' }],
            otherwise: [],
          },
        ],
      },
    ],
  }

  const resumer: BlockScript = {
    name: 'Retomada',
    variables: [],
    handlers: [{ kind: 'buttonClick', text: 'Continuar', body: [{ kind: 'resume' }] }],
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Relógio e requestAnimationFrame falsos: cada frame() roda um passo fixo do laço. */
  function stepper() {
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
    return () => {
      const callback = pending
      if (callback === null) throw new Error('O laço não pediu quadro nenhum.')
      pending = null
      now += FIXED_STEP * 1000 + 0.1
      callback(now)
    }
  }

  /** Uma HUD que só anota o texto de cada elemento e guarda o clique de cada botão. */
  function recordingHost() {
    const texts: string[] = []
    const presses: Record<string, () => void> = {}
    const host: HudHost = {
      create: (kind, props, onPress) => {
        const index = texts.push(props.text ?? '') - 1
        if (kind === 'button') presses[props.text ?? ''] = onPress
        return index
      },
      setText: (node, text) => {
        texts[node as number] = text
      },
      setVisible: () => {},
      setEnabled: () => {},
      moveTo: () => {},
      remove: () => {},
    }
    return { host, texts, presses }
  }

  function hudGame() {
    const registry = registryFor(scoreboard, pauser, resumer)
    const canvas = {
      getContext: () => ({
        fillStyle: '',
        strokeStyle: '',
        imageSmoothingEnabled: true,
        clearRect: () => {},
        save: () => {},
        restore: () => {},
        translate: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        drawImage: () => {},
      }),
      addEventListener: () => {},
      removeEventListener: () => {},
      setPointerCapture: () => {},
      style: {},
    } as unknown as HTMLCanvasElement
    const game = new Game({ canvas, keys: { pausar: ['KeyP'] } })
    const { host, texts, presses } = recordingHost()
    game.setHudHost(host)
    for (const name of ['Placar', 'Pausador', 'Retomada']) {
      const Maker = registry.loadDefault(`scripts/${name}.ts`) as EntityMaker
      game.scene.add(new Maker(0, 0))
    }
    return { game, texts, presses }
  }

  function pressKey(game: Game, code: string): void {
    const listening = game.input as unknown as { handleKeyDown: (event: Event) => void }
    listening.handleKeyDown({ code, repeat: false, preventDefault: () => {} } as unknown as Event)
  }

  test('compila sem nenhum problema', () => {
    expect(registryFor(scoreboard, pauser, resumer).check()).toEqual([])
  })

  test('o rótulo aparece, o botão é a saída da pausa e o clique despausa', () => {
    const step = stepper()
    const { game, texts, presses } = hudGame()
    game.start()
    step()

    expect(texts).toContain('pontos: 3')
    expect(typeof presses['Continuar']).toBe('function')

    pressKey(game, 'KeyP')
    step()
    expect(game.isPaused).toBe(true)

    // A conferência de saída roda a cada passo pausado: o botão visível a faz calar.
    step()
    step()
    expect(game.isPaused).toBe(true)

    presses['Continuar']()
    step()
    expect(game.isPaused).toBe(false)
  })
})

describe('o contato e a física em blocos', () => {
  const TILE = 16

  /** Sala de 10 colunas e 10 linhas, com parede em toda a borda. */
  function room(): Scene {
    const grid: number[][] = []
    for (let row = 0; row < 10; row++) {
      grid.push(Array.from({ length: 10 }, (_, col) => (row === 0 || row === 9 || col === 0 || col === 9 ? 1 : 0)))
    }
    const scene = new Scene()
    scene.add(new TileMap(grid, { tileSize: TILE }))
    return scene
  }

  const bullet: BlockScript = {
    name: 'Bala',
    variables: [],
    handlers: [
      {
        kind: 'update',
        body: [
          { kind: 'move', x: number(200), y: number(0) },
          {
            kind: 'if',
            condition: { kind: 'touching', side: 'any' },
            body: [{ kind: 'destroy' }],
            otherwise: [],
          },
        ],
      },
    ],
  }

  const faller: BlockScript = {
    name: 'Caixa',
    variables: [],
    handlers: [{ kind: 'physics', gravity: 900, maxFall: 600, friction: 0, bounce: 0 }],
  }

  const patroller: BlockScript = {
    name: 'Patrulha',
    variables: [{ name: 'direction', value: 1 }],
    handlers: [
      { kind: 'physics', gravity: 0, maxFall: 600, friction: 0, bounce: 0 },
      {
        kind: 'update',
        body: [
          { kind: 'setVelocity', axis: 'x', to: times({ kind: 'variable', name: 'direction' }, number(60)) },
          {
            kind: 'if',
            condition: { kind: 'touching', side: 'right' },
            body: [{ kind: 'setVariable', name: 'direction', to: number(-1) }],
            otherwise: [],
          },
        ],
      },
    ],
  }

  test('compilam sem nenhum problema', () => {
    expect(registryFor(bullet, faller, patroller).check()).toEqual([])
  })

  test('o projétil anda e some ao encostar na parede', () => {
    const Bala = registryFor(bullet).loadDefault('scripts/Bala.ts') as EntityMaker
    const scene = room()
    const shot = scene.add(new Bala(24, 40))
    shot.hitbox = box(4, 4, 0, 0)

    scene.update(FIXED_STEP)
    expect(shot.alive).toBe(true)

    for (let i = 0; i < ONE_SECOND; i++) scene.update(FIXED_STEP)
    expect(shot.alive).toBe(false)
  })

  test('quem tem física lê o contato do passo e vira na parede', () => {
    const Patrulha = registryFor(patroller).loadDefault('scripts/Patrulha.ts') as EntityMaker
    const scene = room()
    const walker = scene.add(new Patrulha(100, 40)) as Entity & { body: { velocityX: number } }
    walker.hitbox = box(8, 8, 0, 0)

    for (let i = 0; i < 3 * ONE_SECOND; i++) scene.update(FIXED_STEP)

    expect(walker.body.velocityX).toBe(-60)
    expect(walker.x).toBeLessThan(9 * TILE - 8)
  })

  test('a entidade com física cai e para no chão, com onGround', () => {
    const Caixa = registryFor(faller).loadDefault('scripts/Caixa.ts') as EntityMaker
    const scene = room()
    const crate = scene.add(new Caixa(40, 40)) as Entity & { body: { onGround: boolean; velocityY: number } }
    crate.hitbox = box(8, 8, 0, 0)

    scene.update(FIXED_STEP)
    expect(crate.body.onGround).toBe(false)

    for (let i = 0; i < 2 * ONE_SECOND; i++) scene.update(FIXED_STEP)
    expect(crate.y + 8).toBe(9 * TILE)
    expect(crate.body.onGround).toBe(true)
    expect(crate.body.velocityY).toBe(0)
  })
})

describe('o mouse em blocos', () => {
  /** Mundo de 320x180 mostrado com ampliação 3, a 10,20 do canto da página. */
  const RECT = { left: 10, top: 20, width: 960, height: 540 }

  /** Canvas falso que dispara eventos de verdade, como o do teste do Input. */
  function eventCanvas(): HTMLCanvasElement {
    return Object.assign(new EventTarget(), {
      width: 320,
      height: 180,
      getBoundingClientRect: () => RECT,
      setPointerCapture: () => {},
    }) as unknown as HTMLCanvasElement
  }

  function pointer(canvas: HTMLCanvasElement, type: string, worldX: number, worldY: number): void {
    canvas.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        button: type === 'pointermove' ? -1 : 0,
        buttons: type === 'pointerdown' ? 1 : 0,
        pointerId: 1,
        clientX: RECT.left + worldX * 3,
        clientY: RECT.top + worldY * 3,
      }),
    )
  }

  const button: BlockScript = {
    name: 'Botao',
    variables: [],
    handlers: [
      {
        kind: 'update',
        body: [
          {
            kind: 'if',
            condition: {
              kind: 'logic',
              operator: '&&',
              left: { kind: 'key', action: 'clicar', state: 'pressed' },
              right: { kind: 'underPointer' },
            },
            body: [{ kind: 'destroy' }],
            otherwise: [],
          },
        ],
      },
    ],
  }

  /** Uma cena com o botão em 100,100 (20x20) e um mouse em `pointerAt`; clica e dá um passo. */
  function clickAt(pointerAt: [number, number]) {
    const Botao = registryFor(button).loadDefault('scripts/Botao.ts') as EntityMaker
    const canvas = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'] }, canvas)
    const scene = new Scene(input)
    const target = scene.add(new Botao(100, 100))
    target.hitbox = box(20, 20, 0, 0)

    pointer(canvas, 'pointermove', pointerAt[0], pointerAt[1])
    pointer(canvas, 'pointerdown', pointerAt[0], pointerAt[1])
    input.startStep(0, 0)
    scene.update(FIXED_STEP)
    input.dispose()
    return target
  }

  test('clicar com o ponteiro sobre a entidade a faz sumir', () => {
    expect(clickAt([110, 110]).alive).toBe(false)
  })

  test('clicar com o ponteiro fora dela não a faz sumir', () => {
    expect(clickAt([200, 50]).alive).toBe(true)
  })
})
