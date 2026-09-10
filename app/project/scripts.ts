import { Entity } from '@/engine'

import { loadCompiler } from './compile'
import { FOLDERS, scriptPath } from './format'
import { ModuleRegistry, ScriptError } from './ModuleRegistry'

import type { EntityClassFor, EntityMaker } from './load'
import type { ProjectStore } from './store'

/**
 * Liga a pasta `scripts/` do projeto ao registro de módulos: lê o que está em disco,
 * compila e entrega, para cada entidade, a classe que o script dela define.
 */

/** Extensões que valem como script. `.tsx` não entra: um jogo não desenha com JSX. */
const SCRIPT_EXTENSION = '.ts'

/** Arquivo que é só declaração de tipo não vira módulo, e compilá-lo daria vazio. */
const TYPES_EXTENSION = '.d.ts'

/** Lê todos os scripts do projeto e monta o registro. Pasta ausente devolve vazio. */
export async function readScripts(store: ProjectStore): Promise<ModuleRegistry> {
  await loadCompiler()

  const names = (await store.list(FOLDERS.scripts)).filter((name) => {
    const lowered = name.toLowerCase()
    return lowered.endsWith(SCRIPT_EXTENSION) && !lowered.endsWith(TYPES_EXTENSION)
  })

  const sources = await Promise.all(
    names.map(async (name) => ({
      file: scriptPath(name),
      source: await store.readFile(scriptPath(name)),
    })),
  )

  return new ModuleRegistry(sources)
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
