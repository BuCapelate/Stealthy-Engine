import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

import {
  EXECUTABLE_MODE,
  executableBitFixer,
  fixExecutableBits,
  needsExecutableBit,
} from './linux-executable-bit.mjs'

/**
 * A permissão de execução dentro do `.tar.gz` do Linux. O pacote é montado no Windows, onde
 * o bit não existe, então o único lugar em que ele pode ser posto é o cabeçalho do tar — e
 * um cabeçalho remendado errado, com a soma de conferência velha, faz o `tar` do Linux
 * recusar o pacote inteiro. Os dois lados são conferidos aqui.
 *
 * O tar deste arquivo é escrito à mão, campo por campo, de propósito: se o teste lesse o
 * cabeçalho pelo mesmo código que o módulo, os dois errariam o mesmo deslocamento juntos.
 */

const BLOCK = 512
const EXECUTABLE = 'meu-jogo'
const DEFAULT_MODE = 0o644

/** Um número num campo do cabeçalho ustar: octal com zeros à esquerda, espaço e nulo. */
function octal(value: number, size: number) {
  return `${value.toString(8).padStart(size - 2, '0')} \0`
}

/** Um bloco de cabeçalho tar, com a soma de conferência que o formato exige. */
function header(name: string, { size = 0, mode = DEFAULT_MODE, type = '0' } = {}) {
  const block = Buffer.alloc(BLOCK)
  block.write(name, 0, 100, 'utf8')
  block.write(octal(mode, 8), 100, 8, 'ascii')
  block.write(octal(0, 8), 108, 8, 'ascii')
  block.write(octal(0, 8), 116, 8, 'ascii')
  block.write(octal(size, 12), 124, 12, 'ascii')
  block.write(octal(0, 12), 136, 12, 'ascii')
  block.write('        ', 148, 8, 'ascii')
  block.write(type, 156, 1, 'ascii')
  block.write('ustar\x0000', 257, 8, 'ascii')

  let sum = 0
  for (const byte of block) sum += byte
  block.write(octal(sum, 8), 148, 8, 'ascii')
  return block
}

/** O conteúdo de uma entrada, completado até fechar o bloco. */
function padded(body: Buffer) {
  return Buffer.concat([body, Buffer.alloc((BLOCK - (body.length % BLOCK)) % BLOCK)])
}

function file(name: string, content: string, mode = DEFAULT_MODE) {
  const body = Buffer.from(content, 'utf8')
  return Buffer.concat([header(name, { size: body.length, mode }), padded(body)])
}

function folder(name: string) {
  return header(`${name}/`, { mode: 0o755, type: '5' })
}

/**
 * O cabeçalho estendido que o tar põe na frente de um arquivo cujo caminho não cabe nos 100
 * bytes do campo de nome. O registro é `<tamanho> path=<valor>\n`, e o tamanho conta a si mesmo.
 */
function extendedHeader(name: string, fullPath: string) {
  const rest = ` path=${fullPath}\n`
  let length = rest.length + 1
  while (String(length).length + rest.length !== length) length = String(length).length + rest.length

  const body = Buffer.from(`${length}${rest}`, 'utf8')
  return Buffer.concat([header(name, { size: body.length, type: 'x' }), padded(body)])
}

function tarball(entries: Buffer[]) {
  return Buffer.concat([...entries, Buffer.alloc(BLOCK * 2)])
}

/** As entradas de um tar, lidas de volta por um segundo leitor do formato. */
function entriesOf(archive: Buffer) {
  const entries: { name: string; mode: number; type: string; checksumIsValid: boolean }[] = []
  let offset = 0

  while (offset + BLOCK <= archive.length) {
    const block = archive.subarray(offset, offset + BLOCK)
    if (block.every((byte) => byte === 0)) break

    const field = (start: number, size: number) =>
      block
        .subarray(start, start + size)
        .toString('utf8')
        .split('\0')[0]
        .trim()

    let sum = 0
    for (let index = 0; index < BLOCK; index += 1) {
      sum += index >= 148 && index < 156 ? 0x20 : block[index]
    }

    const size = Number.parseInt(field(124, 12), 8)
    entries.push({
      name: field(0, 100),
      mode: Number.parseInt(field(100, 8), 8),
      type: String.fromCharCode(block[156]),
      checksumIsValid: sum === Number.parseInt(field(148, 8), 8),
    })

    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK
  }

  return entries
}

