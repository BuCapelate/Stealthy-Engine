const path = require('node:path')

const { findFile, pathFromUrl } = require('./game-files.cjs')

/**
 * Onde a casca do editor acha as páginas quando a engine está empacotada, o que ela aceita
 * como endereço de si mesma e o que a resposta dela carrega. Fica fora do main.cjs para ser
 * testado sem Electron: é a cerca que segura o editor dentro da pasta que veio no pacote, o
 * guarda que impede a janela de navegar para fora dela e a política que limita o que a página
 * alcança. Nada aqui fala com o projeto do usuário — a única porta para o disco do projeto
 * continua sendo os canais `project:*` do main.cjs.
 *
 * As duas políticas ficam juntas aqui, a do pacote e a do servidor de desenvolvimento, porque
 * uma tabela de diretivas por arquivo é como as duas divergem sem ninguém ver. Quem manda a
 * de desenvolvimento no cabeçalho da resposta é o `editor-guards.cjs`.
 *
 * Por que esquema próprio e não `file://`: `app/editor/monaco.ts` pede `/monaco/vs` e
 * `/types/stealthy` por caminho absoluto, e em `file://` a barra do começo cai na raiz
 * do disco.
 */

/** O esquema das páginas da engine empacotada. */
const SCHEME = 'stealthy-editor'

/** O host único do esquema. Qualquer outro é recusado antes de tocar no disco. */
const HOST = 'editor'

/**
 * A pasta, dentro de `resources`, em que o empacotamento deposita o `out/`. É o literal do
 * contrato com `tools/electron-builder.engine.json`, e o mesmo nome que a casca do jogo usa.
 */
const SITE_FOLDER = 'site'

/**
 * A primeira página. É a do editor, e não a raiz do site: a raiz é a tela de entrada do
 * navegador, e a janela empacotada não tem barra de endereço nem barra de menus, então abrir
 * ali deixaria a engine instalada sem caminho nenhum até o editor. Também não é `/`, porque
 * caminho vazio é recusado pela cerca: o `findFile` acha `editor.html` a partir de `editor`,
 * como já acha `jogo.html` a partir de `jogo`.
 */
const START_PAGE = `${SCHEME}://${HOST}/editor`

/** A raiz das páginas no pacote. O caminho dos recursos vem por argumento, não do Electron. */
function siteRoot(resourcesPath) {
  return path.join(resourcesPath, SITE_FOLDER)
}

/**
 * O arquivo que o endereço pedido aponta, ou `null` quando ele não existe ou sairia da pasta.
 * Quem recusa o `..`, o caminho vazio e o absoluto para outro lugar é o `findFile`, que já é
 * a cerca da casca do jogo: um lugar só para conferir, testado nos dois produtos.
 */
function resolveSiteFile(siteFolder, pathname) {
  const relative = pathFromUrl(pathname)
  if (relative === null) return null
  return findFile(siteFolder, relative)
}

/**
 * O endereço é uma página do próprio editor? Compara protocolo e host, nunca origem: em
 * esquema próprio a origem é `"null"`, então comparar origem faria `stealthy-asset://` e
 * qualquer outro esquema próprio passarem pelo guarda. Endereço que não é URL é recusado.
 */
function isSameSite(appAddress, address) {
  try {
    const site = new URL(appAddress)
    const target = new URL(address)
    return target.protocol === site.protocol && target.host === site.host
  } catch {
    return false
  }
}

/** O esquema dos assets do projeto, como fonte de CSP. O mesmo que o main.cjs registra. */
const ASSET_SOURCE = 'stealthy-asset:'

/** O próprio site como fonte de CSP. */
const SITE_SOURCE = `${SCHEME}:`

