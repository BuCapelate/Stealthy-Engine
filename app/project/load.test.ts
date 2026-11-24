import { afterEach, describe, expect, test, vi } from 'vitest'

import { DEFAULT_ENTITY_COLOR, Entity, FIXED_STEP, Scene, TileMap } from '@/engine'
import { ProjectGame, populateScene, soundsFrom, syncEntity, toEntity, toTileMap } from './load'

import type { EntityData, ProjectFile, SceneFile, TileMapData } from './format'
import type { LoadOptions } from './load'

/** Devolve o caminho recebido, para o teste conferir o que foi pedido ao armazenamento. */
const options: LoadOptions = { assetUrl: (relativePath) => `mem:/${relativePath}` }

const tileMapData = (): TileMapData => ({
  tileSize: 16,
  legend: { '.': 0, '#': 1, '~': 2 },
  rows: ['#.~', '...', '###'],
  colors: ['#111111', '#222222'],
})

const entityData = (): EntityData => ({ id: 'p1', name: 'Jogador', x: 40, y: 24 })

describe('toTileMap', () => {
  test('traduz o desenho de texto usando a legenda', () => {
    const map = toTileMap(tileMapData())

    expect(map.cols).toBe(3)
    expect(map.rows).toBe(3)
    expect(map.at(0, 0)).toBe(1)
    expect(map.at(1, 0)).toBe(0)
    expect(map.at(2, 0)).toBe(2)
  })

  test('o que a legenda diz ser zero não é parede', () => {
    const map = toTileMap(tileMapData())

    expect(map.isSolid(0, 0)).toBe(true)
    expect(map.isSolid(1, 0)).toBe(false)
    expect(map.isSolid(0, 2)).toBe(true)
  })

  test('leva o tamanho do tile e as cores para a engine', () => {
    const map = toTileMap({ ...tileMapData(), tileSize: 32 })

    expect(map.tileSize).toBe(32)
    expect(map.colors).toEqual(['#111111', '#222222'])
    expect(map.worldBounds).toEqual({ x: 0, y: 0, width: 96, height: 96 })
  })
})

describe('toEntity', () => {
  test('sem script, nasce uma entidade comum, na posição do arquivo', () => {
    const entity = toEntity(entityData(), options)

    expect(entity).toBeInstanceOf(Entity)
    expect(entity.x).toBe(40)
    expect(entity.y).toBe(24)
  })

  test('sem forma no arquivo, fica com a padrão da engine', () => {
    expect(toEntity(entityData(), options).hitbox.kind).toBe('box')
  })

  test('traduz retângulo e círculo', () => {
    const asBox = toEntity(
      { ...entityData(), hitbox: { kind: 'box', width: 10, height: 6, offsetX: -5, offsetY: -4 } },
      options,
    )
    expect(asBox.hitbox).toEqual({ kind: 'box', offsetX: -5, offsetY: -4, width: 10, height: 6 })

    const asCircle = toEntity({ ...entityData(), hitbox: { kind: 'circle', radius: 5 } }, options)
    expect(asCircle.hitbox).toEqual({ kind: 'circle', offsetX: 0, offsetY: 0, radius: 5 })
  })

  test('pede o asset ao armazenamento, pelo caminho da pasta de assets', () => {
    const entity = toEntity(
      { ...entityData(), sprite: { asset: 'heroi.png', frameWidth: 16, frameHeight: 16 } },
      options,
    )

    expect(entity.sprite?.url).toBe('mem:/assets/heroi.png')
    expect(entity.sprite?.frameWidth).toBe(16)
  })

  test('cada entidade recebe a própria animação', () => {
    const data = { ...entityData(), animation: { frames: [0, 1], frameDuration: 0.2, loop: false } }
    const first = toEntity(data, options)
    const second = toEntity(data, options)

    expect(first.animation?.frames).toEqual([0, 1])
    expect(first.animation?.loop).toBe(false)
    expect(first.animation).not.toBe(second.animation)
  })
})

