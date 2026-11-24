import { beforeAll, describe, expect, test } from 'vitest'
import * as Blockly from 'blockly'

import { BLOCK_DEFINITIONS } from './definitions'
import { fromWorkspace } from './fromWorkspace'
import { BlockError, generate } from './generate'

import type { SavedWorkspace } from './fromWorkspace'

/**
 * O caminho inteiro dos blocos: montar no Blockly de verdade, salvar, converter e
 * gerar o TypeScript. O Blockly roda sem tela aqui, então isto é teste comum.
 *
 * O que se prova é a ponta a ponta: o pega-moedas montado em peças vira o mesmo
 * arquivo que alguém escreveria à mão.
 */

beforeAll(() => {
  Blockly.defineBlocksWithJsonArray(BLOCK_DEFINITIONS)
})

/** Monta uma área de trabalho e devolve o que o Blockly gravaria dela. */
function build(assemble: (workspace: Blockly.Workspace) => void): SavedWorkspace {
  const workspace = new Blockly.Workspace()
  assemble(workspace)
  return Blockly.serialization.workspaces.save(workspace) as SavedWorkspace
}

/** Encaixa um bloco de valor no buraco de outro. */
function plug(host: Blockly.Block, input: string, value: Blockly.Block): void {
  host.getInput(input)?.connection?.connect(value.outputConnection!)
}

/** Empilha uma ação dentro de um gancho. */
function stack(handler: Blockly.Block, first: Blockly.Block): void {
  handler.getInput('DO')?.connection?.connect(first.previousConnection!)
}

