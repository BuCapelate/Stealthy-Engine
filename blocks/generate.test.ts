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
      target: 'Moeda',
      body: [
        { kind: 'changeVariable', name: 'moedas', by: number(1) },
        { kind: 'playSound', name: 'moeda' },
      ],
    },
  ],
})

/** Um script de uma variável e um gancho só, para os testes que olham um detalhe. */
const script = (handlers: BlockScript['handlers'], variables: BlockScript['variables'] = []) => ({
  name: 'Coisa',
  variables,
  handlers,
})

describe('o pega-moedas, em blocos', () => {
  test('o herói sai como alguém o escreveria', () => {
    expect(generate(hero())).toBe(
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

  test('a moeda some ao ser encostada', () => {
    const coin: BlockScript = {
      name: 'Moeda',
      variables: [],
      handlers: [{ kind: 'collide', target: null, body: [{ kind: 'destroy' }] }],
    }

    expect(generate(coin)).toBe(
      [
        `import { Entity } from 'stealthy'`,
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

describe('ganchos repetidos viram um método só', () => {
  test('dois "quando encostar" com filtros diferentes viram um onCollide com um if cada', () => {
    const code = generate({
      name: 'Heroi',
      variables: [{ name: 'vidas', value: 3 }],
      handlers: [
        { kind: 'collide', target: 'Espinho', body: [{ kind: 'changeVariable', name: 'vidas', by: number(-1) }] },
        { kind: 'collide', target: 'Moeda', body: [{ kind: 'playSound', name: 'moeda' }] },
      ],
    })

    expect(code).toBe(
      [
        `import { Entity } from 'stealthy'`,
        ``,
        `import Espinho from './Espinho'`,
        `import Moeda from './Moeda'`,
        ``,
        `export default class Heroi extends Entity {`,
        `  vidas = 3`,
        ``,
        `  onCollide(other: Entity): void {`,
        `    if (other instanceof Espinho) {`,
        `      this.vidas += -1`,
        `    }`,
        ``,
        `    if (other instanceof Moeda) {`,
        `      this.scene.sound.play('moeda')`,
        `    }`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
  })

  test('dois "quando atualizar" viram um update, na ordem em que foram montados', () => {
    const code = generate(
      script(
        [
          { kind: 'update', body: [{ kind: 'setVariable', name: 'a', to: number(1) }] },
          { kind: 'update', body: [{ kind: 'setVariable', name: 'b', to: number(2) }] },
        ],
        [
          { name: 'a', value: 0 },
          { name: 'b', value: 0 },
        ],
      ),
    )

    expect(code.match(/update\(/g)).toHaveLength(1)
    expect(code).toContain('    this.a = 1\n    this.b = 2\n')
  })

  test('cada script importado aparece uma vez, em ordem alfabética', () => {
    const code = generate(
      script([
        { kind: 'collide', target: 'Moeda', body: [{ kind: 'destroy' }] },
        { kind: 'collide', target: 'Espinho', body: [{ kind: 'destroy' }] },
        { kind: 'collide', target: 'Moeda', body: [{ kind: 'destroy' }] },
      ]),
    )

    expect(code).toContain(`import Espinho from './Espinho'\nimport Moeda from './Moeda'\n`)
    expect(code.match(/import Moeda/g)).toHaveLength(1)
    expect(code.match(/onCollide\(/g)).toHaveLength(1)
  })

  test('encostar em alguém do mesmo script não importa o arquivo de si mesmo', () => {
    const code = generate({
      name: 'Inimigo',
      variables: [],
      handlers: [{ kind: 'collide', target: 'Inimigo', body: [{ kind: 'destroy' }] }],
    })

    expect(code).not.toContain(`import Inimigo`)
    expect(code).toContain('if (!(other instanceof Inimigo)) return')
  })

  test('gancho vazio não gera método nem import', () => {
    const code = generate(script([{ kind: 'collide', target: 'Moeda', body: [] }]))

    expect(code).not.toContain('onCollide')
    expect(code).not.toContain('import Moeda')
  })
})

describe('as escolhas que uma pessoa faria', () => {
  test('chamada curta fica numa linha só', () => {
    const code = generate(script([{ kind: 'update', body: [{ kind: 'move', x: number(20), y: number(0) }] }]))
    expect(code).toContain(`    this.move(20 * step, 0)\n`)
  })

  test('velocidade zero é zero, e não "0 * step"', () => {
    const code = generate(script([{ kind: 'update', body: [{ kind: 'move', x: number(0), y: number(30) }] }]))
    expect(code).toContain('this.move(0, 30 * step)')
  })

  test('update que não move não declara o passo, que ficaria sobrando', () => {
    const code = generate(
      script(
        [{ kind: 'update', body: [{ kind: 'setVariable', name: 'ligado', to: number(1) }] }],
        [{ name: 'ligado', value: 0 }],
      ),
    )

    expect(code).toContain('  update(): void {\n')
    expect(code).not.toContain('step')
  })

  test('termina em quebra de linha, sem espaço sobrando no fim de nenhuma', () => {
    const code = generate(hero())

    expect(code.endsWith('}\n')).toBe(true)
    for (const line of code.split('\n')) expect(line).toBe(line.trimEnd())
  })

  test('o movimento do herói quebra em linhas e nenhuma passa de 100 colunas', () => {
    for (const line of generate(hero()).split('\n')) {
      expect(line.length).toBeLessThanOrEqual(100)
    }
  })
})

describe('texto que quebraria a string', () => {
  const soundNamed = (name: string) =>
    generate(script([{ kind: 'update', body: [{ kind: 'playSound', name }] }]))

  test('aspas no nome são escapadas', () => {
    expect(soundNamed("gota d'agua")).toContain(`this.scene.sound.play('gota d\\'agua')`)
  })

  test('quebra de linha colada no nome vira \\n, e o arquivo continua de pé', () => {
    const code = soundNamed('linha1\nlinha2')

    expect(code).toContain(`this.scene.sound.play('linha1\\nlinha2')`)
    // Cada linha do arquivo continua fechando as próprias aspas.
    for (const line of code.split('\n')) expect((line.match(/'/g) ?? []).length % 2).toBe(0)
  })

  test('separador de linha invisível também é escapado', () => {
    const code = soundNamed(`a${String.fromCharCode(0x2028)}b`)
    expect(code).toContain(`'a\\u2028b'`)
  })
})

describe('nome que não vira código', () => {
  const message = (run: () => unknown): string => {
    try {
      run()
    } catch (problem) {
      expect(problem).toBeInstanceOf(BlockError)
      return (problem as Error).message
    }
    throw new Error('esperava um BlockError, e passou')
  }

  test('nome de script com espaço é recusado, dizendo por quê', () => {
    const text = message(() => generate({ name: 'Meu Heroi', variables: [], handlers: [] }))
    expect(text).toContain('"Meu Heroi" não serve como nome de script')
  })

  test('palavra reservada como nome de script é recusada', () => {
    const text = message(() => generate({ name: 'default', variables: [], handlers: [] }))
    expect(text).toContain('palavra reservada')
  })

  test('script não pode se chamar como a classe da engine', () => {
    const text = message(() => generate({ name: 'Entity', variables: [], handlers: [] }))
    expect(text).toContain('classe da engine')
  })

  test('variável com nome que a entidade já usa é recusada, antes de sumir com ela', () => {
    // `x = 0` compila, e roda depois do construtor: a entidade iria para a origem calada.
    const text = message(() => generate({ name: 'Heroi', variables: [{ name: 'x', value: 0 }], handlers: [] }))
    expect(text).toContain('a entidade já usa esse nome')
  })

  test('a mensagem diz em qual script está o problema', () => {
    const text = message(() =>
      generate({ name: 'Heroi', variables: [{ name: 'pontuação', value: 0 }], handlers: [] }),
    )

    expect(text).toMatch(/^Heroi: "pontuação" não serve como nome de variável/)
  })

  test('variável criada duas vezes é recusada', () => {
    const text = message(() =>
      generate({
        name: 'Heroi',
        variables: [
          { name: 'moedas', value: 0 },
          { name: 'moedas', value: 1 },
        ],
        handlers: [],
      }),
    )

    expect(text).toContain('criada duas vezes')
  })

  test('variável usada sem ter sido criada é recusada, com o nome dela', () => {
    const text = message(() =>
      generate(script([{ kind: 'update', body: [{ kind: 'changeVariable', name: 'pontos', by: number(1) }] }])),
    )

    expect(text).toContain('"pontos" é usada, mas não foi criada')
  })

  test('encostar em script de nome inválido é recusado antes de gerar import quebrado', () => {
    const text = message(() =>
      generate(script([{ kind: 'collide', target: 'moeda rara', body: [{ kind: 'destroy' }] }])),
    )

    expect(text).toContain('"moeda rara" não serve como nome de script')
  })

  test('save sem nome lido para guardar numa variável é recusado', () => {
    const text = message(() =>
      generate(
        script(
          [
            {
              kind: 'update',
              body: [{ kind: 'setVariable', name: 'recorde', to: { kind: 'saveGet', key: '  ', fallback: 0 } }],
            },
          ],
          [{ name: 'recorde', value: 0 }],
        ),
      ),
    )

    expect(text).toBe('Coisa: um bloco de save está sem nome.')
  })

  test('save sem nome dentro de uma multiplicação no mover é recusado', () => {
    const text = message(() =>
      generate(
        script([
          {
            kind: 'update',
            body: [
              {
                kind: 'move',
                x: times(axis('left', 'right'), { kind: 'saveGet', key: '', fallback: 80 }),
                y: number(0),
              },
            ],
          },
        ]),
      ),
    )

    expect(text).toBe('Coisa: um bloco de save está sem nome.')
  })

  test('variável lida por um save.set é recusada, se não foi criada', () => {
    const text = message(() =>
      generate(
        script(
          [
            {
              kind: 'update',
              body: [{ kind: 'saveSet', key: 'recorde', value: { kind: 'variable', name: 'vidas' } }],
            },
          ],
          [],
        ),
      ),
    )

    expect(text).toBe('Coisa: a variável "vidas" é usada, mas não foi criada.')
  })

  test('save sem nome lido para variar outra variável é recusado', () => {
    const text = message(() =>
      generate(
        script(
          [
            {
              kind: 'update',
              body: [
                {
                  kind: 'changeVariable',
                  name: 'pontos',
                  by: { kind: 'saveGet', key: '', fallback: 0 },
                },
              ],
            },
          ],
          [{ name: 'pontos', value: 0 }],
        ),
      ),
    )

    expect(text).toBe('Coisa: um bloco de save está sem nome.')
  })

  test('save sem nome dentro do valor guardado por um save.set é recusado', () => {
    const text = message(() =>
      generate(
        script([
          {
            kind: 'update',
            body: [
              {
                kind: 'saveSet',
                key: 'recorde',
                value: { kind: 'saveGet', key: ' ', fallback: 0 },
              },
            ],
          },
        ]),
      ),
    )

    expect(text).toBe('Coisa: um bloco de save está sem nome.')
  })
})