describe('populateScene', () => {
  test('põe o mapa e as entidades na cena, nessa ordem', () => {
    const scene = new Scene()
    const loaded = populateScene(
      scene,
      {
        format: 1,
        name: 'Fase 1',
        tileMap: tileMapData(),
        entities: [entityData(), { ...entityData(), id: 'p2', x: 80 }],
      },
      options,
    )

    expect(scene.entities[0]).toBeInstanceOf(TileMap)
    expect(loaded).toHaveLength(2)
    expect(loaded.map((placed) => placed.id)).toEqual(['p1', 'p2'])
    expect(scene.tileMap).toBe(scene.entities[0])
    expect(scene.tileSize).toBe(16)
  })

  test('cena sem mapa não põe TileMap nenhum', () => {
    const scene = new Scene()
    populateScene(
      scene,
      { format: 1, name: 'Vazia', tileMap: null, entities: [entityData()] },
      options,
    )

    expect(scene.tileMap).toBeNull()
    expect(scene.entities).toHaveLength(1)
  })

  test('a entidade carregada já sabe em que cena está', () => {
    const scene = new Scene()
    const [placed] = populateScene(
      scene,
      { format: 1, name: 'Fase 1', tileMap: tileMapData(), entities: [entityData()] },
      options,
    )

    expect(placed.id).toBe('p1')
    expect(placed.entity.scene).toBe(scene)
  })
})

describe('syncEntity', () => {
  test('leva ao vivo o que o inspetor mudou', () => {
    const entity = toEntity(entityData(), options)

    syncEntity(entity, {
      ...entityData(),
      x: 100,
      y: 8,
      color: '#ff0000',
      visible: false,
      hitbox: { kind: 'circle', radius: 4 },
    })

    expect(entity.x).toBe(100)
    expect(entity.y).toBe(8)
    expect(entity.color).toBe('#ff0000')
    expect(entity.visible).toBe(false)
    expect(entity.hitbox.kind).toBe('circle')
  })

  test('campo tirado do arquivo volta ao padrão da engine, em vez de ficar preso', () => {
    const entity = toEntity({ ...entityData(), color: '#ff0000', visible: false }, options)
    expect(entity.visible).toBe(false)

    syncEntity(entity, entityData())

    expect(entity.visible).toBe(true)
    expect(entity.color).toBe(DEFAULT_ENTITY_COLOR)
  })

  test('não mexe no sprite: recarregar a imagem a cada tecla digitada seria visível', () => {
    const entity = toEntity(
      { ...entityData(), sprite: { asset: 'heroi.png', frameWidth: 16, frameHeight: 16 } },
      options,
    )
    const sprite = entity.sprite

    syncEntity(entity, { ...entityData(), x: 1 })

    expect(entity.sprite).toBe(sprite)
  })
})

describe('entidade com script', () => {
  class Heroi extends Entity {
    speed = 90
    color = '#00ff00'
    steps = 0

    update(): void {
      this.steps++
    }
  }

  const withScript = (): LoadOptions => ({ ...options, entityClass: () => Heroi })

  test('a entidade nasce da classe do script, com o comportamento dela', () => {
    const entity = toEntity(entityData(), withScript())

    expect(entity).toBeInstanceOf(Heroi)
    expect((entity as Heroi).speed).toBe(90)
  })

  test('o arquivo manda na posição, sempre', () => {
    const entity = toEntity({ ...entityData(), x: 7, y: 9 }, withScript())

    expect(entity.x).toBe(7)
    expect(entity.y).toBe(9)
  })

  test('o que o arquivo diz vence o que o script escolheu', () => {
    const entity = toEntity({ ...entityData(), color: '#ff0000' }, withScript())
    expect(entity.color).toBe('#ff0000')
  })

  test('o que o arquivo cala fica como o script deixou', () => {
    // Sem cor no arquivo: apagar aqui o verde do script seria apagar decisão de código.
    const entity = toEntity(entityData(), withScript())
    expect(entity.color).toBe('#00ff00')
  })

  test('o update do script roda dentro da cena', () => {
    const scene = new Scene()
    const [placed] = populateScene(
      scene,
      { format: 1, name: 'Fase 1', tileMap: null, entities: [entityData()] },
      withScript(),
    )

    scene.update(1 / 60)
    expect((placed.entity as Heroi).steps).toBe(1)
  })

  test('entidade sem script na mesma cena continua comum', () => {
    const scene = new Scene()
    const scripted = { ...entityData(), id: 'p1', script: 'Heroi.ts' }
    const plain = { ...entityData(), id: 'p2' }

    const placed = populateScene(
      scene,
      { format: 1, name: 'Fase 1', tileMap: null, entities: [scripted, plain] },
      { ...options, entityClass: (data) => (data.script === undefined ? null : Heroi) },
    )

    expect(placed[0].entity).toBeInstanceOf(Heroi)
    expect(placed[1].entity).not.toBeInstanceOf(Heroi)
  })
})

