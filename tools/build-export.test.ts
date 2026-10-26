import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import layout from '../app/project/layout.json'
import gameFiles from '../electron/game-files.cjs'
import gameSite from '../electron/game-site.cjs'

import { EDITOR_ONLY, SITE_SOURCE, buildExportFolder, isEditorOnly } from './build-export.mjs'

/**
 * A montagem da pasta do jogo exportado. Dois pontos sensíveis: o que fica de fora do site,
 * porque o que vazar só aparece no pacote de quem joga, e o que é apagado da pasta de saída,
 * porque ela é escolhida numa caixa de diálogo e pode ser a pasta errada.
 */

let workspace: string
let project: string
let site: string

/** As três formas em que cada tela sai do `next build`: a pasta, o `.html` e o `.txt`. */
const routeFiles = (name: string) => [name, `${name}.html`, `${name}.txt`]

/**
 * Os arquivos soltos da raiz do `out/` deste repositório. Não são todos os da raiz: as telas
 * entram pelo laço da `EDITOR_ONLY` logo abaixo, e lá cada uma ganha as três formas, inclusive a
 * pasta — que o `index` e o `404` não têm no `out/` de verdade, e é de graça provar que o filtro
 * também as tiraria.
 *
 * Quem cobra que esta forma continua sendo a do `out/` de verdade é o `describe` da raiz real,
 * mais abaixo. Esta lista aqui é só a fonte do `out/` de mentira.
 */
const SITE_ROOT_FILES = [
  'jogo.html',
  'jogo.txt',
  'index.html',
  'index.txt',
  '404.html',
  '__next.__PAGE__.txt',
  '__next._full.txt',
  '__next._tree.txt',
]

/**
 * O que a raiz da pasta `site` montada **deve** ter, dito à mão: é a lista que alguém precisa
 * revisar quando o `next build` passar a escrever outro arquivo na raiz do `out/`.
 *
 * Escrita fora da `EDITOR_ONLY` de propósito. Conferir a montagem percorrendo a própria
 * `EDITOR_ONLY` só prova o que a lista já diz, e foi assim que a tela inicial da engine — com
 * botão para a rota `/exemplo`, que a montagem remove — viajou dentro do jogo até a auditoria.
 */
const SITE_KEEPS = ['_next', 'jogo', 'jogo.html', 'jogo.txt', layout.exportMarker]

/**
 * O que a raiz do `out/` tem e **não pode** chegar ao jogo, entrada por entrada, com o nome que
 * o `next build` escreve. À mão pelo mesmo motivo da `SITE_KEEPS`: é a lista que diz o que se
 * quer, e o `describe` da raiz real, mais abaixo, cobra o filtro contra ela.
 *
 * Os três `__next.*.txt` entraram por defeito achado na auditoria, e a versão anterior deste
 * arquivo os listava como coisa que fica, dizendo que eram texto que ninguém abre. Eram o
 * payload da rota `/`: levam o texto da tela de desenvolvimento da engine e o link para
 * `/exemplo`, rota que a montagem remove. Como a casca serve qualquer arquivo de dentro da
 * pasta, `stealthy-game://jogo/__next._full.txt` abria esse texto no jogo distribuído.
 */
const SITE_DROPS = [
  // Pastas de `public/` que o Next copia verbatim, e são 24 dos 30 MB do `out/`.
  'monaco',
  'blockly',
  'types',
  // As telas da engine, cada uma nas três formas em que o Next a escreve.
  'editor',
  'editor.html',
  'editor.txt',
  'exemplo',
  'exemplo.html',
  'exemplo.txt',
  '_not-found',
  '_not-found.html',
  '_not-found.txt',
  // A tela inicial é a de desenvolvimento da engine. O `404.html` sai porque ninguém o usa: quem
  // responde o que não existe é o protocolo da casca, com a frase dele.
  'index.html',
  'index.txt',
  '404.html',
  // O payload do roteador para a rota `/`: aquela mesma tela, em texto.
  '__next.__PAGE__.txt',
  '__next._full.txt',
  '__next._tree.txt',
]

