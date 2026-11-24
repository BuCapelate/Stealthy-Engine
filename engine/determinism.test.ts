import { afterEach, describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { Game } from './Game'
import { Scene } from './Scene'
import { createRandom } from './random'
import { FIXED_STEP } from './settings'

import type { Random } from './random'
import type { SaveStorage, SaveValue } from './Save'

/** Canvas falso que também anota cada retângulo pintado: a ordem do desenho entra na comparação. */
function fakeCanvas(painted: string[]): HTMLCanvasElement {
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    imageSmoothingEnabled: true,
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    fillRect(x: number, y: number) {
      painted.push(`${ctx.fillStyle}@${x},${y}`)
    },
    strokeRect() {},
    drawImage() {},
  }
  return {
    getContext: () => ctx,
    addEventListener() {},
    removeEventListener() {},
    setPointerCapture() {},
    style: {},
  } as unknown as HTMLCanvasElement
}

/** Relógio e requestAnimationFrame falsos, e uma janela falsa para o teclado. */
function fakeEnvironment() {
  let now = 0
  let pending: ((time: number) => void) | null = null
  const windowTarget = new EventTarget()

  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (callback: (time: number) => void) => {
    pending = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    pending = null
  })
  vi.stubGlobal('window', windowTarget)

  return {
    /** Um quadro com este número de passos fixos. O 0.1 extra evita passo a menos por arredondamento. */
    frame(steps: number): void {
      const callback = pending
      if (callback === null) throw new Error('O laço não pediu quadro nenhum.')
      pending = null
      now += steps * FIXED_STEP * 1000 + 0.1
      callback(now)
    },
    key(type: 'keydown' | 'keyup', code: string): void {
      const event = Object.assign(new Event(type), { code, repeat: false, preventDefault() {} })
      windowTarget.dispatchEvent(event)
    },
  }
}

function memoryDisk() {
  const values: Record<string, SaveValue> = {}
  const storage: SaveStorage = {
    read: () => ({ ...values }),
    write: (next) => {
      Object.assign(values, next)
    },
  }
  return { values, storage }
}

/** Uma jogada: quantos passos o quadro paga, e as teclas que chegam antes dele. */
interface Frame {
  steps: number
  down?: string[]
  up?: string[]
}

