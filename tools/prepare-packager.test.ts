import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { productionTree } from './prepare-packager.mjs'

/**
 * A árvore de produção do electron-builder que vai no kit. Cada caso monta um
 * `node_modules` falso, sem rede, e confere quais pastas entram.
 */

let root: string

function addPackage(directory: string, manifest: Record<string, unknown>) {
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'package.json'), JSON.stringify(manifest))
}

const modules = (...names: string[]) => path.join(root, 'node_modules', ...names)

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'prepare-packager-'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('productionTree', () => {
  test('segue dependencies e acha o pacote aninhado antes do da raiz', () => {
    addPackage(modules('builder'), { name: 'builder', dependencies: { lib: '1', '@scope/util': '1' } })
    addPackage(modules('lib'), { name: 'lib', dependencies: { shared: '2' } })
    addPackage(modules('shared'), { name: 'shared' })
    addPackage(modules('lib', 'node_modules', 'shared'), { name: 'shared', version: '2.0.0' })
    addPackage(modules('@scope', 'util'), { name: '@scope/util', dependencies: { shared: '1' } })
    addPackage(modules('unrelated'), { name: 'unrelated' })

    expect(productionTree(root, 'builder').sort()).toEqual(
      [
        modules('builder'),
        modules('lib'),
        modules('lib', 'node_modules', 'shared'),
        modules('@scope', 'util'),
        modules('shared'),
      ].sort(),
    )
  })

  test('pula dependência opcional ausente e falha na obrigatória', () => {
    addPackage(modules('builder'), {
      name: 'builder',
      dependencies: { lib: '1' },
      optionalDependencies: { 'native-mac': '1' },
    })
    addPackage(modules('lib'), { name: 'lib' })

    expect(productionTree(root, 'builder').sort()).toEqual([modules('builder'), modules('lib')].sort())

    addPackage(modules('lib'), { name: 'lib', dependencies: { missing: '1' } })
    expect(() => productionTree(root, 'builder')).toThrow('missing')
  })

  test('um ciclo não trava e cada pasta aparece uma vez', () => {
    addPackage(modules('builder'), { name: 'builder', dependencies: { a: '1' } })
    addPackage(modules('a'), { name: 'a', dependencies: { b: '1' } })
    addPackage(modules('b'), { name: 'b', dependencies: { a: '1', builder: '1' } })

    const folders = productionTree(root, 'builder')
    expect(folders).toHaveLength(3)
    expect(new Set(folders).size).toBe(3)
  })
})
