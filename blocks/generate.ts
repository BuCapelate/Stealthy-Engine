import { Entity } from '@/engine'

import type { ArithmeticOperator, BlockScript, Condition, Handler, KeyState, Statement, Value } from './model'

/**
 * Transforma blocos no TypeScript que o jogo roda.
 *
 * A saída tem que ser **o código que a pessoa escreveria à mão**. É essa a promessa
 * dos blocos como porta de entrada: quem monta o jogo arrastando peças um dia abre o
 * arquivo, reconhece o que está lá e continua digitando. Código gerado ilegível
 * derruba o argumento inteiro, e por isso o teste compara texto, e não comportamento.
 * E, junto do texto, passa a saída pelo compilador: texto esperado não prova que o
 * arquivo compila, e parêntese e recuo errados são exatamente o que escapa por ali.
 *
 * Tudo é conferido antes de gerar. Um nome ruim nunca chega ao arquivo: vira uma frase
 * que diz o script e o que corrigir, em vez de um erro de compilação lá na frente.
 */

type Collide = Extract<Handler, { kind: 'collide' }>
type ButtonClick = Extract<Handler, { kind: 'buttonClick' }>
type If = Extract<Statement, { kind: 'if' }>
type ShowValue = Extract<Statement, { kind: 'showValue' }>
type Physics = Extract<Handler, { kind: 'physics' }>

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

/** Quanto cada rótulo ou botão da tela se afasta do anterior, em pixels de mundo. */
const HUD_STEP = 12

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
    case 'arithmetic':
      return [...readsOf(value.left), ...readsOf(value.right)]
    default:
      return []
  }
}

/** Os nomes de variável que uma condição lê. `Value` não contém condição, por isso é função à parte. */
function readsOfCondition(condition: Condition): string[] {
  switch (condition.kind) {
    case 'compare':
      return [...readsOf(condition.left), ...readsOf(condition.right)]
    case 'logic':
      return [...readsOfCondition(condition.left), ...readsOfCondition(condition.right)]
    case 'not':
      return readsOfCondition(condition.operand)
    case 'boolean':
    case 'key':
    case 'touching':
    case 'onGround':
    case 'underPointer':
      return []
  }
}

/** Os nomes de variável que uma ação lê ou escreve, inclusive dentro de um `se`. */
function variablesOf(statement: Statement): string[] {
  switch (statement.kind) {
    case 'move':
      return [...readsOf(statement.x), ...readsOf(statement.y)]
    case 'setVariable':
      return [statement.name, ...readsOf(statement.to)]
    case 'changeVariable':
      return [statement.name, ...readsOf(statement.by)]
    case 'saveSet':
    case 'showValue':
      return readsOf(statement.value)
    case 'jump':
      return readsOf(statement.speed)
    case 'setVelocity':
      return readsOf(statement.to)
    case 'if':
      return [
        ...readsOfCondition(statement.condition),
        ...statement.body.flatMap(variablesOf),
        ...statement.otherwise.flatMap(variablesOf),
      ]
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
    case 'arithmetic':
      return [...saveKeysOfValue(value.left), ...saveKeysOfValue(value.right)]
    default:
      return []
  }
}

/** Os nomes de save que uma condição lê. */
function saveKeysOfCondition(condition: Condition): string[] {
  switch (condition.kind) {
    case 'compare':
      return [...saveKeysOfValue(condition.left), ...saveKeysOfValue(condition.right)]
    case 'logic':
      return [...saveKeysOfCondition(condition.left), ...saveKeysOfCondition(condition.right)]
    case 'not':
      return saveKeysOfCondition(condition.operand)
    case 'boolean':
    case 'key':
    case 'touching':
    case 'onGround':
    case 'underPointer':
      return []
  }
}

