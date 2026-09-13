import { describe, expect, test } from 'vitest'

import { codeFromBlocks, ownershipOf } from './ownership'

import type { SavedWorkspace } from './fromWorkspace'

/**
 * A regra que decide se as peças podem reescrever um script. É o lugar onde a mão
 * única perde dado se errar, então cada caso aqui é uma forma de perder uma edição.
 */

const text = (saved: SavedWorkspace) => JSON.stringify(saved)

/** Uma moeda que some ao ser encostada: montagem completa. */
const coin = text({
  blocks: {
    blocks: [
      {
        type: 'stealthy_collide',
        fields: { TARGET: '' },
        inputs: { DO: { block: { type: 'stealthy_destroy' } } },
      },
    ],
  },
})

/** Um "mover" sem nada nos buracos: montagem pela metade. */
const unfinished = text({
  blocks: {
    blocks: [{ type: 'stealthy_update', inputs: { DO: { block: { type: 'stealthy_move' } } } }],
  },
})

describe('o código que as peças produzem', () => {
  test('montagem completa gera o script', () => {
    const result = codeFromBlocks(coin, 'Moeda')

    expect('code' in result && result.code).toContain('this.destroy()')
  })

  test('montagem pela metade devolve a frase, e não estoura', () => {
    expect(codeFromBlocks(unfinished, 'Coisa')).toEqual({
      problem: 'o bloco "mover" está com um buraco vazio.',
    })
  })

  test('arquivo de blocos corrompido vira frase, e não erro de JSON', () => {
    expect(codeFromBlocks('{ isto não é json', 'Coisa')).toEqual({
      problem: 'o arquivo de blocos está corrompido e não pôde ser lido.',
    })
  })

  // JSON válido com a forma errada: editado à mão ou saído de um merge. Antes, isto
  // estourava um TypeError durante o render e derrubava o editor inteiro.
  test.each([
    ['o arquivo é só null', 'null'],
    ['a lista de peças é um objeto', '{ "blocks": { "blocks": {} } }'],
    ['uma peça é null', '{ "blocks": { "blocks": [null] } }'],
    [
      'o buraco tem null no lugar da peça',
      '{ "blocks": { "blocks": [{ "type": "stealthy_update", "inputs": { "DO": { "block": null } } }] } }',
    ],
    ['a peça não diz o tipo', '{ "blocks": { "blocks": [{ "x": 1 }] } }'],
  ])('%s vira frase, e não exceção', (_, json) => {
    expect(codeFromBlocks(json, 'Coisa')).toEqual({
      problem: 'o arquivo de blocos tem uma peça que não dá para ler.',
    })
  })
})

describe('quem manda no script', () => {
  const generated = () => {
    const result = codeFromBlocks(coin, 'Moeda')
    if (!('code' in result)) throw new Error('a moeda deveria gerar código')
    return result.code
  }

  test('.ts igual ao que as peças geram: as peças continuam escrevendo', () => {
    expect(ownershipOf(coin, 'Moeda', generated())).toBe('blocks')
  })

  test('.ts editado à mão: as peças param, e a edição não some', () => {
    const edited = generated().replace('this.destroy()', "this.scene.sound.play('moeda')")
    expect(ownershipOf(coin, 'Moeda', edited)).toBe('hand')
  })

  test('uma linha a mais já conta como edição à mão', () => {
    expect(ownershipOf(coin, 'Moeda', `${generated()}// só um comentário\n`)).toBe('hand')
  })

  test('peças incompletas não mandam: sem código para comparar, a dúvida protege o arquivo', () => {
    // Se isto fosse "blocks", completar a montagem apagaria qualquer edição à mão.
    expect(ownershipOf(unfinished, 'Coisa', 'qualquer código editado à mão')).toBe('unknown')
  })

  test('arquivo de blocos corrompido também não manda', () => {
    expect(ownershipOf('{ quebrado', 'Coisa', 'código')).toBe('unknown')
  })

  test('peças pela metade, mas o .ts é o que elas escreveram por último: continuam mandando', () => {
    // Deixar um buraco vazio e ir olhar a aba Código não pode virar dúvida na volta.
    expect(ownershipOf(unfinished, 'Coisa', 'o que as peças escreveram', 'o que as peças escreveram')).toBe(
      'blocks',
    )
  })

  test('peças pela metade e .ts diferente do último escrito: a dúvida continua protegendo', () => {
    expect(ownershipOf(unfinished, 'Coisa', 'editado à mão', 'o que as peças escreveram')).toBe(
      'unknown',
    )
  })
})
