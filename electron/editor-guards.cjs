const editorSite = require('./editor-site.cjs')

/**
 * O que a janela do editor pode pedir ao sistema, para onde ela pode navegar e, em
 * desenvolvimento, que política de rede a página dela recebe. Fica fora do main.cjs para ser
 * testado sem Electron: a janela chega por argumento, e o módulo não conhece o
 * `require('electron')`.
 *
 * Por que a janela do editor precisa de guarda: a engine empacotada roda o script de um
 * projeto que pode ter vindo de outra pessoa, porque o projeto viaja entre usuários. A
 * resposta padrão do Electron a um pedido de permissão não é negar.
 */

/**
 * As permissões que a engine concede. Está vazio porque nada do que o navegador pergunta
 * — câmera, microfone, localização, notificação, área de transferência, MIDI, tela cheia,
 * trava do ponteiro — é usado pelo editor. É aqui que uma exceção futura entra nomeada.
 */
const ALLOWED_PERMISSIONS = new Set()

/** A permissão pedida pela página é concedida? */
function allowsPermission(permission) {
  return ALLOWED_PERMISSIONS.has(permission)
}

/**
 * Os três eventos que precedem uma navegação. `will-navigate` não dispara para quadro
 * filho, e o redirecionamento acontece depois dele: ligando só nele, um `iframe` ou um 302
 * sai do site sem passar pelo guarda.
 */
const NAVIGATION_EVENTS = ['will-navigate', 'will-frame-navigate', 'will-redirect']

/** O endereço pode abrir na janela do editor? Protocolo e host, nunca origem. */
function allowsNavigation(appAddress, address) {
  return editorSite.isSameSite(appAddress, address)
}

/**
 * Prende a janela: permissão negada por padrão e navegação só dentro do próprio site.
 *
 * Os dois guardas de permissão, e não um: o `Check` responde à consulta síncrona e o
 * `Request` ao pedido assíncrono, então um só deixa metade da superfície aberta.
 */
function guardWindow(window, appAddress) {
  const { webContents } = window
  const { session } = webContents

  session.setPermissionRequestHandler((_contents, permission, answer) =>
    answer(allowsPermission(permission)),
  )
  session.setPermissionCheckHandler((_contents, permission) => allowsPermission(permission))

  const keepInsideEditor = (event) => {
    if (!allowsNavigation(appAddress, event.url)) event.preventDefault()
  }
  for (const name of NAVIGATION_EVENTS) {
    webContents.on(name, keepInsideEditor)
  }
}

/**
 * Os pedidos que levam política: documento de topo e quadro filho. É o mesmo critério do
 * `carriesPolicy` do pacote — em `.js` e `.css` o cabeçalho não vale nada.
 */
const DOCUMENT_RESOURCES = new Set(['mainFrame', 'subFrame'])

/** O nome do cabeçalho, na grafia que a gente manda. */
const POLICY_HEADER = 'Content-Security-Policy'

/**
 * O cabeçalho da resposta com a política dentro. Ela ENTRA, e não substitui: duas políticas na
 * mesma resposta valem como as duas, e o navegador aplica a soma das restrições, então apagar
 * a que veio afrouxaria o que o servidor tivesse apertado.
 */
function withPolicyHeader(responseHeaders, policy) {
  const headers = { ...responseHeaders }
  const existing = Object.keys(headers).find(
    (name) => name.toLowerCase() === POLICY_HEADER.toLowerCase(),
  )
  if (existing === undefined) {
    headers[POLICY_HEADER] = [policy]
    return headers
  }

  const came = headers[existing]
  headers[existing] = [...(Array.isArray(came) ? came : [came]), policy]
  return headers
}

/**
 * O que devolver ao `onHeadersReceived`: a resposta ganha a política quando é um documento do
 * endereço da própria janela, e sai intacta em todo o resto — `{}` é como se diz ao Electron
 * "use o cabeçalho que veio".
 *
 * O endereço é conferido aqui, e não por filtro de URL do Electron: o filtro usa padrão do
 * Chromium, que não é testável sem abrir o app, e esta é justamente a decisão que precisa de
 * prova. Sem a conferência, a casca assinaria resposta de qualquer origem que passasse pela
 * sessão.
 */
function networkPolicyResponse(details, appAddress, policy) {
  if (!DOCUMENT_RESOURCES.has(details.resourceType)) return {}
  if (!editorSite.isSameSite(appAddress, details.url)) return {}
  return { responseHeaders: withPolicyHeader(details.responseHeaders, policy) }
}

/**
 * Manda a política de rede para a página que o servidor de desenvolvimento serve, e devolve se
 * ligou algo. No pacote a política já vem na resposta do esquema próprio, e aí isto não liga
 * nada: quem decide é o endereço da janela, não um sinalizador de dev.
 *
 * Aviso para quem mexer aqui: o `onHeadersReceived` aceita UM ouvinte por sessão, e o segundo
 * substitui o primeiro em silêncio. Cabeçalho novo entra neste mesmo ouvinte, nunca numa
 * segunda chamada.
 */
function guardNetworkPolicy(window, appAddress) {
  const policy = editorSite.developmentContentPolicy(appAddress)
  if (policy === null) return false

  window.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback(networkPolicyResponse(details, appAddress, policy))
  })
  return true
}

module.exports = {
  ALLOWED_PERMISSIONS,
  DOCUMENT_RESOURCES,
  NAVIGATION_EVENTS,
  POLICY_HEADER,
  guardNetworkPolicy,
  guardWindow,
  networkPolicyResponse,
}
