import { describe, expect, test, vi } from 'vitest'

import { Animation } from './Animation'
import { Entity } from './Entity'
import { HudLayer } from './Hud'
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

describe('onStart', () => {
  test('roda uma vez antes do primeiro update, e não repete', () => {
    const scene = new Scene()
    const order: string[] = []

    const entity = scene.add(new Counter(0, 0))
    entity.onStart = () => order.push('start')
    entity.update = () => order.push('update')

    scene.update(FIXED_STEP)
    scene.update(FIXED_STEP)

    expect(order).toEqual(['start', 'update', 'update'])
  })

  test('a cena já está montada no onStart: a entidade enxerga as outras', () => {
    const scene = new Scene()
    let seen = 0

    const first = scene.add(new Counter(0, 0))
    first.onStart = () => {
      seen = scene.find(Counter).length
    }
    scene.add(new Counter(100, 0))

    scene.update(FIXED_STEP)

    expect(seen).toBe(2)
  })

  test('entidade criada durante o passo começa antes do primeiro update dela', () => {
    const scene = new Scene()
    const order: string[] = []

    const parent = scene.add(new Counter(0, 0))
    const child = new Counter(500, 0)
    child.onStart = () => order.push('start do filho')
    child.update = () => order.push('update do filho')

    let added = false
    parent.update = () => {
      if (added) return
      scene.add(child)
      added = true
    }

    scene.update(FIXED_STEP)
    expect(order).toEqual(['start do filho'])

    scene.update(FIXED_STEP)
    expect(order).toEqual(['start do filho', 'update do filho'])
  })

  test('quem nasce no passo começa antes de receber contato', () => {
    const scene = new Scene()
    const order: string[] = []

    const parent = scene.add(new Counter(0, 0))
    const child = new Toucher(0, 0)
    child.onStart = () => order.push('start')
    child.onCollide = () => order.push('collide')

    let added = false
    parent.update = () => {
      if (added) return
      scene.add(child)
      added = true
    }

    scene.update(FIXED_STEP)

    expect(order[0]).toBe('start')
    expect(order).toContain('collide')
  })

  test('quem nasce dentro de um onCollide não recebe contato antes do onStart', () => {
    const scene = new Scene()
    const order: string[] = []

    const parent = scene.add(new Toucher(0, 0))
    scene.add(new Toucher(0, 0))

    const child = new Toucher(0, 0)
    child.onStart = () => order.push('start')
    child.onCollide = () => order.push('collide')

    let added = false
    parent.onCollide = () => {
      if (added) return
      scene.add(child)
      added = true
    }

    scene.update(FIXED_STEP)

    // Nasceu no meio da checagem: não bate neste passo, nem começa neste passo.
    expect(added).toBe(true)
    expect(order).toEqual([])
    expect(child.hasStarted).toBe(false)

    scene.update(FIXED_STEP)

    expect(order[0]).toBe('start')
    expect(order).toContain('collide')
  })

  test('onStart que mata a entidade impede o update dela no mesmo passo', () => {
    const scene = new Scene()
    const entity = scene.add(new Counter(0, 0))
    entity.onStart = () => entity.destroy()

    scene.update(FIXED_STEP)

    expect(entity.updates).toBe(0)
    expect(scene.entities).toEqual([])
  })

  test('onStart que acrescenta entidade também monta a nova', () => {
    const scene = new Scene()
    const order: string[] = []

    const parent = scene.add(new Counter(0, 0))
    const child = new Counter(500, 0)
    child.onStart = () => order.push('start do filho')

    parent.onStart = () => {
      scene.add(child)
    }

    scene.update(FIXED_STEP)

    expect(order).toEqual(['start do filho'])
    expect(child.hasStarted).toBe(true)
  })
})

