import { GAME_ID, MAX_ID } from '@/electron/game-app-id.cjs'
import { unsafeReason } from '@/electron/safe-name.cjs'

import { FOLDERS, FORMAT_VERSION, GAME_MANIFEST } from './format'

import type {
  AnimationData,
  EntityData,
  GameManifest,
  ProjectFile,
  SceneFile,
  ShapeData,
  SpriteData,
  TileMapData,
} from './format'

/** Maior valor de tile que cabe na grade, que é de bytes. */
const MAX_TILE_VALUE = 255

/**
 * Erro de leitura de projeto. A mensagem é em pt-BR e diz onde está o problema,
 * porque quem lê é o usuário da engine, não quem a escreveu.
 */
export class ProjectFormatError extends Error {
  /** Onde no arquivo o problema está, como `entities[2].x`. */
  readonly path: string

  constructor(path: string, message: string) {
    super(`${path}: ${message}`)
    this.name = 'ProjectFormatError'
    this.path = path
  }
}

function fail(path: string, message: string): never {
  throw new ProjectFormatError(path, message)
}

/** Faltar e estar errado são problemas diferentes, e a mensagem tem que dizer qual é. */
function present(value: unknown, path: string): unknown {
  if (value === undefined) fail(path, 'está faltando')
  return value
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  present(value, path)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(path, 'deveria ser um objeto')
  }
  return value as Record<string, unknown>
}

function asString(value: unknown, path: string): string {
  present(value, path)
  if (typeof value !== 'string' || value === '') fail(path, 'deveria ser um texto não vazio')
  return value
}

function asBoolean(value: unknown, path: string): boolean {
  present(value, path)
  if (typeof value !== 'boolean') fail(path, 'deveria ser true ou false')
  return value
}

function asNumber(value: unknown, path: string): number {
  present(value, path)
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'deveria ser um número')
  return value
}

function asInteger(value: unknown, path: string, least: number, most: number): number {
  const parsed = asNumber(value, path)
  if (!Number.isInteger(parsed) || parsed < least || parsed > most) {
    fail(path, `deveria ser um inteiro de ${least} a ${most}, e é ${parsed}`)
  }
  return parsed
}

function asPositiveInt(value: unknown, path: string): number {
  return asInteger(value, path, 1, Number.MAX_SAFE_INTEGER)
}

/**
 * Nome de arquivo que não escapa da pasta do projeto nem confunde o sistema.
 * A regra é a mesma que a cerca do Electron aplica, e mora em electron/safe-name.cjs:
 * duas cópias divergiam, e um nome recusado lá passava aqui sem uma palavra.
 */
function asSafeName(value: unknown, path: string, canSuggest = true): string {
  const name = asString(value, path)
  const reason = unsafeReason(name)
  if (reason !== null) {
    const suggestion = canSuggest ? lastSegment(name) : null
    if (suggestion !== null) {
      fail(path, `"${name}" é um caminho, e aqui só vale o nome do arquivo: escreva "${suggestion}"`)
    }
    fail(path, `"${name}" não serve como nome de arquivo: ${reason}`)
  }
  return name
}

/**
 * O que o autor provavelmente quis dizer quando escreveu um caminho no lugar de um nome:
 * o último segmento. Só devolve o que a mesma regra aceitaria, porque sugerir um nome que
 * a próxima leitura recusa mandaria o autor de um erro para outro; e null quando o valor
 * não tem separador, que é o caso em que a frase de `unsafeReason` já diz tudo.
 */
function lastSegment(name: string): string | null {
  if (!/[\\/]/.test(name)) return null

  const segments = name.split(/[\\/]/).filter((segment) => segment !== '')
  const last = segments[segments.length - 1]
  return last !== undefined && unsafeReason(last) === null ? last : null
}

function asGameId(value: unknown, path: string): string {
  const id = asString(value, path)
  // A forma e o teto vêm de `electron/game-app-id.cjs`, a mesma casa que a casca e a
  // exportação usam — e não de uma cópia aqui. Uma cópia sem o teto deixava o editor abrir,
  // calado, um `id` de 200 caracteres que a exportação depois descartava e trocava por outro,
  // mandando o save de quem já jogava para uma pasta diferente.
  if (id.length > MAX_ID || !GAME_ID.test(id)) {
    fail(
      path,
      `"${id}" não é uma identidade de jogo: a forma é nome-1a2b3c4d, em minúsculas, terminando em 8 dígitos hexadecimais`,
    )
  }
  return id
}

function asArray(value: unknown, path: string): unknown[] {
  present(value, path)
  if (!Array.isArray(value)) fail(path, 'deveria ser uma lista')
  return value
}

function optional<T>(
  value: unknown,
  path: string,
  read: (value: unknown, path: string) => T,
): T | undefined {
  return value === undefined ? undefined : read(value, path)
}

