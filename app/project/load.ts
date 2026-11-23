import {
  Animation,
  DEFAULT_ENTITY_COLOR,
  DEFAULT_HITBOX_SIZE,
  Entity,
  Game,
  Sprite,
  TileMap,
  box,
  circle,
} from '@/engine'

import { assetPath } from './format'

import type {
  AnimationData,
  EntityData,
  ProjectFile,
  SceneFile,
  ShapeData,
  SpriteData,
  TileMapData,
} from './format'
import type { GameOptions, SaveStorage, Scene, Shape } from '@/engine'

/**
 * Uma classe de entidade que dá para instanciar, que é o que o script do usuário
 * exporta como default. Não é o `EntityClass` da engine: aquele é abstrato, serve
 * para procurar por tipo na cena, e não pode ser construído.
 */
export type EntityMaker = new (x?: number, y?: number) => Entity

/** Quem sabe dizer a classe de cada entidade da cena. */
export type EntityClassFor = (data: EntityData) => EntityMaker | null

/** O que o carregador precisa saber do mundo de fora. */
export interface LoadOptions {
  /** Transforma um caminho dentro do projeto na URL que o navegador consegue carregar. */
  assetUrl: (path: string) => string
  /**
   * A classe que dá comportamento a esta entidade, ou null para uma entidade sem
   * script. Só existe quando o jogo está rodando: o editor mostra a cena parada.
   */
  entityClass?: EntityClassFor
  /**
   * Os sons do projeto, por nome: o do arquivo sem a extensão. O jogo os carrega ao
   * nascer, e é assim que `this.scene.sound.play('moeda')` acha o som.
   */
  sounds?: Record<string, string>
  /** Onde o save é guardado. Sem isto, como no Jogar do editor, ele dura só a partida. */
  save?: SaveStorage
  /** Para onde vai o erro que o laço absorveu: o console do editor, ou a tela de quem joga. */
  onError?: GameOptions['onError']
  /**
   * O que fazer quando o jogo chama `quit()`: a prévia do editor para, e o jogo exportado
   * devolve o controle a quem o hospeda. Sem isto, o jogo só para de rodar, calado.
   */
  onQuit?: GameOptions['onQuit']
  /**
   * As cenas do projeto por nome, já lidas do disco. É o que `game.goToScene('fase2')`
   * procura: o carregador que a engine chama na troca é síncrono, e ler disco não é.
   * A cena inicial não precisa estar aqui — ela chega pronta no construtor.
   */
  scenes?: Record<string, SceneFile>
}

/** Extensões de arquivo que o navegador toca como som. */
const SOUND_EXTENSIONS = ['.wav', '.mp3', '.ogg']

/**
 * Os sons entre os assets do projeto, pelo nome que o jogo usa para tocá-los: o do
 * arquivo sem a extensão. `moeda.wav` vira `moeda`.
 */
export function soundsFrom(
  assets: readonly string[],
  assetUrl: (path: string) => string,
): Record<string, string> {
  const sounds: Record<string, string> = {}

  for (const file of assets) {
    const lowered = file.toLowerCase()
    const extension = SOUND_EXTENSIONS.find((soundExtension) => lowered.endsWith(soundExtension))
    if (extension === undefined) continue

    sounds[file.slice(0, -extension.length)] = assetUrl(assetPath(file))
  }

  return sounds
}

/** Uma entidade já colocada na cena, com o id que ela tem no arquivo. */
export interface PlacedEntity {
  id: string
  entity: Entity
}

function toShape(data: ShapeData): Shape {
  return data.kind === 'circle'
    ? circle(data.radius, data.offsetX, data.offsetY)
    : box(data.width, data.height, data.offsetX, data.offsetY)
}

function toSprite(data: SpriteData, options: LoadOptions): Sprite {
  return new Sprite(options.assetUrl(assetPath(data.asset)), {
    frameWidth: data.frameWidth,
    frameHeight: data.frameHeight,
    originX: data.originX,
    originY: data.originY,
  })
}

function toAnimation(data: AnimationData): Animation {
  return new Animation([...data.frames], {
    frameDuration: data.frameDuration,
    loop: data.loop,
  })
}

/** Traduz o desenho de texto do mapa para a grade de números que o TileMap espera. */
export function toTileMap(data: TileMapData): TileMap {
  const grid = data.rows.map((row) => [...row].map((symbol) => data.legend[symbol] ?? 0))
  return new TileMap(grid, { tileSize: data.tileSize, colors: data.colors })
}

/**
 * Reflete na entidade viva o que o **editor** mudou no arquivo. Campo apagado no
 * inspetor volta ao padrão da engine, que é o que o usuário acabou de pedir ao apagar.
 *
 * Não sirva para montar o jogo: lá o script manda no que o arquivo não diz, e este
 * aqui apagaria o que o script escolheu. Quem monta é applyData.
 */
