import type { Box, CameraTarget } from './types'

/**
 * O pedaço do mundo que aparece na tela. Segue uma entidade e trava nos limites,
 * para nunca mostrar o vazio de fora do mapa.
 */
export class Camera {
  /** Canto esquerdo do que aparece, em pixels de mundo. */
  x = 0

  /** Canto de cima do que aparece, em pixels de mundo. */
  y = 0

  /** Largura do que aparece, igual à da tela. */
  readonly width: number

  /** Altura do que aparece, igual à da tela. */
  readonly height: number

  /**
   * Retângulo em que a câmera fica presa. Nulo usa os limites do mapa da cena.
   * Limite com valor fracionário manda: nesse caso a posição deixa de ser inteira.
   */
  bounds: Readonly<Box> | null = null

  private target: CameraTarget | null = null

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
  }

  /** Quem a câmera está seguindo, ou null. */
  get following(): CameraTarget | null {
    return this.target
  }

  /** Passa a seguir uma entidade. Passe null para soltar e mover na mão. */
  follow(target: CameraTarget | null): void {
    this.target = target
  }

  /** Centraliza num ponto do mundo agora, sem esperar o próximo passo. */
  centerOn(x: number, y: number): void {
    this.x = x - this.width / 2
    this.y = y - this.height / 2
  }

  /**
   * Reposiciona a câmera. O jogo chama isto uma vez por passo, depois da cena.
   * O fallback é usado só quando ninguém definiu `bounds` na mão.
   */
  update(fallbackBounds: Readonly<Box> | null = null): void {
    if (this.target !== null) {
      this.centerOn(this.target.x, this.target.y)
    }

    // Arredondar antes de travar: meio pixel de câmera borra arte em pixel inteira,
    // e o limite tem que ser a última palavra, ou aparece uma tira de vazio na borda.
    this.x = Math.round(this.x)
    this.y = Math.round(this.y)

    this.clamp(this.bounds ?? fallbackBounds)
  }

  private clamp(limit: Readonly<Box> | null): void {
    if (limit === null) return

    const maxX = limit.x + limit.width - this.width
    const maxY = limit.y + limit.height - this.height

    // Mapa menor que a tela: encosta no canto em vez de deixar a câmera passear.
    this.x = maxX <= limit.x ? limit.x : Math.min(Math.max(this.x, limit.x), maxX)
    this.y = maxY <= limit.y ? limit.y : Math.min(Math.max(this.y, limit.y), maxY)
  }
}