function checkFormat(value: unknown, path: string): number {
  const format = asPositiveInt(value, path)
  if (format > FORMAT_VERSION) {
    fail(
      path,
      `foi salvo na versão ${format} do formato, e esta engine lê até a ${FORMAT_VERSION}. Atualize a Stealthy Engine.`,
    )
  }
  return format
}

function readKeys(value: unknown, path: string): Record<string, string[]> {
  const raw = asRecord(value, path)
  const keys: Record<string, string[]> = {}

  for (const action of Object.keys(raw)) {
    const codes = asArray(raw[action], `${path}.${action}`)
    keys[action] = codes.map((code, i) => asString(code, `${path}.${action}[${i}]`))
  }

  return keys
}

/**
 * Lê e valida o `jogo.json` do jogo exportado. É borda como qualquer arquivo de
 * projeto: a pasta instalada pode ter sido mexida à mão.
 */
export function readGameManifest(value: unknown, prefix = GAME_MANIFEST): GameManifest {
  const raw = asRecord(value, prefix)

  const scripts = asArray(raw.scripts, `${prefix}.scripts`).map((item, i) => {
    const path = `${prefix}.scripts[${i}]`
    const script = asRecord(item, path)

    const file = asString(script.file, `${path}.file`)
    const folder = `${FOLDERS.scripts}/`
    if (!file.startsWith(folder)) fail(`${path}.file`, `deveria estar em ${folder}, e é "${file}"`)
    // Sem sugestão: o valor fatiado não é o que está escrito no arquivo, e o nome que
    // `lastSegment` devolveria seria recusado pelo prefixo acima na leitura seguinte.
    asSafeName(file.slice(folder.length), `${path}.file`, false)

    return { file, code: asString(script.code, `${path}.code`) }
  })

  const assets = asArray(raw.assets, `${prefix}.assets`).map((name, i) =>
    asSafeName(name, `${prefix}.assets[${i}]`),
  )

  return { scripts, assets }
}

/** Lê e valida o `projeto.json`. Lança ProjectFormatError com o caminho do erro. */
export function readProjectFile(value: unknown, prefix = 'projeto'): ProjectFile {
  const raw = asRecord(value, prefix)

  // Sem sugestão em `scenes` e `startScene`: esses campos têm regra cruzada (nome repetido,
  // início fora da lista) que `unsafeReason` não conhece, e o último segmento podia cair nela.
  const scenes = asArray(raw.scenes, `${prefix}.scenes`).map((name, i) =>
    asSafeName(name, `${prefix}.scenes[${i}]`, false),
  )
  if (scenes.length === 0) fail(`${prefix}.scenes`, 'o jogo precisa de pelo menos uma cena')

  const seen = new Set<string>()
  for (const name of scenes) {
    if (seen.has(name)) fail(`${prefix}.scenes`, `a cena "${name}" aparece mais de uma vez`)
    seen.add(name)
  }

  const startScene = asSafeName(raw.startScene, `${prefix}.startScene`, false)
  if (!seen.has(startScene)) {
    fail(`${prefix}.startScene`, `"${startScene}" não está na lista de cenas`)
  }

  return {
    format: checkFormat(raw.format, `${prefix}.format`),
    name: asString(raw.name, `${prefix}.name`),
    // Sem o id no retorno, salvar o projeto apagaria a identidade dele, e quem joga o
    // jogo exportado perderia o save na atualização seguinte.
    id: optional(raw.id, `${prefix}.id`, asGameId),
    // Nome de asset e não caminho: `asSafeName` recusa `..` e separador, então o ícone não
    // aponta para fora da pasta `assets/` mesmo vindo de um projeto de outra pessoa.
    icon: optional(raw.icon, `${prefix}.icon`, asSafeName),
    width: asPositiveInt(raw.width, `${prefix}.width`),
    height: asPositiveInt(raw.height, `${prefix}.height`),
    scale: asPositiveInt(raw.scale, `${prefix}.scale`),
    keys: readKeys(raw.keys, `${prefix}.keys`),
    scenes,
    startScene,
  }
}

function readShape(value: unknown, path: string): ShapeData {
  const raw = asRecord(value, path)
  const kind = asString(raw.kind, `${path}.kind`)

  if (kind === 'circle') {
    return {
      kind: 'circle',
      radius: asNumber(raw.radius, `${path}.radius`),
      offsetX: optional(raw.offsetX, `${path}.offsetX`, asNumber),
      offsetY: optional(raw.offsetY, `${path}.offsetY`, asNumber),
    }
  }

  if (kind === 'box') {
    return {
      kind: 'box',
      width: asNumber(raw.width, `${path}.width`),
      height: asNumber(raw.height, `${path}.height`),
      offsetX: optional(raw.offsetX, `${path}.offsetX`, asNumber),
      offsetY: optional(raw.offsetY, `${path}.offsetY`, asNumber),
    }
  }

  return fail(`${path}.kind`, `"${kind}" não existe; use "box" ou "circle"`)
}