/** Os nomes de save que uma ação lê ou escreve, inclusive dentro de um `se`. */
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
    case 'showValue':
      return saveKeysOfValue(statement.value)
    case 'jump':
      return saveKeysOfValue(statement.speed)
    case 'setVelocity':
      return saveKeysOfValue(statement.to)
    case 'if':
      return [
        ...saveKeysOfCondition(statement.condition),
        ...statement.body.flatMap(saveKeysOf),
        ...statement.otherwise.flatMap(saveKeysOf),
      ]
    default:
      return []
  }
}

/**
 * Se um valor divide por um zero escrito na peça, em qualquer profundidade.
 *
 * Só o zero escrito é visível aqui. Divisor que é variável, teclado ou valor do save só
 * se conhece rodando, e recusá-lo na montagem travaria jogo que funciona — por isso a
 * varredura olha o número e nada mais.
 */
function dividesByZero(value: Value): boolean {
  switch (value.kind) {
    case 'arithmetic':
      if (value.operator === '/' && isZero(value.right)) return true
      return dividesByZero(value.left) || dividesByZero(value.right)
    case 'multiply':
      return dividesByZero(value.left) || dividesByZero(value.right)
    default:
      return false
  }
}

/** Se uma condição divide por zero. `Value` não contém condição, por isso é função à parte. */
function dividesByZeroInCondition(condition: Condition): boolean {
  switch (condition.kind) {
    case 'compare':
      return dividesByZero(condition.left) || dividesByZero(condition.right)
    case 'logic':
      return dividesByZeroInCondition(condition.left) || dividesByZeroInCondition(condition.right)
    case 'not':
      return dividesByZeroInCondition(condition.operand)
    case 'boolean':
    case 'key':
    case 'touching':
    case 'onGround':
    case 'underPointer':
      return false
  }
}

/** Se uma ação divide por zero, inclusive dentro de um `se`. */
function dividesByZeroIn(statement: Statement): boolean {
  switch (statement.kind) {
    case 'move':
      return dividesByZero(statement.x) || dividesByZero(statement.y)
    case 'setVariable':
      return dividesByZero(statement.to)
    case 'changeVariable':
      return dividesByZero(statement.by)
    case 'saveSet':
    case 'showValue':
      return dividesByZero(statement.value)
    case 'jump':
      return dividesByZero(statement.speed)
    case 'setVelocity':
      return dividesByZero(statement.to)
    case 'if':
      return (
        dividesByZeroInCondition(statement.condition) ||
        statement.body.some((inner) => dividesByZeroIn(inner)) ||
        statement.otherwise.some((inner) => dividesByZeroIn(inner))
      )
    default:
      return false
  }
}

/**
 * Se alguma ação escreve `* step`, em qualquer profundidade. Mover com as duas
 * velocidades em zero não escreve: sai `this.move(0, 0)`, pelo mesmo `isZero` que
 * `perSecond` consulta, e por isso as duas respostas nunca se contradizem.
 */
function writesStep(body: readonly Statement[]): boolean {
  return body.some((statement) => {
    if (statement.kind === 'move') return !isZero(statement.x) || !isZero(statement.y)
    if (statement.kind === 'if') return writesStep(statement.body) || writesStep(statement.otherwise)
    return false
  })
}

/** Se uma condição tem uma peça "tecla" sem nome, em qualquer profundidade. */
function hasEmptyKey(condition: Condition): boolean {
  switch (condition.kind) {
    case 'key':
      return condition.action.trim() === ''
    case 'logic':
      return hasEmptyKey(condition.left) || hasEmptyKey(condition.right)
    case 'not':
      return hasEmptyKey(condition.operand)
    case 'compare':
    case 'boolean':
    case 'touching':
    case 'onGround':
    case 'underPointer':
      return false
  }
}

/** Se uma condição pergunta de uma física que só o chapéu de física cria, em qualquer profundidade. */
function asksGround(condition: Condition): boolean {
  switch (condition.kind) {
    case 'onGround':
      return true
    case 'logic':
      return asksGround(condition.left) || asksGround(condition.right)
    case 'not':
      return asksGround(condition.operand)
    case 'compare':
    case 'boolean':
    case 'key':
    case 'touching':
    case 'underPointer':
      return false
  }
}

