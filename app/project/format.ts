import layout from './layout.json'

/**
 * O formato de um jogo em disco. Tudo aqui é texto legível de propósito:
 * dá para versionar no git e resolver um conflito na mão.
 *
 * Os nomes de arquivo e de pasta moram em `layout.json` porque a exportação, que roda
 * fora do editor, precisa dos mesmos, e duas cópias acabariam divergindo.
 */

/** Versão do formato. Sobe quando uma mudança quebra a leitura do que já existe. */
export const FORMAT_VERSION = 1

/** Nome do manifesto dentro da pasta do projeto. */
export const PROJECT_FILE = layout.projectFile

/**
 * O manifesto do jogo exportado, ao lado do `projeto.json`. Não é versionado: quem o
 * grava e quem o lê saem juntos no mesmo pacote, da mesma versão da engine.
 */
export const GAME_MANIFEST = layout.gameManifest

/** Um arquivo do usuário já compilado para JavaScript, como sai da exportação. */
export interface CompiledScript {
  /** Caminho dentro do projeto, como `scripts/Heroi.ts`. */
  file: string
  code: string
}

/** `jogo.json`: os scripts já compilados e os assets que vieram no pacote. */
export interface GameManifest {
  scripts: CompiledScript[]
  /** Nomes dos arquivos em `assets/`. */
  assets: string[]
}

/** A pasta que o jogo exportado lê ao abrir, servida pela casca em `/dados`. */
export const GAME_DATA_FOLDER = layout.gameDataFolder

/** Onde cada tipo de arquivo mora, a partir da raiz do projeto. */
export const FOLDERS: Readonly<typeof layout.folders> = layout.folders

/** `projeto.json`: o que vale para o jogo inteiro. */
export interface ProjectFile {
  format: number
  name: string
  /** Identidade do jogo exportado, que vira o `appId` e a pasta de save; o `name` é só o que aparece na tela. */
  id?: string
  /** Nome de um arquivo em `assets/` que vira o ícone do jogo exportado; sem ele, vale o ícone padrão. */
  icon?: string
  /** Resolução interna, em pixels de mundo. */
  width: number
  height: number
  /** Quantas vezes ampliar na tela. Inteiro mantém o pixel quadrado. */
  scale: number
  /** Ações do jogo e os códigos de tecla de cada uma. */
  keys: Record<string, string[]>
  /** Nomes dos arquivos em `cenas/`, sem a extensão. */
  scenes: string[]
  /** Qual cena abre primeiro. */
  startScene: string
}

/** Uma forma de colisão, como aparece no arquivo. */
export type ShapeData =
  | { kind: 'box'; width: number; height: number; offsetX?: number; offsetY?: number }
  | { kind: 'circle'; radius: number; offsetX?: number; offsetY?: number }

/** Uma folha de sprites, apontando para um arquivo em `assets/`. */
export interface SpriteData {
  asset: string
  frameWidth?: number
  frameHeight?: number
  originX?: number
  originY?: number
}

/** Uma animação, como aparece no arquivo. */
export interface AnimationData {
  frames: number[]
  frameDuration?: number
  loop?: boolean
}

/**
 * O mapa como desenho de texto mais uma legenda. Assim um diff do git mostra
 * o cenário mudando, em vez de uma parede de números.
 */
export interface TileMapData {
  tileSize: number
  /** Que número cada caractere do desenho vale. Zero é chão. */
  legend: Record<string, number>
  rows: string[]
  /** Cor de cada valor de tile, a partir do 1. */
  colors: string[]
}

/** Uma entidade posicionada na cena. */
export interface EntityData {
  id: string
  name: string
  x: number
  y: number
  /** Arquivo em `scripts/` que dá comportamento a ela. Usado a partir da rodada 3. */
  script?: string
  color?: string
  /** Falso deixa a entidade fora do desenho, sem tirar a colisão. */
  visible?: boolean
  hitbox?: ShapeData
  sprite?: SpriteData
  animation?: AnimationData
}

/** `cenas/<nome>.json`: o que existe numa fase. */
export interface SceneFile {
  format: number
  name: string
  tileMap: TileMapData | null
  entities: EntityData[]
  /** Id da entidade que a câmera segue. Sem isso, a câmera fica parada. */
  cameraFollows?: string
}

/** Caminho do arquivo de uma cena, a partir da raiz do projeto. */
export function scenePath(name: string): string {
  return `${FOLDERS.scenes}/${name}.json`
}

/** Caminho de um asset, a partir da raiz do projeto. */
export function assetPath(name: string): string {
  return `${FOLDERS.assets}/${name}`
}

/** Caminho de um script, a partir da raiz do projeto. */
export function scriptPath(name: string): string {
  return `${FOLDERS.scripts}/${name}`
}

/** Extensão do arquivo de blocos que acompanha um script montado em peças. */
export const BLOCKS_EXTENSION = '.blocos.json'

/** O arquivo de blocos de um script: `scripts/Heroi.ts` vira `scripts/Heroi.blocos.json`. */
export function blocksPathFor(script: string): string {
  // Minúscula na comparação: `readScriptSources` aceita `Heroi.TS`, e os blocos dele também.
  const base = script.toLowerCase().endsWith('.ts') ? script.slice(0, -3) : script
  return base + BLOCKS_EXTENSION
}

/** O script a que um arquivo de blocos pertence. */
export function scriptPathFor(blocks: string): string {
  return blocks.slice(0, -BLOCKS_EXTENSION.length) + '.ts'
}

/** O arquivo é um arquivo de blocos? */
export function isBlocksFile(name: string): boolean {
  return name.toLowerCase().endsWith(BLOCKS_EXTENSION)
}
