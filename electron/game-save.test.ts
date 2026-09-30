import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import fs, {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import save from './game-save.cjs'

/**
 * O save do jogo exportado. O que se protege aqui é o progresso de quem joga: ele não pode
 * sumir por uma pasta travada, um arquivo estragado ou uma gravação interrompida.
 */

let workspace: string
let beside: string
let user: string

/** O arquivo de um writer com pasta; o sem pasta tem teste próprio. */
function fileOf(writer: { file: string | null }): string {
  if (writer.file === null) throw new Error('Writer sem pasta, onde se esperava uma.')
  return writer.file
}

type DiskCall = 'readFileSync' | 'statSync' | 'renameSync' | 'copyFileSync' | 'writeFileSync'

/**
 * Faz uma chamada de `fs` lançar com `code` só quando `matches` aceita os argumentos, e chama
 * a original nos outros casos: o `rmSync` do workspace e o `existsSync` do nome livre passam
 * pelo mesmo objeto e não podem ver a falha.
 */
function failWhen(call: DiskCall, code: string, matches: (args: unknown[]) => boolean) {
  const original = fs[call] as unknown as (...args: unknown[]) => unknown
  return vi.spyOn(fs, call).mockImplementation(((...args: unknown[]) => {
    if (matches(args)) throw Object.assign(new Error(`${code} simulado`), { code })
    return original.apply(fs, args)
  }) as never)
}

/** A leitura do save da pasta falha uma vez, e o writer fica marcado como "não lido". */
function markByFailedRead(writer: ReturnType<typeof save.createSaveWriter>, folder: string) {
  const file = path.join(folder, 'save.json')
  const locked = failWhen('readFileSync', 'EBUSY', ([target]) => target === file)
  expect(save.readLatestSave(writer, folder, folder)).toBe('{}')
  locked.mockRestore()
}

function corruptCopiesIn(folder: string): string[] {
  if (!existsSync(folder)) return []
  return readdirSync(folder).filter((name) => name.startsWith('save.corrompido'))
}

/** Os temporários de gravação que sobraram na pasta, qualquer que seja o nome deles. */
function temporariesIn(folder: string): string[] {
  if (!existsSync(folder)) return []
  return readdirSync(folder).filter((name) => name.endsWith('.tmp'))
}

function hasLogged(log: { mock: { calls: unknown[][] } }, ...parts: string[]): boolean {
  return log.mock.calls.some(([message]) => parts.every((part) => String(message).includes(part)))
}

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-save-'))
  beside = path.join(workspace, 'jogo')
  user = path.join(workspace, 'usuario', 'Meu Jogo')
  mkdirSync(beside)
})

afterEach(() => {
  // Antes da limpeza: um espião de fs que sobrasse chegaria ao rmSync e ao próximo teste.
  vi.restoreAllMocks()
  // vi.restoreAllMocks() não desliga temporizador falso: sem isto, o teste que usa
  // vi.useFakeTimers() vazaria o timer falso para os testes seguintes deste arquivo.
  vi.useRealTimers()
  rmSync(workspace, { recursive: true, force: true })
})

