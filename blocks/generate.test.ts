import ts from 'typescript'
import { describe, expect, test } from 'vitest'

import { BlockError, conditionToCode, generate, valueToCode } from './generate'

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
} from './model'

/**
 * O teste do gerador compara **texto**. O que se promete aqui não é só que o código
 * roda, é que ele é o código que uma pessoa escreveria. Cada saída esperada abaixo foi
 * escrita à mão, como quem digitaria o arquivo, e o gerador tem que bater com ela.
 */

const number = (value: number): Value => ({ kind: 'number', value })
const axis = (negative: string, positive: string): Value => ({ kind: 'axis', negative, positive })
const times = (left: Value, right: Value): Value => ({ kind: 'multiply', left, right })
const variable = (name: string): Value => ({ kind: 'variable', name })

const math = (operator: ArithmeticOperator, left: Value, right: Value): Value => ({
  kind: 'arithmetic',
  operator,
  left,
  right,
})

const compare = (operator: ComparisonOperator, left: Value, right: Value): Condition => ({
  kind: 'compare',
  operator,
  left,
  right,
})

const logic = (operator: LogicOperator, left: Condition, right: Condition): Condition => ({
  kind: 'logic',
  operator,
  left,
  right,
})

const not = (operand: Condition): Condition => ({ kind: 'not', operand })
const literal = (value: boolean): Condition => ({ kind: 'boolean', value })

