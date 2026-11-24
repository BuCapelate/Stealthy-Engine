import { BlockError } from './generate'

import type {
  ArithmeticOperator,
  BlockScript,
  ComparisonOperator,
  Condition,
  Handler,
  KeyState,
  LogicOperator,
  Statement,
  Value,
  Variable,
} from './model'

/**
 * Lê o que o Blockly salvou e devolve o modelo de blocos.
 *
 * Trabalha sobre o JSON gravado, e não sobre a área de trabalho viva: por isso este
 * arquivo não importa o Blockly, e por isso dá para testá-lo sem tela nenhuma. É
 * também o arquivo que fica em `scripts/<Nome>.blocos.json`, dentro do projeto.
 *
 * É uma borda: o arquivo pode ter sido editado à mão ou vir de um merge errado. Tudo
 * que vem dele é conferido antes de usar, e o que não confere vira frase, e não exceção
 * do JavaScript derrubando o editor.
 */

/** Um bloco, como o Blockly o grava. Só o que este conversor lê está declarado. */
export interface SavedBlock {
  type: string
  fields?: Record<string, unknown>
  inputs?: Record<string, { block?: SavedBlock }>
  next?: { block?: SavedBlock }
  /** Por que o bloco está desativado. Lista vazia ou ausente é bloco ativo. */
  disabledReasons?: string[]
}

/** O arquivo inteiro que o Blockly grava. */
export interface SavedWorkspace {
  blocks?: { blocks?: SavedBlock[] }
}

const UNREADABLE = 'o arquivo de blocos tem uma peça que não dá para ler.'

/**
 * Quantas peças podem estar encaixadas umas dentro das outras. Ninguém monta isso à mão;
 * um arquivo que passa daqui foi gerado para estourar a pilha, e o erro tem de ser uma
 * frase, porque só `BlockError` o editor sabe mostrar sem cair.
 */
const MAX_NESTING = 32

const ARITHMETIC_OPERATORS = new Map<string, ArithmeticOperator>([
  ['ADD', '+'],
  ['MINUS', '-'],
  ['MULTIPLY', '*'],
  ['DIVIDE', '/'],
])

const COMPARISON_OPERATORS = new Map<string, ComparisonOperator>([
  ['EQ', '==='],
  ['NEQ', '!=='],
  ['LT', '<'],
  ['LTE', '<='],
  ['GT', '>'],
  ['GTE', '>='],
])

const LOGIC_OPERATORS = new Map<string, LogicOperator>([
  ['AND', '&&'],
  ['OR', '||'],
])

const KEY_STATES = new Map<string, KeyState>([
  ['PRESSED', 'pressed'],
  ['HELD', 'held'],
  ['RELEASED', 'released'],
])

const SIDES = new Map<string, 'top' | 'bottom' | 'left' | 'right' | 'any'>([
  ['TOP', 'top'],
  ['BOTTOM', 'bottom'],
  ['LEFT', 'left'],
  ['RIGHT', 'right'],
  ['ANY', 'any'],
])

const AXES = new Map<string, 'x' | 'y'>([
  ['X', 'x'],
  ['Y', 'y'],
])

const SPACES = new Map<string, 'world' | 'screen'>([
  ['WORLD', 'world'],
  ['SCREEN', 'screen'],
])

const CURSOR_VISIBILITY = new Map<string, boolean>([
  ['SHOW', true],
  ['HIDE', false],
])

const BOOLEANS = new Map<string, boolean>([
  ['TRUE', true],
  ['FALSE', false],
])

