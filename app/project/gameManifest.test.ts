import { describe, expect, test } from 'vitest'

import { readGameManifest } from './validate'

/**
 * O `jogo.json` é o que o jogo exportado lê ao abrir. A pasta instalada pode ser
 * mexida por qualquer um, então ele é conferido como qualquer arquivo de projeto.
 */

const HERO = { file: 'scripts/Heroi.ts', code: 'exports.default = 1' }

describe('o manifesto do jogo exportado', () => {
  test('lê os scripts compilados e os assets', () => {
    expect(readGameManifest({ scripts: [HERO], assets: ['heroi.png'] })).toEqual({
      scripts: [HERO],
      assets: ['heroi.png'],
    })
  })

  test('script fora de scripts/ é recusado, dizendo onde', () => {
    expect(() =>
      readGameManifest({ scripts: [{ file: 'outro/Heroi.ts', code: 'x' }], assets: [] }),
    ).toThrow('jogo.json.scripts[0].file: deveria estar em scripts/, e é "outro/Heroi.ts"')
  })

  test('nome que escaparia da pasta é recusado', () => {
    expect(() =>
      readGameManifest({ scripts: [{ file: 'scripts/../../fora.ts', code: 'x' }], assets: [] }),
    ).toThrow('jogo.json.scripts[0].file')
    expect(() => readGameManifest({ scripts: [], assets: ['../fora.png'] })).toThrow(
      'jogo.json.assets[0]',
    )
  })

  test('script em subpasta de scripts/ não é mandado para um nome que a leitura seguinte recusaria', () => {
    const read = () =>
      readGameManifest({ scripts: [{ file: 'scripts/pasta/Heroi.ts', code: '' }], assets: [] })

    expect(read).toThrow('jogo.json.scripts[0].file')
    expect(read).not.toThrow('escreva "Heroi.ts"')
  })

  test('faltar a lista diz o que falta', () => {
    expect(() => readGameManifest({ assets: [] })).toThrow('jogo.json.scripts: está faltando')
  })
})
