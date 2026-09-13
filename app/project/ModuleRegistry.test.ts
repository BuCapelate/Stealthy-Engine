import { beforeAll, describe, expect, test } from 'vitest'

import { Entity } from '@/engine'
import { loadCompiler } from './compile'
import { ModuleRegistry, ScriptError } from './ModuleRegistry'

/**
 * O registro é o que faz o `import ... from 'stealthy'` do usuário virar código
 * rodando. Se ele engolir um erro, a engine deixa de ser fácil de aprender: quem
 * está começando fica com uma tela parada e nenhuma pista.
 */

// O compilador chega por import dinamico, entao precisa estar na memoria antes.
beforeAll(async () => {
  await loadCompiler()
})

/** Roda algo que deveria falhar e devolve a mensagem. */
function refuses(run: () => unknown): string {
  try {
    run()
  } catch (problem) {
    return problem instanceof Error ? problem.message : String(problem)
  }
  throw new Error('esperava um erro, e passou')
}

describe('importar a engine', () => {
  test('o que o usuário escreve como "stealthy" é a API pública', () => {
    const registry = new ModuleRegistry([
      {
        file: 'scripts/Heroi.ts',
        source: `
          import { Entity, box } from 'stealthy'

          export default class Heroi extends Entity {
            hitbox = box(10, 6)
          }
        `,
      },
    ])

    const Heroi = registry.loadDefault('scripts/Heroi.ts') as new () => Entity
    const hero = new Heroi()

    expect(hero).toBeInstanceOf(Entity)
    // box() centra na posição, então o deslocamento é metade do lado, negativo.
    expect(hero.hitbox).toEqual({ kind: 'box', offsetX: -5, offsetY: -3, width: 10, height: 6 })
  })

  test('a classe do usuário roda o update dela dentro da cena', () => {
    const registry = new ModuleRegistry([
      {
        file: 'scripts/Andarilho.ts',
        source: `
          import { Entity } from 'stealthy'

          export default class Andarilho extends Entity {
            speed = 60

            update(step: number) {
              this.x += this.speed * step
            }
          }
        `,
      },
    ])

    const Andarilho = registry.loadDefault('scripts/Andarilho.ts') as new (
      x?: number,
      y?: number,
    ) => Entity

    const walker = new Andarilho(0, 0)
    walker.update(0.5)

    expect(walker.x).toBe(30)
  })

  test('defineEntity também serve como default', () => {
    const registry = new ModuleRegistry([
      {
        file: 'scripts/Moeda.ts',
        source: `
          import { circle, defineEntity } from 'stealthy'

          export default defineEntity({
            hitbox: circle(5),
            color: '#f2c94c',
          })
        `,
      },
    ])

    const Moeda = registry.loadDefault('scripts/Moeda.ts') as new () => Entity
    expect(new Moeda().color).toBe('#f2c94c')
  })
})

describe('importar outro arquivo do projeto', () => {
  const project = () => [
    {
      file: 'scripts/regras.ts',
      source: `export const VELOCIDADE = 42`,
    },
    {
      file: 'scripts/Heroi.ts',
      source: `
        import { Entity } from 'stealthy'
        import { VELOCIDADE } from './regras'

        export default class Heroi extends Entity {
          speed = VELOCIDADE
        }
      `,
    },
  ]

  test('caminho relativo sem extensão encontra o arquivo', () => {
    const registry = new ModuleRegistry(project())
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as new () => Entity & { speed: number }

    expect(new Heroi().speed).toBe(42)
  })

  test('com extensão também', () => {
    const sources = project()
    sources[1].source = sources[1].source.replace("'./regras'", "'./regras.ts'")

    const registry = new ModuleRegistry(sources)
    const Heroi = registry.loadDefault('scripts/Heroi.ts') as new () => Entity & { speed: number }

    expect(new Heroi().speed).toBe(42)
  })

  test('o arquivo compartilhado é avaliado uma vez só', () => {
    const registry = new ModuleRegistry([
      {
        file: 'scripts/contador.ts',
        source: `
          export const marcas: number[] = []
          marcas.push(1)
        `,
      },
      { file: 'scripts/a.ts', source: `export { marcas } from './contador'` },
      { file: 'scripts/b.ts', source: `export { marcas } from './contador'` },
    ])

    const fromA = registry.load('scripts/a.ts').marcas as number[]
    const fromB = registry.load('scripts/b.ts').marcas as number[]

    expect(fromA).toBe(fromB)
    expect(fromA).toEqual([1])
  })
})

