import { afterEach, describe, expect, test, vi } from 'vitest'

import { createHudHost } from './hudHost'

class FakeElement {
  style: Record<string, string> = {}

  children: FakeElement[] = []

  parent: FakeElement | null = null

  textContent = ''

  type = ''

  src = ''

  disabled = false

  private readonly listeners: Record<string, Array<() => void>> = {}

  constructor(readonly tag: string) {}

  appendChild(child: FakeElement): void {
    child.parent = this
    this.children.push(child)
  }

  remove(): void {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1)
    this.parent = null
  }

  addEventListener(name: string, listener: () => void): void {
    ;(this.listeners[name] ??= []).push(listener)
  }

  click(): void {
    this.listeners.click?.forEach((listener) => listener())
  }
}

function mount() {
  vi.stubGlobal('document', { createElement: (tag: string) => new FakeElement(tag) })
  const root = new FakeElement('div')
  return { root, host: createHudHost(root as unknown as HTMLElement) }
}

describe('createHudHost', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('o texto vai por textContent, sem virar HTML', () => {
    const { host, root } = mount()
    host.create('label', { text: '<b>oi</b>' }, () => {})

    expect(root.children[0].tag).toBe('div')
    expect(root.children[0].textContent).toBe('<b>oi</b>')
  })

  test('o moveTo da âncora escreve só o transform', () => {
    const { host } = mount()
    const node = host.create('anchor', { text: 'a' }, () => {}) as FakeElement
    const before = { ...node.style }

    host.moveTo(node, 12, 34)

    const changed = Object.keys(node.style).filter((key) => node.style[key] !== before[key])
    expect(changed).toEqual(['transform'])
    expect(node.style.transform).toBe('translate(12px, 34px)')
  })

  test('o clique no botão chama o onPress', () => {
    const { host } = mount()
    const onPress = vi.fn()
    const node = host.create('button', { text: 'ok' }, onPress) as FakeElement

    node.click()

    expect(node.tag).toBe('button')
    expect(node.type).toBe('button')
    expect(node.style.pointerEvents).toBe('auto')
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  test('sem canto, o elemento parte do canto superior esquerdo', () => {
    const { host } = mount()
    const node = host.create('label', { text: 'a', x: 5, y: 7 }, () => {}) as FakeElement

    expect(node.style.left).toBe('5px')
    expect(node.style.top).toBe('7px')
  })

  test('imagem leva o src, painel o tamanho, e remove tira do root', () => {
    const { host, root } = mount()
    const image = host.create('image', { src: 'mem:/moeda.png' }, () => {}) as FakeElement
    const panel = host.create('panel', { width: 30, height: 20 }, () => {}) as FakeElement

    expect(image.src).toBe('mem:/moeda.png')
    expect(panel.style.width).toBe('30px')

    host.remove(image)
    expect(root.children).toEqual([panel])
  })

  test('visível e habilitado vão para o elemento', () => {
    const { host } = mount()
    const node = host.create('button', { text: 'ok' }, () => {}) as FakeElement

    host.setVisible(node, false)
    host.setEnabled(node, false)
    host.setText(node, 'novo')

    expect(node.style.visibility).toBe('hidden')
    expect(node.disabled).toBe(true)
    expect(node.textContent).toBe('novo')
  })
})
