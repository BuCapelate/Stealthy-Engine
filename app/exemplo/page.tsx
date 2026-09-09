'use client'

import { useCallback, useState } from 'react'

import { Anchored, GameCanvas, useGame, useGameInstance } from '@/app/state'
import { CoinGame } from '@/examples/pega-moedas'

export default function ExemploPage() {
  const create = useCallback((canvas: HTMLCanvasElement) => new CoinGame(canvas), [])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-neutral-950 p-8 text-neutral-100">
      <h1 className="text-2xl font-semibold tracking-tight">Pega-moedas</h1>

      <GameCanvas create={create} scale={3}>
        <Hud />
      </GameCanvas>

      <p className="text-sm text-neutral-400">
        WASD ou setas para andar. Encoste nas moedas para pegá-las.
      </p>
    </main>
  )
}

/** Tudo aqui é HTML comum por cima do canvas, lendo o jogo por hook. */
function Hud() {
  const game = useGameInstance<CoinGame>()
  const coins = useGame((current: CoinGame) => current.player.coins)
  const [paused, setPaused] = useState(false)

  const remaining = game.totalCoins - coins

  const togglePause = () => {
    if (paused) game.resume()
    else game.pause()
    setPaused(!paused)
  }

  return (
    <>
      <div className="absolute left-3 top-3 rounded bg-black/60 px-2 py-1 font-mono text-sm">
        Moedas: {coins} / {game.totalCoins}
      </div>

      <button
        type="button"
        onClick={togglePause}
        className="pointer-events-auto absolute right-3 top-3 rounded bg-black/60 px-2 py-1 text-xs hover:bg-black/80"
      >
        {paused ? 'Continuar' : 'Pausar'}
      </button>

      <Anchored to={game.player} offsetY={-16}>
        <div className="whitespace-nowrap rounded bg-emerald-500 px-2 py-0.5 text-xs font-medium text-neutral-950">
          {remaining === 0 ? 'Consegui!' : `Faltam ${remaining}`}
        </div>
      </Anchored>
    </>
  )
}