describe('onde o save mora', () => {
  test('ao lado do executável, quando dá para gravar lá', () => {
    expect(save.chooseSaveFolder(beside, user)).toBe(beside)
    expect(existsSync(user)).toBe(false)
  })

  test('na pasta do usuário, quando ao lado do executável não dá', () => {
    // Um "diretório" dentro de um arquivo: nenhum sistema deixa criar nada ali, e é o jeito
    // de simular a pasta travada sem depender de permissão do sistema.
    const locked = path.join(workspace, 'arquivo.txt', 'jogo')
    writeFileSync(path.join(workspace, 'arquivo.txt'), '')

    expect(save.chooseSaveFolder(locked, user)).toBe(user)
    expect(existsSync(user)).toBe(true)
  })

  test('jogo instalado grava na pasta do usuário, porque desinstalar apaga a pasta dele', () => {
    writeFileSync(path.join(beside, 'Uninstall Meu Jogo.exe'), '')

    expect(save.chooseSaveFolder(beside, user)).toBe(user)
  })

  test('nem a pasta do usuário pode ser criada: não derruba o jogo, e o save fica na memória', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    writeFileSync(path.join(workspace, 'arquivo.txt'), '')
    const lockedBeside = path.join(workspace, 'arquivo.txt', 'jogo')
    const lockedUser = path.join(workspace, 'arquivo.txt', 'usuario', 'Meu Jogo')

    expect(save.chooseSaveFolder(lockedBeside, lockedUser)).toBeNull()
    expect(quiet).toHaveBeenCalledTimes(1)
    expect(quiet.mock.calls[0][0]).toContain('Não deu para criar a pasta do save')
    expect(quiet.mock.calls[0][0]).toContain(lockedUser)
  })
})

describe('ler', () => {
  test('sem save, o jogo começa do zero', () => {
    expect(save.readSave(beside, beside)).toBe('{}')
  })

  test('o save guardado volta', () => {
    writeFileSync(path.join(beside, 'save.json'), '{"recorde":12}')
    expect(save.readSave(beside, beside)).toBe('{"recorde":12}')
  })

  test.each([
    ['JSON quebrado', '{"recorde":'],
    ['lista em vez de objeto', '[1,2]'],
    ['texto solto', '"oi"'],
  ])('%s: guardado à parte, e o jogo começa do zero', (_, text) => {
    writeFileSync(path.join(beside, 'save.json'), text)

    expect(save.readSave(beside, beside)).toBe('{}')
    expect(readFileSync(path.join(beside, 'save.corrompido.json'), 'utf8')).toBe(text)
    expect(existsSync(path.join(beside, 'save.json'))).toBe(false)
  })

  test('um segundo save estragado não cobre o primeiro posto de lado', () => {
    writeFileSync(path.join(beside, 'save.json'), '{quebrado 1')
    save.readSave(beside, beside)
    writeFileSync(path.join(beside, 'save.json'), '{quebrado 2')
    save.readSave(beside, beside)

    expect(readFileSync(path.join(beside, 'save.corrompido.json'), 'utf8')).toBe('{quebrado 1')
    expect(readFileSync(path.join(beside, 'save.corrompido-2.json'), 'utf8')).toBe('{quebrado 2')
  })

  test('save grande demais é tratado como estragado', () => {
    writeFileSync(path.join(beside, 'save.json'), `{"x":"${'a'.repeat(save.MAX_SAVE_BYTES)}"}`)

    expect(save.readSave(beside, beside)).toBe('{}')
    expect(existsSync(path.join(beside, 'save.corrompido.json'))).toBe(true)
  })

  test('save com BOM, como o Bloco de Notas grava, volta sem o BOM e não é posto de lado', () => {
    writeFileSync(path.join(beside, 'save.json'), '\uFEFF{"recorde":3}')

    expect(save.readSave(beside, beside)).toBe('{"recorde":3}')
    expect(existsSync(path.join(beside, 'save.corrompido.json'))).toBe(false)
  })

  test('save estragado numa pasta onde não dá para pôr de lado: começa do zero sem lançar', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":')
    failWhen('renameSync', 'EPERM', ([, target]) =>
      path.basename(String(target)).startsWith('save.corrompido'),
    )

    let text: string | undefined
    expect(() => {
      text = save.readSave(beside, beside)
    }).not.toThrow()
    expect(text).toBe('{}')
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":')
    expect(corruptCopiesIn(beside)).toEqual([])
  })

  test.each([
    ['statSync', 'EBUSY'],
    ['readFileSync', 'EPERM'],
  ] as const)(
    'save da pasta do usuário que não deu para ler (%s): fica onde está, e não vale o de lá',
    (call, code) => {
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
      writeFileSync(path.join(beside, 'save.json'), '{"fase":3}')
      mkdirSync(user, { recursive: true })
      const file = path.join(user, 'save.json')
      writeFileSync(file, '{"fase":5}')
      const locked = failWhen(call, code, ([target]) => target === file)

      expect(save.readSave(user, beside)).toBe('{}')
      expect(hasLogged(quiet, file, code)).toBe(true)
      locked.mockRestore()
      expect(readFileSync(file, 'utf8')).toBe('{"fase":5}')
      expect(corruptCopiesIn(user)).toEqual([])
      expect(corruptCopiesIn(beside)).toEqual([])
    },
  )

  test('pasta travada e usuário ainda sem save: vale o progresso ao lado do executável', () => {
    writeFileSync(path.join(beside, 'save.json'), '{"fase":3}')
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside)).toBe('{"fase":3}')
  })

  test('com save na pasta do usuário, é ele que vale', () => {
    writeFileSync(path.join(beside, 'save.json'), '{"fase":3}')
    mkdirSync(user, { recursive: true })
    writeFileSync(path.join(user, 'save.json'), '{"fase":5}')

    expect(save.readSave(user, beside)).toBe('{"fase":5}')
  })
})

