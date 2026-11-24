import { beforeAll, describe, expect, test } from 'vitest'
import * as Blockly from 'blockly'

import { BLOCK_DEFINITIONS, TOOLBOX } from './definitions'

/**
 * As peças como dado. O que se trava aqui é o que o arquivo salvo guarda: o valor de cada
 * dropdown vira texto no `.blocos.json`, então renomear um quebra todo projeto que o usa.
 */

type Definition = (typeof BLOCK_DEFINITIONS)[number]

beforeAll(() => {
  Blockly.defineBlocksWithJsonArray(BLOCK_DEFINITIONS)
})

function definitionOf(type: string): Definition {
  const found = BLOCK_DEFINITIONS.find((definition) => definition.type === type)
  if (!found) throw new Error(`peça ${type} não definida`)
  return found
}

/** Os valores (não os rótulos) que o dropdown `name` da peça oferece. */
function dropdownValues(type: string, name: string): string[] {
  const args = (definitionOf(type).args0 ?? []) as { name?: string; options?: string[][] }[]
  const field = args.find((arg) => arg.name === name)
  return (field?.options ?? []).map((option) => option[1])
}

/** Todo bloco que a caixa de ferramentas oferece, de qualquer profundidade. */
function toolboxBlocks(node: unknown, found: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) {
    for (const item of node) toolboxBlocks(item, found)
  } else if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>
    if (record.kind === 'block' || record.kind === 'shadow') found.push(record)
    for (const value of Object.values(record)) toolboxBlocks(value, found)
  }
  return found
}

describe('as peças de condição e de conta', () => {
  test('o valor de cada dropdown é contrato do arquivo salvo e não muda', () => {
    expect(dropdownValues('stealthy_arithmetic', 'OP')).toEqual(['ADD', 'MINUS', 'MULTIPLY', 'DIVIDE'])
    expect(dropdownValues('stealthy_compare', 'OP')).toEqual(['EQ', 'NEQ', 'LT', 'LTE', 'GT', 'GTE'])
    expect(dropdownValues('stealthy_logic', 'OP')).toEqual(['AND', 'OR'])
    expect(dropdownValues('stealthy_boolean', 'BOOL')).toEqual(['TRUE', 'FALSE'])
  })

  test('comparação e lógica devolvem condição, e conta devolve número', () => {
    expect(definitionOf('stealthy_compare').output).toBe('Boolean')
    expect(definitionOf('stealthy_logic').output).toBe('Boolean')
    expect(definitionOf('stealthy_not').output).toBe('Boolean')
    expect(definitionOf('stealthy_boolean').output).toBe('Boolean')
    expect(definitionOf('stealthy_arithmetic').output).toBe('Number')
  })

  test('nenhuma peça repete o nome de outra', () => {
    const types = BLOCK_DEFINITIONS.map((definition) => definition.type)
    expect(new Set(types).size).toBe(types.length)
  })

  test('a dica de verdadeiro/falso diz que a escolha é feita na própria peça', () => {
    const tooltip = String(definitionOf('stealthy_boolean').tooltip)
    expect(tooltip).toContain('verdadeiro')
    expect(tooltip).toContain('falso')
    expect(tooltip).not.toContain('respondida')
  })

  test('o Blockly cria cada peça definida, com o texto em português', () => {
    const workspace = new Blockly.Workspace()
    for (const definition of BLOCK_DEFINITIONS) {
      const block = workspace.newBlock(definition.type)
      expect(block.type).toBe(definition.type)
      expect(definition.tooltip).toBeTruthy()
    }
    workspace.dispose()
  })
})

/** Se o Blockly deixaria o bloco de valor entrar nesse buraco do anfitrião. */
function fits(host: Blockly.Block, input: string, value: Blockly.Block): boolean {
  const slot = host.getInput(input)?.connection
  return slot ? slot.getConnectionChecker().canConnect(slot, value.outputConnection!, false) : false
}

