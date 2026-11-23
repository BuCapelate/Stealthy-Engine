/**
 * A ponte entre o jogo e o React. É o único lugar do projeto que conhece os dois.
 */

export { GameCanvas } from './GameCanvas'
export { Anchored } from './Anchored'
export { useGame, useGameInstance } from './useGame'
export { useStage } from './GameContext'
export { createHudHost } from './hudHost'

export type { AnchoredProps } from './Anchored'
export type { GameCanvasProps } from './GameCanvas'
export type { GameStage } from './GameContext'
