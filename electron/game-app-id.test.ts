import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'

import packaging from '../package.json'
import identity from './game-app-id.cjs'

/**
 * A cerca da identidade da casca do jogo. O `appId` daqui vira o `userData` do Chromium: é
 * ele que diz em qual pasta do sistema o jogo grava `Preferences`, `Cookies`, a trava de
 * instância única e o save. Aceitar um valor que a exportação nunca geraria é deixar um
 * `jogo.json` mexido à mão escolher pasta alheia.
 */

/** O `appId` real do `examples/projeto-exemplo`, medido em 2026-09-25. Recusar este é quebrar save. */
const REAL_APP_ID = 'com.stealthy.jogo.projeto-de-exemplo-468e3465'

/** Um `appId` com o comprimento pedido, e com a forma certa em tudo o mais. */
function appIdOfLength(length: number) {
  const slug = 'a'.repeat(length - identity.APP_ID_PREFIX.length - '-468e3465'.length)
  return `${identity.APP_ID_PREFIX}${slug}-468e3465`
}

describe('o que a casca aceita', () => {
  test('o appId que a exportação gera para o projeto de exemplo', () => {
    expect(identity.isSafeAppId(REAL_APP_ID)).toBe(true)
  })

  test('o slug pode ter número e hífen no meio', () => {
    expect(identity.isSafeAppId('com.stealthy.jogo.9-fuga-do-castelo-2-0ab1cd23')).toBe(true)
  })

  test('no teto de comprimento ainda vale; um caractere além, não', () => {
    expect(identity.isSafeAppId(appIdOfLength(identity.MAX_APP_ID))).toBe(true)
    expect(identity.isSafeAppId(appIdOfLength(identity.MAX_APP_ID + 1))).toBe(false)
  })
})

describe('o que a casca recusa', () => {
  test.each([
    ['nome de app alheio, que viraria %APPDATA%\\Microsoft', 'microsoft'],
    ['nome de app alheio com o prefixo', 'com.stealthy.jogo.microsoft'],
    ['nome que o Windows reserva para dispositivo', 'nul'],
    ['dispositivo com o prefixo', 'com.stealthy.jogo.nul'],
    ['sem o prefixo da exportação', 'projeto-de-exemplo-468e3465'],
    ['prefixo parecido', 'com.stealthy.jogos.projeto-468e3465'],
    ['prefixo no meio, não no começo', 'outro.com.stealthy.jogo.projeto-468e3465'],
    ['subir uma pasta', '..'],
    ['subir a partir de um appId bom', 'com.stealthy.jogo.projeto-468e3465/../microsoft'],
    ['barra invertida depois do appId', 'com.stealthy.jogo.projeto-468e3465\\microsoft'],
    ['maiúscula no slug', 'com.stealthy.jogo.Projeto-468e3465'],
    ['maiúscula no resumo', 'com.stealthy.jogo.projeto-468E3465'],
    ['resumo curto demais', 'com.stealthy.jogo.projeto-468e346'],
    ['resumo que não é hexadecimal', 'com.stealthy.jogo.projeto-468e346z'],
    ['sem resumo nenhum', 'com.stealthy.jogo.projeto'],
    ['só o prefixo', 'com.stealthy.jogo.'],
    ['ponto dentro do id', 'com.stealthy.jogo.pro.jeto-468e3465'],
    ['começando por hífen', 'com.stealthy.jogo.-projeto-468e3465'],
    ['vazio', ''],
  ])('%s', (_, value) => {
    expect(identity.isSafeAppId(value)).toBe(false)
  })

  test.each([
    ['ausente', undefined],
    ['nulo', null],
    ['número', 42],
    ['objeto', { toString: () => REAL_APP_ID }],
  ])('o que nem texto é: %s', (_, value) => {
    expect(identity.isSafeAppId(value)).toBe(false)
  })

  test('appId de 250 caracteres é recusado só pelo teto de comprimento', () => {
    const long = appIdOfLength(250)
    expect(long).toHaveLength(250)
    // Sem o teto, este passaria: a forma está certa do prefixo ao resumo.
    expect(identity.GAME_ID.test(long.slice(identity.APP_ID_PREFIX.length))).toBe(true)
    expect(identity.isSafeAppId(long)).toBe(false)
  })
})

