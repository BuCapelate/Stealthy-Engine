import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import editorGuards from './editor-guards.cjs'
import editorSite from './editor-site.cjs'

/**
 * Os guardas da janela do editor: permissão negada por padrão, navegação presa ao próprio site
 * e a política de rede que a página recebe quando quem a serve é o servidor de
 * desenvolvimento. A janela chega por argumento, então tudo isto roda sem abrir o Electron.
 */

type PermissionAnswer = boolean | undefined
type NavigationEvent = { url: string; preventDefault: () => void }
type ResponseDetails = {
  url: string
  resourceType: string
  responseHeaders: Record<string, string[]>
}
type HeadersListener = (
  details: ResponseDetails,
  callback: (answer: { responseHeaders?: Record<string, string[]> }) => void,
) => void

/** Uma janela de mentira, que guarda o que os guardas ligaram nela. */
function fakeWindow() {
  const listeners = new Map<string, ((event: NavigationEvent) => void)[]>()
  const installed: {
    request: ((contents: unknown, permission: string, answer: (ok: boolean) => void) => void)[]
    check: ((contents: unknown, permission: string) => boolean)[]
    headers: HeadersListener[]
  } = { request: [], check: [], headers: [] }

  const window = {
    webContents: {
      session: {
        setPermissionRequestHandler: (handler: (typeof installed.request)[number]) =>
          installed.request.push(handler),
        setPermissionCheckHandler: (handler: (typeof installed.check)[number]) =>
          installed.check.push(handler),
        webRequest: {
          // O Electron aceita um ouvinte por sessão, e o segundo substitui o primeiro. Aqui
          // eles são acumulados de propósito, para o teste ver se alguém ligou dois.
          onHeadersReceived: (listener: HeadersListener) => installed.headers.push(listener),
        },
      },
      on: (name: string, listener: (event: NavigationEvent) => void) => {
        listeners.set(name, [...(listeners.get(name) ?? []), listener])
      },
    },
  }

  return { window, installed, listeners }
}

/** O que a página receberia ao pedir a permissão, pelos dois caminhos do Electron. */
function answersFor(permission: string): { request: PermissionAnswer; check: PermissionAnswer } {
  const { window, installed } = fakeWindow()
  editorGuards.guardWindow(window, editorSite.START_PAGE)

  let request: PermissionAnswer = undefined
  installed.request[0]?.(null, permission, (ok: boolean) => {
    request = ok
  })

  return { request, check: installed.check[0]?.(null, permission) }
}

/** O que acontece quando a página tenta ir para `url` por cada um dos eventos ligados. */
function navigationTo(url: string, appAddress = editorSite.START_PAGE): Map<string, boolean> {
  const { window, listeners } = fakeWindow()
  editorGuards.guardWindow(window, appAddress)

  const prevented = new Map<string, boolean>()
  for (const [name, registered] of listeners) {
    let stopped = false
    const event: NavigationEvent = {
      url,
      preventDefault: () => {
        stopped = true
      },
    }
    for (const listener of registered) listener(event)
    prevented.set(name, stopped)
  }
  return prevented
}

describe('a permissão do navegador', () => {
  test('a engine não concede permissão nenhuma hoje', () => {
    expect(editorGuards.ALLOWED_PERMISSIONS.size).toBe(0)
  })

  test.each([
    ['câmera e microfone', 'media'],
    ['localização', 'geolocation'],
    ['notificação', 'notifications'],
    ['ler a área de transferência', 'clipboard-read'],
    ['escrever na área de transferência', 'clipboard-sanitized-write'],
    ['abrir programa de fora', 'openExternal'],
    ['gravar a tela', 'display-capture'],
    ['MIDI com mensagem de sistema', 'midiSysex'],
    ['USB', 'usb'],
    ['sistema de arquivos', 'fileSystem'],
  ])('%s é negada pelos dois caminhos', (_, permission) => {
    // Os dois, e não um: o `Check` responde à consulta síncrona e o `Request` ao pedido
    // assíncrono. Com um só, metade da superfície continua aberta.
    expect(answersFor(permission)).toEqual({ request: false, check: false })
  })

  test('permissão que a gente nunca viu também é negada: o padrão é negar', () => {
    expect(answersFor('uma-permissao-que-nao-existe-ainda')).toEqual({
      request: false,
      check: false,
    })
  })

  test('os dois guardas são ligados uma vez cada', () => {
    const { window, installed } = fakeWindow()
    editorGuards.guardWindow(window, editorSite.START_PAGE)
    expect(installed.request).toHaveLength(1)
    expect(installed.check).toHaveLength(1)
  })
})