function modesOf(archive: Buffer) {
  return new Map(entriesOf(archive).map((entry) => [entry.name, entry.mode]))
}

/** O pacote que o empacotador produziria a partir do Windows: tudo 0o644. */
function windowsTarball() {
  return tarball([
    folder(EXECUTABLE),
    file(`${EXECUTABLE}/${EXECUTABLE}`, 'ELF'),
    file(`${EXECUTABLE}/chrome-sandbox`, 'ELF'),
    file(`${EXECUTABLE}/chrome_crashpad_handler`, 'ELF'),
    file(`${EXECUTABLE}/libEGL.so`, 'ELF'),
    file(`${EXECUTABLE}/resources/dados/jogo.json`, '{}'),
  ])
}

let workspace: string
let archivePath: string

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-pacote-'))
  archivePath = path.join(workspace, 'Meu Jogo.tar.gz')
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

describe('quem precisa de permissão de execução', () => {
  test('o executável do jogo e os programas que o Electron dispara', () => {
    expect(needsExecutableBit(`${EXECUTABLE}/${EXECUTABLE}`, EXECUTABLE)).toBe(true)
    expect(needsExecutableBit(`./${EXECUTABLE}/chrome-sandbox`, EXECUTABLE)).toBe(true)
    expect(needsExecutableBit(`${EXECUTABLE}/chrome_crashpad_handler`, EXECUTABLE)).toBe(true)
  })

  test('biblioteca e conteúdo do jogo ficam sem o bit', () => {
    // `.so` é carregada por `dlopen`, que pede leitura e não execução.
    expect(needsExecutableBit(`${EXECUTABLE}/libEGL.so`, EXECUTABLE)).toBe(false)
    expect(needsExecutableBit(`${EXECUTABLE}/resources/dados/jogo.json`, EXECUTABLE)).toBe(false)
    // Um dado com o mesmo nome do executável não ganha o bit por coincidência.
    expect(needsExecutableBit(`${EXECUTABLE}/resources/dados/${EXECUTABLE}`, EXECUTABLE)).toBe(false)
  })
})

