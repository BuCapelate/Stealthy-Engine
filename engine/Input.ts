import type { InputState } from './types'

/** Ações do jogo e os códigos de tecla que disparam cada uma. */
export type KeyMap = Record<string, string[]>

/**
 * Traduz teclado em ações nomeadas. O navegador só avisa mudanças,
 * então quem guarda o que está pressionado agora somos nós.
 */
export class Input implements InputState {
  /** Ações e suas teclas. Trocar em tempo de execução re-mapeia na hora. */
  keys: KeyMap

  private held = new Set<string>()
  private pressed = new Set<string>()
  private released = new Set<string>()
  private target: EventTarget | null = null

  constructor(keys: KeyMap = {}) {
    this.keys = keys

    if (typeof window !== 'undefined') {
      this.target = window
      window.addEventListener('keydown', this.handleKeyDown)
      window.addEventListener('keyup', this.handleKeyUp)
      window.addEventListener('blur', this.handleBlur)
    }
  }

  /** Solta os listeners. Sem isso, recarregar deixa entrada fantasma. */
  dispose(): void {
    if (this.target === null) return
    this.target.removeEventListener('keydown', this.handleKeyDown as EventListener)
    this.target.removeEventListener('keyup', this.handleKeyUp as EventListener)
    this.target.removeEventListener('blur', this.handleBlur)
    this.target = null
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

  /** Chamado pelo laço ao fim de cada passo fixo. */
  endStep(): void {
    this.pressed.clear()
    this.released.clear()
  }

  private isGameKey(code: string): boolean {
    for (const codes of Object.values(this.keys)) {
      if (codes.includes(code)) return true
    }
    return false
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
}
