import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import access from './project-access.cjs'

/**
 * A cerca da pasta do projeto. É o ponto mais sensível do editor: ele executa
 * scripts que vêm dentro de projetos baixados, então esta é a fronteira que segura.
 */

let workspace: string
let root: string
let outside: string

beforeEach(async () => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-'))
  root = path.join(workspace, 'projeto')
  outside = path.join(workspace, 'fora')

  mkdirSync(root)
  mkdirSync(outside)
  writeFileSync(path.join(root, 'projeto.json'), '{"format":1}', 'utf8')
  writeFileSync(path.join(outside, 'segredo.txt'), 'nao pode ler', 'utf8')

  await access.openRoot(root)
})

afterEach(() => {
  access.closeRoot()
  rmSync(workspace, { recursive: true, force: true })
})

/** Roda algo que deveria ser recusado e devolve a mensagem do erro. */
async function refuses(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error('esperava recusa, e a operação passou')
}

describe('dentro da raiz', () => {
  test('lê um arquivo do projeto', async () => {
    expect(await access.readFile('projeto.json')).toBe('{"format":1}')
  })

  test('grava criando as pastas que faltam', async () => {
    await access.writeFile('cenas/fase1.json', '{"format":1}')
    expect(await access.readFile('cenas/fase1.json')).toBe('{"format":1}')
  })

  test('lista os arquivos de uma pasta', async () => {
    await access.writeFile('cenas/fase1.json', '{}')
    await access.writeFile('cenas/fase2.json', '{}')
    expect((await access.list('cenas')).sort()).toEqual(['fase1.json', 'fase2.json'])
  })

  test('pasta que não existe devolve lista vazia, não erro', async () => {
    expect(await access.list('assets')).toEqual([])
  })
})

describe('fora da raiz, tudo é recusado', () => {
  test('caminho subindo com dois pontos', async () => {
    const message = await refuses(() => access.readFile('../fora/segredo.txt'))
    expect(message).toContain('fora da pasta do projeto')
  })

  test('dois pontos no meio do caminho', async () => {
    const message = await refuses(() => access.readFile('cenas/../../fora/segredo.txt'))
    expect(message).toContain('fora da pasta do projeto')
  })

  test('caminho absoluto', async () => {
    const message = await refuses(() => access.readFile(path.join(outside, 'segredo.txt')))
    expect(message).toContain('relativo')
  })

  test('gravar fora também é recusado', async () => {
    const message = await refuses(() => access.writeFile('../fora/invasao.txt', 'oi'))
    expect(message).toContain('fora da pasta do projeto')
  })

  test('a URL de asset passa pelo mesmo guarda', async () => {
    const message = await refuses(() => access.assetFileUrl('../fora/segredo.txt'))
    expect(message).toContain('fora da pasta do projeto')
  })
})

describe('sem projeto aberto', () => {
  test('nada é lido', async () => {
    access.closeRoot()
    expect(await refuses(() => access.readFile('projeto.json'))).toContain('Nenhum projeto aberto')
  })

  test('nada é gravado', async () => {
    access.closeRoot()
    expect(await refuses(() => access.writeFile('a.txt', 'x'))).toContain('Nenhum projeto aberto')
  })
})

describe('caminhos degenerados', () => {
  test('caminho vazio é recusado', async () => {
    expect(await refuses(() => access.readFile(''))).toContain('vazio')
  })

  test('caminho que não é texto é recusado', async () => {
    expect(await refuses(() => access.readFile(null as unknown as string))).toContain('vazio')
  })
})

/**
 * Criar link no Windows costuma exigir permissão extra. A checagem roda ao carregar o
 * arquivo, e não num beforeAll, porque `skipIf` é decidido quando os testes são coletados:
 * num beforeAll ela chegaria tarde e os testes de link seriam pulados sempre.
 */
const canLink = ((): boolean => {
  const probe = mkdtempSync(path.join(os.tmpdir(), 'stealthy-link-'))
  try {
    mkdirSync(path.join(probe, 'target'))
    symlinkSync(path.join(probe, 'target'), path.join(probe, 'link'), 'junction')
    return true
  } catch {
    return false
  } finally {
    // A sonda roda fora de qualquer teste, então erro aqui derruba o arquivo inteiro sem falhar
    // teste nenhum. Apagar pasta com junção dentro dá EPERM no Windows, e `force` só cobre ENOENT.
    try {
      rmSync(probe, { recursive: true, force: true })
    } catch { /* sobra em tmp é inofensiva */ }
  }
})()