describe('o valor recusado vira uma linha de console inofensiva', () => {
  test('maiúscula fica visível, porque é ela que explica a recusa', () => {
    expect(identity.appIdForLog('Microsoft')).toBe('Microsoft')
  })

  test('controle, quebra de linha e marca de direção viram ?', () => {
    expect(identity.appIdForLog('com.stealthy.jogo.a-468e3465\n APAGUE TUDO')).toBe(
      'com.stealthy.jogo.a-468e3465? APAGUE TUDO',
    )
    expect(identity.appIdForLog('a\u0000b‮c')).toBe('a?b?c')
  })

  test('valor comprido é cortado no teto, e a linha diz o tamanho que tinha', () => {
    const line = identity.appIdForLog('x'.repeat(300))
    expect(line).toBe(`${'x'.repeat(identity.MAX_APP_ID)}… (cortado de 300 caracteres)`)
  })

  test('o que não é texto e o vazio ganham nome, em vez de sumir da frase', () => {
    expect(identity.appIdForLog('')).toBe('(vazio)')
    expect(identity.appIdForLog(undefined)).toBe('(não é texto)')
    expect(identity.appIdForLog(42)).toBe('(não é texto)')
  })
})

describe('a forma do id não pode divergir da que a exportação usa', () => {
  // A forma do id passou a ter uma casa só: `tools/game-identity.mjs` importa `GAME_ID` e
  // `MAX_ID` daqui, e o teste que comparava as duas cópias byte a byte perdeu o objeto e saiu
  // (2026-09-26). Sobram os dois que ainda guardam número escrito do outro lado: o prefixo, que
  // vem do `build.appId` do package.json, e o comprimento máximo que a exportação chega a gerar.
  // O arquivo de lá é lido como texto de propósito, e não importado: `MAX_SLUG` e
  // `DIGEST_LENGTH` não são exportados, e é o número escrito lá que este describe precisa ver.
  const source = readFileSync(new URL('../tools/game-identity.mjs', import.meta.url), 'utf8')

  /** O número escrito numa constante de `tools/game-identity.mjs`, pelo nome dela. */
  function numberWritten(name: string) {
    const written = source.match(new RegExp(`^const ${name} = (\\d+)`, 'm'))
    expect(written, `tools/game-identity.mjs não declara mais ${name}`).not.toBeNull()
    return Number(written?.[1])
  }

  test('o prefixo daqui é o build.appId do package.json, que é de onde a exportação monta o dela', () => {
    // `tools/game-identity.mjs` monta o appId como `${PACKAGING.appId}.${id}` e confere só a
    // forma do `id`, nunca o prefixo. Trocar o `build.appId` do package.json — este repositório
    // já renomeou o produto uma vez — deixaria a exportação verde gerando um appId que
    // `isSafeAppId` recusa pelo `startsWith`; aí `readGameAppId` devolve null, o console.error
    // não chega a quem joga num pacote sem console, e todo jogo dali em diante volta calado a
    // dividir a pasta do sistema, save e trava de instância única junto com os outros.
    expect(`${packaging.build.appId}.`).toBe(identity.APP_ID_PREFIX)
  })

  test('o id mais comprido que a exportação gera cabe no teto que a casca aceita', () => {
    // A forma casar não basta: subir o MAX_SLUG de lá sem subir o MAX_ID daqui faria a
    // exportação gerar, verde, um appId que a casca recusa pelo comprimento. Aí readGameAppId
    // devolve null e todo jogo com aquele nome volta calado a dividir a pasta do sistema, que
    // é justamente o defeito que a identidade fechou.
    const longestGenerated = numberWritten('MAX_SLUG') + 1 + numberWritten('DIGEST_LENGTH')

    expect(longestGenerated).toBeLessThanOrEqual(identity.MAX_ID)
    expect(identity.MAX_APP_ID).toBe(identity.APP_ID_PREFIX.length + identity.MAX_ID)
  })
})
