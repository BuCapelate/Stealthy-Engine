import { afterEach, describe, expect, test, vi } from 'vitest'

import { Entity } from './Entity'
import { Input } from './Input'
import { Scene } from './Scene'
import { box, circle } from './shapes'

/** Mundo de 320x180 mostrado com ampliação 3, a 10,20 do canto da página. */
const RECT = { left: 10, top: 20, width: 960, height: 540 }

/** Canvas falso que dispara eventos de verdade, com o tamanho do mundo e o da tela. */
function eventCanvas() {
  const target = new EventTarget()
  const captured: number[] = []
  const canvas = Object.assign(target, {
    width: 320,
    height: 180,
    getBoundingClientRect: () => RECT,
    setPointerCapture: (pointerId: number) => {
      captured.push(pointerId)
    },
  }) as unknown as HTMLCanvasElement
  return { canvas, captured }
}

function pointer(canvas: HTMLCanvasElement, type: string, fields: Record<string, number> = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), {
    button: 0,
    buttons: 0,
    pointerId: 1,
    clientX: RECT.left,
    clientY: RECT.top,
    ...fields,
  })
  canvas.dispatchEvent(event)
  return event
}

/** Põe o ponteiro neste ponto da tela, em pixels de mundo. */
function moveTo(canvas: HTMLCanvasElement, screenX: number, screenY: number): void {
  pointer(canvas, 'pointermove', {
    button: -1,
    clientX: RECT.left + screenX * 3,
    clientY: RECT.top + screenY * 3,
  })
}