describe('ordem de desenho', () => {
  test('a camada manda no desenho, e o update continua na ordem de entrada', () => {
    const scene = new Scene()
    const order: Entity[] = []

    const front = scene.add(new Counter(0, 0))
    front.layer = 10
    const back = scene.add(new Counter(100, 0))
    back.layer = -1
    const middle = scene.add(new Counter(200, 0))

    for (const entity of [front, back, middle]) {
      entity.update = () => order.push(entity)
    }

    scene.update(FIXED_STEP)

    expect(scene.drawOrder).toEqual([back, middle, front])
    expect(scene.entities).toEqual([front, back, middle])
    expect(order).toEqual([front, back, middle])
  })

  test('o índice já sai ordenado antes do primeiro passo', () => {
    const scene = new Scene()

    // É o caso real: o carregador escolhe a camada, acrescenta, e o primeiro quadro
    // é desenhado antes de existir um passo para ordenar nada.
    const front = new Counter(0, 0)
    front.layer = 10
    const back = new Counter(100, 0)
    back.layer = -1
    const middle = new Counter(200, 0)

    scene.add(front)
    scene.add(back)
    scene.add(middle)

    expect(scene.drawOrder).toEqual([back, middle, front])
  })

  test('empate de camada desenha na ordem de entrada', () => {
    const scene = new Scene()
    const first = scene.add(new Counter(0, 0))
    const second = scene.add(new Counter(100, 0))
    const third = scene.add(new Counter(200, 0))

    expect(scene.drawOrder).toEqual([first, second, third])
  })

  test('camada mudada em tempo de jogo vale no passo', () => {
    const scene = new Scene()
    const first = scene.add(new Counter(0, 0))
    const second = scene.add(new Counter(100, 0))

    first.layer = 5
    scene.update(FIXED_STEP)

    expect(scene.drawOrder).toEqual([second, first])
  })

  test('quem sobe de camada e volta recupera o lugar pela ordem de entrada', () => {
    const scene = new Scene()
    const first = scene.add(new Counter(0, 0))
    const second = scene.add(new Counter(100, 0))

    first.layer = 5
    scene.update(FIXED_STEP)
    expect(scene.drawOrder).toEqual([second, first])

    first.layer = 0
    scene.update(FIXED_STEP)
    expect(scene.drawOrder).toEqual([first, second])
  })

  test('o empate segue a ordem de entrada também depois de outra entrar e outra sair', () => {
    const scene = new Scene()
    const first = scene.add(new Counter(0, 0))
    const second = scene.add(new Counter(100, 0))
    const third = scene.add(new Counter(200, 0))

    second.layer = 5
    scene.update(FIXED_STEP)
    scene.remove(first)
    const fourth = scene.add(new Counter(300, 0))
    second.layer = 0
    scene.update(FIXED_STEP)

    expect(scene.drawOrder).toEqual([second, third, fourth])
  })

  test('quem morre sai do índice de desenho junto com a lista', () => {
    const scene = new Scene()
    const kept = scene.add(new Counter(0, 0))
    const doomed = scene.add(new Counter(100, 0))
    doomed.layer = -5

    doomed.update = () => doomed.destroy()
    scene.update(FIXED_STEP)

    expect(scene.entities).toEqual([kept])
    expect(scene.drawOrder).toEqual([kept])
  })

  test('remover fora do passo tira das duas listas', () => {
    const scene = new Scene()
    const kept = scene.add(new Counter(0, 0))
    const dropped = scene.add(new Counter(100, 0))

    scene.remove(dropped)

    expect(scene.entities).toEqual([kept])
    expect(scene.drawOrder).toEqual([kept])
  })

  test('entidade criada no passo entra no índice já ordenada', () => {
    const scene = new Scene()
    const parent = scene.add(new Counter(0, 0))
    const child = new Counter(500, 0)
    child.layer = -2

    let added = false
    parent.update = () => {
      if (added) return
      scene.add(child)
      added = true
    }

    scene.update(FIXED_STEP)

    expect(scene.drawOrder).toEqual([child, parent])
  })
})