describe('o encaixe', () => {
  test('uma comparação encaixa no se, mas não no buraco de número', () => {
    const workspace = new Blockly.Workspace()
    const compare = workspace.newBlock('stealthy_compare')
    const when = workspace.newBlock('stealthy_if')
    const move = workspace.newBlock('stealthy_move')

    expect(fits(when, 'IF', compare)).toBe(true)
    expect(fits(move, 'X', compare)).toBe(false)
    workspace.dispose()
  })

  test('uma conta encaixa no buraco de número, mas não no de condição', () => {
    const workspace = new Blockly.Workspace()
    const sum = workspace.newBlock('stealthy_arithmetic')
    const when = workspace.newBlock('stealthy_if')
    const move = workspace.newBlock('stealthy_move')

    expect(fits(move, 'X', sum)).toBe(true)
    expect(fits(when, 'IF', sum)).toBe(false)
    workspace.dispose()
  })
})

describe('a caixa de ferramentas', () => {
  test('não traz sombra, porque o fromWorkspace só lê o que o usuário encaixou', () => {
    const blocks = toolboxBlocks(TOOLBOX)
    expect(blocks.length).toBeGreaterThan(0)
    expect(blocks.filter((block) => block.kind === 'shadow')).toEqual([])
    expect(JSON.stringify(TOOLBOX)).not.toMatch(/shadow/i)
  })

  test('oferece cada peça nova, e só peças que existem', () => {
    const offered = toolboxBlocks(TOOLBOX).map((block) => block.type as string)
    const defined = new Set(BLOCK_DEFINITIONS.map((definition) => definition.type))

    for (const type of [
      'stealthy_if',
      'stealthy_if_else',
      'stealthy_compare',
      'stealthy_logic',
      'stealthy_not',
      'stealthy_boolean',
      'stealthy_arithmetic',
    ]) {
      expect(offered).toContain(type)
    }
    for (const type of offered) {
      expect(type.startsWith('stealthy_') || type === 'math_number').toBe(true)
      if (type.startsWith('stealthy_')) expect(defined.has(type)).toBe(true)
    }
  })
})

describe('a família do jogo e a tecla', () => {
  test('os estados da tecla são contrato do arquivo salvo e não mudam', () => {
    expect(dropdownValues('stealthy_key', 'STATE')).toEqual(['PRESSED', 'HELD', 'RELEASED'])
  })

  test('a tecla devolve condição', () => {
    expect(definitionOf('stealthy_key').output).toBe('Boolean')
  })

  test('a tecla encaixa no se, mas não no buraco de número', () => {
    const workspace = new Blockly.Workspace()
    const key = workspace.newBlock('stealthy_key')
    const when = workspace.newBlock('stealthy_if')
    const move = workspace.newBlock('stealthy_move')

    expect(fits(when, 'IF', key)).toBe(true)
    expect(fits(move, 'X', key)).toBe(false)
    workspace.dispose()
  })

  test('a caixa oferece a tecla e as três ações do jogo', () => {
    const offered = toolboxBlocks(TOOLBOX).map((block) => block.type as string)

    for (const type of ['stealthy_key', 'stealthy_go_to_scene', 'stealthy_restart_scene', 'stealthy_quit']) {
      expect(offered).toContain(type)
    }
  })
})

describe('a pausa e a tela', () => {
  const categoryOf = (type: string) =>
    TOOLBOX.contents.find((category) =>
      category.contents.some((block) => (block as { type?: string }).type === type),
    )?.name

  test('as quatro peças estão nas categorias certas', () => {
    expect(categoryOf('stealthy_pause')).toBe('Jogo')
    expect(categoryOf('stealthy_resume')).toBe('Jogo')
    expect(categoryOf('stealthy_show_value')).toBe('Tela')
    expect(categoryOf('stealthy_button_click')).toBe('Tela')
  })

  test('o chapéu do botão não tem encaixe acima nem abaixo, e guarda o corpo', () => {
    const hat = definitionOf('stealthy_button_click') as Record<string, unknown>
    expect(hat.previousStatement).toBeUndefined()
    expect(hat.nextStatement).toBeUndefined()
    expect(JSON.stringify(hat.args0)).toContain('"name":"DO"')
  })

  test('mostrar na tela pede um número e encaixa em pilha', () => {
    const workspace = new Blockly.Workspace()
    const show = workspace.newBlock('stealthy_show_value')
    const key = workspace.newBlock('stealthy_key')
    const number = workspace.newBlock('math_number')

    expect(fits(show, 'VALUE', number)).toBe(true)
    expect(fits(show, 'VALUE', key)).toBe(false)
    expect(show.previousConnection).not.toBeNull()
    workspace.dispose()
  })
})