describe('o herói do pega-moedas, montado em peças', () => {
  const saved = () =>
    build((workspace) => {
      const counter = workspace.newBlock('stealthy_variable')
      counter.setFieldValue('moedas', 'NAME')
      counter.setFieldValue(0, 'VALUE')

      const update = workspace.newBlock('stealthy_update')
      const move = workspace.newBlock('stealthy_move')

      const horizontal = workspace.newBlock('stealthy_axis_speed')
      horizontal.setFieldValue('left', 'NEGATIVE')
      horizontal.setFieldValue('right', 'POSITIVE')
      horizontal.setFieldValue(80, 'SPEED')

      const vertical = workspace.newBlock('stealthy_axis_speed')
      vertical.setFieldValue('up', 'NEGATIVE')
      vertical.setFieldValue('down', 'POSITIVE')
      vertical.setFieldValue(80, 'SPEED')

      plug(move, 'X', horizontal)
      plug(move, 'Y', vertical)
      stack(update, move)

      const collide = workspace.newBlock('stealthy_collide')
      collide.setFieldValue('Moeda', 'TARGET')

      const change = workspace.newBlock('stealthy_change')
      change.setFieldValue('moedas', 'NAME')
      const one = workspace.newBlock('math_number')
      one.setFieldValue(1, 'NUM')
      plug(change, 'BY', one)

      const sound = workspace.newBlock('stealthy_sound')
      sound.setFieldValue('moeda', 'NAME')
      change.nextConnection?.connect(sound.previousConnection!)

      stack(collide, change)
    })

  test('vira o modelo que o gerador espera', () => {
    expect(fromWorkspace(saved(), 'Heroi')).toEqual({
      name: 'Heroi',
      variables: [{ name: 'moedas', value: 0 }],
      handlers: [
        {
          kind: 'update',
          body: [
            {
              kind: 'move',
              x: {
                kind: 'multiply',
                left: { kind: 'axis', negative: 'left', positive: 'right' },
                right: { kind: 'number', value: 80 },
              },
              y: {
                kind: 'multiply',
                left: { kind: 'axis', negative: 'up', positive: 'down' },
                right: { kind: 'number', value: 80 },
              },
            },
          ],
        },
        {
          kind: 'collide',
          target: 'Moeda',
          body: [
            { kind: 'changeVariable', name: 'moedas', by: { kind: 'number', value: 1 } },
            { kind: 'playSound', name: 'moeda' },
          ],
        },
      ],
    })
  })

  test('e vira o arquivo que alguém escreveria à mão', () => {
    expect(generate(fromWorkspace(saved(), 'Heroi'))).toBe(
      [
        `import { Entity } from 'stealthy'`,
        ``,
        `import Moeda from './Moeda'`,
        ``,
        `export default class Heroi extends Entity {`,
        `  moedas = 0`,
        ``,
        `  update(step: number): void {`,
        `    this.move(`,
        `      this.input.axis('left', 'right') * 80 * step,`,
        `      this.input.axis('up', 'down') * 80 * step,`,
        `    )`,
        `  }`,
        ``,
        `  onCollide(other: Entity): void {`,
        `    if (!(other instanceof Moeda)) return`,
        ``,
        `    this.moedas += 1`,
        `    this.scene.sound.play('moeda')`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
  })
})

describe('o que o Blockly salva vira modelo', () => {
  test('encostar sem nome vale para qualquer um', () => {
    const saved = build((workspace) => {
      const collide = workspace.newBlock('stealthy_collide')
      stack(collide, workspace.newBlock('stealthy_destroy'))
    })

    expect(fromWorkspace(saved, 'Moeda').handlers).toEqual([
      { kind: 'collide', target: null, body: [{ kind: 'destroy' }] },
    ])
  })

  test('a pilha de ações sai na ordem em que está encaixada', () => {
    const saved = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      const first = workspace.newBlock('stealthy_sound')
      first.setFieldValue('um', 'NAME')
      const second = workspace.newBlock('stealthy_sound')
      second.setFieldValue('dois', 'NAME')

      first.nextConnection?.connect(second.previousConnection!)
      stack(update, first)
    })

    expect(firstBody(saved)).toEqual([
      { kind: 'playSound', name: 'um' },
      { kind: 'playSound', name: 'dois' },
    ])
  })

  test('bloco solto na tela é ignorado, como no Scratch', () => {
    const saved = build((workspace) => {
      workspace.newBlock('stealthy_destroy')
      workspace.newBlock('stealthy_update')
    })

    const script = fromWorkspace(saved, 'Coisa')
    expect(script.handlers).toEqual([{ kind: 'update', body: [] }])
  })

  test('peça desativada não gera código, e as de baixo dela continuam valendo', () => {
    const saved = build((workspace) => {
      const collide = workspace.newBlock('stealthy_collide')
      const destroy = workspace.newBlock('stealthy_destroy')
      const sound = workspace.newBlock('stealthy_sound')
      sound.setFieldValue('moeda', 'NAME')

      destroy.nextConnection?.connect(sound.previousConnection!)
      stack(collide, destroy)
      destroy.setDisabledReason(true, 'MANUALLY_DISABLED')
    })

    expect(fromWorkspace(saved, 'Moeda').handlers).toEqual([
      { kind: 'collide', target: null, body: [{ kind: 'playSound', name: 'moeda' }] },
    ])
  })

  test('"quando" desativado leva junto tudo que está dentro dele', () => {
    const saved = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      stack(update, workspace.newBlock('stealthy_destroy'))
      update.setDisabledReason(true, 'MANUALLY_DISABLED')
    })

    expect(fromWorkspace(saved, 'Coisa').handlers).toEqual([])
  })

  test('número desativado num buraco conta como buraco vazio', () => {
    const saved = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      const move = workspace.newBlock('stealthy_move')
      const x = workspace.newBlock('math_number')
      const y = workspace.newBlock('math_number')

      plug(move, 'X', x)
      plug(move, 'Y', y)
      stack(update, move)
      y.setDisabledReason(true, 'MANUALLY_DISABLED')
    })

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"mover" está com um buraco vazio')
  })

  test('as peças de save viram o save da cena, no código que se escreveria à mão', () => {
    const saved = build((workspace) => {
      const counter = workspace.newBlock('stealthy_variable')
      counter.setFieldValue('moedas', 'NAME')
      counter.setFieldValue(0, 'VALUE')

      const collide = workspace.newBlock('stealthy_collide')
      const change = workspace.newBlock('stealthy_change')
      change.setFieldValue('moedas', 'NAME')
      const one = workspace.newBlock('math_number')
      one.setFieldValue(1, 'NUM')
      plug(change, 'BY', one)

      const store = workspace.newBlock('stealthy_save_set')
      store.setFieldValue('recorde', 'KEY')
      const current = workspace.newBlock('stealthy_get')
      current.setFieldValue('moedas', 'NAME')
      plug(store, 'VALUE', current)

      change.nextConnection?.connect(store.previousConnection!)
      stack(collide, change)

      const update = workspace.newBlock('stealthy_update')
      const restore = workspace.newBlock('stealthy_set')
      restore.setFieldValue('moedas', 'NAME')
      const stored = workspace.newBlock('stealthy_save_get')
      stored.setFieldValue('recorde', 'KEY')
      stored.setFieldValue(-1, 'FALLBACK')
      plug(restore, 'VALUE', stored)
      stack(update, restore)
    })

    expect(generate(fromWorkspace(saved, 'Moeda'))).toBe(
      [
        `import { Entity } from 'stealthy'`,
        ``,
        `export default class Moeda extends Entity {`,
        `  moedas = 0`,
        ``,
        `  update(): void {`,
        `    this.moedas = this.scene.save.get('recorde', -1)`,
        `  }`,
        ``,
        `  onCollide(): void {`,
        `    this.moedas += 1`,
        `    this.scene.save.set('recorde', this.moedas)`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
  })

  test('peça de save sem nome vira frase, e não uma chave vazia no código', () => {
    const saved = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      const store = workspace.newBlock('stealthy_save_set')
      store.setFieldValue('   ', 'KEY')
      const zero = workspace.newBlock('math_number')
      plug(store, 'VALUE', zero)
      stack(update, store)
    })

    expect(() => generate(fromWorkspace(saved, 'Coisa'))).toThrow(
      'Coisa: um bloco de save está sem nome.',
    )
  })

  test('área de trabalho vazia vira um script vazio, e não um erro', () => {
    expect(fromWorkspace({}, 'Coisa')).toEqual({ name: 'Coisa', variables: [], handlers: [] })
  })
})