/**
 * Contexto 2d de mentira, que só responde ao que o Renderer chama. O ambiente de teste é
 * node, sem DOM, então o dublê vive aqui e nunca em engine/.
 */
function fakeCanvas(): HTMLCanvasElement {
  const noop = () => {}
  const context = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    strokeStyle: '',
    save: noop,
    restore: noop,
    translate: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    arc: noop,
    fill: noop,
    drawImage: noop,
  }

  // Só o que o Renderer e o Input chamam: o cast evita reproduzir a interface inteira do canvas.
  return {
    getContext: () => context,
    addEventListener: noop,
    removeEventListener: noop,
    setPointerCapture: noop,
    style: {},
  } as unknown as HTMLCanvasElement
}

/**
 * requestAnimationFrame de mentira: o laço só anda quando o teste manda, entregando um
 * quadro de FIXED_STEP segundos.
 */
function fakeFrame(): () => void {
  let pending: FrameRequestCallback | null = null
  const now = vi.spyOn(performance, 'now').mockImplementation(() => 0)

  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    pending = callback
    return 1
  }
  globalThis.cancelAnimationFrame = () => {
    pending = null
  }

  return () => {
    const callback = pending
    if (callback === null) throw new Error('o laço não pediu quadro nenhum')
    pending = null
    callback(FIXED_STEP * 1000)
    now.mockImplementation(() => FIXED_STEP * 1000)
  }
}

function restoreFrames(): void {
  Reflect.deleteProperty(globalThis, 'requestAnimationFrame')
  Reflect.deleteProperty(globalThis, 'cancelAnimationFrame')
  vi.restoreAllMocks()
}

const projectData = (): ProjectFile => ({
  format: 1,
  name: 'Jogo',
  width: 320,
  height: 180,
  scale: 2,
  keys: {},
  scenes: ['fase1'],
  startScene: 'fase1',
})

const sceneData = (): SceneFile => ({
  format: 1,
  name: 'Fase 1',
  tileMap: null,
  entities: [entityData()],
})

describe('ProjectGame', () => {
  afterEach(() => {
    restoreFrames()
  })

  test('a imagem da HUD chega ao host com o caminho de asset do projeto', () => {
    const create = vi.fn(() => null)
    const game = new ProjectGame(fakeCanvas(), projectData(), sceneData(), options)
    game.setHudHost({ create, setText: vi.fn(), setVisible: vi.fn(), setEnabled: vi.fn(), moveTo: vi.fn(), remove: vi.fn() })

    game.hud.image({ asset: 'moeda.png' })

    expect(create).toHaveBeenCalledWith('image', expect.objectContaining({ src: 'mem:/assets/moeda.png' }), expect.any(Function))
  })

  test('o onError passado nas opções chega ao script que lança dentro do passo', () => {
    class Broken extends Entity {
      update(): void {
        throw new Error('bum: this.nada.x')
      }
    }

    const frame = fakeFrame()
    const places: string[] = []
    const errors: unknown[] = []

    const game = new ProjectGame(fakeCanvas(), projectData(), sceneData(), {
      ...options,
      entityClass: () => Broken,
      onError: (place, error) => {
        places.push(place)
        errors.push(error)
      },
    })

    game.start()
    frame()

    expect(places).toEqual(['no passo do jogo'])
    expect((errors[0] as Error).message).toContain('bum: this.nada.x')

    game.stop()
  })
})

const twoScenes = (): ProjectFile => ({
  ...projectData(),
  scenes: ['fase1', 'fase2'],
  startScene: 'fase1',
})

const secondScene = (): SceneFile => ({
  format: 1,
  name: 'Fase 2',
  tileMap: null,
  entities: [{ id: 'chefe', name: 'Chefe', x: 10, y: 20 }],
})

