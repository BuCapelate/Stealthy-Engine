import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import layout from '../app/project/layout.json'
import packaging from '../package.json'

import { gameIdentity } from './game-identity.mjs'
import { gameBuilderConfig, resolveGameIcon } from './game-packaging.mjs'

/**
 * O empacotamento de um jogo, dos dois lados: o bloco `build` do `package.json`, que vale
 * para todo jogo, e a configuração deste jogo, que vai por cima dele.
 *
 * O que está em jogo quando algo aqui muda sem ninguém ver: o jogo sai com o nome da
 * engine, dois jogos instalados dividem a mesma pasta, ou o pacote sai sem um arquivo que a
 * casca carrega — e nada disso aparece antes da máquina de quem joga.
 */

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

const build = packaging.build

/**
 * Este arquivo entra no pacote? Só os padrões que incluem contam; os que começam por `!`
 * tiram, e não cobrem nada. Um `*` casa com qualquer coisa que não seja barra, que é o
 * único curinga dos padrões positivos daqui — glob de verdade é do empacotador.
 */
function isPackaged(file: string) {
  return build.files
    .filter((pattern) => !pattern.startsWith('!'))
    .some((pattern) => {
      const source = pattern
        .split('*')
        .map((piece) => piece.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]*')
      return new RegExp(`^${source}$`).test(file)
    })
}

/**
 * Os arquivos do repositório que a casca do jogo carrega, seguindo os `require` de uns
 * aos outros. O `game-preload.cjs` entra na lista à mão porque ele não é requerido: a
 * casca passa o caminho dele ao `BrowserWindow`, e uma busca por `require` não o veria.
 */
function filesTheShellLoads() {
  const found = new Set<string>()
  const queue = ['electron/game-main.cjs', 'electron/game-preload.cjs']

  while (queue.length > 0) {
    const file = queue.pop() as string
    if (found.has(file)) continue
    found.add(file)

    const source = readFileSync(path.join(root, file), 'utf8')
    for (const [, target] of source.matchAll(/require\('(\.[^']+)'\)/g)) {
      queue.push(path.posix.join(path.posix.dirname(file), target))
    }
  }
  return [...found]
}

describe('o bloco build, que vale para todo jogo', () => {
  test('sai instalador e pasta no Windows, e .tar.gz no Linux', () => {
    expect(build.win.target).toContain('nsis')
    expect(build.win.target).toContain('dir')
    expect(build.linux.target).toContain('tar.gz')
  })

  test('o instalador é por usuário, sem pedir administrador', () => {
    // A decisão 24 pede instalação por usuário. Com `oneClick: false` o instalador mostra a
    // página de modo de instalação, que oferece "todos os usuários" e aí pede administrador;
    // com `oneClick: true` ele instala em `%LOCALAPPDATA%\Programs` e não pergunta nada.
    expect(build.nsis.perMachine).toBe(false)
    expect(build.nsis.oneClick).toBe(true)
  })

  test('o nome do desinstalador é o do jogo, e não carrega a versão da engine', () => {
    // O padrão do electron-builder é "${productName} ${version}", e a versão ali seria a
    // do `package.json` da engine, que nada tem a ver com a do jogo.
    expect(build.nsis.uninstallDisplayName).toBe('${productName}')
    expect(build.nsis.uninstallDisplayName).not.toContain('${version}')
  })

  test('o nome do instalador e do .tar.gz sai do jogo, não do nome do pacote', () => {
    expect(build.nsis.artifactName).toContain('${productName}')
    // O padrão do Linux é "${name}-${version}", e `name` é o da engine.
    expect(build.linux.artifactName).toContain('${productName}')
    expect(build.linux.artifactName).not.toContain('${name}')
  })

  test('tudo o que a casca do jogo carrega entra no pacote', () => {
    const loaded = filesTheShellLoads()

    // A busca tem de ter achado alguma coisa: uma lista vazia passaria calada.
    expect(loaded).toContain('electron/game-main.cjs')
    expect(loaded).toContain('app/project/layout.json')

    for (const file of loaded) expect([file, isPackaged(file)]).toEqual([file, true])
  })

  test('a casca do editor e os canais de disco dela ficam de fora', () => {
    for (const file of ['electron/main.cjs', 'electron/preload.cjs', 'electron/project-access.cjs']) {
      expect([file, isPackaged(file)]).toEqual([file, false])
    }
  })

  test('as dependências do editor não viajam dentro do jogo', () => {
    // O empacotador copia a árvore de produção por conta própria, e só os padrões
    // negativos de `files` a seguram: sem este, o Next, o React e o Monaco iriam junto.
    expect(build.files).toContain('!node_modules/**/*')
  })
})

