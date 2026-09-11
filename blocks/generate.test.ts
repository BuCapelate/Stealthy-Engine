import { describe, expect, test } from 'vitest'

import { BlockError, generate } from './generate'

import type { BlockScript, Value } from './model'

/**
 * O teste do gerador compara **texto**. O que se promete aqui não é só que o código
 * roda, é que ele é o código que uma pessoa escreveria. Cada saída esperada abaixo foi
 * escrita à mão, como quem digitaria o arquivo, e o gerador tem que bater com ela.
 */

const number = (value: number): Value => ({ kind: 'number', value })
const axis = (negative: string, positive: string): Value => ({ kind: 'axis', negative, positive })
const times = (left: Value, right: Value): Value => ({ kind: 'multiply', left, right })

/** O herói do pega-moedas, em blocos. */
const hero = (): BlockScript => ({
  name: 'Heroi',
  variables: [{ name: 'moedas', value: 0 }],
  handlers: [
    {
      kind: 'update',
      body: [
        {
          kind: 'move',
          x: times(axis('left', 'right'), number(80)),
          y: times(axis('up', 'down'), number(80)),
        },
      ],
    },
    {
      kind: 'collide',
      with: 'Moeda',
      body: [
        { kind: 'changeVariable', name: 'moedas', by: number(1) },
        { kind: 'playSound', name: 'moeda' },
      ],
    },
  ],
})

describe('o pega-moedas, em blocos', () => {
  test('o herói sai como alguém o escreveria', () => {
    expect(generate(hero())).toBe(
      [
        `import { Entity } from 'stelty'`,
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

  test('a moeda some ao ser encostada', () => {
    const coin: BlockScript = {
      name: 'Moeda',
      variables: [],
      handlers: [{ kind: 'collide', with: null, body: [{ kind: 'destroy' }] }],
    }

    expect(generate(coin)).toBe(
      [
        `import { Entity } from 'stelty'`,
        ``,
        `export default class Moeda extends Entity {`,
        `  onCollide(): void {`,
        `    this.destroy()`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
  })
})

describe('as escolhas que uma pessoa faria', () => {
  test('chamada curta fica numa linha só', () => {
    const script: BlockScript = {
      name: 'Nuvem',
      variables: [],
      handlers: [
        { kind: 'update', body: [{ kind: 'move', x: number(20), y: number(0) }] },
      ],
    }

    expect(generate(script)).toContain(`    this.move(20 * step, 0)\n`)
  })

  test('velocidade zero é zero, e não "0 * step"', () => {
    const script: BlockScript = {
      name: 'Elevador',
      variables: [],
      handlers: [{ kind: 'update', body: [{ kind: 'move', x: number(0), y: number(30) }] }],
    }

    expect(generate(script)).toContain('this.move(0, 30 * step)')
  })

  test('update que não move não declara o passo, que ficaria sobrando', () => {
    const script: BlockScript = {
      name: 'Relogio',
      variables: [{ name: 'ligado', value: 0 }],
      handlers: [
        { kind: 'update', body: [{ kind: 'setVariable', name: 'ligado', to: number(1) }] },
      ],
    }

    const code = generate(script)
    expect(code).toContain('  update(): void {\n')
    expect(code).not.toContain('step')
  })

  test('importa cada script uma vez, em ordem alfabética', () => {
    const script: BlockScript = {
      name: 'Heroi',
      variables: [],
      handlers: [
        { kind: 'collide', with: 'Moeda', body: [{ kind: 'destroy' }] },
        { kind: 'collide', with: 'Espinho', body: [{ kind: 'destroy' }] },
        { kind: 'collide', with: 'Moeda', body: [{ kind: 'destroy' }] },
      ],
    }

    const code = generate(script)
    expect(code).toContain(`import Espinho from './Espinho'\nimport Moeda from './Moeda'\n`)
    expect(code.match(/import Moeda/g)).toHaveLength(1)
  })

  test('som com aspas no nome não quebra o texto do arquivo', () => {
    const script: BlockScript = {
      name: 'Fonte',
      variables: [],
      handlers: [{ kind: 'update', body: [{ kind: 'playSound', name: "gota d'agua" }] }],
    }

    expect(generate(script)).toContain(`this.scene.sound.play('gota d\\'agua')`)
  })

  test('termina em quebra de linha, sem espaço sobrando no fim de nenhuma', () => {
    const code = generate(hero())

    expect(code.endsWith('}\n')).toBe(true)
    for (const line of code.split('\n')) expect(line).toBe(line.trimEnd())
  })

  test('nenhuma linha passa de 100 colunas, como no resto do projeto', () => {
    for (const line of generate(hero()).split('\n')) {
      expect(line.length).toBeLessThanOrEqual(100)
    }
  })
})

describe('nome que não vira código', () => {
  test('nome de script com espaço é recusado, dizendo por quê', () => {
    const script: BlockScript = { name: 'Meu Heroi', variables: [], handlers: [] }

    expect(() => generate(script)).toThrow(BlockError)
    expect(() => generate(script)).toThrow('"Meu Heroi" não serve como nome de script')
  })

  test('variável com acento é recusada', () => {
    const script: BlockScript = {
      name: 'Heroi',
      variables: [{ name: 'pontuação', value: 0 }],
      handlers: [],
    }

    expect(() => generate(script)).toThrow('não serve como nome de variável')
  })

  test('encostar em script de nome inválido é recusado antes de gerar import quebrado', () => {
    const script: BlockScript = {
      name: 'Heroi',
      variables: [],
      handlers: [{ kind: 'collide', with: 'moeda rara', body: [] }],
    }

    expect(() => generate(script)).toThrow('não serve como nome de script')
  })
})
