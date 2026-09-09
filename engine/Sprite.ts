/** Opções de uma folha de sprites. */
export interface SpriteOptions {
  /** Largura de um quadro, em pixels. O padrão é a imagem inteira. */
  frameWidth?: number
  /** Altura de um quadro, em pixels. O padrão é a imagem inteira. */
  frameHeight?: number
  /** Deslocamento do desenho em relação à posição da entidade. O padrão centraliza. */
  originX?: number
  /** Deslocamento vertical do desenho. O padrão centraliza. */
  originY?: number
}

/**
 * Uma folha de sprites. Começa a carregar sozinha; enquanto a imagem não chega,
 * a entidade continua sendo desenhada com a cor dela, sem travar o jogo.
 *
 * Não dê um clone() a esta classe. Em defineEntity, campo com clone() é copiado
 * por entidade, e isso faria cada entidade baixar a própria imagem.
 */
export class Sprite {
  /** Caminho da imagem, como o navegador a enxerga. */
  readonly url: string

  /** A imagem carregada, ou null enquanto não chegou. */
  image: HTMLImageElement | null = null

  /** Vira verdadeiro quando a imagem terminou de carregar. */
  ready = false

  /** Largura de um quadro, em pixels. */
  frameWidth: number

  /** Altura de um quadro, em pixels. */
  frameHeight: number

  /** Deslocamento horizontal do desenho em relação à posição da entidade. */
  originX: number

  /** Deslocamento vertical do desenho em relação à posição da entidade. */
  originY: number

  private options: SpriteOptions

  constructor(url: string, options: SpriteOptions = {}) {
    this.url = url
    this.options = options
    this.frameWidth = options.frameWidth ?? 0
    this.frameHeight = options.frameHeight ?? 0
    this.originX = options.originX ?? -(this.frameWidth / 2)
    this.originY = options.originY ?? -(this.frameHeight / 2)

    if (typeof Image !== 'undefined') this.load()
  }

  /** Quantos quadros cabem numa linha da folha. */
  get columns(): number {
    if (this.image === null || this.frameWidth === 0) return 1
    return Math.max(1, Math.floor(this.image.width / this.frameWidth))
  }

  private load(): void {
    const image = new Image()

    image.onload = () => {
      this.image = image
      if (this.options.frameWidth === undefined) this.frameWidth = image.width
      if (this.options.frameHeight === undefined) this.frameHeight = image.height
      if (this.options.originX === undefined) this.originX = -(this.frameWidth / 2)
      if (this.options.originY === undefined) this.originY = -(this.frameHeight / 2)
      this.ready = true
    }

    image.onerror = () => {
      console.error(`Sprite não carregou: ${this.url}`)
    }

    image.src = this.url
  }
}