/** Um `out/` de mentira com a mesma forma do de verdade, telas do editor incluídas. */
function fakeSite(folder: string) {
  mkdirSync(folder, { recursive: true })

  for (const file of SITE_ROOT_FILES) {
    writeFileSync(path.join(folder, file), file)
  }
  // A forma do `out/jogo` de verdade: dois payloads soltos e a pasta do segmento com o
  // `__PAGE__` dentro. São os `__next.*` de que a página do jogo depende, e estão fora da raiz —
  // é por isso que o filtro dos `__next.*` da raiz pode existir sem levá-los embora.
  mkdirSync(path.join(folder, 'jogo', '__next.jogo'), { recursive: true })
  writeFileSync(path.join(folder, 'jogo', '__next._full.txt'), 'rsc do jogo')
  writeFileSync(path.join(folder, 'jogo', '__next._tree.txt'), 'arvore do jogo')
  writeFileSync(path.join(folder, 'jogo', '__next.jogo', '__PAGE__.txt'), 'rsc da pagina')

  mkdirSync(path.join(folder, '_next', 'static', 'chunks'), { recursive: true })
  writeFileSync(path.join(folder, '_next', 'static', 'chunks', 'app.js'), 'compartilhado')

  // Uma pasta chamada como uma tela, lá no fundo do `_next`: o filtro vale só na raiz, e
  // tirá-la daqui levaria embora um pedaço de que o jogo depende.
  mkdirSync(path.join(folder, '_next', 'static', 'editor'))
  writeFileSync(path.join(folder, '_next', 'static', 'editor', 'pedaco.js'), 'do jogo também')

  for (const name of EDITOR_ONLY) {
    mkdirSync(path.join(folder, name))
    writeFileSync(path.join(folder, name, 'grande.js'), 'x'.repeat(1000))
    writeFileSync(path.join(folder, `${name}.html`), 'tela')
    writeFileSync(path.join(folder, `${name}.txt`), 'tela')
  }
}

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-exportar-pasta-'))
  project = path.join(workspace, 'meu-jogo')
  site = path.join(workspace, 'out')

  mkdirSync(path.join(project, 'scripts'), { recursive: true })
  mkdirSync(path.join(project, 'cenas'))
  mkdirSync(path.join(project, 'assets'))

  writeFileSync(path.join(project, 'projeto.json'), '{ "name": "Pega Moedas" }')
  writeFileSync(path.join(project, 'cenas', 'fase1.json'), '{}')
  writeFileSync(path.join(project, 'assets', 'heroi.png'), 'png')
  writeFileSync(
    path.join(project, 'scripts', 'Heroi.ts'),
    `import { Entity } from 'stealthy'\nexport default class Heroi extends Entity {}\n`,
  )

  fakeSite(site)
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

const exportTo = (folder: string, options: { semearId?: boolean } = {}) =>
  buildExportFolder(project, path.join(workspace, folder), { siteDir: site, ...options })