describe('o conserto dentro do .tar.gz', () => {
  test('o executável e os programas do Electron saem executáveis, e o resto fica como estava', () => {
    const before = windowsTarball()
    writeFileSync(archivePath, gzipSync(before))

    // O pacote que o Windows produz não tem um único arquivo executável.
    for (const entry of entriesOf(before)) {
      if (entry.type === '0') expect([entry.name, entry.mode]).toEqual([entry.name, DEFAULT_MODE])
    }

    const { fixed, problems } = fixExecutableBits(archivePath, { executableName: EXECUTABLE })
    expect(problems).toEqual([])
    expect(fixed).toEqual([
      `${EXECUTABLE}/${EXECUTABLE}`,
      `${EXECUTABLE}/chrome-sandbox`,
      `${EXECUTABLE}/chrome_crashpad_handler`,
    ])

    const modes = modesOf(gunzipSync(readFileSync(archivePath)))
    expect(modes.get(`${EXECUTABLE}/${EXECUTABLE}`)).toBe(EXECUTABLE_MODE)
    expect(modes.get(`${EXECUTABLE}/chrome-sandbox`)).toBe(EXECUTABLE_MODE)
    expect(modes.get(`${EXECUTABLE}/chrome_crashpad_handler`)).toBe(EXECUTABLE_MODE)
    expect(modes.get(`${EXECUTABLE}/libEGL.so`)).toBe(DEFAULT_MODE)
    expect(modes.get(`${EXECUTABLE}/resources/dados/jogo.json`)).toBe(DEFAULT_MODE)
  })

  test('a soma de conferência de cada cabeçalho continua válida', () => {
    // Sem recalculá-la, o `tar` do Linux recusa o pacote inteiro com "checksum error" — e
    // o remendo teria trocado um jogo que não roda por um pacote que nem abre.
    writeFileSync(archivePath, gzipSync(windowsTarball()))
    fixExecutableBits(archivePath, { executableName: EXECUTABLE })

    for (const entry of entriesOf(gunzipSync(readFileSync(archivePath)))) {
      expect([entry.name, entry.checksumIsValid]).toEqual([entry.name, true])
    }
  })

  test('só o modo e a soma mudam; o resto do pacote sai byte a byte igual', () => {
    const before = windowsTarball()
    writeFileSync(archivePath, gzipSync(before))
    fixExecutableBits(archivePath, { executableName: EXECUTABLE })

    const after = gunzipSync(readFileSync(archivePath))
    expect(after.length).toBe(before.length)

    const changed: number[] = []
    for (let index = 0; index < before.length; index += 1) {
      if (before[index] !== after[index]) changed.push(index % BLOCK)
    }

    expect(changed.length).toBeGreaterThan(0)
    for (const spot of changed) {
      const isModeOrChecksum = (spot >= 100 && spot < 108) || (spot >= 148 && spot < 156)
      expect([spot, isModeOrChecksum]).toEqual([spot, true])
    }
  })

  test('arquivo de caminho longo não desalinha a caminhada pelo pacote', () => {
    // O cabeçalho estendido traz um corpo próprio; pular menos do que ele ocupa faria o
    // leitor cair no meio do conteúdo e nunca chegar ao executável.
    const longPath = `${EXECUTABLE}/resources/site/_next/static/chunks/${'a'.repeat(120)}.js`
    writeFileSync(
      archivePath,
      gzipSync(
        tarball([
          extendedHeader(`${EXECUTABLE}/pedaco.js`, longPath),
          file(`${EXECUTABLE}/pedaco.js`, 'x'.repeat(700)),
          file(`${EXECUTABLE}/${EXECUTABLE}`, 'ELF'),
        ]),
      ),
    )

    const { fixed, problems } = fixExecutableBits(archivePath, { executableName: EXECUTABLE })
    expect(problems).toEqual([])
    expect(fixed).toEqual([`${EXECUTABLE}/${EXECUTABLE}`])

    const modes = modesOf(gunzipSync(readFileSync(archivePath)))
    expect(modes.get(`${EXECUTABLE}/${EXECUTABLE}`)).toBe(EXECUTABLE_MODE)
    // O pedaço do site tem o caminho declarado pelo cabeçalho estendido, e não é executável.
    expect(modes.get(`${EXECUTABLE}/pedaco.js`)).toBe(DEFAULT_MODE)
  })

  test('pacote sem o executável é recusado, e o arquivo fica como estava', () => {
    const before = gzipSync(tarball([file(`${EXECUTABLE}/libEGL.so`, 'ELF')]))
    writeFileSync(archivePath, before)

    const { fixed, problems } = fixExecutableBits(archivePath, { executableName: EXECUTABLE })
    expect(fixed).toEqual([])
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(EXECUTABLE)
    expect(problems[0]).toContain(archivePath)
    expect(readFileSync(archivePath).equals(before)).toBe(true)
  })

  test('o que não é um pacote é recusado com o caminho na mensagem', () => {
    writeFileSync(archivePath, 'isto não é um .tar.gz')

    const { problems } = fixExecutableBits(archivePath, { executableName: EXECUTABLE })
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(archivePath)
  })
})

describe('o gancho do empacotador', () => {
  test('conserta o pacote do Linux e não toca no instalador do Windows', () => {
    const installer = path.join(workspace, 'Meu Jogo Instalador.exe')
    writeFileSync(archivePath, gzipSync(windowsTarball()))
    writeFileSync(installer, 'MZ')

    const fixer = executableBitFixer({ executableName: EXECUTABLE })
    expect(fixer({ artifactPaths: [installer, archivePath] })).toEqual([])

    expect(modesOf(gunzipSync(readFileSync(archivePath))).get(`${EXECUTABLE}/${EXECUTABLE}`)).toBe(
      EXECUTABLE_MODE,
    )
    expect(readFileSync(installer, 'utf8')).toBe('MZ')
  })

  test('derruba o empacotamento quando o pacote do Linux não pôde ser consertado', () => {
    // Falhar alto é o ponto: um `.tar.gz` sem permissão de execução sai do tamanho certo e
    // só não roda na máquina de quem baixou, onde ninguém tem como descobrir o porquê.
    writeFileSync(archivePath, gzipSync(tarball([file(`${EXECUTABLE}/libEGL.so`, 'ELF')])))

    const fixer = executableBitFixer({ executableName: EXECUTABLE })
    expect(() => fixer({ artifactPaths: [archivePath] })).toThrow(EXECUTABLE)
  })
})