/** Se alguma ação usa a física (`jump`, `setVelocity` ou `onGround`), inclusive dentro de um `se`. */
function usesPhysics(statement: Statement): boolean {
  switch (statement.kind) {
    case 'jump':
    case 'setVelocity':
      return true
    case 'if':
      return (
        asksGround(statement.condition) ||
        statement.body.some(usesPhysics) ||
        statement.otherwise.some(usesPhysics)
      )
    default:
      return false
  }
}

/** As ações de um gancho; o chapéu de física não tem corpo. */
function bodyOf(handler: Handler): Statement[] {
  return handler.kind === 'physics' ? [] : handler.body
}

/** Os rótulos que as ações pedem, em ordem de aparição e sem repetir o nome, inclusive dentro de um `se`. */
function showValuesIn(body: readonly Statement[]): ShowValue[] {
  const found = new Map<string, ShowValue>()
  const visit = (statements: readonly Statement[]): void => {
    for (const statement of statements) {
      if (statement.kind === 'showValue' && !found.has(statement.name)) {
        found.set(statement.name, statement)
      }
      if (statement.kind === 'if') {
        visit(statement.body)
        visit(statement.otherwise)
      }
    }
  }
  visit(body)
  return [...found.values()]
}

/** O campo que guarda o rótulo de um nome: `vida` vira `hudVida`. */
function hudField(name: string): string {
  return `hud${name.charAt(0).toUpperCase()}${name.slice(1)}`
}

