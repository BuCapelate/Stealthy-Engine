import { describe, expect, test, vi } from 'vitest'

import instance from './game-instance-lock.cjs'

/**
 * Quem abre e quem fecha sozinho. A trava do Chromium mora na pasta do sistema, então ela
 * separa jogos diferentes quando cada um tem a sua, e separa jogos diferentes *um do outro*
 * quando eles dividem a pasta — que é o defeito que estes testes cravam: sem pasta própria, a
 * trava não é pedida, e abrir um segundo jogo Stealthy não fecha o segundo nem traz o primeiro
 * à frente.
 */

describe('com pasta própria, a trava vale e o resultado dela é respeitado', () => {
  test('trava concedida: a cópia abre e fica com ela', () => {
    const requestLock = vi.fn(() => true)

    expect(instance.decideInstance(true, requestLock)).toEqual({ canStart: true, hasLock: true })
    expect(requestLock).toHaveBeenCalledTimes(1)
  })

  test('trava negada: esta cópia não abre, e não é ela quem trata a segunda instância', () => {
    const requestLock = vi.fn(() => false)

    expect(instance.decideInstance(true, requestLock)).toEqual({ canStart: false, hasLock: false })
    expect(requestLock).toHaveBeenCalledTimes(1)
  })
})

describe('sem pasta própria, a trava seria a da pasta dividida e não é pedida', () => {
  test('a trava não chega a ser pedida', () => {
    const requestLock = vi.fn(() => true)

    instance.decideInstance(false, requestLock)

    // Pedir aqui trancaria um jogo Stealthy fora por causa de outro, que nada tem com ele.
    expect(requestLock).not.toHaveBeenCalled()
  })

  test('o jogo abre mesmo com outro jogo Stealthy já aberto', () => {
    // A trava da pasta dividida já estaria com o outro jogo: `requestLock` responderia false,
    // e antes desta mudança esta cópia chamava `app.quit()` sem dizer nada a quem joga.
    const requestLock = vi.fn(() => false)

    expect(instance.decideInstance(false, requestLock)).toEqual({ canStart: true, hasLock: false })
    expect(requestLock).not.toHaveBeenCalled()
  })

  test('sem trava, não há segunda instância para trazer a janela à frente', () => {
    // `hasLock` false é o que impede o game-main.cjs de ligar o `second-instance`: sem a trava
    // o evento nunca chega, e um ouvinte ali seria promessa que o Electron não cumpre.
    expect(instance.decideInstance(false, () => true).hasLock).toBe(false)
  })
})