describe('a pasta que os jogos dividiam antes de cada um ter a sua', () => {
  /** A pasta antiga, irmã da deste jogo: as duas vivem dentro da pasta do usuário. */
  function sharedFolder(text: string | null): string {
    const folder = path.join(workspace, 'usuario', 'Jogo Stealthy')
    mkdirSync(folder, { recursive: true })
    if (text !== null) writeFileSync(path.join(folder, 'save.json'), text)
    return folder
  }

  /** A marca de save migrado, que fica na pasta antiga ao lado do save dela. */
  function markFile(folder: string): string {
    return path.join(folder, 'save.migrado.json')
  }

  test('pasta nova sem save: vale o progresso da pasta antiga', () => {
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{"fase":7}')
  })

  test('depois da primeira gravação, só a pasta nova vale, e a antiga fica intacta', () => {
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    const writer = save.createSaveWriter(user, 60_000)

    writer.write('{"fase":8}')
    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":8}')
    expect(readFileSync(path.join(user, 'save.json'), 'utf8')).toBe('{"fase":8}')
    expect(readdirSync(shared)).toEqual(['save.json'])
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')
  })

  test('save estragado na pasta antiga não é posto de lado: lá nada é criado nem renomeado', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{quebrado')
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{}')
    expect(readdirSync(shared)).toEqual(['save.json'])
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{quebrado')
    expect(corruptCopiesIn(user)).toEqual([])
    expect(quiet).not.toHaveBeenCalled()
  })

  test('pasta antiga que nem existe não derruba nada, e não é criada', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const missing = path.join(workspace, 'usuario', 'Jogo Que Nunca Existiu')
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, missing)).toBe('{}')
    expect(existsSync(missing)).toBe(false)
    expect(quiet).not.toHaveBeenCalled()
  })

  test('o save ao lado do executável continua valendo antes do da pasta antiga', () => {
    const shared = sharedFolder('{"fase":7}')
    writeFileSync(path.join(beside, 'save.json'), '{"fase":3}')
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{"fase":3}')
  })

  test('jogo em pasta não herda o save da pasta antiga', () => {
    const shared = sharedFolder('{"fase":7}')

    expect(save.readSave(beside, beside, undefined, shared)).toBe('{}')
    expect(readdirSync(shared)).toEqual(['save.json'])
  })

  test('abriu e fechou sem gravar: a pasta antiga não fica marcada, e o próximo jogo ainda herda', () => {
    const shared = sharedFolder('{"fase":7}')
    const other = path.join(workspace, 'usuario', 'Outro Jogo')
    mkdirSync(user, { recursive: true })
    mkdirSync(other, { recursive: true })

    // O jogador abriu o jogo, viu o menu e fechou: nada chegou à pasta própria, então ninguém
    // levou o save de lá, e reivindicá-lo trancaria os outros jogos fora de um save sem dono.
    const writer = save.createSaveWriter(user, 60_000)
    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    expect(writer.flush()).toBe(true)

    expect(existsSync(markFile(shared))).toBe(false)
    expect(readdirSync(shared)).toEqual(['save.json'])
    expect(existsSync(path.join(user, 'save.json'))).toBe(false)

    const otherWriter = save.createSaveWriter(other, 60_000)
    expect(save.readLatestSave(otherWriter, other, beside, shared)).toBe('{"fase":7}')
  })

  test('a marca aparece depois da primeira gravação na pasta do jogo, e o segundo começa do zero', () => {
    const shared = sharedFolder('{"fase":7}')
    const other = path.join(workspace, 'usuario', 'Outro Jogo')
    mkdirSync(user, { recursive: true })
    mkdirSync(other, { recursive: true })
    const writer = save.createSaveWriter(user, 60_000)

    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    expect(existsSync(markFile(shared))).toBe(false)

    writer.write('{"fase":8}')
    expect(writer.flush()).toBe(true)

    const mark = JSON.parse(readFileSync(markFile(shared), 'utf8'))
    expect(mark.migratedTo).toBe(path.basename(user))
    // A marca diz para quem o save foi, e nunca o que havia dentro dele.
    expect(readFileSync(markFile(shared), 'utf8')).not.toContain('fase')
    expect(readdirSync(shared).sort()).toEqual(['save.json', 'save.migrado.json'])
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')

    expect(save.readSave(other, beside, undefined, shared)).toBe('{}')
  })

  test('a marca não leva caminho nenhum dentro, só o nome da pasta de quem levou', () => {
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    const writer = save.createSaveWriter(user, 60_000)

    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    writer.write('{"fase":8}')
    expect(writer.flush()).toBe(true)

    // Outros jogos leem esta pasta: um caminho aqui contaria a eles o nome de usuário do
    // sistema e que jogos há nele. O JSON escapa a barra invertida, então a comparação é com
    // os valores de dentro da marca, e não com o texto do arquivo.
    const mark = JSON.parse(readFileSync(markFile(shared), 'utf8'))
    expect(Object.keys(mark).sort()).toEqual(['at', 'migratedTo'])
    expect(Object.values(mark).some((value) => String(value).includes(path.sep))).toBe(false)
    expect(mark.migratedTo).toBe('Meu Jogo')
  })

  test('a marca da versão anterior, com o caminho dentro, segue sendo do dono dela', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })

    // Três campos, como gravava a versão que ainda guardava o caminho absoluto. Quem diz de
    // quem a marca é sempre foi o `migratedTo`, e o conteúdo dele não mudou: quem levou o save
    // na versão antiga continua se reconhecendo, em vez de começar do zero numa atualização.
    const old =
      '{"migratedTo":"Meu Jogo","folder":"C:\\\\Users\\\\alguem\\\\AppData\\\\Roaming\\\\Meu Jogo","at":"2026-01-01T00:00:00.000Z"}'
    writeFileSync(markFile(shared), old)

    expect(save.readSave(user, beside, undefined, shared)).toBe('{"fase":7}')
    expect(readFileSync(markFile(shared), 'utf8')).toBe(old)
    expect(quiet).not.toHaveBeenCalled()
  })

  test('o jogo que levou o save segue lendo de lá, e não reescreve a marca', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    const writer = save.createSaveWriter(user, 60_000)

    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    writer.write('{"fase":8}')
    expect(writer.flush()).toBe(true)
    const mark = readFileSync(markFile(shared), 'utf8')

    // O save da pasta própria sumiu, e o jogo volta a herdar de lá, porque a marca é dele.
    rmSync(path.join(user, 'save.json'))
    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    writer.write('{"fase":9}')
    expect(writer.flush()).toBe(true)

    expect(readFileSync(markFile(shared), 'utf8')).toBe(mark)
    expect(quiet).not.toHaveBeenCalled()
    expect(readdirSync(shared).sort()).toEqual(['save.json', 'save.migrado.json'])
  })

  test('outro jogo chegou primeiro à marca: o aviso diz isso, e a marca dele fica', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    const writer = save.createSaveWriter(user, 60_000)

    // Os dois jogos abriram juntos: nenhum viu marca ao ler, e o outro gravou primeiro.
    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    const existing = '{"migratedTo":"Outro Jogo"}'
    writeFileSync(markFile(shared), existing)

    writer.write('{"fase":8}')
    expect(writer.flush()).toBe(true)

    expect(
      hasLogged(quiet, 'Não deu para marcar o save migrado', markFile(shared), 'chegou primeiro'),
    ).toBe(true)
    expect(readFileSync(markFile(shared), 'utf8')).toBe(existing)
    expect(readFileSync(path.join(user, 'save.json'), 'utf8')).toBe('{"fase":8}')
  })

  test('com a marca de outro jogo, começa do zero e o save antigo continua intacto', () => {
    const shared = sharedFolder('{"fase":7}')
    const existing = '{"migratedTo":"com.stealthy.jogo.outro-1a2b3c4d"}'
    writeFileSync(markFile(shared), existing)
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{}')
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')
    expect(readFileSync(markFile(shared), 'utf8')).toBe(existing)
    expect(readdirSync(shared).sort()).toEqual(['save.json', 'save.migrado.json'])
  })

  test('marca que não diz para quem o save foi conta como de outro jogo: começa do zero', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    const existing = '{"at":"2026-09-24T12:00:00.000Z"}'
    writeFileSync(markFile(shared), existing)
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{}')
    expect(quiet).not.toHaveBeenCalled()
    expect(readFileSync(markFile(shared), 'utf8')).toBe(existing)
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')
  })

  test('marca grande demais conta como de outro jogo, e não vai inteira para a memória', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    const huge = `{"migratedTo":"Meu Jogo","x":"${'a'.repeat(save.MAX_SAVE_BYTES)}"}`
    writeFileSync(markFile(shared), huge)
    mkdirSync(user, { recursive: true })
    const reads = vi.spyOn(fs, 'readFileSync')

    expect(save.readSave(user, beside, undefined, shared)).toBe('{}')
    expect(reads.mock.calls.some(([target]) => target === markFile(shared))).toBe(false)
    expect(quiet).not.toHaveBeenCalled()
    expect(readFileSync(markFile(shared), 'utf8')).toBe(huge)
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')
  })

  test('marca que não deu para ler conta como de outro jogo: começa do zero, avisa, e fica', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    const existing = '{"migratedTo":"Meu Jog'
    writeFileSync(markFile(shared), existing)
    mkdirSync(user, { recursive: true })

    let text: string | undefined
    expect(() => {
      text = save.readSave(user, beside, undefined, shared)
    }).not.toThrow()
    expect(text).toBe('{}')
    expect(hasLogged(quiet, 'Não deu para ler a marca de save migrado', markFile(shared))).toBe(
      true,
    )
    expect(readFileSync(markFile(shared), 'utf8')).toBe(existing)
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')
  })

  test('marca que não deu para gravar: o progresso herdado fica guardado mesmo assim', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    const writer = save.createSaveWriter(user, 60_000)

    expect(save.readLatestSave(writer, user, beside, shared)).toBe('{"fase":7}')
    failWhen('writeFileSync', 'EPERM', ([target]) => target === markFile(shared))

    writer.write('{"fase":8}')
    expect(() => {
      expect(writer.flush()).toBe(true)
    }).not.toThrow()
    expect(hasLogged(quiet, 'Não deu para marcar o save migrado', markFile(shared), 'EPERM')).toBe(
      true,
    )
    expect(readFileSync(path.join(user, 'save.json'), 'utf8')).toBe('{"fase":8}')
    expect(readdirSync(shared)).toEqual(['save.json'])
    expect(readFileSync(path.join(shared, 'save.json'), 'utf8')).toBe('{"fase":7}')
  })

  test('writer sem pasta: a reivindicação não deixa marca, porque nada chega ao disco', () => {
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    const writer = save.createSaveWriter(null, 60_000)

    // `readLatestSave` nunca junta as duas coisas, mas `readSave` e `createSaveWriter` são
    // exportados e dá para chamá-los assim. Com o save só na memória, marcar diria que este
    // jogo levou um progresso que nenhum disco tem.
    const text = save.readSave(user, beside, undefined, shared, writer.claimSharedSave)
    expect(text).toBe('{"fase":7}')

    writer.write('{"fase":8}')
    expect(writer.flush()).toBe(false)
    expect(writer.pendingText).toBe('{"fase":8}')
    expect(existsSync(markFile(shared))).toBe(false)
    expect(readdirSync(shared)).toEqual(['save.json'])
  })

  test('sem migração não há marca: a pasta própria já tinha save', () => {
    const shared = sharedFolder('{"fase":7}')
    mkdirSync(user, { recursive: true })
    writeFileSync(path.join(user, 'save.json'), '{"fase":9}')

    expect(save.readSave(user, beside, undefined, shared)).toBe('{"fase":9}')
    expect(existsSync(markFile(shared))).toBe(false)
    expect(readdirSync(shared)).toEqual(['save.json'])
  })

  test('sem migração não há marca: a pasta antiga não tem save', () => {
    const shared = sharedFolder(null)
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{}')
    expect(existsSync(markFile(shared))).toBe(false)
    expect(readdirSync(shared)).toEqual([])
  })

  test('sem migração não há marca: o save de lá está estragado', () => {
    const shared = sharedFolder('{quebrado')
    mkdirSync(user, { recursive: true })

    expect(save.readSave(user, beside, undefined, shared)).toBe('{}')
    expect(existsSync(markFile(shared))).toBe(false)
    expect(readdirSync(shared)).toEqual(['save.json'])
  })
})

