import { describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { HudLayer } from './Hud'

import type { HudHost } from './Hud'

/** Quem desenha, de mentira: anota cada chamada e guarda o onPress de cada botão. */
function recordingHost() {
  const calls: string[] = []
  const presses: (() => void)[] = []
  let next = 0
  const host: HudHost = {
    create: (kind, props, onPress) => {
      presses.push(onPress)
      calls.push(`create:${kind}:${props.text ?? props.src ?? ''}`)
      return next++
    },
    setText: (node, text) => calls.push(`setText:${String(node)}:${text}`),
    setVisible: (node, visible) => calls.push(`setVisible:${String(node)}:${visible}`),
    setEnabled: (node, enabled) => calls.push(`setEnabled:${String(node)}:${enabled}`),
    moveTo: (node, x, y) => calls.push(`moveTo:${String(node)}:${x},${y}`),
    remove: (node) => calls.push(`remove:${String(node)}`),
  }
  return { host, calls, presses }
}

function hudWith(assetUrl?: (name: string) => string) {
  const recorded = recordingHost()
  const hud = new HudLayer(assetUrl)
  hud.setHost(recorded.host)
  return { hud, ...recorded }
}

describe('a HUD sem quem desenhe', () => {
  test('nenhum verbo nem punho lança, e não há botão para clicar', () => {
    const hud = new HudLayer((name) => `/assets/${name}`)

    expect(() => {
      const elements = [
        hud.label({ text: 1 }),
        hud.button({ text: 'Ir', onClick: () => {} }),
        hud.panel({ width: 10, height: 10 }),
        hud.image({ asset: 'moeda.png' }),
        hud.anchor(new Entity(), { text: 'você' }),
      ]
      for (const element of elements) {
        element.text('x')
        element.visible(false)
        element.disable()
        element.enable()
        element.remove()
      }
      hud.followAnchors(0, 0)
      hud.clear()
    }).not.toThrow()
    expect(hud.takeClick()).toBeNull()
    expect(hud.hasClickableButton()).toBe(false)
  })
})

describe('o punho só chama quem desenha quando o valor muda', () => {
  test('texto igual ao último não chama o host, nem como número', () => {
    const { hud, calls } = hudWith()
    const score = hud.label({ text: 0, corner: 'top-left' })

    score.text(0)
    score.text('0')
    score.text(0)
    expect(calls).toEqual(['create:label:0'])

    score.text(5)
    score.text(5)
    expect(calls).toEqual(['create:label:0', 'setText:0:5'])
  })

  test('visível e ligado também comparam com o último', () => {
    const { hud, calls } = hudWith()
    const button = hud.button({ text: 'Ir', onClick: () => {} })

    button.visible(true)
    button.enable()
    button.disable()
    button.disable()
    button.visible(false)
    button.visible(false)

    expect(calls).toEqual(['create:button:Ir', 'setEnabled:0:false', 'setVisible:0:false'])
  })

  test('punho removido não chama mais ninguém', () => {
    const { hud, calls } = hudWith()
    const label = hud.label({ text: 'a' })

    label.remove()
    label.remove()
    label.text('b')

    expect(calls).toEqual(['create:label:a', 'remove:0'])
  })
})

describe('o clique', () => {
  test('o onPress só enfileira, e o onClick sai da fila', () => {
    const { hud, presses } = hudWith()
    const onClick = vi.fn()
    hud.button({ text: 'Ir', onClick })

    presses[0]()
    expect(onClick).not.toHaveBeenCalled()

    expect(hud.takeClick()).toBe(onClick)
    expect(hud.takeClick()).toBeNull()
  })

  test('botão desligado ou escondido não enfileira', () => {
    const { hud, presses } = hudWith()
    const off = hud.button({ text: 'Desligado', onClick: () => {} })
    const hidden = hud.button({ text: 'Escondido', onClick: () => {} })
    off.disable()
    hidden.visible(false)

    presses[0]()
    presses[1]()

    expect(hud.takeClick()).toBeNull()
    expect(hud.hasClickableButton()).toBe(false)
  })

  test('o clique de um botão removido antes do passo é jogado fora', () => {
    const { hud, presses } = hudWith()
    const button = hud.button({ text: 'Ir', onClick: () => {} })

    presses[0]()
    button.remove()

    expect(hud.takeClick()).toBeNull()
  })

  test.each([
    ['desligado', (b: { disable(): unknown }) => b.disable()],
    ['escondido', (b: { visible(v: boolean): unknown }) => b.visible(false)],
  ])('o segundo clique da fila não roda se o primeiro deixou o botão %s', (_name, turnOff) => {
    const { hud, presses } = hudWith()
    const calls: string[] = []
    const button = hud.button({
      text: 'Comprar',
      onClick: () => {
        calls.push('clique')
        turnOff(button)
      },
    })

    presses[0]()
    presses[0]()
    for (let onClick = hud.takeClick(); onClick !== null; onClick = hud.takeClick()) onClick()

    expect(calls).toEqual(['clique'])
  })

  test('clear() descarta os cliques que esperavam o passo', () => {
    const { hud, presses } = hudWith()
    hud.button({ text: 'Ir', onClick: () => {} })

    presses[0]()
    hud.clear()

    expect(hud.takeClick()).toBeNull()
  })
})

describe('a imagem', () => {
  test('o nome do asset vira o src pronto de quem monta o jogo', () => {
    const { hud, calls } = hudWith((name) => `/assets/${name}`)

    hud.image({ asset: 'moeda.png' })

    expect(calls).toEqual(['create:image:/assets/moeda.png'])
  })

  test('sem assetUrl, a imagem é inerte', () => {
    const { hud, calls } = hudWith()

    hud.image({ asset: 'moeda.png' }).visible(false)

    expect(calls).toEqual([])
  })
})

describe('a âncora', () => {
  test('só chama moveTo quando a posição muda, e já descontada a câmera', () => {
    const { hud, calls } = hudWith()
    const hero = new Entity(50, 40)
    hud.anchor(hero, { text: 'você', offsetY: -10 })

    hud.followAnchors(10, 0)
    hud.followAnchors(10, 0)
    expect(calls).toEqual(['create:anchor:você', 'moveTo:0:40,30'])

    hero.x = 51
    hud.followAnchors(10, 0)
    hud.followAnchors(11, 0)
    expect(calls).toEqual(['create:anchor:você', 'moveTo:0:40,30', 'moveTo:0:41,30', 'moveTo:0:40,30'])
  })

  test('entidade destruída leva a âncora junto', () => {
    const { hud, calls } = hudWith()
    const hero = new Entity(0, 0)
    hud.anchor(hero, { text: 'você' })

    hero.destroy()
    hud.followAnchors(0, 0)
    hud.followAnchors(0, 0)

    expect(calls).toEqual(['create:anchor:você', 'remove:0'])
  })
})

describe('limpar e trocar quem desenha', () => {
  test('clear() tira tudo da tela, e os punhos velhos ficam inertes', () => {
    const { hud, calls } = hudWith()
    const label = hud.label({ text: 'a' })
    hud.button({ text: 'b', onClick: () => {} })

    hud.clear()
    label.text('c')

    expect(calls).toEqual(['create:label:a', 'create:button:b', 'remove:0', 'remove:1'])
    expect(hud.hasClickableButton()).toBe(false)
  })

  test('trocar de host limpa o que estava no anterior', () => {
    const { hud, calls } = hudWith()
    hud.label({ text: 'a' })

    hud.setHost(null)

    expect(calls).toEqual(['create:label:a', 'remove:0'])
    expect(() => hud.label({ text: 'b' }).text('c')).not.toThrow()
  })
})