describe('o guarda de navegação', () => {
  test('os três eventos são ligados, e não só o de navegação de topo', () => {
    const { window, listeners } = fakeWindow()
    editorGuards.guardWindow(window, editorSite.START_PAGE)

    expect([...listeners.keys()]).toEqual([
      'will-navigate',
      'will-frame-navigate',
      'will-redirect',
    ])
    expect(editorGuards.NAVIGATION_EVENTS).toEqual([...listeners.keys()])
  })

  test('a decisão é uma só: os três eventos recebem a mesma função', () => {
    const { window, listeners } = fakeWindow()
    editorGuards.guardWindow(window, editorSite.START_PAGE)

    const [first, ...rest] = [...listeners.values()].map((registered) => registered[0])
    for (const listener of rest) expect(listener).toBe(first)
  })

  test.each([
    ['uma página da internet', 'https://exemplo.com/'],
    ['o esquema dos assets do projeto', 'stealthy-asset://projeto/heroi.png'],
    ['um arquivo do disco', 'file:///C:/Windows/win.ini'],
    ['outro host do mesmo esquema', `${editorSite.SCHEME}://outro/editor`],
    ['texto que não é URL', 'nao e url'],
  ])('%s é barrado nos três eventos', (_, url) => {
    // O quadro filho vem pelo `will-frame-navigate` e o 302 pelo `will-redirect`: barrar só
    // o `will-navigate` deixa um `iframe` da página e um redirecionamento saírem do site.
    expect([...navigationTo(url).values()]).toEqual([true, true, true])
  })

  test('outra página do próprio editor passa nos três eventos', () => {
    const inside = `${editorSite.SCHEME}://${editorSite.HOST}/exemplo`
    expect([...navigationTo(inside).values()]).toEqual([false, false, false])
  })

  test('em desenvolvimento o guarda vale pelo endereço do servidor do Next', () => {
    const dev = 'http://127.0.0.1:3000'
    expect([...navigationTo(`${dev}/editor`, dev).values()]).toEqual([false, false, false])
    expect([...navigationTo('http://127.0.0.1:3001/editor', dev).values()]).toEqual([
      true,
      true,
      true,
    ])
  })
})

/**
 * A política de rede em desenvolvimento. No pacote a política vem na resposta do esquema
 * próprio, que o `main.cjs` registra só lá; com o Next servindo as páginas, quem a põe no
 * cabeçalho é este guarda, e é o caminho inteiro — ligar na sessão, filtrar o pedido e
 * devolver o cabeçalho — que está conferido aqui.
 *
 * O que estes testes NÃO provam, e nenhum teste de Vitest prova: que o Chromium aceite a
 * política e que o socket de recarga do Next sobreviva a ela. Isso só se vê abrindo o app.
 */
