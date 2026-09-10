import { describe, expect, test } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

/**
 * O projeto de exemplo existe duas vezes: em `examples/projeto-exemplo/`, que é o
 * projeto de verdade que o editor abre do disco, e em `public/exemplo/`, que é o que
 * o Next serve quando o editor roda no navegador, sem Electron.
 *
 * Duas cópias de código-fonte apodrecem em silêncio. Este teste é o que impede.
 */

const root = path.join(import.meta.dirname, '..')
const onDisk = path.join(root, 'examples', 'projeto-exemplo')
const served = path.join(root, 'public', 'exemplo')

function read(file: string): string {
  return readFileSync(file, 'utf8')
}

describe('as duas cópias do exemplo', () => {
  const scripts = readdirSync(path.join(onDisk, 'scripts'))

  test('o projeto tem script para copiar', () => {
    expect(scripts.length).toBeGreaterThan(0)
  })

  test.each(scripts)('%s é igual nas duas', (name) => {
    expect(read(path.join(served, 'scripts', name))).toBe(
      read(path.join(onDisk, 'scripts', name)),
    )
  })

  test('nenhum script servido sobrou de uma versão antiga', () => {
    expect(readdirSync(path.join(served, 'scripts')).sort()).toEqual([...scripts].sort())
  })
})