describe('gravar', () => {
  test('pedidos seguidos viram uma gravação só, com o último', () => {
    const writer = save.createSaveWriter(beside, 60_000)

    writer.write('{"recorde":1}')
    writer.write('{"recorde":2}')
    expect(existsSync(fileOf(writer))).toBe(false)

    writer.flush()
    expect(readFileSync(fileOf(writer), 'utf8')).toBe('{"recorde":2}')
    expect(temporariesIn(beside)).toEqual([])
  })

  test('o temporário leva o pid, para duas cópias do jogo não gravarem no mesmo arquivo', () => {
    const writer = save.createSaveWriter(beside, 60_000)
    const writes = vi.spyOn(fs, 'writeFileSync')

    writer.write('{"recorde":3}')
    expect(writer.flush()).toBe(true)

    // Prova indireta: o mesmo processo sempre repete o pid, então o que se confere é que ele
    // está no nome, e não que dois writers daqui usem temporários diferentes.
    const temporary = String(writes.mock.calls[0][0])
    expect(temporary.startsWith(`${fileOf(writer)}.`)).toBe(true)
    expect(temporary).toContain(String(process.pid))
    expect(temporary.endsWith('.tmp')).toBe(true)
    expect(temporariesIn(beside)).toEqual([])
  })

  test('grava sozinho depois da espera', () => {
    vi.useFakeTimers()
    const writer = save.createSaveWriter(beside)
    writer.write('{"recorde":7}')

    vi.advanceTimersByTime(499)
    expect(existsSync(fileOf(writer))).toBe(false)

    vi.advanceTimersByTime(1)
    expect(readFileSync(fileOf(writer), 'utf8')).toBe('{"recorde":7}')
  })

  test('disco que falha não derruba o jogo, e a gravação fica para a próxima tentativa', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const gone = path.join(workspace, 'pendrive')
    mkdirSync(gone)
    const writer = save.createSaveWriter(gone, 60_000)

    // O pendrive saiu com o jogo aberto.
    rmSync(gone, { recursive: true })
    writer.write('{"recorde":9}')
    expect(writer.flush()).toBe(false)
    expect(quiet.mock.calls[0][0]).toContain('Não deu para gravar o save')

    // Voltou: a gravação que ficou pendente chega ao disco, sem temporário sobrando.
    mkdirSync(gone)
    expect(writer.flush()).toBe(true)
    expect(readFileSync(fileOf(writer), 'utf8')).toBe('{"recorde":9}')
    expect(temporariesIn(gone)).toEqual([])
  })

  test('flush sem pedido não cria arquivo', () => {
    const writer = save.createSaveWriter(beside)
    writer.flush()

    expect(existsSync(fileOf(writer))).toBe(false)
  })

  test.each([
    ['JSON quebrado', '{"a":'],
    ['lista', '[1]'],
    ['não é texto', 42],
    ['grande demais', `{"x":"${'a'.repeat(1024 * 1024)}"}`],
  ])('%s é recusado, e o save anterior fica', (_, text) => {
    writeFileSync(path.join(beside, 'save.json'), '{"recorde":1}')
    const writer = save.createSaveWriter(beside, 60_000)

    expect(() => writer.write(text as string)).toThrow('O save recusado')
    writer.flush()
    expect(readFileSync(fileOf(writer), 'utf8')).toBe('{"recorde":1}')
  })
})

