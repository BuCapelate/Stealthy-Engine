'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { GameContext } from './GameContext'
import { DEFAULT_HEIGHT, DEFAULT_WIDTH } from '@/engine'

import type { Game } from '@/engine'
import type { ReactNode } from 'react'

/** Como montar a tela do jogo. */
export interface GameCanvasProps {
  /** Monta o jogo a partir do canvas. Chamado uma vez, quando a tela aparece. */
  create: (canvas: HTMLCanvasElement) => Game
  /** Largura interna, em pixels de mundo. */
  width?: number
  /** Altura interna, em pixels de mundo. */
  height?: number
  /** Quantas vezes ampliar na tela. Número inteiro mantém o pixel quadrado. */
  scale?: number
  /** HUD, menus e elementos ancorados, desenhados por cima do canvas. */
  children?: ReactNode
}

/**
 * Hospeda o canvas e monta o jogo dentro dele. O que vier como filho é HTML
 * desenhado por cima, e só aparece depois que o jogo existe.
 */
export function GameCanvas({
  create,
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
  scale = 3,
  children,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const createRef = useRef(create)
  const [game, setGame] = useState<Game | null>(null)

  useEffect(() => {
    createRef.current = create
  }, [create])

  // Deps vazias de propósito: o jogo nasce uma vez. Se create entrasse aqui, quem
  // esquecesse o useCallback criaria e mataria um jogo por render, para sempre.
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null) return

    const started = createRef.current(canvas)
    started.start()
    setGame(started)

    // Sem isto, salvar um arquivo com o dev rodando deixa dois jogos vivos ao mesmo tempo.
    return () => {
      started.stop()
      setGame(null)
    }
  }, [])

  // Mudar só a ampliação não pode destruir a partida em andamento.
  const stage = useMemo(() => (game === null ? null : { game, scale }), [game, scale])

  return (
    <div style={{ position: 'relative', width: width * scale, height: height * scale }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          width: width * scale,
          height: height * scale,
          imageRendering: 'pixelated',
          display: 'block',
        }}
      />

      {stage !== null && (
        <GameContext.Provider value={stage}>
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{children}</div>
        </GameContext.Provider>
      )}
    </div>
  )
}