/**
 * A política de segurança que as páginas da engine levam. O alvo é o script do projeto, que
 * pode ter vindo de outra pessoa: `connect-src` sem a internet fecha o `fetch`, o
 * `XMLHttpRequest` e o WebSocket para fora, e `frame-src 'none'` fecha a página remota
 * embutida.
 *
 * O que ela NÃO fecha, e por isso não vale como cerca de vazamento: `window.open` não passa
 * por `connect-src` nenhum, e o `setWindowOpenHandler` do `main.cjs` entrega endereço
 * `http:`/`https:` ao navegador do sistema — o caminho de janela nova fica por fora desta
 * política, e é assunto de outro plano.
 *
 * O que parece folga e é requisito do que já roda: `'unsafe-inline'` em `script-src` porque
 * o `next build` grava dois `<script>` sem nonce dentro de `editor.html`, e `'unsafe-eval'`
 * porque o script do usuário é avaliado por `new Function` em `app/project/ModuleRegistry.ts`
 * — sem os dois a página não hidrata e nenhum projeto roda. `blob:` em `worker-src` é do
 * Monaco, que monta o worker da linguagem com `URL.createObjectURL`, e `'unsafe-inline'` em
 * `style-src` é do `style={{…}}` do React. `data:` em `font-src` é a fonte `codicon`, que o
 * Monaco embute como `src:url(data:font/ttf;base64,…)` dentro de `editor.main.css`: sem a
 * diretiva, a fonte cai no `default-src`, que não tem `data:`, e todo ícone do editor de
 * código desaparece — dobra de código, sugestão e os ícones dos widgets.
 *
 * Cada fonte própria aparece como `'self'` e como `stealthy-editor:`: em esquema registrado
 * à mão, o `'self'` depende de o Chromium ter dado origem ao esquema, e o nome do esquema
 * vale de qualquer jeito. O host continua sendo um só, recusado em `respondToSiteRequest`.
 *
 * `extraConnectSources` existe por um motivo só, o do desenvolvimento: ver
 * `developmentContentPolicy`.
 */
