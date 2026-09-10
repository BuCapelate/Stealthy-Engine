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
import type { Scene, Shape } from '@/engine'

/** O que o carregador precisa saber do mundo de fora. */
export interface LoadOptions {
  /** Transforma um caminho dentro do projeto na URL que o navegador consegue carregar. */
  assetUrl: (path: string) => string
}

/** Uma entidade vinda de arquivo. Guarda o id, para o editor saber quem é quem. */
export class LoadedEntity extends Entity {
  /** O id que a entidade tem no arquivo da cena. */
  readonly id: string

  /** O nome que aparece no editor. */
  readonly label: string

  constructor(data: EntityData) {
    super(data.x, data.y)
    this.id = data.id
    this.label = data.name
  }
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
 * Reflete na entidade viva o que o editor mudou no arquivo. Só os campos que o
 * inspetor mexe: refazer o sprite recarregaria a imagem a cada tecla digitada.
 */
export function syncEntity(entity: LoadedEntity, data: EntityData): void {
  entity.x = data.x
  entity.y = data.y
  entity.color = data.color ?? DEFAULT_ENTITY_COLOR
  entity.visible = data.visible ?? true
  entity.hitbox =
    data.hitbox === undefined
      ? box(DEFAULT_HITBOX_SIZE, DEFAULT_HITBOX_SIZE)
      : toShape(data.hitbox)
}

/** Constrói uma entidade da engine a partir do que está no arquivo. */
export function toEntity(data: EntityData, options: LoadOptions): LoadedEntity {
  const entity = new LoadedEntity(data)

  syncEntity(entity, data)
  if (data.sprite !== undefined) entity.sprite = toSprite(data.sprite, options)
  if (data.animation !== undefined) entity.animation = toAnimation(data.animation)

  return entity
}

/** Põe na cena o mapa e as entidades do arquivo. A cena já existente é preservada. */
export function populateScene(scene: Scene, file: SceneFile, options: LoadOptions): LoadedEntity[] {
  if (file.tileMap !== null) scene.add(toTileMap(file.tileMap))

  const loaded: LoadedEntity[] = []
  for (const data of file.entities) {
    loaded.push(scene.add(toEntity(data, options)))
  }

  return loaded
}

/** Um jogo montado a partir de arquivos, sem nenhum código do usuário ainda. */
export class ProjectGame extends Game {
  /** As entidades da cena, na ordem em que estão no arquivo. */
  readonly entities: LoadedEntity[]

  constructor(
    canvas: HTMLCanvasElement,
    project: ProjectFile,
    scene: SceneFile,
    options: LoadOptions,
  ) {
    super({ canvas, width: project.width, height: project.height, keys: project.keys })

    this.entities = populateScene(this.scene, scene, options)

    if (scene.cameraFollows !== undefined) {
      const target = this.entities.find((entity) => entity.id === scene.cameraFollows)
      if (target !== undefined) {
        this.camera.follow(target)
        this.camera.centerOn(target.x, target.y)
      }
    }
  }
}
