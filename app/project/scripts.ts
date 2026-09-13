import { Entity } from '@/engine'

import { FOLDERS, isBlocksFile, scriptPath, scriptPathFor } from './format'
import { ScriptError } from './ModuleRegistry'

import type { ModuleRegistry, ScriptSource } from './ModuleRegistry'
import type { EntityClassFor, EntityMaker } from './load'
import type { ProjectStore } from './store'

/**
 * Liga a pasta `scripts/` do projeto às classes que a cena usa: lê o texto do disco
 * e, dado um registro já montado, diz qual classe dá comportamento a cada entidade.
 */

/** Extensões que valem como script. `.tsx` não entra: um jogo não desenha com JSX. */
const SCRIPT_EXTENSION = '.ts'

/** Arquivo que é só declaração de tipo não vira módulo, e compilá-lo daria vazio. */
const TYPES_EXTENSION = '.d.ts'

/**
 * Lê o texto de todos os scripts do projeto. Pasta ausente devolve lista vazia.
 *
 * Só o texto: quem compila é o registro, e ele nasce na hora de jogar, a partir do
 * que está na memória do editor. Assim rodar mostra o que está na tela, salvo ou não.
 */
export async function readScriptSources(store: ProjectStore): Promise<ScriptSource[]> {
  const names = (await store.list(FOLDERS.scripts)).filter((name) => {
    const lowered = name.toLowerCase()
    return lowered.endsWith(SCRIPT_EXTENSION) && !lowered.endsWith(TYPES_EXTENSION)
  })

  return Promise.all(
    names.map(async (name) => ({
      file: scriptPath(name),
      source: await store.readFile(scriptPath(name)),
    })),
  )
}

/** Um arquivo de blocos, como veio do disco. */
export interface BlockSource {
  /** O script a que ele pertence, como `scripts/Heroi.ts`. */
  file: string
  json: string
}

/**
 * Lê os arquivos de blocos do projeto. Pasta ausente devolve lista vazia.
 *
 * O texto vai cru para o editor: quem entende o formato é o Blockly, e quem o traduz
 * para o modelo é `blocks/`.
 */
export async function readBlockSources(store: ProjectStore): Promise<BlockSource[]> {
  const names = (await store.list(FOLDERS.scripts)).filter(isBlocksFile)

  return Promise.all(
    names.map(async (name) => ({
      file: scriptPathFor(scriptPath(name)),
      json: await store.readFile(scriptPath(name)),
    })),
  )
}

/** O valor exportado é mesmo uma classe de entidade? */
function isEntityClass(value: unknown): value is EntityMaker {
  if (typeof value !== 'function') return false
  return value === Entity || value.prototype instanceof Entity
}

/**
 * A função que o carregador usa para achar a classe de cada entidade. Entidade sem
 * script devolve null, e vira uma entidade comum, parada.
 */
export function entityClassFrom(registry: ModuleRegistry): EntityClassFor {
  return (data) => {
    if (data.script === undefined) return null

    const file = scriptPath(data.script)
    const exported = registry.loadDefault(file)

    // Conferido aqui, e não lá na frente: uma função qualquer só estouraria ao
    // construir a entidade, e uma classe que não é entidade só ao desenhar.
    if (!isEntityClass(exported)) {
      throw new ScriptError(
        file,
        'o `export default` precisa ser uma classe de entidade, feita com `extends Entity` ou com `defineEntity`',
      )
    }

    return exported
  }
}