function readSprite(value: unknown, path: string): SpriteData {
  const raw = asRecord(value, path)
  return {
    asset: asSafeName(raw.asset, `${path}.asset`),
    frameWidth: optional(raw.frameWidth, `${path}.frameWidth`, asPositiveInt),
    frameHeight: optional(raw.frameHeight, `${path}.frameHeight`, asPositiveInt),
    originX: optional(raw.originX, `${path}.originX`, asNumber),
    originY: optional(raw.originY, `${path}.originY`, asNumber),
  }
}

function readAnimation(value: unknown, path: string): AnimationData {
  const raw = asRecord(value, path)

  const frames = asArray(raw.frames, `${path}.frames`).map((frame, i) =>
    asInteger(frame, `${path}.frames[${i}]`, 0, Number.MAX_SAFE_INTEGER),
  )
  if (frames.length === 0) fail(`${path}.frames`, 'a animação precisa de pelo menos um quadro')

  return {
    frames,
    frameDuration: optional(raw.frameDuration, `${path}.frameDuration`, asNumber),
    loop: optional(raw.loop, `${path}.loop`, asBoolean),
  }
}

function readTileMap(value: unknown, path: string): TileMapData {
  const raw = asRecord(value, path)

  const legendRaw = asRecord(raw.legend, `${path}.legend`)
  const legend: Record<string, number> = {}
  let biggest = 0

  for (const symbol of Object.keys(legendRaw)) {
    if (symbol.length !== 1) {
      fail(`${path}.legend`, `"${symbol}" deveria ser um único caractere`)
    }
    const tile = asInteger(legendRaw[symbol], `${path}.legend.${symbol}`, 0, MAX_TILE_VALUE)
    legend[symbol] = tile
    if (tile > biggest) biggest = tile
  }

  const colors = asArray(raw.colors, `${path}.colors`).map((color, i) =>
    asString(color, `${path}.colors[${i}]`),
  )
  if (colors.length < biggest) {
    fail(
      `${path}.colors`,
      `a legenda vai até o tile ${biggest}, então faltam cores: são ${colors.length} e precisam ser ${biggest}`,
    )
  }

  const rows = asArray(raw.rows, `${path}.rows`).map((row, i) => asString(row, `${path}.rows[${i}]`))
  if (rows.length === 0) fail(`${path}.rows`, 'o mapa precisa de pelo menos uma linha')

  const width = rows[0].length
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].length !== width) {
      fail(`${path}.rows[${i}]`, `tem ${rows[i].length} colunas, e a primeira linha tem ${width}`)
    }
    for (const symbol of rows[i]) {
      if (!(symbol in legend)) {
        fail(`${path}.rows[${i}]`, `o caractere "${symbol}" não está na legenda`)
      }
    }
  }

  return {
    tileSize: asPositiveInt(raw.tileSize, `${path}.tileSize`),
    legend,
    rows,
    colors,
  }
}

function readEntity(value: unknown, path: string): EntityData {
  const raw = asRecord(value, path)
  return {
    id: asString(raw.id, `${path}.id`),
    name: asString(raw.name, `${path}.name`),
    x: asNumber(raw.x, `${path}.x`),
    y: asNumber(raw.y, `${path}.y`),
    script: optional(raw.script, `${path}.script`, asSafeName),
    color: optional(raw.color, `${path}.color`, asString),
    visible: optional(raw.visible, `${path}.visible`, asBoolean),
    hitbox: optional(raw.hitbox, `${path}.hitbox`, readShape),
    sprite: optional(raw.sprite, `${path}.sprite`, readSprite),
    animation: optional(raw.animation, `${path}.animation`, readAnimation),
  }
}

/**
 * Lê e valida uma cena. O prefixo aparece na mensagem de erro, então passe o
 * caminho do arquivo quando houver mais de uma cena, ou o erro não diz qual é.
 */
export function readSceneFile(value: unknown, prefix = 'cena'): SceneFile {
  const raw = asRecord(value, prefix)

  const entities = asArray(raw.entities, `${prefix}.entities`).map((entity, i) =>
    readEntity(entity, `${prefix}.entities[${i}]`),
  )

  const seen = new Set<string>()
  for (const entity of entities) {
    if (seen.has(entity.id)) {
      fail(`${prefix}.entities`, `o id "${entity.id}" aparece mais de uma vez`)
    }
    seen.add(entity.id)
  }

  const cameraFollows = optional(raw.cameraFollows, `${prefix}.cameraFollows`, asString)
  if (cameraFollows !== undefined && !seen.has(cameraFollows)) {
    fail(`${prefix}.cameraFollows`, `não existe entidade com o id "${cameraFollows}"`)
  }

  return {
    format: checkFormat(raw.format, `${prefix}.format`),
    name: asString(raw.name, `${prefix}.name`),
    tileMap:
      raw.tileMap === null || raw.tileMap === undefined
        ? null
        : readTileMap(raw.tileMap, `${prefix}.tileMap`),
    entities,
    cameraFollows,
  }
}
