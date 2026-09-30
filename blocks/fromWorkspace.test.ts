import { beforeAll, describe, expect, test } from 'vitest'
import * as Blockly from 'blockly'

import { BLOCK_DEFINITIONS } from './definitions'
import { fromWorkspace } from './fromWorkspace'
import { generate } from './generate'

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

    expect(fromWorkspace(saved, 'Coisa').handlers[0].body).toEqual([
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
