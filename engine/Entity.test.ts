import { describe, expect, test } from 'vitest'

import { Entity } from './Entity'
import { HudLayer } from './Hud'
import { Scene } from './Scene'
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