describe('o contato e a física', () => {
  const categoryOf = (type: string) =>
    TOOLBOX.contents.find((category) =>
      category.contents.some((block) => (block as { type?: string }).type === type),
    )?.name

  test('as cinco peças estão nas categorias certas', () => {
    expect(categoryOf('stealthy_touching')).toBe('Lógica')
    expect(categoryOf('stealthy_on_ground')).toBe('Lógica')
    expect(categoryOf('stealthy_physics')).toBe('Física')
    expect(categoryOf('stealthy_jump')).toBe('Física')
    expect(categoryOf('stealthy_set_velocity')).toBe('Física')
  })

  test('os valores dos dropdowns são contrato do arquivo salvo e não mudam', () => {
    expect(dropdownValues('stealthy_touching', 'SIDE')).toEqual(['TOP', 'BOTTOM', 'LEFT', 'RIGHT', 'ANY'])
    expect(dropdownValues('stealthy_set_velocity', 'AXIS')).toEqual(['X', 'Y'])
  })

  test('o chapéu da física não tem encaixe acima nem abaixo e não guarda corpo', () => {
    const hat = definitionOf('stealthy_physics') as Record<string, unknown>
    expect(hat.previousStatement).toBeUndefined()
    expect(hat.nextStatement).toBeUndefined()
    expect(JSON.stringify(hat.args0)).not.toContain('input_statement')
    expect(JSON.stringify(hat.args0)).toContain('"name":"MAX_FALL"')
  })

  test('as condições encaixam no se, e pular pede um número', () => {
    const workspace = new Blockly.Workspace()
    const touching = workspace.newBlock('stealthy_touching')
    const ground = workspace.newBlock('stealthy_on_ground')
    const when = workspace.newBlock('stealthy_if')
    const jump = workspace.newBlock('stealthy_jump')

    expect(fits(when, 'IF', touching)).toBe(true)
    expect(fits(when, 'IF', ground)).toBe(true)
    expect(fits(jump, 'SPEED', touching)).toBe(false)
    expect(jump.previousConnection).not.toBeNull()
    workspace.dispose()
  })
})

describe('o mouse', () => {
  const categoryOf = (type: string) =>
    TOOLBOX.contents.find((category) =>
      category.contents.some((block) => (block as { type?: string }).type === type),
    )?.name

  test('as quatro peças estão na categoria Mouse', () => {
    for (const type of ['stealthy_pointer', 'stealthy_wheel', 'stealthy_under_pointer', 'stealthy_set_cursor']) {
      expect(categoryOf(type)).toBe('Mouse')
    }
  })

  test('os valores dos dropdowns são contrato do arquivo salvo e não mudam', () => {
    expect(dropdownValues('stealthy_pointer', 'AXIS')).toEqual(['X', 'Y'])
    expect(dropdownValues('stealthy_pointer', 'SPACE')).toEqual(['WORLD', 'SCREEN'])
    expect(dropdownValues('stealthy_set_cursor', 'VISIBLE')).toEqual(['SHOW', 'HIDE'])
  })

  test('ponteiro e roda dão número, sobre a entidade dá condição, e o cursor é um comando', () => {
    expect(definitionOf('stealthy_pointer')).toMatchObject({ output: 'Number' })
    expect(definitionOf('stealthy_wheel')).toMatchObject({ output: 'Number' })
    expect(definitionOf('stealthy_under_pointer')).toMatchObject({ output: 'Boolean' })
    const cursor = definitionOf('stealthy_set_cursor') as Record<string, unknown>
    expect(cursor.previousStatement).toBeNull()
    expect(cursor.nextStatement).toBeNull()
  })

  test('as peças encaixam onde o tipo manda', () => {
    const workspace = new Blockly.Workspace()
    const pointer = workspace.newBlock('stealthy_pointer')
    const under = workspace.newBlock('stealthy_under_pointer')
    const when = workspace.newBlock('stealthy_if')
    const jump = workspace.newBlock('stealthy_jump')

    expect(fits(when, 'IF', under)).toBe(true)
    expect(fits(when, 'IF', pointer)).toBe(false)
    expect(fits(jump, 'SPEED', pointer)).toBe(true)
    expect(fits(jump, 'SPEED', under)).toBe(false)
    workspace.dispose()
  })
})