/** Nome do bloco em português, para a mensagem de erro falar a língua da tela. */
const LABELS: Record<string, string> = {
  stealthy_update: 'quando atualizar',
  stealthy_collide: 'quando encostar',
  stealthy_move: 'mover',
  stealthy_destroy: 'destruir',
  stealthy_variable: 'variável',
  stealthy_set: 'guardar',
  stealthy_change: 'somar',
  stealthy_get: 'valor de',
  stealthy_sound: 'tocar som',
  stealthy_axis_speed: 'teclado',
  stealthy_save_set: 'guardar no save',
  stealthy_save_get: 'valor do save',
  stealthy_if: 'se',
  stealthy_if_else: 'se ... senão',
  stealthy_compare: 'comparar',
  stealthy_logic: 'e / ou',
  stealthy_not: 'não',
  stealthy_boolean: 'verdadeiro / falso',
  stealthy_arithmetic: 'conta',
  stealthy_go_to_scene: 'ir para a cena',
  stealthy_restart_scene: 'recomeçar a cena',
  stealthy_quit: 'encerrar o jogo',
  stealthy_pause: 'pausar',
  stealthy_resume: 'continuar',
  stealthy_show_value: 'mostrar na tela',
  stealthy_button_click: 'quando clicarem no botão',
  stealthy_key: 'tecla',
  stealthy_touching: 'encostou na parede',
  stealthy_on_ground: 'está no chão',
  stealthy_physics: 'física desta entidade',
  stealthy_jump: 'pular com força',
  stealthy_set_velocity: 'velocidade',
  stealthy_pointer: 'ponteiro',
  stealthy_wheel: 'roda do mouse',
  stealthy_under_pointer: 'o ponteiro está sobre esta entidade',
  stealthy_set_cursor: 'o cursor',
  math_number: 'número',
}

/** O valor tem cara de bloco? Sem isso, `null` ou um número no arquivo estouram adiante. */
function asBlock(value: unknown): SavedBlock {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BlockError(UNREADABLE)
  }
  if (typeof (value as { type?: unknown }).type !== 'string') throw new BlockError(UNREADABLE)
  return value as SavedBlock
}

/** O bloco encaixado neste lugar, ou undefined quando o lugar está vazio. */
function blockAt(slot: { block?: unknown } | undefined): SavedBlock | undefined {
  const value = slot?.block
  return value === undefined ? undefined : asBlock(value)
}

/** Desativado pelo menu do botão direito: fica cinza na tela e não gera código. */
function isDisabled(block: SavedBlock): boolean {
  return Array.isArray(block.disabledReasons) && block.disabledReasons.length > 0
}

function labelOf(block: SavedBlock): string {
  return LABELS[block.type] ?? block.type
}

function textField(block: SavedBlock, field: string): string {
  const value = block.fields?.[field]
  if (typeof value !== 'string') {
    throw new BlockError(`falta preencher o campo do bloco "${labelOf(block)}".`)
  }
  return value
}

function numberField(block: SavedBlock, field: string): number {
  const value = block.fields?.[field]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new BlockError(`o bloco "${labelOf(block)}" precisa de um número.`)
  }
  return value
}

/**
 * O bloco encaixado num buraco. Buraco vazio é o erro mais comum de quem monta, e peça
 * desativada no buraco conta como vazio, que é o que ela parece na tela.
 */
function plugged(block: SavedBlock, input: string): SavedBlock {
  const inner = blockAt(block.inputs?.[input])
  if (inner === undefined || isDisabled(inner)) {
    throw new BlockError(`o bloco "${labelOf(block)}" está com um buraco vazio.`)
  }
  return inner
}

/** Sobe um nível de encaixe, ou diz que o arquivo passou do que dá para ler. */
function deeper(depth: number): number {
  if (depth >= MAX_NESTING) {
    throw new BlockError(
      `há peças demais encaixadas umas dentro das outras (mais de ${MAX_NESTING} níveis). Separe em partes menores.`,
    )
  }
  return depth + 1
}

/** A opção escolhida no dropdown, traduzida; opção que esta versão não conhece vira frase. */
function choice<T>(block: SavedBlock, field: string, options: Map<string, T>): T {
  const picked = textField(block, field)
  const found = options.get(picked)
  if (found === undefined) {
    throw new BlockError(
      `o bloco "${labelOf(block)}" tem uma opção que não existe: "${picked}". Escolha outra na própria peça.`,
    )
  }
  return found
}

const CONDITION_TYPES = new Set([
  'stealthy_compare',
  'stealthy_logic',
  'stealthy_not',
  'stealthy_boolean',
  'stealthy_key',
  'stealthy_touching',
  'stealthy_on_ground',
  'stealthy_under_pointer',
])

const VALUE_TYPES = new Set([
  'math_number',
  'stealthy_get',
  'stealthy_axis_speed',
  'stealthy_save_get',
  'stealthy_arithmetic',
  'stealthy_pointer',
  'stealthy_wheel',
])

