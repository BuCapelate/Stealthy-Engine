'use client'

import { useCallback, useSyncExternalStore } from 'react'

import { useStage } from './GameContext'

import type { Game } from '@/engine'

/**
 * Lê um valor do jogo e re-renderiza só quando ele muda, nunca a cada quadro.
 * Devolva número, texto ou booleano: objeto novo a cada leitura re-renderiza sempre.
 */
export function useGame<G extends Game, T>(selector: (game: G) => T): T {
  const { game } = useStage()

  const subscribe = useCallback((notify: () => void) => game.subscribe(notify), [game])
  const read = useCallback(() => selector(game as G), [game, selector])

  return useSyncExternalStore(subscribe, read, read)
}

/** O próprio jogo, para chamar pause, resume ou tocar um som a partir da interface. */
export function useGameInstance<G extends Game = Game>(): G {
  return useStage().game as G
}