/** A frase do primeiro nome vazio numa ação, inclusive dentro de um `se`, ou null se não há. */
function emptyNameIn(statement: Statement): string | null {
  switch (statement.kind) {
    case 'goToScene':
      return statement.scene.trim() === '' ? 'a peça "ir para a cena" está sem o nome da cena' : null
    case 'showValue':
      return statement.name.trim() === '' ? 'a peça "mostrar na tela" está sem o nome' : null
    case 'if': {
      if (hasEmptyKey(statement.condition)) return 'a peça "tecla" está sem o nome da tecla'
      for (const inner of [...statement.body, ...statement.otherwise]) {
        const problem = emptyNameIn(inner)
        if (problem !== null) return problem
      }
      return null
    }
    default:
      return null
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

  // Os rótulos são do script inteiro: `vida` e `Vida` dariam o mesmo campo `hudVida`.
  const fieldOwners = new Map<string, string>()
  for (const { name } of showValuesIn(script.handlers.flatMap(bodyOf))) {
    const owner = fieldOwners.get(hudField(name))
    if (owner !== undefined && owner !== name) {
      fail(`"${owner}" e "${name}" mostram na tela no mesmo lugar: use nomes diferentes`)
    }
    fieldOwners.set(hudField(name), name)
  }

  const physicsCount = script.handlers.filter((handler) => handler.kind === 'physics').length
  if (physicsCount > 1) {
    fail('há mais de um chapéu "física desta entidade"; deixe só um e junte os números nele')
  }

  if (physicsCount > 0 && declared.has('body')) {
    fail('a variável "body" é o campo do corpo da física desta entidade: use outro nome para ela')
  }

  for (const handler of script.handlers) {
    const body = bodyOf(handler)

    if (physicsCount === 0 && body.some(usesPhysics)) {
      fail(
        'as peças "pular", "velocidade" e "está no chão" precisam do chapéu "física desta entidade" no script; adicione-o',
      )
    }

    if (handler.kind === 'buttonClick' && handler.text.trim() === '') {
      fail('a peça "quando clicarem no botão" está sem o texto do botão')
    }

    for (const used of body.flatMap(variablesOf)) {
      if (!declared.has(used)) fail(`a variável "${used}" é usada, mas não foi criada`)
    }

    // O save recusa chave vazia na hora de jogar; aqui a frase chega antes, na montagem.
    if (body.flatMap(saveKeysOf).some((key) => key.trim() === '')) {
      fail('um bloco de save está sem nome')
    }

    for (const statement of body) {
      const emptyName = emptyNameIn(statement)
      if (emptyName !== null) fail(emptyName)
    }

    // O nome vira parte do campo `hud<Nome>` e do texto do rótulo.
    for (const { name } of showValuesIn(body)) {
      const problem = problemWith(name)
      if (problem !== null) fail(`"${name}" não serve como nome para mostrar na tela: ${problem}`)
      if (declared.has(hudField(name))) fail(`a variável "${hudField(name)}" é o campo do rótulo "${name}"`)
    }

    // Dividir por zero dá Infinity: a entidade sai da tela e nada no jogo reclama. Aqui
    // a frase chega antes, na montagem, enquanto a peça ainda está na frente de quem errou.
    if (body.some((statement) => dividesByZeroIn(statement))) {
      fail('uma peça "conta" está dividindo por 0; troque o divisor por um número diferente de zero')
    }

    // O `step` só existe como parâmetro do `update`; em outro método o arquivo não
    // compilaria, e o `transpileModule` não avisa, porque o erro é de nome e não de sintaxe.
    if (handler.kind !== 'update' && writesStep(body)) {
      fail('"mover" só funciona dentro de "quando atualizar", porque só ali existe o passo de tempo')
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

/**
 * Com que força cada coisa se cola, na escala do próprio TypeScript. O parêntese sai
 * desta tabela e de mais nada: ele aparece quando o de dentro se cola mais frouxo que
 * o de fora, e nunca por desconfiança. Parêntese sobrando é código que ninguém
 * escreveria; parêntese faltando é código que compila dizendo outra coisa.
 */
const LEVEL = {
  or: 1,
  and: 2,
  comparison: 3,
  additive: 4,
  multiplicative: 5,
  unary: 6,
  atom: 7,
} as const

const ARITHMETIC_LEVEL: Record<ArithmeticOperator, number> = {
  '+': LEVEL.additive,
  '-': LEVEL.additive,
  '*': LEVEL.multiplicative,
  '/': LEVEL.multiplicative,
}

/**
 * O que o lado direito de um operador precisa, que é um nível acima do que o lado
 * esquerdo precisa: a associatividade é para a esquerda, então `a - (b - c)` não é
 * `a - b - c` e o empate à direita continua pedindo parêntese.
 */
function rightOf(level: number): number {
  return level + 1
}

/** Com que força o topo de um valor se cola. */
function levelOfValue(value: Value): number {
  if (value.kind === 'multiply') return LEVEL.multiplicative
  if (value.kind === 'arithmetic') return ARITHMETIC_LEVEL[value.operator]
  return LEVEL.atom
}

/** Um valor como operando, entre parênteses só quando sem eles o sentido mudaria. */
function valueOperand(value: Value, needed: number): string {
  const code = valueToCode(value)
  return levelOfValue(value) < needed ? `(${code})` : code
}

/** O TypeScript de um valor, pronto para entrar numa linha. */
export function valueToCode(value: Value): string {
  switch (value.kind) {
    case 'number':
      return String(value.value)
    case 'variable':
      return `this.${value.name}`
    case 'axis':
      return `this.input.axis(${quote(value.negative)}, ${quote(value.positive)})`
    case 'multiply':
    case 'arithmetic': {
      const operator = value.kind === 'multiply' ? '*' : value.operator
      const level = ARITHMETIC_LEVEL[operator]
      const left = valueOperand(value.left, level)
      const right = valueOperand(value.right, rightOf(level))
      return `${left} ${operator} ${right}`
    }
    case 'saveGet':
      return `this.scene.save.get(${quote(value.key)}, ${value.fallback})`
    case 'pointer':
      return `this.input.pointer.${value.space === 'screen' ? `screen${value.axis.toUpperCase()}` : value.axis}`
    case 'wheel':
      return 'this.input.pointer.wheel'
  }
}

/** Com que força o topo de uma condição se cola. */
function levelOfCondition(condition: Condition): number {
  switch (condition.kind) {
    case 'compare':
      return LEVEL.comparison
    case 'logic':
      return condition.operator === '&&' ? LEVEL.and : LEVEL.or
    case 'not':
      return LEVEL.unary
    case 'touching':
      return condition.side === 'any' ? LEVEL.or : LEVEL.atom
    case 'boolean':
    case 'key':
    case 'onGround':
    case 'underPointer':
      return LEVEL.atom
  }
}

const KEY_METHOD: Record<KeyState, string> = {
  pressed: 'wasPressed',
  held: 'isHeld',
  released: 'wasReleased',
}

const CONTACT_SIDES = ['top', 'bottom', 'left', 'right'] as const

/** Uma condição como operando, entre parênteses só quando sem eles o sentido mudaria. */
function conditionOperand(condition: Condition, needed: number): string {
  const code = conditionToCode(condition)
  return levelOfCondition(condition) < needed ? `(${code})` : code
}

/** O TypeScript de uma condição, do jeito que ela entra num `if`. */
export function conditionToCode(condition: Condition): string {
  switch (condition.kind) {
    case 'compare': {
      // Conta se cola mais forte que comparação, então destes dois lados nunca sai
      // parêntese: `this.vida - 1 < 0` é o que alguém escreveria.
      const left = valueOperand(condition.left, rightOf(LEVEL.comparison))
      const right = valueOperand(condition.right, rightOf(LEVEL.comparison))
      return `${left} ${condition.operator} ${right}`
    }
    case 'logic': {
      const level = levelOfCondition(condition)
      const left = conditionOperand(condition.left, level)
      const right = conditionOperand(condition.right, rightOf(level))
      return `${left} ${condition.operator} ${right}`
    }
    case 'not':
      return `!${conditionOperand(condition.operand, LEVEL.unary)}`
    case 'boolean':
      return String(condition.value)
    case 'key':
      return `this.input.${KEY_METHOD[condition.state]}(${quote(condition.action)})`
    case 'touching':
      if (condition.side !== 'any') return `this.contact.${condition.side}`
      return CONTACT_SIDES.map((side) => `this.contact.${side}`).join(' || ')
    case 'onGround':
      return 'this.body.onGround'
    case 'underPointer':
      return 'this.isUnderPointer()'
  }
}

/** O número zero escrito na peça, que é o único zero que dá para reconhecer antes de rodar. */
function isZero(value: Value): boolean {
  return value.kind === 'number' && value.value === 0
}

/** O valor já multiplicado pelo passo de tempo, que é o que `move` espera. */
function perSecond(value: Value): string {
  // Velocidade zero não vira "0 * step": ninguém escreveria isso à mão.
  if (isZero(value)) return '0'

  // O valor é o lado esquerdo de uma multiplicação, e não o direito: por isso
  // `this.vida / 2 * step` sai sem parêntese, e só `(this.vida + 1) * step` ganha um.
  return `${valueOperand(value, LEVEL.multiplicative)} * step`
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
    case 'jump':
      return [`this.body.jump(${valueToCode(statement.speed)})`]
    case 'setVelocity':
      return [`this.body.velocity${statement.axis.toUpperCase()} = ${valueToCode(statement.to)}`]
    case 'setVariable':
      return [`this.${statement.name} = ${valueToCode(statement.to)}`]
    case 'changeVariable':
      return [`this.${statement.name} += ${valueToCode(statement.by)}`]
    case 'playSound':
      return [`this.scene.sound.play(${quote(statement.name)})`]
    case 'saveSet':
      return [`this.scene.save.set(${quote(statement.key)}, ${valueToCode(statement.value)})`]
    case 'goToScene':
      return [`this.game.goToScene(${quote(statement.scene)})`]
    case 'restartScene':
      return ['this.game.restartScene()']
    case 'quit':
      return ['this.game.quit()']
    case 'pause':
      return ['this.game.pause()']
    case 'resume':
      return ['this.game.resume()']
    case 'setCursor':
      return [`this.game.cursorVisible = ${statement.visible}`]
    case 'showValue':
      return [`this.${hudField(statement.name)}?.text(\`${statement.name}: \${${valueToCode(statement.value)}}\`)`]
    case 'if':
      return ifToCode(statement, column)
  }
}

function bodyToCode(body: readonly Statement[], column: number): string[] {
  return body.flatMap((statement) => statementToCode(statement, column))
}

function indent(lines: string[], depth: number): string[] {
  const padding = '  '.repeat(depth)
  return lines.map((line) => (line === '' ? '' : padding + line))
}

/** O contrário de uma condição, sem o `!!` que ninguém escreveria. */
function negate(condition: Condition): Condition {
  return condition.kind === 'not' ? condition.operand : { kind: 'not', operand: condition }
}

/**
 * O senão inteiro, já pronto para vir depois do corpo: ou um `else if` encadeado, ou
 * um `} else {` com bloco. Vazio quando o senão não gera linha nenhuma.
 *
 * Isto é uma função à parte por causa do custo: gerar o senão para saber se ele está
 * vazio e depois gerá-lo outra vez para encadear o `else if` dobra o trabalho a cada
 * nível, e uma cadeia de `senão se` custaria 2^n. Aqui cada nó é gerado uma única vez.
 */
function elseToCode(otherwise: readonly Statement[], column: number): string[] {
  // Um `se` sozinho dentro do senão vira `else if`, e a poda de dentro vale aqui:
  // o que ele gerou já é o encaixe inteiro, só falta colá-lo no `} else `.
  const only = otherwise.length === 1 ? otherwise[0] : null
  if (only !== null && only.kind === 'if') {
    const chained = ifToCode(only, column)
    if (chained.length === 0) return []
    return [`} else ${chained[0]}`, ...chained.slice(1)]
  }

  const lines = bodyToCode(otherwise, column + 2)
  if (lines.length === 0) return []
  return ['} else {', ...indent(lines, 1), '}']
}

/**
 * O `se` sai como alguém o escreveria: `else if` em vez de `else` com outro bloco
 * dentro, nenhum bloco vazio, e o corpo recuado a partir da coluna onde o próprio
 * `if` está — é essa coluna que decide onde a chamada de mover quebra em linhas.
 */
function ifToCode(statement: If, column: number): string[] {
  const body = bodyToCode(statement.body, column + 2)

  // Ramo que não gera nada nunca vira bloco vazio. Sem corpo e sem senão, o `se`
  // inteiro desaparece; só com o senão, a condição vira o contrário dela e o senão
  // passa a ser o corpo, que é `if (!pronto)` em vez de um `if` com o corpo vazio.
  if (body.length === 0) {
    const flipped = bodyToCode(statement.otherwise, column + 2)
    if (flipped.length === 0) return []
    const head = `if (${conditionToCode(negate(statement.condition))}) {`
    return [head, ...indent(flipped, 1), '}']
  }

  const opened = [`if (${conditionToCode(statement.condition)}) {`, ...indent(body, 1)]
  const otherwise = elseToCode(statement.otherwise, column)
  if (otherwise.length === 0) return [...opened, '}']

  return [...opened, ...otherwise]
}

/** Se um corpo gera alguma linha: um `se` sem nada dentro não gera nenhuma. */
function generatesCode(body: readonly Statement[]): boolean {
  return bodyToCode(body, 0).length > 0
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
function updateToCode(body: Statement[], physics: boolean): string[] {
  // A assinatura declara o `step` exatamente quando o corpo escreve `* step`, em
  // qualquer profundidade: um `move` dentro de um `se` conta, ou o corpo usaria um nome
  // que não existe; e um `move` parado não conta, ou sobraria um parâmetro que o método
  // nunca menciona — e é este arquivo que a pessoa abre para continuar digitando.
  // O corpo da física anda primeiro: a cena zera o contato antes do `update`, e só depois
  // dela o script lê contato e `onGround` do passo. Ele também pede o `step`.
  const signature = physics || writesStep(body) ? 'update(step: number): void {' : 'update(): void {'

  // Dentro de um método dentro da classe: quatro espaços de recuo.
  const lines = [...(physics ? ['this.body.update(step)'] : []), ...bodyToCode(body, 4)]
  return [signature, ...indent(lines, 1), '}']
}

/** Onde o elemento de número `index` fica: o primeiro no canto, os outros `HUD_STEP` mais longe. */
function placeOf(corner: string, index: number, direction: 1 | -1): string[] {
  const offset = index * HUD_STEP * direction
  return [`corner: '${corner}'`, ...(index === 0 ? [] : [`y: ${offset}`])]
}

/**
 * O `onStart`: cria os rótulos de `showValue` e os botões de `buttonClick`. Rótulos
 * descem do canto de cima, botões sobem do canto de baixo, na ordem em que aparecem.
 */
function startToCode(physics: Physics | null, labels: ShowValue[], buttons: ButtonClick[]): string[] {
  const body =
    physics === null
      ? []
      : [
          `this.body = new Body(this, { gravity: ${physics.gravity}, maxFall: ${physics.maxFall}, friction: ${physics.friction}, bounce: ${physics.bounce} })`,
        ]

  const created = labels.map((label, index) => {
    const options = [`text: ${quote(`${label.name}: `)}`, ...placeOf('top-left', index, 1)]
    return `this.${hudField(label.name)} = this.game.hud.label({ ${options.join(', ')} })`
  })

  const pressed = buttons.flatMap((button, index) => [
    'this.game.hud.button({',
    ...indent(
      [
        `text: ${quote(button.text)},`,
        ...placeOf('bottom', index, -1).map((option) => `${option},`),
        'onClick: () => {',
        ...indent(bodyToCode(button.body, 10), 1),
        '},',
      ],
      1,
    ),
    '})',
  ])

  return ['onStart(): void {', ...indent([...body, ...created, ...pressed], 1), '}']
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

  // Gancho que não gera nada fica fora: seria um método sem corpo, ou um import sem
  // uso. Um gancho com um `se` vazio dentro conta como vazio, pelo mesmo motivo.
  // O chapéu de física não tem corpo e fica sempre: é ele que pede o `Body`.
  const handlers = script.handlers.filter(
    (handler) => handler.kind === 'physics' || generatesCode(handler.body),
  )
  const physics = handlers.find((handler): handler is Physics => handler.kind === 'physics') ?? null
  const updates = handlers.flatMap((handler) => (handler.kind === 'update' ? handler.body : []))
  const collides = handlers.filter((handler): handler is Collide => handler.kind === 'collide')
  const buttons = handlers.filter((handler): handler is ButtonClick => handler.kind === 'buttonClick')
  const labels = showValuesIn(handlers.flatMap(bodyOf))

  const lines = [
    physics === null ? `import { Entity } from 'stealthy'` : `import { Body, Entity } from 'stealthy'`,
    ...(labels.length > 0 ? [`import type { HudElement } from 'stealthy'`] : []),
    '',
  ]

  const others = importsOf(script, collides)
  if (others.length > 0) {
    for (const name of others) lines.push(`import ${name} from './${name}'`)
    lines.push('')
  }

  const groups: string[][] = []
  if (script.variables.length > 0) {
    groups.push(script.variables.map((variable) => `${variable.name} = ${variable.value}`))
  }
  if (labels.length > 0) {
    groups.push(labels.map((label) => `private ${hudField(label.name)}: HudElement | null = null`))
  }
  if (physics !== null) groups.push(['private body!: Body'])
  if (physics !== null || labels.length > 0 || buttons.length > 0) {
    groups.push(startToCode(physics, labels, buttons))
  }
  if (physics !== null || updates.length > 0) groups.push(updateToCode(updates, physics !== null))
  if (collides.length > 0) groups.push(collideToCode(collides))

  lines.push(`export default class ${script.name} extends Entity {`)
  lines.push(...indent(separated(groups), 1))
  lines.push('}')

  return `${lines.join('\n')}\n`
}