describe('a chave do save não guarda o espaço que ninguém vê', () => {
  /** Grava e lê a mesma chave, com a chave de cada peça como quem monta a digitou. */
  const savePair = (writeKey: string, readKey: string) =>
    build((workspace) => {
      const counter = workspace.newBlock('stealthy_variable')
      counter.setFieldValue('moedas', 'NAME')
      counter.setFieldValue(0, 'VALUE')

      const update = workspace.newBlock('stealthy_update')

      const restore = workspace.newBlock('stealthy_set')
      restore.setFieldValue('moedas', 'NAME')
      const stored = workspace.newBlock('stealthy_save_get')
      stored.setFieldValue(readKey, 'KEY')
      stored.setFieldValue(0, 'FALLBACK')
      plug(restore, 'VALUE', stored)

      const store = workspace.newBlock('stealthy_save_set')
      store.setFieldValue(writeKey, 'KEY')
      const current = workspace.newBlock('stealthy_get')
      current.setFieldValue('moedas', 'NAME')
      plug(store, 'VALUE', current)

      restore.nextConnection?.connect(store.previousConnection!)
      stack(update, restore)
    })

  /** As duas peças na mesma chave, que é o que quem monta quis nos dois casos abaixo. */
  const sameKey = [
    `import { Entity } from 'stealthy'`,
    ``,
    `export default class Coisa extends Entity {`,
    `  moedas = 0`,
    ``,
    `  update(): void {`,
    `    this.moedas = this.scene.save.get('recorde', 0)`,
    `    this.scene.save.set('recorde', this.moedas)`,
    `  }`,
    `}`,
    ``,
  ].join('\n')

  test('espaço à direita na peça que lê não lê de uma chave diferente', () => {
    expect(generate(fromWorkspace(savePair('recorde', 'recorde '), 'Coisa'))).toBe(sameKey)
  })

  test('espaço à direita na peça que grava não grava em uma chave diferente', () => {
    expect(generate(fromWorkspace(savePair('recorde ', 'recorde'), 'Coisa'))).toBe(sameKey)
  })
})

describe('o que está pela metade vira frase clara', () => {
  test('buraco vazio diz qual bloco está incompleto', () => {
    const saved = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      stack(update, workspace.newBlock('stealthy_move'))
    })

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"mover" está com um buraco vazio')
  })

  test('bloco que não é ação, empilhado como ação, diz o nome dele', () => {
    // Montado à mão: o Blockly não deixaria encaixar, mas o arquivo pode vir de fora.
    const saved: SavedWorkspace = {
      blocks: {
        blocks: [{ type: 'stealthy_update', inputs: { DO: { block: { type: 'stealthy_get' } } } }],
      },
    }

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"valor de" não é uma ação')
  })

  test('bloco desconhecido no arquivo não passa calado', () => {
    const saved: SavedWorkspace = {
      blocks: { blocks: [{ type: 'stealthy_update', inputs: { DO: { block: { type: 'foo' } } } }] },
    }

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"foo" não é uma ação')
  })
})

/** O corpo do primeiro gancho; o chapéu da física não tem corpo, então não vale aqui. */
function firstBody(saved: SavedWorkspace) {
  const handler = fromWorkspace(saved, 'Coisa').handlers[0]
  if (handler.kind === 'physics') throw new Error('o primeiro gancho é a física, que não tem corpo')
  return handler.body
}

type SavedBlockLike = NonNullable<NonNullable<SavedWorkspace['blocks']>['blocks']>[number]

/** Um bloco montado à mão, como o arquivo de um terceiro poderia trazê-lo. */
function raw(
  type: string,
  fields: Record<string, unknown> = {},
  inputs: Record<string, SavedBlockLike> = {},
): SavedBlockLike {
  const wrapped: Record<string, { block: SavedBlockLike }> = {}
  for (const [name, block] of Object.entries(inputs)) wrapped[name] = { block }
  return { type, fields, inputs: wrapped }
}