const KEYS = {
  confirm: ['Enter'],
  restart: ['KeyR'],
  pause: ['KeyP'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
}

/** Sequência fixa de quadros: menu, fase, reinício no meio, pausa, volta ao menu e outra vez a fase. */
const SCRIPT: Frame[] = [
  { steps: 1 },
  { steps: 2 },
  { steps: 1, down: ['Enter'], up: ['Enter'] },
  { steps: 3 },
  { steps: 1, down: ['ArrowRight'] },
  { steps: 4 },
  { steps: 2 },
  { steps: 1, up: ['ArrowRight'], down: ['KeyR'] },
  { steps: 1, up: ['KeyR'] },
  { steps: 5 },
  { steps: 3, down: ['ArrowLeft'] },
  { steps: 4 },
  { steps: 1, up: ['ArrowLeft'], down: ['KeyP'] },
  { steps: 2, up: ['KeyP'] },
  { steps: 3, down: ['KeyP'] },
  { steps: 1, up: ['KeyP'] },
  { steps: 6 },
  { steps: 1, down: ['Enter'] },
  { steps: 1, up: ['Enter'] },
  { steps: 2 },
  { steps: 1, down: ['Enter'] },
  { steps: 1, up: ['Enter'] },
  { steps: 4 },
  { steps: 3 },
]

/** Espera pelo Enter no menu e leva à fase. */
class Menu extends Entity {
  update(): void {
    if (this.input.wasPressed('confirm')) this.game.goToScene('fase')
  }
}

/** Anda com as setas, reinicia com R e volta ao menu com Enter. */
class Hero extends Entity {
  speed = 60

  update(step: number): void {
    this.x += this.input.axis('left', 'right') * this.speed * step
    if (this.input.wasPressed('restart')) this.game.restartScene()
    if (this.input.wasPressed('confirm')) this.game.goToScene('menu')
  }
}

/** Pausa e despausa na tecla P. Roda com o jogo pausado, que é onde a tecla de despausar é lida. */
class PauseMenu extends Entity {
  runsWhilePaused = true

  constructor(private readonly onResume: () => void) {
    super()
  }

  update(): void {
    if (!this.input.wasPressed('pause')) return
    if (this.game.isPaused) {
      this.onResume()
      this.game.resume()
    } else {
      this.game.pause()
    }
  }
}

/** Nasce em lugar sorteado, anda para onde sorteou, vive um tempo sorteado e, ao morrer, anota. */
class Drifter extends Entity {
  private velocityX = 0
  private velocityY = 0
  private timeLeft = 0

  constructor(
    private readonly random: Random,
    x: number,
    y: number,
  ) {
    super(x, y)
  }

  onStart(): void {
    // Sorteio dentro do gancho: a ordem em que as onStart rodam entra na sequência.
    this.velocityX = this.random.int(-30, 30)
    this.velocityY = this.random.int(-30, 30)
    this.timeLeft = this.random.next() * 0.2
    this.color = `#${this.random.int(0, 0xffffff).toString(16).padStart(6, '0')}`
    this.layer = this.random.int(-2, 2)
  }

  update(step: number): void {
    this.x += this.velocityX * step
    this.y += this.velocityY * step
    this.timeLeft -= step
    if (this.timeLeft <= 0) this.destroy()
  }

  onDestroy(): void {
    const kills = this.scene.save.get('kills', 0)
    this.scene.save.set('kills', kills + 1)
  }
}

/** Gera Drifters de dentro do passo, em lugar sorteado. */
class Spawner extends Entity {
  private timeLeft = 0

  constructor(private readonly random: Random) {
    super()
    this.collidable = false
    this.visible = false
  }

  update(step: number): void {
    this.timeLeft -= step
    if (this.timeLeft > 0) return
    this.timeLeft = 0.05 + this.random.next() * 0.05
    this.scene.add(new Drifter(this.random, this.random.int(0, 300), this.random.int(0, 200)))
  }
}

/** Tudo que a jogada deixa para trás, em forma que `toEqual` compara. */
function snapshot(game: Game, disk: { values: Record<string, SaveValue> }, painted: string[]) {
  const describe = (entity: Entity) =>
    `${entity.constructor.name}|${entity.x.toFixed(4)},${entity.y.toFixed(4)}|layer ${entity.layer}|` +
    `${entity.alive ? 'vivo' : 'morto'}|${entity.hasStarted ? 'iniciado' : 'novo'}|${entity.color}`

  return {
    sceneName: game.sceneName,
    isPaused: game.isPaused,
    entities: game.scene.entities.map(describe),
    drawOrder: game.scene.drawOrder.map(describe),
    randomState: game.random.getState(),
    camera: [game.camera.x, game.camera.y],
    save: { ...disk.values },
    painted: [...painted],
  }
}

/**
 * Joga o roteiro inteiro num jogo novo e devolve o estado final. Nada aqui lê o relógio
 * real nem Math.random: a única fonte de variação é a semente.
 */
function play(seed: number, script: Frame[] = SCRIPT) {
  const environment = fakeEnvironment()
  const disk = memoryDisk()
  const painted: string[] = []
  const game = new Game({
    canvas: fakeCanvas(painted),
    seed,
    sceneName: 'menu',
    keys: KEYS,
    save: disk.storage,
  })

  let resumes = 0
  const loaded: string[] = []
  game.setSceneLoader((name, scene) => {
    loaded.push(name)
    if (name === 'menu') {
      scene.add(new Menu())
      return
    }
    // O carregador também sorteia: a troca de cena não pode reiniciar nem pular o gerador.
    scene.add(new Spawner(game.random))
    const hero = scene.add(new Hero(game.random.int(10, 100), game.random.int(10, 100)))
    game.camera.follow(hero)
    for (let i = 0; i < 5; i++) {
      scene.add(new Drifter(game.random, game.random.int(0, 300), game.random.int(0, 200)))
    }
    scene.add(new PauseMenu(() => resumes++))
  })
  game.scene.add(new Menu())

  game.start()

  for (const step of script) {
    for (const code of step.up ?? []) environment.key('keyup', code)
    for (const code of step.down ?? []) environment.key('keydown', code)
    environment.frame(step.steps)
  }

  const result = snapshot(game, disk, painted)
  game.stop()
  return { result, game, disk, resumes, loaded }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('determinismo com sorteio e troca de cena', () => {
  test('mesma semente e mesma entrada, duas vezes, dão o mesmo estado final', () => {
    const first = play(42)
    const second = play(42)

    expect(second.result).toEqual(first.result)
  })

  test('o roteiro cruza de verdade uma troca, um reinício e uma pausa, e sorteia', () => {
    const { result, disk, resumes, loaded } = play(42)

    // Ida à fase, reinício dela, volta ao menu e ida à fase de novo.
    expect(loaded).toEqual(['fase', 'fase', 'menu', 'fase'])
    // O jogo pausou e despausou no meio do roteiro.
    expect(resumes).toBeGreaterThan(0)
    // Termina na fase, que veio do menu por goToScene e foi recarregada por restartScene.
    expect(result.sceneName).toBe('fase')
    // O sorteio andou, e o estado dele foi ao save na troca de cena.
    expect(result.randomState).not.toBe(createRandom(42).getState())
    expect(typeof disk.values['stealthy.random']).toBe('number')
    // Drifters nasceram, viveram e morreram: o onDestroy deles escreveu no save.
    expect(Number(disk.values.kills)).toBeGreaterThan(0)
    expect(result.entities.length).toBeGreaterThan(1)
    expect(result.painted.length).toBeGreaterThan(0)
  })

  test('semente diferente leva a estado diferente: o teste não passa por ser vazio', () => {
    const first = play(42)
    const other = play(43)

    expect(other.result.randomState).not.toBe(first.result.randomState)
    expect(other.result.entities).not.toEqual(first.result.entities)
  })

  test('a ordem de desenho acompanha a camada sorteada, e o empate fica na ordem de entrada', () => {
    const { game } = play(42)
    const layers = game.scene.drawOrder.map((entity) => entity.layer)

    expect(layers).toEqual([...layers].sort((a, b) => a - b))
    // O update continua na ordem de entrada: quem entrou primeiro (o Spawner) vem primeiro.
    expect(game.scene.entities[0].constructor.name).toBe('Spawner')
  })

  test('a troca no meio do roteiro não escapa do determinismo: cada ponto de corte repete', () => {
    // Corta o roteiro em todo ponto: o estado de qualquer prefixo também tem de se repetir.
    for (let cut = 1; cut <= SCRIPT.length; cut += 4) {
      const prefix = SCRIPT.slice(0, cut)
      const first = play(7, prefix)
      const second = play(7, prefix)

      expect(second.result, `corte em ${cut} quadros`).toEqual(first.result)
    }
  })

  test('abrir o jogo de novo com o mesmo save continua a sequência, qualquer que seja a semente', () => {
    fakeEnvironment()
    const disk = memoryDisk()
    const first = new Game({ canvas: fakeCanvas([]), seed: 5, save: disk.storage })

    for (let i = 0; i < 17; i++) first.random.next()
    first.stop()
    const expected = [first.random.next(), first.random.next(), first.random.int(0, 99)]

    // A semente é outra de propósito: o estado guardado no save é que manda.
    const again = new Game({ canvas: fakeCanvas([]), seed: 999, save: disk.storage })

    expect([again.random.next(), again.random.next(), again.random.int(0, 99)]).toEqual(expected)
  })
})

describe('determinismo no nível da cena, sem Game', () => {
  function runScene(seed: number): string[] {
    const random = createRandom(seed)
    const scene = new Scene()

    scene.add(new Spawner(random))
    for (let i = 0; i < 4; i++) scene.add(new Drifter(random, random.int(0, 99), random.int(0, 99)))
    for (let i = 0; i < 90; i++) scene.update(FIXED_STEP)

    return [
      String(random.getState()),
      ...scene.entities.map((entity) => `${entity.x.toFixed(4)},${entity.y.toFixed(4)}`),
      ...scene.drawOrder.map((entity) => `${entity.layer}:${entity.color}`),
      String(scene.save.get('kills', 0)),
    ]
  }

  test('mesma semente, mesma sequência de passos, mesmo estado', () => {
    expect(runScene(11)).toEqual(runScene(11))
  })

  test('semente diferente, estado diferente', () => {
    expect(runScene(11)).not.toEqual(runScene(12))
  })
})
