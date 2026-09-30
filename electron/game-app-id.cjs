/**
 * A forma do `appId` de um jogo exportado, num lugar só.
 *
 * Fica fora do game-main.cjs para ser testado sem Electron: é a cerca que decide em qual
 * pasta do sistema o jogo pode entrar. O `setPath('userData')` que vem depois leva junto
 * tudo o que o Chromium grava — `Preferences`, `Cookies`, a trava de instância única — e
 * mais o save do jogo instalado. Enquanto a forma aceita era "qualquer minúscula", um
 * `jogo.json` remontado à mão com `"appId":"microsoft"` mandava tudo isso para
 * `%APPDATA%\Microsoft`, porque o Windows não diferencia maiúscula.
 *
 * A exportação produz `com.stealthy.jogo.<slug>-<8 hexadecimais>`, e a casca aceita só isso.
 * O sufixo de 8 hexadecimais é o que mantém fora nome de app alheio e nome que o Windows
 * reserva para dispositivo (`con`, `nul`, `aux`, `com1`): nenhum deles tem a forma, então
 * não é preciso lista de nomes proibidos aqui.
 */

/** O prefixo que a exportação põe em todo `appId`; é o `build.appId` do package.json. */
const APP_ID_PREFIX = 'com.stealthy.jogo.'

/**
 * A forma do `id` do projeto, que é o que vem depois do prefixo. Igual, byte a byte, à
 * `GAME_ID` de `tools/game-identity.mjs`: as duas descrevem o mesmo identificador, e o que
 * a exportação gera a casca precisa aceitar.
 */
const GAME_ID = /^[a-z0-9][a-z0-9-]*-[0-9a-f]{8}$/

/**
 * 40 do trecho legível, o hífen e os 8 hexadecimais: o mesmo teto que a exportação respeita.
 * Sai exportado porque o teto que a exportação usa vive em `tools/game-identity.mjs`
 * (`MAX_SLUG` e `DIGEST_LENGTH`), e um teto maior lá produziria `appId` que a casca recusa —
 * jogo de volta à pasta dividida, calado. O teste amarra os dois lados.
 */
const MAX_ID = 40 + 1 + 8

/** O `appId` vira nome de pasta e chave de registro, e o caminho ainda cabe nos 260 do Windows. */
const MAX_APP_ID = APP_ID_PREFIX.length + MAX_ID

/** Este `appId` é um que a exportação produziria? Só ele pode virar pasta do sistema. */
function isSafeAppId(appId) {
  if (typeof appId !== 'string' || appId.length > MAX_APP_ID) return false
  if (!appId.startsWith(APP_ID_PREFIX)) return false
  return GAME_ID.test(appId.slice(APP_ID_PREFIX.length))
}

/**
 * O `appId` recusado em forma de pedaço de mensagem. O valor vem de arquivo, então é dado e
 * não instrução: controle, quebra de linha e marca de direção de texto sairiam do lugar na
 * linha do console e disfarçariam o que foi recusado. Maiúscula fica visível de propósito,
 * porque é ela que explica a recusa de um `Microsoft` da vida.
 */
function appIdForLog(value) {
  if (typeof value !== 'string') return '(não é texto)'
  if (value === '') return '(vazio)'

  const visible = value.slice(0, MAX_APP_ID).replace(/[^ -~]/g, '?')
  return value.length > MAX_APP_ID
    ? `${visible}… (cortado de ${value.length} caracteres)`
    : visible
}

module.exports = { APP_ID_PREFIX, GAME_ID, MAX_APP_ID, MAX_ID, appIdForLog, isSafeAppId }