describe('a configuração deste jogo, que vai por cima do bloco build', () => {
  const identity = gameIdentity({ name: 'Pega Moedas' })
  const config = gameBuilderConfig({
    identity,
    siteDir: 'dist/jogo/site',
    dataDir: 'dist/jogo/dados',
    outDir: 'dist/jogo/pacote',
  })

  test('o nome que quem joga vê chega ao app pelo extraMetadata', () => {
    // O bloco `build` é apagado do package.json empacotado, então `build.productName`
    // nunca chega ao `app.getName()`. Só o extraMetadata chega.
    expect(config.extraMetadata.productName).toBe(identity.productName)
    expect(config.productName).toBe(identity.productName)
  })

  test('o jogo empacotado abre pela casca dele, e não pela do editor', () => {
    expect(config.extraMetadata.main).toBe('electron/game-main.cjs')
    expect(config.extraMetadata.main).not.toBe(packaging.main)
  })

  test('dois jogos não dividem identidade, pasta de instalação nem executável', () => {
    const outro = gameBuilderConfig({
      identity: gameIdentity({ name: 'Fuga do Porão' }),
      siteDir: 'dist/jogo/site',
      dataDir: 'dist/jogo/dados',
      outDir: 'dist/jogo/pacote',
    })

    expect(outro.appId).not.toBe(config.appId)
    // O `name` é de onde saem a pasta do instalador e o executável do Linux.
    expect(outro.extraMetadata.name).not.toBe(config.extraMetadata.name)
    expect(config.extraMetadata.name).toBe(identity.id)
    expect(config.linux.executableName).toBe(identity.id)
  })

  test('o site e os dados vão para onde a casca do jogo os procura', () => {
    expect(config.extraResources.map((entry) => entry.to)).toEqual([
      layout.gameSiteFolder,
      layout.gameDataFolder,
    ])
    for (const entry of config.extraResources) expect(path.isAbsolute(entry.from)).toBe(true)
    expect(path.isAbsolute(config.directories.output)).toBe(true)
  })

  test('o pacote do Linux passa pelo conserto da permissão de execução', () => {
    // O `.tar.gz` sai do Windows, onde o bit não existe. Sem este gancho o jogo chegaria a
    // quem baixa sem permissão de execução, e o único sintoma seria "Permission denied".
    expect(typeof config.afterAllArtifactBuild).toBe('function')
  })

  test('o conserto procura o mesmo executável que o empacotador cria', () => {
    // Um tar vazio: o conserto não acha o executável e reclama do nome que procurou. Se o
    // gancho e o `executableName` divergissem, ele procuraria um arquivo que não existe e
    // derrubaria todo empacotamento de Linux.
    const workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-empacotar-'))
    const archive = path.join(workspace, 'jogo.tar.gz')
    writeFileSync(archive, gzipSync(Buffer.alloc(1024)))

    try {
      expect(() => config.afterAllArtifactBuild({ artifactPaths: [archive] })).toThrow(
        config.linux.executableName,
      )
    } finally {
      rmSync(workspace, { recursive: true, force: true })
    }
  })

  test('não repete lista que o bloco build já tem, porque o empacotador soma as duas', () => {
    // `deepAssign` concatena array em vez de trocar: repetir `files` ou `target` aqui
    // daria a soma dos dois, e não o que este jogo pediu.
    expect(config).not.toHaveProperty('files')
    expect(config).not.toHaveProperty('win')
    expect(config.linux).not.toHaveProperty('target')
  })

  test('jogo sem ícone próprio sai sem a chave icon, que é o que leva ao ícone padrão', () => {
    // A chave **ausente** é o padrão: com ela presente e vazia o empacotador trataria o valor
    // como caminho. É `platformPackager.js:655` que cai no ícone padrão do Electron.
    expect(config).not.toHaveProperty('icon')
  })
})

