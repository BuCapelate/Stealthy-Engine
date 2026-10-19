import { describe, expect, test } from 'vitest'

import { codeFromBlocks, ownershipOf } from './ownership'

import type { SavedBlock, SavedWorkspace } from './fromWorkspace'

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

/**
 * O `se` entra na regra pelos buracos dele: condição vazia e corpo vazio são o estado
 * normal de quem está montando. Nenhum dos dois pode virar `blocks`, que reescreveria o
 * `.ts` por cima de uma edição à mão assim que a montagem ficasse completa.
 */
describe('o se e a montagem pela metade', () => {
  const always: SavedBlock = { type: 'stealthy_boolean', fields: { BOOL: 'TRUE' } }
  const destroy: SavedBlock = { type: 'stealthy_destroy' }

  const withCollide = (body: SavedBlock) =>
    text({
      blocks: {
        blocks: [{ type: 'stealthy_collide', fields: { TARGET: '' }, inputs: { DO: { block: body } } }],
      },
    })

  const ifWith = (inputs: Record<string, { block: SavedBlock }>): SavedBlock => ({
    type: 'stealthy_if',
    inputs,
  })

  const noCondition = withCollide(ifWith({ DO: { block: destroy } }))
  const noBody = withCollide(ifWith({ IF: { block: always } }))
  const complete = withCollide(ifWith({ IF: { block: always }, DO: { block: destroy } }))

  const handEdited = 'código que alguém escreveu à mão'

  test('se sem condição não gera nada: a frase aponta o buraco', () => {
    const result = codeFromBlocks(noCondition, 'Coisa')

    expect('problem' in result && result.problem).toMatch(/buraco vazio/)
  })

  test('se sem condição não manda no .ts: a dúvida protege a edição à mão', () => {
    expect(ownershipOf(noCondition, 'Coisa', handEdited)).toBe('unknown')
  })

  test('se com a condição e sem corpo não toma o .ts para si', () => {
    // Pode até gerar código (o se vazio é podado), mas nunca pode declarar `blocks`
    // sobre um texto que as peças não escreveram.
    expect(ownershipOf(noBody, 'Coisa', handEdited)).not.toBe('blocks')
  })

  test('se completo gera, e o .ts igual ao gerado continua com as peças', () => {
    const result = codeFromBlocks(complete, 'Moeda')
    if (!('code' in result)) throw new Error('o se completo deveria gerar código')

    expect(result.code).toContain('if (true)')
    expect(ownershipOf(complete, 'Moeda', result.code)).toBe('blocks')
  })

  test('se completo sobre um .ts editado à mão: as peças ficam de fora', () => {
    // A cena do prejuízo: o .ts foi editado, a montagem fecha, e nada pode reescrevê-lo.
    expect(ownershipOf(complete, 'Moeda', handEdited)).toBe('hand')
  })

  test('se pela metade, com o .ts que as peças escreveram por último: continuam mandando', () => {
    expect(ownershipOf(noCondition, 'Coisa', 'escrito pelas peças', 'escrito pelas peças')).toBe('blocks')
  })

  test('se pela metade, com o .ts editado depois do último escrito: continua desconhecido', () => {
    expect(ownershipOf(noCondition, 'Coisa', handEdited, 'escrito pelas peças')).toBe('unknown')
  })
})

/**
 * Arquivo de projeto vem de outra pessoa. Encaixe sem fim estoura a pilha com um
 * `RangeError`, e esta camada relança tudo o que não é `BlockError`, o que derrubaria o
 * editor. O limite tem de chegar aqui como frase.
 */
describe('encaixe fundo demais', () => {
  const always: SavedBlock = { type: 'stealthy_boolean', fields: { BOOL: 'TRUE' } }
  const destroy: SavedBlock = { type: 'stealthy_destroy' }

  const wrap = (body: SavedBlock) =>
    text({
      blocks: {
        blocks: [{ type: 'stealthy_collide', fields: { TARGET: '' }, inputs: { DO: { block: body } } }],
      },
    })

  /** Um `se` cuja condição é `não`, `não`, `não`... por `levels` vezes. */
  const nots = (levels: number): SavedBlock => {
    let condition = always
    for (let i = 0; i < levels; i += 1) {
      condition = { type: 'stealthy_not', inputs: { BOOL: { block: condition } } }
    }
    return { type: 'stealthy_if', inputs: { IF: { block: condition }, DO: { block: destroy } } }
  }

  /** Um `se` dentro de um `se`, por `levels` vezes. */
  const ifs = (levels: number): SavedBlock => {
    let body = destroy
    for (let i = 0; i < levels; i += 1) {
      body = { type: 'stealthy_if', inputs: { IF: { block: always }, DO: { block: body } } }
    }
    return body
  }

  test.each([
    ['condições encaixadas em não', wrap(nots(200))],
    ['se dentro de se', wrap(ifs(200))],
  ])('%s: vira frase em pt-BR, e não RangeError', (_, json) => {
    const result = codeFromBlocks(json, 'Coisa')

    expect('problem' in result && result.problem).toMatch(/peças demais/)
  })

  test('o limite chega em ownershipOf como dúvida, sem derrubar quem chama', () => {
    expect(ownershipOf(wrap(ifs(200)), 'Coisa', 'código editado à mão')).toBe('unknown')
  })

  test('encaixe razoável continua passando', () => {
    expect('code' in codeFromBlocks(wrap(ifs(5)), 'Coisa')).toBe(true)
  })
})
