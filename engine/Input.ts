import type { InputState, PointerState } from './types'

/** Ações do jogo e os códigos de tecla que disparam cada uma. */
export type KeyMap = Record<string, string[]>

type WritablePointer = { -readonly [K in keyof PointerState]: PointerState[K] }

// Na ordem de `PointerEvent.button`: 0 é o esquerdo, 1 o do meio, 2 o direito.
const MOUSE_BUTTONS: readonly string[] = ['MouseLeft', 'MouseMiddle', 'MouseRight']

// O bit de cada botão acima em `PointerEvent.buttons`, que segue outra ordem: 1 esquerdo, 2 direito, 4 meio.
const MOUSE_BUTTON_BITS: readonly number[] = [1, 4, 2]

/**
 * Traduz teclado e mouse em ações nomeadas. O navegador só avisa mudanças,
 * então quem guarda o que está pressionado agora somos nós.
 */
export class Input implements InputState {
  /** Ações e suas teclas. Os botões do mouse são `MouseLeft`, `MouseMiddle` e `MouseRight`. Trocar em tempo de execução re-mapeia na hora. */
  keys: KeyMap

  private held = new Set<string>()
  private pressed = new Set<string>()
  private released = new Set<string>()
  private target: EventTarget | null = null
  private canvas: HTMLCanvasElement | null
  private readonly pointerState: WritablePointer = {
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    wheel: 0,
    onScreen: false,
  }
  private wheelTotal = 0

  /** O canvas é de onde vem o mouse; sem ele, o ponteiro fica parado em 0,0 e fora do jogo. */
  constructor(keys: KeyMap = {}, canvas?: HTMLCanvasElement) {
    this.keys = keys
    this.canvas = canvas ?? null

    if (typeof window !== 'undefined') {
      this.target = window
      window.addEventListener('keydown', this.handleKeyDown)
      window.addEventListener('keyup', this.handleKeyUp)
      window.addEventListener('blur', this.handleBlur)
    }

    if (this.canvas !== null) {
      this.canvas.addEventListener('pointerdown', this.handlePointerDown)
      this.canvas.addEventListener('pointermove', this.handlePointerMove)
      this.canvas.addEventListener('pointerup', this.handlePointerUp)
      this.canvas.addEventListener('pointercancel', this.handlePointerCancel)
      this.canvas.addEventListener('pointerleave', this.handlePointerLeave)
      // Não passivo: só assim o preventDefault segura a roda, e ela não rola a página atrás do jogo.
      this.canvas.addEventListener('wheel', this.handleWheel, { passive: false })
      this.canvas.addEventListener('contextmenu', this.handleContextMenu)
    }
  }

  /** O ponteiro do mouse: posição no mundo e na tela, a roda e se está sobre o jogo. */
  get pointer(): PointerState {
    return this.pointerState
  }

  /** Solta os listeners. Sem isso, recarregar deixa entrada fantasma. */
  dispose(): void {
    if (this.target !== null) {
      this.target.removeEventListener('keydown', this.handleKeyDown as EventListener)
      this.target.removeEventListener('keyup', this.handleKeyUp as EventListener)
      this.target.removeEventListener('blur', this.handleBlur)
      this.target = null
    }

    if (this.canvas !== null) {
      this.canvas.removeEventListener('pointerdown', this.handlePointerDown)
      this.canvas.removeEventListener('pointermove', this.handlePointerMove)
      this.canvas.removeEventListener('pointerup', this.handlePointerUp)
      this.canvas.removeEventListener('pointercancel', this.handlePointerCancel)
      this.canvas.removeEventListener('pointerleave', this.handlePointerLeave)
      this.canvas.removeEventListener('wheel', this.handleWheel)
      this.canvas.removeEventListener('contextmenu', this.handleContextMenu)
      this.canvas = null
    }
  }

  /** Continua pressionado. Use para movimento e mira. */
  isHeld(action: string): boolean {
    const codes = this.keys[action]
    if (codes === undefined) return false
    for (const code of codes) if (this.held.has(code)) return true
    return false
  }

  /** Pressionado neste passo, e só neste. Use para ação, para não disparar 60 vezes. */
  wasPressed(action: string): boolean {
    const codes = this.keys[action]
    if (codes === undefined) return false
    for (const code of codes) if (this.pressed.has(code)) return true
    return false
  }

  /** Solto neste passo, e só neste. Use para ação carregada. */
  wasReleased(action: string): boolean {
    const codes = this.keys[action]
    if (codes === undefined) return false
    for (const code of codes) if (this.released.has(code)) return true
    return false
  }

