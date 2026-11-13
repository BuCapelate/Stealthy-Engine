import { describe, expect, test } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import layout from '../app/project/layout.json'
import packaging from '../package.json'
import appIds from '../electron/game-app-id.cjs'

import engine from './electron-builder.engine.json'
import { KIT_CODE } from './prepare-packager.mjs'

/**
 * O empacotamento da engine: a configuração própria dela, passada por `--config`.
 *
 * O fato que ordena tudo aqui: com a configuração passada como caminho de arquivo, o
 * electron-builder lê **só** esse arquivo e nem consulta o bloco `build` do `package.json`
 * (`app-builder-lib/out/util/config/load.js:82-88`). Nada do `build` é herdado, e o `build`
 * é do jogo. O que está em jogo quando algo aqui some: a engine instalada sem um arquivo que
 * a casca carrega (janela vazia), instalada para todos os usuários e pedindo administrador,
 * ou com a identidade de um jogo.
 */

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Este arquivo entra no pacote da engine? Mesma regra de `game-packaging.test.ts`. */
function isPackaged(file: string) {
  return engine.files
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
 * Os arquivos do repositório que a casca do editor carrega, seguindo os `require` de uns aos
 * outros. O `preload.cjs` entra à mão porque ele não é requerido: a casca passa o caminho dele
 * ao `BrowserWindow`.
 */
function filesTheEditorShellLoads() {
  const found = new Set<string>()
  const queue = [packaging.main, 'electron/preload.cjs']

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

/** O código sem comentário: o `import()` citado num JSDoc não é um import. */
function withoutComments(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

/**
 * Os arquivos que a casca aponta sem `require`: o `path.join` ou `path.resolve` de `__dirname`
 * com segmentos literais, resolvido a partir da pasta do arquivo que o escreve. É por aqui que passam o
 * `preload.cjs` e o módulo que um `import()` carrega — o `import()` recebe o caminho já montado,
 * então o que se enxerga é o `path.join`, não o `import`.
 */
function filesTheEditorShellPointsAt() {
  const pointed = new Map<string, string>()

  for (const file of filesTheEditorShellLoads()) {
    const source = withoutComments(readFileSync(path.join(root, file), 'utf8'))
    for (const [, segments] of source.matchAll(/path\.(?:join|resolve)\(\s*__dirname\s*,((?:\s*'[^']*'\s*,?)+)\)/g)) {
      const parts = [...segments.matchAll(/'([^']*)'/g)].map((match) => match[1])
      pointed.set(path.posix.join(path.posix.dirname(file), ...parts), file)
    }
  }
  return pointed
}

/** Os arquivos da casca que carregam módulo por `import()`, que o `require` não enxerga. */
function filesWithDynamicImport() {
  return filesTheEditorShellLoads().filter((file) =>
    /\bimport\(/.test(withoutComments(readFileSync(path.join(root, file), 'utf8'))),
  )
}

/**
 * Tudo o que `entries` carregam: os `import` e `require` relativos, recursivos, e os pacotes
 * sem caminho, que viram `node_modules/<pacote>`. O `node:` é do Node e não viaja.
 */
function whatLoads(entries: string[]) {
  const files = new Set<string>()
  const packages = new Set<string>()
  const queue = [...entries]

  while (queue.length > 0) {
    const file = queue.pop() as string
    if (files.has(file)) continue
    files.add(file)

    const source = withoutComments(readFileSync(path.join(root, file), 'utf8'))
    const targets = [
      ...source.matchAll(/\bfrom\s+'([^']+)'/g),
      ...source.matchAll(/\brequire\('([^']+)'\)/g),
    ].map((match) => match[1])

    for (const target of targets) {
      if (target.startsWith('node:')) continue
      if (target.startsWith('.')) queue.push(path.posix.join(path.posix.dirname(file), target))
      else packages.add(target.startsWith('@') ? target.split('/').slice(0, 2).join('/') : target.split('/')[0])
    }
  }
  return { files: [...files], packages: [...packages] }
}

/** Tudo o que a montagem do jogo carrega a partir dos módulos que a casca importa por `import()`. */
function whatTheExportToolLoads() {
  return whatLoads([...filesTheEditorShellPointsAt().keys()].filter((file) => file.endsWith('.mjs')))
}

/** Este caminho viaja no pacote como arquivo do `files` ou como pasta de `extraResources`? */
function isShipped(file: string) {
  return isPackaged(file) || engine.extraResources.some((resource) => resource.from === file)
}

/** O que a casca aponta e **não viaja** no pacote da engine, dito de propósito, com o motivo. */
const KNOWN_GAPS: Record<string, string> = {
  // Só existe em dev (`if (isDev)`): a pasta de dados do Electron do desktop de desenvolvimento.
  '.electron-user-data': 'pasta de dados criada em tempo de execução, só em dev',
}

describe('a configuração da engine não é a do jogo', () => {
  test('o bloco build do package.json segue sendo do jogo', () => {
    // O electron-builder nem o consulta com `--config`, então a engine não pode depender dele
    // nem tê-lo mudado: ele é o que todo jogo exportado lê.
    expect(packaging.build.appId).toBe('com.stealthy.jogo')
    expect(packaging.build.files).toContain('electron/game-*.cjs')
  })

  test('nenhum arquivo de configuração do empacotador na raiz', () => {
    // Só a raiz é procurada sozinha (`load.js:52-55`): um `electron-builder.*` ali seria
    // carregado pelo jogo, que não passa `--config`.
    const strays = readdirSync(root).filter((name) => name.startsWith('electron-builder.'))
    expect(strays).toEqual([])
  })

  test('o appId não é de jogo, e a casca do jogo o recusaria', () => {
    expect(engine.appId.startsWith(appIds.APP_ID_PREFIX)).toBe(false)
    expect(appIds.isSafeAppId(engine.appId)).toBe(false)
  })

  test('o nome e o produto chegam ao app pelo extraMetadata', () => {
    // O `build` é apagado do package.json empacotado (`fileTransformer.js:59`): só o
    // extraMetadata chega ao `app.getName()`.
    expect(engine.extraMetadata.name).toBe(packaging.name)
    expect(engine.extraMetadata.productName).toBe(engine.productName)
    expect(engine.extraMetadata.productName).not.toBe(packaging.build.productName)
    expect(engine.extraMetadata).not.toHaveProperty('main')
  })

  test('o pacote sai fora da pasta dos jogos', () => {
    expect(path.isAbsolute(engine.directories.output)).toBe(false)
    expect(engine.directories.output).not.toMatch(/jogo/i)
  })
})

describe('o que vai dentro do pacote da engine', () => {
  test('tudo o que a casca do editor carrega entra', () => {
    const loaded = filesTheEditorShellLoads()

    // A busca tem de ter achado alguma coisa: uma lista vazia passaria calada.
    expect(loaded).toContain('electron/main.cjs')
    expect(loaded).toContain('electron/editor-site.cjs')
    expect(loaded).toContain('app/project/layout.json')

    for (const file of loaded) expect([file, isPackaged(file)]).toEqual([file, true])
  })

  test('tudo o que a casca aponta por caminho entra, ou é lacuna dita aqui', () => {
    const pointed = filesTheEditorShellPointsAt()

    // O preload é apontado por `path.join(__dirname, 'preload.cjs')`; se a busca não o achar,
    // ela não está enxergando nada e o resto do teste passaria calado.
    expect(pointed.has('electron/preload.cjs')).toBe(true)

    const missing = [...pointed.keys()].filter((file) => !isShipped(file) && !(file in KNOWN_GAPS))
    expect(missing).toEqual([])
  })

  test('tudo o que a montagem do jogo carrega entra, arquivo por arquivo e pacote por pacote', () => {
    const { files, packages } = whatTheExportToolLoads()

    // O grafo tem de ter chegado ao fundo: sem o `typescript` e o arquivo mais distante, a
    // busca parou cedo e o resto do teste passaria calado.
    expect(files).toContain('tools/build-export.mjs')
    expect(files).toContain('tools/game-identity.mjs')
    expect(packages).toContain('typescript')

    for (const file of files) expect([file, isPackaged(file)]).toEqual([file, true])
    for (const name of packages) {
      expect([name, engine.files.includes(`node_modules/${name}/**/*`)]).toEqual([name, true])
    }
  })

  test('as lacunas ditas são reais: a casca ainda aponta para elas e elas seguem fora do pacote', () => {
    const pointed = filesTheEditorShellPointsAt()

    // Lacuna fechada ou apontamento removido sai da lista, em vez de ficar mentindo.
    for (const file of Object.keys(KNOWN_GAPS)) {
      expect([file, pointed.has(file), isPackaged(file)]).toEqual([file, true, false])
    }
  })

  test('módulo carregado por import() é visto pela busca', () => {
    // `project-export.cjs` carrega `tools/build-export.mjs` por `import()` e por `path.join`:
    // o `require` sozinho não o enxergava.
    expect(filesWithDynamicImport()).toContain('electron/project-export.cjs')
    expect(filesTheEditorShellPointsAt().get('tools/build-export.mjs')).toBe(
      'electron/project-export.cjs',
    )
  })

  test('o que o package.json chama de main entra', () => {
    expect(isPackaged(packaging.main)).toBe(true)
  })

  test('as dependências do editor não viajam dentro do pacote', () => {
    expect(engine.files).toContain('!node_modules/**/*')
  })

  test('as páginas vão para a pasta que a casca procura', () => {
    // `site` é o literal do contrato com `electron/editor-site.cjs`, o mesmo do jogo.
    expect(engine.extraResources).toContainEqual({ from: 'out', to: layout.gameSiteFolder })
  })

  test('o kit do empacotador vai para a pasta que a casca instalada lê, vindo da que o prepare monta', () => {
    const main = withoutComments(readFileSync(path.join(root, packaging.main), 'utf8'))
    const installed = main.match(/path\.join\(\s*process\.resourcesPath\s*,\s*'([^']+)'\s*\)/)?.[1]
    const kitName = readFileSync(path.join(root, 'tools/prepare-packager.mjs'), 'utf8').match(
      /const KIT_NAME = '([^']+)'/,
    )?.[1]

    expect(installed).toBeDefined()
    expect(kitName).toBeDefined()
    expect(engine.extraResources).toContainEqual({ from: `dist/${kitName}`, to: installed })
    expect(filesTheEditorShellPointsAt().get(`dist/${kitName}`)).toBe(packaging.main)
  })

  test('o node_modules do kit é item próprio, porque a cópia descarta o da raiz do from', () => {
    const kitName = readFileSync(path.join(root, 'tools/prepare-packager.mjs'), 'utf8').match(
      /const KIT_NAME = '([^']+)'/,
    )?.[1]
    const main = withoutComments(readFileSync(path.join(root, packaging.main), 'utf8'))
    const installed = main.match(/path\.join\(\s*process\.resourcesPath\s*,\s*'([^']+)'\s*\)/)?.[1]

    expect(engine.extraResources).toContainEqual({
      from: `dist/${kitName}/node_modules`,
      to: `${installed}/node_modules`,
    })
  })

  test('o código do kit cobre tudo o que package-game.mjs importa, recursivo', () => {
    const { files } = whatLoads(['tools/package-game.mjs'])

    expect(files).toContain('tools/game-packaging.mjs')
    expect(files).toContain('electron/safe-name.cjs')
    for (const file of files) expect([file, KIT_CODE.includes(file)]).toEqual([file, true])
  })
})

describe('a instalação é por usuário, sem administrador', () => {
  test('o instalador é por usuário e de um clique, declarado e não por omissão', () => {
    // Nada é herdado do `build`, então cada chave tem de estar aqui: a decisão 24 vale para a
    // engine como vale para o jogo, e o padrão do empacotador abriria a página de modo de
    // instalação, que oferece "todos os usuários" e pede administrador.
    expect(engine.nsis.perMachine).toBe(false)
    expect(engine.nsis.oneClick).toBe(true)
  })

  test('o desinstalador e o instalador levam o nome da engine, sem versão', () => {
    expect(engine.nsis.uninstallDisplayName).toBe('${productName}')
    expect(engine.nsis.uninstallDisplayName).not.toContain('${version}')
    expect(engine.nsis.artifactName).toContain('${productName}')
  })

  test('o alvo do Windows é declarado', () => {
    expect(engine.win.target).toContain('nsis')
  })
})

describe('os scripts que empacotam a engine', () => {
  const scripts = packaging.scripts as Record<string, string>

  test.each(['engine:empacotar', 'engine:pasta'])(
    '%s monta o vendor e o site antes de empacotar, com a configuração da engine',
    (name) => {
      const script = scripts[name]
      expect(script).toBeDefined()

      // Sem o vendor, `public/monaco` e `public/blockly` não existem e o `out/` sai sem o
      // editor de código; sem o build, não há `out/` nenhum.
      const vendor = script.indexOf('npm run vendor')
      const build = script.indexOf('npm run build')
      const kit = script.indexOf('node tools/prepare-packager.mjs')
      const packager = script.indexOf('electron-builder')
      expect(vendor).toBeGreaterThanOrEqual(0)
      expect(build).toBeGreaterThan(vendor)
      // Sem o kit refeito, o `empacotador` do pacote leva uma pasta velha ou nenhuma.
      expect(kit).toBeGreaterThan(build)
      expect(packager).toBeGreaterThan(kit)
      expect(script).toContain('--config tools/electron-builder.engine.json')
    },
  )

  test('o build de que o script depende é o do Next', () => {
    expect(scripts.build).toBe('next build')
  })

  test('a prova em pasta não gera instalador', () => {
    expect(scripts['engine:pasta']).toContain('--dir')
    expect(scripts['engine:empacotar']).not.toContain('--dir')
  })
})