describe('desmonte da cena', () => {
  test('dispose avisa cada entidade e esvazia as duas listas', () => {
    const scene = new Scene()
    const destroyed: Entity[] = []

    const first = scene.add(new Counter(0, 0))
    const second = scene.add(new Counter(100, 0))
    first.onDestroy = () => destroyed.push(first)
    second.onDestroy = () => destroyed.push(second)

    const map = scene.add(new TileMap([[1]], { tileSize: 32 }))

    scene.dispose()

    expect(destroyed).toEqual([first, second])
    expect(scene.entities).toEqual([])
    expect(scene.drawOrder).toEqual([])
    expect(scene.tileMap).toBeNull()
    expect(scene.isSolid(0, 0)).toBe(false)
    expect(map.alive).toBe(false)
  })

  test('dispose não chama onDestroy de quem saiu por remove', () => {
    const scene = new Scene()
    let destroyCalls = 0

    const removed = scene.add(new Counter(0, 0))
    removed.onDestroy = () => {
      destroyCalls++
    }
    const trigger = scene.add(new Counter(100, 0))
    trigger.update = () => {
      throw new Error('falha no script')
    }

    // Um passo que lançou deixa a remoção pendente na cena, como no jogo real.
    removed.update = () => scene.remove(removed)
    expect(() => scene.update(FIXED_STEP)).toThrow('falha no script')

    scene.dispose()

    expect(destroyCalls).toBe(0)
    expect(scene.entities).toEqual([])
  })

  test('dispose paga o onDestroy que ficou pendente de um passo que lançou', () => {
    const scene = new Scene()
    let destroyCalls = 0

    const doomed = scene.add(new Counter(0, 0))
    doomed.onDestroy = () => {
      destroyCalls++
    }

    const thrower = scene.add(new Counter(100, 0))
    thrower.update = () => {
      doomed.destroy()
      throw new Error('falha no script')
    }

    expect(() => scene.update(FIXED_STEP)).toThrow('falha no script')
    expect(destroyCalls).toBe(0)

    scene.dispose()
    expect(destroyCalls).toBe(1)
  })

  test('entidade acrescentada dentro de um onDestroy também sai no dispose', () => {
    const scene = new Scene()
    const late = new Counter(500, 0)
    let lateDestroyed = 0

    const first = scene.add(new Counter(0, 0))
    first.onDestroy = () => {
      scene.add(late)
    }
    late.onDestroy = () => {
      lateDestroyed++
    }

    scene.dispose()

    expect(lateDestroyed).toBe(1)
    expect(scene.entities).toEqual([])
    expect(scene.drawOrder).toEqual([])
  })

  test('desmontar no meio do passo é erro, e o erro diz o que fazer', () => {
    const scene = new Scene()
    const entity = scene.add(new Counter(0, 0))
    entity.update = () => scene.dispose()

    expect(() => scene.update(FIXED_STEP)).toThrow('fora do update')
  })
})

