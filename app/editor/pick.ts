import { DEFAULT_HITBOX_SIZE } from '@/engine'

import type { EntityData, ProjectFile, SceneFile } from '@/app/project/format'
import type { Box } from '@/engine'

/**
 * A geometria do clique na cena. Mora fora do componente porque é regra de verdade,
 * e regra de verdade tem teste: aqui não há canvas nem React no caminho.
 */

/** Alvo pequeno demais não dá para acertar com o ponteiro; isto é o mínimo em pixels. */
export const MIN_PICK = 10

/** Quanto o mundo mede, em pixels. Com mapa, é o mapa; sem mapa, é a tela do jogo. */
export function worldSize(scene: SceneFile, project: ProjectFile): { width: number; height: number } {
  const map = scene.tileMap
  if (map === null) return { width: project.width, height: project.height }

  return {
    width: (map.rows[0]?.length ?? 0) * map.tileSize,
    height: map.rows.length * map.tileSize,
  }
}

/** O mesmo retângulo, esticado até dar para acertar. Devolve um novo; não muda o de entrada. */
export function enlarge(area: Readonly<Box>): Box {
  const width = Math.max(area.width, MIN_PICK)
  const height = Math.max(area.height, MIN_PICK)

  return {
    x: area.x - (width - area.width) / 2,
    y: area.y - (height - area.height) / 2,
    width,
    height,
  }
}

/** O menor retângulo que contém os dois. */
function union(a: Readonly<Box>, b: Readonly<Box>): Box {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)

  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  }
}

/**
 * O retângulo do desenho, quando o arquivo diz o tamanho do quadro. A regra de origem
 * é a mesma da Sprite: sem origem escrita, o quadro fica centrado na posição.
 */
function spriteArea(data: EntityData): Box | null {
  const sprite = data.sprite
  if (sprite === undefined) return null

  const { frameWidth, frameHeight } = sprite
  if (frameWidth === undefined || frameHeight === undefined) return null

  return {
    x: data.x + (sprite.originX ?? -(frameWidth / 2)),
    y: data.y + (sprite.originY ?? -(frameHeight / 2)),
    width: frameWidth,
    height: frameHeight,
  }
}

/**
 * O retângulo que a entidade ocupa, calculado direto do arquivo. O clique consulta o
 * arquivo, e não a cena viva, porque é o arquivo que manda: a cena é o reflexo dele.
 *
 * Junta a caixa de colisão com a do desenho: quem clica mira no que vê, e num
 * personagem com os pés como hitbox a cabeça não seleciona nada sem isto.
 */
export function areaOf(data: EntityData): Box {
  const drawn = spriteArea(data)
  const area = hitboxArea(data)

  return drawn === null ? area : union(area, drawn)
}

function hitboxArea(data: EntityData): Box {
  const shape = data.hitbox

  if (shape === undefined) {
    return { x: data.x, y: data.y, width: DEFAULT_HITBOX_SIZE, height: DEFAULT_HITBOX_SIZE }
  }

  const offsetX = shape.offsetX ?? 0
  const offsetY = shape.offsetY ?? 0

  if (shape.kind === 'circle') {
    return {
      x: data.x + offsetX - shape.radius,
      y: data.y + offsetY - shape.radius,
      width: shape.radius * 2,
      height: shape.radius * 2,
    }
  }

  return {
    x: data.x + offsetX,
    y: data.y + offsetY,
    width: shape.width,
    height: shape.height,
  }
}

/** O ponto caiu dentro do retângulo? */
export function inside(area: Readonly<Box>, x: number, y: number): boolean {
  return x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height
}

/**
 * Quem está sob o ponteiro, ou null. Procura de trás para a frente: quem está por
 * cima no desenho é quem se pega primeiro.
 */
export function pickAt(entities: readonly EntityData[], x: number, y: number): EntityData | null {
  for (let i = entities.length - 1; i >= 0; i--) {
    if (inside(enlarge(areaOf(entities[i])), x, y)) return entities[i]
  }
  return null
}
