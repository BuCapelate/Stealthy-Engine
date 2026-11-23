import type { HudCorner, HudHost, HudHostNode, HudKind } from '@/engine'

type HudProps = Parameters<HudHost['create']>[1]

/** Por onde cada canto prende o elemento: cada eixo é o começo, o meio ou o fim da camada. */
const CORNER_ANCHOR: Record<HudCorner, { horizontal: 'start' | 'middle' | 'end'; vertical: 'start' | 'middle' | 'end' }> = {
  'top-left': { horizontal: 'start', vertical: 'start' },
  top: { horizontal: 'middle', vertical: 'start' },
  'top-right': { horizontal: 'end', vertical: 'start' },
  left: { horizontal: 'start', vertical: 'middle' },
  center: { horizontal: 'middle', vertical: 'middle' },
  right: { horizontal: 'end', vertical: 'middle' },
  'bottom-left': { horizontal: 'start', vertical: 'end' },
  bottom: { horizontal: 'middle', vertical: 'end' },
  'bottom-right': { horizontal: 'end', vertical: 'end' },
}

const TAG: Record<HudKind, 'div' | 'button' | 'img'> = {
  label: 'div',
  anchor: 'div',
  button: 'button',
  panel: 'div',
  image: 'img',
}

/** Põe o elemento no canto pedido: o deslocamento soma a partir da borda, e o meio é centrado por translate. */
function place(element: HTMLElement, props: HudProps): void {
  const { horizontal, vertical } = CORNER_ANCHOR[props.corner ?? 'top-left']
  const x = props.x ?? 0
  const y = props.y ?? 0
  const shiftX = horizontal === 'middle' ? '-50%' : '0'
  const shiftY = vertical === 'middle' ? '-50%' : '0'

  if (horizontal === 'end') element.style.right = `${-x}px`
  else element.style.left = horizontal === 'middle' ? `calc(50% + ${x}px)` : `${x}px`

  if (vertical === 'end') element.style.bottom = `${-y}px`
  else element.style.top = vertical === 'middle' ? `calc(50% + ${y}px)` : `${y}px`

  if (shiftX !== '0' || shiftY !== '0') element.style.transform = `translate(${shiftX}, ${shiftY})`
}

function style(element: HTMLElement, kind: HudKind, props: HudProps): void {
  element.style.position = 'absolute'
  element.style.boxSizing = 'border-box'

  if (kind === 'anchor') {
    element.style.left = '0'
    element.style.top = '0'
  } else {
    place(element, props)
  }

  if (kind === 'label' || kind === 'anchor') {
    element.style.color = '#f5f5f5'
    element.style.font = '8px monospace'
    element.style.textShadow = '1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000'
    element.style.whiteSpace = 'pre'
  }

  if (kind === 'button') {
    element.style.pointerEvents = 'auto'
    element.style.font = '8px monospace'
    element.style.color = '#f5f5f5'
    element.style.background = 'rgba(20, 20, 28, 0.85)'
    element.style.border = '1px solid #8a8a99'
    element.style.padding = '2px 6px'
    element.style.cursor = 'pointer'
  }

  if (kind === 'panel') {
    element.style.width = `${props.width ?? 0}px`
    element.style.height = `${props.height ?? 0}px`
    element.style.background = 'rgba(20, 20, 28, 0.6)'
  }

  if (kind === 'image') element.style.imageRendering = 'pixelated'
}

/**
 * Desenha a HUD do jogo em HTML dentro de `root`, em pixels de mundo: a ampliação é da camada
 * que contém o `root`, e por isso nada aqui conhece a escala.
 */
export function createHudHost(root: HTMLElement): HudHost {
  return {
    create(kind, props, onPress) {
      const element = document.createElement(TAG[kind])
      if (kind === 'button') {
        ;(element as HTMLButtonElement).type = 'button'
        element.addEventListener('click', onPress)
      }
      if (kind === 'image' && props.src !== undefined) (element as HTMLImageElement).src = props.src
      if (props.text !== undefined) element.textContent = props.text
      style(element, kind, props)
      root.appendChild(element)
      return element
    },

    setText(node, text) {
      ;(node as HTMLElement).textContent = text
    },

    setVisible(node, visible) {
      ;(node as HTMLElement).style.visibility = visible ? 'visible' : 'hidden'
    },

    setEnabled(node, enabled) {
      ;(node as HTMLButtonElement).disabled = !enabled
    },

    moveTo(node, x, y) {
      ;(node as HTMLElement).style.transform = `translate(${x}px, ${y}px)`
    },

    remove(node: HudHostNode) {
      ;(node as HTMLElement).remove()
    },
  }
}
