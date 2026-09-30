import { describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { Scene } from './Scene'
import { Sound } from './Sound'
import { TileMap } from './TileMap'
import { box } from './shapes'
import { FIXED_STEP } from './settings'

/** Conta quantas vezes foi atualizada, para o teste enxergar quem o laço pulou. */
class Counter extends Entity {
  updates = 0
  hitbox = box(4, 4)

  update() {
    this.updates++
  }
}

/** Sobrepõe qualquer coisa por perto e registra com quem bateu. */
class Toucher extends Entity {
  hits: Entity[] = []
  hitbox = box(10, 10, 0, 0)

  onCollide(other: Entity) {
    this.hits.push(other)
  }
}

describe('remoção durante o passo', () => {
  test('remover no meio do laço não faz o laço pular ninguém', () => {
    const scene = new Scene()
    const all = [0, 1, 2, 3, 4].map((i) => scene.add(new Counter(i * 100, 0)))

    // A primeira tira a segunda da cena bem no meio da varredura.
    all[0].update = function () {
      this.updates++
      scene.remove(all[1])
    }

    expect(() => scene.update(FIXED_STEP)).not.toThrow()

    expect(all[0].updates).toBe(1)
    expect(all[1].updates).toBe(0)
    expect(all[2].updates).toBe(1)
    expect(all[3].updates).toBe(1)
    expect(all[4].updates).toBe(1)
  })

  test('quem foi removido sai da cena ao fim do passo', () => {
    const scene = new Scene()
    const kept = scene.add(new Counter(0, 0))
    const dropped = scene.add(new Counter(100, 0))

    kept.update = function () {
      this.updates++
      scene.remove(dropped)
    }

    scene.update(FIXED_STEP)
    expect(scene.entities).toEqual([kept])
  })

  test('remover fora do passo tira da lista na hora', () => {
    const scene = new Scene()
    const kept = scene.add(new Counter(0, 0))
    const dropped = scene.add(new Counter(100, 0))

    scene.remove(dropped)
    expect(scene.entities).toEqual([kept])
  })

  test('destruir e depois remover no mesmo passo não engole o onDestroy', () => {
    const scene = new Scene()
    let destroyCalls = 0

    const doomed = scene.add(new Counter(0, 0))
    doomed.onDestroy = () => {
      destroyCalls++
    }

    const trigger = scene.add(new Counter(100, 0))
    trigger.update = () => {
      doomed.destroy()
      scene.remove(doomed)
    }

    scene.update(FIXED_STEP)

    expect(destroyCalls).toBe(1)
    expect(scene.entities).toEqual([trigger])
  })

  test('remover não chama onDestroy, destruir chama', () => {
    const scene = new Scene()
    let removedCalls = 0
    let destroyedCalls = 0

    const removed = scene.add(new Counter(0, 0))
    removed.onDestroy = () => {
      removedCalls++
    }
    const destroyed = scene.add(new Counter(100, 0))
    destroyed.onDestroy = () => {
      destroyedCalls++
    }

    removed.update = () => scene.remove(removed)
    destroyed.update = () => destroyed.destroy()

    scene.update(FIXED_STEP)

    expect(removedCalls).toBe(0)
    expect(destroyedCalls).toBe(1)
    expect(scene.entities).toEqual([])
  })
})

describe('passo que lança', () => {
  test('depois de um passo que lançou, remover fora do passo tira da lista na hora', () => {
    const scene = new Scene()
    const thrower = scene.add(new Counter(0, 0))
    const dropped = scene.add(new Counter(100, 0))

    thrower.update = () => {
      throw new Error('falha no script')
    }

    expect(() => scene.update(FIXED_STEP)).toThrow('falha no script')

    scene.remove(dropped)

    expect(scene.entities).toEqual([thrower])
    expect(dropped.alive).toBe(true)
  })

  test('depois de um passo que lançou, remover fora do passo não vira destroy', () => {
    const scene = new Scene()
    let destroyCalls = 0
    let explodes = true

    const thrower = scene.add(new Counter(0, 0))
    thrower.update = function () {
      this.updates++
      if (explodes) throw new Error('falha no script')
    }

    const dropped = scene.add(new Counter(100, 0))
    dropped.onDestroy = () => {
      destroyCalls++
    }

    expect(() => scene.update(FIXED_STEP)).toThrow('falha no script')
    explodes = false

    dropped.destroy()
    scene.remove(dropped)
    scene.update(FIXED_STEP)

    expect(destroyCalls).toBe(0)
    expect(scene.entities).toEqual([thrower])
  })

  test('destruição pendente de um passo que lançou sai no passo seguinte', () => {
    const scene = new Scene()
    let destroyCalls = 0
    let explodes = true

    const doomed = scene.add(new Counter(0, 0))
    doomed.onDestroy = () => {
      destroyCalls++
    }

    const thrower = scene.add(new Counter(100, 0))
    thrower.update = function () {
      this.updates++
      doomed.destroy()
      if (explodes) throw new Error('falha no script')
    }

    expect(() => scene.update(FIXED_STEP)).toThrow('falha no script')
    expect(destroyCalls).toBe(0)

    explodes = false
    scene.update(FIXED_STEP)

    expect(destroyCalls).toBe(1)
    expect(scene.entities).toEqual([thrower])
  })
})

describe('contato entre entidades', () => {
  test('quem morre no meio da varredura não bate em mais ninguém', () => {
    const scene = new Scene()
    const dying = scene.add(new Toucher(0, 0))
    scene.add(new Toucher(2, 0))
    scene.add(new Toucher(4, 0))

    dying.onCollide = function (other: Entity) {
      this.hits.push(other)
      this.destroy()
    }

    scene.update(FIXED_STEP)

    expect(dying.hits).toHaveLength(1)

    // E o outro lado também não pode ter recebido a batida de quem já morreu.
    const survivors = scene.find(Toucher)
    expect(survivors.filter((t) => t.hits.includes(dying))).toEqual([])
  })

  test('os dois lados do par são avisados', () => {
    const scene = new Scene()
    const a = scene.add(new Toucher(0, 0))
    const b = scene.add(new Toucher(2, 0))

    scene.update(FIXED_STEP)

    expect(a.hits).toEqual([b])
    expect(b.hits).toEqual([a])
  })

  test('entidade sem colisão é ignorada no contato', () => {
    const scene = new Scene()
    const a = scene.add(new Toucher(0, 0))
    const decoration = scene.add(new Toucher(2, 0))
    decoration.collidable = false

    scene.update(FIXED_STEP)

    expect(a.hits).toEqual([])
    expect(decoration.hits).toEqual([])
  })
})

describe('ciclo de vida', () => {
  test('onDestroy pode colocar outra entidade na cena', () => {
    const scene = new Scene()
    const bomb = scene.add(new Counter(0, 0))
    const debris = new Counter(50, 50)

    bomb.update = () => bomb.destroy()
    bomb.onDestroy = () => {
      scene.add(debris)
    }

    scene.update(FIXED_STEP)
    expect(scene.entities).toEqual([debris])
  })

  test('onDestroy pode matar quem a varredura já passou, e ainda sai no mesmo passo', () => {
    const scene = new Scene()
    const first = scene.add(new Counter(0, 0))
    const trigger = scene.add(new Counter(50, 0))
    const last = scene.add(new Counter(100, 0))
    let lastDestroyed = 0

    last.onDestroy = () => {
      lastDestroyed++
    }
    trigger.update = () => trigger.destroy()
    trigger.onDestroy = () => last.destroy()

    scene.update(FIXED_STEP)

    expect(scene.entities).toEqual([first])
    expect(lastDestroyed).toBe(1)
  })

  test('entidade criada durante o passo só atualiza no passo seguinte', () => {
    const scene = new Scene()
    const parent = scene.add(new Counter(0, 0))
    const child = new Counter(50, 0)
    let added = false

    parent.update = function () {
      this.updates++
      if (!added) {
        scene.add(child)
        added = true
      }
    }

    scene.update(FIXED_STEP)
    expect(child.updates).toBe(0)

    scene.update(FIXED_STEP)
    expect(child.updates).toBe(1)
  })
})

describe('buscas e mapa', () => {
  test('find devolve só as vivas do tipo pedido', () => {
    const scene = new Scene()
    const first = scene.add(new Counter(0, 0))
    const second = scene.add(new Counter(50, 0))
    scene.add(new Toucher(100, 0))

    expect(scene.find(Counter)).toEqual([first, second])
    expect(scene.first(Counter)).toBe(first)

    second.destroy()
    expect(scene.find(Counter)).toEqual([first])
  })

  test('overlapping não devolve a própria entidade', () => {
    const scene = new Scene()
    const a = scene.add(new Toucher(0, 0))
    const b = scene.add(new Toucher(2, 0))

    expect(scene.overlapping(a)).toEqual([b])
  })

  test('sem mapa nada é parede', () => {
    const scene = new Scene()
    expect(scene.isSolid(0, 0)).toBe(false)
    expect(scene.tileMap).toBeNull()
  })

  test('o mapa adicionado vira a fonte de paredes e do tamanho do tile', () => {
    const scene = new Scene()
    const map = scene.add(
      new TileMap(
        [
          [1, 0],
          [0, 0],
        ],
        { tileSize: 32 },
      ),
    )

    expect(scene.tileMap).toBe(map)
    expect(scene.tileSize).toBe(32)
    expect(scene.isSolid(0, 0)).toBe(true)
    expect(scene.isSolid(1, 1)).toBe(false)
    expect(scene.isSolid(9, 9)).toBe(true)
  })
})

describe('som da cena', () => {
  test('a entidade chega ao som sem ninguém ligar nada à mão', () => {
    const scene = new Scene()
    const entity = scene.add(new Entity(0, 0))

    expect(entity.scene.sound).toBe(scene.sound)
  })

  test('a cena aceita o som de fora, que é como o jogo entrega o dele', () => {
    const sound = new Sound()
    const scene = new Scene(undefined, sound)

    expect(scene.sound).toBe(sound)
  })

  test('cena sem som declarado ganha um próprio', () => {
    expect(new Scene().sound).toBeInstanceOf(Sound)
  })

  test('tocar som que não foi carregado avisa no console, sem quebrar o jogo', () => {
    const scene = new Scene()
    const warning = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => scene.sound.play('inexistente')).not.toThrow()
    expect(warning).toHaveBeenCalled()

    warning.mockRestore()
  })
})