export function syncEntity(entity: Entity, data: EntityData): void {
  entity.x = data.x
  entity.y = data.y
  entity.color = data.color ?? DEFAULT_ENTITY_COLOR
  entity.visible = data.visible ?? true
  entity.hitbox =
    data.hitbox === undefined
      ? box(DEFAULT_HITBOX_SIZE, DEFAULT_HITBOX_SIZE)
      : toShape(data.hitbox)
}

/**
 * Escreve na entidade o que o arquivo da cena diz, e **só** isso. O que o arquivo
 * cala fica como o script deixou: o script é o comportamento e os padrões, o arquivo
 * é onde a entidade está e o que aquela cópia tem de diferente.
 */
function applyData(entity: Entity, data: EntityData, options: LoadOptions): void {
  entity.x = data.x
  entity.y = data.y

  if (data.hitbox !== undefined) entity.hitbox = toShape(data.hitbox)
  if (data.color !== undefined) entity.color = data.color
  if (data.visible !== undefined) entity.visible = data.visible
  if (data.sprite !== undefined) entity.sprite = toSprite(data.sprite, options)
  if (data.animation !== undefined) entity.animation = toAnimation(data.animation)
}

/** Constrói a entidade que o arquivo descreve, com o script dela quando houver um. */
export function toEntity(data: EntityData, options: LoadOptions): Entity {
  const Made = options.entityClass?.(data) ?? null
  const entity = Made === null ? new Entity(data.x, data.y) : new Made(data.x, data.y)

  applyData(entity, data, options)
  return entity
}

/** Põe na cena o mapa e as entidades do arquivo. A cena já existente é preservada. */
export function populateScene(scene: Scene, file: SceneFile, options: LoadOptions): PlacedEntity[] {
  if (file.tileMap !== null) scene.add(toTileMap(file.tileMap))

  const placed: PlacedEntity[] = []
  for (const data of file.entities) {
    placed.push({ id: data.id, entity: scene.add(toEntity(data, options)) })
  }

  return placed
}

/** Um jogo montado a partir dos arquivos do projeto. */
export class ProjectGame extends Game {
  /** As entidades da cena de agora, na ordem em que estão no arquivo dela. */
  entities: PlacedEntity[]

  private readonly options: LoadOptions

  /**
   * As cenas em memória, por nome: a troca de cena só acha o que está aqui. Mapa, e não
   * objeto: `goToScene('__proto__')` acharia o protótipo num objeto e trocaria para ele.
   */
  private readonly scenes: Map<string, SceneFile>

  constructor(
    canvas: HTMLCanvasElement,
    project: ProjectFile,
    scene: SceneFile,
    options: LoadOptions,
  ) {
    super({
      canvas,
      width: project.width,
      height: project.height,
      keys: project.keys,
      // Sem o nome, restartScene() não sabe o que recarregar e recusa a chamada.
      sceneName: project.startScene,
      save: options.save,
      onError: options.onError,
      onQuit: options.onQuit,
      assetUrl: (name) => options.assetUrl(assetPath(name)),
    })

    this.options = options
    // A inicial chega pronta e vence a do disco: no editor ela é a cena da tela, com o que
    // ainda não foi gravado, e recomeçar tem de voltar para essa, não para a do arquivo.
    this.scenes = new Map(Object.entries({ ...options.scenes, [project.startScene]: scene }))

    // Antes das entidades: um script pode tocar som já no primeiro passo.
    for (const [name, url] of Object.entries(options.sounds ?? {})) this.sound.load(name, url)

    // Depois do super(), e não dentro de GameOptions: o carregador usa campos que só
    // existem agora, e o GameOptions é montado na lista de argumentos do super().
    this.setSceneLoader(this.loadScene)
    this.entities = this.place(this.scene, scene)
  }

  /** Povoa a cena nova que a engine entrega em branco numa troca. */
  private loadScene = (name: string, scene: Scene): void => {
    const file = this.scenes.get(name)

    if (file === undefined) {
      const known = [...this.scenes.keys()].map((each) => `"${each}"`).join(', ')

      throw new Error(
        `A cena "${name}" não está na lista de cenas do projeto.json: as cenas deste jogo são ${known}.`,
      )
    }

    this.entities = this.place(scene, file)
  }

  /** Põe na cena o que o arquivo dela diz, inclusive a quem a câmera obedece. */
  private place(scene: Scene, file: SceneFile): PlacedEntity[] {
    const placed = populateScene(scene, file, this.options)

    if (file.cameraFollows !== undefined) {
      const target = placed.find((entry) => entry.id === file.cameraFollows)
      if (target !== undefined) {
        this.camera.follow(target.entity)
        this.camera.centerOn(target.entity.x, target.entity.y)
      }
    }

    return placed
  }
}
