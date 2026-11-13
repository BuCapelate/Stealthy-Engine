import { describe, expect, test } from 'vitest'

import packaging from '../package.json'

import { APP_ID_PREFIX } from '../electron/game-app-id.cjs'

import {
  FALLBACK_APP_ID,
  FALLBACK_PRODUCT_NAME,
  GAME_ID,
  gameIdentity,
} from './game-identity.mjs'

/**
 * A identidade de cada jogo exportado nasce aqui, e este módulo não tinha teste próprio: o que
 * havia era cobertura de lado, por `tools/build-game.test.ts` e `electron/game-app-id.test.ts`.
 * A auditoria do `PL-4-07` cobrou, e o `CLAUDE.md` §5 já pedia — módulo puro nasce com o teste
 * ao lado.
 *
 * O que está em jogo quando algo aqui muda sem ninguém ver: dois jogos passam a dividir a pasta
 * de save e a trava de instância única, e quem joga perde o progresso sem uma linha de aviso.
 */

describe('a semente do id, quando o projeto ainda não tem um', () => {
  test('sai do nome, e dois nomes diferentes não dividem identidade', () => {
    const moedas = gameIdentity({ name: 'Pega Moedas' })
    const fuga = gameIdentity({ name: 'Fuga do Porão' })

    expect(moedas.id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
    expect(moedas.idIsNew).toBe(true)
    expect(fuga.id).not.toBe(moedas.id)
  })

  test('o mesmo nome dá sempre o mesmo id, que é o que preserva o save de quem já joga', () => {
    expect(gameIdentity({ name: 'Pega Moedas' }).id).toBe(gameIdentity({ name: 'Pega Moedas' }).id)
  })

  test('o resumo sai do nome cru, então dois nomes que a normalização juntaria seguem separados', () => {
    // É a afirmação que o comentário do módulo faz, e ela nunca tinha sido presa por teste:
    // sem o digest do nome cru, os dois virariam `heroi-fuga` e dividiriam pasta de save.
    const doisPontos = gameIdentity({ name: 'Herói: fuga' })
    const interrogacao = gameIdentity({ name: 'Herói? fuga' })

    expect(doisPontos.id.split('-').slice(0, -1).join('-')).toBe(
      interrogacao.id.split('-').slice(0, -1).join('-'),
    )
    expect(doisPontos.id).not.toBe(interrogacao.id)
  })

  test('nome longo é cortado, e o id não termina em hífen', () => {
    const { id } = gameIdentity({ name: 'a'.repeat(200) })

    expect(id).toMatch(GAME_ID)
    expect(id.split('-')[0].length).toBeLessThanOrEqual(40)
  })

  test('nome que não sobrevive a virar nome de arquivo cai na identidade de reserva', () => {
    // `???` não deixa letra nem número, e `slugFrom` devolve vazio; a cadeia de reserva é o
    // nome de reserva, e só depois o literal 'jogo'.
    const { id, productName } = gameIdentity({ name: '???' })

    expect(productName).toBe(FALLBACK_PRODUCT_NAME)
    expect(id).toMatch(GAME_ID)
  })

  test('o cifrão vira espaço, porque o NSIS o lê como variável e o instalador não sai', () => {
    expect(gameIdentity({ name: '$TEMP {jogo}' }).productName).toBe('TEMP {jogo}')
  })

  test('projeto sem nome, com nome vazio ou com nome que não é texto cai tudo no mesmo id', () => {
    // Registrado como limite conhecido, não como acerto: a semente é função do nome, e sem nome
    // não há o que a separe. É a pendência estreita que o `memory.md` mantém aberta.
    const semNome = gameIdentity({}).id
    expect(gameIdentity({ name: '' }).id).toBe(semNome)
    expect(gameIdentity({ name: 42 }).id).toBe(semNome)
    expect(gameIdentity(null).id).toBe(semNome)
  })
})

describe('o id que já está no projeto', () => {
  test('é aproveitado, e renomear o jogo não mexe nele', () => {
    const gravado = 'pega-moedas-1a2b3c4d'
    const identidade = gameIdentity({ name: 'Outro Nome Completamente', id: gravado })

    expect(identidade.id).toBe(gravado)
    expect(identidade.idIsNew).toBe(false)
    expect(identidade.productName).toBe('Outro Nome Completamente')
  })

  test('id fora da forma é descartado e semeado de novo, em vez de virar pasta', () => {
    for (const bad of ['MAIUSCULA-1a2b3c4d', 'sem-digest', '../fuga', '', 'a'.repeat(60) + '-1a2b3c4d']) {
      const { id, idIsNew } = gameIdentity({ name: 'Pega Moedas', id: bad })
      expect(id).toMatch(/^pega-moedas-[0-9a-f]{8}$/)
      expect(idIsNew).toBe(true)
    }
  })
})

describe('o appId, que é o que a casca recusa', () => {
  test('é a identidade de reserva mais o id', () => {
    const { appId, id } = gameIdentity({ name: 'Pega Moedas' })

    expect(appId).toBe(`${FALLBACK_APP_ID}.${id}`)
  })

  test('as três fontes da identidade de reserva dizem a mesma coisa', () => {
    // O empacotador lê o package.json, a exportação lê as constantes e a casca exige o
    // prefixo: mudar uma só deixaria o jogo exportado com identidade que a casca recusa.
    expect(FALLBACK_APP_ID).toBe(packaging.build.appId)
    expect(FALLBACK_PRODUCT_NAME).toBe(packaging.build.productName)
    expect(`${FALLBACK_APP_ID}.`).toBe(APP_ID_PREFIX)
  })

  test('sai sempre numa forma que a casca aceita', () => {
    // A exportação é quem produz a identidade: se ela sair fora da forma, a casca recusa e o
    // jogo volta calado a dividir a pasta do sistema. Vale para nome hostil também.
    for (const name of ['Pega Moedas', 'Herói: fuga', '???', 'a'.repeat(200), 'con', 'nul']) {
      expect(gameIdentity({ name }).appId).toMatch(
        /^com\.stealthy\.jogo\.[a-z0-9][a-z0-9-]*-[0-9a-f]{8}$/,
      )
    }
  })
})

describe('o productName, que é o nome que quem joga vê', () => {
  test('sai do nome do projeto quando ele serve de nome de arquivo', () => {
    expect(gameIdentity({ name: 'Pega Moedas' }).productName).toBe('Pega Moedas')
  })

  test('o que não serve é limpo, e dois nomes limpos iguais seguem com appId diferente', () => {
    const doisPontos = gameIdentity({ name: 'Herói: fuga' })
    const interrogacao = gameIdentity({ name: 'Herói? fuga' })

    expect(doisPontos.productName).toBe('Herói fuga')
    expect(interrogacao.productName).toBe(doisPontos.productName)
    expect(interrogacao.appId).not.toBe(doisPontos.appId)
  })
})
