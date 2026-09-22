import { describe, expect, test } from 'vitest'

import { Save } from './Save'
import { Scene } from './Scene'

import type { SaveStorage, SaveValue } from './Save'

/** Um armazenamento que conta as gravações e guarda o que recebeu, já serializado. */
function recording(stored: unknown = {}) {
  const writes: string[] = []
  const storage: SaveStorage = {
    read: () => stored,
    write: (values: Readonly<Record<string, SaveValue>>) => {
      writes.push(JSON.stringify(values))
    },
  }
  return { storage, writes }
}

describe('ler', () => {
  test('chave que não existe devolve o padrão', () => {
    expect(new Save().get('recorde', 0)).toBe(0)
  })

  test('o que estava guardado volta ao abrir', () => {
    const save = new Save(recording({ recorde: 12, nome: 'Ana', venceu: true }).storage)

    expect(save.get('recorde', 0)).toBe(12)
    expect(save.get('nome', '')).toBe('Ana')
    expect(save.get('venceu', false)).toBe(true)
  })

  test('valor de outro tipo devolve o padrão, e não um texto no lugar de número', () => {
    const save = new Save(recording({ recorde: '12' }).storage)

    expect(save.get('recorde', 0)).toBe(0)
  })

  test('arquivo mexido à mão: o que não é valor de save fica de fora', () => {
    const save = new Save(
      recording({ bom: 1, lista: [1, 2], objeto: { a: 1 }, nulo: null, infinito: Infinity }).storage,
    )

    expect(save.has('bom')).toBe(true)
    expect(save.has('lista')).toBe(false)
    expect(save.has('objeto')).toBe(false)
    expect(save.has('nulo')).toBe(false)
    expect(save.has('infinito')).toBe(false)
  })

  test('save que não é objeto vira save vazio, e não erro', () => {
    expect(new Save(recording([1, 2]).storage).has('0')).toBe(false)
    expect(new Save(recording('texto').storage).get('x', 5)).toBe(5)
  })

  test('uma chave __proto__ no arquivo é só uma chave', () => {
    const save = new Save(recording(JSON.parse('{"__proto__": 7}')).storage)

    expect(save.get('__proto__', 0)).toBe(7)
    expect(save.get('toString', 'nada')).toBe('nada')
  })
})

describe('gravar', () => {
  test('mexer não grava na hora; o flush grava uma vez', () => {
    const { storage, writes } = recording()
    const save = new Save(storage)

    save.set('recorde', 1)
    save.set('recorde', 2)
    save.set('moedas', 3)
    expect(writes).toEqual([])

    save.flush()
    expect(writes).toEqual(['{"recorde":2,"moedas":3}'])
  })

  test('sem mudança não há gravação, nem guardando o mesmo valor de novo', () => {
    const { storage, writes } = recording({ recorde: 2 })
    const save = new Save(storage)

    save.flush()
    save.set('recorde', 2)
    save.flush()

    expect(writes).toEqual([])
  })

  test('apagar uma chave e apagar tudo também gravam', () => {
    const { storage, writes } = recording({ a: 1, b: 2 })
    const save = new Save(storage)

    save.remove('a')
    save.flush()
    save.clear()
    save.flush()

    expect(writes).toEqual(['{"b":2}', '{}'])
  })

  test('apagar o que não existe não grava', () => {
    const { storage, writes } = recording()
    const save = new Save(storage)

    save.remove('nada')
    save.clear()
    save.flush()

    expect(writes).toEqual([])
  })
})

describe('o que não cabe no save', () => {
  test.each([
    ['NaN', Number.NaN],
    ['infinito', Infinity],
    ['objeto', { a: 1 }],
    ['lista', [1]],
    ['null', null],
  ])('%s é recusado dizendo a chave', (_, value) => {
    expect(() => new Save().set('recorde', value as unknown as SaveValue)).toThrow(
      'save.set("recorde"): o valor deveria ser número, texto ou true/false.',
    )
  })

  test('chave vazia é recusada', () => {
    expect(() => new Save().set('', 1)).toThrow('a chave deveria ser um texto não vazio')
  })

  test('chave só com espaços também, como nos blocos', () => {
    expect(() => new Save().set('   ', 1)).toThrow('a chave deveria ser um texto não vazio')
  })
})

describe('quando quem grava falha', () => {
  test('a mudança continua pendente, e o próximo flush tenta de novo', () => {
    let fails = true
    const writes: string[] = []
    const save = new Save({
      read: () => ({}),
      write: (values) => {
        if (fails) throw new Error('disco cheio')
        writes.push(JSON.stringify(values))
      },
    })

    save.set('recorde', 3)
    expect(() => save.flush()).toThrow('disco cheio')

    fails = false
    save.flush()
    expect(writes).toEqual(['{"recorde":3}'])
  })
})

describe('na cena', () => {
  test('a cena tem um save, que numa cena solta vive só na memória', () => {
    const scene = new Scene()
    scene.save.set('recorde', 3)

    expect(scene.save.get('recorde', 0)).toBe(3)
    expect(new Scene().save.get('recorde', 0)).toBe(0)
  })
})
