/** O cenário desenhado como texto: # é parede, ponto é chão. */
const LAYOUT = [
  '####################',
  '#..................#',
  '#..####....####....#',
  '#..................#',
  '#....##......##....#',
  '#..................#',
  '#..####....####....#',
  '#..................#',
  '#....##......##....#',
  '#..................#',
  '#..####....####....#',
  '#..................#',
  '#..................#',
  '#..................#',
  '####################',
]

export const TILE_SIZE = 16

/** O mesmo cenário em números, que é o que o TileMap espera. */
export const MAP = LAYOUT.map((row) => [...row].map((cell) => (cell === '#' ? 1 : 0)))

/** Converte coluna e linha em pixels de mundo, no centro do tile. */
export function tileCenter(col: number, row: number): [number, number] {
  return [col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2]
}

/** Onde cada moeda nasce, em coluna e linha. */
export const COIN_SPOTS: Array<[number, number]> = [
  [2, 1],
  [9, 1],
  [17, 1],
  [2, 5],
  [17, 5],
  [2, 9],
  [17, 9],
  [9, 12],
]