describe('o que a pasta montada leva', () => {
  test('a raiz do site montado é exatamente a lista escrita à mão, e nada mais', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    // A fonte tinha muito mais: sem esta linha, a igualdade de baixo passaria com um `out/` que
    // nem tem tela de editor, e não provaria que alguma coisa foi deixada para trás.
    expect(readdirSync(site).length).toBeGreaterThan(SITE_KEEPS.length)
    expect(readdirSync(path.join(output, layout.gameSiteFolder)).sort()).toEqual([...SITE_KEEPS].sort())
  })

  test('cada tela do editor sai nas três formas em que o Next a escreve', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    for (const name of EDITOR_ONLY) {
      for (const entry of routeFiles(name)) {
        // A fonte tinha: sem esta linha, o teste passaria com um `out/` vazio e não provaria nada.
        expect(existsSync(path.join(site, entry))).toBe(true)
        expect(existsSync(path.join(output, layout.gameSiteFolder, entry))).toBe(false)
      }
    }
  })

  test('a tela inicial da engine e o 404 do Next não viajam dentro do jogo', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    for (const entry of ['index.html', 'index.txt', '404.html']) {
      expect(existsSync(path.join(site, entry))).toBe(true)
      expect(existsSync(path.join(output, layout.gameSiteFolder, entry))).toBe(false)
    }

    // A casca só navega para a página do jogo (`isGamePage`), mas o pedido de arquivo é servido
    // pelo nome: quem pedir a raiz ou o /index não pode achar a tela de desenvolvimento da engine.
    const inGame = (page: string) => gameFiles.findFile(path.join(output, layout.gameSiteFolder), page)
    expect(inGame('index')).toBeNull()
    expect(inGame('404')).toBeNull()
  })

  test('o payload do roteador para a rota / também não viaja: é a mesma tela, em texto', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    const inGame = (page: string) => gameFiles.findFile(path.join(output, layout.gameSiteFolder), page)

    for (const entry of ['__next.__PAGE__.txt', '__next._full.txt', '__next._tree.txt']) {
      // A fonte tinha: sem esta linha, o teste passaria com um `out/` que nem escreve payload.
      expect(existsSync(path.join(site, entry))).toBe(true)
      expect(existsSync(path.join(output, layout.gameSiteFolder, entry))).toBe(false)
      // Tirar da pasta é o que basta, porque é pelo nome que a casca o serviria: o endereço
      // `stealthy-game://jogo/__next._full.txt` não navega (`isGamePage`), mas como pedido de
      // arquivo cai no `findFile`.
      expect(inGame(entry)).toBeNull()
    }

    // E os da página do jogo ficam, que é o que torna o filtro de cima seguro.
    const inSite = (...parts: string[]) => path.join(output, layout.gameSiteFolder, ...parts)
    expect(existsSync(inSite('jogo', '__next._full.txt'))).toBe(true)
    expect(existsSync(inSite('jogo', '__next._tree.txt'))).toBe(true)
    expect(existsSync(inSite('jogo', '__next.jogo', '__PAGE__.txt'))).toBe(true)
    expect(gameFiles.findFile(inSite(), layout.gamePage)).not.toBeNull()
  })

  test('as páginas do jogo, o _next inteiro e os dados do projeto', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    const inSite = (...parts: string[]) => path.join(output, layout.gameSiteFolder, ...parts)
    expect(existsSync(inSite('jogo.html'))).toBe(true)
    expect(existsSync(inSite('_next', 'static', 'chunks', 'app.js'))).toBe(true)
    // O filtro é só da raiz: uma pasta com nome de tela dentro do `_next` continua no pacote.
    expect(existsSync(inSite('_next', 'static', 'editor', 'pedaco.js'))).toBe(true)

    const inData = (...parts: string[]) => path.join(output, layout.gameDataFolder, ...parts)
    expect(existsSync(inData(layout.gameManifest))).toBe(true)
    expect(existsSync(inData(layout.projectFile))).toBe(true)
    expect(existsSync(inData('cenas', 'fase1.json'))).toBe(true)
    expect(existsSync(inData('assets', 'heroi.png'))).toBe(true)

    const manifest = JSON.parse(readFileSync(inData(layout.gameManifest), 'utf8'))
    expect(manifest.scripts[0].file).toBe('scripts/Heroi.ts')
    expect(manifest.identity.appId).toMatch(/^com\.stealthy\.jogo\.pega-moedas-[0-9a-f]{8}$/)
  })

  test('a página inicial é achável pela mesma regra que a casca usa para servir arquivo', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    expect(gameFiles.findFile(path.join(output, layout.gameSiteFolder), layout.gamePage)).not.toBeNull()
  })

  test('a marca da exportação fica na raiz, para a próxima montagem reconhecer a pasta', () => {
    const output = path.join(workspace, 'jogo-pronto')
    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])

    expect(existsSync(path.join(output, layout.exportMarker))).toBe(true)
  })

  test('caminho com espaço no nome, que é o caso normal em Documentos', () => {
    const output = path.join(workspace, 'Meus Jogos', 'Pega Moedas')

    expect(buildExportFolder(project, output, { siteDir: site }).problems).toEqual([])
    expect(existsSync(path.join(output, layout.gameSiteFolder, 'jogo.html'))).toBe(true)
  })
})

/**
 * O nome das pastas é contrato com a casca do jogo empacotado, que procura as páginas e os
 * dados dentro de `resources`. Divergindo, o jogo instala, abre e não acha arquivo nenhum —
 * e nada no repositório reclamaria antes disso.
 */
describe('a amarra com a casca do jogo', () => {
  const shell = readFileSync(path.join(import.meta.dirname, '..', 'electron', 'game-main.cjs'), 'utf8')

  test('a pasta do site é a que a casca empacotada procura', () => {
    expect(shell).toContain(`path.join(process.resourcesPath, '${layout.gameSiteFolder}')`)
  })

  test('a página que a casca abre é a que a montagem exige que exista', () => {
    expect(new URL(gameSite.START_PAGE).pathname).toBe('/' + layout.gamePage)
  })
})