/**
 * O ícone do jogo, do `projeto.json` até o empacotador.
 *
 * O campo é **nome de arquivo**, nunca caminho: quem resolve é esta função, para
 * `<projeto>/assets/<icon>`. O que está em jogo quando algo aqui afrouxa: um `projeto.json`
 * vindo de outra pessoa levando o empacotamento a ler arquivo de fora da pasta do projeto, e
 * um ícone pequeno derrubando o build minutos adentro com `ERR_ICON_TOO_SMALL` em inglês.
 */
describe('o ícone do jogo', () => {
  let workspace: string
  let project: string

  beforeEach(() => {
    workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-icone-'))
    project = path.join(workspace, 'meu-jogo')
    mkdirSync(path.join(project, layout.folders.assets), { recursive: true })
  })

  afterEach(() => {
    try {
      rmSync(workspace, { recursive: true, force: true })
    } catch {
      /* junção dentro da pasta dá EPERM no Windows, e sobra em tmp é inofensiva */
    }
  })

  /** Um PNG de verdade até o IHDR, que é de onde o tamanho é lido. */
  function pngOf(size: number) {
    const head = Buffer.alloc(24)
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(head, 0)
    head.writeUInt32BE(13, 8)
    head.write('IHDR', 12, 'ascii')
    head.writeUInt32BE(size, 16)
    head.writeUInt32BE(size, 20)
    return head
  }

  /** Um `.ico` com uma imagem só: o cabeçalho e uma entrada do diretório. */
  function icoOf(size: number) {
    const buffer = Buffer.alloc(6 + 16)
    buffer.writeUInt16LE(1, 2)
    buffer.writeUInt16LE(1, 4)
    // 256 é gravado como 0: é o maior lado que cabe num byte do formato.
    buffer[6] = size % 256
    buffer[7] = size % 256
    return buffer
  }

  const writeAsset = (name: string, content: Buffer | string) => {
    const file = path.join(project, layout.folders.assets, name)
    writeFileSync(file, content)
    return file
  }

  test('projeto sem ícone não vira problema nenhum, e segue exportando', () => {
    for (const nothing of [undefined, null, '']) {
      expect(resolveGameIcon(project, nothing)).toEqual({ iconFile: null, problem: null })
    }
  })

  test('um PNG grande o bastante resolve para assets/, e chega ao empacotador', () => {
    const file = writeAsset('heroi.png', pngOf(512))

    const { iconFile, problem } = resolveGameIcon(project, 'heroi.png')

    expect(problem).toBeNull()
    expect(iconFile).toBe(file)
    // Absoluto, e não relativo: é assim que `resolveSourceFile` o usa direto, em vez de
    // juntá-lo às raízes do empacotador e procurar o arquivo em outro lugar.
    expect(path.isAbsolute(iconFile as string)).toBe(true)

    const config = gameBuilderConfig({
      identity: gameIdentity({ name: 'Pega Moedas' }),
      siteDir: 'dist/jogo/site',
      dataDir: 'dist/jogo/dados',
      outDir: 'dist/jogo/pacote',
      iconFile,
    })
    expect(config.icon).toBe(file)
  })

  test('ícone pequeno é recusado antes do build, com o tamanho e o que fazer', () => {
    // Este é o caso comum, e não a borda: ícone de jogo 2D costuma ser pequeno. Sem a
    // conferência aqui, o empacotador morria minutos adentro com `ERR_ICON_TOO_SMALL`, em
    // inglês, e sem dizer qual arquivo.
    const file = writeAsset('heroi.png', pngOf(64))

    const { iconFile, problem } = resolveGameIcon(project, 'heroi.png')

    expect(iconFile).toBeNull()
    expect(problem).toContain(file)
    expect(problem).toContain('64x64')
    expect(problem).toContain('256x256')
    expect(problem).toContain('ícone padrão')
  })

  test('um .ico de 256 serve, e um de 32 não', () => {
    writeAsset('jogo.ico', icoOf(256))
    expect(resolveGameIcon(project, 'jogo.ico').problem).toBeNull()

    writeAsset('pequeno.ico', icoOf(32))
    expect(resolveGameIcon(project, 'pequeno.ico').problem).toContain('32x32')
  })

  test('ícone que não está na pasta é aviso com o caminho, e não erro do empacotador', () => {
    // O formato garante que o **nome** é seguro, não que o arquivo está lá.
    const { iconFile, problem } = resolveGameIcon(project, 'nao-existe.png')

    expect(iconFile).toBeNull()
    expect(problem).toContain(path.join(project, layout.folders.assets, 'nao-existe.png'))
    expect(problem).toContain('não está lá')
  })

  test('arquivo com extensão de imagem que não é imagem é recusado pelo conteúdo', () => {
    writeAsset('falso.png', 'isto é texto, não um PNG')

    expect(resolveGameIcon(project, 'falso.png').problem).toContain('não é uma imagem PNG')
  })

  test('extensão que o conversor não lê é recusada dizendo quais valem', () => {
    writeAsset('heroi.bmp', pngOf(512))

    const { iconFile, problem } = resolveGameIcon(project, 'heroi.bmp')

    expect(iconFile).toBeNull()
    expect(problem).toContain('.png')
    expect(problem).toContain('.ico')
  })

  test('nome que é caminho é recusado pela regra de nome, e não por sorte', () => {
    // O `asSafeName` do leitor de projeto já recusa isso, mas o `projeto.json` pode ter sido
    // editado à mão depois, e esta é a borda de disco. Um ícone de fora viajaria para dentro
    // do jogo distribuído — e o caminho absoluto é usado pelo empacotador sem mais perguntas.
    //
    // A frase conferida é a **da regra de nome**, e não um `iconFile` nulo qualquer: quase
    // todo caminho destes também daria "não está lá", então um teste que só olhasse o nulo
    // passaria com a regra de nome desligada. O alvo existente abaixo é a outra metade da
    // prova — sem a regra, aquele caminho resolveria de verdade.
    const outside = path.join(workspace, 'fora')
    mkdirSync(outside)
    writeFileSync(path.join(outside, 'segredo.png'), pngOf(512))

    // De `<projeto>/assets`, dois níveis acima levam ao arquivo que acabou de ser criado.
    const reaches = path.join('..', '..', 'fora', 'segredo.png')
    expect(path.join(project, layout.folders.assets, reaches)).toBe(path.join(outside, 'segredo.png'))

    for (const name of [
      reaches,
      '../fora/segredo.png',
      '..\\fora\\segredo.png',
      path.join(outside, 'segredo.png'),
      'C:\\Windows\\icone.png',
      '/etc/icone.png',
      '..',
    ]) {
      const { iconFile, problem } = resolveGameIcon(project, name)
      expect([name, iconFile]).toEqual([name, null])
      expect([name, problem]).toEqual([name, expect.stringContaining('não serve como nome de arquivo')])
    }
  })

  test('campo que não é texto é recusado, em vez de virar caminho estranho', () => {
    for (const wrong of [7, true, { name: 'heroi.png' }, ['heroi.png']]) {
      const { iconFile, problem } = resolveGameIcon(project, wrong)
      expect(iconFile).toBeNull()
      expect(problem).toContain(layout.folders.assets)
    }
  })

  /** Criar link no Windows pode exigir permissão; junção de pasta costuma passar. */
  const canLink = ((): boolean => {
    const probe = mkdtempSync(path.join(os.tmpdir(), 'stealthy-icone-link-'))
    try {
      mkdirSync(path.join(probe, 'alvo'))
      symlinkSync(path.join(probe, 'alvo'), path.join(probe, 'atalho'), 'junction')
      return true
    } catch {
      return false
    } finally {
      // A sonda roda fora de qualquer teste: erro aqui derrubaria o arquivo inteiro sem
      // falhar teste nenhum. Apagar pasta com junção dentro dá EPERM no Windows.
      try {
        rmSync(probe, { recursive: true, force: true })
      } catch {
        /* sobra em tmp é inofensiva */
      }
    }
  })()

  test.skipIf(!canLink)('ícone que é atalho para fora do projeto é recusado', () => {
    // O nome passa pela regra — não tem separador nenhum —, e o atalho é que leva para fora.
    // Seguir o atalho poria no executável distribuído uma imagem de outro lugar do disco.
    const outside = path.join(workspace, 'fora')
    mkdirSync(outside)
    symlinkSync(outside, path.join(project, layout.folders.assets, 'heroi.png'), 'junction')

    const { iconFile, problem } = resolveGameIcon(project, 'heroi.png')

    expect(iconFile).toBeNull()
    expect(problem).toContain('atalho')
  })
})
