import { Entity } from '@/engine'

import type { BlockScript, Handler, Statement, Value } from './model'

/**
 * Transforma blocos no TypeScript que o jogo roda.
 *
 * A saída tem que ser **o código que a pessoa escreveria à mão**. É essa a promessa
 * dos blocos como porta de entrada: quem monta o jogo arrastando peças um dia abre o
 * arquivo, reconhece o que está lá e continua digitando. Código gerado ilegível
 * derruba o argumento inteiro, e por isso o teste compara texto, e não comportamento.
 *
 * Tudo é conferido antes de gerar. Um nome ruim nunca chega ao arquivo: vira uma frase
 * que diz o script e o que corrigir, em vez de um erro de compilação lá na frente.
 */

type Collide = Extract<Handler, { kind: 'collide' }>

/** Nome que serve como identificador em TypeScript. */
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/** Palavras que o JavaScript reserva. Um script `default` geraria `export default class default`. */
const RESERVED = new Set([
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'let',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
])

/**
 * Nomes que a entidade já usa. Variável com um deles quebra a classe, ou pior: `x`
 * compila e joga a entidade para a origem, porque o campo roda depois do construtor.
 * Tirado da própria Entity, para a lista não envelhecer quando ela ganhar um membro.
 */
const ENTITY_MEMBERS = new Set([
  ...Object.keys(new Entity()),
  ...Object.getOwnPropertyNames(Entity.prototype),
  // Declarada sem valor inicial, e por isso invisível para Object.keys.
  'scene',
])

/** O nome que o arquivo gerado importa da engine. Um script não pode se chamar assim. */
const ENGINE_CLASS = 'Entity'

/** Largura em que a chamada de mover quebra em linhas, que é a que o projeto costuma ter. */
const MAX_LINE = 100

/** Erro no que os blocos descrevem. A mensagem diz o script e o que corrigir. */
export class BlockError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BlockError'
  }
}

/** Por que um nome não serve, ou null se serve. */
function problemWith(name: string, extra: ReadonlySet<string> = new Set()): string | null {
  if (!IDENTIFIER.test(name)) return 'use letras, sem espaço nem acento'
  if (RESERVED.has(name)) return 'é uma palavra reservada do JavaScript'
  if (extra.has(name)) return 'a entidade já usa esse nome'
  return null
}

/** Os nomes de variável que um valor lê. */
function readsOf(value: Value): string[] {
  switch (value.kind) {
    case 'variable':
      return [value.name]
    case 'multiply':
      return [...readsOf(value.left), ...readsOf(value.right)]
    default:
      return []
  }
}

/** Os nomes de variável que uma ação lê ou escreve. */
function variablesOf(statement: Statement): string[] {
  switch (statement.kind) {
    case 'move':
      return [...readsOf(statement.x), ...readsOf(statement.y)]
    case 'setVariable':
      return [statement.name, ...readsOf(statement.to)]
    case 'changeVariable':
      return [statement.name, ...readsOf(statement.by)]
    case 'saveSet':
      return readsOf(statement.value)
    default:
      return []
  }
}

/** Os nomes de save que um valor lê. */
function saveKeysOfValue(value: Value): string[] {
  switch (value.kind) {
    case 'saveGet':
      return [value.key]
    case 'multiply':
      return [...saveKeysOfValue(value.left), ...saveKeysOfValue(value.right)]
    default:
      return []
  }
}

/** Os nomes de save que uma ação lê ou escreve. */
function saveKeysOf(statement: Statement): string[] {
  switch (statement.kind) {
    case 'move':
      return [...saveKeysOfValue(statement.x), ...saveKeysOfValue(statement.y)]
    case 'setVariable':
      return saveKeysOfValue(statement.to)
    case 'changeVariable':
      return saveKeysOfValue(statement.by)
    case 'saveSet':
      return [statement.key, ...saveKeysOfValue(statement.value)]
    default:
      return []
  }
}

