import { describe, expect, test } from 'vitest'

import { Animation } from './Animation'
import { Entity } from './Entity'
import { Scene } from './Scene'
import { Sprite } from './Sprite'
import { defineEntity } from './defineEntity'
import { box } from './shapes'
import { FIXED_STEP } from './settings'

import type { EntityConfig } from './defineEntity'

const Coin = defineEntity({
  hitbox: box(8, 8),
  value: 10,
  taken: false,

  onCollide() {
    this.taken = true
  },
})

describe('defineEntity', () => {
  test('runsWhilePaused do config vira campo da instância', () => {
    const Menu = defineEntity({ runsWhilePaused: true })

    expect(new Menu().runsWhilePaused).toBe(true)
    expect(new Coin().runsWhilePaused).toBe(false)
  })

  test('devolve uma classe de verdade, com new e instanceof', () => {
    const coin = new Coin(16, 32)

    expect(coin).toBeInstanceOf(Entity)
    expect(coin).toBeInstanceOf(Coin)
    expect(coin.x).toBe(16)
    expect(coin.y).toBe(32)
  })

  test('campos simples viram valores da instância', () => {
    const coin = new Coin()
    expect(coin.value).toBe(10)
    expect(coin.taken).toBe(false)
  })

  test('mudar um campo numa instância não afeta a outra', () => {
    const first = new Coin()
    const second = new Coin()

    first.value = 99
    expect(second.value).toBe(10)
  })

  test('campo de objeto é copiado por instância, não compartilhado', () => {
    const first = new Coin()
    const second = new Coin()

    expect(first.hitbox).not.toBe(second.hitbox)

    first.hitbox.offsetX = 100
    expect(second.hitbox.offsetX).not.toBe(100)
  })

  test('cada entidade recebe a própria animação, não uma compartilhada', () => {
    const Spinner = defineEntity({
      hitbox: box(8, 8),
      animation: new Animation([0, 1, 2, 3], { frameDuration: 0.1 }),
    })

    const scene = new Scene()
    const first = scene.add(new Spinner(0, 0))
    const second = scene.add(new Spinner(100, 0))

    expect(first.animation).not.toBe(second.animation)

    // Com animação compartilhada, um passo da cena a avançaria duas vezes.
    scene.update(0.1)
    expect(first.animation?.frame).toBe(1)
    expect(second.animation?.frame).toBe(1)
  })

  test('o sprite continua compartilhado, para a imagem carregar uma vez só', () => {
    const sprite = new Sprite('/nao-existe.png', { frameWidth: 8, frameHeight: 8 })
    const Rock = defineEntity({ hitbox: box(8, 8), sprite })

    expect(new Rock().sprite).toBe(new Rock().sprite)
  })

  test('o gancho enxerga a própria instância no this', () => {
    const scene = new Scene()
    const coin = scene.add(new Coin(0, 0))
    const other = scene.add(new Coin(2, 0))

    scene.update(FIXED_STEP)

    expect(coin.taken).toBe(true)
    expect(other.taken).toBe(true)
  })

  test('convive com entidade escrita como classe', () => {
    class Player extends Entity {
      hitbox = box(8, 8)
    }

    const scene = new Scene()
    const player = scene.add(new Player(0, 0))
    const coin = scene.add(new Coin(2, 0))

    scene.update(FIXED_STEP)

    expect(coin.taken).toBe(true)
    expect(scene.find(Coin)).toEqual([coin])
    expect(scene.find(Player)).toEqual([player])
  })

  test('onStart declarado no config roda uma vez, antes do update', () => {
    const order: string[] = []
    const Door = defineEntity({
      hitbox: box(8, 8),
      onStart() {
        order.push('start')
      },
      update() {
        order.push('update')
      },
    })

    const scene = new Scene()
    const door = scene.add(new Door(0, 0))

    scene.update(FIXED_STEP)
    scene.update(FIXED_STEP)

    expect(door.hasStarted).toBe(true)
    expect(order).toEqual(['start', 'update', 'update'])
  })

  test('todo gancho vai para o protótipo, e nenhum vira campo da instância', () => {
    const Door = defineEntity({
      hitbox: box(8, 8),
      onStart() {},
      update() {},
      onCollide() {},
      onDestroy() {},
    })

    const door = new Door()
    const prototype = Object.getPrototypeOf(door) as object

    // Gancho esquecido na lista HOOKS vira cópia da função por entidade: funciona, e
    // some do protótipo. É este o sinal que o teste prende.
    for (const hook of ['onStart', 'update', 'onCollide', 'onDestroy']) {
      expect(Object.hasOwn(door, hook)).toBe(false)
      expect(Object.hasOwn(prototype, hook)).toBe(true)
    }
  })

  test('o config aceita onStart e layer pelo tipo, não só em tempo de execução', () => {
    // Falha no tsc se onStart ou layer saírem de EntityConfig: o gancho precisa dos
    // dois lugares, EntityConfig e HOOKS.
    const config: EntityConfig = { layer: 3, onStart() {} }

    expect(config.layer).toBe(3)
    expect(typeof config.onStart).toBe('function')
  })

  test('a camada declarada no config manda na ordem de desenho', () => {
    const Ground = defineEntity({ hitbox: box(16, 16), layer: -1 })
    const Cloud = defineEntity({ hitbox: box(16, 16), layer: 2 })

    const scene = new Scene()
    const cloud = scene.add(new Cloud(0, 0))
    const ground = scene.add(new Ground(0, 0))

    expect(scene.drawOrder).toEqual([ground, cloud])
    expect(scene.entities).toEqual([cloud, ground])
  })

  test('sem ganchos, a entidade fica parada e continua na cena', () => {
    const Rock = defineEntity({ hitbox: box(16, 16), color: '#888888' })
    const scene = new Scene()
    const rock = scene.add(new Rock(40, 24))

    for (let i = 0; i < 10; i++) scene.update(FIXED_STEP)

    expect(rock.x).toBe(40)
    expect(rock.y).toBe(24)
    expect(rock.color).toBe('#888888')
    expect(rock.hitbox.kind).toBe('box')
    expect(scene.entities).toEqual([rock])
  })
})