function wheel(canvas: HTMLCanvasElement, deltaY: number): Event {
  const event = Object.assign(new Event('wheel', { cancelable: true }), { deltaY })
  canvas.dispatchEvent(event)
  return event
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('os botões do mouse no KeyMap', () => {
  test('o clique vale como wasPressed no passo dele, e só nele', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'] }, canvas)

    pointer(canvas, 'pointerdown', { button: 0, buttons: 1 })

    expect(input.wasPressed('clicar')).toBe(true)
    expect(input.isHeld('clicar')).toBe(true)
    input.endStep()
    expect(input.wasPressed('clicar')).toBe(false)
    expect(input.isHeld('clicar')).toBe(true)

    pointer(canvas, 'pointerup', { button: 0 })
    expect(input.wasReleased('clicar')).toBe(true)
    expect(input.isHeld('clicar')).toBe(false)
  })

  test('o meio e o direito têm nome próprio, e os botões além deles são ignorados', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ meio: ['MouseMiddle'], direito: ['MouseRight'], lado: ['Mouse3'] }, canvas)

    pointer(canvas, 'pointerdown', { button: 1, buttons: 4 })
    pointer(canvas, 'pointermove', { button: 2, buttons: 6 })
    pointer(canvas, 'pointermove', { button: 3, buttons: 14 })

    expect(input.isHeld('meio')).toBe(true)
    expect(input.isHeld('direito')).toBe(true)
    expect(input.isHeld('lado')).toBe(false)
  })

  test('dois botões juntos: o segundo desce e sobe no pointermove, e nenhum fica preso', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'], mirar: ['MouseRight'] }, canvas)
    const edges = () => [
      input.wasPressed('clicar'),
      input.wasReleased('clicar'),
      input.wasPressed('mirar'),
      input.wasReleased('mirar'),
    ]

    pointer(canvas, 'pointerdown', { button: 0, buttons: 1 })
    expect(edges()).toEqual([true, false, false, false])
    input.endStep()

    pointer(canvas, 'pointermove', { button: 2, buttons: 3 })
    expect(edges()).toEqual([false, false, true, false])
    input.endStep()

    pointer(canvas, 'pointermove', { button: 0, buttons: 2 })
    expect(edges()).toEqual([false, true, false, false])
    input.endStep()

    pointer(canvas, 'pointerup', { button: 2, buttons: 0 })
    expect(edges()).toEqual([false, false, false, true])
    expect(input.isHeld('clicar')).toBe(false)
    expect(input.isHeld('mirar')).toBe(false)
  })

  test('o arrasto que vem de fora com o botão já apertado não aperta nada', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'] }, canvas)

    // O botão desceu num botão da HUD e o arrasto entrou no canvas: movimento puro, com o esquerdo preso.
    pointer(canvas, 'pointermove', { button: -1, buttons: 1 })

    expect(input.wasPressed('clicar')).toBe(false)
    expect(input.isHeld('clicar')).toBe(false)
  })

  test('o pointerdown captura o ponteiro, para o arrasto seguir fora do canvas', () => {
    const { canvas, captured } = eventCanvas()
    new Input({}, canvas)

    pointer(canvas, 'pointerdown', { pointerId: 7 })

    expect(captured).toEqual([7])
  })

  test('soltar fora sem ter apertado no canvas não vira wasReleased', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'] }, canvas)

    // O clique num botão da HUD desce lá e só a soltura, capturada ou não, chega aqui.
    pointer(canvas, 'pointerup', { button: 0 })

    expect(input.wasReleased('clicar')).toBe(false)
  })

  test('pointercancel solta o botão preso sem wasReleased, porque o gesto foi interrompido', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'] }, canvas)

    pointer(canvas, 'pointerdown', { button: 0, buttons: 1 })
    input.endStep()
    pointer(canvas, 'pointercancel', { button: -1 })

    expect(input.isHeld('clicar')).toBe(false)
    expect(input.wasReleased('clicar')).toBe(false)
  })

  test('perder o foco da janela solta os botões do mouse junto com as teclas', () => {
    const windowTarget = new EventTarget()
    vi.stubGlobal('window', windowTarget)
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'], pular: ['Space'] }, canvas)

    pointer(canvas, 'pointerdown', { button: 0, buttons: 1 })
    windowTarget.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space', repeat: false }))
    windowTarget.dispatchEvent(new Event('blur'))

    expect(input.isHeld('clicar')).toBe(false)
    expect(input.isHeld('pular')).toBe(false)
  })

  test('o menu do botão direito só é impedido com MouseRight mapeado', () => {
    const { canvas: mapped } = eventCanvas()
    new Input({ mirar: ['MouseRight'] }, mapped)
    const { canvas: unmapped } = eventCanvas()
    new Input({ clicar: ['MouseLeft'] }, unmapped)

    expect(pointer(mapped, 'contextmenu').defaultPrevented).toBe(true)
    expect(pointer(unmapped, 'contextmenu').defaultPrevented).toBe(false)
  })
})