function toValue(block: SavedBlock, depth: number): Value {
  const inner = deeper(depth)

  switch (block.type) {
    case 'math_number':
      return { kind: 'number', value: numberField(block, 'NUM') }

    case 'stealthy_get':
      return { kind: 'variable', name: textField(block, 'NAME') }

    case 'stealthy_axis_speed':
      // Um bloco só na tela, dois no modelo: o teclado dá -1, 0 ou 1, e a velocidade
      // multiplica. Quem monta não precisa saber dessa conta.
      return {
        kind: 'multiply',
        left: {
          kind: 'axis',
          negative: textField(block, 'NEGATIVE'),
          positive: textField(block, 'POSITIVE'),
        },
        right: { kind: 'number', value: numberField(block, 'SPEED') },
      }

    case 'stealthy_save_get':
      return {
        kind: 'saveGet',
        key: textField(block, 'KEY').trim(),
        fallback: numberField(block, 'FALLBACK'),
      }

    case 'stealthy_arithmetic':
      return {
        kind: 'arithmetic',
        operator: choice(block, 'OP', ARITHMETIC_OPERATORS),
        left: toValue(plugged(block, 'A'), inner),
        right: toValue(plugged(block, 'B'), inner),
      }

    case 'stealthy_pointer':
      return {
        kind: 'pointer',
        axis: choice(block, 'AXIS', AXES),
        space: choice(block, 'SPACE', SPACES),
      }

    case 'stealthy_wheel':
      return { kind: 'wheel' }

    default:
      throw new BlockError(
        CONDITION_TYPES.has(block.type)
          ? `o bloco "${labelOf(block)}" é uma condição, e este buraco pede um número.`
          : `o bloco "${labelOf(block)}" não cabe num buraco de número.`,
      )
  }
}

function toCondition(block: SavedBlock, depth: number): Condition {
  const inner = deeper(depth)

  switch (block.type) {
    case 'stealthy_compare':
      return {
        kind: 'compare',
        operator: choice(block, 'OP', COMPARISON_OPERATORS),
        left: toValue(plugged(block, 'A'), inner),
        right: toValue(plugged(block, 'B'), inner),
      }

    case 'stealthy_logic':
      return {
        kind: 'logic',
        operator: choice(block, 'OP', LOGIC_OPERATORS),
        left: toCondition(plugged(block, 'A'), inner),
        right: toCondition(plugged(block, 'B'), inner),
      }

    case 'stealthy_not':
      return { kind: 'not', operand: toCondition(plugged(block, 'BOOL'), inner) }

    case 'stealthy_boolean':
      return { kind: 'boolean', value: choice(block, 'BOOL', BOOLEANS) }

    case 'stealthy_key':
      return {
        kind: 'key',
        action: textField(block, 'ACTION').trim(),
        state: choice(block, 'STATE', KEY_STATES),
      }

    case 'stealthy_touching':
      return { kind: 'touching', side: choice(block, 'SIDE', SIDES) }

    case 'stealthy_on_ground':
      return { kind: 'onGround' }

    case 'stealthy_under_pointer':
      return { kind: 'underPointer' }

    default:
      throw new BlockError(
        VALUE_TYPES.has(block.type)
          ? `o bloco "${labelOf(block)}" é um número, e este buraco pede uma condição.`
          : `o bloco "${labelOf(block)}" não cabe num buraco de condição.`,
      )
  }
}