/** Confere tudo antes de gerar, para nenhum nome ruim chegar ao arquivo. */
function validate(script: BlockScript): void {
  const nameProblem =
    script.name === ENGINE_CLASS ? 'é o nome da classe da engine' : problemWith(script.name)
  if (nameProblem !== null) {
    throw new BlockError(`"${script.name}" não serve como nome de script: ${nameProblem}.`)
  }

  const fail = (message: string): never => {
    throw new BlockError(`${script.name}: ${message}.`)
  }

  const declared = new Set<string>()
  for (const variable of script.variables) {
    const problem = problemWith(variable.name, ENTITY_MEMBERS)
    if (problem !== null) fail(`"${variable.name}" não serve como nome de variável: ${problem}`)
    if (declared.has(variable.name)) fail(`a variável "${variable.name}" foi criada duas vezes`)
    declared.add(variable.name)
  }

  for (const handler of script.handlers) {
    for (const used of handler.body.flatMap(variablesOf)) {
      if (!declared.has(used)) fail(`a variável "${used}" é usada, mas não foi criada`)
    }

    // O save recusa chave vazia na hora de jogar; aqui a frase chega antes, na montagem.
    if (handler.body.flatMap(saveKeysOf).some((key) => key.trim() === '')) {
      fail('um bloco de save está sem nome')
    }

    if (handler.kind === 'collide' && handler.target !== null) {
      const target = handler.target
      const problem = target === ENGINE_CLASS ? 'é o nome da classe da engine' : problemWith(target)
      if (problem !== null) fail(`"${target}" não serve como nome de script: ${problem}`)
    }
  }
}

/**
 * Pares a trocar dentro das aspas. A barra vem primeiro, ou ela escaparia as outras
 * trocas. Os separadores de linha e parágrafo aparecem quando se cola texto de fora,
 * e quebram a string sem que ninguém veja o motivo.
 */
const ESCAPES: [string, string][] = [
  ['\\', '\\\\'],
  ["'", "\\'"],
  ['\n', '\\n'],
  ['\r', '\\r'],
  ['\t', '\\t'],
  [String.fromCharCode(0x2028), '\\u2028'],
  [String.fromCharCode(0x2029), '\\u2029'],
]

/** Texto entre aspas simples, com o que quebraria a string escapado. */
function quote(text: string): string {
  let escaped = text
  for (const [from, to] of ESCAPES) escaped = escaped.split(from).join(to)
  return `'${escaped}'`
}

