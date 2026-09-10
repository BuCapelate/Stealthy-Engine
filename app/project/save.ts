import { FORMAT_VERSION, scenePath } from './format'

import type { EntityData, SceneFile, ShapeData } from './format'
import type { ProjectStore } from './store'

/**
 * Grava uma cena de volta em disco.
 *
 * A regra que manda aqui: **o editor só escreve o que ele sabe editar**. Tudo o mais
 * do arquivo passa intacto, a partir do JSON como veio. Serializar a partir dos nossos
 * tipos apagaria, no primeiro salvamento, qualquer campo que o usuário tenha escrito à
 * mão e que o `format.ts` ainda não modele.
 */

/** Os campos de uma entidade que o inspetor mexe. O resto do arquivo é intocado. */
export const EDITED = ['name', 'x', 'y', 'color', 'visible', 'hitbox'] as const

/** Um campo que o editor sabe mudar. É desta lista que o inspetor tira o que aceita. */
export type EditedField = (typeof EDITED)[number]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Indexa as entidades do arquivo original pelo id, para casar com as editadas. */
function originalEntities(raw: Record<string, unknown>): Map<string, Record<string, unknown>> {
  const found = new Map<string, Record<string, unknown>>()
  if (!Array.isArray(raw.entities)) return found

  for (const item of raw.entities) {
    if (isRecord(item) && typeof item.id === 'string') found.set(item.id, item)
  }
  return found
}

/**
 * A forma é o único campo composto que o inspetor mexe, então ela também mescla com a
 * do arquivo. Trocar o tipo da forma descarta o resto de propósito: sem isso, um
 * retângulo virado círculo carregaria largura e altura para sempre.
 */
function mergeShape(shape: ShapeData | undefined, previous: unknown): unknown {
  if (shape === undefined) return undefined
  if (!isRecord(previous) || previous.kind !== shape.kind) return shape

  return { ...previous, ...shape }
}

function entityToJson(
  data: EntityData,
  original: Record<string, unknown> | undefined,
): Record<string, unknown> {
  // Sem original é entidade nova: aí o arquivo inteiro dela sai daqui mesmo.
  const out: Record<string, unknown> =
    original === undefined
      ? { id: data.id, script: data.script, sprite: data.sprite, animation: data.animation }
      : { ...original }

  out.id = data.id
  for (const field of EDITED) out[field] = data[field]
  out.hitbox = mergeShape(data.hitbox, original?.hitbox)

  return out
}

/**
 * O texto do arquivo de cena. `original` é o JSON como foi lido; passe null
 * só para cena que nunca existiu em disco.
 */
export function sceneToJson(scene: SceneFile, original: unknown): string {
  const raw = isRecord(original) ? original : {}
  const previous = originalEntities(raw)

  const out: Record<string, unknown> = { ...raw }

  // Gravar é reescrever no formato desta engine, então a versão é a dela.
  out.format = FORMAT_VERSION
  out.name = scene.name
  out.cameraFollows = scene.cameraFollows
  out.entities = scene.entities.map((entity) => entityToJson(entity, previous.get(entity.id)))

  // O editor ainda não desenha mapa, então o do arquivo passa intocado. Só a cena que
  // nunca existiu em disco tem o mapa escrito a partir do que está em memória, e
  // arquivo que nunca teve a chave continua sem ela.
  if (scene.tileMap === null) {
    if ('tileMap' in raw) out.tileMap = null
  } else {
    out.tileMap = raw.tileMap ?? scene.tileMap
  }

  // Termina em quebra de linha: é o que o git espera, e evita diff de arquivo inteiro.
  return `${JSON.stringify(out, null, 2)}\n`
}

/** Grava a cena e devolve o texto que foi para o disco. */
export async function saveScene(
  store: ProjectStore,
  name: string,
  scene: SceneFile,
  original: unknown,
): Promise<string> {
  const text = sceneToJson(scene, original)
  await store.writeFile(scenePath(name), text)
  return text
}
