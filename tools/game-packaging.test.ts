import { describe, expect, test } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import layout from '../app/project/layout.json'
import packaging from '../package.json'

import { gameIdentity } from './game-identity.mjs'
import { gameBuilderConfig } from './game-packaging.mjs'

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
})
