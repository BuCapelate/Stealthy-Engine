import { describe, expect, test } from 'vitest'

import { Entity } from './Entity'
import { HudLayer } from './Hud'
import { Scene } from './Scene'
import { TileMap } from './TileMap'
import { box } from './shapes'
import { DEFAULT_LAYER } from './settings'

describe('entidade recém-criada', () => {
  test('nasce na camada padrão e sem ter começado', () => {
    const entity = new Entity(10, 20)

    expect(entity.layer).toBe(DEFAULT_LAYER)
    expect(entity.hasStarted).toBe(false)
    expect(entity.alive).toBe(true)
  })

  test('nasce sem rodar com a cena pausada', () => {
    expect(new Entity().runsWhilePaused).toBe(false)
  })

  test('onStart do padrão não faz nada e não quebra o passo', () => {
    const entity = new Entity()
    expect(() => entity.onStart()).not.toThrow()
  })
})

describe('atalhos para a cena', () => {
  test('input e game vêm da cena, sem ninguém ligar nada à mão', () => {
    const scene = new Scene()
    const entity = scene.add(new Entity(0, 0))

    expect(entity.input).toBe(scene.input)
    expect(entity.game).toBe(scene.game)
  })

  test('a entidade pede ao jogo pelos nomes do contrato', () => {
    const calls: string[] = []
    const game = {
      isPaused: true,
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

    entity.game.goToScene('menu')
    entity.game.restartScene()
    entity.game.pause()
    entity.game.resume()
    entity.game.quit()

    expect(entity.game.isPaused).toBe(true)
    expect(calls).toEqual(['goToScene:menu', 'restartScene', 'pause', 'resume', 'quit'])
  })
})

describe('contato com o mapa', () => {
  test('nasce zerado, e cada entidade tem o seu', () => {
    const first = new Entity()
    const second = new Entity()

    expect(first.contact).toEqual({ top: false, bottom: false, left: false, right: false })
    expect(first.contact).not.toBe(second.contact)
  })

  test('move() liga o lado em que a parede barrou', () => {
    const scene = new Scene()
    scene.add(new TileMap([[0, 0, 1]], { tileSize: 16 }))
    const entity = scene.add(new Entity(8, 8))
    entity.hitbox = box(10, 10)

    entity.move(100, 0)

    expect(entity.contact).toEqual({ top: false, bottom: false, left: false, right: true })
  })
})
