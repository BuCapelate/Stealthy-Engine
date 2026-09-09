/** Opções de uma animação. */
export interface AnimationOptions {
  /** Quanto tempo cada quadro fica na tela, em segundos. */
  frameDuration?: number
  /** Volta ao primeiro quadro no fim, em vez de parar no último. */
  loop?: boolean
}

/** Sequência de quadros de uma folha de sprites, avançando com o tempo. */
export class Animation {
  /** Índices de quadro na folha, na ordem em que aparecem. */
  frames: number[]

  /** Quanto tempo cada quadro fica na tela, em segundos. */
  frameDuration: number

  /** Volta ao primeiro quadro no fim, em vez de parar no último. */
  loop: boolean

  /** Vira verdadeiro quando uma animação sem laço chega ao fim. */
  finished = false

  private elapsed = 0
  private index = 0

  constructor(frames: number[], options: AnimationOptions = {}) {
    this.frames = frames
    this.frameDuration = options.frameDuration ?? 0.12
    this.loop = options.loop ?? true
  }

  /** O quadro que deve ser desenhado agora. */
  get frame(): number {
    return this.frames.length === 0 ? 0 : this.frames[this.index]
  }

  /** Em que posição da sequência a animação está. */
  get position(): number {
    return this.index
  }

  /** Avança o tempo da animação. A cena chama isto sozinha a cada passo. */
  update(step: number): void {
    if (this.frames.length <= 1 || this.finished) return

    this.elapsed += step
    while (this.elapsed >= this.frameDuration) {
      this.elapsed -= this.frameDuration

      if (this.index < this.frames.length - 1) {
        this.index++
        continue
      }

      if (this.loop) {
        this.index = 0
        continue
      }

      this.finished = true
      this.elapsed = 0
      break
    }
  }

  /** Volta ao primeiro quadro e desmarca o fim. */
  reset(): void {
    this.index = 0
    this.elapsed = 0
    this.finished = false
  }

  /**
   * Uma cópia zerada desta animação. É o que defineEntity usa para cada entidade
   * ter o próprio tempo: animação compartilhada avançaria uma vez por entidade.
   */
  clone(): Animation {
    return new Animation([...this.frames], {
      frameDuration: this.frameDuration,
      loop: this.loop,
    })
  }
}