const branch = (
  condition: Condition,
  body: Statement[],
  otherwise: Statement[] = [],
): Statement => ({ kind: 'if', condition, body, otherwise })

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

  test('update que só move parado não declara o passo, que ficaria pendurado na assinatura', () => {
    const code = generate(script([{ kind: 'update', body: [{ kind: 'move', x: number(0), y: number(0) }] }]))

    expect(code).toContain(['  update(): void {', '    this.move(0, 0)', '  }'].join('\n'))
    expect(code).not.toContain('step')
    expect(problemsIn(code), code).toEqual([])
  })

  test('um eixo parado e o outro vivo continua declarando o passo, que o corpo usa', () => {
    // O cuidado do outro lado: tirar o `step` daqui geraria um nome que não existe, e o
    // compilador de módulo não acusa erro de nome.
    const code = generate(script([{ kind: 'update', body: [{ kind: 'move', x: number(0), y: number(30) }] }]))

    expect(code).toContain('  update(step: number): void {\n')
    expect(problemsIn(code), code).toEqual([])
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

  test('mover dentro do quando encostar é recusado, porque o passo de tempo não existe ali', () => {
    const walk: Statement = { kind: 'move', x: number(80), y: number(0) }
    const text = message(() => generate(script([{ kind: 'collide', target: null, body: [walk] }])))

    expect(text).toContain('mover')
    expect(text).toContain('quando atualizar')
  })

  test('mover escondido num se dentro do quando encostar também é recusado', () => {
    const walk: Statement = { kind: 'move', x: number(0), y: number(80) }
    const inner = branch(compare('>', number(1), number(0)), [], [walk])
    const outer = branch(compare('>', number(1), number(0)), [inner])
    const text = message(() => generate(script([{ kind: 'collide', target: 'Moeda', body: [outer] }])))

    expect(text).toContain('quando atualizar')
  })

  test('mover parado no quando encostar não escreve step, e não é recusado', () => {
    const still: Statement = { kind: 'move', x: number(0), y: number(0) }
    const code = generate(script([{ kind: 'collide', target: null, body: [still] }]))

    expect(code).toContain('this.move(0, 0)')
    expect(code).not.toContain('step')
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

/**
 * O que o compilador de verdade acha da saída. Texto esperado prova que o código é
 * legível; só o compilador prova que ele é código — e parêntese é justamente o tipo
 * de detalhe que passa escondido num texto esperado escrito errado.
 */
function problemsIn(source: string): string[] {
  const output = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    reportDiagnostics: true,
  })

  return (output.diagnostics ?? []).map((problem) =>
    ts.flattenDiagnosticMessageText(problem.messageText, ' '),
  )
}

/** Uma classe de mentira em volta da condição, só para o compilador ter o que ler. */
const classAround = (condition: string): string =>
  [
    `export default class Teste {`,
    `  vida = 0`,
    `  tempo = 0`,
    `  fase = 0`,
    ``,
    `  pronto(): boolean {`,
    `    if (${condition}) return true`,
    `    return false`,
    `  }`,
    `}`,
    ``,
  ].join('\n')

/** Um script que só move no eixo x, para olhar a linha que a conta gera. */
const moving = (x: Value, variables: BlockScript['variables'] = []) =>
  generate(script([{ kind: 'update', body: [{ kind: 'move', x, y: number(0) }] }], variables))

const aliveCondition = compare('>', variable('vida'), number(0))
const timeCondition = compare('>', variable('tempo'), number(0))
const stageCondition = compare('===', variable('fase'), number(1))

describe('conta, com parêntese só onde muda o sentido', () => {
  test('a divisão no passo por segundo sai sem parêntese', () => {
    const code = moving(math('/', variable('vida'), number(2)), [{ name: 'vida', value: 100 }])

    expect(code).toContain('this.move(this.vida / 2 * step, 0)')
    expect(code).not.toContain('(this.vida / 2)')
  })

  test('a soma no passo por segundo ganha o parêntese, ou viraria outra conta', () => {
    const code = moving(math('+', variable('vida'), number(10)), [{ name: 'vida', value: 100 }])

    expect(code).toContain('this.move((this.vida + 10) * step, 0)')
  })

  test('soma dentro de multiplicação ganha parêntese', () => {
    expect(valueToCode(math('*', math('+', variable('a'), number(1)), number(80)))).toBe(
      '(this.a + 1) * 80',
    )
  })

  test('multiplicação dentro de soma vai sem parêntese', () => {
    expect(valueToCode(math('+', variable('a'), math('*', variable('b'), number(2))))).toBe(
      'this.a + this.b * 2',
    )
  })

  test('divisão à direita da divisão guarda o parêntese', () => {
    expect(valueToCode(math('/', variable('a'), math('/', variable('b'), number(2))))).toBe(
      'this.a / (this.b / 2)',
    )
  })

  test('subtração à direita da subtração guarda o parêntese', () => {
    expect(valueToCode(math('-', variable('a'), math('-', variable('b'), number(2))))).toBe(
      'this.a - (this.b - 2)',
    )
  })

  test('o mesmo encaixe à esquerda vai sem parêntese', () => {
    expect(valueToCode(math('-', math('-', variable('a'), variable('b')), number(2)))).toBe(
      'this.a - this.b - 2',
    )
  })

  test('soma à direita da soma guarda o parêntese do encaixe que a pessoa montou', () => {
    expect(valueToCode(math('+', variable('a'), math('+', variable('b'), number(1))))).toBe(
      'this.a + (this.b + 1)',
    )
  })

  test('a peça antiga de multiplicar continua saindo igual', () => {
    expect(valueToCode(times(axis('left', 'right'), number(80)))).toBe(
      `this.input.axis('left', 'right') * 80`,
    )
    expect(valueToCode(times(math('+', variable('a'), number(1)), number(80)))).toBe(
      '(this.a + 1) * 80',
    )
  })

  test('valor que já é chamada não ganha parêntese', () => {
    const fromSave: Value = { kind: 'saveGet', key: 'recorde', fallback: 0 }

    expect(valueToCode(math('/', fromSave, number(2)))).toBe(
      `this.scene.save.get('recorde', 0) / 2`,
    )
  })

  test('o arquivo com conta passa pelo compilador de verdade', () => {
    const code = generate(
      script(
        [
          {
            kind: 'update',
            body: [
              { kind: 'move', x: math('/', variable('vida'), number(2)), y: number(0) },
              {
                kind: 'setVariable',
                name: 'vida',
                to: math('-', variable('vida'), math('*', number(2), number(3))),
              },
              { kind: 'saveSet', key: 'recorde', value: math('+', variable('vida'), number(1)) },
            ],
          },
        ],
        [{ name: 'vida', value: 100 }],
      ),
    )

    expect(problemsIn(code)).toEqual([])
    expect(code).toContain('this.vida = this.vida - 2 * 3')
    expect(code).toContain(`this.scene.save.set('recorde', this.vida + 1)`)
  })
})

describe('condição, com parêntese só onde muda o sentido', () => {
  test('a comparação não parentiza as contas dos lados', () => {
    expect(conditionToCode(compare('<', math('-', variable('vida'), number(1)), number(0)))).toBe(
      'this.vida - 1 < 0',
    )
  })

  test('cada operador de comparação sai como o símbolo que o modelo guarda', () => {
    const operators: ComparisonOperator[] = ['===', '!==', '<', '<=', '>', '>=']

    for (const operator of operators) {
      expect(conditionToCode(compare(operator, variable('vida'), number(0)))).toBe(
        `this.vida ${operator} 0`,
      )
    }
  })

  test('"ou" dentro de "e" ganha parêntese dos dois lados', () => {
    expect(
      conditionToCode(logic('&&', logic('||', aliveCondition, timeCondition), stageCondition)),
    ).toBe('(this.vida > 0 || this.tempo > 0) && this.fase === 1')

    expect(
      conditionToCode(logic('&&', aliveCondition, logic('||', timeCondition, stageCondition))),
    ).toBe('this.vida > 0 && (this.tempo > 0 || this.fase === 1)')
  })

  test('"e" dentro de "ou" vai sem parêntese, porque "e" já se cola mais forte', () => {
    expect(
      conditionToCode(logic('||', logic('&&', aliveCondition, timeCondition), stageCondition)),
    ).toBe('this.vida > 0 && this.tempo > 0 || this.fase === 1')

    expect(
      conditionToCode(logic('||', aliveCondition, logic('&&', timeCondition, stageCondition))),
    ).toBe('this.vida > 0 || this.tempo > 0 && this.fase === 1')
  })

  test('o mesmo operador à direita guarda o parêntese', () => {
    expect(
      conditionToCode(logic('&&', aliveCondition, logic('&&', timeCondition, stageCondition))),
    ).toBe('this.vida > 0 && (this.tempo > 0 && this.fase === 1)')
  })

  test('"não" sobre "e" e sobre "ou" ganha parêntese', () => {
    expect(conditionToCode(not(logic('&&', aliveCondition, timeCondition)))).toBe(
      '!(this.vida > 0 && this.tempo > 0)',
    )
    expect(conditionToCode(not(logic('||', aliveCondition, timeCondition)))).toBe(
      '!(this.vida > 0 || this.tempo > 0)',
    )
  })

  test('"não" sobre comparação ganha parêntese', () => {
    expect(conditionToCode(not(compare('===', variable('vida'), number(0))))).toBe(
      '!(this.vida === 0)',
    )
  })

  test('"não" sobre booleano e sobre outro "não" vão sem parêntese', () => {
    expect(conditionToCode(not(literal(true)))).toBe('!true')
    expect(conditionToCode(not(not(literal(false))))).toBe('!!false')
  })

  test('o booleano literal sai como true e false', () => {
    expect(conditionToCode(literal(true))).toBe('true')
    expect(conditionToCode(literal(false))).toBe('false')
  })

  test('toda condição passa pelo compilador de verdade', () => {
    const conditions: Condition[] = [
      literal(true),
      aliveCondition,
      compare(
        '<=',
        math('/', variable('vida'), number(2)),
        math('+', variable('tempo'), number(1)),
      ),
      logic('&&', logic('||', aliveCondition, timeCondition), stageCondition),
      logic('||', logic('&&', aliveCondition, timeCondition), stageCondition),
      logic('&&', aliveCondition, logic('&&', timeCondition, stageCondition)),
      not(logic('||', aliveCondition, not(timeCondition))),
      not(not(aliveCondition)),
    ]

    for (const condition of conditions) {
      const code = conditionToCode(condition)
      expect(problemsIn(classAround(code)), code).toEqual([])
    }
  })
})

describe('o se, com recuo, else if e poda', () => {
  const counters: BlockScript['variables'] = [
    { name: 'vida', value: 100 },
    { name: 'tempo', value: 0 },
    { name: 'moedas', value: 0 },
    { name: 'fase', value: 1 },
  ]

  const updating = (body: Statement[], variables = counters) =>
    generate(script([{ kind: 'update', body }], variables))

  const gainCoin: Statement = { kind: 'changeVariable', name: 'moedas', by: number(1) }
  const walk: Statement = { kind: 'move', x: number(80), y: number(0) }

  test('o se dentro do update sai recuado como alguém o escreveria', () => {
    expect(updating([branch(aliveCondition, [walk])])).toContain(
      [
        `  update(step: number): void {`,
        `    if (this.vida > 0) {`,
        `      this.move(80 * step, 0)`,
        `    }`,
        `  }`,
      ].join('\n'),
    )
  })

  test('o passo entra na assinatura mesmo com o move escondido dentro do se', () => {
    // Com `writesStep` olhando só o nível de cima, a assinatura sairia `update(): void`
    // e o corpo usaria um `step` que não existe.
    expect(updating([branch(aliveCondition, [walk])])).toContain('update(step: number): void {')
    expect(updating([branch(aliveCondition, [], [walk])])).toContain('update(step: number): void {')
    expect(updating([branch(aliveCondition, [branch(timeCondition, [walk])])])).toContain(
      'update(step: number): void {',
    )
  })

  test('quem multiplica pelo passo declara o passo, e quem não multiplica não declara', () => {
    // O mover parado entra nesta lista de propósito: ele gera `this.move(0, 0)`, sem
    // `step` nenhum, e a assinatura tem que acompanhar.
    const still: Statement = { kind: 'move', x: number(0), y: number(0) }

    const bodies: Statement[][] = [
      [walk],
      [branch(aliveCondition, [walk])],
      [branch(aliveCondition, [], [walk])],
      [branch(aliveCondition, [branch(timeCondition, [walk])], [gainCoin])],
      [branch(aliveCondition, [gainCoin])],
      [gainCoin],
      [still],
      [still, gainCoin],
      [branch(aliveCondition, [still])],
      [branch(aliveCondition, [], [still])],
      [branch(aliveCondition, [still], [walk])],
    ]

    for (const body of bodies) {
      const code = updating(body)
      expect(code.includes('* step'), code).toBe(code.includes('update(step: number)'))
    }
  })

  test('três níveis de se ganham dois espaços por nível', () => {
    const code = updating([
      branch(aliveCondition, [branch(timeCondition, [branch(stageCondition, [gainCoin])])]),
    ])

    expect(code).toContain(
      [
        `    if (this.vida > 0) {`,
        `      if (this.tempo > 0) {`,
        `        if (this.fase === 1) {`,
        `          this.moedas += 1`,
        `        }`,
        `      }`,
        `    }`,
      ].join('\n'),
    )
  })

  test('senão com um se sozinho vira else if, e não else com outro bloco dentro', () => {
    const code = updating([
      branch(
        aliveCondition,
        [gainCoin],
        [branch(timeCondition, [{ kind: 'changeVariable', name: 'moedas', by: number(2) }])],
      ),
    ])

    expect(code).toContain(
      [
        `    if (this.vida > 0) {`,
        `      this.moedas += 1`,
        `    } else if (this.tempo > 0) {`,
        `      this.moedas += 2`,
        `    }`,
      ].join('\n'),
    )
    expect(code).not.toContain('} else {')
  })

  test('o else if encadeia quantas vezes a pessoa montar, com o último senão no fim', () => {
    const code = updating([
      branch(
        aliveCondition,
        [gainCoin],
        [
          branch(
            timeCondition,
            [gainCoin],
            [branch(stageCondition, [gainCoin], [{ kind: 'destroy' }])],
          ),
        ],
      ),
    ])

    expect(code).toContain(`    } else if (this.tempo > 0) {`)
    expect(code).toContain(`    } else if (this.fase === 1) {`)
    expect(code).toContain([`    } else {`, `      this.destroy()`, `    }`].join('\n'))
  })

  test('senão com duas ações continua sendo um else', () => {
    const code = updating([branch(aliveCondition, [gainCoin], [gainCoin, { kind: 'destroy' }])])

    expect(code).toContain(
      [`    } else {`, `      this.moedas += 1`, `      this.destroy()`, `    }`].join('\n'),
    )
    expect(code).not.toContain('else if')
  })

  test('senão vazio não gera else nenhum', () => {
    const code = updating([branch(aliveCondition, [gainCoin])])

    expect(code).toContain(
      [`    if (this.vida > 0) {`, `      this.moedas += 1`, `    }`].join('\n'),
    )
    expect(code).not.toContain('else')
  })

  test('se sem nada nos dois ramos desaparece, e o resto do gancho fica', () => {
    const code = updating([branch(aliveCondition, [], []), gainCoin])

    expect(code).not.toContain('if (')
    expect(code).toContain('    this.moedas += 1')
  })

  test('se com nada dentro, por mais aninhado que esteja, também desaparece', () => {
    const code = updating([branch(aliveCondition, [branch(timeCondition, [], [])], []), gainCoin])

    expect(code).not.toContain('if (')
    expect(code).toContain('    this.moedas += 1')
  })

  test('só com o senão, a condição vira o contrário dela, em vez de um corpo vazio', () => {
    const code = updating([branch(aliveCondition, [], [{ kind: 'destroy' }])])

    expect(code).toContain(
      [`    if (!(this.vida > 0)) {`, `      this.destroy()`, `    }`].join('\n'),
    )
    expect(code).not.toContain('else')
    expect(code).not.toContain('{\n    }')
  })

  test('o contrário de um "não" é a condição de dentro, sem o !! que ninguém escreveria', () => {
    const code = updating([branch(not(aliveCondition), [], [{ kind: 'destroy' }])])

    expect(code).toContain('    if (this.vida > 0) {')
    expect(code).not.toContain('!')
  })

  test('um se vazio no gancho tira o gancho inteiro, e o import com ele', () => {
    const code = generate(
      script(
        [
          { kind: 'collide', target: 'Moeda', body: [branch(aliveCondition, [], [])] },
          { kind: 'update', body: [gainCoin] },
        ],
        counters,
      ),
    )

    expect(code).not.toContain('onCollide')
    expect(code).not.toContain('Moeda')
    expect(code).toContain('  update(): void {')
  })

  test('o se dentro do quando encostar sai recuado a partir do método', () => {
    const code = generate(
      script(
        [
          {
            kind: 'collide',
            target: 'Moeda',
            body: [branch(aliveCondition, [gainCoin], [{ kind: 'destroy' }])],
          },
        ],
        counters,
      ),
    )

    expect(code).toContain(
      [
        `  onCollide(other: Entity): void {`,
        `    if (!(other instanceof Moeda)) return`,
        ``,
        `    if (this.vida > 0) {`,
        `      this.moedas += 1`,
        `    } else {`,
        `      this.destroy()`,
        `    }`,
        `  }`,
      ].join('\n'),
    )
  })

  test('o move dentro do se quebra em linhas, porque a coluna de dentro é outra', () => {
    // A chamada tem 95 colunas: cabe recuada em 4, e não cabe em 6. É o que prova que
    // o corpo do `se` é gerado na coluna nova, e não na do próprio `se`.
    const far: Statement = {
      kind: 'move',
      x: times(axis('esquerda', 'direita'), number(80)),
      y: variable('velocidadeNaVertical'),
    }
    const speed: BlockScript['variables'] = [
      ...counters,
      { name: 'velocidadeNaVertical', value: 80 },
    ]

    const flat = updating([far], speed)
    expect(flat).toContain(
      `    this.move(this.input.axis('esquerda', 'direita') * 80 * step, this.velocidadeNaVertical * step)`,
    )

    const nested = updating([branch(aliveCondition, [far])], speed)
    expect(nested).toContain(
      [
        `      this.move(`,
        `        this.input.axis('esquerda', 'direita') * 80 * step,`,
        `        this.velocidadeNaVertical * step,`,
        `      )`,
      ].join('\n'),
    )
    for (const line of nested.split('\n')) expect(line.length).toBeLessThanOrEqual(100)
  })

  test('o arquivo com se, else if e senão passa pelo compilador de verdade', () => {
    const code = generate(
      script(
        [
          {
            kind: 'update',
            body: [
              branch(
                logic('&&', aliveCondition, not(timeCondition)),
                [
                  { kind: 'move', x: math('/', variable('vida'), number(2)), y: number(0) },
                  branch(compare('>=', variable('moedas'), number(10)), [{ kind: 'destroy' }]),
                ],
                [
                  branch(
                    stageCondition,
                    [
                      {
                        kind: 'saveSet',
                        key: 'recorde',
                        value: math('+', variable('moedas'), number(1)),
                      },
                    ],
                    [branch(literal(true), [], [gainCoin])],
                  ),
                ],
              ),
            ],
          },
        ],
        counters,
      ),
    )

    expect(problemsIn(code), code).toEqual([])
    expect(code).toContain('if (this.vida > 0 && !(this.tempo > 0)) {')
    expect(code).toContain('} else if (this.fase === 1) {')
  })

  /** Uma cadeia de `senão se` com `levels` níveis, do jeito que um arquivo de fora traz. */
  const chainOf = (levels: number, deepest: Statement): Statement => {
    let current = deepest
    for (let level = 1; level < levels; level += 1) {
      current = branch(aliveCondition, [gainCoin], [current])
    }
    return current
  }

  test('a cadeia longa de senão se sai inteira, com um else if por nível', () => {
    const code = updating([chainOf(32, branch(stageCondition, [gainCoin]))])

    expect(code.split('} else if (').length - 1).toBe(31)
    expect(code).toContain('} else if (this.fase === 1) {')
    expect(problemsIn(code), code).toEqual([])
  })

  test('cada se da cadeia é gerado uma vez só, e não duas', () => {
    // Gerar o senão para saber se está vazio e gerá-lo outra vez para encadear o
    // `else if` dobra o trabalho a cada nível: 32 níveis, que é o que o limite de
    // aninhamento deixa passar, viram cerca de 2^31 chamadas, e o editor trava ao
    // abrir um arquivo que veio de outra pessoa. Contar leituras, em vez de medir
    // tempo, falha depressa e não depende da máquina — e o limite dentro do getter
    // faz o caso ruim estourar em milissegundos, em vez de pendurar o teste.
    let reads = 0
    const LIMIT = 40

    const counted: Statement = {
      kind: 'if',
      get condition(): Condition {
        reads += 1
        if (reads > LIMIT) throw new Error(`a condição mais funda foi lida ${reads} vezes`)
        return stageCondition
      },
      body: [gainCoin],
      otherwise: [],
    }

    const code = updating([chainOf(32, counted)])

    expect(code).toContain('} else if (this.fase === 1) {')
    expect(reads).toBeLessThan(LIMIT)
  })

  test('o se de corpo vazio também é gerado uma vez só', () => {
    // O ramo que vira a condição ao contrário tinha o mesmo defeito: o senão era
    // gerado para medir e gerado de novo para virar corpo. Empilhados, dobram igual.
    let reads = 0
    const LIMIT = 40

    const counted: Statement = {
      kind: 'if',
      get condition(): Condition {
        reads += 1
        if (reads > LIMIT) throw new Error(`a condição mais funda foi lida ${reads} vezes`)
        return stageCondition
      },
      body: [gainCoin],
      otherwise: [],
    }

    let chain: Statement = counted
    for (let level = 1; level < 32; level += 1) chain = branch(aliveCondition, [], [chain])

    const code = updating([chain])

    expect(code).toContain('if (!(this.vida > 0)) {')
    expect(code).toContain('if (this.fase === 1) {')
    expect(reads).toBeLessThan(LIMIT)
  })
})

describe('as varreduras descem em todos os ramos', () => {
  const lives: BlockScript['variables'] = [{ name: 'vida', value: 100 }]
  const saveGet = (key: string): Value => ({ kind: 'saveGet', key, fallback: 0 })
  const saveSet = (key: string, value: Value = number(1)): Statement => ({
    kind: 'saveSet',
    key,
    value,
  })
  const setTo = (name: string, to: Value): Statement => ({ kind: 'setVariable', name, to })
  const updating = (body: Statement[], variables = lives) =>
    generate(script([{ kind: 'update', body }], variables))

  const messageOf = (run: () => unknown): string => {
    try {
      run()
    } catch (problem) {
      expect(problem).toBeInstanceOf(BlockError)
      return (problem as Error).message
    }
    throw new Error('esperava um BlockError, e passou')
  }

  const open = compare('>', number(1), number(0))

  describe('variável usada mas não criada', () => {
    test('dentro do corpo do se', () => {
      const text = messageOf(() => updating([branch(open, [setTo('vida', variable('fantasma'))])]))
      expect(text).toContain('"fantasma"')
    })

    test('dentro do senão', () => {
      const text = messageOf(() => updating([branch(open, [], [setTo('fantasma', number(1))])]))
      expect(text).toContain('"fantasma"')
    })

    test('dentro de um se dentro de outro se', () => {
      const text = messageOf(() =>
        updating([branch(open, [branch(open, [], [setTo('fantasma', number(1))])])]),
      )
      expect(text).toContain('"fantasma"')
    })

    test('na condição do se', () => {
      const text = messageOf(() =>
        updating([branch(compare('>', variable('fantasma'), number(0)), [])]),
      )
      expect(text).toContain('"fantasma"')
    })

    test('na condição, atrás de não e de e/ou', () => {
      const deep = not(logic('||', literal(true), logic('&&', open, compare('<', number(0), variable('fantasma')))))
      const text = messageOf(() => updating([branch(deep, [])]))
      expect(text).toContain('"fantasma"')
    })

    test('dentro de uma conta, que antes não era varrida', () => {
      const text = messageOf(() =>
        updating([setTo('vida', math('+', number(1), math('/', variable('fantasma'), number(2))))]),
      )
      expect(text).toContain('"fantasma"')
    })

    test('variável criada, usada em todos esses lugares, não dá erro', () => {
      const code = updating([
        branch(
          not(compare('>', math('+', variable('vida'), number(1)), number(0))),
          [setTo('vida', math('-', variable('vida'), number(1)))],
          [branch(open, [setTo('vida', variable('vida'))])],
        ),
      ])
      expect(code).toContain('this.vida')
    })
  })

  describe('chave de save vazia', () => {
    const reason = 'sem nome'

    test('dentro do corpo do se', () => {
      expect(messageOf(() => updating([branch(open, [saveSet('  ')])]))).toContain(reason)
    })

    test('dentro do senão', () => {
      expect(messageOf(() => updating([branch(open, [], [saveSet('')])]))).toContain(reason)
    })

    test('dentro de um se dentro de outro se', () => {
      expect(messageOf(() => updating([branch(open, [branch(open, [saveSet('')])])]))).toContain(
        reason,
      )
    })

    test('lida na condição do se', () => {
      const condition = compare('>', saveGet(''), number(0))
      expect(messageOf(() => updating([branch(condition, [])]))).toContain(reason)
    })

    test('lida na condição, atrás de não e de e/ou', () => {
      const deep = not(logic('&&', open, compare('>', number(0), saveGet(''))))
      expect(messageOf(() => updating([branch(deep, [])]))).toContain(reason)
    })

    test('lida dentro de uma conta', () => {
      const value = math('+', number(1), math('*', saveGet(' '), number(2)))
      expect(messageOf(() => updating([saveSet('recorde', value)]))).toContain(reason)
    })

    test('chave com nome, nos mesmos lugares, não dá erro', () => {
      const code = updating([
        branch(compare('>', saveGet('recorde'), number(0)), [saveSet('recorde')], [saveSet('outro')]),
      ])
      expect(code).toContain('recorde')
    })
  })
})

/**
 * Dividir por zero não estourava: dava `Infinity`, a entidade saía da tela e nada
 * reclamava, nem no console nem na peça. A recusa chega na montagem, enquanto a peça
 * errada ainda está na frente de quem a montou.
 */
describe('dividir por zero é recusado antes de a entidade sumir', () => {
  const lives: BlockScript['variables'] = [{ name: 'vida', value: 100 }]
  const setTo = (name: string, to: Value): Statement => ({ kind: 'setVariable', name, to })
  const updating = (body: Statement[], variables = lives) =>
    generate(script([{ kind: 'update', body }], variables))

  const messageOf = (run: () => unknown): string => {
    try {
      run()
    } catch (problem) {
      expect(problem).toBeInstanceOf(BlockError)
      return (problem as Error).message
    }
    throw new Error('esperava um BlockError, e passou')
  }

  const byZero = math('/', variable('vida'), number(0))
  const open = compare('>', number(1), number(0))
  const reason = 'dividindo por 0'

  test('a frase diz o script, a peça e o que fazer', () => {
    expect(messageOf(() => updating([setTo('vida', byZero)]))).toBe(
      'Coisa: uma peça "conta" está dividindo por 0; troque o divisor por um número diferente de zero.',
    )
  })

  const places: Array<[string, Statement[]]> = [
    ['guardando numa variável', [setTo('vida', byZero)]],
    ['somando numa variável', [{ kind: 'changeVariable', name: 'vida', by: byZero }]],
    ['no x do mover', [{ kind: 'move', x: byZero, y: number(0) }]],
    ['no y do mover', [{ kind: 'move', x: number(0), y: byZero }]],
    [
      'dentro da multiplicação do mover',
      [{ kind: 'move', x: times(axis('left', 'right'), byZero), y: number(0) }],
    ],
    ['dentro de outra conta', [setTo('vida', math('+', number(1), byZero))]],
    ['no valor guardado no save', [{ kind: 'saveSet', key: 'recorde', value: byZero }]],
    ['na condição do se', [branch(compare('>', byZero, number(0)), [])]],
    ['no outro lado da comparação', [branch(compare('>', number(0), byZero), [])]],
    [
      'na condição, atrás de não e de e/ou',
      [branch(not(logic('||', literal(true), compare('<', number(0), byZero))), [])],
    ],
    ['dentro do corpo do se', [branch(open, [setTo('vida', byZero)])]],
    ['dentro do senão', [branch(open, [], [setTo('vida', byZero)])]],
    ['dentro de um se dentro de outro se', [branch(open, [branch(open, [], [setTo('vida', byZero)])])]],
  ]

  test.each(places)('recusa a divisão por zero %s', (_place, body) => {
    expect(messageOf(() => updating(body))).toContain(reason)
  })

  test('também recusa dentro do quando encostar', () => {
    const body = [setTo('vida', byZero)]
    const code = () => generate(script([{ kind: 'collide', target: null, body }], lives))

    expect(messageOf(code)).toContain(reason)
  })

  /**
   * O limite da varredura, dito como teste: só o zero escrito na peça dá para reconhecer
   * antes de rodar. Bloquear divisor que vem de variável, do teclado ou do save travaria
   * jogo que funciona, e a divisão por zero em tempo de execução continua sem aviso.
   */
  test('divisor que só se conhece rodando passa, e sai no código', () => {
    const runtime: Value[] = [
      variable('vida'),
      axis('left', 'right'),
      { kind: 'saveGet', key: 'recorde', fallback: 0 },
      math('-', variable('vida'), number(100)),
    ]

    for (const divisor of runtime) {
      const code = updating([setTo('vida', math('/', number(10), divisor))])
      expect(code, code).toContain('10 / ')
      expect(problemsIn(code), code).toEqual([])
    }
  })

  test('zero que não é divisor continua valendo', () => {
    expect(updating([setTo('vida', math('+', variable('vida'), number(0)))])).toContain(
      'this.vida + 0',
    )
    expect(updating([setTo('vida', math('*', variable('vida'), number(0)))])).toContain(
      'this.vida * 0',
    )
    // `0 / this.vida` é zero, e não Infinity: o numerador nunca foi o problema.
    expect(updating([setTo('vida', math('/', number(0), variable('vida')))])).toContain(
      '0 / this.vida',
    )
  })
})

describe('a família do jogo e a condição de tecla', () => {
  const key = (action: string, state: KeyState = 'pressed'): Condition => ({
    kind: 'key',
    action,
    state,
  })
  const goTo = (scene: string): Statement => ({ kind: 'goToScene', scene })
  const updating = (body: Statement[], variables: BlockScript['variables'] = []) =>
    generate(script([{ kind: 'update', body }], variables))

  const messageOf = (run: () => unknown): string => {
    try {
      run()
    } catch (problem) {
      expect(problem).toBeInstanceOf(BlockError)
      return (problem as Error).message
    }
    throw new Error('esperava um BlockError, e passou')
  }

  test('recomeçar a cena num "quando encostar" sai como na documentação', () => {
    const code = generate({
      name: 'Espinho',
      variables: [],
      handlers: [{ kind: 'collide', target: null, body: [{ kind: 'restartScene' }] }],
    })

    expect(code).toBe(
      [
        `import { Entity } from 'stealthy'`,
        ``,
        `export default class Espinho extends Entity {`,
        `  onCollide(): void {`,
        `    this.game.restartScene()`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
    expect(problemsIn(code), code).toEqual([])
  })

  test('ir para a cena num "quando atualizar" não declara o passo', () => {
    const code = updating([goTo('fase-2')])

    expect(code).toContain('  update(): void {\n    this.game.goToScene(\'fase-2\')\n  }')
    expect(code).not.toContain('step')
    expect(problemsIn(code), code).toEqual([])
  })

  test('encerrar o jogo gera this.game.quit()', () => {
    const code = updating([{ kind: 'quit' }])

    expect(code).toContain('    this.game.quit()\n')
    expect(problemsIn(code), code).toEqual([])
  })

  test('o apóstrofo no nome da cena sai escapado', () => {
    const code = updating([goTo("l'ultima")])

    expect(code).toContain("this.game.goToScene('l\\'ultima')")
    expect(problemsIn(code), code).toEqual([])
  })

  test('os três estados da tecla geram os três métodos', () => {
    const states: Array<[KeyState, string]> = [
      ['pressed', 'wasPressed'],
      ['held', 'isHeld'],
      ['released', 'wasReleased'],
    ]

    for (const [state, method] of states) {
      const code = updating([branch(key('confirmar', state), [{ kind: 'quit' }])])
      expect(code, code).toContain(`if (this.input.${method}('confirmar')) {`)
      expect(problemsIn(code), code).toEqual([])
    }
  })

  test('não + tecla sai sem parêntese', () => {
    const text = conditionToCode(not(key('x', 'held')))

    expect(text).toBe("!this.input.isHeld('x')")
    expect(problemsIn(classAround(text)), text).toEqual([])
  })

  test('tecla e comparação saem sem parêntese', () => {
    const text = conditionToCode(logic('&&', key('a'), compare('>', variable('vida'), number(0))))

    expect(text).toBe("this.input.wasPressed('a') && this.vida > 0")
    expect(problemsIn(classAround(text)), text).toEqual([])
  })

  const emptyScene = 'Coisa: a peça "ir para a cena" está sem o nome da cena.'
  const emptyKey = 'Coisa: a peça "tecla" está sem o nome da tecla.'

  test('cena vazia é recusada, também só com espaços', () => {
    expect(messageOf(() => updating([goTo('')]))).toBe(emptyScene)
    expect(messageOf(() => updating([goTo('   ')]))).toBe(emptyScene)
  })

  test('cena vazia é recusada no corpo e no senão de um se', () => {
    expect(messageOf(() => updating([branch(literal(true), [goTo('')])]))).toBe(emptyScene)
    expect(messageOf(() => updating([branch(literal(true), [], [goTo('')])]))).toBe(emptyScene)
  })

  test('cena vazia é recusada no "quando encostar" também', () => {
    const run = () => generate(script([{ kind: 'collide', target: null, body: [goTo('')] }]))
    expect(messageOf(run)).toBe(emptyScene)
  })

  test('tecla vazia é recusada em qualquer profundidade da condição', () => {
    const conditions: Condition[] = [
      key(''),
      key('  '),
      not(key('')),
      logic('&&', key(''), compare('>', variable('vida'), number(0))),
      logic('||', compare('>', variable('vida'), number(0)), not(key(''))),
    ]
    const vida: BlockScript['variables'] = [{ name: 'vida', value: 1 }]

    for (const condition of conditions) {
      const body = [branch(condition, [{ kind: 'quit' }])]
      expect(messageOf(() => updating(body, vida))).toBe(emptyKey)
    }
  })

  test('tecla vazia é recusada dentro do corpo e do senão de outro se', () => {
    const empty = branch(key(''), [{ kind: 'quit' }])

    expect(messageOf(() => updating([branch(literal(true), [empty])]))).toBe(emptyKey)
    expect(messageOf(() => updating([branch(literal(true), [], [empty])]))).toBe(emptyKey)
  })

  test('variável usada num se com condição de tecla continua conferida', () => {
    const body = [branch(key('a'), [{ kind: 'setVariable', name: 'fantasma', to: number(1) }])]

    expect(messageOf(() => updating(body))).toBe(
      'Coisa: a variável "fantasma" é usada, mas não foi criada.',
    )
  })
})

/** O compilador de verdade, com `stealthy` apontando para a engine, como no tsconfig do projeto. */
function typeErrorsIn(source: string): string[] {
  const root = process.cwd().replaceAll('\\', '/')
  const file = `${root}/blocks/gerado.ts`
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2017,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    baseUrl: root,
    paths: { '@/*': ['./*'], stealthy: ['./engine/index.ts'] },
  }
  const host = ts.createCompilerHost(options)
  const { fileExists, readFile, getSourceFile } = host
  host.fileExists = (name) => name === file || fileExists(name)
  host.readFile = (name) => (name === file ? source : readFile(name))
  host.getSourceFile = (name, languageVersion) =>
    name === file ? ts.createSourceFile(name, source, languageVersion) : getSourceFile(name, languageVersion)

  const program = ts.createProgram([file], options, host)
  return ts
    .getPreEmitDiagnostics(program)
    .filter((problem) => problem.file?.fileName === file)
    .map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, ' '))
}

const BACKSLASH = String.fromCharCode(92)
const NEWLINE = String.fromCharCode(10)

describe('a tela: pausar, continuar, mostrar um valor e clicar no botão', () => {
  const show = (name: string, value: Value): Statement => ({ kind: 'showValue', name, value })
  const click = (text: string, body: Statement[]): Handler => ({ kind: 'buttonClick', text, body })
  const vida: BlockScript['variables'] = [{ name: 'vida', value: 3 }]
  const pressed = (action: string): Condition => ({ kind: 'key', action, state: 'pressed' })

  const messageOf = (run: () => unknown): string => {
    try {
      run()
    } catch (problem) {
      expect(problem).toBeInstanceOf(BlockError)
      return (problem as Error).message
    }
    throw new Error('esperava um BlockError, e passou')
  }

  const pausing = script(
    [
      {
        kind: 'update',
        body: [branch(pressed('pausa'), [{ kind: 'pause' }]), show('vida', variable('vida'))],
      },
      click('Continuar', [{ kind: 'resume' }]),
      click('Sair', [{ kind: 'quit' }]),
    ],
    vida,
  )

  test('pausa no update e continua no botão, com o onStart que cria a tela', () => {
    const code = generate(pausing)

    expect(code).toBe(
      [
        `import { Entity } from 'stealthy'`,
        `import type { HudElement } from 'stealthy'`,
        ``,
        `export default class Coisa extends Entity {`,
        `  vida = 3`,
        ``,
        `  private hudVida: HudElement | null = null`,
        ``,
        `  onStart(): void {`,
        `    this.hudVida = this.game.hud.label({ text: 'vida: ', corner: 'top-left' })`,
        `    this.game.hud.button({`,
        `      text: 'Continuar',`,
        `      corner: 'bottom',`,
        `      onClick: () => {`,
        `        this.game.resume()`,
        `      },`,
        `    })`,
        `    this.game.hud.button({`,
        `      text: 'Sair',`,
        `      corner: 'bottom',`,
        `      y: -12,`,
        `      onClick: () => {`,
        `        this.game.quit()`,
        `      },`,
        `    })`,
        `  }`,
        ``,
        `  update(): void {`,
        `    if (this.input.wasPressed('pausa')) {`,
        `      this.game.pause()`,
        `    }`,
        `    this.hudVida?.text(\`vida: \${this.vida}\`)`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
    expect(typeErrorsIn(code), code).toEqual([])
  }, 60000)

  test('rótulos descem do canto de cima e repetir o nome reaproveita o campo', () => {
    const code = generate(
      script(
        [
          {
            kind: 'update',
            body: [show('vida', variable('vida')), show('ouro', number(1)), show('vida', number(2))],
          },
        ],
        vida,
      ),
    )

    expect(code).toContain("this.hudVida = this.game.hud.label({ text: 'vida: ', corner: 'top-left' })")
    expect(code).toContain("this.hudOuro = this.game.hud.label({ text: 'ouro: ', corner: 'top-left', y: 12 })")
    expect(code.match(/private hudVida/g)).toHaveLength(1)
    expect(problemsIn(code), code).toEqual([])
  })

  test('sem showValue não há import de HudElement, e sem tela não há onStart', () => {
    const code = generate(script([{ kind: 'update', body: [{ kind: 'resume' }] }]))

    expect(code).not.toContain('HudElement')
    expect(code).not.toContain('onStart')
    expect(code).toContain('    this.game.resume()\n')
  })

  test('botão sem ação e se vazio não geram nada', () => {
    const code = generate(
      script([click('Nada', []), { kind: 'update', body: [branch(literal(true), [])] }]),
    )

    expect(code).not.toContain('onStart')
  })

  test('um botão que mostra valor cria o rótulo no onStart', () => {
    const code = generate(script([click('Ver', [show('placar', number(1))])]))

    expect(code).toContain("this.hudPlacar = this.game.hud.label({ text: 'placar: ', corner: 'top-left' })")
    expect(code).toContain('        this.hudPlacar?.text(`placar: ${1}`)')
    expect(problemsIn(code), code).toEqual([])
  })

  test('texto com apóstrofo sai escapado', () => {
    expect(generate(script([click("Ver l'ouro", [{ kind: 'quit' }])]))).toContain(
      "text: 'Ver l\\'ouro',",
    )
  })

  test('nome ou texto vazio é recusado, também dentro de um se e de um botão', () => {
    const noName = 'Coisa: a peça "mostrar na tela" está sem o nome.'
    const noText = 'Coisa: a peça "quando clicarem no botão" está sem o texto do botão.'
    const updating = (body: Statement[]) => generate(script([{ kind: 'update', body }]))

    expect(messageOf(() => updating([show('  ', number(1))]))).toBe(noName)
    expect(messageOf(() => updating([branch(literal(true), [], [show('', number(1))])]))).toBe(noName)
    expect(messageOf(() => generate(script([click('', [{ kind: 'quit' }])])))).toBe(noText)
    expect(messageOf(() => generate(script([click(' ', [])])))).toBe(noText)
    expect(messageOf(() => generate(script([click('Ok', [show('', number(1))])])))).toBe(noName)
  })

  test('nome que não vira campo e variável não criada no valor são recusados', () => {
    const updating = (body: Statement[]) => generate(script([{ kind: 'update', body }]))

    expect(messageOf(() => updating([show('meu ouro', number(1))]))).toBe(
      'Coisa: "meu ouro" não serve como nome para mostrar na tela: use letras, sem espaço nem acento.',
    )
    expect(messageOf(() => updating([show('a', variable('x'))]))).toBe(
      'Coisa: a variável "x" é usada, mas não foi criada.',
    )
  })

  test('nomes que só diferem na primeira letra são recusados, em handlers diferentes também', () => {
    const phrase = 'Coisa: "vida" e "Vida" mostram na tela no mesmo lugar: use nomes diferentes.'

    expect(
      messageOf(() =>
        generate(script([{ kind: 'update', body: [show('vida', number(1)), show('Vida', number(2))] }])),
      ),
    ).toBe(phrase)
    expect(
      messageOf(() =>
        generate(
          script([
            { kind: 'update', body: [show('vida', number(1))] },
            click('Ver', [show('Vida', number(2))]),
          ]),
        ),
      ),
    ).toBe(phrase)
  })

  test('o mesmo nome em handlers diferentes segue permitido e divide o rótulo', () => {
    const code = generate(
      script([
        { kind: 'update', body: [show('vida', number(1))] },
        click('Ver', [show('vida', number(2))]),
      ]),
    )

    expect(code.match(/private hudVida/g)).toHaveLength(1)
  })

  test('nome com crase, interpolação, barra ou quebra de linha é recusado', () => {
    for (const name of ['a`b', 'a${b}', 'a'+BACKSLASH+'b', 'a'+NEWLINE+'b']) {
      const text = messageOf(() =>
        generate(script([{ kind: 'update', body: [show(name, number(1))] }])),
      )
      expect(text).toContain('não serve como nome para mostrar na tela')
    }
  })

  test('texto do botão com crase, interpolação, barra, apóstrofo e quebra de linha sai escapado e igual', () => {
    const original = `a${'`'}b${'$'}{c}d${BACKSLASH}e'f${NEWLINE}g`
    const code = generate(script([click(original, [{ kind: 'quit' }])]))

    expect(typeErrorsIn(code), code).toEqual([])
    const line = code.split(NEWLINE).find((row) => row.trim().startsWith('text: '))
    const literal = line!.trim().slice('text: '.length, -1)
    expect(new Function(`return ${literal}`)()).toBe(original)
  }, 60000)

  test('mover dentro do botão é recusado, porque o passo só existe no update', () => {
    const move: Statement = { kind: 'move', x: number(5), y: number(0) }

    expect(messageOf(() => generate(script([click('Ir', [move])])))).toBe(
      'Coisa: "mover" só funciona dentro de "quando atualizar", porque só ali existe o passo de tempo.',
    )
  })
})

describe('o contato e a física', () => {
  const touching = (side: 'top' | 'bottom' | 'left' | 'right' | 'any'): Condition => ({ kind: 'touching', side })
  const physics = (gravity = 900, maxFall = 600, friction = 0, bounce = 0): Handler => ({
    kind: 'physics',
    gravity,
    maxFall,
    friction,
    bounce,
  })
  const onGround: Condition = { kind: 'onGround' }
  const jump: Statement = { kind: 'jump', speed: number(300) }

  const messageOf = (run: () => unknown): string => {
    try {
      run()
    } catch (problem) {
      expect(problem).toBeInstanceOf(BlockError)
      return (problem as Error).message
    }
    throw new Error('esperava um BlockError, e passou')
  }

  test.each(['top', 'bottom', 'left', 'right'] as const)('touching %s lê o contato do lado', (side) => {
    expect(conditionToCode(touching(side))).toBe(`this.contact.${side}`)
  })

  test('touching any é o "ou" dos quatro lados; só ganha parêntese onde o sentido muda', () => {
    expect(conditionToCode(touching('any'))).toBe(
      'this.contact.top || this.contact.bottom || this.contact.left || this.contact.right',
    )
    expect(conditionToCode(logic('&&', touching('any'), onGround))).toBe(
      '(this.contact.top || this.contact.bottom || this.contact.left || this.contact.right) && this.body.onGround',
    )
    expect(conditionToCode(not(touching('any')))).toBe(
      '!(this.contact.top || this.contact.bottom || this.contact.left || this.contact.right)',
    )
  })

  test('o projétil some ao encostar na parede, sem chapéu de física', () => {
    const code = generate(
      script([
        {
          kind: 'update',
          body: [
            { kind: 'move', x: number(200), y: number(0) },
            branch(touching('any'), [{ kind: 'destroy' }]),
          ],
        },
      ]),
    )
    expect(code).toBe(
      [
        `import { Entity } from 'stealthy'`,
        ``,
        `export default class Coisa extends Entity {`,
        `  update(step: number): void {`,
        `    this.move(200 * step, 0)`,
        `    if (this.contact.top || this.contact.bottom || this.contact.left || this.contact.right) {`,
        `      this.destroy()`,
        `    }`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
    expect(typeErrorsIn(code), code).toEqual([])
  }, 60000)

  test('o chapéu de física sozinho cria o corpo, o onStart e o update com o passo', () => {
    const code = generate(script([physics()]))
    expect(code).toBe(
      [
        `import { Body, Entity } from 'stealthy'`,
        ``,
        `export default class Coisa extends Entity {`,
        `  private body!: Body`,
        ``,
        `  onStart(): void {`,
        `    this.body = new Body(this, { gravity: 900, maxFall: 600, friction: 0, bounce: 0 })`,
        `  }`,
        ``,
        `  update(step: number): void {`,
        `    this.body.update(step)`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
    expect(typeErrorsIn(code), code).toEqual([])
  }, 60000)

  test('com "quando atualizar", a física anda primeiro, para o script ler o contato do passo', () => {
    const code = generate(
      script([
        physics(900, 500, 100, 0.5),
        {
          kind: 'update',
          body: [
            branch(onGround, [jump]),
            { kind: 'setVelocity', axis: 'x', to: times(axis('left', 'right'), number(120)) },
            { kind: 'setVelocity', axis: 'y', to: number(0) },
          ],
        },
      ]),
    )
    expect(code).toBe(
      [
        `import { Body, Entity } from 'stealthy'`,
        ``,
        `export default class Coisa extends Entity {`,
        `  private body!: Body`,
        ``,
        `  onStart(): void {`,
        `    this.body = new Body(this, { gravity: 900, maxFall: 500, friction: 100, bounce: 0.5 })`,
        `  }`,
        ``,
        `  update(step: number): void {`,
        `    this.body.update(step)`,
        `    if (this.body.onGround) {`,
        `      this.body.jump(300)`,
        `    }`,
        `    this.body.velocityX = this.input.axis('left', 'right') * 120`,
        `    this.body.velocityY = 0`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
    expect(typeErrorsIn(code), code).toEqual([])
  }, 60000)

  test('física, contato e HUD dividem o mesmo onStart', () => {
    const code = generate(
      script(
        [
          physics(),
          {
            kind: 'update',
            body: [
              branch(touching('left'), [{ kind: 'setVelocity', axis: 'x', to: number(50) }]),
              { kind: 'showValue', name: 'vida', value: variable('vida') },
            ],
          },
          { kind: 'buttonClick', text: 'Pular', body: [jump] },
        ],
        [{ name: 'vida', value: 3 }],
      ),
    )
    expect(code).toBe(
      [
        `import { Body, Entity } from 'stealthy'`,
        `import type { HudElement } from 'stealthy'`,
        ``,
        `export default class Coisa extends Entity {`,
        `  vida = 3`,
        ``,
        `  private hudVida: HudElement | null = null`,
        ``,
        `  private body!: Body`,
        ``,
        `  onStart(): void {`,
        `    this.body = new Body(this, { gravity: 900, maxFall: 600, friction: 0, bounce: 0 })`,
        `    this.hudVida = this.game.hud.label({ text: 'vida: ', corner: 'top-left' })`,
        `    this.game.hud.button({`,
        `      text: 'Pular',`,
        `      corner: 'bottom',`,
        `      onClick: () => {`,
        `        this.body.jump(300)`,
        `      },`,
        `    })`,
        `  }`,
        ``,
        `  update(step: number): void {`,
        `    this.body.update(step)`,
        `    if (this.contact.left) {`,
        `      this.body.velocityX = 50`,
        `    }`,
        `    this.hudVida?.text(\`vida: \${this.vida}\`)`,
        `  }`,
        `}`,
        ``,
      ].join('\n'),
    )
    expect(typeErrorsIn(code), code).toEqual([])
  }, 60000)

  test('jump e setVelocity recusam sem o chapéu, também aninhados em se', () => {
    const expected =
      'Coisa: as peças "pular", "velocidade" e "está no chão" precisam do chapéu "física desta entidade" no script; adicione-o.'
    expect(messageOf(() => generate(script([{ kind: 'update', body: [jump] }])))).toBe(expected)
    const nested = branch(literal(true), [
      branch(literal(true), [], [{ kind: 'setVelocity', axis: 'y', to: number(1) }]),
    ])
    expect(messageOf(() => generate(script([{ kind: 'update', body: [nested] }])))).toBe(expected)
  })

  test('onGround recusa sem o chapéu, dentro de e/ou e de não', () => {
    const asking = branch(not(logic('&&', literal(true), onGround)), [{ kind: 'destroy' }])
    expect(messageOf(() => generate(script([{ kind: 'update', body: [asking] }])))).toContain(
      'precisam do chapéu "física desta entidade"',
    )
  })

  test('a variável "body" é recusada com chapéu de física, e passa sem ele', () => {
    const named = [{ name: 'body', value: 0 }]
    expect(messageOf(() => generate(script([physics()], named)))).toBe(
      'Coisa: a variável "body" é o campo do corpo da física desta entidade: use outro nome para ela.',
    )
    expect(() => generate(script([{ kind: 'update', body: [{ kind: 'destroy' }] }], named))).not.toThrow()
  })

  test('dois chapéus de física no mesmo script são recusados', () => {
    expect(messageOf(() => generate(script([physics(), physics(100)])))).toBe(
      'Coisa: há mais de um chapéu "física desta entidade"; deixe só um e junte os números nele.',
    )
  })

  test('variável não criada dentro de jump é recusada', () => {
    const body: Statement[] = [{ kind: 'jump', speed: variable('forca') }]
    expect(messageOf(() => generate(script([physics(), { kind: 'update', body }])))).toBe(
      'Coisa: a variável "forca" é usada, mas não foi criada.',
    )
  })
})

describe('o mouse', () => {
  const pointer = (axisName: 'x' | 'y', space: 'world' | 'screen'): Value => ({
    kind: 'pointer',
    axis: axisName,
    space,
  })
  const wheel: Value = { kind: 'wheel' }
  const underPointer: Condition = { kind: 'underPointer' }

  test.each([
    ['x', 'world', 'this.input.pointer.x'],
    ['y', 'world', 'this.input.pointer.y'],
    ['x', 'screen', 'this.input.pointer.screenX'],
    ['y', 'screen', 'this.input.pointer.screenY'],
  ] as const)('ponteiro %s no espaço %s', (axisName, space, expected) => {
    expect(valueToCode(pointer(axisName, space))).toBe(expected)
  })

  test('a roda e o "sobre esta entidade"', () => {
    expect(valueToCode(wheel)).toBe('this.input.pointer.wheel')
    expect(conditionToCode(underPointer)).toBe('this.isUnderPointer()')
    expect(conditionToCode(not(underPointer))).toBe('!this.isUnderPointer()')
    expect(conditionToCode(logic('||', underPointer, literal(false)))).toBe('this.isUnderPointer() || false')
  })

  test('o ponteiro entra em conta e em comparação sem parêntese de sobra', () => {
    expect(conditionToCode(compare('>', math('-', pointer('x', 'world'), number(8)), wheel))).toBe(
      'this.input.pointer.x - 8 > this.input.pointer.wheel',
    )
  })

  test('as quatro formas geram TS que o compilador aceita', () => {
    const code = generate(
      script(
        [
          {
            kind: 'update',
            body: [
              { kind: 'setCursor', visible: false },
              { kind: 'setCursor', visible: true },
              branch(
                logic('&&', { kind: 'key', action: 'clicar', state: 'pressed' }, underPointer),
                [{ kind: 'destroy' }],
              ),
              { kind: 'setVariable', name: 'alvo', to: pointer('y', 'screen') },
              { kind: 'changeVariable', name: 'alvo', by: wheel },
              { kind: 'move', x: pointer('x', 'world'), y: number(0) },
            ],
          },
        ],
        [{ name: 'alvo', value: 0 }],
      ),
    )
    expect(code).toContain('this.game.cursorVisible = false')
    expect(code).toContain('this.game.cursorVisible = true')
    expect(code).toContain('if (this.input.wasPressed(\'clicar\') && this.isUnderPointer()) {')
    expect(code).toContain('this.alvo = this.input.pointer.screenY')
    expect(code).toContain('this.alvo += this.input.pointer.wheel')
    expect(typeErrorsIn(code), code).toEqual([])
  }, 60000)

  test('as peças do mouse não pedem física nem acusam tecla ou divisão', () => {
    const body = [branch(underPointer, [{ kind: 'setCursor', visible: true }])]
    expect(() => generate(script([{ kind: 'update', body }]))).not.toThrow()
  })
})
