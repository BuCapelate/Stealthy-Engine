import { fromWorkspace } from './fromWorkspace'
import { BlockError, generate } from './generate'

import type { SavedWorkspace } from './fromWorkspace'

/**
 * Quem manda no `.ts` de um script montado em peças.
 *
 * É aqui que mora o risco da mão única: dois lugares descrevendo o mesmo script. Se
 * esta regra errar para o lado dos blocos, uma edição feita à mão some na próxima peça
 * mexida. Por isso, na dúvida, os blocos **não** escrevem.
 */

/** O que as peças produzem agora: o código, ou a frase que impede de gerar. */
export type BlocksResult = { code: string } | { problem: string }

/**
 * - `blocks`: o `.ts` é exatamente o que as peças geram, e elas continuam escrevendo.
 * - `hand`: o `.ts` é diferente, então alguém editou à mão, e as peças param.
 * - `unknown`: as peças estão incompletas e não geram nada para comparar. Tratar isso
 *   como `blocks` apagaria uma edição à mão assim que a montagem ficasse completa.
 */
export type Ownership = 'blocks' | 'hand' | 'unknown'

/**
 * O código que um arquivo de blocos descreve. Montagem pela metade, com buraco vazio, é
 * o estado normal de quem está montando, e por isso vira resultado, e não exceção.
 */
export function codeFromBlocks(json: string, name: string): BlocksResult {
  let saved: SavedWorkspace
  try {
    saved = JSON.parse(json) as SavedWorkspace
  } catch {
    return { problem: 'o arquivo de blocos está corrompido e não pôde ser lido.' }
  }

  try {
    return { code: generate(fromWorkspace(saved, name)) }
  } catch (problem) {
    if (problem instanceof BlockError) return { problem: problem.message }
    throw problem
  }
}

/**
 * Quem manda no script agora, comparando o `.ts` com o que as peças geram.
 *
 * `lastWritten` é o último código que as peças escreveram nesta sessão. Com ele, deixar
 * a montagem pela metade e voltar à aba não vira dúvida: o `.ts` ainda é o que elas
 * escreveram, então ninguém mexeu à mão.
 */
export function ownershipOf(
  json: string,
  name: string,
  source: string,
  lastWritten?: string,
): Ownership {
  if (source === lastWritten) return 'blocks'

  const result = codeFromBlocks(json, name)
  if ('problem' in result) return 'unknown'

  return result.code === source ? 'blocks' : 'hand'
}