/** Um "quando atualizar" com uma ação dentro, para os testes montados à mão. */
function updateWith(action: SavedBlockLike): SavedWorkspace {
  return { blocks: { blocks: [raw('stealthy_update', {}, { DO: action })] } }
}

const num = (value: number) => raw('math_number', { NUM: value })
const yes = () => raw('stealthy_boolean', { BOOL: 'TRUE' })

/** Um `se` com a peça no buraco da condição. */
const ifOn = (condition: SavedBlockLike) => updateWith(raw('stealthy_if', {}, { IF: condition }))

/** Um `guardar` com a peça no buraco do valor. */
const setTo = (value: SavedBlockLike) => updateWith(raw('stealthy_set', { NAME: 'a' }, { VALUE: value }))

describe('se, comparação e conta, montados no Blockly', () => {
  const saved = () =>
    build((workspace) => {
      const counter = workspace.newBlock('stealthy_variable')
      counter.setFieldValue('vida', 'NAME')
      counter.setFieldValue(3, 'VALUE')

      const update = workspace.newBlock('stealthy_update')
      const branch = workspace.newBlock('stealthy_if_else')

      const compare = workspace.newBlock('stealthy_compare')
      compare.setFieldValue('LTE', 'OP')
      const life = workspace.newBlock('stealthy_get')
      life.setFieldValue('vida', 'NAME')
      const sum = workspace.newBlock('stealthy_arithmetic')
      sum.setFieldValue('ADD', 'OP')
      const two = workspace.newBlock('math_number')
      two.setFieldValue(2, 'NUM')
      const five = workspace.newBlock('math_number')
      five.setFieldValue(5, 'NUM')
      plug(sum, 'A', two)
      plug(sum, 'B', five)
      plug(compare, 'A', life)
      plug(compare, 'B', sum)
      plug(branch, 'IF', compare)

      const destroy = workspace.newBlock('stealthy_destroy')
      branch.getInput('DO')?.connection?.connect(destroy.previousConnection!)
      const sound = workspace.newBlock('stealthy_sound')
      sound.setFieldValue('ai', 'NAME')
      branch.getInput('ELSE')?.connection?.connect(sound.previousConnection!)

      stack(update, branch)
    })

  test('vira o modelo, com o símbolo de TypeScript em cada operador', () => {
    expect(fromWorkspace(saved(), 'Heroi').handlers).toEqual([
      {
        kind: 'update',
        body: [
          {
            kind: 'if',
            condition: {
              kind: 'compare',
              operator: '<=',
              left: { kind: 'variable', name: 'vida' },
              right: {
                kind: 'arithmetic',
                operator: '+',
                left: { kind: 'number', value: 2 },
                right: { kind: 'number', value: 5 },
              },
            },
            body: [{ kind: 'destroy' }],
            otherwise: [{ kind: 'playSound', name: 'ai' }],
          },
        ],
      },
    ])
  })

  test('o se sem senão fica com o senão vazio', () => {
    const only = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      const branch = workspace.newBlock('stealthy_if')
      const flag = workspace.newBlock('stealthy_boolean')
      flag.setFieldValue('FALSE', 'BOOL')
      plug(branch, 'IF', flag)
      branch.getInput('DO')?.connection?.connect(workspace.newBlock('stealthy_destroy').previousConnection!)
      stack(update, branch)
    })

    expect(firstBody(only)).toEqual([
      {
        kind: 'if',
        condition: { kind: 'boolean', value: false },
        body: [{ kind: 'destroy' }],
        otherwise: [],
      },
    ])
  })

  test('e, ou e não encaixam uns nos outros', () => {
    const logic = build((workspace) => {
      const update = workspace.newBlock('stealthy_update')
      const branch = workspace.newBlock('stealthy_if')
      const either = workspace.newBlock('stealthy_logic')
      either.setFieldValue('OR', 'OP')
      const negated = workspace.newBlock('stealthy_not')
      plug(negated, 'BOOL', workspace.newBlock('stealthy_boolean'))
      plug(either, 'A', negated)
      plug(either, 'B', workspace.newBlock('stealthy_boolean'))
      plug(branch, 'IF', either)
      stack(update, branch)
    })

    expect(firstBody(logic)).toEqual([
      {
        kind: 'if',
        condition: {
          kind: 'logic',
          operator: '||',
          left: { kind: 'not', operand: { kind: 'boolean', value: true } },
          right: { kind: 'boolean', value: true },
        },
        body: [],
        otherwise: [],
      },
    ])
  })

  test('e o modelo vira um se com senão dentro do update', () => {
    const code = generate(fromWorkspace(saved(), 'Heroi'))

    expect(code).toContain('if (this.vida <= 2 + 5) {')
    expect(code).toContain('} else {')
  })
})