function valueToCode(value: Value): string {
  switch (value.kind) {
    case 'number':
      return String(value.value)
    case 'variable':
      return `this.${value.name}`
    case 'axis':
      return `this.input.axis(${quote(value.negative)}, ${quote(value.positive)})`
    case 'multiply':
      return `${valueToCode(value.left)} * ${valueToCode(value.right)}`
    case 'saveGet':
      return `this.scene.save.get(${quote(value.key)}, ${value.fallback})`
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
 * cabe, com vírgula no fim. `column` é o recuo que a linha vai ter.
 */
function call(callee: string, args: string[], column: number): string[] {
  const oneLine = `${callee}(${args.join(', ')})`
  if (oneLine.length + column <= MAX_LINE) return [oneLine]

  return [`${callee}(`, ...args.map((arg) => `  ${arg},`), ')']
}

function statementToCode(statement: Statement, column: number): string[] {
  switch (statement.kind) {
    case 'move':
      return call('this.move', [perSecond(statement.x), perSecond(statement.y)], column)
    case 'destroy':
      return ['this.destroy()']
    case 'setVariable':
      return [`this.${statement.name} = ${valueToCode(statement.to)}`]
    case 'changeVariable':
      return [`this.${statement.name} += ${valueToCode(statement.by)}`]
    case 'playSound':
      return [`this.scene.sound.play(${quote(statement.name)})`]
    case 'saveSet':
      return [`this.scene.save.set(${quote(statement.key)}, ${valueToCode(statement.value)})`]
  }
}

function bodyToCode(body: readonly Statement[], column: number): string[] {
  return body.flatMap((statement) => statementToCode(statement, column))
}

function indent(lines: string[], depth: number): string[] {
  const padding = '  '.repeat(depth)
  return lines.map((line) => (line === '' ? '' : padding + line))
}

/** Grupos de linhas separados por uma linha em branco. */
function separated(groups: string[][]): string[] {
  return groups.flatMap((group, index) => (index === 0 ? group : ['', ...group]))
}

/**
 * Todos os "quando atualizar" viram um método só, na ordem em que foram montados:
 * dois métodos com o mesmo nome não compilam, e é isso que dois ganchos rodando no
 * mesmo passo significam.
 */
function updateToCode(body: Statement[]): string[] {
  const usesStep = body.some((statement) => statement.kind === 'move')
  const signature = usesStep ? 'update(step: number): void {' : 'update(): void {'

  // Dentro de um método dentro da classe: quatro espaços de recuo.
  return [signature, ...indent(bodyToCode(body, 4), 1), '}']
}

/** Todos os "quando encostar" viram um método só, pelo mesmo motivo do update. */
function collideToCode(handlers: Collide[]): string[] {
  const filtered = handlers.some((handler) => handler.target !== null)

  // Um só e sem filtro: ninguém olha para quem encostou, e o parâmetro nem é declarado.
  if (!filtered) {
    const body = handlers.flatMap((handler) => handler.body)
    return ['onCollide(): void {', ...indent(bodyToCode(body, 4), 1), '}']
  }

  // Um só, com filtro: sai cedo em vez de aninhar, que é o que se escreve à mão.
  if (handlers.length === 1) {
    const only = handlers[0]
    const lines = [`if (!(other instanceof ${only.target})) return`, '', ...bodyToCode(only.body, 4)]
    return ['onCollide(other: Entity): void {', ...indent(lines, 1), '}']
  }

  // Vários: um trecho por gancho, na ordem em que foram montados.
  const sections = handlers.map((handler) =>
    handler.target === null
      ? bodyToCode(handler.body, 4)
      : [
          `if (other instanceof ${handler.target}) {`,
          ...indent(bodyToCode(handler.body, 6), 1),
          '}',
        ],
  )

  return ['onCollide(other: Entity): void {', ...indent(separated(sections), 1), '}']
}

/**
 * Os scripts que este aqui precisa importar, sem repetir, em ordem. O próprio fica de
 * fora: dentro do arquivo dele a classe já existe, e importá-la de si mesma não compila.
 */
function importsOf(script: BlockScript, handlers: Collide[]): string[] {
  const names = new Set<string>()

  for (const handler of handlers) {
    if (handler.target !== null && handler.target !== script.name) names.add(handler.target)
  }

  return [...names].sort()
}

/** O TypeScript que estes blocos descrevem. */
export function generate(script: BlockScript): string {
  validate(script)

  // Gancho vazio não gera nada: seria um método sem corpo, ou um import sem uso.
  const handlers = script.handlers.filter((handler) => handler.body.length > 0)
  const updates = handlers.flatMap((handler) => (handler.kind === 'update' ? handler.body : []))
  const collides = handlers.filter((handler): handler is Collide => handler.kind === 'collide')

  const lines = [`import { Entity } from 'stealthy'`, '']

  const others = importsOf(script, collides)
  if (others.length > 0) {
    for (const name of others) lines.push(`import ${name} from './${name}'`)
    lines.push('')
  }

  const groups: string[][] = []
  if (script.variables.length > 0) {
    groups.push(script.variables.map((variable) => `${variable.name} = ${variable.value}`))
  }
  if (updates.length > 0) groups.push(updateToCode(updates))
  if (collides.length > 0) groups.push(collideToCode(collides))

  lines.push(`export default class ${script.name} extends Entity {`)
  lines.push(...indent(separated(groups), 1))
  lines.push('}')

  return `${lines.join('\n')}\n`
}
