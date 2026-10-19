import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import editorSite from './editor-site.cjs'

/**
 * A casca da engine empacotada: a cerca que segura as páginas dentro da pasta do pacote e o
 * guarda que impede a janela do editor de navegar para fora dela. Testado sem Electron.
 */

let workspace: string
let site: string
let secret: string

beforeEach(() => {
  workspace = mkdtempSync(path.join(os.tmpdir(), 'stealthy-editor-'))
  site = path.join(workspace, 'site')

  mkdirSync(path.join(site, '_next', 'static'), { recursive: true })
  mkdirSync(path.join(site, 'monaco', 'vs'), { recursive: true })
  mkdirSync(path.join(site, 'types', 'stealthy'), { recursive: true })
  mkdirSync(path.join(site, 'pasta com espaco'), { recursive: true })
  mkdirSync(path.join(site, 'editor'), { recursive: true })
  mkdirSync(path.join(workspace, 'fora'), { recursive: true })

  writeFileSync(path.join(site, 'index.html'), '<html></html>')
  writeFileSync(path.join(site, 'editor', 'index.html'), '<html></html>')
  writeFileSync(path.join(site, '_next', 'static', 'pagina.js'), '')
  writeFileSync(path.join(site, 'monaco', 'vs', 'loader.js'), '')
  writeFileSync(path.join(site, 'types', 'stealthy', 'index.d.ts'), '')
  writeFileSync(path.join(site, 'pasta com espaco', 'arquivo.js'), '')

  secret = path.join(workspace, 'fora', 'segredo.txt')
  writeFileSync(secret, 'nao pode ler')

  // O irmão da pasta com o nome dela mais `.html`: o candidato que sairia da pasta do pacote.
  writeFileSync(path.join(workspace, 'site.html'), 'fora')
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

describe('o contrato com o empacotamento', () => {
  test('a pasta do site é `site`, o mesmo nome que a casca do jogo usa', () => {
    expect(editorSite.SITE_FOLDER).toBe('site')
    expect(editorSite.siteRoot(path.join('C:', 'pacote', 'resources'))).toBe(
      path.join('C:', 'pacote', 'resources', 'site'),
    )
  })

  test('a primeira página é a do editor, e não a tela de entrada do navegador', () => {
    const url = new URL(editorSite.START_PAGE)
    expect(url.protocol).toBe(`${editorSite.SCHEME}:`)
    expect(url.host).toBe(editorSite.HOST)
    // A janela empacotada esconde a barra de menus e não tem barra de endereço: abrindo a raiz,
    // que é a tela de entrada do navegador, a engine instalada fica sem caminho até o editor.
    expect(editorSite.resolveSiteFile(site, url.pathname)).not.toBe(path.join(site, 'index.html'))
    expect(editorSite.resolveSiteFile(site, url.pathname)).toBe(
      path.join(site, 'editor', 'index.html'),
    )
  })

  test('a primeira página também é achada na forma que o export grava, editor.html', () => {
    // `next build` com `output: 'export'` grava a página /editor como editor.html; com
    // trailingSlash, como editor/index.html. A casca tem de abrir nas duas formas.
    const flat = path.join(workspace, 'site-plano')
    mkdirSync(flat, { recursive: true })
    writeFileSync(path.join(flat, 'editor.html'), '<html></html>')

    const { pathname } = new URL(editorSite.START_PAGE)
    expect(editorSite.resolveSiteFile(flat, pathname)).toBe(path.join(flat, 'editor.html'))
  })

  test('o esquema das páginas não é o dos assets do projeto', () => {
    expect(editorSite.SCHEME).not.toBe('stealthy-asset')
  })
})

describe('o que a página pode pedir', () => {
  test.each([
    ['a página do editor, pela pasta', '/editor', path.join('editor', 'index.html')],
    ['os pedaços do Next', '/_next/static/pagina.js', path.join('_next', 'static', 'pagina.js')],
    ['o editor de código', '/monaco/vs/loader.js', path.join('monaco', 'vs', 'loader.js')],
    [
      'as declarações da engine',
      '/types/stealthy/index.d.ts',
      path.join('types', 'stealthy', 'index.d.ts'),
    ],
    [
      'caminho com espaço, codificado',
      '/pasta%20com%20espaco/arquivo.js',
      path.join('pasta com espaco', 'arquivo.js'),
    ],
    [
      'caminho com espaço, cru',
      '/pasta com espaco/arquivo.js',
      path.join('pasta com espaco', 'arquivo.js'),
    ],
  ])('%s', (_, pathname, relative) => {
    expect(editorSite.resolveSiteFile(site, pathname)).toBe(path.join(site, relative))
  })

  test('o que não existe não é servido', () => {
    expect(editorSite.resolveSiteFile(site, '/monaco/vs/nao-existe.js')).toBeNull()
  })
})

describe('o que não sai da pasta do pacote', () => {
  test.each([
    ['subir com ..', '/../fora/segredo.txt'],
    ['subir de dentro de uma pasta', '/monaco/../../fora/segredo.txt'],
    ['barra invertida', '/..\\fora\\segredo.txt'],
    ['%2e%2e, que decodifica para ..', '/%2e%2e/fora/segredo.txt'],
  ])('%s', (_, pathname) => {
    expect(editorSite.resolveSiteFile(site, pathname)).toBeNull()
  })

  test('caminho absoluto para outro lugar', () => {
    expect(editorSite.resolveSiteFile(site, `/${secret}`)).toBeNull()
  })

  test('caminho vazio não vira o .html ao lado da pasta', () => {
    expect(editorSite.resolveSiteFile(site, '')).toBeNull()
    expect(editorSite.resolveSiteFile(site, '/')).toBeNull()
  })

  test('URL que não decodifica é recusada, e não estoura', () => {
    expect(editorSite.resolveSiteFile(site, '/%E0%A4%A')).toBeNull()
  })
})

describe('o guarda de navegação, empacotada', () => {
  const page = editorSite.START_PAGE

  test('outra página da própria engine passa', () => {
    expect(editorSite.isSameSite(page, `${editorSite.SCHEME}://${editorSite.HOST}/editor`)).toBe(
      true,
    )
  })

  test.each([
    ['outro host do mesmo esquema', `${editorSite.SCHEME}://outro/index`],
    ['o esquema dos assets do projeto', 'stealthy-asset://projeto/heroi.png'],
    ['o esquema da casca do jogo', 'stealthy-game://jogo/jogo'],
    ['um arquivo do disco', 'file:///C:/Windows/win.ini'],
    ['uma página da internet', 'https://exemplo.com/'],
    ['o servidor de desenvolvimento', 'http://127.0.0.1:3000/'],
    ['texto que não é URL', 'nao e url'],
    ['texto vazio', ''],
  ])('%s é recusado', (_, address) => {
    expect(editorSite.isSameSite(page, address)).toBe(false)
  })

  test('comparar origem deixaria passar, e é por isso que o guarda não a usa', () => {
    // Em esquema próprio, e em file://, a origem é "null": o guarda antigo comparava origem e
    // teria aprovado os dois endereços abaixo depois de a engine virar aplicativo.
    for (const address of ['stealthy-asset://projeto/heroi.png', 'file:///C:/Windows/win.ini']) {
      expect(new URL(address).origin).toBe(new URL(page).origin)
      expect(editorSite.isSameSite(page, address)).toBe(false)
    }
  })
})

describe('o guarda de navegação, em desenvolvimento', () => {
  const page = 'http://127.0.0.1:3000'

  test('outra página do mesmo servidor passa', () => {
    expect(editorSite.isSameSite(page, 'http://127.0.0.1:3000/editor')).toBe(true)
  })

  test.each([
    ['outra porta', 'http://127.0.0.1:3001/editor'],
    ['outro nome para a mesma máquina', 'http://localhost:3000/editor'],
    ['outro esquema', 'https://127.0.0.1:3000/editor'],
    ['a engine empacotada', editorSite.START_PAGE],
  ])('%s é recusado', (_, address) => {
    expect(editorSite.isSameSite(page, address)).toBe(false)
  })
})

/**
 * A resposta do esquema das páginas. Quem lê o disco entra por argumento, então o que a
 * página recebe — corpo, estado e política — é conferido aqui, sem abrir o Electron.
 */
describe('a resposta das páginas da engine', () => {
  const address = (pathname: string) => `${editorSite.SCHEME}://${editorSite.HOST}${pathname}`

  /** O `net.fetch` de mentira: devolve o arquivo do disco de teste, como o main.cjs faria. */
  const readFile = (file: string) =>
    Promise.resolve(new Response(readFileSync(file), { headers: { 'content-type': 'text/html' } }))

  function respond(pathname: string, over: Record<string, unknown> = {}) {
    return editorSite.respondToSiteRequest({
      address: address(pathname),
      siteFolder: site,
      fetchFile: readFile,
      report: () => {},
      ...over,
    })
  }

  test('a página do editor vem com a política de segurança', async () => {
    const response = await respond('/editor')
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Security-Policy')).toBe(
      editorSite.CONTENT_SECURITY_POLICY,
    )
  })

  test('o corpo e o tipo da página chegam inteiros junto com a política', async () => {
    const response = await respond('/editor')
    expect(await response.text()).toBe('<html></html>')
    expect(response.headers.get('content-type')).toBe('text/html')
  })

  test('o que não é documento não leva cabeçalho: em .js a política não vale nada', async () => {
    const response = await respond('/monaco/vs/loader.js')
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Security-Policy')).toBeNull()
  })

  test('endereço de outro host não chega ao disco', async () => {
    const response = await editorSite.respondToSiteRequest({
      address: `${editorSite.SCHEME}://outro/editor`,
      siteFolder: site,
      fetchFile: () => {
        throw new Error('nao devia ler o disco')
      },
      report: () => {},
    })
    expect(response.status).toBe(404)
  })

  test('o que sairia da pasta do pacote dá 404, sem contar onde a engine está', async () => {
    const response = await respond('/../fora/segredo.txt')
    expect(response.status).toBe(404)
    // O endereço pedido pode voltar, que é o que a página mandou; a pasta da instalação não.
    expect(await response.text()).not.toContain(site)
  })

  describe('quando o arquivo existe e não abre', () => {
    const fails = {
      fetchFile: () => {
        const error = new Error('EBUSY: resource busy or locked') as Error & { code: string }
        error.code = 'EBUSY'
        throw error
      },
    }

    test('a página recebe 500 e o que fazer, sem o caminho da instalação', async () => {
      // `site` é o caminho absoluto da instalação, e tem o nome da pasta de quem usa:
      // qualquer script da página lê este corpo com um `fetch`.
      const response = await respond('/editor', fails)
      const body = await response.text()

      expect(response.status).toBe(500)
      expect(body).not.toContain(site)
      expect(body).not.toContain(path.dirname(site))
      expect(body).toContain('/editor')
      expect(body).toContain('EBUSY')
      expect(body).toContain('abra a engine de novo')
    })

    test('o console do processo principal fica com o caminho inteiro', async () => {
      const said: string[] = []
      await respond('/editor', { ...fails, report: (line: string) => said.push(line) })

      expect(said).toHaveLength(1)
      expect(said[0]).toContain(site)
      expect(said[0]).toContain('EBUSY')
    })
  })
})

describe('a política de segurança das páginas', () => {
  const policy = editorSite.CONTENT_SECURITY_POLICY
  const directive = (name: string) =>
    policy
      .split('; ')
      .find((part: string) => part.startsWith(`${name} `) || part === name)

  /**
   * O esquema do endereço passa pela diretiva? Reproduz as duas regras do CSP em que o
   * defeito do `font-src` se escondia: diretiva ausente cai no `default-src`, e esquema que
   * não está listado por nome não carrega, nem com `'self'` na lista.
   */
  const allowsScheme = (name: string, address: string) => {
    const value = directive(name) ?? directive('default-src')
    if (value === undefined) return false
    return value.split(' ').slice(1).includes(new URL(address).protocol)
  }

  test.each([
    ['conexão para fora', 'connect-src'],
    ['imagem de fora', 'img-src'],
    ['som de fora', 'media-src'],
    ['script de fora', 'script-src'],
    ['estilo de fora', 'style-src'],
    ['fonte de fora', 'font-src'],
    ['worker de fora', 'worker-src'],
    ['o resto, pelo default-src', 'default-src'],
  ])('%s não tem por onde entrar: nenhum endereço http na diretiva', (_, name) => {
    const value = directive(name)
    expect(value).toBeDefined()
    expect(value).not.toContain('http')
    expect(value).not.toContain('*')
  })

  test('quadro de fora é barrado, e a página não embute quadro nenhum', () => {
    expect(directive('frame-src')).toBe("frame-src 'none'")
    expect(directive('object-src')).toBe("object-src 'none'")
  })

  test('o esquema do próprio site é fonte permitida, senão a interface não abre', () => {
    // A interface vem toda do próprio esquema: o Monaco de `/monaco/vs`, os pedaços do Next
    // de `/_next`. Sem o esquema na política, nada disso carrega.
    expect(directive('script-src')).toContain(`${editorSite.SCHEME}:`)
    expect(directive('default-src')).toContain(`${editorSite.SCHEME}:`)
  })

  test('o sprite e o som do projeto continuam entrando pelo esquema dos assets', () => {
    const scheme = /const ASSET_SCHEME = '([^']+)'/.exec(
      readFileSync(path.join(import.meta.dirname, 'main.cjs'), 'utf8'),
    )?.[1]

    expect(scheme).toBeDefined()
    expect(directive('img-src')).toContain(`${scheme}:`)
    expect(directive('media-src')).toContain(`${scheme}:`)
  })

  test('a fonte do Monaco carrega: os ícones dele vêm de um `data:` na folha de estilo', () => {
    // `monaco/vs/editor/editor.main.css` traz um `@font-face` de família `codicon` com
    // `src:url(data:font/ttf;base64,…)`, e é a única fonte que o pacote serve. Sem a diretiva
    // o Chromium recusa a fonte na engine empacotada e todo ícone do editor de código some.
    expect(directive('font-src')).toBeDefined()
    expect(allowsScheme('font-src', 'data:font/ttf;base64,AAEAAAALAIAAAwAwR1NVQg')).toBe(true)

    // E tem de ser o `font-src` a conceder: `data:` no `default-src` abriria junto o que não
    // precisa dele, e deixaria a fonte depender de uma folga alheia.
    expect(directive('default-src')).not.toContain('data:')
  })

  test('fonte de fora continua sem entrar, mesmo com o `data:` liberado', () => {
    expect(allowsScheme('font-src', 'https://fonts.exemplo/x.woff2')).toBe(false)
  })

  test('o que a interface de hoje exige e a política tem de conceder', () => {
    // `editor.html` sai do `next build` com dois `<script>` inline sem nonce, e o script do
    // usuário roda por `new Function` em `app/project/ModuleRegistry.ts`. O Monaco monta o
    // worker da linguagem com `URL.createObjectURL`, e o React escreve `style` no elemento.
    expect(directive('script-src')).toContain("'unsafe-inline'")
    expect(directive('script-src')).toContain("'unsafe-eval'")
    expect(directive('worker-src')).toContain('blob:')
    expect(directive('style-src')).toContain("'unsafe-inline'")
  })
})

