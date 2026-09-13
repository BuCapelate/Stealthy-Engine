import * as stealthy from '@/engine'

import { compile } from './compile'

import type { Compiled, ScriptProblem } from './compile'
import type { CompiledScript } from './format'

/**
 * Faz os arquivos do usuário virarem módulos que se enxergam.
 *
 * O usuário escreve `import { Entity } from 'stealthy'`, como em qualquer projeto
 * TypeScript. Quem resolve esse nome é este registro, e não o navegador: assim o
 * mesmo código roda igual no editor, no aplicativo e no jogo exportado, e o erro
 * aponta para o arquivo `.ts` que a pessoa escreveu.
 */

/** O nome que o usuário importa para chegar à engine. */
export const ENGINE_SPECIFIER = 'stealthy'

/**
 * O prefixo que nomeia os arquivos do usuário na pilha de erro do navegador. É por
 * ele que o editor reconhece um erro vindo de script e mostra arquivo e linha.
 */
export const SCRIPT_ORIGIN = 'stealthy:///'

/** Um arquivo do usuário, como veio do disco. */
export interface ScriptSource {
  /** Caminho dentro do projeto, como `scripts/Heroi.ts`. */
  file: string
  source: string
}

/** Erro que nasceu no script do usuário, e não na engine. Sempre diz o arquivo. */
export class ScriptError extends Error {
  /** O arquivo do projeto onde o problema apareceu. */
  readonly file: string

  constructor(file: string, message: string, options?: ErrorOptions) {
    super(`${file}: ${message}`, options)
    this.name = 'ScriptError'
    this.file = file
  }
}

/** A pasta de um caminho, ou vazio quando o arquivo está na raiz. */
function folderOf(file: string): string {
  const cut = file.lastIndexOf('/')
  return cut < 0 ? '' : file.slice(0, cut)
}

/** Resolve `.` e `..` sem tocar no disco: os caminhos aqui são chaves de um mapa. */
function normalize(path: string): string {
  const parts: string[] = []

  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      parts.pop()
      continue
    }
    parts.push(part)
  }

  return parts.join('/')
}

export class ModuleRegistry {
  private sources = new Map<string, string>()
  private compiled = new Map<string, Compiled>()
  private values = new Map<string, Record<string, unknown>>()

  /** A pilha de arquivos sendo avaliados, para um import circular virar erro claro. */
  private evaluating: string[] = []

  /** O círculo que cada arquivo encontrou enquanto era avaliado, para explicar o erro. */
  private cycles = new Map<string, string[]>()

  constructor(sources: readonly ScriptSource[]) {
    for (const script of sources) this.sources.set(normalize(script.file), script.source)
  }

  /**
   * Um registro de scripts que já vieram compilados, que é como o jogo exportado roda.
   * Imports, círculos e mensagens de erro são os mesmos do editor, e o compilador do
   * TypeScript nunca é carregado.
   */
  static fromCompiled(scripts: readonly CompiledScript[]): ModuleRegistry {
    const registry = new ModuleRegistry([])
    for (const script of scripts) {
      registry.compiled.set(normalize(script.file), { code: script.code, problems: [] })
    }
    return registry
  }

  /** O arquivo existe no projeto, como texto ou já compilado? */
  private has(file: string): boolean {
    return this.sources.has(file) || this.compiled.has(file)
  }

  /**
   * Compila tudo e devolve os problemas encontrados. Chame antes de rodar: é melhor
   * mostrar os erros de uma vez do que descobrir um a cada entidade criada.
   */
  check(): ScriptProblem[] {
    const problems: ScriptProblem[] = []
    for (const file of this.sources.keys()) problems.push(...this.compileOnce(file).problems)
    return problems
  }

  /** Avalia o arquivo, uma vez só, e devolve o que ele exporta. */
  load(file: string): Record<string, unknown> {
    const path = normalize(file)

    const known = this.values.get(path)
    if (known !== undefined) {
      // Já avaliado, ou sendo avaliado agora. No segundo caso isto é um círculo, e o
      // que volta é o que o arquivo exportou até aqui, como em qualquer CommonJS.
      if (this.evaluating.includes(path)) this.noteCycle(path)
      return known
    }

    if (!this.has(path)) {
      throw new ScriptError(path, 'este arquivo não existe no projeto')
    }

    return this.evaluate(path)
  }