describe('os dropdowns do arquivo são contrato', () => {
  const arithmetic: Array<[string, string]> = [
    ['ADD', '+'],
    ['MINUS', '-'],
    ['MULTIPLY', '*'],
    ['DIVIDE', '/'],
  ]
  const comparison: Array<[string, string]> = [
    ['EQ', '==='],
    ['NEQ', '!=='],
    ['LT', '<'],
    ['LTE', '<='],
    ['GT', '>'],
    ['GTE', '>='],
  ]
  const logic: Array<[string, string]> = [
    ['AND', '&&'],
    ['OR', '||'],
  ]

  /** A condição que a conversão tirou do buraco do `se`. */
  const conditionOf = (saved: SavedWorkspace) => {
    const statement = firstBody(saved)[0]
    if (statement.kind !== 'if') throw new Error('era para ser um se')
    return statement.condition
  }

  test.each(arithmetic)('conta %s vira %s', (option, symbol) => {
    const block = raw('stealthy_arithmetic', { OP: option }, { A: num(1), B: num(2) })
    const statement = firstBody(setTo(block))[0]

    expect(statement).toMatchObject({ kind: 'setVariable', to: { kind: 'arithmetic', operator: symbol } })
  })

  test.each(comparison)('comparação %s vira %s', (option, symbol) => {
    const block = raw('stealthy_compare', { OP: option }, { A: num(1), B: num(2) })

    expect(conditionOf(ifOn(block))).toMatchObject({ kind: 'compare', operator: symbol })
  })

  test.each(logic)('lógica %s vira %s', (option, symbol) => {
    const block = raw('stealthy_logic', { OP: option }, { A: yes(), B: yes() })

    expect(conditionOf(ifOn(block))).toMatchObject({ kind: 'logic', operator: symbol })
  })

  test('verdadeiro e falso viram booleano', () => {
    expect(conditionOf(ifOn(raw('stealthy_boolean', { BOOL: 'TRUE' })))).toEqual({ kind: 'boolean', value: true })
    expect(conditionOf(ifOn(raw('stealthy_boolean', { BOOL: 'FALSE' })))).toEqual({ kind: 'boolean', value: false })
  })
})