/**
 * A política de quando quem serve as páginas é o servidor de desenvolvimento do Next. Ela
 * existe porque o `respondToSiteRequest` é o único lugar que põe política na resposta, e ele
 * só é alcançado pelo esquema `stealthy-editor`, que o `main.cjs` registra apenas no pacote.
 *
 * O que estes testes provam é o texto da política e o endereço que a recebe. O que eles NÃO
 * provam, e nenhum teste de Vitest prova: que o Chromium aceite essa política e que o socket
 * de recarga do Next sobreviva a ela — isso só se vê abrindo o app.
 */
describe('a política de desenvolvimento', () => {
  const DEV_ADDRESS = 'http://127.0.0.1:3000'
  const devPolicy = editorSite.developmentContentPolicy(DEV_ADDRESS)

  /** As diretivas de uma política, pelo nome de cada uma. */
  const directivesOf = (policy: string) =>
    new Map<string, string>(policy.split('; ').map((part: string) => [part.split(' ')[0], part]))

  const packaged = directivesOf(editorSite.CONTENT_SECURITY_POLICY)
  const development = directivesOf(devPolicy as string)

  test('a folga é uma só: toda outra diretiva sai nos mesmos bytes do pacote', () => {
    expect([...development.keys()]).toEqual([...packaged.keys()])

    const different = [...development.keys()].filter(
      (name) => development.get(name) !== packaged.get(name),
    )
    expect(different).toEqual(['connect-src'])
  })

  test('o `connect-src` de dev é o do pacote mais o socket de recarga, e nada mais', () => {
    expect(development.get('connect-src')).toBe(`${packaged.get('connect-src')} ws://127.0.0.1:3000`)
  })

  test('o socket é o da própria janela, com o host e a porta dela', () => {
    // `client/dev/hot-reloader/get-socket-url.js` monta o endereço com
    // `window.location.hostname` e `window.location.port` quando não há `assetPrefix`.
    const other = editorSite.developmentContentPolicy('http://localhost:4000')

    expect(other).toContain('ws://localhost:4000')
    expect(other).not.toContain('127.0.0.1')
  })

  test.each([
    ['a página da engine empacotada', editorSite.START_PAGE],
    ['uma página da internet', 'https://exemplo.com/'],
    ['um host que não é desta máquina', 'http://exemplo.com/'],
    ['um arquivo do disco', 'file:///C:/Windows/win.ini'],
    ['texto que não é URL', 'nao e url'],
  ])('%s não recebe política por cabeçalho', (_, address) => {
    expect(editorSite.developmentContentPolicy(address)).toBeNull()
  })

  test('em dev também não há endereço de fora em diretiva nenhuma', () => {
    for (const [name, value] of development) {
      expect(value, name).not.toContain('http')
      expect(value, name).not.toContain('*')
    }
  })

  test('o único `ws:` da política é de loopback: o socket não sai da máquina', () => {
    const sources = (development.get('connect-src') as string).split(' ').slice(1)
    const sockets = sources.filter((source: string) => source.startsWith('ws'))

    expect(sockets).toHaveLength(1)
    expect(editorSite.LOOPBACK_HOSTNAMES.has(new URL(sockets[0]).hostname)).toBe(true)
  })

  test('o quadro embutido continua fechado em dev', () => {
    // A sobreposição de erro do Next 16 não usa `iframe` — `next/dist/next-devtools` não tem
    // nenhum —, então `frame-src 'none'` não custa a tela de erro do desenvolvimento.
    expect(development.get('frame-src')).toBe("frame-src 'none'")
    expect(development.get('object-src')).toBe("object-src 'none'")
  })

  test('o esquema do pacote segue registrado só no pacote, que é o motivo disto existir', () => {
    const source = readFileSync(path.join(import.meta.dirname, 'main.cjs'), 'utf8')

    expect(source).toContain(['  if (!isDev) {', '    registerEditorProtocol()', '  }'].join('\n'))
  })

  test('todo host que o main.cjs aceita em dev está na lista que recebe política', () => {
    // Senão o `NEXT_DEV_SERVER_URL` de um host novo abriria a janela sem política nenhuma, em
    // silêncio, que é exatamente o defeito que esta política fecha.
    const source = readFileSync(path.join(import.meta.dirname, 'main.cjs'), 'utf8')
    const accepted = [...source.matchAll(/parsed\.hostname === '([^']+)'/g)].map((found) => found[1])

    expect(accepted.length).toBeGreaterThan(0)
    for (const hostname of accepted) {
      expect(editorSite.LOOPBACK_HOSTNAMES.has(hostname), hostname).toBe(true)
    }
  })
})

