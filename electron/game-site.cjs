/**
 * Em que esquema a página do jogo exportado é servida e o que a resposta dela carrega. Fica
 * fora do `game-main.cjs` para ser testado sem Electron: aqui não se toca disco nem janela,
 * só se decide o que a página do jogo alcança.
 *
 * O nome do esquema mora aqui e não lá porque a política o usa como fonte: em dois arquivos,
 * uma folga do `game-main.cjs` passaria a valer num esquema que a política não lista, e o
 * jogo pararia de carregar sem ninguém entender por quê.
 */

/** O esquema das páginas do jogo exportado. */
const SCHEME = 'stealthy-game'

/** O host único do esquema. Qualquer outro é recusado antes de tocar no disco. */
const HOST = 'jogo'

/** A primeira página: a do jogo, que o `next build` grava como `jogo.html`. */
const START_PAGE = `${SCHEME}://${HOST}/jogo`

/** O próprio site como fonte de CSP. */
const GAME_SOURCE = `${SCHEME}:`

/**
 * A política de segurança que a página do jogo leva. É a do editor
 * (`editor-site.cjs`), reduzida ao que esta página usa: sai `stealthy-asset:`, que a casca do
 * jogo não registra, e sai o `font-src data:`, que é do Monaco e o jogo não o tem; sem a
 * diretiva, fonte cai no `default-src`, ou seja, só o próprio site. `worker-src` é `'none'`:
 * o jogo não usa worker, e como a diretiva está declarada, a cadeia de fallback do worker
 * (`worker-src`, `child-src`, `script-src`, `default-src`) não chega a ser consultada.
 *
 * `img-src` leva `data:` e `blob:` por herança do editor: nada em `engine/`, `app/` ou
 * `blocks/` carrega imagem por `data:` ou `blob:`, e o `Sprite` carrega por URL do próprio
 * esquema. Ficam como folga, e não como requisito.
 *
 * `connect-src` é o ponto: sem a internet nele, o `fetch`, o `XMLHttpRequest`, o WebSocket,
 * o `EventSource` e o `sendBeacon` do script do projeto não têm para onde falar. Ele não pode
 * ser `'none'`, porque a própria página busca os dados do jogo com `fetch`
 * (`app/jogo/page.tsx`), por este mesmo esquema. As demais diretivas restringem de onde a
 * página carrega imagem, som, script, estilo e fonte.
 *
 * O que parece folga e é requisito do que já roda: `'unsafe-eval'` em `script-src` porque o
 * script do projeto é avaliado por `new Function` em `app/project/ModuleRegistry.ts`, e
 * `'unsafe-inline'` porque o `next build` grava `<script>` inline sem nonce dentro de
 * `jogo.html`. Sem os dois, nenhum jogo exportado abre. `'unsafe-inline'` em `style-src` é do
 * `style={{…}}` do React, em `app/state/GameCanvas.tsx`.
 *
 * O que ela fecha: para onde a página pode falar e de onde pode carregar. A lista acima não é
 * exaustiva: vale o que as diretivas abaixo cobrem.
 *
 * O que ela NÃO fecha:
 * - WebRTC (`RTCPeerConnection` com STUN/TURN) e a pré-busca de DNS (`dns-prefetch`,
 *   `preconnect`), que não passam por `connect-src`. Fechá-los é plano próprio, ainda pendente.
 * - A execução do script do usuário. Ela tem de levar `'unsafe-eval'`, então não contém o
 *   script de terceiro, e não há como fazer com que contenha.
 * - `window.open`, que não passa por `connect-src` nenhum. Aqui ele está fechado por outro
 *   mecanismo: o `setWindowOpenHandler` de `game-main.cjs` nega, e sem `shell.openExternal`,
 *   ao contrário do editor. Quem relaxar esse handler abre a saída para fora, e a política não
 *   cobre.
 *
 * O resto da casca do jogo já é mais apertado que a do editor: as permissões de dispositivo são
 * negadas sem condição pelos dois handlers, e os três eventos de navegação ficam presos ao jogo.
 *
 * Cada fonte própria aparece como `'self'` e como `stealthy-game:`: em esquema registrado à
 * mão, o `'self'` depende de o Chromium ter dado origem ao esquema, e o nome do esquema vale
 * de qualquer jeito. O host continua sendo um só, recusado no `protocol.handle`.
 */
function contentPolicy() {
  return [
    `default-src 'self' ${GAME_SOURCE}`,
    `script-src 'self' ${GAME_SOURCE} 'unsafe-inline' 'unsafe-eval'`,
    `style-src 'self' ${GAME_SOURCE} 'unsafe-inline'`,
    `img-src 'self' ${GAME_SOURCE} data: blob:`,
    `media-src 'self' ${GAME_SOURCE}`,
    `connect-src 'self' ${GAME_SOURCE}`,
    "worker-src 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

/** A política das páginas servidas pelo esquema do jogo. */
const CONTENT_SECURITY_POLICY = contentPolicy()

/**
 * O que toda resposta do esquema leva, seja arquivo, seja recusa. Não só a página: um `.svg`
 * ou um `.js` aberto como documento ou como worker segue a política da própria resposta, e sem
 * ela fala com a internet. O `nosniff` impede que um arquivo de extensão qualquer seja lido
 * como HTML pelo conteúdo e vire documento.
 */
const RESPONSE_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
}

/** A mesma resposta, com os cabeçalhos que toda resposta do esquema leva. */
function withGameHeaders(response) {
  // Cabeçalho de resposta de `fetch` é imutável: os cabeçalhos entram numa resposta nova, com
  // o mesmo corpo, e não por `set` na que veio.
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(RESPONSE_HEADERS)) headers.set(name, value)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/** O arquivo pedido, ou o motivo de recusá-lo, ainda sem os cabeçalhos. */
async function answerGameRequest({ address, resolveFile, fetchFile }) {
  const url = new URL(address)
  if (url.host !== HOST) return new Response('', { status: 404 })

  const found = resolveFile(url.pathname)
  if (found === null) return new Response('Endereço inválido.', { status: 400 })
  if (found.file === null) {
    return new Response(`Arquivo não encontrado no jogo: ${found.relative}`, { status: 404 })
  }
  return fetchFile(found.file)
}

/**
 * A resposta do esquema do jogo. Quem acha o arquivo e quem o lê chegam por argumento, então o
 * que é servido, o que é recusado e o que toda resposta leva são decididos aqui e testados sem
 * Electron. `resolveFile(pathname)` devolve `null` quando o endereço não se decodifica, e
 * `{ relative, file }` no resto, com `file` nulo quando o jogo não tem o arquivo.
 */
async function respondToGameRequest(request) {
  return withGameHeaders(await answerGameRequest(request))
}

/**
 * O endereço é a página do jogo? Só o host não basta: a página nunca navega, e qualquer outro
 * caminho do esquema, como um `.svg` de `dados/assets`, abriria como documento.
 */
function isGamePage(address) {
  try {
    const url = new URL(address)
    return (
      url.protocol === `${SCHEME}:` &&
      url.host === HOST &&
      url.pathname === new URL(START_PAGE).pathname
    )
  } catch {
    return false
  }
}

module.exports = {
  CONTENT_SECURITY_POLICY,
  GAME_SOURCE,
  HOST,
  SCHEME,
  START_PAGE,
  isGamePage,
  respondToGameRequest,
}
