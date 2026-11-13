import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

/**
 * A identidade de um jogo exportado: o nome que quem joga vê e o `appId` com que o sistema
 * separa um app de outro. O `appId` sai do **`id` do `projeto.json`**, que nunca muda; o
 * `productName` sai do nome, que o autor pode trocar quando quiser.
 *
 * Por que não sai do nome: o `appId` vira a pasta de save do jogo instalado. Enquanto ele
 * saía do nome, renomear um jogo já distribuído levava todo jogador a uma pasta vazia, e o
 * progresso sumia sem aviso — a perda que este módulo passou a evitar.
 *
 * O `id` de um projeto que ainda não tem é semeado com exatamente o valor que o nome dele
 * produzia antes desta mudança. Assim o `appId` de um jogo já distribuído não muda nem um
 * byte, e ninguém precisa migrar save nenhum.
 *
 * O nome do projeto é entrada de borda: o `projeto.json` pode ter vindo de fora. Aqui ele
 * passa pela mesma regra de nome de arquivo do `electron/safe-name.cjs`, e o que não
 * sobrevive cai na identidade de reserva (`FALLBACK_PRODUCT_NAME`).
 *
 * `productName` é para quem joga, e pode repetir entre dois jogos de nome igual. O `appId`
 * é o único: quem precisa separar jogo de jogo em disco usa ele.
 */

const require = createRequire(import.meta.url)
const { unsafeReason } = require('../electron/safe-name.cjs')

// A forma do id e o teto dele vêm da casca, que é quem recusa: identidade que a exportação
// gerasse fora dessa forma faria o jogo voltar calado a dividir pasta de save com os outros.
// Duas cópias da mesma regra é como elas divergem, e por isso aqui só há uma.
const { APP_ID_PREFIX, GAME_ID, MAX_ID, isSafeAppId } = require('../electron/game-app-id.cjs')

export { GAME_ID }

// O electron-builder apaga o bloco `build` do package.json empacotado, então a engine
// instalada não tem de onde ler a identidade de reserva: ela mora aqui.
export const FALLBACK_APP_ID = 'com.stealthy.jogo'
export const FALLBACK_PRODUCT_NAME = 'Jogo Stealthy'

/** Vira nome de pasta e de executável, e o caminho instalado ainda tem de caber nos 260 do Windows. */
const MAX_PRODUCT_NAME = 60

/** O trecho legível do `appId`, curto porque ele também vira chave de registro. */
const MAX_SLUG = 40

/** 8 hexadecimais deixam nomes diferentes longe do mesmo id e mantêm o id legível. */
const DIGEST_LENGTH = 8

/** Ponto e espaço nas pontas criam um segundo nome para a mesma pasta, e o safe-name recusa os dois. */
function trimEdges(name) {
  return name.replace(/^[ .]+/, '').replace(/[ .]+$/, '')
}

/**
 * O nome do projeto reduzido a um nome de arquivo, ou null quando não sobra nada dele. A
 * pergunta "este caractere vale?" vai ao próprio `unsafeReason`, com uma letra de cada
 * lado: sem elas a resposta viria das regras de começo e fim de nome, não do caractere.
 */
function displayNameFrom(name) {
  let kept = ''
  // `$` é o marcador de variável do NSIS: o electron-builder o dobra no script e o instalador quebra.
  for (const char of name) kept += char !== '$' && unsafeReason(`a${char}a`) === null ? char : ' '

  const cut = trimEdges(trimEdges(kept.replace(/\s+/g, ' ')).slice(0, MAX_PRODUCT_NAME))
  if (cut === '' || unsafeReason(cut) !== null) return null
  return cut
}

/** O trecho legível do `appId`: letra sem acento, número e hífen, que é o que ele aceita. */
function slugFrom(name) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG)
    .replace(/^-+|-+$/g, '')
}

/**
 * O `id` do projeto, ou o valor com que semeá-lo quando ele ainda não tem. A semente é o
 * `<slug>-<digest>` que o nome produzia antes de o `id` existir: é isso que faz o `appId` de
 * um jogo já distribuído continuar igual, e ninguém perder save na atualização.
 */
function gameIdFrom(project) {
  const stored = project?.id
  if (typeof stored === 'string' && stored.length <= MAX_ID && GAME_ID.test(stored)) {
    return { id: stored, isNew: false }
  }

  const name = typeof project?.name === 'string' ? project.name : ''
  const slug = slugFrom(name) || slugFrom(displayNameFrom(name) ?? FALLBACK_PRODUCT_NAME) || 'jogo'

  // O resumo sai do nome cru: dois nomes que a normalização deixaria iguais, como
  // "Herói: fuga" e "Herói? fuga", seguem com appId diferente. Sem ele, dividiriam a
  // pasta de save do jogo instalado, que é o defeito que esta identidade fecha.
  const digest = createHash('sha256').update(name, 'utf8').digest('hex').slice(0, DIGEST_LENGTH)

  return { id: `${slug}-${digest}`, isNew: true }
}

/**
 * A identidade do jogo, a partir do `projeto.json` já lido. `idIsNew` diz que o projeto
 * ainda não tinha `id` e que a exportação precisa gravar este de volta — sem isso a
 * identidade seria recalculada a cada exportação e voltaria a depender do nome.
 */
export function gameIdentity(project) {
  const name = typeof project?.name === 'string' ? project.name : ''
  const productName = displayNameFrom(name) ?? FALLBACK_PRODUCT_NAME
  const { id, isNew } = gameIdFrom(project)
  const appId = `${APP_ID_PREFIX}${id}`

  // A exportação é quem produz a identidade, e a casca é quem recusa: identidade fora da
  // forma faria o jogo voltar calado a dividir pasta de save e trava com todos os outros.
  if (!isSafeAppId(appId)) {
    throw new Error(`A identidade gerada para o jogo não tem a forma esperada: ${appId}.`)
  }

  // O prefixo tem duas fontes: a identidade de reserva deste módulo e a que a casca exige.
  // Divergiram, o jogo empacotado abre com uma identidade que a casca recusa — e o teste
  // disso é a exportação, que é tarde demais.
  if (`${FALLBACK_APP_ID}.` !== APP_ID_PREFIX) {
    throw new Error(
      `A identidade de reserva (${FALLBACK_APP_ID}) não bate com o prefixo que a casca exige (${APP_ID_PREFIX}).`,
    )
  }

  return { productName, appId, id, idIsNew: isNew }
}