function toStatement(block: SavedBlock, depth: number): Statement {
  const inner = deeper(depth)

  switch (block.type) {
    case 'stealthy_move':
      return {
        kind: 'move',
        x: toValue(plugged(block, 'X'), inner),
        y: toValue(plugged(block, 'Y'), inner),
      }

    case 'stealthy_destroy':
      return { kind: 'destroy' }

    case 'stealthy_set':
      return {
        kind: 'setVariable',
        name: textField(block, 'NAME'),
        to: toValue(plugged(block, 'VALUE'), inner),
      }

    case 'stealthy_change':
      return {
        kind: 'changeVariable',
        name: textField(block, 'NAME'),
        by: toValue(plugged(block, 'BY'), inner),
      }

    case 'stealthy_sound':
      return { kind: 'playSound', name: textField(block, 'NAME') }

    case 'stealthy_save_set':
      return {
        kind: 'saveSet',
        key: textField(block, 'KEY').trim(),
        value: toValue(plugged(block, 'VALUE'), inner),
      }

    case 'stealthy_go_to_scene':
      return { kind: 'goToScene', scene: textField(block, 'SCENE').trim() }

    case 'stealthy_restart_scene':
      return { kind: 'restartScene' }

    case 'stealthy_quit':
      return { kind: 'quit' }

    case 'stealthy_pause':
      return { kind: 'pause' }

    case 'stealthy_resume':
      return { kind: 'resume' }

    case 'stealthy_show_value':
      return {
        kind: 'showValue',
        name: textField(block, 'NAME').trim(),
        value: toValue(plugged(block, 'VALUE'), inner),
      }

    case 'stealthy_set_cursor':
      return { kind: 'setCursor', visible: choice(block, 'VISIBLE', CURSOR_VISIBILITY) }

    case 'stealthy_jump':
      return { kind: 'jump', speed: toValue(plugged(block, 'SPEED'), inner) }

    case 'stealthy_set_velocity':
      return {
        kind: 'setVelocity',
        axis: choice(block, 'AXIS', AXES),
        to: toValue(plugged(block, 'TO'), inner),
      }

    case 'stealthy_if':
    case 'stealthy_if_else':
      return {
        kind: 'if',
        condition: toCondition(plugged(block, 'IF'), inner),
        body: toBody(blockAt(block.inputs?.DO), inner),
        otherwise:
          block.type === 'stealthy_if_else' ? toBody(blockAt(block.inputs?.ELSE), inner) : [],
      }

    default:
      throw new BlockError(`o bloco "${labelOf(block)}" não é uma ação.`)
  }
}

/**
 * A pilha de ações a partir de um bloco, seguindo o que vem encaixado embaixo. Peça
 * desativada no meio é pulada, e as de baixo dela continuam valendo, como no Blockly.
 */
function toBody(first: SavedBlock | undefined, depth: number): Statement[] {
  const body: Statement[] = []

  for (let block = first; block !== undefined; block = blockAt(block.next)) {
    if (!isDisabled(block)) body.push(toStatement(block, depth))
  }

  return body
}

const HANDLER_TYPES = new Set([
  'stealthy_update',
  'stealthy_collide',
  'stealthy_button_click',
  'stealthy_physics',
])

function toHandler(block: SavedBlock): Handler {
  if (block.type === 'stealthy_physics') {
    return {
      kind: 'physics',
      gravity: numberField(block, 'GRAVITY'),
      maxFall: numberField(block, 'MAX_FALL'),
      friction: numberField(block, 'FRICTION'),
      bounce: numberField(block, 'BOUNCE'),
    }
  }

  const body = toBody(blockAt(block.inputs?.DO), 0)

  if (block.type === 'stealthy_update') return { kind: 'update', body }
  if (block.type === 'stealthy_button_click') {
    return { kind: 'buttonClick', text: textField(block, 'TEXT').trim(), body }
  }

  const target = textField(block, 'TARGET').trim()
  return { kind: 'collide', target: target === '' ? null : target, body }
}

/** A lista de peças soltas no topo da área de trabalho, conferida. */
function topBlocks(saved: unknown): SavedBlock[] {
  if (typeof saved !== 'object' || saved === null) throw new BlockError(UNREADABLE)

  const top = (saved as { blocks?: { blocks?: unknown } }).blocks?.blocks
  if (top === undefined) return []
  if (!Array.isArray(top)) throw new BlockError(UNREADABLE)

  return top.map(asBlock)
}

/**
 * O modelo que estes blocos descrevem. O nome vem do arquivo, e não da tela: é ele
 * que vira o nome da classe.
 *
 * Bloco solto na área de trabalho, sem estar encaixado num "quando", é ignorado — é
 * o que o Scratch faz, e é o que quem está experimentando espera.
 */
export function fromWorkspace(saved: SavedWorkspace, name: string): BlockScript {
  const variables: Variable[] = []
  const handlers: Handler[] = []

  for (const block of topBlocks(saved)) {
    if (isDisabled(block)) continue

    if (block.type === 'stealthy_variable') {
      variables.push({ name: textField(block, 'NAME'), value: numberField(block, 'VALUE') })
      continue
    }

    if (HANDLER_TYPES.has(block.type)) {
      handlers.push(toHandler(block))
    }
  }

  return { name, variables, handlers }
}