  /** Vale -1, 0 ou 1, a partir de duas ações opostas. */
  axis(negative: string, positive: string): number {
    return (this.isHeld(positive) ? 1 : 0) - (this.isHeld(negative) ? 1 : 0)
  }

  /** Quem chama é o Game, no começo de cada passo, com a câmera: põe o ponteiro no mundo. */
  startStep(cameraX: number, cameraY: number): void {
    this.pointerState.x = this.pointerState.screenX + cameraX
    this.pointerState.y = this.pointerState.screenY + cameraY
  }

  /** Chamado pelo laço ao fim de cada passo fixo. */
  endStep(): void {
    this.pressed.clear()
    this.released.clear()
    this.wheelTotal = 0
    this.pointerState.wheel = 0
  }

  private isGameKey(code: string): boolean {
    for (const codes of Object.values(this.keys)) {
      if (codes.includes(code)) return true
    }
    return false
  }

  private placePointer(event: PointerEvent, canvas: HTMLCanvasElement): void {
    // O retângulo é o tamanho na tela; width e height, o do mundo. A razão desconta a ampliação do CSS.
    const rect = canvas.getBoundingClientRect()
    this.pointerState.screenX = ((event.clientX - rect.left) * canvas.width) / rect.width
    this.pointerState.screenY = ((event.clientY - rect.top) * canvas.height) / rect.height
    const { screenX, screenY } = this.pointerState
    // Pela posição e não só pelo evento: capturado, o arrasto que sai do canvas continua chegando aqui.
    this.pointerState.onScreen = screenX >= 0 && screenX < canvas.width && screenY >= 0 && screenY < canvas.height
  }

  private pressButton(code: string): void {
    this.held.add(code)
    this.pressed.add(code)
  }

  private releaseButton(code: string): void {
    // Só o botão que o canvas viu descer: o clique que começou num botão da HUD não vira soltura no jogo.
    if (!this.held.delete(code)) return
    this.released.add(code)
  }

  private handleKeyDown = (event: Event): void => {
    const e = event as KeyboardEvent
    if (this.isGameKey(e.code)) e.preventDefault()
    if (e.repeat) return
    this.held.add(e.code)
    this.pressed.add(e.code)
  }

  private handleKeyUp = (event: Event): void => {
    const e = event as KeyboardEvent
    this.held.delete(e.code)
    this.released.add(e.code)
  }

  /** Perder o foco nunca manda keyup, então limpe ou o jogador anda para sempre. */
  private handleBlur = (): void => {
    this.held.clear()
  }

  private handlePointerDown = (event: Event): void => {
    const e = event as PointerEvent
    const canvas = e.currentTarget as HTMLCanvasElement
    const code = MOUSE_BUTTONS[e.button]
    if (code === undefined) return
    this.placePointer(e, canvas)
    // Capturado, o arrasto que sai do canvas continua chegando aqui, e o botão solta mesmo lá fora.
    canvas.setPointerCapture(e.pointerId)
    this.pressButton(code)
  }

  private handlePointerMove = (event: Event): void => {
    const e = event as PointerEvent
    this.placePointer(e, e.currentTarget as HTMLCanvasElement)
    // Com um botão já preso, o segundo desce e sobe aqui, com `button` dizendo qual mudou. Movimento
    // puro vem com -1, fora da lista, e não mexe em botão: o arrasto que começou na HUD não vira clique.
    const code = MOUSE_BUTTONS[e.button]
    if (code === undefined) return
    if ((e.buttons & MOUSE_BUTTON_BITS[e.button]) !== 0) this.pressButton(code)
    else this.releaseButton(code)
  }

  private handlePointerUp = (event: Event): void => {
    const code = MOUSE_BUTTONS[(event as PointerEvent).button]
    if (code === undefined) return
    this.releaseButton(code)
  }

  // O cancelamento não diz qual botão e interrompe o gesto: solta todos, sem wasReleased, como o blur.
  private handlePointerCancel = (): void => {
    for (const code of MOUSE_BUTTONS) this.held.delete(code)
  }

  private handlePointerLeave = (): void => {
    this.pointerState.onScreen = false
  }

  private handleWheel = (event: Event): void => {
    const e = event as WheelEvent
    e.preventDefault()
    this.wheelTotal += e.deltaY
    this.pointerState.wheel = this.wheelTotal > 0 ? 1 : this.wheelTotal < 0 ? -1 : 0
  }

  private handleContextMenu = (event: Event): void => {
    if (this.isGameKey('MouseRight')) event.preventDefault()
  }
}
