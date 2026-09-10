'use client'

import { useEffect, useRef } from 'react'

import { useStage } from './GameContext'

import type { Entity } from '@/engine'
import type { ReactNode } from 'react'

/** Um pedaço de HTML preso a uma entidade do jogo. */
export interface AnchoredProps {
  /** A entidade que o elemento acompanha. */
  to: Entity
  /** Deslocamento horizontal em pixels de mundo. */
  offsetX?: number
  /** Deslocamento vertical em pixels de mundo. Negativo sobe. */
  offsetY?: number
  children: ReactNode
}

function transformFor(x: number, y: number): string {
  return `translate(${x}px, ${y}px) translate(-50%, -100%)`
}

/**
 * Prende um elemento HTML a uma entidade. O centro embaixo do elemento fica
 * sobre o ponto, que é o que se quer num balão de fala ou numa barra de vida.
 */
export function Anchored({ to, offsetX = 0, offsetY = 0, children }: AnchoredProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { game, scale } = useStage()

  // Já sai posicionado: calcular só no efeito mostraria o elemento no canto por um quadro.
  const initial = transformFor(
    (to.x + offsetX - game.camera.x) * scale,
    (to.y + offsetY - game.camera.y) * scale,
  )

  useEffect(() => {
    let lastX = Number.NaN
    let lastY = Number.NaN

    // Escreve direto no transform: passar por estado do React re-renderizaria 60 vezes por segundo.
    const follow = () => {
      const element = ref.current
      if (element === null) return

      // Descontar a câmera aqui é o que mantém a API igual em jogo de uma tela e de mapa grande.
      const x = (to.x + offsetX - game.camera.x) * scale
      const y = (to.y + offsetY - game.camera.y) * scale
      if (x === lastX && y === lastY) return

      lastX = x
      lastY = y
      element.style.transform = transformFor(x, y)
    }

    follow()
    return game.subscribe(follow)
  }, [game, scale, to, offsetX, offsetY])

  return (
    <div
      ref={ref}
      style={{ position: 'absolute', left: 0, top: 0, transform: initial, willChange: 'transform' }}
    >
      {children}
    </div>
  )
}