describe('a posição do ponteiro', () => {
  test('a tela sai do retângulo do canvas, já sem a ampliação do CSS', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)

    pointer(canvas, 'pointermove', { clientX: 10 + 90, clientY: 20 + 45 })

    expect(input.pointer.screenX).toBe(30)
    expect(input.pointer.screenY).toBe(15)
    expect(input.pointer.onScreen).toBe(true)
  })

  test('o arrasto capturado que sai do canvas desliga onScreen, e volta ao entrar', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)
    const scene = new Scene(input)
    const entity = scene.add(new Entity(0, 0))
    entity.hitbox = box(400, 400, -40, -40)

    pointer(canvas, 'pointerdown', { button: 0, buttons: 1, clientX: RECT.left + 3, clientY: RECT.top + 3 })
    moveTo(canvas, 330, 100)
    input.startStep(0, 0)
    expect(input.pointer.onScreen).toBe(false)
    expect(entity.isUnderPointer()).toBe(false)

    moveTo(canvas, -5, 100)
    expect(input.pointer.onScreen).toBe(false)
    moveTo(canvas, 100, 180)
    expect(input.pointer.onScreen).toBe(false)

    moveTo(canvas, 319, 179)
    input.startStep(0, 0)
    expect(input.pointer.onScreen).toBe(true)
    expect(entity.isUnderPointer()).toBe(true)
  })

  test('o mundo é a tela mais a câmera, escrita no começo do passo', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)

    moveTo(canvas, 30, 15)
    input.startStep(100, -40)

    expect(input.pointer.x).toBe(130)
    expect(input.pointer.y).toBe(-25)
  })

  test('o pointer é sempre o mesmo objeto, escrito no lugar', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)
    const first = input.pointer

    moveTo(canvas, 5, 5)
    input.startStep(0, 0)

    expect(input.pointer).toBe(first)
  })

  test('sair do canvas desliga onScreen, e a entidade deixa de estar sob o ponteiro', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)
    const scene = new Scene(input)
    const entity = scene.add(new Entity(20, 10))
    entity.hitbox = box(16, 16)

    moveTo(canvas, 25, 15)
    input.startStep(0, 0)
    expect(entity.isUnderPointer()).toBe(true)

    pointer(canvas, 'pointerleave')
    input.startStep(0, 0)

    expect(input.pointer.onScreen).toBe(false)
    expect(entity.isUnderPointer()).toBe(false)
  })

  test('a entidade sob o ponteiro é decidida pela hitbox, caixa ou círculo', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)
    const scene = new Scene(input)
    const crate = scene.add(new Entity(100, 100))
    crate.hitbox = box(20, 10, 4, 0)
    const coin = scene.add(new Entity(200, 100))
    coin.hitbox = circle(8)

    const isUnder = (entity: Entity, x: number, y: number) => {
      moveTo(canvas, x, y)
      input.startStep(0, 0)
      return entity.isUnderPointer()
    }

    expect(isUnder(crate, 104, 100)).toBe(true)
    expect(isUnder(crate, 103, 100)).toBe(false)
    expect(isUnder(crate, 123, 109)).toBe(true)
    expect(isUnder(crate, 124, 105)).toBe(false)
    expect(isUnder(coin, 205, 105)).toBe(true)
    expect(isUnder(coin, 206, 106)).toBe(false)
  })
})

describe('a roda do mouse', () => {
  test('dá o sinal no passo e zera no seguinte', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)

    wheel(canvas, 120)
    expect(input.pointer.wheel).toBe(1)
    input.endStep()
    expect(input.pointer.wheel).toBe(0)

    wheel(canvas, -3)
    expect(input.pointer.wheel).toBe(-1)
  })

  test('várias voltas no mesmo passo somam antes do sinal', () => {
    const { canvas } = eventCanvas()
    const input = new Input({}, canvas)

    wheel(canvas, -100)
    wheel(canvas, 30)

    expect(input.pointer.wheel).toBe(-1)
    wheel(canvas, 70)
    expect(input.pointer.wheel).toBe(0)
  })

  test('a roda sobre o jogo não rola a página', () => {
    const { canvas } = eventCanvas()
    new Input({}, canvas)

    expect(wheel(canvas, 120).defaultPrevented).toBe(true)
  })
})

describe('sem canvas e depois do dispose', () => {
  test('sem canvas, o ponteiro fica em 0,0, fora do jogo, e nada lança', () => {
    const input = new Input({ clicar: ['MouseLeft'] })

    expect(() => {
      input.endStep()
      input.dispose()
    }).not.toThrow()
    expect(input.pointer).toEqual({ x: 0, y: 0, screenX: 0, screenY: 0, wheel: 0, onScreen: false })
    expect(input.isHeld('clicar')).toBe(false)
  })

  test('o dispose solta os listeners do canvas', () => {
    const { canvas } = eventCanvas()
    const input = new Input({ clicar: ['MouseLeft'] }, canvas)

    input.dispose()
    pointer(canvas, 'pointerdown', { button: 0, buttons: 1 })
    moveTo(canvas, 30, 15)
    const scrolled = wheel(canvas, 120)

    expect(input.isHeld('clicar')).toBe(false)
    expect(input.pointer.onScreen).toBe(false)
    expect(input.pointer.wheel).toBe(0)
    expect(scrolled.defaultPrevented).toBe(false)
  })
})
