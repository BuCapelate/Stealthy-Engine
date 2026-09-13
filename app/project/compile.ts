import compilerOptions from './compilerOptions.json'

import type * as TypeScript from 'typescript'

/**
 * Traduz o TypeScript que o usuário escreve para o JavaScript que o registro de
 * módulos executa. Aqui só se apaga tipo e se confere sintaxe: erro de **tipo** vem
 * do Monaco, na rodada 3b, que é quem tem o programa inteiro na mão.
 *
 * O compilador é a coisa mais pesada que o editor carrega, e quem só está mexendo
 * na cena não deveria pagar por ele. Por isso ele entra por `loadCompiler()`, uma
 * vez, quando o usuário manda jogar.
 */

/** Um problema no script do usuário, já apontando onde. */
export interface ScriptProblem {
  /** Caminho do arquivo dentro do projeto, como `scripts/Heroi.ts`. */
  file: string
  /** Linha e coluna contadas a partir de 1, como o editor mostra. */
  line: number
  column: number
  message: string
}

/** O resultado da compilação de um arquivo. */
export interface Compiled {
  code: string
  problems: ScriptProblem[]
}

/**
 * O compilador aceita mensagens traduzidas em tempo de execução, mas não declara
 * isso no `.d.ts`: é API interna dele. Por isso o tipo à mão e a conferência antes
 * de chamar — numa versão futura do TypeScript isto pode sumir, e aí o pior que
 * acontece é o erro voltar a sair em inglês.
 */
interface Localizable {
  setLocalizedDiagnosticMessages?: (messages: Record<string, string>) => void
}

let ts: typeof TypeScript | null = null
let options: TypeScript.CompilerOptions | null = null

/** Traz o compilador para a memória. Chame antes de compilar; repetir não custa nada. */
export async function loadCompiler(): Promise<void> {
  if (ts !== null) return

  const [compiler, messages] = await Promise.all([
    import('typescript'),
    import('typescript/lib/pt-br/diagnosticMessages.generated.json'),
  ])

  // Pacote CommonJS: dependendo de quem empacota, o módulo vem em `default` ou solto.
  const loaded = ((compiler as { default?: typeof TypeScript }).default ??
    compiler) as typeof TypeScript

  const translate = (loaded as unknown as Localizable).setLocalizedDiagnosticMessages
  if (typeof translate === 'function') translate(messages.default)

  // As opções moram num JSON porque a exportação compila os mesmos scripts fora do
  // editor, e duas cópias delas acabariam gerando dois JavaScripts diferentes. CommonJS
  // porque quem resolve os imports é o nosso registro; o mapa de origem embutido é o que
  // faz o erro apontar a linha do .ts do usuário, e não a do JS gerado.
  const converted = loaded.convertCompilerOptionsFromJson(compilerOptions, '')
  // Opção escrita errada cai no padrão calada, e o padrão é ES5: o `extends` da engine
  // só quebraria na hora de jogar, longe da causa.
  if (converted.errors.length > 0) {
    const reason = loaded.flattenDiagnosticMessageText(converted.errors[0].messageText, ' ')
    throw new Error(`app/project/compilerOptions.json: ${reason}`)
  }
  options = converted.options

  ts = loaded
}

function toProblem(
  api: typeof TypeScript,
  file: string,
  diagnostic: TypeScript.Diagnostic,
): ScriptProblem {
  const message = api.flattenDiagnosticMessageText(diagnostic.messageText, ' ')

  if (diagnostic.file === undefined || diagnostic.start === undefined) {
    return { file, line: 1, column: 1, message }
  }

  const at = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start)
  return { file, line: at.line + 1, column: at.character + 1, message }
}

/**
 * Compila um arquivo do usuário. O caminho entra só para aparecer no erro e no
 * mapa de origem, então passe o caminho dentro do projeto.
 */
export function compile(file: string, source: string): Compiled {
  if (ts === null || options === null) {
    throw new Error('O compilador ainda não foi carregado. Chame loadCompiler() antes.')
  }

  const api = ts
  const output = api.transpileModule(source, {
    compilerOptions: options,
    fileName: file,
    reportDiagnostics: true,
  })

  return {
    code: output.outputText,
    problems: (output.diagnostics ?? []).map((diagnostic) => toProblem(api, file, diagnostic)),
  }
}

/** A frase que o console do editor mostra para um problema de script. */
export function describeProblem(problem: ScriptProblem): string {
  return `${problem.file}, linha ${problem.line}: ${problem.message}`
}
