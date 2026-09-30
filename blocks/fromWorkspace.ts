import { BlockError } from './generate'

import type { BlockScript, Handler, Statement, Value, Variable } from './model'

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

function toValue(block: SavedBlock): Value {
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

    default:
      throw new BlockError(`o bloco "${labelOf(block)}" não cabe num buraco de número.`)
  }
}

function toStatement(block: SavedBlock): Statement {
  switch (block.type) {
    case 'stealthy_move':
      return { kind: 'move', x: toValue(plugged(block, 'X')), y: toValue(plugged(block, 'Y')) }

    case 'stealthy_destroy':
      return { kind: 'destroy' }

    case 'stealthy_set':
      return {
        kind: 'setVariable',
        name: textField(block, 'NAME'),
        to: toValue(plugged(block, 'VALUE')),
      }

    case 'stealthy_change':
      return {
        kind: 'changeVariable',
        name: textField(block, 'NAME'),
        by: toValue(plugged(block, 'BY')),
      }

    case 'stealthy_sound':
      return { kind: 'playSound', name: textField(block, 'NAME') }

    case 'stealthy_save_set':
      return {
        kind: 'saveSet',
        key: textField(block, 'KEY').trim(),
        value: toValue(plugged(block, 'VALUE')),
      }

    default:
      throw new BlockError(`o bloco "${labelOf(block)}" não é uma ação.`)
  }
}

/**
 * A pilha de ações a partir de um bloco, seguindo o que vem encaixado embaixo. Peça
 * desativada no meio é pulada, e as de baixo dela continuam valendo, como no Blockly.
 */
function toBody(first: SavedBlock | undefined): Statement[] {
  const body: Statement[] = []

  for (let block = first; block !== undefined; block = blockAt(block.next)) {
    if (!isDisabled(block)) body.push(toStatement(block))
  }

  return body
}

function toHandler(block: SavedBlock): Handler {
  const body = toBody(blockAt(block.inputs?.DO))

  if (block.type === 'stealthy_update') return { kind: 'update', body }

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

    if (block.type === 'stealthy_update' || block.type === 'stealthy_collide') {
      handlers.push(toHandler(block))
    }
  }

  return { name, variables, handlers }
}
