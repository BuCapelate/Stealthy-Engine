import { beforeAll, describe, expect, test } from 'vitest'

import { compile, describeProblem, loadCompiler } from './compile'

/**
 * O compilador é a primeira coisa que vê o código do usuário. O que importa aqui é
 * o que ele diz quando algo está errado: arquivo, linha e uma frase em português.
 */

beforeAll(async () => {
  await loadCompiler()
})

describe('traduzir para JavaScript', () => {
  test('apaga os tipos e mantém o que roda', () => {
    const { code, problems } = compile('scripts/Soma.ts', 'export const soma = (a: number) => a + 1')

    expect(problems).toEqual([])
    expect(code).toContain('a + 1')
    expect(code).not.toContain(': number')
  })

  test('sai em CommonJS, que é o que o registro sabe avaliar', () => {
    const { code } = compile('scripts/Coisa.ts', 'export default class Coisa {}')

    expect(code).toContain('exports')
    expect(code).not.toContain('export default')
  })

  test('leva um mapa de origem junto, para o erro apontar o .ts', () => {
    const { code } = compile('scripts/Coisa.ts', 'export const x = 1')
    expect(code).toContain('sourceMappingURL')
  })
})

describe('quando o código está quebrado', () => {
  test('diz a linha do problema, contando a partir de 1', () => {
    const source = ['export const a = 1', 'export const b = 2', 'class {'].join('\n')
    const [problem] = compile('scripts/Quebrado.ts', source).problems

    expect(problem.file).toBe('scripts/Quebrado.ts')
    expect(problem.line).toBe(3)
    expect(problem.column).toBeGreaterThan(0)
  })

  test('a mensagem do compilador vem em português', () => {
    const [problem] = compile('scripts/Quebrado.ts', 'class {').problems

    // O compilador fala inglês por padrão; se a tradução cair, isto avisa.
    expect(problem.message).not.toMatch(/expected|identifier/i)
    expect(problem.message.length).toBeGreaterThan(0)
  })

  test('código certo não inventa problema', () => {
    expect(compile('scripts/Bom.ts', 'export default 1').problems).toEqual([])
  })
})

describe('a frase que o console mostra', () => {
  test('junta arquivo, linha e mensagem', () => {
    const frase = describeProblem({
      file: 'scripts/Heroi.ts',
      line: 7,
      column: 3,
      message: 'faltou alguma coisa',
    })

    expect(frase).toBe('scripts/Heroi.ts, linha 7: faltou alguma coisa')
  })
})
