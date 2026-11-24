/**
 * API pública da Stealthy Engine.
 *
 * Tudo que um jogo precisa sai daqui. Cada símbolo carrega a documentação
 * na sua própria declaração, e é ela que aparece no autocomplete.
 */

export { Entity } from './Entity'
export { defineEntity } from './defineEntity'
export { Scene } from './Scene'
export { TileMap } from './TileMap'
export { Input } from './Input'
export { Renderer } from './Renderer'
export { GameLoop, stepsFor } from './GameLoop'
export { Game } from './Game'
export { Sprite } from './Sprite'
export { Animation } from './Animation'
export { Sound } from './Sound'
export { Save } from './Save'
export { Camera } from './Camera'
export { createRandom } from './random'
export { box, circle } from './shapes'
export { Body } from './Body'
export { approach, clamp, lerp } from './math'

export {
  bounds,
  boundsInto,
  boxCircleOverlap,
  boxesOverlap,
  circlesOverlap,
  containsPoint,
  moveAndCollide,
  overlaps,
} from './Collision'

export {
  BOUNCE_STOP_SPEED,
  DEBUG_COLOR,
  DEFAULT_BACKGROUND,
  DEFAULT_ENTITY_COLOR,
  DEFAULT_HEIGHT,
  DEFAULT_LAYER,
  DEFAULT_HITBOX_SIZE,
  DEFAULT_SEED,
  DEFAULT_TILE_COLOR,
  DEFAULT_TILE_SIZE,
  DEFAULT_WIDTH,
  FIXED_STEP,
  MAX_FRAME_TIME,
} from './settings'

export type { AnimationOptions } from './Animation'
export type { BodyOptions } from './Body'
export type { EntityClass, EntityGame, EntityScene } from './Entity'
export type { EntityConfig } from './defineEntity'
export type { SpriteOptions } from './Sprite'
export type { GameOptions, SceneLoader } from './Game'
export type { GameLoopOptions } from './GameLoop'
export type { Hud, HudCorner, HudElement, HudHost, HudHostNode, HudKind, HudPlace } from './Hud'
export type { KeyMap } from './Input'
export type { Random } from './random'
export type { RendererOptions } from './Renderer'
export type { SaveStorage, SaveValue } from './Save'
export type { TileMapOptions } from './TileMap'

export type {
  Box,
  BoxShape,
  CameraTarget,
  CircleShape,
  Collidable,
  Contact,
  InputState,
  IsSolidFn,
  PointerState,
  Shape,
} from './types'