describe('ProjectGame troca de cena', () => {
  afterEach(() => {
    restoreFrames()
  })

  /**
   * Um jogo de duas cenas, em que a entidade da cena inicial faz `act` no **primeiro**
   * passo e só nele: depois de uma troca nasce outra instância do script, e um pedido por
   * passo trocaria de cena para sempre.
   */
  function playing(act: (entity: Entity) => void, extra: Partial<LoadOptions> = {}) {
    let steps = 0

    class Script extends Entity {
      update(): void {
        steps++
        if (steps === 1) act(this)
      }
    }

    const places: string[] = []
    const messages: string[] = []
    const frame = fakeFrame()

    const game = new ProjectGame(fakeCanvas(), twoScenes(), sceneData(), {
      ...options,
      scenes: { fase2: secondScene() },
      // Só a entidade da cena inicial roda o script; a da fase 2 é entidade comum.
      entityClass: (data) => (data.id === 'p1' ? Script : null),
      onError: (place, error) => {
        places.push(place)
        messages.push(error instanceof Error ? error.message : String(error))
      },
      ...extra,
    })

    return { game, frame, places, messages }
  }

  test('goToScene troca para outra cena do projeto, povoada do arquivo dela', () => {
    const { game, frame, places } = playing((entity) => entity.game.goToScene('fase2'))

    game.start()
    frame()

    expect(places).toEqual([])
    expect(game.sceneName).toBe('fase2')
    expect(game.entities.map((placed) => placed.id)).toEqual(['chefe'])
    expect(game.entities[0].entity.x).toBe(10)
    expect(game.entities[0].entity.y).toBe(20)

    game.stop()
  })

  test('a câmera da cena nova segue quem o arquivo dela manda seguir', () => {
    const { game, frame } = playing((entity) => entity.game.goToScene('fase2'), {
      scenes: { fase2: { ...secondScene(), cameraFollows: 'chefe' } },
    })

    game.start()
    frame()

    expect(game.camera.following).toBe(game.entities[0].entity)

    game.stop()
  })

  test('cena que não está no projeto erra dizendo o nome pedido, sem cena vazia calada', () => {
    const { game, frame, places, messages } = playing((entity) => entity.game.goToScene('fase9'))

    game.start()
    frame()

    expect(places).toEqual(['ao trocar para a cena "fase9"'])
    expect(messages[0]).toContain('"fase9"')
    expect(messages[0]).toContain('projeto.json')
    // E diz quais existem: o conserto é escrever um desses nomes no goToScene.
    expect(messages[0]).toContain('"fase1"')
    expect(messages[0]).toContain('"fase2"')

    game.stop()
  })

  test('nome que é campo de objeto, como __proto__, é cena que não existe', () => {
    const { game, frame, places, messages } = playing((entity) =>
      entity.game.goToScene('__proto__'),
    )

    game.start()
    frame()

    expect(places).toEqual(['ao trocar para a cena "__proto__"'])
    expect(messages[0]).toContain('não está na lista de cenas do projeto.json')

    game.stop()
  })

  test('restartScene recomeça a cena inicial, porque o jogo sabe o nome dela', () => {
    const { game, frame, places } = playing((entity) => entity.game.restartScene())

    game.start()
    const before = game.entities[0].entity
    frame()

    expect(places).toEqual([])
    expect(game.sceneName).toBe('fase1')
    expect(game.entities.map((placed) => placed.id)).toEqual(['p1'])
    expect(game.entities[0].entity).not.toBe(before)

    game.stop()
  })

  test('o quit do script chega a quem hospeda o jogo', () => {
    let quits = 0
    const { game, frame, places } = playing((entity) => entity.game.quit(), {
      onQuit: () => {
        quits++
      },
    })

    game.start()
    frame()

    expect(quits).toBe(1)
    expect(places).toEqual([])

    game.stop()
  })
})

describe('soundsFrom', () => {
  const url = (path: string) => `url:${path}`

  test('acha os sons entre os assets, pelo nome sem extensão', () => {
    expect(soundsFrom(['moeda.wav', 'musica.mp3', 'vento.ogg'], url)).toEqual({
      moeda: 'url:assets/moeda.wav',
      musica: 'url:assets/musica.mp3',
      vento: 'url:assets/vento.ogg',
    })
  })

  test('imagem e outros arquivos ficam de fora', () => {
    expect(soundsFrom(['heroi.png', 'leia-me.txt'], url)).toEqual({})
  })

  test('extensão em maiúscula também conta', () => {
    expect(soundsFrom(['EXPLOSAO.WAV'], url)).toEqual({ EXPLOSAO: 'url:assets/EXPLOSAO.WAV' })
  })
})