describe('o jogo visto pela cena', () => {
  test('cena solta tem um jogo inerte, que não quebra o script', () => {
    const scene = new Scene()
    const entity = scene.add(new Entity(0, 0))

    expect(entity.game.isPaused).toBe(false)
    expect(() => entity.game.goToScene('fase-2')).not.toThrow()
    expect(() => entity.game.restartScene()).not.toThrow()
    expect(() => entity.game.quit()).not.toThrow()
  })

  test('o cursor do jogo inerte não vaza de uma cena solta para outra', () => {
    const first = new Scene()
    const second = new Scene()

    first.game.cursorVisible = false

    expect(first.game.cursorVisible).toBe(true)
    expect(second.game.cursorVisible).toBe(true)
  })

  test('a cena aceita o jogo de fora, e a entidade chega nele', () => {
    const calls: string[] = []
    const game = {
      isPaused: false,
      goToScene: (name: string) => calls.push(`goToScene:${name}`),
      restartScene: () => calls.push('restartScene'),
      pause: () => calls.push('pause'),
      resume: () => calls.push('resume'),
      quit: () => calls.push('quit'),
      hud: new HudLayer(),
      cursorVisible: true,
    }

    const scene = new Scene(undefined, undefined, undefined, game)
    const entity = scene.add(new Entity(0, 0))

    entity.game.goToScene('fase-2')
    entity.game.pause()

    expect(scene.game).toBe(game)
    expect(calls).toEqual(['goToScene:fase-2', 'pause'])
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

describe('cena pausada', () => {
  /** Conta os ganchos que recebeu, para o teste enxergar quem a pausa congelou. */
  class Probe extends Entity {
    starts = 0
    updates = 0
    destroys = 0
    hitbox = box(10, 10, 0, 0)
    hits: Entity[] = []
    animation = new Animation([0, 1, 2], { frameDuration: FIXED_STEP })

    onStart() {
      this.starts++
    }

    update() {
      this.updates++
    }

    onCollide(other: Entity) {
      this.hits.push(other)
    }

    onDestroy() {
      this.destroys++
    }
  }

  test('entidade comum não recebe onStart, update nem animação', () => {
    const scene = new Scene()
    const probe = scene.add(new Probe(0, 0))

    scene.paused = true
    scene.update(FIXED_STEP)

    expect(probe.starts).toBe(0)
    expect(probe.updates).toBe(0)
    expect(probe.animation.position).toBe(0)
  })

  test('entidade com runsWhilePaused recebe os três', () => {
    const scene = new Scene()
    const probe = scene.add(new Probe(0, 0))
    probe.runsWhilePaused = true

    scene.paused = true
    scene.update(FIXED_STEP)

    expect(probe.starts).toBe(1)
    expect(probe.updates).toBe(1)
    expect(probe.animation.position).toBe(1)
  })

  test('duas entidades comuns encostadas não recebem onCollide', () => {
    const scene = new Scene()
    const a = scene.add(new Probe(0, 0))
    const b = scene.add(new Probe(2, 0))

    scene.paused = true
    scene.update(FIXED_STEP)

    expect(a.hits).toEqual([])
    expect(b.hits).toEqual([])
  })

  test('destroy() é varrido e avisa onDestroy no mesmo passo', () => {
    const scene = new Scene()
    const probe = scene.add(new Probe(0, 0))
    probe.destroy()

    scene.paused = true
    scene.update(FIXED_STEP)

    expect(scene.entities).not.toContain(probe)
    expect(probe.destroys).toBe(1)
  })

  test('mudar layer reordena drawOrder no mesmo passo', () => {
    const scene = new Scene()
    const first = scene.add(new Probe(0, 0))
    const second = scene.add(new Probe(100, 0))

    scene.paused = true
    first.layer = 5
    scene.update(FIXED_STEP)

    expect(scene.drawOrder).toEqual([second, first])
  })

  test('pausar no meio do passo vale só a partir do passo seguinte', () => {
    const scene = new Scene()
    const pauser = scene.add(new Probe(0, 0))
    const later = scene.add(new Probe(100, 0))
    pauser.update = () => {
      scene.paused = true
    }

    scene.update(FIXED_STEP)
    expect(later.updates).toBe(1)

    scene.update(FIXED_STEP)
    expect(later.updates).toBe(1)
  })

  test('quem nasceu pausado recebe onStart antes do primeiro update ao despausar', () => {
    const scene = new Scene()
    const order: string[] = []
    const menu = scene.add(new Probe(0, 0))
    menu.runsWhilePaused = true
    menu.update = () => {
      if (scene.entities.length === 1) {
        const born = new Probe(100, 0)
        born.onStart = () => order.push('start')
        born.update = () => order.push('update')
        scene.add(born)
      }
    }

    scene.paused = true
    scene.update(FIXED_STEP)
    expect(order).toEqual([])

    scene.paused = false
    scene.update(FIXED_STEP)
    expect(order).toEqual(['start', 'update'])
  })
})

describe('contato com o mapa no passo', () => {
  /** Sala de 5x5 tiles de 16 px, com parede em toda a borda. */
  const room = () =>
    new TileMap(
      [
        [1, 1, 1, 1, 1],
        [1, 0, 0, 0, 1],
        [1, 0, 0, 0, 1],
        [1, 0, 0, 0, 1],
        [1, 1, 1, 1, 1],
      ],
      { tileSize: 16 },
    )

  const noContact = { top: false, bottom: false, left: false, right: false }

  test('dois move() no mesmo passo acumulam os lados', () => {
    const scene = new Scene()
    scene.add(room())
    const entity = scene.add(new Counter(40, 40))
    entity.update = () => {
      entity.move(100, 0)
      entity.move(0, 100)
    }

    scene.update(FIXED_STEP)

    expect(entity.contact).toEqual({ top: false, bottom: true, left: false, right: true })
  })

  test('o passo seguinte começa zerado', () => {
    const scene = new Scene()
    scene.add(room())
    const entity = scene.add(new Counter(40, 40))
    let steps = 0
    entity.update = () => {
      steps++
      if (steps === 1) entity.move(100, 0)
    }

    scene.update(FIXED_STEP)
    expect(entity.contact.right).toBe(true)

    scene.update(FIXED_STEP)
    expect(entity.contact).toEqual(noContact)
  })

  test('o que o onStart bateu ainda vale no update do mesmo passo', () => {
    const scene = new Scene()
    scene.add(room())
    const entity = scene.add(new Counter(40, 40))
    let seenInUpdate = false
    entity.onStart = () => entity.move(-100, 0)
    entity.update = () => {
      seenInUpdate = entity.contact.left
    }

    scene.update(FIXED_STEP)

    expect(seenInUpdate).toBe(true)
  })

  test('entidade parada pela pausa guarda o contato do último passo em que rodou', () => {
    const scene = new Scene()
    scene.add(room())
    const entity = scene.add(new Counter(40, 40))
    entity.update = () => entity.move(0, -100)

    scene.update(FIXED_STEP)
    scene.paused = true
    scene.update(FIXED_STEP)

    expect(entity.contact.top).toBe(true)
  })
})
