import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import editorSite from './editor-site.cjs'
import gameSite from './game-site.cjs'

import layout from '../app/project/layout.json'

/**
 * O que a página do jogo exportado alcança. Testado sem Electron.
 *
 * O que estes testes provam é o texto da política e qual resposta a recebe. O que eles NÃO
 * provam, e nenhum teste de Vitest prova: que o Chromium aceite essa política e que o jogo
 * exportado continue abrindo com ela — isso só se vê empacotando e abrindo.
 */

/** O arquivo de uma pasta do repositório, como texto. */
const sourceOf = (...parts: string[]) =>
  readFileSync(path.join(import.meta.dirname, '..', ...parts), 'utf8')

const gameMain = sourceOf('electron', 'game-main.cjs')

/** As diretivas de uma política, pelo nome de cada uma. */
const directivesOf = (policy: string) =>
  new Map<string, string>(policy.split('; ').map((part: string) => [part.split(' ')[0], part]))

const game = directivesOf(gameSite.CONTENT_SECURITY_POLICY)
const editor = directivesOf(editorSite.CONTENT_SECURITY_POLICY)

/** As fontes de uma diretiva, sem o nome dela. */
const sourcesOf = (name: string) => (game.get(name) ?? '').split(' ').slice(1)

/**
 * O esquema do endereço passa pela diretiva? Reproduz as duas regras do CSP em que um defeito
 * de diretiva se esconde: diretiva ausente cai no `default-src`, e esquema que não está
 * listado por nome não carrega, nem com `'self'` na lista.
 */
const allowsScheme = (name: string, address: string) => {
  const value = game.get(name) ?? game.get('default-src')
  if (value === undefined) return false
  return value.split(' ').slice(1).includes(new URL(address).protocol)
}

/** Um endereço do próprio jogo, servido pelo `protocol.handle` da casca. */
const gameAddress = (pathname: string) => `${gameSite.SCHEME}://${gameSite.HOST}/${pathname}`