/**
 * Duas invariantes do `main.cjs` que nenhum teste de comportamento alcança sem abrir o Electron,
 * e cujo defeito é visual e silencioso: um segundo `registerSchemesAsPrivileged` substitui a
 * lista, o `stealthy-asset` perde o privilégio e o sprite da prévia para de desenhar sem erro
 * nenhum no console.
 */
describe('o registro de esquemas do main.cjs', () => {
  const source = readFileSync(path.join(import.meta.dirname, 'main.cjs'), 'utf8')

  test('uma única chamada, com os dois esquemas dentro dela', () => {
    expect(source.split('registerSchemesAsPrivileged(').length - 1).toBe(1)
    expect(source).toContain('scheme: editorSite.SCHEME,')
  })

  test('a entrada do stealthy-asset continua nos mesmos bytes', () => {
    expect(source).toContain(
      [
        '  {',
        '    scheme: ASSET_SCHEME,',
        '    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },',
        '  },',
      ].join('\n'),
    )
  })

  test('o caminho de desenvolvimento continua existindo', () => {
    expect(source).toContain("const DEV_URL_FALLBACK = 'http://127.0.0.1:3000'")
    expect(source).toContain('process.env.NEXT_DEV_SERVER_URL')
  })

  test('empacotada, a engine abre a página do pacote, e não o servidor de desenvolvimento', () => {
    expect(source).toContain('return editorSite.START_PAGE')
  })

  test('a resposta das páginas é decidida fora do main.cjs', () => {
    const handler = source.slice(
      source.indexOf('function registerEditorProtocol'),
      source.indexOf('function createMainWindow'),
    )

    expect(handler).toContain('editorSite.respondToSiteRequest(')
    // O corpo da resposta sai do módulo, que não recebe a pasta da instalação: montar uma
    // resposta aqui é o que botava o caminho absoluto de volta na mão da página.
    expect(handler).not.toContain('new Response(')
    expect(handler).not.toContain('siteFolder}')
  })

  test('o protocolo das páginas não abriu canal nenhum fora do guarda do editor', () => {
    // `handleProject` é a única porta para o projeto, e ele é o único lugar que registra canal.
    expect(source.split('ipcMain.handle(').length - 1).toBe(1)
    expect(source).not.toContain('ipcMain.on(')
  })
})
