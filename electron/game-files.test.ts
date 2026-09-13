import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import files from './game-files.cjs'

/**
 * A cerca da casca do jogo exportado. O jogo é código de terceiros para quem joga, e
 * esta é a regra que o impede de ler, pela URL, qualquer coisa fora das próprias pastas.
 */

let workspace: string
let folders: { site: string; data: string }
let secret: string

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-jogo-'))
  folders = { site: path.join(workspace, 'site'), data: path.join(workspace, 'dados') }

  mkdirSync(path.join(folders.site, '_next'), { recursive: true })
  mkdirSync(folders.data)
  mkdirSync(path.join(workspace, 'fora'))

  writeFileSync(path.join(folders.site, 'jogo.html'), '<html></html>')
  writeFileSync(path.join(folders.site, '_next', 'pagina.js'), '')
  writeFileSync(path.join(folders.data, 'projeto.json'), '{}')

  secret = path.join(workspace, 'fora', 'segredo.txt')
  writeFileSync(secret, 'nao pode ler')

  // Irmãos das pastas com o nome delas mais `.html`: o candidato que sairia da pasta.
  writeFileSync(path.join(workspace, 'site.html'), 'fora')
  writeFileSync(path.join(workspace, 'dados.html'), 'fora')
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

describe('o que o jogo pode pedir', () => {
  test('a página sem extensão acha o .html do export do Next', () => {
    expect(files.resolveRequest(folders, 'jogo')).toBe(path.join(folders.site, 'jogo.html'))
  })

  test('os pedaços da página e os dados do jogo', () => {
    expect(files.resolveRequest(folders, '_next/pagina.js')).toBe(
      path.join(folders.site, '_next', 'pagina.js'),
    )
    expect(files.resolveRequest(folders, 'dados/projeto.json')).toBe(
      path.join(folders.data, 'projeto.json'),
    )
  })

  test('o que não existe não é servido', () => {
    expect(files.resolveRequest(folders, 'dados/nada.json')).toBeNull()
  })
})

describe('o que não sai das pastas', () => {
  test.each([
    ['subir com ..', '../fora/segredo.txt'],
    ['subir de dentro dos dados', 'dados/../../fora/segredo.txt'],
    ['barra invertida', '..\\fora\\segredo.txt'],
    ['barra invertida depois de dados', 'dados/..\\..\\fora\\segredo.txt'],
  ])('%s', (_, relative) => {
    expect(files.resolveRequest(folders, relative)).toBeNull()
  })

  test('caminho absoluto para outro lugar', () => {
    expect(files.resolveRequest(folders, secret)).toBeNull()
    expect(files.resolveRequest(folders, `dados/${secret}`)).toBeNull()
  })

  test('caminho vazio não vira o .html ao lado da pasta', () => {
    expect(files.resolveRequest(folders, '')).toBeNull()
    expect(files.resolveRequest(folders, 'dados')).toBeNull()
    expect(files.resolveRequest(folders, 'dados/')).toBeNull()
  })

  test('%2e%2e decodificado vira .. e continua preso', () => {
    const relative = files.pathFromUrl('/%2e%2e/fora/segredo.txt')
    expect(relative).toBe('../fora/segredo.txt')
    expect(files.resolveRequest(folders, relative)).toBeNull()
  })

  test('URL que não decodifica é recusada, e não estoura', () => {
    expect(files.pathFromUrl('/%E0%A4%A')).toBeNull()
  })
})