function contentPolicy(extraConnectSources = []) {
  const connectSources = ["'self'", SITE_SOURCE, ASSET_SOURCE, ...extraConnectSources].join(' ')

  return [
    `default-src 'self' ${SITE_SOURCE}`,
    `script-src 'self' ${SITE_SOURCE} 'unsafe-inline' 'unsafe-eval'`,
    `style-src 'self' ${SITE_SOURCE} 'unsafe-inline'`,
    `font-src 'self' ${SITE_SOURCE} data:`,
    `img-src 'self' ${SITE_SOURCE} ${ASSET_SOURCE} data: blob:`,
    `media-src 'self' ${SITE_SOURCE} ${ASSET_SOURCE}`,
    `connect-src ${connectSources}`,
    `worker-src 'self' ${SITE_SOURCE} blob:`,
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

/** A política das páginas servidas pelo esquema próprio, na engine empacotada. */
const CONTENT_SECURITY_POLICY = contentPolicy()

/**
 * Os hosts que valem como servidor de desenvolvimento desta máquina. São os mesmos dois que o
 * `resolveAppUrl` do `main.cjs` aceita como `NEXT_DEV_SERVER_URL`: host que ele deixa entrar e
 * não está aqui abriria a janela sem política nenhuma, de novo e em silêncio.
 */
const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost'])

/**
 * A política para quando quem serve as páginas é o servidor de desenvolvimento do Next, e não
 * o esquema do pacote, ou `null` quando o endereço não é um servidor desta máquina — e aí
 * cabeçalho nenhum é mandado. Quem decide é o endereço da janela, não um sinalizador de dev.
 *
 * Existe porque o `respondToSiteRequest` é o único lugar que põe a política na resposta, e ele
 * só é alcançado pelo esquema `stealthy-editor`, que o `main.cjs` registra apenas no pacote:
 * sem isto, `npm run desktop` abre o editor sem política nenhuma, e o script de projeto de
 * outra pessoa — avaliado por `new Function` no mesmo realm da página — fica com a rede
 * inteira à disposição.
 *
 * É a política do pacote com UMA folga, dita por nome: `connect-src` ganha `ws://` do host da
 * própria página, que é o socket de recarga do Next. Vai escrito em vez de confiado ao
 * `'self'` porque se o `'self'` vale para `ws:` numa página `http:` depende de como o
 * navegador lê a regra, e isso não se confere sem abrir o app; nomeado, vale dos dois jeitos.
 * O endereço sai do endereço da janela porque é assim que o Next monta o socket —
 * `client/dev/hot-reloader/get-socket-url.js` usa `window.location.hostname` e
 * `window.location.port` quando não há `assetPrefix`. Mexer no `assetPrefix` do
 * `next.config.ts` move o socket e pede esta linha de volta.
 *
 * O resto não é mais largo, de propósito: `'unsafe-inline'` e `'unsafe-eval'`, que o Fast
 * Refresh e os pedaços do bundler pedem, já são requisito do pacote; o socket é de loopback,
 * então em dev também não há caminho de rede para fora; e `stealthy-editor:` continua na
 * lista sem valer nada em dev, porque manter a mesma tabela é o que impede as duas políticas
 * de divergirem.
 */
function developmentContentPolicy(appAddress) {
  let address
  try {
    address = new URL(appAddress)
  } catch {
    return null
  }

  if (address.protocol !== 'http:') return null
  if (!LOOPBACK_HOSTNAMES.has(address.hostname)) return null

  // `host`, e não `hostname`: a porta faz parte da origem do socket, e o Next o abre na porta
  // da própria página.
  return contentPolicy([`ws://${address.host}`])
}

/** Só documento leva política: em `.js` e `.css` o cabeçalho não vale nada. */
function carriesPolicy(file) {
  return /\.html?$/i.test(file)
}

/** A resposta do arquivo, com a política quando ele é uma página. */
function withContentPolicy(response, file) {
  if (!carriesPolicy(file)) return response

  // Cabeçalho de resposta de `fetch` é imutável: a política entra numa resposta nova, com o
  // mesmo corpo, e não por `set` na que veio.
  const headers = new Headers(response.headers)
  headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/**
 * O que a página lê quando o arquivo da engine não abre. Sem o caminho da instalação: ele
 * tem o nome da pasta de quem usa, e qualquer script da página lê este corpo com um `fetch`.
 */
function readFailureBody(pathname, reason) {
  return `Não deu para ler ${pathname} da pasta da engine (${reason}). Feche o que possa estar usando o arquivo e abra a engine de novo; se não resolver, instale a engine outra vez.`
}

/** A mesma falha no console do processo principal, onde o caminho inteiro ajuda e a página não lê. */
function readFailureLog(pathname, siteFolder, reason) {
  return `Não deu para ler ${pathname} de ${siteFolder} (${reason}).`
}

/**
 * A resposta do esquema das páginas. Quem lê o disco chega por argumento, então o que é
 * servido, o que é recusado, o que o erro conta e qual política a página leva são decididos
 * aqui e testados sem Electron.
 */
async function respondToSiteRequest({ address, siteFolder, fetchFile, report = console.error }) {
  const url = new URL(address)
  if (url.host !== HOST) {
    return new Response('Endereço de fora da engine.', { status: 404 })
  }

  try {
    // Achar o arquivo também é disco, e entra no mesmo `try`: `existsSync` em caminho que o
    // sistema recusa estoura, e isso não pode subir para o `protocol.handle`.
    const file = resolveSiteFile(siteFolder, url.pathname)
    if (file === null) {
      return new Response(`Arquivo não encontrado na engine: ${url.pathname}`, { status: 404 })
    }
    return withContentPolicy(await fetchFile(file), file)
  } catch (error) {
    // Disco é borda: arquivo preso por outro programa, ou apagado entre achar e ler, viram
    // resposta de erro, e não exceção solta derrubando a janela inteira.
    const reason = error.code ?? error.message
    report(readFailureLog(url.pathname, siteFolder, reason))
    return new Response(readFailureBody(url.pathname, reason), { status: 500 })
  }
}

module.exports = {
  CONTENT_SECURITY_POLICY,
  HOST,
  LOOPBACK_HOSTNAMES,
  SCHEME,
  SITE_FOLDER,
  START_PAGE,
  developmentContentPolicy,
  isSameSite,
  resolveSiteFile,
  respondToSiteRequest,
  siteRoot,
}
