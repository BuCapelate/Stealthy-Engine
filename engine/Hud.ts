import type { Entity } from './Entity'

/** Um dos nove lugares da tela de onde um elemento da HUD parte: os quatro cantos, as quatro bordas e o centro. */
export type HudCorner =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'left'
  | 'center'
  | 'right'
  | 'bottom-left'
  | 'bottom'
  | 'bottom-right'

/** Onde um elemento da HUD fica: um canto da tela e o deslocamento a partir dele, em pixels de mundo. */
export interface HudPlace {
  /** De que lugar da tela o elemento parte. */
  corner?: HudCorner
  /** Deslocamento horizontal a partir do canto, em pixels de mundo. */
  x?: number
  /** Deslocamento vertical a partir do canto, em pixels de mundo. */
  y?: number
}

/** O punho de um elemento da HUD. Repetir o mesmo valor não custa nada: pode chamar a cada passo. */
export interface HudElement {
  /** Troca o texto do elemento. */
  text(value: string | number): void
  /** Mostra ou esconde o elemento. Botão escondido não recebe clique. */
  visible(value: boolean): void
  /** Liga o botão, que volta a receber clique. */
  enable(): void
  /** Desliga o botão: ele continua na tela, mas o clique não chega ao onClick. */
  disable(): void
  /** Tira o elemento da tela de vez. */
  remove(): void
}

/** Textos, botões, painéis e imagens por cima do jogo. Pertencem à cena e somem na troca: crie no onStart. */
export interface Hud {
  /** Um texto na tela, como o placar. */
  label(options: HudPlace & { text: string | number }): HudElement
  /** Um botão. O onClick roda no começo do passo seguinte ao clique, mesmo pausado; com game.loop.pause(), espera o laço voltar. */
  button(options: HudPlace & { text: string; onClick: () => void }): HudElement
  /** Um retângulo de fundo, do tamanho dado em pixels de mundo. */
  panel(options: HudPlace & { width: number; height: number }): HudElement
  /** Uma imagem dos assets do jogo, pelo nome do arquivo, como 'moeda.png'. */
  image(options: HudPlace & { asset: string }): HudElement
  /** Um texto que acompanha a entidade pela tela, e some quando ela é destruída. */
  anchor(entity: Entity, options: { text: string | number; offsetX?: number; offsetY?: number }): HudElement
  /** Tira da tela tudo que a HUD mostra. */
  clear(): void
}

/** Os tipos de elemento que quem desenha a HUD sabe criar. */
export type HudKind = 'label' | 'button' | 'panel' | 'image' | 'anchor'

/** Quem desenha a HUD de verdade, como a camada de HTML do editor. A engine fala só com ele, nunca com a tela. */
export interface HudHost {
  /** Cria o elemento. O onPress é o clique do botão: ele só enfileira, e o onClick do script roda no passo. */
  create(
    kind: HudKind,
    props: {
      text?: string
      corner?: HudCorner
      x?: number
      y?: number
      width?: number
      height?: number
      src?: string
    },
    onPress: () => void,
  ): HudHostNode
  /** Troca o texto do elemento. */
  setText(node: HudHostNode, text: string): void
  /** Mostra ou esconde o elemento. */
  setVisible(node: HudHostNode, visible: boolean): void
  /** Liga ou desliga o botão. */
  setEnabled(node: HudHostNode, enabled: boolean): void
  /** Põe a âncora neste ponto, em pixels de mundo já descontada a câmera. */
  moveTo(node: HudHostNode, x: number, y: number): void
  /** Tira o elemento da tela. */
  remove(node: HudHostNode): void
}

/** O elemento como quem desenha a HUD o guarda. A engine só o devolve a ele, sem olhar dentro. */
export type HudHostNode = unknown

type HudProps = Parameters<HudHost['create']>[1]

const INERT_ELEMENT: HudElement = {
  text: () => {},
  visible: () => {},
  enable: () => {},
  disable: () => {},
  remove: () => {},
}

/** Um elemento vivo da HUD: lembra o último valor de cada coisa para só chamar quem desenha quando ela muda. */
export class HudItem implements HudElement {
  node: HudHostNode = null

  entity: Entity | null = null

  offsetX = 0

  offsetY = 0

  lastX = Number.NaN

  lastY = Number.NaN

  isVisible = true

  isEnabled = true

  isRemoved = false

  private lastValue: string | number | undefined

  private lastText: string | undefined

  constructor(
    private readonly layer: HudLayer,
    readonly host: HudHost,
    readonly onClick: (() => void) | null,
    text: string | number | undefined,
  ) {
    this.lastValue = text
    this.lastText = text === undefined ? undefined : String(text)
  }

  text(value: string | number): void {
    if (this.isRemoved || value === this.lastValue) return
    this.lastValue = value
    const text = String(value)
    if (text === this.lastText) return
    this.lastText = text
    this.host.setText(this.node, text)
  }

  visible(value: boolean): void {
    if (this.isRemoved || value === this.isVisible) return
    this.isVisible = value
    this.host.setVisible(this.node, value)
  }

  enable(): void {
    this.setEnabled(true)
  }

  disable(): void {
    this.setEnabled(false)
  }

  remove(): void {
    if (this.isRemoved) return
    this.isRemoved = true
    this.layer.forget(this)
    this.host.remove(this.node)
  }

  press = (): void => {
    if (this.onClick === null || this.isRemoved || !this.isVisible || !this.isEnabled) return
    this.layer.enqueue(this)
  }