  /** O `default` do arquivo, que é o que um script de entidade exporta. */
  loadDefault(file: string): unknown {
    const value = this.load(file).default
    if (value === undefined) {
      throw new ScriptError(normalize(file), 'falta o `export default` neste arquivo')
    }
    return value
  }

  private compileOnce(file: string): Compiled {
    const ready = this.compiled.get(file)
    if (ready !== undefined) return ready

    const source = this.sources.get(file)
    if (source === undefined) {
      throw new ScriptError(file, 'este arquivo não existe no projeto')
    }

    const output = compile(file, source)
    this.compiled.set(file, output)
    return output
  }

  private evaluate(file: string): Record<string, unknown> {
    const output = this.compileOnce(file)
    if (output.problems.length > 0) {
      // Só a linha e a frase: o ScriptError já põe o nome do arquivo na frente.
      const first = output.problems[0]
      throw new ScriptError(file, `linha ${first.line}: ${first.message}`)
    }

    const exported: Record<string, unknown> = {}

    // O objeto que o CommonJS chama de `module`. O nome local é outro porque o Next
    // proíbe uma variável chamada assim, e o que importa é o que chega ao script.
    const wrapper = { exports: exported }

    // O nome aparece na pilha de erro do navegador; sem ele o script do usuário
    // seria "eval" e não daria para achar o arquivo.
    const body = `${output.code}\n//# sourceURL=stealthy:///${file}`
    const run = new Function('exports', 'require', 'module', body)

    // Registrado antes de rodar: um arquivo do círculo que peça este aqui recebe o
    // que ele já exportou, em vez de uma avaliação que nunca termina.
    this.values.set(file, exported)
    this.evaluating.push(file)

    try {
      run(exported, (specifier: string) => this.resolve(file, specifier), wrapper)
    } catch (problem) {
      // Meio avaliado não serve para ninguém: a próxima tentativa recomeça.
      this.values.delete(file)
      if (problem instanceof ScriptError) throw problem
      throw this.explain(file, problem)
    } finally {
      this.evaluating.pop()
      this.cycles.delete(file)
    }

    // `module.exports = …` substitui o objeto inteiro, e é assim que o TypeScript
    // compila `export =`. Guardamos o que sobrou de verdade, não o objeto inicial.
    const value = wrapper.exports as Record<string, unknown>
    this.values.set(file, value)
    return value
  }

  /** Guarda o círculo encontrado, para um erro de herança poder mostrá-lo. */
  private noteCycle(path: string): void {
    const round = [...this.evaluating.slice(this.evaluating.indexOf(path)), path]
    const current = this.evaluating[this.evaluating.length - 1]
    this.cycles.set(current, round)
  }

  /**
   * A frase do erro que estourou dentro do script. Herdar de uma classe do círculo é
   * o caso que o registro sabe explicar: `extends` precisa da classe pronta, e num
   * círculo ela ainda não está. Sozinho, o navegador diria só "extends value undefined".
   */
  private explain(file: string, problem: unknown): ScriptError {
    const message = problem instanceof Error ? problem.message : String(problem)
    const round = this.cycles.get(file)

    if (round !== undefined && message.includes('extends')) {
      return new ScriptError(
        file,
        `herda de uma classe que ainda não existe, porque ${round.join(' → ')} formam um círculo. Tire o import de um dos lados`,
        { cause: problem },
      )
    }

    return new ScriptError(file, message, { cause: problem })
  }

  private resolve(from: string, specifier: string): unknown {
    if (specifier === ENGINE_SPECIFIER) return stealthy

    if (!specifier.startsWith('.')) {
      throw new ScriptError(
        from,
        `não dá para importar "${specifier}". Um jogo importa "${ENGINE_SPECIFIER}" e os arquivos do próprio projeto`,
      )
    }

    const base = folderOf(from)
    const wanted = normalize(`${base}/${specifier}`)

    for (const candidate of [wanted, `${wanted}.ts`, `${wanted}/index.ts`]) {
      if (this.has(candidate)) return this.load(candidate)
    }

    throw new ScriptError(from, `o arquivo "${specifier}" não existe no projeto`)
  }
}
