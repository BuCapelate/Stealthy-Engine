import type { BlockScript, Handler, Statement, Value } from './model'

/**
 * Transforma blocos no TypeScript que o jogo roda.
 *
 * A saída tem que ser **o código que a pessoa escreveria à mão**. É essa a promessa
 * dos blocos como porta de entrada: quem monta o jogo arrastando peças um dia abre o
 * arquivo, reconhece o que está lá e continua digitando. Código gerado ilegível
 * derruba o argumento inteiro, e por isso o teste compara texto, e não comportamento.
 */

/** Nome que serve como identificador em TypeScript. */
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/** Largura máxima de linha, a mesma que o resto do projeto respeita. */
const MAX_LINE = 100

/** Uma ação mora dentro de um método dentro da classe: dois níveis de recuo. */
const STATEMENT_INDENT = 4

/** Erro no que os blocos descrevem. A mensagem é para quem monta o jogo. */
export class BlockError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BlockError'
  }
}

function checkName(name: string, what: string): string {
  if (!IDENTIFIER.test(name)) {
    throw new BlockError(`"${name}" não serve como ${what}: use letras, sem espaço nem acento.`)
  }
  return name
}

/** Texto entre aspas simples, com barra e aspas de dentro escapadas. */
function quote(text: string): string {
  return `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

function valueToCode(value: Value): string {
  switch (value.kind) {
    case 'number':
      return String(value.value)
    case 'variable':
      return `this.${checkName(value.name, 'nome de variável')}`
    case 'axis':
      return `this.input.axis(${quote(value.negative)}, ${quote(value.positive)})`
    case 'multiply':
      return `${valueToCode(value.left)} * ${valueToCode(value.right)}`
  }
}

/** O valor já multiplicado pelo passo de tempo, que é o que `move` espera. */
function perSecond(value: Value): string {
  // Velocidade zero não vira "0 * step": ninguém escreveria isso à mão.
  if (value.kind === 'number' && value.value === 0) return '0'
  return `${valueToCode(value)} * step`
}

/**
 * Uma chamada com seus argumentos, numa linha quando cabe e um por linha quando não
 * cabe, com vírgula no fim. É o jeito que o resto do projeto quebra chamada longa.
 */
function call(callee: string, args: string[]): string[] {
  const oneLine = `${callee}(${args.join(', ')})`
  if (oneLine.length + STATEMENT_INDENT <= MAX_LINE) return [oneLine]

  return [`${callee}(`, ...args.map((arg) => `  ${arg},`), ')']
}

function statementToCode(statement: Statement): string[] {
  switch (statement.kind) {
    case 'move':
      return call('this.move', [perSecond(statement.x), perSecond(statement.y)])
    case 'destroy':
      return ['this.destroy()']
    case 'setVariable':
      return [`this.${checkName(statement.name, 'nome de variável')} = ${valueToCode(statement.to)}`]
    case 'changeVariable':
      return [`this.${checkName(statement.name, 'nome de variável')} += ${valueToCode(statement.by)}`]
    case 'playSound':
      return [`this.scene.sound.play(${quote(statement.name)})`]
  }
}

/** O passo de tempo só é declarado quando alguma linha usa, ou o editor acusa sobra. */
function usesStep(body: readonly Statement[]): boolean {
  return body.some((statement) => statement.kind === 'move')
}

function indent(lines: string[], depth: number): string[] {
  const padding = '  '.repeat(depth)
  return lines.map((line) => (line === '' ? '' : padding + line))
}

function handlerToCode(handler: Handler): string[] {
  const body = handler.body.flatMap(statementToCode)

  if (handler.kind === 'update') {
    const signature = usesStep(handler.body) ? 'update(step: number): void {' : 'update(): void {'
    return [signature, ...indent(body, 1), '}']
  }

  // Sem filtro, ninguém olha para quem encostou, e o parâmetro nem é declarado.
  if (handler.with === null) {
    return ['onCollide(): void {', ...indent(body, 1), '}']
  }

  // Sai cedo em vez de aninhar: é o que se escreve à mão, e não empurra o corpo
  // inteiro um nível para a direita.
  const filtered = [
    `if (!(other instanceof ${checkName(handler.with, 'nome de script')})) return`,
    '',
    ...body,
  ]

  return ['onCollide(other: Entity): void {', ...indent(filtered, 1), '}']
}

/** Os scripts do projeto que este aqui precisa importar, sem repetir, em ordem. */
function importsOf(script: BlockScript): string[] {
  const names = new Set<string>()

  for (const handler of script.handlers) {
    if (handler.kind === 'collide' && handler.with !== null) names.add(handler.with)
  }

  return [...names].sort()
}

/** O TypeScript que estes blocos descrevem. */
export function generate(script: BlockScript): string {
  checkName(script.name, 'nome de script')

  const lines = [`import { Entity } from 'stelty'`, '']

  const others = importsOf(script)
  if (others.length > 0) {
    for (const name of others) lines.push(`import ${name} from './${name}'`)
    lines.push('')
  }

  lines.push(`export default class ${script.name} extends Entity {`)

  const fields = script.variables.map(
    (variable) => `${checkName(variable.name, 'nome de variável')} = ${variable.value}`,
  )

  // Campos primeiro, depois os ganchos, com uma linha em branco entre cada grupo.
  const groups = [...(fields.length > 0 ? [fields] : []), ...script.handlers.map(handlerToCode)]

  groups.forEach((group, index) => {
    if (index > 0) lines.push('')
    lines.push(...indent(group, 1))
  })

  lines.push('}')

  return `${lines.join('\n')}\n`
}
