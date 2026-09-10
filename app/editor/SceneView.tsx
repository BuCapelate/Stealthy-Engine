'use client'

import { useEffect, useRef } from 'react'

import { Renderer, Scene, boundsInto } from '@/engine'
import { populateScene, syncEntity } from '@/app/project/load'
import { pickAt, worldSize } from './pick'
import { useEditor } from './store'

import type { LoadedEntity } from '@/app/project/load'
import type { Box } from '@/engine'
import type { EntityData, ProjectFile, SceneFile } from '@/app/project/format'
import type { PointerEvent } from 'react'

/** Depois disto o editor para de esperar imagem que não chega. */
const PATIENCE = 8000

/** Cor do contorno de quem está selecionado. */
const SELECTION_COLOR = '#34d399'

/** Traço e vão do contorno pontilhado, em pixels de mundo. */
const SELECTION_DASH = [3, 2]

/** Meio braço da cruz que marca a posição exata da entidade. */
const CROSS_ARM = 4

/** O que está sendo arrastado agora, e de que ponto dele o ponteiro pegou. */
interface Grab {
  id: string
  offsetX: number
  offsetY: number
}

/** As medidas do mundo, ou zero enquanto não há projeto aberto. */
function size(scene: SceneFile | null, project: ProjectFile | null) {
  if (scene === null || project === null) return { width: 0, height: 0 }
  return worldSize(scene, project)
}

/**
 * Marca a entidade selecionada. A caixa é a de colisão de verdade, sem o aumento que
 * o clique usa: o contorno não pode mentir sobre onde a entidade encosta.
 */
function outline(ctx: CanvasRenderingContext2D, entity: LoadedEntity, area: Box): void {
  const x = Math.floor(entity.x) + 0.5
  const y = Math.floor(entity.y) + 0.5

  ctx.save()
  ctx.strokeStyle = SELECTION_COLOR
  ctx.lineWidth = 1
  ctx.setLineDash(SELECTION_DASH)
  ctx.strokeRect(Math.floor(area.x) + 0.5, Math.floor(area.y) + 0.5, area.width, area.height)
  ctx.setLineDash([])

  // A cruz marca x e y de verdade: a caixa pode estar deslocada, ou ter lado zero.
  ctx.beginPath()
  ctx.moveTo(x, y - CROSS_ARM)
  ctx.lineTo(x, y + CROSS_ARM)
  ctx.moveTo(x - CROSS_ARM, y)
  ctx.lineTo(x + CROSS_ARM, y)
  ctx.stroke()
  ctx.restore()
}

/**
 * Leva ao vivo o que mudou no arquivo, entidade por entidade. Compara por identidade:
 * o store preserva o objeto de quem não foi tocado, então um arrasto sincroniza uma
 * entidade, e não a cena inteira.
 */
function reflect(
  scene: SceneFile,
  byId: Map<string, LoadedEntity>,
  shown: Map<string, EntityData>,
): boolean {
  let changed = false

  for (const data of scene.entities) {
    if (shown.get(data.id) === data) continue

    shown.set(data.id, data)
    const entity = byId.get(data.id)
    if (entity !== undefined) syncEntity(entity, data)
    changed = true
  }

  return changed
}

/**
 * A cena parada, do jeito que está no arquivo. Não roda o jogo: nada se move sozinho,
 * e clicar seleciona em vez de jogar. Rodar de verdade é o botão Prévia, que na
 * rodada 3 vira play e stop sobre o script do usuário.
 */
export function SceneView() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const grabbed = useRef<Grab | null>(null)

  const generation = useEditor((state) => state.generation)

  // Só as medidas, e não a cena inteira: assinar a cena re-renderizaria este
  // componente a cada pixel de arrasto, para desenhar exatamente o mesmo canvas.
  const width = useEditor((state) => size(state.scene, state.project).width)
  const height = useEditor((state) => size(state.scene, state.project).height)

  // Deps só na geração: o store é lido pelo getState dentro do laço, então editar
  // uma entidade não remonta a cena nem recarrega as imagens dos sprites.
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null) return

    const ctx = canvas.getContext('2d')
    const start = useEditor.getState()
    if (ctx === null || start.scene === null || start.assetUrl === null) return

    const assetUrl = start.assetUrl
    const engineScene = new Scene()
    const byId = new Map<string, LoadedEntity>()
    for (const entity of populateScene(engineScene, start.scene, { assetUrl })) {
      byId.set(entity.id, entity)
    }

    const renderer = new Renderer(ctx, { width: canvas.width, height: canvas.height })
    const sprites = [...byId.values()].flatMap((entity) => entity.sprite ?? [])

    /** O dado que cada entidade viva está refletindo agora. */
    const shown = new Map<string, EntityData>()

    // Um retângulo só, reaproveitado: o contorno é redesenhado a cada mudança.
    const scratch: Box = { x: 0, y: 0, width: 0, height: 0 }
    let marked: string | null = null
    let loading = true
    let deadline = 0
    let frame = 0

    const tick = () => {
      const state = useEditor.getState()
      let changed = false

      if (state.scene !== null && reflect(state.scene, byId, shown)) changed = true

      if (state.selectedId !== marked) {
        marked = state.selectedId
        changed = true
      }

      // Enquanto imagem estiver chegando, redesenha sempre: é assim que o sprite
      // aparece ao terminar de carregar. O prazo existe porque um Sprite que falhou
      // não avisa ninguém, e sem ele o editor pintaria a 60 Hz para sempre.
      if (loading) {
        if (deadline === 0) deadline = performance.now() + PATIENCE

        if (performance.now() >= deadline) {
          loading = false
          // Desistir calado deixaria o editor com um buraco no lugar do sprite e
          // nenhuma explicação. A mensagem é o que o usuário tem para agir.
          state.log('erro', 'Uma imagem do projeto não carregou. Confira a pasta assets/.')
        } else {
          loading = false
          for (const sprite of sprites) if (!sprite.ready) loading = true
        }

        changed = true
      }

      // Cena parada não se redesenha. O editor fica aberto horas, e pintar 60 vezes
      // por segundo a mesma imagem gasta bateria à toa.
      if (changed) {
        renderer.draw(engineScene)

        const selected = marked === null ? undefined : byId.get(marked)
        if (selected !== undefined) outline(ctx, selected, boundsInto(selected, scratch))
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [generation])

  /** Onde o ponteiro está, em pixels de mundo. */
  const pointAt = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const rect = canvas.getBoundingClientRect()

    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const state = useEditor.getState()
    if (state.scene === null) return

    const point = pointAt(event)
    const found = pickAt(state.scene.entities, point.x, point.y)

    if (found === null) {
      state.select(null)
      return
    }

    state.select(found.id)
    grabbed.current = { id: found.id, offsetX: found.x - point.x, offsetY: found.y - point.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const hold = grabbed.current
    if (hold === null) return

    const state = useEditor.getState()
    const data = state.scene?.entities.find((entity) => entity.id === hold.id)
    if (data === undefined) return

    const point = pointAt(event)
    const x = Math.round(point.x + hold.offsetX)
    const y = Math.round(point.y + hold.offsetY)

    // Arrasto dentro do mesmo pixel não é edição: gravaria o mesmo valor e marcaria
    // o projeto como não salvo sem nada ter mudado.
    if (x !== data.x || y !== data.y) state.edit(hold.id, { x, y })
  }

  const release = (event: PointerEvent<HTMLCanvasElement>) => {
    grabbed.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  if (width === 0 || height === 0) return null

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      className="w-full touch-none rounded border border-neutral-800 bg-neutral-900"
      style={{ imageRendering: 'pixelated' }}
    />
  )
}