describe('link simbólico', () => {
  test.skipIf(!canLink)('ler através de link para fora da raiz é recusado', async () => {
    symlinkSync(outside, path.join(root, 'atalho'), 'junction')

    const message = await refuses(() => access.readFile('atalho/segredo.txt'))
    expect(message).toContain('fora da pasta do projeto')
  })

  test.skipIf(!canLink)('gravar arquivo novo através de link para fora é recusado', async () => {
    symlinkSync(outside, path.join(root, 'atalho'), 'junction')

    // O arquivo nao existe ainda: e o caso em que o realpath do alvo daria ENOENT,
    // e o guarda precisa subir ate a pasta que existe para enxergar a fuga.
    const message = await refuses(() => access.writeFile('atalho/invasao.txt', 'oi'))
    expect(message).toContain('fora da pasta do projeto')
    expect(existsSync(path.join(outside, 'invasao.txt'))).toBe(false)
  })

  test.skipIf(!canLink)('criar pasta nova através de link para fora é recusado', async () => {
    symlinkSync(outside, path.join(root, 'atalho'), 'junction')

    const message = await refuses(() => access.writeFile('atalho/nova/dentro.txt', 'oi'))
    expect(message).toContain('fora da pasta do projeto')
    expect(existsSync(path.join(outside, 'nova'))).toBe(false)
  })

  test.skipIf(!canLink)('link pendurado não vira porta de saída na gravação', async () => {
    // O alvo do link ainda NAO existe. realpath devolve ENOENT igual a um caminho que
    // falta, e tratar os dois do mesmo jeito faria a gravacao seguir o link para fora.
    // Usa junction porque symlink de arquivo exige privilegio no Windows.
    const escape = path.join(outside, 'ainda-nao-existe')
    symlinkSync(escape, path.join(root, 'atalho'), 'junction')

    const message = await refuses(() => access.writeFile('atalho/invasao.txt', 'oi'))
    expect(message).toContain('fora da pasta do projeto')
    expect(existsSync(escape)).toBe(false)
  })
})

describe('nomes que o sistema interpreta de outro jeito', () => {
  test('nome reservado do Windows é recusado, em qualquer sistema', async () => {
    expect(await refuses(() => access.writeFile('NUL', 'texto'))).toContain('reserva')
    expect(await refuses(() => access.readFile('cenas/COM1'))).toContain('reserva')
  })

  test('fluxo alternativo com dois-pontos é recusado', async () => {
    expect(await refuses(() => access.writeFile('projeto.json:oculto', 'x'))).toContain(
      'não vale em nome de arquivo',
    )
  })

  test('ponto ou espaço no fim é recusado', async () => {
    expect(await refuses(() => access.readFile('projeto.json '))).toContain('espaço')
    expect(await refuses(() => access.readFile('projeto.json.'))).toContain('ponto')
  })

  test('caractere nulo é recusado em pt-BR, não com o erro do Node', async () => {
    expect(await refuses(() => access.readFile('projeto\0.json'))).toContain('invisível')
  })

  test('nome comum com hífen e espaço no meio continua passando', async () => {
    await access.writeFile('assets/meu sprite-2.png', 'x')
    expect(await access.list('assets')).toEqual(['meu sprite-2.png'])
  })

  test('caminho através de um arquivo dá erro em pt-BR, não o do Node', async () => {
    // Windows e Linux relatam isto com códigos diferentes; o que importa é a frase.
    const message = await refuses(() => access.readFile('projeto.json/dentro.txt'))
    expect(message).toMatch(/nao pasta|nao existe no projeto/)
    expect(message).not.toContain('ENOTDIR')
    expect(message).not.toContain('ENOENT')
  })

  test('arquivo que não existe é dito em pt-BR, com o nome', async () => {
    const message = await refuses(() => access.readFile('cenas/fase9.json'))
    expect(message).toContain('cenas/fase9.json')
    expect(message).toContain('nao existe no projeto')
  })
})
