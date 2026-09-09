'use client'

import { createContext, useContext } from 'react'

import type { Game } from '@/engine'

/** O jogo em execução e o quanto o canvas foi ampliado na tela. */
export interface GameStage {
  game: Game
  scale: number
}

export const GameContext = createContext<GameStage | null>(null)

/** O jogo e a escala da tela atual. Só funciona dentro de GameCanvas. */
export function useStage(): GameStage {
  const stage = useContext(GameContext)

  if (stage === null) {
    throw new Error('Este componente precisa estar dentro de <GameCanvas>.')
  }

  return stage
}