describe('o contrato com a casca do jogo', () => {
  test('o esquema é dito uma vez, aqui, e a casca o importa', () => {
    // Em dois lugares, mexer no esquema da casca deixaria a política listando um esquema que
    // ninguém serve, e o jogo pararia de carregar sem erro que explique.
    expect(gameMain).toContain("require('./game-site.cjs')")
    expect(gameMain).not.toContain("'stealthy-game'")
    expect(gameSite.GAME_SOURCE).toBe(`${gameSite.SCHEME}:`)
  })

  test('a primeira página é a do jogo, no esquema e no host deste módulo', () => {
    const url = new URL(gameSite.START_PAGE)
    expect(url.protocol).toBe(`${gameSite.SCHEME}:`)
    expect(url.host).toBe(gameSite.HOST)
    expect(gameMain).toContain('window.loadURL(START_PAGE)')
  })

  test('o esquema que a política lista é o que a casca registra como privilegiado', () => {
    // Um segundo `registerSchemesAsPrivileged` substitui a lista, e aí o esquema do jogo
    // perderia `supportFetchAPI` — o `fetch` dos dados pararia antes de a CSP opinar.
    expect(gameMain.split('registerSchemesAsPrivileged(').length - 1).toBe(1)
    expect(gameMain).toContain('    scheme: SCHEME,')
  })

  test('o protocolo só responde por este módulo, e a casca não monta resposta própria', () => {
    const start = gameMain.indexOf('function registerGameProtocol')
    const handler = gameMain.slice(start, gameMain.indexOf('\nfunction ', start))

    expect(start).toBeGreaterThan(-1)
    expect(gameMain.split('protocol.handle(').length - 1).toBe(1)
    // A seta devolve direto o que este módulo responde: um ternário antes dela, servindo o
    // `.svg` por `net.fetch`, seria uma segunda saída sem política, e passava num `toContain`.
    expect(handler).toMatch(/protocol\.handle\(SCHEME, \(request\) =>\s*respondToGameRequest\(\{/)
    // O arquivo só é lido pelo `fetchFile`, que `respondToGameRequest` chama: qualquer outro
    // `fetch` no main é uma resposta que não passa pelos cabeçalhos.
    expect(gameMain.split('fetch(').length - 1).toBe(1)
    expect(handler).toContain('fetchFile: (file) => net.fetch(pathToFileURL(file).toString()),')
    // Resposta montada no main é uma saída que não passa pelos cabeçalhos deste módulo, e
    // segunda cópia da política é como as duas divergem sem ninguém ver.
    expect(gameMain).not.toContain('new Response(')
    expect(gameMain).not.toContain('Content-Security-Policy')
  })

  test('a casca não redefine o esquema, o host nem a primeira página', () => {
    const imported = /const \{([^}]*)\} = require\('\.\/game-site\.cjs'\)/.exec(gameMain)?.[1]
    const names = (imported ?? '').split(',').map((name) => name.trim())
    expect(names).toContain('SCHEME')

    for (const name of ['SCHEME', 'HOST', 'START_PAGE']) {
      expect(gameMain, name).not.toMatch(new RegExp(`\\b(const|let|var)\\s+${name}\\b`))
      expect(gameMain, name).not.toMatch(new RegExp(`\\b${name}\\s*=[^=]`))
      if (new RegExp(`\\b${name}\\b`).test(gameMain)) expect(names, name).toContain(name)
    }
  })

  test('janela nova continua negada pela casca, e não pela política', () => {
    // `connect-src` não cobre `window.open`: o que fecha esse caminho é o handler. Relaxá-lo
    // achando que a CSP cobre abriria um vazamento que nenhuma diretiva aqui alcança.
    expect(gameMain).toContain("setWindowOpenHandler(() => ({ action: 'deny' }))")
    expect(gameMain).not.toContain('shell.openExternal')
  })
})

describe('toda resposta do esquema leva a política e o nosniff', () => {
  type Found = { relative: string; file: string | null } | null

  /**
   * Pede um endereço a `respondToGameRequest` com um jogo de mentira: `found` é o que achar o
   * arquivo devolve, e ler devolve um corpo que diz qual arquivo foi lido.
   */
  const serve = async (address: string, found: Found, contentType = 'text/plain') => {
    const resolved: string[] = []
    const read: string[] = []
    const response: Response = await gameSite.respondToGameRequest({
      address,
      resolveFile: (pathname: string) => {
        resolved.push(pathname)
        return found
      },
      fetchFile: async (file: string) => {
        read.push(file)
        return new Response(`corpo de ${file}`, { headers: { 'content-type': contentType } })
      },
    })
    return { response, resolved, read }
  }

  /** Um arquivo que o jogo tem, no caminho do endereço. */
  const existing = (relative: string): Found => ({ relative, file: path.join('jogo', relative) })

  const expectGuarded = (response: Response) => {
    expect(response.headers.get('Content-Security-Policy')).toBe(gameSite.CONTENT_SECURITY_POLICY)
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  }

  test('a página do jogo vem com os dois, e com o tipo e o corpo inteiros', async () => {
    const file = path.join('jogo', 'jogo.html')
    const { response, resolved, read } = await serve(
      gameSite.START_PAGE,
      { relative: 'jogo', file },
      'text/html',
    )

    expectGuarded(response)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/html')
    expect(await response.text()).toBe(`corpo de ${file}`)
    expect(resolved).toEqual(['/jogo'])
    expect(read).toEqual([file])
  })

  test.each([
    ['os pedaços do Next', '_next/static/pagina.js'],
    ['a folha de estilo', '_next/static/estilo.css'],
    ['o projeto do jogo', `${layout.gameDataFolder}/${layout.projectFile}`],
    ['o manifesto', `${layout.gameDataFolder}/${layout.gameManifest}`],
    ['um sprite', `${layout.gameDataFolder}/${layout.folders.assets}/heroi.png`],
  ])('%s também leva os dois: não há resposta que saia sem', async (_, relative) => {
    const { response, read } = await serve(gameAddress(relative), existing(relative))

    expectGuarded(response)
    expect(response.status).toBe(200)
    expect(await response.text()).toBe(`corpo de ${path.join('jogo', relative)}`)
    expect(read).toHaveLength(1)
  })

  test('um .svg de dados/assets leva a política: aberto como documento, segue a dele', async () => {
    // Foi por aqui que o jogo falou com a internet: a página navegou para o `.svg`, e o script
    // dentro dele não tinha política nenhuma.
    const relative = `${layout.gameDataFolder}/${layout.folders.assets}/x.svg`
    const { response } = await serve(gameAddress(relative), existing(relative), 'image/svg+xml')

    expectGuarded(response)
    expect(response.headers.get('content-type')).toBe('image/svg+xml')
  })

  test('um .js de dados/assets leva a política: aberto como worker, segue a dele', async () => {
    // O outro caminho da auditoria: `new Worker` de um `.js` do projeto, que vira contexto
    // próprio e fazia `fetch` para fora com a resposta saindo sem cabeçalho.
    const relative = `${layout.gameDataFolder}/${layout.folders.assets}/w.js`
    const { response } = await serve(gameAddress(relative), existing(relative), 'text/javascript')

    expectGuarded(response)
    expect(response.headers.get('content-type')).toBe('text/javascript')
  })

  test('cabeçalho que o arquivo trouxer não afrouxa nem tira os dois', async () => {
    const response: Response = await gameSite.respondToGameRequest({
      address: gameSite.START_PAGE,
      resolveFile: () => existing('jogo'),
      fetchFile: async () =>
        new Response('', {
          headers: { 'Content-Security-Policy': 'default-src *', 'X-Content-Type-Options': '' },
        }),
    })

    expectGuarded(response)
  })

  test('arquivo que o jogo não tem é 404, com os dois, e nada é lido', async () => {
    const relative = `${layout.gameDataFolder}/${layout.folders.assets}/falta.png`
    const { response, read } = await serve(gameAddress(relative), { relative, file: null })

    expectGuarded(response)
    expect(response.status).toBe(404)
    expect(await response.text()).toBe(`Arquivo não encontrado no jogo: ${relative}`)
    expect(read).toEqual([])
  })

  test('outro host é 404, com os dois, e é recusado antes de procurar o arquivo', async () => {
    const { response, resolved, read } = await serve(
      `${gameSite.SCHEME}://outro/jogo`,
      existing('jogo'),
    )

    expectGuarded(response)
    expect(response.status).toBe(404)
    expect(resolved).toEqual([])
    expect(read).toEqual([])
  })

  test('endereço que não se decodifica é 400, com os dois, e nada é lido', async () => {
    const { response, resolved, read } = await serve(gameAddress('%E0%A4%A'), null)

    expectGuarded(response)
    expect(response.status).toBe(400)
    expect(await response.text()).toBe('Endereço inválido.')
    expect(resolved).toEqual(['/%E0%A4%A'])
    expect(read).toEqual([])
  })
})

describe('a política é a do editor, reduzida', () => {
  /** A diretiva do editor com o esquema dele trocado pelo do jogo, que é o único que muda. */
  const asGame = (value: string) => value.split(`${editorSite.SCHEME}:`).join(gameSite.GAME_SOURCE)

  test('as duas políticas existem e têm diretiva, senão a comparação não prova nada', () => {
    expect(game.size).toBeGreaterThan(5)
    expect(editor.size).toBeGreaterThan(game.size)
  })

  test('nenhuma diretiva nova: toda diretiva do jogo já existe na do editor', () => {
    for (const name of game.keys()) expect([...editor.keys()], name).toContain(name)
  })

  test('nenhuma fonte nova: cada fonte do jogo já está na diretiva do editor', () => {
    for (const [name, value] of game) {
      // `'none'` não é fonte: é a diretiva fechada, e fechar é sempre reduzir.
      const allowed = [...asGame(editor.get(name) as string).split(' ').slice(1), "'none'"]
      for (const source of value.split(' ').slice(1)) {
        expect(allowed, `${name} ${source}`).toContain(source)
      }
    }
  })

  test('worker fica fechado na própria diretiva: o jogo não tem Monaco nem worker', () => {
    const gamePage = sourceOf('app', 'jogo', 'page.tsx')
    expect(gamePage).not.toContain('monaco')
    expect(gamePage).not.toContain('@/app/editor')
    expect(gamePage).not.toContain('Worker')

    // O editor precisa do `blob:` para o worker da linguagem. O jogo declara `'none'` na
    // diretiva, em vez de deixá-la ausente: ausente, o worker caía em `script-src`, que lista o
    // esquema do jogo, e um `.js` de dados/assets abria como worker.
    expect(editor.get('worker-src')).toContain('blob:')
    expect(game.get('worker-src')).toBe("worker-src 'none'")
  })

  test('a fonte `data:` do Monaco não vem junto, e nem pela porta de trás', () => {
    expect(editor.get('font-src')).toContain('data:')
    expect(game.has('font-src')).toBe(false)
    // Sem `data:` no `default-src`, a fonte do jogo só pode vir do próprio pacote.
    expect(game.get('default-src')).not.toContain('data:')
    expect(allowsScheme('font-src', 'data:font/ttf;base64,AAEAAAALAIAAAwAw')).toBe(false)
  })

  test('o esquema dos assets do editor não entra: a casca do jogo não o registra', () => {
    expect(editor.get('img-src')).toContain('stealthy-asset:')
    expect(gameMain).not.toContain('stealthy-asset')
    expect(gameSite.CONTENT_SECURITY_POLICY).not.toContain('stealthy-asset')
  })
})

describe('o que o jogo exportado precisa, e a política concede', () => {
  test('os dados do jogo entram: a página os busca com `fetch`, por este esquema', () => {
    const gamePage = sourceOf('app', 'jogo', 'page.tsx')

    // É esta linha que impede `connect-src 'none'`: sem conexão para o próprio esquema, o
    // jogo exportado não lê nem o projeto.json e para na tela de carregamento.
    expect(gamePage).toContain('await fetch(`${dataUrl}/${file}`)')
    expect(game.get('connect-src')).toBeDefined()
    expect(sourcesOf('connect-src')).toContain("'self'")
    expect(sourcesOf('connect-src')).not.toContain("'none'")
    expect(
      allowsScheme('connect-src', gameAddress(`${layout.gameDataFolder}/${layout.projectFile}`)),
    ).toBe(true)
  })

  test('o sprite e o som do jogo entram pelo próprio esquema', () => {
    const asset = gameAddress(`${layout.gameDataFolder}/${layout.folders.assets}/heroi.png`)
    const sound = gameAddress(`${layout.gameDataFolder}/${layout.folders.assets}/moeda.mp3`)

    expect(allowsScheme('img-src', asset)).toBe(true)
    expect(allowsScheme('media-src', sound)).toBe(true)
  })

  test('`unsafe-eval` é requisito: o script do projeto é avaliado por `new Function`', () => {
    // Enquanto esta linha existir, tirar a folga mata todo jogo exportado, em silêncio, no
    // artefato instalado — onde o gate não chega.
    expect(sourceOf('app', 'project', 'ModuleRegistry.ts')).toContain('new Function(')
    expect(sourcesOf('script-src')).toContain("'unsafe-eval'")
  })

  test('`unsafe-inline` em script-src é requisito: `jogo.html` sai do next build', () => {
    // O `next build` grava `<script>` inline sem nonce dentro de `jogo.html`, e sem a folga a
    // página não hidrata: fica no "Carregando…" para sempre.
    expect(sourcesOf('script-src')).toContain("'unsafe-inline'")
  })

  test('`unsafe-inline` em style-src é do `style={{…}}` do React', () => {
    expect(sourceOf('app', 'state', 'GameCanvas.tsx')).toContain('style={{')
    expect(sourcesOf('style-src')).toContain("'unsafe-inline'")
  })
})

describe('a rede não entra', () => {
  /** Tudo que a política pode listar. Fonte nova aqui é decisão, e não descuido. */
  const ALLOWED_SOURCES = new Set([
    "'self'",
    gameSite.GAME_SOURCE,
    "'unsafe-inline'",
    "'unsafe-eval'",
    "'none'",
    'data:',
    'blob:',
  ])

  test('nenhuma diretiva lista fonte que não seja o próprio jogo', () => {
    for (const [name, value] of game) {
      for (const source of value.split(' ').slice(1)) {
        expect([`${name} ${source}`, ALLOWED_SOURCES.has(source)]).toEqual([
          `${name} ${source}`,
          true,
        ])
      }
    }
  })

  test('nem endereço de fora, nem curinga, em diretiva nenhuma', () => {
    for (const [name, value] of game) {
      expect(value, name).not.toContain('http')
      expect(value, name).not.toContain('ws')
      expect(value, name).not.toContain('*')
    }
  })

  test.each([
    ['um placar na internet', 'https://exemplo.com/placar'],
    ['um servidor sem TLS', 'http://exemplo.com/'],
    ['um socket', 'ws://exemplo.com/'],
    ['um arquivo do disco', 'file:///C:/Windows/win.ini'],
    ['o esquema do editor', 'stealthy-editor://editor/editor'],
  ])('%s não tem por onde sair pelo `connect-src`', (_, address) => {
    expect(allowsScheme('connect-src', address)).toBe(false)
  })

  test('quadro, objeto e formulário continuam fechados', () => {
    expect(game.get('frame-src')).toBe("frame-src 'none'")
    expect(game.get('object-src')).toBe("object-src 'none'")
    expect(game.get('base-uri')).toBe("base-uri 'none'")
    expect(game.get('form-action')).toBe("form-action 'none'")
  })
})

describe('a navegação fica presa à página do jogo', () => {
  const { SCHEME, HOST, START_PAGE } = gameSite

  test('a primeira página passa', () => {
    expect(gameSite.isGamePage(START_PAGE)).toBe(true)
  })

  test.each([
    ['um arquivo de dados/assets do próprio esquema', `${SCHEME}://${HOST}/dados/assets/x.svg`],
    ['outro caminho do esquema', `${SCHEME}://${HOST}/outra`],
    ['outro host', `${SCHEME}://outro/${new URL(START_PAGE).pathname.slice(1)}`],
    ['outro esquema da web', `https://${HOST}${new URL(START_PAGE).pathname}`],
    ['o esquema do editor', `stealthy-editor://${HOST}${new URL(START_PAGE).pathname}`],
    ['endereço que não é URL', 'isto não é endereço'],
  ])('não passa: %s', (_name, address) => {
    expect(gameSite.isGamePage(address)).toBe(false)
  })

  test('os três eventos de navegação ligam o mesmo guarda, que pergunta por isGamePage', () => {
    for (const event of ['will-navigate', 'will-frame-navigate', 'will-redirect']) {
      expect(gameMain).toContain(`webContents.on('${event}', keepInsideGame)`)
    }
    expect(gameMain).toContain('if (!isGamePage(event.url)) event.preventDefault()')
    expect(gameMain).not.toContain('isGameAddress')
  })
})
