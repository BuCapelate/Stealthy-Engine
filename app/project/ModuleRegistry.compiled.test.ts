import { describe, expect, test } from 'vitest'

import { Entity } from '@/engine'
import { ModuleRegistry, ScriptError } from './ModuleRegistry'

/**
 * O registro rodando scripts já compilados, que é como o jogo exportado roda.
 *
 * Este arquivo **não** carrega o compilador, de propósito: se o registro tentasse
 * compilar alguma coisa aqui, o `compile()` estouraria dizendo que o compilador não foi
 * carregado. É isso que prova que o jogo exportado não precisa do TypeScript.
 */

/** O JavaScript que o TypeScript gera para um script de entidade, escrito à mão. */
const HERO = [
  `"use strict";`,
  `Object.defineProperty(exports, "__esModule", { value: true });`,
  `const stealthy_1 = require("stealthy");`,
  `const Moeda_1 = require("./Moeda");`,
  `class Heroi extends stealthy_1.Entity {`,
  `  touches(other) { return other instanceof Moeda_1.default; }`,
  `}`,
  `exports.default = Heroi;`,
].join('\n')

const COIN = [
  `"use strict";`,
  `Object.defineProperty(exports, "__esModule", { value: true });`,
  `const stealthy_1 = require("stealthy");`,
  `const Heroi_1 = require("./Heroi");`,
  `class Moeda extends stealthy_1.Entity {`,
  `  touches(other) { return other instanceof Heroi_1.default; }`,
  `}`,
  `exports.default = Moeda;`,
].join('\n')

type Touching = new () => Entity & { touches(other: Entity): boolean }

describe('scripts que já vieram compilados', () => {
  const registry = () =>
    ModuleRegistry.fromCompiled([
      { file: 'scripts/Heroi.ts', code: HERO },
      { file: 'scripts/Moeda.ts', code: COIN },
    ])

  test('viram classes de entidade sem passar pelo compilador', () => {
    const Heroi = registry().loadDefault('scripts/Heroi.ts') as Touching

    expect(new Heroi()).toBeInstanceOf(Entity)
  })

  test('os imports entre arquivos e o círculo funcionam como no editor', () => {
    const loaded = registry()
    const Heroi = loaded.loadDefault('scripts/Heroi.ts') as Touching
    const Moeda = loaded.loadDefault('scripts/Moeda.ts') as Touching

    expect(new Heroi().touches(new Moeda())).toBe(true)
    expect(new Moeda().touches(new Heroi())).toBe(true)
  })

  test('não há o que conferir: os problemas já apareceram na exportação', () => {
    expect(registry().check()).toEqual([])
  })

  test('arquivo que não veio no pacote dá o mesmo erro do editor', () => {
    expect(() => registry().load('scripts/Inimigo.ts')).toThrow(ScriptError)
    expect(() => registry().load('scripts/Inimigo.ts')).toThrow('este arquivo não existe no projeto')
  })
})