describe('ler o mais novo', () => {
  test('gravação que falhou: a leitura devolve o pedido pendente, não o disco mais velho', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    writeFileSync(path.join(beside, 'save.json'), '{"recorde":1}')
    const writer = save.createSaveWriter(user, 60_000)

    mkdirSync(user, { recursive: true })
    rmSync(user, { recursive: true })
    writer.write('{"recorde":9}')
    expect(save.readLatestSave(writer, user, beside)).toBe('{"recorde":9}')

    mkdirSync(user, { recursive: true })
    expect(writer.flush()).toBe(true)
    expect(readFileSync(path.join(user, 'save.json'), 'utf8')).toBe('{"recorde":9}')
  })

  test('com pasta, grava o pedido em espera antes e relê o disco', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":1}')
    const writer = save.createSaveWriter(beside, 60_000)

    expect(save.readLatestSave(writer, beside, beside)).toBe('{"recorde":1}')

    writer.write('{"recorde":2}')
    expect(save.readLatestSave(writer, beside, beside)).toBe('{"recorde":2}')
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":2}')
  })

  test('sem pasta, o save vive na memória, sem lançar e sem encher o log', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    writeFileSync(path.join(beside, 'save.json'), '{"fase":3}')
    const writer = save.createSaveWriter(null, 60_000)
    expect(writer.file).toBeNull()

    expect(save.readLatestSave(writer, null, beside)).toBe('{"fase":3}')

    writer.write('{"fase":4}')
    expect(writer.flush()).toBe(false)
    expect(writer.flush()).toBe(false)
    expect(quiet).not.toHaveBeenCalled()
    expect(save.readLatestSave(writer, null, beside)).toBe('{"fase":4}')
    expect(readFileSync(path.join(beside, 'save.json'), 'utf8')).toBe('{"fase":3}')
    expect(existsSync(user)).toBe(false)
  })
})

