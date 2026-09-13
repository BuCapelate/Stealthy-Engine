import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { buildGameData } from './build-game.mjs'

/**
 * A montagem dos dados do jogo exportado. O ponto sensível é que a saída é apagada antes
 * de montar: cada teste de "recusa" confere também que nada foi apagado.
 */

let workspace: string
let project: string

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-exportar-'))
  project = path.join(workspace, 'meu-jogo')

  mkdirSync(path.join(project, 'scripts'), { recursive: true })
  mkdirSync(path.join(project, 'cenas'))
  mkdirSync(path.join(project, 'assets'))

  writeFileSync(path.join(project, 'projeto.json'), '{}')
  writeFileSync(path.join(project, 'cenas', 'fase1.json'), '{}')
  writeFileSync(path.join(project, 'assets', 'heroi.png'), 'png')
  writeFileSync(
    path.join(project, 'scripts', 'Heroi.ts'),
    `import { Entity } from 'stealthy'\nexport default class Heroi extends Entity {}\n`,
  )
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

const heroScript = () => path.join(project, 'scripts', 'Heroi.ts')

describe('montar', () => {
  test('copia projeto, cenas e assets, e compila os scripts', () => {
    const output = path.join(workspace, 'saida')

    expect(buildGameData(project, output)).toEqual({ problems: [] })

    const manifest = JSON.parse(readFileSync(path.join(output, 'jogo.json'), 'utf8'))
    expect(manifest.assets).toEqual(['heroi.png'])
    expect(manifest.scripts[0].file).toBe('scripts/Heroi.ts')
    expect(manifest.scripts[0].code).toContain('require("stealthy")')
    expect(existsSync(path.join(output, 'cenas', 'fase1.json'))).toBe(true)
  })

  test('uma exportação anterior é substituída', () => {
    const output = path.join(workspace, 'saida')
    expect(buildGameData(project, output).problems).toEqual([])
    writeFileSync(path.join(output, 'velho.txt'), 'de antes')

    expect(buildGameData(project, output).problems).toEqual([])
    expect(existsSync(path.join(output, 'velho.txt'))).toBe(false)
  })

  test('uma exportação que parou no meio ainda é reconhecida, pela marca', () => {
    const output = path.join(workspace, 'saida')
    expect(buildGameData(project, output).problems).toEqual([])
    rmSync(path.join(output, 'jogo.json'))

    expect(buildGameData(project, output).problems).toEqual([])
    expect(existsSync(path.join(output, 'jogo.json'))).toBe(true)
  })

  test('erro de script para a montagem, com arquivo e linha', () => {
    writeFileSync(heroScript(), 'export default class {{{')
    const output = path.join(workspace, 'saida')

    const { problems } = buildGameData(project, output)
    expect(problems[0]).toMatch(/^scripts\/Heroi\.ts, linha 1: /)
    expect(existsSync(output)).toBe(false)
  })
})

describe('a saída que não pode ser apagada', () => {
  test('dentro do projeto, onde apagaria os scripts', () => {
    const { problems } = buildGameData(project, path.join(project, 'scripts'))

    expect(problems.join(' ')).toContain('fica dentro da pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })

  test('a própria pasta do projeto', () => {
    expect(buildGameData(project, project).problems.join(' ')).toContain('é a própria pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })

  test('acima do projeto', () => {
    expect(buildGameData(project, workspace).problems.join(' ')).toContain('contém a pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })

  test('uma pasta qualquer com arquivos, que não é exportação anterior', () => {
    const documents = path.join(workspace, 'Documentos')
    mkdirSync(documents)
    writeFileSync(path.join(documents, 'carta.txt'), 'importante')

    expect(buildGameData(project, documents).problems.join(' ')).toContain('Escolha uma pasta vazia')
    expect(readFileSync(path.join(documents, 'carta.txt'), 'utf8')).toBe('importante')
  })

  test('um jogo.json qualquer não autoriza apagar a pasta', () => {
    const notes = path.join(workspace, 'MeuJogo')
    mkdirSync(notes)
    writeFileSync(path.join(notes, 'jogo.json'), '{"ideias": []}')
    writeFileSync(path.join(notes, 'roteiro.txt'), 'importante')

    expect(buildGameData(project, notes).problems.join(' ')).toContain('Escolha uma pasta vazia')
    expect(existsSync(path.join(notes, 'roteiro.txt'))).toBe(true)
  })

  test('um projeto cujo nome começa com dois pontos não engana a conta', () => {
    const tricky = path.join(workspace, '..jogo')
    mkdirSync(path.join(tricky, 'scripts'), { recursive: true })
    writeFileSync(path.join(tricky, 'projeto.json'), '{}')

    expect(buildGameData(tricky, workspace).problems.join(' ')).toContain('contém a pasta do projeto')
    expect(existsSync(path.join(tricky, 'projeto.json'))).toBe(true)
  })
})

describe('o que vem do projeto e não é exportado', () => {
  test('nome de arquivo que o jogo recusaria abrir', () => {
    writeFileSync(path.join(project, 'assets', 'CON.png'), 'png')

    expect(buildGameData(project, path.join(workspace, 'saida')).problems.join(' ')).toContain(
      'assets/CON.png',
    )
  })

  /** Criar link no Windows pode exigir permissão; junção de pasta costuma passar. */
  const canLink = ((): boolean => {
    const probe = mkdtempSync(path.join(os.tmpdir(), 'stealthy-link-'))
    try {
      mkdirSync(path.join(probe, 'alvo'))
      symlinkSync(path.join(probe, 'alvo'), path.join(probe, 'atalho'), 'junction')
      return true
    } catch {
      return false
    } finally {
      rmSync(probe, { recursive: true, force: true })
    }
  })()

  test.skipIf(!canLink)('pasta de assets que é atalho para fora', () => {
    const outside = path.join(workspace, 'fora')
    mkdirSync(outside)
    writeFileSync(path.join(outside, 'id_rsa'), 'segredo')

    rmSync(path.join(project, 'assets'), { recursive: true })
    symlinkSync(outside, path.join(project, 'assets'), 'junction')

    const output = path.join(workspace, 'saida')
    expect(buildGameData(project, output).problems.join(' ')).toContain('assets/ é um atalho')
    expect(existsSync(output)).toBe(false)
  })

  test.skipIf(!canLink)('saída atrás de um atalho quebrado', () => {
    const gone = path.join(workspace, 'sumiu')
    mkdirSync(gone)
    symlinkSync(gone, path.join(workspace, 'quebrado'), 'junction')
    rmSync(gone, { recursive: true })

    const { problems } = buildGameData(project, path.join(workspace, 'quebrado', 'saida'))
    expect(problems.join(' ')).toContain('atrás de um atalho quebrado')
  })

  test.skipIf(!canLink)('saída atrás de um atalho que leva para dentro do projeto', () => {
    symlinkSync(project, path.join(workspace, 'atalho'), 'junction')

    const { problems } = buildGameData(project, path.join(workspace, 'atalho', 'scripts'))
    expect(problems.join(' ')).toContain('fica dentro da pasta do projeto')
    expect(existsSync(heroScript())).toBe(true)
  })
})