describe('o que a montagem recusa, sem apagar nada', () => {
  test('uma pasta do usuário que não é exportação anterior', () => {
    const documents = path.join(workspace, 'Documentos')
    mkdirSync(documents)
    writeFileSync(path.join(documents, 'carta.txt'), 'importante')

    expect(exportTo('Documentos').problems.join(' ')).toContain('Escolha uma pasta vazia')
    expect(readFileSync(path.join(documents, 'carta.txt'), 'utf8')).toBe('importante')
    // Nem a marca: uma pasta recusada não pode sair de lá reivindicada por nós.
    expect(existsSync(path.join(documents, layout.exportMarker))).toBe(false)
  })

  test('um site que não existe, dizendo o caminho', () => {
    const missing = path.join(workspace, 'sem-build')
    const { problems } = buildExportFolder(project, path.join(workspace, 'saida'), { siteDir: missing })

    expect(problems.join(' ')).toContain(missing)
    expect(problems.join(' ')).toContain('build do Next')
    expect(existsSync(path.join(workspace, 'saida'))).toBe(false)
  })

  test('um site sem a página do jogo, que empacotaria um jogo que abre em 404', () => {
    rmSync(path.join(site, 'jogo.html'))

    const { problems } = buildExportFolder(project, path.join(workspace, 'saida'), { siteDir: site })

    expect(problems.join(' ')).toContain(layout.gamePage)
    expect(existsSync(path.join(workspace, 'saida'))).toBe(false)
  })

  test('uma pasta site do usuário dentro de uma exportação que parou no meio', () => {
    const output = path.join(workspace, 'saida')

    // O caminho que a auditoria conferiu: a marca da raiz é gravada antes da montagem, um erro
    // de script para a exportação, e o usuário — que leu o erro e concluiu que nada foi criado —
    // passa a usar a pasta. O que ele puser lá não é exportação anterior, e não pode ser apagado.
    writeFileSync(path.join(project, 'scripts', 'Heroi.ts'), 'export default class {{{')
    expect(exportTo('saida').problems[0]).toMatch(/^scripts\/Heroi\.ts, linha 1: /)
    expect(existsSync(path.join(output, layout.exportMarker))).toBe(true)

    mkdirSync(path.join(output, layout.gameSiteFolder))
    writeFileSync(path.join(output, layout.gameSiteFolder, 'ferias.png'), 'png')
    writeFileSync(
      path.join(project, 'scripts', 'Heroi.ts'),
      `import { Entity } from 'stealthy'\nexport default class Heroi extends Entity {}\n`,
    )

    const { problems } = exportTo('saida')

    expect(readFileSync(path.join(output, layout.gameSiteFolder, 'ferias.png'), 'utf8')).toBe('png')
    expect(problems.join(' ')).toContain(path.join(output, layout.gameSiteFolder))
    expect(problems.join(' ')).toContain('não é uma exportação anterior')
    // A recusa vem antes de qualquer escrita: nem a pasta dos dados chegou a ser montada.
    expect(existsSync(path.join(output, layout.gameDataFolder))).toBe(false)
  })

  test('erro de script para a exportação e deixa a anterior de pé', () => {
    expect(exportTo('saida').problems).toEqual([])
    writeFileSync(path.join(project, 'scripts', 'Heroi.ts'), 'export default class {{{')

    const { problems } = exportTo('saida')

    expect(problems[0]).toMatch(/^scripts\/Heroi\.ts, linha 1: /)
    const output = path.join(workspace, 'saida')
    expect(existsSync(path.join(output, layout.gameSiteFolder, 'jogo.html'))).toBe(true)
    expect(existsSync(path.join(output, layout.gameDataFolder, layout.gameManifest))).toBe(true)
  })
})

describe('montar de novo por cima', () => {
  test('o site velho é substituído, e o que sobrou dele não vai junto', () => {
    const output = path.join(workspace, 'saida')
    expect(exportTo('saida').problems).toEqual([])
    writeFileSync(path.join(output, layout.gameSiteFolder, 'velho.html'), 'de antes')

    expect(exportTo('saida').problems).toEqual([])

    expect(existsSync(path.join(output, layout.gameSiteFolder, 'velho.html'))).toBe(false)
    expect(existsSync(path.join(output, layout.gameSiteFolder, 'jogo.html'))).toBe(true)
  })

  test('a pasta do site sai marcada, e é a marca dela que autoriza a montagem seguinte', () => {
    const output = path.join(workspace, 'saida')
    expect(exportTo('saida').problems).toEqual([])

    expect(existsSync(path.join(output, layout.gameSiteFolder, layout.exportMarker))).toBe(true)
    // Sem a marca dentro, a segunda montagem recusaria a pasta que ela mesma encheu, porque a
    // conferência da pasta do site é a mesma que a da pasta dos dados: vazia, nossa, ou nada.
    expect(exportTo('saida').problems).toEqual([])
  })

  test('a prévia não semeia o id no projeto do usuário', () => {
    const before = readFileSync(path.join(project, layout.projectFile), 'utf8')

    expect(exportTo('previa', { semearId: false }).problems).toEqual([])

    expect(readFileSync(path.join(project, layout.projectFile), 'utf8')).toBe(before)
  })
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
    // A sonda roda fora de qualquer teste, então erro aqui derruba o arquivo inteiro sem falhar
    // teste nenhum. Apagar pasta com junção dentro dá EPERM no Windows, e `force` só cobre ENOENT.
    try {
      rmSync(probe, { recursive: true, force: true })
    } catch { /* sobra em tmp é inofensiva */ }
  }
})()