describe('a política de rede em desenvolvimento', () => {
  const DEV_ADDRESS = 'http://127.0.0.1:3000'
  const devPolicy = editorSite.developmentContentPolicy(DEV_ADDRESS)

  /** O que o ouvinte ligado na sessão devolve para uma resposta. */
  function answerFor(details: Partial<ResponseDetails> = {}, appAddress = DEV_ADDRESS) {
    const { window, installed } = fakeWindow()
    editorGuards.guardNetworkPolicy(window, appAddress)

    let answer: { responseHeaders?: Record<string, string[]> } | undefined
    installed.headers[0]?.(
      {
        url: `${DEV_ADDRESS}/editor`,
        resourceType: 'mainFrame',
        responseHeaders: { 'content-type': ['text/html'] },
        ...details,
      },
      (given) => {
        answer = given
      },
    )
    return answer
  }

  /** O que a resposta devolvida carrega de política, com a grafia do nome que vier. */
  function policiesIn(answer: { responseHeaders?: Record<string, string[]> } | undefined) {
    const headers = answer?.responseHeaders
    if (headers === undefined) return null

    const name = Object.keys(headers).find(
      (key) => key.toLowerCase() === editorGuards.POLICY_HEADER.toLowerCase(),
    )
    return name === undefined ? null : headers[name]
  }

  test('a política é ligada na sessão da janela, e uma vez só', () => {
    const { window, installed } = fakeWindow()

    expect(editorGuards.guardNetworkPolicy(window, DEV_ADDRESS)).toBe(true)
    expect(installed.headers).toHaveLength(1)
  })

  test('empacotada, nada é ligado: a política já vem na resposta do esquema', () => {
    const { window, installed } = fakeWindow()

    expect(editorGuards.guardNetworkPolicy(window, editorSite.START_PAGE)).toBe(false)
    expect(installed.headers).toHaveLength(0)
  })

  test('o documento do servidor de desenvolvimento sai com a política no cabeçalho', () => {
    expect(devPolicy).not.toBeNull()
    expect(policiesIn(answerFor())).toEqual([devPolicy])
  })

  test('o quadro filho leva a mesma política: a página de dentro também é documento', () => {
    expect(policiesIn(answerFor({ resourceType: 'subFrame' }))).toEqual([devPolicy])
  })

  test('o resto do cabeçalho da resposta chega inteiro', () => {
    expect(answerFor()?.responseHeaders?.['content-type']).toEqual(['text/html'])
  })

  test.each([['script'], ['stylesheet'], ['xhr'], ['image'], ['media'], ['font'], ['other']])(
    'em %s nada é mexido: o cabeçalho ali não vale nada',
    (resourceType) => {
      const answer = answerFor({ resourceType })
      expect(answer).toEqual({})
      expect(policiesIn(answer)).toBeNull()
    },
  )

  test.each([
    ['uma página da internet', 'https://exemplo.com/'],
    ['outra porta da mesma máquina', 'http://127.0.0.1:3001/editor'],
    ['o mesmo host em https', 'https://127.0.0.1:3000/editor'],
    ['texto que não é URL', 'nao e url'],
  ])('resposta de %s sai intacta: a casca não assina o que não é dela', (_, url) => {
    expect(answerFor({ url })).toEqual({})
  })

  test('política que já veio na resposta não é apagada: as duas valem', () => {
    // Duas políticas na mesma resposta valem como as duas, e o navegador soma as restrições.
    // Trocar a que veio pela nossa afrouxaria o que o servidor tivesse apertado.
    const answer = answerFor({
      responseHeaders: { 'content-security-policy': ["default-src 'none'"] },
    })

    expect(policiesIn(answer)).toEqual(["default-src 'none'", devPolicy])
  })

  test('a resposta que o Electron trouxe não é alterada no lugar', () => {
    const responseHeaders = { 'content-type': ['text/html'] }
    answerFor({ responseHeaders })

    expect(responseHeaders).toEqual({ 'content-type': ['text/html'] })
  })

  test('a decisão é de uma função pura, chamável sem janela nenhuma', () => {
    // O filtro de URL do `onHeadersReceived` usa padrão do Chromium, que teste nenhum aqui
    // alcança: a conferência de endereço e de tipo de pedido fica deste lado, de propósito.
    const answer = editorGuards.networkPolicyResponse(
      { url: `${DEV_ADDRESS}/editor`, resourceType: 'mainFrame', responseHeaders: {} },
      DEV_ADDRESS,
      'default-src https://teste',
    )

    expect(policiesIn(answer)).toEqual(['default-src https://teste'])
    expect([...editorGuards.DOCUMENT_RESOURCES]).toEqual(['mainFrame', 'subFrame'])
  })
})

/**
 * O que nenhum teste de comportamento alcança sem abrir o Electron: que o `main.cjs`
 * realmente ligue os guardas na janela, e que a janela siga sem integração com o Node.
 */
describe('a ligação no main.cjs', () => {
  const source = readFileSync(path.join(import.meta.dirname, 'main.cjs'), 'utf8')

  test('a janela do editor passa pelo guarda', () => {
    expect(source).toContain('editorGuards.guardWindow(mainWindow, appUrl)')
  })

  test('a janela do editor recebe a política de rede, com o endereço que ela abre', () => {
    expect(source).toContain('editorGuards.guardNetworkPolicy(mainWindow, appUrl)')
  })

  test('o cabeçalho não é montado no main.cjs', () => {
    expect(source).not.toContain('onHeadersReceived')
    expect(source).not.toContain('Content-Security-Policy')
  })

  test('a decisão de navegação não é repetida no main.cjs', () => {
    for (const event of editorGuards.NAVIGATION_EVENTS) {
      expect(source).not.toContain(`webContents.on('${event}'`)
    }
  })

  test('a casca da janela continua trancada', () => {
    expect(source).toContain('contextIsolation: true')
    expect(source).toContain('nodeIntegration: false')
    expect(source).toContain('sandbox: true')
  })
})