describe('o erro diz onde foi', () => {
  test('erro de sintaxe aponta o arquivo e a linha', () => {
    const registry = new ModuleRegistry([
      { file: 'scripts/Quebrado.ts', source: 'export default class {\n' },
    ])

    const message = refuses(() => registry.loadDefault('scripts/Quebrado.ts'))
    expect(message).toContain('scripts/Quebrado.ts')
    expect(message).toContain('linha')
  })

  test('erro em tempo de execução vira ScriptError com o arquivo', () => {
    const registry = new ModuleRegistry([
      { file: 'scripts/Explode.ts', source: `throw new Error('estourei de propósito')` },
    ])

    try {
      registry.load('scripts/Explode.ts')
      throw new Error('esperava um erro, e passou')
    } catch (problem) {
      expect(problem).toBeInstanceOf(ScriptError)
      expect((problem as ScriptError).file).toBe('scripts/Explode.ts')
      expect((problem as ScriptError).message).toContain('estourei de propósito')
    }
  })

  test('importar pacote de fora diz o que dá para importar', () => {
    const registry = new ModuleRegistry([
      { file: 'scripts/Heroi.ts', source: `import fs from 'node:fs'\nexport default fs` },
    ])

    const message = refuses(() => registry.loadDefault('scripts/Heroi.ts'))
    expect(message).toContain('node:fs')
    expect(message).toContain('stealthy')
  })

  test('arquivo do projeto que não existe é dito pelo nome', () => {
    const registry = new ModuleRegistry([
      { file: 'scripts/Heroi.ts', source: `import x from './Sumiu'\nexport default x` },
    ])

    expect(refuses(() => registry.loadDefault('scripts/Heroi.ts'))).toContain('./Sumiu')
  })

  test('dois arquivos que se importam funcionam, como em qualquer projeto TypeScript', () => {
    const registry = new ModuleRegistry([
      {
        file: 'scripts/a.ts',
        source: `
          import { b } from './b'

          export const a = () => 'a' + b()
        `,
      },
      {
        file: 'scripts/b.ts',
        source: `
          import { a } from './a'

          export const b = () => 'b'
          export const both = () => a()
        `,
      },
    ])

    const first = registry.load('scripts/a.ts') as { a: () => string }
    const second = registry.load('scripts/b.ts') as { both: () => string }

    expect(first.a()).toBe('ab')
    expect(second.both()).toBe('ab')
  })

  test('herdar de uma classe do círculo vira frase explicada, e não TypeError solto', () => {
    const registry = new ModuleRegistry([
      {
        file: 'scripts/Base.ts',
        source: `
          import Filho from './Filho'

          export default class Base {
            filho = Filho
          }
        `,
      },
      {
        file: 'scripts/Filho.ts',
        source: `
          import Base from './Base'

          export default class Filho extends Base {}
        `,
      },
    ])

    const message = refuses(() => registry.load('scripts/Base.ts'))
    expect(message).toContain('scripts/Filho.ts')
    expect(message).toContain('herda')
    expect(message).toContain('círculo')
  })

  test('sem export default, diz exatamente o que falta', () => {
    const registry = new ModuleRegistry([
      { file: 'scripts/Heroi.ts', source: `export const nada = 1` },
    ])

    expect(refuses(() => registry.loadDefault('scripts/Heroi.ts'))).toContain('export default')
  })
})

describe('conferir tudo antes de rodar', () => {
  test('junta os problemas de todos os arquivos', () => {
    const registry = new ModuleRegistry([
      { file: 'scripts/Bom.ts', source: `export default 1` },
      { file: 'scripts/Ruim.ts', source: 'export default class {\n' },
    ])

    const problems = registry.check()

    expect(problems).toHaveLength(1)
    expect(problems[0].file).toBe('scripts/Ruim.ts')
    expect(problems[0].line).toBeGreaterThan(0)
  })

  test('projeto sem erro nenhum devolve lista vazia', () => {
    const registry = new ModuleRegistry([{ file: 'scripts/Bom.ts', source: `export default 1` }])
    expect(registry.check()).toEqual([])
  })
})