/**
 * A raiz do `out/` de verdade. Os testes de cima montam de um `out/` de mentira, e por isso não
 * veem o `next build` passar a escrever uma entrada nova: foi por aí que o `index.html` chegou ao
 * jogo com tudo verde. Aqui a fonte é o `out/` real, e entrada que ninguém decidiu reprova.
 *
 * Só a **raiz**, que é onde o filtro age. O que está dentro de `_next/` e de `jogo/` é copiado
 * inteiro, e este `describe` não diz nada sobre o conteúdo deles.
 *
 * O `skipIf` existe porque uma máquina limpa não tem `out/` antes do primeiro `next build`. Onde
 * o `out/` existe, o teste roda e vale.
 */
describe('a raiz do out/ de verdade, que é a fonte do que viaja no jogo', () => {
  const hasSite = existsSync(SITE_SOURCE)
  const realRoot = hasSite ? readdirSync(SITE_SOURCE) : []

  test.skipIf(!hasSite)('nenhuma entrada passa sem alguém ter decidido se ela fica ou sai', () => {
    // Sem estas duas, a igualdade de baixo passaria com um `out/` vazio, ou com um `out/` de
    // outra coisa, e não provaria que as listas falam da raiz que a exportação copia.
    expect(realRoot).toContain('jogo.html')
    expect(realRoot.filter((entry) => SITE_DROPS.includes(entry)).length).toBeGreaterThan(0)

    const decided = [...SITE_KEEPS, ...SITE_DROPS]
    expect(realRoot.filter((entry) => !decided.includes(entry))).toEqual([])
  })

  test.skipIf(!hasSite)('o filtro tira da raiz real exatamente o que a lista manda tirar', () => {
    // Lado a lado com o de cima, é isto que fecha o vazamento como contrato: a lista escrita à
    // mão diz o que se quer, e aqui o filtro de verdade é cobrado contra ela, entrada por
    // entrada. Um `__next.*` da raiz que voltasse a ser copiado reprova aqui.
    expect(realRoot.filter(isEditorOnly).sort()).toEqual(
      realRoot.filter((entry) => SITE_DROPS.includes(entry)).sort(),
    )
    expect(realRoot.filter((entry) => !isEditorOnly(entry)).sort()).toEqual(
      realRoot.filter((entry) => SITE_KEEPS.includes(entry)).sort(),
    )
  })
})

describe('atalhos', () => {
  test.skipIf(!canLink)('um atalho dentro do site não leva arquivo de fora para o jogo', () => {
    const outside = path.join(workspace, 'fora')
    mkdirSync(outside)
    writeFileSync(path.join(outside, 'id_rsa'), 'segredo')
    symlinkSync(outside, path.join(site, 'atalho'), 'junction')

    const output = path.join(workspace, 'saida')
    expect(exportTo('saida').problems).toEqual([])

    expect(existsSync(path.join(output, layout.gameSiteFolder, 'atalho'))).toBe(false)
    expect(readFileSync(path.join(outside, 'id_rsa'), 'utf8')).toBe('segredo')
  })

  test.skipIf(!canLink)('a pasta do site da saída sendo um atalho não faz apagar o outro lado', () => {
    const output = path.join(workspace, 'saida')
    const outside = path.join(workspace, 'fotos')
    mkdirSync(outside)
    writeFileSync(path.join(outside, 'ferias.png'), 'png')

    mkdirSync(output)
    writeFileSync(path.join(output, layout.exportMarker), '')
    symlinkSync(outside, path.join(output, layout.gameSiteFolder), 'junction')

    expect(exportTo('saida').problems.join(' ')).toContain('atalho')
    expect(readFileSync(path.join(outside, 'ferias.png'), 'utf8')).toBe('png')
  })
})