describe('save que não deu para ler', () => {
  test('uma leitura que dá certo depois não tira a marca: o save bom é copiado antes de ser coberto', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":5}')
    const writer = save.createSaveWriter(beside, 60_000)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    markByFailedRead(writer, beside)
    expect(save.readLatestSave(writer, beside, beside)).toBe('{"recorde":5}')

    writer.write('{"recorde":1}')
    writer.flush()
    expect(readFileSync(path.join(beside, 'save.corrompido.json'), 'utf8')).toBe('{"recorde":5}')
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":1}')
  })

  test('a troca do temporário que falha seguidas vezes não repete a cópia', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":5}')
    const writer = save.createSaveWriter(beside, 60_000)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    markByFailedRead(writer, beside)

    const swap = failWhen(
      'renameSync',
      'EBUSY',
      ([source]) => source === `${file}.${process.pid}.tmp`,
    )
    writer.write('{"recorde":1}')
    expect(writer.flush()).toBe(false)
    expect(writer.flush()).toBe(false)
    expect(corruptCopiesIn(beside)).toEqual(['save.corrompido.json'])

    swap.mockRestore()
    expect(writer.flush()).toBe(true)
    expect(corruptCopiesIn(beside)).toEqual(['save.corrompido.json'])
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":1}')
  })

  test('a cópia que falha não deixa gravar por cima, e o pedido fica na memória', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":5}')
    const writer = save.createSaveWriter(beside, 60_000)
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    markByFailedRead(writer, beside)
    quiet.mockClear()

    failWhen('copyFileSync', 'EBUSY', ([source]) => source === file)
    writer.write('{"recorde":1}')
    expect(writer.flush()).toBe(false)
    expect(hasLogged(quiet, file, 'EBUSY')).toBe(true)
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":5}')
    expect(writer.pendingText).toBe('{"recorde":1}')
    expect(save.readLatestSave(writer, beside, beside)).toBe('{"recorde":1}')
  })

  test('o save que sumiu antes da cópia não impede a gravação', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":5}')
    const writer = save.createSaveWriter(beside, 60_000)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    markByFailedRead(writer, beside)

    rmSync(file)
    writer.write('{"recorde":1}')
    expect(writer.flush()).toBe(true)
    expect(corruptCopiesIn(beside)).toEqual([])
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":1}')
  })

  test('flush sem pedido não copia, mesmo com a marca', () => {
    const file = path.join(beside, 'save.json')
    writeFileSync(file, '{"recorde":5}')
    const writer = save.createSaveWriter(beside, 60_000)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    markByFailedRead(writer, beside)

    expect(writer.flush()).toBe(true)
    expect(corruptCopiesIn(beside)).toEqual([])
    expect(readFileSync(file, 'utf8')).toBe('{"recorde":5}')
  })

  test('o save ao lado do executável que não deu para ler não marca o writer da pasta do usuário', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const copies = vi.spyOn(fs, 'copyFileSync')

    // Controle positivo: a contagem abaixo só vale se o espião alcança a cópia do .cjs.
    const alone = path.join(workspace, 'sozinho')
    mkdirSync(alone)
    const aloneFile = path.join(alone, 'save.json')
    writeFileSync(aloneFile, '{"recorde":5}')
    const aloneWriter = save.createSaveWriter(alone, 60_000)
    const aloneLocked = failWhen('readFileSync', 'EBUSY', ([target]) => target === aloneFile)
    expect(save.readLatestSave(aloneWriter, alone, alone)).toBe('{}')
    aloneLocked.mockRestore()
    aloneWriter.write('{"recorde":1}')
    expect(aloneWriter.flush()).toBe(true)
    expect(copies).toHaveBeenCalledTimes(1)
    expect(existsSync(path.join(alone, 'save.corrompido.json'))).toBe(true)

    copies.mockClear()
    const besideFile = path.join(beside, 'save.json')
    writeFileSync(besideFile, '{"fase":3}')
    mkdirSync(user, { recursive: true })
    failWhen('readFileSync', 'EBUSY', ([target]) => target === besideFile)
    const writer = save.createSaveWriter(user, 60_000)

    expect(save.readLatestSave(writer, user, beside)).toBe('{}')
    writer.write('{"recorde":1}')
    expect(writer.flush()).toBe(true)
    expect(readFileSync(path.join(user, 'save.json'), 'utf8')).toBe('{"recorde":1}')
    expect(corruptCopiesIn(user)).toEqual([])
    expect(corruptCopiesIn(beside)).toEqual([])
    expect(copies).toHaveBeenCalledTimes(0)
  })
})