  private setEnabled(value: boolean): void {
    if (this.isRemoved || value === this.isEnabled) return
    this.isEnabled = value
    this.host.setEnabled(this.node, value)
  }
}

/** A HUD de um jogo, sobre quem a desenha. Sem ninguém para desenhar, cada verbo devolve um punho que não faz nada. */
export class HudLayer implements Hud {
  private host: HudHost | null = null

  private readonly items: HudItem[] = []

  private readonly anchors: HudItem[] = []

  private readonly pressed: (HudItem | null)[] = []

  private pressedCount = 0

  private readIndex = 0

  constructor(private readonly assetUrl?: (name: string) => string) {}

  /** Troca quem desenha. O que estava na tela do anterior sai dela. */
  setHost(host: HudHost | null): void {
    this.clear()
    this.host = host
  }

  label(options: HudPlace & { text: string | number }): HudElement {
    const props = { text: String(options.text), corner: options.corner, x: options.x, y: options.y }
    return this.create('label', props, options.text, null) ?? INERT_ELEMENT
  }

  button(options: HudPlace & { text: string; onClick: () => void }): HudElement {
    const props = { text: options.text, corner: options.corner, x: options.x, y: options.y }
    return this.create('button', props, options.text, options.onClick) ?? INERT_ELEMENT
  }

  panel(options: HudPlace & { width: number; height: number }): HudElement {
    const props = {
      corner: options.corner,
      x: options.x,
      y: options.y,
      width: options.width,
      height: options.height,
    }
    return this.create('panel', props, undefined, null) ?? INERT_ELEMENT
  }

  image(options: HudPlace & { asset: string }): HudElement {
    if (this.assetUrl === undefined) return INERT_ELEMENT
    const props = { src: this.assetUrl(options.asset), corner: options.corner, x: options.x, y: options.y }
    return this.create('image', props, undefined, null) ?? INERT_ELEMENT
  }

  anchor(
    entity: Entity,
    options: { text: string | number; offsetX?: number; offsetY?: number },
  ): HudElement {
    const item = this.create('anchor', { text: String(options.text) }, options.text, null)
    if (item === null) return INERT_ELEMENT
    item.entity = entity
    item.offsetX = options.offsetX ?? 0
    item.offsetY = options.offsetY ?? 0
    this.anchors.push(item)
    return item
  }

  clear(): void {
    this.discardClicks()
    this.anchors.length = 0
    // Tudo sai das listas antes de chamar quem desenha: se ele lançar no meio, a HUD já
    // está vazia, em vez de meio limpa e com punhos que ainda acham que existem.
    const items = this.items.splice(0)
    for (const item of items) item.isRemoved = true
    for (const item of items) item.host.remove(item.node)
  }

  /** O onClick do próximo clique enfileirado, ou null quando a fila acabou. */
  takeClick(): (() => void) | null {
    while (this.readIndex < this.pressedCount) {
      const item = this.pressed[this.readIndex]
      this.pressed[this.readIndex] = null
      this.readIndex++
      // Visível e ligado é conferido na hora de rodar: o clique anterior da fila pode ter desligado o botão.
      if (item !== null && !item.isRemoved && item.isVisible && item.isEnabled) return item.onClick
    }
    this.readIndex = 0
    this.pressedCount = 0
    return null
  }

  /** Há um botão que o jogador consegue clicar agora? */
  hasClickableButton(): boolean {
    const list = this.items
    for (let i = 0; i < list.length; i++) {
      if (list[i].onClick !== null && list[i].isVisible && list[i].isEnabled) return true
    }
    return false
  }

  /** Leva cada âncora até a entidade dela, vista pela câmera. Entidade destruída leva a âncora junto. */
  followAnchors(cameraX: number, cameraY: number): void {
    // De trás para a frente: remover troca a posição com o último, que já foi visto.
    for (let i = this.anchors.length - 1; i >= 0; i--) {
      const item = this.anchors[i]
      const entity = item.entity
      if (entity === null || !entity.alive) {
        item.remove()
        continue
      }
      const x = entity.x + item.offsetX - cameraX
      const y = entity.y + item.offsetY - cameraY
      if (x === item.lastX && y === item.lastY) continue
      item.lastX = x
      item.lastY = y
      item.host.moveTo(item.node, x, y)
    }
  }

  /** Põe o clique na fila do passo. */
  enqueue(item: HudItem): void {
    if (this.pressedCount === this.pressed.length) this.pressed.push(item)
    else this.pressed[this.pressedCount] = item
    this.pressedCount++
  }

  /** Esquece um elemento que saiu da tela. */
  forget(item: HudItem): void {
    removeFrom(this.items, item)
    if (item.entity !== null) removeFrom(this.anchors, item)
  }

  private create(
    kind: HudKind,
    props: HudProps,
    text: string | number | undefined,
    onClick: (() => void) | null,
  ): HudItem | null {
    const host = this.host
    if (host === null) return null
    const item = new HudItem(this, host, onClick, text)
    item.node = host.create(kind, props, item.press)
    this.items.push(item)
    return item
  }

  private discardClicks(): void {
    for (let i = 0; i < this.pressedCount; i++) this.pressed[i] = null
    this.pressedCount = 0
    this.readIndex = 0
  }
}

/** Tira sem preservar a ordem, que nenhuma das listas usa. */
function removeFrom(list: HudItem[], item: HudItem): void {
  const index = list.indexOf(item)
  if (index === -1) return
  list[index] = list[list.length - 1]
  list.length--
}
