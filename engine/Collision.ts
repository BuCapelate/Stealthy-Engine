import type { Box, Collidable, Contact, IsSolidFn } from './types'

/**
 * Encolhe a borda em uma fração de pixel: sem isso, um retângulo que termina
 * exatamente no limite do tile faria a coluna seguinte contar como tocada.
 */
const EDGE_EPSILON = 0.001

/** Retângulos de rascunho, para o caminho quente não alocar a cada checagem. */
const scratchA: Box = { x: 0, y: 0, width: 0, height: 0 }
const scratchB: Box = { x: 0, y: 0, width: 0, height: 0 }

/**
 * Rascunho só do movimento. Separado dos outros dois de propósito: o movimento
 * segura o retângulo enquanto chama isSolid, que é código de quem usa a engine
 * e pode chamar overlaps de dentro. Com um rascunho próprio, isso não corrompe.
 */
const scratchMove: Box = { x: 0, y: 0, width: 0, height: 0 }

/** Escreve em out o retângulo que envolve a forma da entidade, sem alocar. */
export function boundsInto(entity: Collidable, out: Box): Box {
  const shape = entity.hitbox

  if (shape.kind === 'circle') {
    out.x = entity.x + shape.offsetX - shape.radius
    out.y = entity.y + shape.offsetY - shape.radius
    out.width = shape.radius * 2
    out.height = shape.radius * 2
    return out
  }

  out.x = entity.x + shape.offsetX
  out.y = entity.y + shape.offsetY
  out.width = shape.width
  out.height = shape.height
  return out
}

/** O retângulo que envolve a forma da entidade, já em coordenadas de mundo. */
export function bounds(entity: Collidable): Box {
  return boundsInto(entity, { x: 0, y: 0, width: 0, height: 0 })
}

/** Dois retângulos se tocam quando se sobrepõem nos dois eixos ao mesmo tempo. */
export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

/** Dois círculos se tocam quando a distância entre os centros é menor que a soma dos raios. */
export function circlesOverlap(
  ax: number,
  ay: number,
  aRadius: number,
  bx: number,
  by: number,
  bRadius: number,
): boolean {
  const dx = ax - bx
  const dy = ay - by
  const reach = aRadius + bRadius
  return dx * dx + dy * dy < reach * reach
}

/** Um círculo toca um retângulo quando o ponto mais próximo da caixa cai dentro do raio. */
export function boxCircleOverlap(
  rect: Box,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width))
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height))
  const dx = cx - nearestX
  const dy = cy - nearestY
  return dx * dx + dy * dy < radius * radius
}

/** Duas entidades se tocam, qualquer que seja a combinação de retângulo e círculo. */
export function overlaps(a: Collidable, b: Collidable): boolean {
  const shapeA = a.hitbox
  const shapeB = b.hitbox

  if (shapeA.kind === 'circle' && shapeB.kind === 'circle') {
    return circlesOverlap(
      a.x + shapeA.offsetX,
      a.y + shapeA.offsetY,
      shapeA.radius,
      b.x + shapeB.offsetX,
      b.y + shapeB.offsetY,
      shapeB.radius,
    )
  }

  if (shapeA.kind === 'circle') {
    return boxCircleOverlap(
      boundsInto(b, scratchB),
      a.x + shapeA.offsetX,
      a.y + shapeA.offsetY,
      shapeA.radius,
    )
  }

  if (shapeB.kind === 'circle') {
    return boxCircleOverlap(
      boundsInto(a, scratchA),
      b.x + shapeB.offsetX,
      b.y + shapeB.offsetY,
      shapeB.radius,
    )
  }

  return boxesOverlap(boundsInto(a, scratchA), boundsInto(b, scratchB))
}

/** O ponto está dentro da forma da entidade: borda inclusiva à esquerda e em cima, exclusiva à direita e embaixo; no círculo, o raio conta. */
export function containsPoint(entity: Collidable, x: number, y: number): boolean {
  const shape = entity.hitbox

  if (shape.kind === 'circle') {
    const dx = x - (entity.x + shape.offsetX)
    const dy = y - (entity.y + shape.offsetY)
    return dx * dx + dy * dy <= shape.radius * shape.radius
  }

  const rect = boundsInto(entity, scratchA)
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height
}

/** Este retângulo encosta em algum tile sólido? */
function touchesSolid(rect: Box, isSolid: IsSolidFn, tileSize: number): boolean {
  const firstCol = Math.floor(rect.x / tileSize)
  const lastCol = Math.floor((rect.x + rect.width - EDGE_EPSILON) / tileSize)
  const firstRow = Math.floor(rect.y / tileSize)
  const lastRow = Math.floor((rect.y + rect.height - EDGE_EPSILON) / tileSize)

  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      if (isSolid(col, row)) return true
    }
  }
  return false
}

/**
 * Move a entidade e a empurra para fora das paredes, resolvendo um eixo por vez.
 * É essa ordem que faz deslizar ao longo da parede em vez de grudar nela.
 * Contra o mapa, o círculo colide pelo retângulo que o envolve.
 * Com contact, liga o lado em que o movimento foi barrado, sem desligar nenhum.
 */
export function moveAndCollide(
  entity: Collidable,
  moveX: number,
  moveY: number,
  isSolid: IsSolidFn,
  tileSize: number,
  contact?: Contact,
): void {
  // Um salto maior que meio tile passaria por cima da parede sem nunca encostar nela.
  // Fatiar o movimento é o que impede bala rápida de atravessar cenário.
  const limit = tileSize / 2
  const distance = Math.max(Math.abs(moveX), Math.abs(moveY))
  const parts = distance > limit ? Math.ceil(distance / limit) : 1

  for (let i = 0; i < parts; i++) {
    moveOnce(entity, moveX / parts, moveY / parts, isSolid, tileSize, contact)
  }
}

/** Um passo de movimento já pequeno o bastante para não pular tile. */
function moveOnce(
  entity: Collidable,
  moveX: number,
  moveY: number,
  isSolid: IsSolidFn,
  tileSize: number,
  contact: Contact | undefined,
): void {
  const shape = entity.hitbox
  const left = shape.kind === 'circle' ? shape.offsetX - shape.radius : shape.offsetX
  const top = shape.kind === 'circle' ? shape.offsetY - shape.radius : shape.offsetY

  entity.x += moveX
  let rect = boundsInto(entity, scratchMove)
  if (touchesSolid(rect, isSolid, tileSize)) {
    if (moveX > 0) {
      entity.x = Math.floor((rect.x + rect.width) / tileSize) * tileSize - left - rect.width
      if (contact !== undefined) contact.right = true
    } else if (moveX < 0) {
      entity.x = (Math.floor(rect.x / tileSize) + 1) * tileSize - left
      if (contact !== undefined) contact.left = true
    }
  }

  entity.y += moveY
  rect = boundsInto(entity, scratchMove)
  if (touchesSolid(rect, isSolid, tileSize)) {
    if (moveY > 0) {
      entity.y = Math.floor((rect.y + rect.height) / tileSize) * tileSize - top - rect.height
      if (contact !== undefined) contact.bottom = true
    } else if (moveY < 0) {
      entity.y = (Math.floor(rect.y / tileSize) + 1) * tileSize - top
      if (contact !== undefined) contact.top = true
    }
  }
}