describe('condição e número não trocam de buraco', () => {
  test('condição num buraco de número devolve BlockError que diz o que o buraco pede', () => {
    const saved = setTo(raw('stealthy_compare', { OP: 'EQ' }, { A: num(1), B: num(2) }))

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"comparar"')
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('pede um número')
  })

  test('condição dentro de uma conta também é barrada', () => {
    const sum = raw('stealthy_arithmetic', { OP: 'ADD' }, { A: num(1), B: yes() })

    expect(() => fromWorkspace(setTo(sum), 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(setTo(sum), 'Coisa')).toThrow('"verdadeiro / falso"')
  })

  test('número num buraco de condição devolve BlockError que diz o que o buraco pede', () => {
    const saved = ifOn(num(1))

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"número"')
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('pede uma condição')
  })

  test('conta e variável num buraco de condição são barradas', () => {
    const sum = raw('stealthy_arithmetic', { OP: 'ADD' }, { A: num(1), B: num(2) })
    const variable = raw('stealthy_get', { NAME: 'vida' })

    expect(() => fromWorkspace(ifOn(sum), 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(ifOn(variable), 'Coisa')).toThrow(BlockError)
  })

  test.each([
    ['valor de', raw('stealthy_get', { NAME: 'vida' })],
    ['teclado', raw('stealthy_axis_speed', { NEGATIVE: 'a', POSITIVE: 'd', SPEED: 80 })],
    ['valor do save', raw('stealthy_save_get', { KEY: 'moedas', FALLBACK: 0 })],
  ])('"%s" num buraco de condição diz que é um número e o que o buraco pede', (label, piece) => {
    const saved = ifOn(piece)

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(`"${label}" é um número`)
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('pede uma condição')
  })

  test('peça que não é valor nem condição recebe a frase genérica', () => {
    expect(() => fromWorkspace(ifOn(raw('stealthy_destroy')), 'Coisa')).toThrow(
      '"destruir" não cabe num buraco de condição',
    )
  })

  test('número no buraco do não é barrado', () => {
    const saved = ifOn(raw('stealthy_not', {}, { BOOL: num(1) }))

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(BlockError)
  })

  test('número nos buracos do e / ou é barrado', () => {
    const saved = ifOn(raw('stealthy_logic', { OP: 'AND' }, { A: yes(), B: num(1) }))

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(BlockError)
  })

  test('o se com o buraco da condição vazio diz qual bloco está incompleto', () => {
    expect(() => fromWorkspace(updateWith(raw('stealthy_if')), 'Coisa')).toThrow('"se" está com um buraco vazio')
  })

  test('condição desativada no buraco conta como buraco vazio', () => {
    const off = yes()
    off.disabledReasons = ['MANUALLY_DISABLED']

    expect(() => fromWorkspace(ifOn(off), 'Coisa')).toThrow('"se" está com um buraco vazio')
  })
})

describe('opção de dropdown que esta versão não conhece', () => {
  const unknown: Array<[string, string, SavedBlockLike]> = [
    ['conta', 'POWER', raw('stealthy_arithmetic', { OP: 'POWER' }, { A: num(1), B: num(2) })],
    ['comparação', 'SPACESHIP', raw('stealthy_compare', { OP: 'SPACESHIP' }, { A: num(1), B: num(2) })],
    ['e / ou', 'XOR', raw('stealthy_logic', { OP: 'XOR' }, { A: yes(), B: yes() })],
    ['verdadeiro / falso', 'MAYBE', raw('stealthy_boolean', { BOOL: 'MAYBE' })],
  ]

  const place = (block: SavedBlockLike): SavedWorkspace =>
    block.type === 'stealthy_arithmetic' ? setTo(block) : ifOn(block)

  test.each(unknown)('%s devolve BlockError que cita a opção', (_label, option, block) => {
    expect(() => fromWorkspace(place(block), 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(place(block), 'Coisa')).toThrow(option)
  })

  test('nomes herdados do Object não passam como opção válida', () => {
    for (const option of ['__proto__', 'constructor', 'toString']) {
      const block = raw('stealthy_arithmetic', { OP: option }, { A: num(1), B: num(2) })

      expect(() => fromWorkspace(setTo(block), 'Coisa')).toThrow(BlockError)
    }
  })

  test('opção que não é texto devolve BlockError, e não um erro do JavaScript', () => {
    const block = raw('stealthy_compare', { OP: 7 }, { A: num(1), B: num(2) })

    expect(() => fromWorkspace(ifOn(block), 'Coisa')).toThrow(BlockError)
  })
})

describe('o limite de encaixe protege o editor do arquivo de terceiro', () => {
  /** `não` dentro de `não`, `levels` vezes, montado sem recursão para não estourar aqui. */
  const nots = (levels: number): SavedBlockLike => {
    let block = yes()
    for (let level = 0; level < levels; level += 1) block = raw('stealthy_not', {}, { BOOL: block })
    return block
  }

  /** `se` dentro de `se`, `levels` vezes. */
  const ifs = (levels: number): SavedBlockLike => {
    let block = raw('stealthy_destroy')
    for (let level = 0; level < levels; level += 1) block = raw('stealthy_if', {}, { IF: yes(), DO: block })
    return block
  }

  /** Conta dentro de conta, `levels` vezes. */
  const sums = (levels: number): SavedBlockLike => {
    let block = num(1)
    for (let level = 0; level < levels; level += 1) {
      block = raw('stealthy_arithmetic', { OP: 'ADD' }, { A: block, B: num(1) })
    }
    return block
  }

  const DEEP = 50_000

  test('não dentro de não, fundo demais, devolve BlockError e não RangeError', () => {
    const saved = ifOn(nots(DEEP))

    expect(() => fromWorkspace(saved, 'Coisa')).toThrow(BlockError)
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('peças demais')
  })

  test('se dentro de se, fundo demais, devolve BlockError', () => {
    expect(() => fromWorkspace(updateWith(ifs(DEEP)), 'Coisa')).toThrow(BlockError)
  })

  test('conta dentro de conta, fundo demais, devolve BlockError', () => {
    expect(() => fromWorkspace(setTo(sums(DEEP)), 'Coisa')).toThrow(BlockError)
  })

  test('o erro não é um dos que o JavaScript lança sozinho', () => {
    let caught: unknown

    try {
      fromWorkspace(ifOn(nots(DEEP)), 'Coisa')
    } catch (error) {
      caught = error
    }

    expect(caught).toBeInstanceOf(BlockError)
    expect(caught).not.toBeInstanceOf(RangeError)
  })

  test('o que alguém monta à mão, com fundura de verdade, ainda abre', () => {
    expect(() => fromWorkspace(ifOn(nots(10)), 'Coisa')).not.toThrow()
    expect(() => fromWorkspace(updateWith(ifs(10)), 'Coisa')).not.toThrow()
    expect(() => fromWorkspace(setTo(sums(10)), 'Coisa')).not.toThrow()
  })

  test('uma pilha comprida de ações em série não conta como encaixe', () => {
    let tail: SavedBlockLike | undefined
    for (let index = 0; index < 500; index += 1) {
      const block = raw('stealthy_sound', { NAME: 'som' })
      if (tail !== undefined) block.next = { block: tail }
      tail = block
    }

    expect(firstBody(updateWith(tail!))).toHaveLength(500)
  })
})

describe('a família do jogo e a tecla', () => {
  const bodyOf = firstBody
  const keyOf = (fields: Record<string, unknown>) =>
    raw('stealthy_key', { ACTION: 'confirmar', STATE: 'PRESSED', ...fields })
  const conditionOf = (saved: SavedWorkspace) => {
    const statement = bodyOf(saved)[0]
    return statement.kind === 'if' ? statement.condition : undefined
  }

  test('ir para a cena lê o nome, sem o espaço das pontas', () => {
    expect(bodyOf(updateWith(raw('stealthy_go_to_scene', { SCENE: '  fase-2 ' })))).toEqual([
      { kind: 'goToScene', scene: 'fase-2' },
    ])
  })

  test('recomeçar a cena e encerrar o jogo viram ações sem campo', () => {
    expect(bodyOf(updateWith(raw('stealthy_restart_scene')))).toEqual([{ kind: 'restartScene' }])
    expect(bodyOf(updateWith(raw('stealthy_quit')))).toEqual([{ kind: 'quit' }])
  })

  test.each([
    ['PRESSED', 'pressed'],
    ['HELD', 'held'],
    ['RELEASED', 'released'],
  ])('a tecla %s vira %s, com o nome da ação aparado', (option, state) => {
    expect(conditionOf(ifOn(keyOf({ ACTION: ' pular ', STATE: option })))).toEqual({
      kind: 'key',
      action: 'pular',
      state,
    })
  })

  test('estado de tecla que esta versão não conhece vira frase', () => {
    expect(() => fromWorkspace(ifOn(keyOf({ STATE: 'DOUBLE' })), 'Coisa')).toThrow(
      'o bloco "tecla" tem uma opção que não existe: "DOUBLE". Escolha outra na própria peça.',
    )
  })

  test('tecla num buraco de número diz que é uma condição', () => {
    expect(() => fromWorkspace(setTo(keyOf({})), 'Coisa')).toThrow(
      'o bloco "tecla" é uma condição, e este buraco pede um número.',
    )
  })

  test('ir para a cena sem o campo da cena diz o que falta', () => {
    expect(() => fromWorkspace(updateWith(raw('stealthy_go_to_scene')), 'Coisa')).toThrow(
      'falta preencher o campo do bloco "ir para a cena".',
    )
  })

  test('peça nova desativada é pulada', () => {
    const quit = raw('stealthy_quit')
    quit.disabledReasons = ['MANUALLY_DISABLED']
    const restart = raw('stealthy_restart_scene')
    quit.next = { block: restart }

    expect(bodyOf(updateWith(quit))).toEqual([{ kind: 'restartScene' }])
  })
})

describe('a pausa e a tela', () => {
  const bodyOf = firstBody

  test('pausar e continuar viram ações sem campo', () => {
    expect(bodyOf(updateWith(raw('stealthy_pause')))).toEqual([{ kind: 'pause' }])
    expect(bodyOf(updateWith(raw('stealthy_resume')))).toEqual([{ kind: 'resume' }])
  })

  test('mostrar na tela lê o nome aparado e o número', () => {
    const saved = updateWith(raw('stealthy_show_value', { NAME: ' Moedas ' }, { VALUE: num(3) }))
    expect(bodyOf(saved)).toEqual([
      { kind: 'showValue', name: 'Moedas', value: { kind: 'number', value: 3 } },
    ])
  })

  test('mostrar na tela com o buraco vazio diz o que falta', () => {
    expect(() =>
      fromWorkspace(updateWith(raw('stealthy_show_value', { NAME: 'a' })), 'Coisa'),
    ).toThrow('o bloco "mostrar na tela" está com um buraco vazio.')
  })

  test('o chapéu do botão vira um handler com o texto aparado e o corpo', () => {
    const saved: SavedWorkspace = {
      blocks: {
        blocks: [raw('stealthy_button_click', { TEXT: '  Continuar ' }, { DO: raw('stealthy_resume') })],
      },
    }
    expect(fromWorkspace(saved, 'Coisa').handlers).toEqual([
      { kind: 'buttonClick', text: 'Continuar', body: [{ kind: 'resume' }] },
    ])
  })
})

describe('o contato e a física', () => {
  const bodyOf = firstBody

  test('encostou na parede lê o lado, de cada um dos cinco', () => {
    const sides = [
      ['TOP', 'top'],
      ['BOTTOM', 'bottom'],
      ['LEFT', 'left'],
      ['RIGHT', 'right'],
      ['ANY', 'any'],
    ]
    for (const [value, side] of sides) {
      const saved = ifOn(raw('stealthy_touching', { SIDE: value }))
      expect((bodyOf(saved)[0] as { condition: unknown }).condition).toEqual({ kind: 'touching', side })
    }
  })

  test('lado que esta versão não conhece devolve frase que cita a opção', () => {
    const saved = ifOn(raw('stealthy_touching', { SIDE: 'DIAGONAL' }))
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"encostou na parede" tem uma opção que não existe: "DIAGONAL"')
  })

  test('está no chão vira a condição onGround', () => {
    expect((bodyOf(ifOn(raw('stealthy_on_ground')))[0] as { condition: unknown }).condition).toEqual({
      kind: 'onGround',
    })
  })

  test('o chapéu da física vira um handler com os quatro números', () => {
    const saved: SavedWorkspace = {
      blocks: {
        blocks: [
          raw('stealthy_physics', { GRAVITY: 900, MAX_FALL: 600, FRICTION: 50, BOUNCE: 0.5 }),
        ],
      },
    }
    expect(fromWorkspace(saved, 'Coisa').handlers).toEqual([
      { kind: 'physics', gravity: 900, maxFall: 600, friction: 50, bounce: 0.5 },
    ])
  })

  test('o chapéu da física sem número diz o que falta', () => {
    const saved: SavedWorkspace = { blocks: { blocks: [raw('stealthy_physics', { GRAVITY: 900 })] } }
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('o bloco "física desta entidade" precisa de um número.')
  })

  test('pular e velocidade leem o valor e o eixo', () => {
    expect(bodyOf(updateWith(raw('stealthy_jump', {}, { SPEED: num(400) })))).toEqual([
      { kind: 'jump', speed: { kind: 'number', value: 400 } },
    ])
    expect(bodyOf(updateWith(raw('stealthy_set_velocity', { AXIS: 'Y' }, { TO: num(0) })))).toEqual([
      { kind: 'setVelocity', axis: 'y', to: { kind: 'number', value: 0 } },
    ])
  })

  test('pular com o buraco vazio diz o que falta', () => {
    expect(() => fromWorkspace(updateWith(raw('stealthy_jump')), 'Coisa')).toThrow(
      'o bloco "pular com força" está com um buraco vazio.',
    )
  })
})

describe('o mouse', () => {
  const bodyOf = firstBody
  const showing = (value: ReturnType<typeof raw>) =>
    updateWith(raw('stealthy_show_value', { NAME: 'a' }, { VALUE: value }))

  test('ponteiro lê o eixo e o espaço, de cada combinação', () => {
    for (const [axis, field] of [['x', 'X'], ['y', 'Y']] as const) {
      for (const [space, value] of [['world', 'WORLD'], ['screen', 'SCREEN']] as const) {
        const saved = showing(raw('stealthy_pointer', { AXIS: field, SPACE: value }))
        expect(bodyOf(saved)).toEqual([
          { kind: 'showValue', name: 'a', value: { kind: 'pointer', axis, space } },
        ])
      }
    }
  })

  test('espaço que esta versão não conhece devolve frase que cita a opção', () => {
    const saved = showing(raw('stealthy_pointer', { AXIS: 'X', SPACE: 'MAP' }))
    expect(() => fromWorkspace(saved, 'Coisa')).toThrow('"ponteiro" tem uma opção que não existe: "MAP"')
  })

  test('roda do mouse vira o valor wheel', () => {
    expect(bodyOf(showing(raw('stealthy_wheel')))).toEqual([
      { kind: 'showValue', name: 'a', value: { kind: 'wheel' } },
    ])
  })

  test('o ponteiro sobre a entidade vira a condição underPointer', () => {
    expect((bodyOf(ifOn(raw('stealthy_under_pointer')))[0] as { condition: unknown }).condition).toEqual({
      kind: 'underPointer',
    })
  })

  test('mostrar e esconder o cursor leem o visível', () => {
    expect(bodyOf(updateWith(raw('stealthy_set_cursor', { VISIBLE: 'SHOW' })))).toEqual([
      { kind: 'setCursor', visible: true },
    ])
    expect(bodyOf(updateWith(raw('stealthy_set_cursor', { VISIBLE: 'HIDE' })))).toEqual([
      { kind: 'setCursor', visible: false },
    ])
  })

  test('o ponteiro num buraco de condição diz que é um número', () => {
    expect(() => fromWorkspace(ifOn(raw('stealthy_pointer', { AXIS: 'X', SPACE: 'WORLD' })), 'Coisa')).toThrow(
      'o bloco "ponteiro" é um número, e este buraco pede uma condição.',
    )
  })
})
